#ifdef _WIN32

#include "native_audio_backend.hpp"

#include <windows.h>
#include <audioclient.h>
#include <avrt.h>
#include <functiondiscoverykeys_devpkey.h>
#include <mmdeviceapi.h>

#include <algorithm>
#include <array>
#include <atomic>
#include <cctype>
#include <chrono>
#include <cmath>
#include <cstring>
#include <string>
#include <thread>
#include <vector>

namespace case_native {

namespace {

template <typename T>
void SafeRelease(T*& ptr) {
  if (ptr) {
    ptr->Release();
    ptr = nullptr;
  }
}

std::string WideToUtf8Wasapi(const wchar_t* wstr) {
  if (!wstr || !*wstr) return {};
  const int needed = WideCharToMultiByte(CP_UTF8, 0, wstr, -1, nullptr, 0, nullptr, nullptr);
  if (needed <= 1) return {};
  std::string out(static_cast<std::size_t>(needed - 1), '\0');
  WideCharToMultiByte(CP_UTF8, 0, wstr, -1, out.data(), needed, nullptr, nullptr);
  return out;
}

std::string ReadDeviceFriendlyName(IMMDevice* dev) {
  if (!dev) return "Dispositivo Windows Audio";
  IPropertyStore* props = nullptr;
  std::string result = "Dispositivo Windows Audio";
  if (SUCCEEDED(dev->OpenPropertyStore(STGM_READ, &props)) && props) {
    PROPVARIANT varName;
    PropVariantInit(&varName);
    if (SUCCEEDED(props->GetValue(PKEY_Device_FriendlyName, &varName)) &&
        varName.vt == VT_LPWSTR && varName.pwszVal) {
      result = WideToUtf8Wasapi(varName.pwszVal);
    }
    PropVariantClear(&varName);
    props->Release();
  }
  return result;
}

bool ReadDeviceContainerId(IMMDevice* dev, GUID& outGuid) {
  outGuid = GUID{};
  if (!dev) return false;
  IPropertyStore* props = nullptr;
  bool ok = false;
  if (SUCCEEDED(dev->OpenPropertyStore(STGM_READ, &props)) && props) {
    PROPVARIANT varGuid;
    PropVariantInit(&varGuid);
    if (SUCCEEDED(props->GetValue(PKEY_Device_ContainerId, &varGuid)) &&
        varGuid.vt == VT_CLSID && varGuid.puuid) {
      outGuid = *varGuid.puuid;
      ok = (outGuid != GUID{});
    }
    PropVariantClear(&varGuid);
    props->Release();
  }
  return ok;
}

std::string ReadDeviceIdString(IMMDevice* dev) {
  if (!dev) return {};
  LPWSTR wid = nullptr;
  std::string out;
  if (SUCCEEDED(dev->GetId(&wid)) && wid) {
    out = WideToUtf8Wasapi(wid);
    CoTaskMemFree(wid);
  }
  return out;
}

std::string ExtractParenthesizedHardwareSuffix(const std::string& label) {
  const auto openParen = label.find('(');
  const auto closeParen = label.rfind(')');
  if (openParen == std::string::npos || closeParen == std::string::npos ||
      closeParen <= openParen + 1) {
    return {};
  }
  std::string sub = label.substr(openParen + 1, closeParen - openParen - 1);
  std::transform(sub.begin(), sub.end(), sub.begin(), [](unsigned char c) {
    return static_cast<char>(std::tolower(c));
  });
  return sub;
}

std::string ExtractVendorHint(const std::string& name) {
  std::string lower = name;
  std::transform(lower.begin(), lower.end(), lower.begin(), [](unsigned char c) {
    return static_cast<char>(std::tolower(c));
  });
  if (lower.find("presonus") != std::string::npos || lower.find("audiobox") != std::string::npos)
    return "PreSonus";
  if (lower.find("focusrite") != std::string::npos || lower.find("scarlett") != std::string::npos)
    return "Focusrite";
  if (lower.find("steinberg") != std::string::npos || lower.find("ur22") != std::string::npos)
    return "Steinberg";
  if (lower.find("rme") != std::string::npos || lower.find("babyface") != std::string::npos)
    return "RME";
  if (lower.find("motu") != std::string::npos) return "MOTU";
  if (lower.find("behringer") != std::string::npos || lower.find("umc") != std::string::npos)
    return "Behringer";
  if (lower.find("universal audio") != std::string::npos || lower.find("volt") != std::string::npos)
    return "Universal Audio";
  if (lower.find("audient") != std::string::npos) return "Audient";
  if (lower.find("tascam") != std::string::npos) return "TASCAM";
  if (lower.find("realtek") != std::string::npos) return "Realtek";
  return "Windows Audio Endpoint";
}

WAVEFORMATEXTENSIBLE BuildPcmOrFloatExtensibleFormat(
    int sampleRate,
    int channels,
    int bitsPerSampleContainer,
    int validBitsPerSample,
    bool ieeeFloat) {
  WAVEFORMATEXTENSIBLE fmt{};
  fmt.Format.wFormatTag = WAVE_FORMAT_EXTENSIBLE;
  fmt.Format.nChannels = static_cast<WORD>(channels);
  fmt.Format.nSamplesPerSec = static_cast<DWORD>(sampleRate);
  fmt.Format.wBitsPerSample = static_cast<WORD>(bitsPerSampleContainer);
  fmt.Format.nBlockAlign = static_cast<WORD>((channels * bitsPerSampleContainer) / 8);
  fmt.Format.nAvgBytesPerSec = fmt.Format.nSamplesPerSec * fmt.Format.nBlockAlign;
  fmt.Format.cbSize = sizeof(WAVEFORMATEXTENSIBLE) - sizeof(WAVEFORMATEX);
  fmt.Samples.wValidBitsPerSample = static_cast<WORD>(validBitsPerSample);
  fmt.dwChannelMask = channels >= 2 ? (SPEAKER_FRONT_LEFT | SPEAKER_FRONT_RIGHT) : SPEAKER_FRONT_CENTER;
  fmt.SubFormat = ieeeFloat ? KSDATAFORMAT_SUBTYPE_IEEE_FLOAT : KSDATAFORMAT_SUBTYPE_PCM;
  return fmt;
}

bool SelectSupportedExclusiveFormat(
    IAudioClient* client,
    int sampleRate,
    int channels,
    WAVEFORMATEXTENSIBLE& outFmt) {
  const std::array<WAVEFORMATEXTENSIBLE, 4> candidates = {{
      BuildPcmOrFloatExtensibleFormat(sampleRate, channels, 32, 32, true),
      BuildPcmOrFloatExtensibleFormat(sampleRate, channels, 32, 24, false),
      BuildPcmOrFloatExtensibleFormat(sampleRate, channels, 24, 24, false),
      BuildPcmOrFloatExtensibleFormat(sampleRate, channels, 16, 16, false),
  }};

  for (const auto& cand : candidates) {
    const HRESULT hr = client->IsFormatSupported(
        AUDCLNT_SHAREMODE_EXCLUSIVE, reinterpret_cast<const WAVEFORMATEX*>(&cand), nullptr);
    if (hr == S_OK) {
      outFmt = cand;
      return true;
    }
  }
  return false;
}

void DeinterleaveToPlanarFloat(
    const BYTE* raw,
    UINT32 frames,
    UINT32 dstOffset,
    const WAVEFORMATEX* fmt,
    std::vector<std::vector<float>>& planar,
    int targetChannels) noexcept {
  const int srcCh = std::max<int>(1, fmt->nChannels);
  const int copyCh = std::min(srcCh, targetChannels);
  const bool isFloat = (fmt->wFormatTag == WAVE_FORMAT_IEEE_FLOAT) ||
                       (fmt->wFormatTag == WAVE_FORMAT_EXTENSIBLE &&
                        reinterpret_cast<const WAVEFORMATEXTENSIBLE*>(fmt)->SubFormat ==
                            KSDATAFORMAT_SUBTYPE_IEEE_FLOAT);

  for (int ch = 0; ch < targetChannels; ++ch) {
    std::fill(planar[ch].begin() + dstOffset, planar[ch].begin() + dstOffset + frames, 0.0f);
  }

  if (isFloat && fmt->wBitsPerSample == 32) {
    const auto* f = reinterpret_cast<const float*>(raw);
    for (UINT32 i = 0; i < frames; ++i) {
      for (int ch = 0; ch < copyCh; ++ch) {
        planar[ch][dstOffset + i] = f[i * srcCh + ch];
      }
    }
  } else if (fmt->wBitsPerSample == 16) {
    const auto* s16 = reinterpret_cast<const int16_t*>(raw);
    for (UINT32 i = 0; i < frames; ++i) {
      for (int ch = 0; ch < copyCh; ++ch) {
        planar[ch][dstOffset + i] = static_cast<float>(s16[i * srcCh + ch]) * (1.0f / 32768.0f);
      }
    }
  } else if (fmt->wBitsPerSample == 24) {
    const int stride = srcCh * 3;
    for (UINT32 i = 0; i < frames; ++i) {
      const BYTE* framePtr = raw + static_cast<std::size_t>(i) * stride;
      for (int ch = 0; ch < copyCh; ++ch) {
        const BYTE* b = framePtr + ch * 3;
        const int32_t v = (static_cast<int32_t>(static_cast<int8_t>(b[2])) << 16) |
                          (static_cast<int32_t>(b[1]) << 8) | static_cast<int32_t>(b[0]);
        planar[ch][dstOffset + i] = static_cast<float>(v) * (1.0f / 8388608.0f);
      }
    }
  } else if (fmt->wBitsPerSample == 32) {
    const auto* s32 = reinterpret_cast<const int32_t*>(raw);
    for (UINT32 i = 0; i < frames; ++i) {
      for (int ch = 0; ch < copyCh; ++ch) {
        planar[ch][dstOffset + i] =
            static_cast<float>(s32[i * srcCh + ch]) * (1.0f / 2147483648.0f);
      }
    }
  }
}

void InterleaveFromPlanarFloat(
    const std::vector<std::vector<float>>& planar,
    int availableCh,
    UINT32 frames,
    const WAVEFORMATEX* fmt,
    BYTE* dst) noexcept {
  const int dstCh = std::max<int>(1, fmt->nChannels);
  const bool isFloat = (fmt->wFormatTag == WAVE_FORMAT_IEEE_FLOAT) ||
                       (fmt->wFormatTag == WAVE_FORMAT_EXTENSIBLE &&
                        reinterpret_cast<const WAVEFORMATEXTENSIBLE*>(fmt)->SubFormat ==
                            KSDATAFORMAT_SUBTYPE_IEEE_FLOAT);

  if (isFloat && fmt->wBitsPerSample == 32) {
    auto* f = reinterpret_cast<float*>(dst);
    for (UINT32 i = 0; i < frames; ++i) {
      for (int ch = 0; ch < dstCh; ++ch) {
        const float v = ch < availableCh ? planar[ch][i] : planar[0][i];
        f[i * dstCh + ch] = v < -1.0f ? -1.0f : (v > 1.0f ? 1.0f : v);
      }
    }
  } else if (fmt->wBitsPerSample == 16) {
    auto* s16 = reinterpret_cast<int16_t*>(dst);
    for (UINT32 i = 0; i < frames; ++i) {
      for (int ch = 0; ch < dstCh; ++ch) {
        const float v = ch < availableCh ? planar[ch][i] : planar[0][i];
        const float clamped = v < -1.0f ? -1.0f : (v > 1.0f ? 1.0f : v);
        s16[i * dstCh + ch] = static_cast<int16_t>(clamped * 32767.0f);
      }
    }
  } else if (fmt->wBitsPerSample == 24) {
    const int stride = dstCh * 3;
    for (UINT32 i = 0; i < frames; ++i) {
      BYTE* framePtr = dst + static_cast<std::size_t>(i) * stride;
      for (int ch = 0; ch < dstCh; ++ch) {
        const float v = ch < availableCh ? planar[ch][i] : planar[0][i];
        const float clamped = v < -1.0f ? -1.0f : (v > 1.0f ? 1.0f : v);
        const int32_t sample = static_cast<int32_t>(clamped * 8388607.0f);
        BYTE* b = framePtr + ch * 3;
        b[0] = static_cast<BYTE>(sample & 0xFF);
        b[1] = static_cast<BYTE>((sample >> 8) & 0xFF);
        b[2] = static_cast<BYTE>((sample >> 16) & 0xFF);
      }
    }
  } else if (fmt->wBitsPerSample == 32) {
    auto* s32 = reinterpret_cast<int32_t*>(dst);
    for (UINT32 i = 0; i < frames; ++i) {
      for (int ch = 0; ch < dstCh; ++ch) {
        const float v = ch < availableCh ? planar[ch][i] : planar[0][i];
        const float clamped = v < -1.0f ? -1.0f : (v > 1.0f ? 1.0f : v);
        s32[i * dstCh + ch] = static_cast<int32_t>(clamped * 2147483647.0f);
      }
    }
  }
}

class WasapiAudioBackend final : public INativeAudioBackend {
 public:
  explicit WasapiAudioBackend(bool exclusive_mode) : exclusive_mode_(exclusive_mode) {}
  ~WasapiAudioBackend() override { stop_and_close(); }

  BackendKind kind() const override {
    return exclusive_mode_ ? BackendKind::kWasapiExclusive : BackendKind::kWasapiShared;
  }
  bool is_compiled_for_current_os() const override { return true; }

  std::vector<NativeDeviceDescriptor> enumerate_devices() override {
    std::vector<NativeDeviceDescriptor> out;
    const HRESULT comHr = CoInitializeEx(nullptr, COINIT_MULTITHREADED);
    const bool comOwned = (comHr == S_OK || comHr == S_FALSE);

    IMMDeviceEnumerator* enumerator = nullptr;
    if (FAILED(CoCreateInstance(__uuidof(MMDeviceEnumerator), nullptr, CLSCTX_ALL,
                                __uuidof(IMMDeviceEnumerator),
                                reinterpret_cast<void**>(&enumerator))) ||
        !enumerator) {
      if (comOwned) CoUninitialize();
      return out;
    }

    IMMDevice* defaultRender = nullptr;
    enumerator->GetDefaultAudioEndpoint(eRender, eConsole, &defaultRender);
    const std::string defaultRenderId = ReadDeviceIdString(defaultRender);
    SafeRelease(defaultRender);

    IMMDeviceCollection* renderColl = nullptr;
    if (SUCCEEDED(enumerator->EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE, &renderColl)) &&
        renderColl) {
      UINT count = 0;
      renderColl->GetCount(&count);
      for (UINT i = 0; i < count; ++i) {
        IMMDevice* dev = nullptr;
        if (SUCCEEDED(renderColl->Item(i, &dev)) && dev) {
          const std::string devId = ReadDeviceIdString(dev);
          const std::string label = ReadDeviceFriendlyName(dev);

          NativeDeviceDescriptor d;
          d.id = (exclusive_mode_ ? "wasapi-ex:" : "wasapi-sh:") + devId;
          d.name = label;
          d.backend = kind();
          d.driver_name =
              exclusive_mode_ ? "Windows WASAPI Exclusive (Event)" : "Windows WASAPI Shared";
          d.manufacturer_hint = ExtractVendorHint(label);
          d.max_input_channels = 2;
          d.max_output_channels = 2;

          IAudioClient* probeClient = nullptr;
          if (SUCCEEDED(dev->Activate(__uuidof(IAudioClient), CLSCTX_ALL, nullptr,
                                      reinterpret_cast<void**>(&probeClient))) &&
              probeClient) {
            WAVEFORMATEX* mix = nullptr;
            if (SUCCEEDED(probeClient->GetMixFormat(&mix)) && mix) {
              d.max_output_channels = std::max<int>(2, static_cast<int>(mix->nChannels));
              CoTaskMemFree(mix);
            }
            for (int rate : {44100, 48000, 88200, 96000}) {
              WAVEFORMATEXTENSIBLE testFmt{};
              if (exclusive_mode_) {
                if (SelectSupportedExclusiveFormat(probeClient, rate, 2, testFmt)) {
                  d.supported_sample_rates_hz.push_back(rate);
                }
              } else {
                testFmt = BuildPcmOrFloatExtensibleFormat(rate, 2, 32, 32, true);
                WAVEFORMATEX* closest = nullptr;
                const HRESULT hrSup = probeClient->IsFormatSupported(
                    AUDCLNT_SHAREMODE_SHARED, reinterpret_cast<const WAVEFORMATEX*>(&testFmt),
                    &closest);
                if (closest) CoTaskMemFree(closest);
                if (hrSup == S_OK) {
                  d.supported_sample_rates_hz.push_back(rate);
                }
              }
            }
            SafeRelease(probeClient);
          }

          if (d.supported_sample_rates_hz.empty()) {
            d.supported_sample_rates_hz = {44100, 48000};
          }
          d.supported_buffer_frames =
              exclusive_mode_ ? std::vector<int>{64, 128, 256} : std::vector<int>{128, 256};
          d.is_default = (!defaultRenderId.empty() && devId == defaultRenderId);
          d.is_exclusive_capable = exclusive_mode_;
          d.available = true;
          out.push_back(std::move(d));
          dev->Release();
        }
      }
      renderColl->Release();
    }

    SafeRelease(enumerator);
    if (comOwned) CoUninitialize();
    return out;
  }

  bool open_and_start(
      const StreamConfig& config,
      DuplexAudioCallback audio_cb,
      void* audio_user_data,
      DeviceErrorCallback error_cb,
      StreamNegotiatedInfo& out_info,
      std::string& out_error) override {
    stop_and_close();

    const HRESULT comHr = CoInitializeEx(nullptr, COINIT_MULTITHREADED);
    const bool comOwned = (comHr == S_OK || comHr == S_FALSE);

    IMMDeviceEnumerator* enumerator = nullptr;
    if (FAILED(CoCreateInstance(__uuidof(MMDeviceEnumerator), nullptr, CLSCTX_ALL,
                                __uuidof(IMMDeviceEnumerator),
                                reinterpret_cast<void**>(&enumerator))) ||
        !enumerator) {
      if (comOwned) CoUninitialize();
      out_error = "No se pudo crear MMDeviceEnumerator WASAPI.";
      return false;
    }

    IMMDevice* renderDev = nullptr;
    IMMDevice* captureDev = nullptr;

    std::string rawDevId = config.device_id;
    const std::string exPrefix = "wasapi-ex:";
    const std::string shPrefix = "wasapi-sh:";
    if (rawDevId.rfind(exPrefix, 0) == 0) rawDevId = rawDevId.substr(exPrefix.size());
    if (rawDevId.rfind(shPrefix, 0) == 0) rawDevId = rawDevId.substr(shPrefix.size());

    if (!rawDevId.empty() && rawDevId != "default") {
      const int wlen = MultiByteToWideChar(CP_UTF8, 0, rawDevId.c_str(), -1, nullptr, 0);
      if (wlen > 1) {
        std::wstring wid(static_cast<std::size_t>(wlen), L'\0');
        MultiByteToWideChar(CP_UTF8, 0, rawDevId.c_str(), -1, wid.data(), wlen);
        enumerator->GetDevice(wid.c_str(), &renderDev);
      }
    }
    if (!renderDev) {
      enumerator->GetDefaultAudioEndpoint(eRender, eConsole, &renderDev);
    }
    enumerator->GetDefaultAudioEndpoint(eCapture, eConsole, &captureDev);

    // Manufacturer-agnostic capture endpoint pairing:
    // 1. Exact hardware PnP ContainerId match (same physical USB/PCIe sound card)
    // 2. Parenthesized endpoint hardware label match
    // 3. Fallback to default OS console capture endpoint
    if (renderDev) {
      GUID renderContainer{};
      const bool hasRenderContainer = ReadDeviceContainerId(renderDev, renderContainer);
      const std::string renderSuffix =
          ExtractParenthesizedHardwareSuffix(ReadDeviceFriendlyName(renderDev));

      IMMDeviceCollection* capColl = nullptr;
      if (SUCCEEDED(enumerator->EnumAudioEndpoints(eCapture, DEVICE_STATE_ACTIVE, &capColl)) &&
          capColl) {
        UINT cCount = 0;
        capColl->GetCount(&cCount);
        IMMDevice* matchedByContainer = nullptr;
        IMMDevice* matchedBySuffix = nullptr;

        for (UINT i = 0; i < cCount; ++i) {
          IMMDevice* cand = nullptr;
          if (SUCCEEDED(capColl->Item(i, &cand)) && cand) {
            GUID capContainer{};
            if (hasRenderContainer && ReadDeviceContainerId(cand, capContainer) &&
                IsEqualGUID(renderContainer, capContainer)) {
              matchedByContainer = cand;
              break;
            }
            if (!matchedBySuffix && !renderSuffix.empty()) {
              const std::string capSuffix =
                  ExtractParenthesizedHardwareSuffix(ReadDeviceFriendlyName(cand));
              if (!capSuffix.empty() && capSuffix == renderSuffix) {
                matchedBySuffix = cand;
                continue;
              }
            }
            cand->Release();
          }
        }
        if (matchedByContainer) {
          SafeRelease(captureDev);
          SafeRelease(matchedBySuffix);
          captureDev = matchedByContainer;
        } else if (matchedBySuffix) {
          SafeRelease(captureDev);
          captureDev = matchedBySuffix;
        }
        capColl->Release();
      }
    }
    SafeRelease(enumerator);

    if (!renderDev || !captureDev) {
      SafeRelease(renderDev);
      SafeRelease(captureDev);
      if (comOwned) CoUninitialize();
      out_error = "Falta endpoint WASAPI de entrada o salida activo en Windows.";
      return false;
    }

    IAudioClient* renderClient = nullptr;
    IAudioClient* captureClient = nullptr;
    if (FAILED(renderDev->Activate(__uuidof(IAudioClient), CLSCTX_ALL, nullptr,
                                   reinterpret_cast<void**>(&renderClient))) ||
        FAILED(captureDev->Activate(__uuidof(IAudioClient), CLSCTX_ALL, nullptr,
                                    reinterpret_cast<void**>(&captureClient)))) {
      SafeRelease(renderClient);
      SafeRelease(captureClient);
      SafeRelease(renderDev);
      SafeRelease(captureDev);
      if (comOwned) CoUninitialize();
      out_error = "Falló IAudioClient::Activate en WASAPI.";
      return false;
    }

    WAVEFORMATEX* renderMixFmt = nullptr;
    WAVEFORMATEX* captureMixFmt = nullptr;
    renderClient->GetMixFormat(&renderMixFmt);
    captureClient->GetMixFormat(&captureMixFmt);

    const DWORD shareMode =
        exclusive_mode_ ? AUDCLNT_SHAREMODE_EXCLUSIVE : AUDCLNT_SHAREMODE_SHARED;
    const DWORD streamFlags = AUDCLNT_STREAMFLAGS_EVENTCALLBACK;

    REFERENCE_TIME defaultPeriod = 0, minPeriod = 0;
    renderClient->GetDevicePeriod(&defaultPeriod, &minPeriod);

    const int targetRate = config.sample_rate_hz > 0 ? config.sample_rate_hz : 48000;
    const REFERENCE_TIME requestedHns = std::max<REFERENCE_TIME>(
        minPeriod,
        static_cast<REFERENCE_TIME>(std::llround(
            (static_cast<double>(std::max(64, config.buffer_frames)) * 10000000.0) / targetRate)));

    WAVEFORMATEXTENSIBLE exclRenderFmt{};
    WAVEFORMATEXTENSIBLE exclCaptureFmt{};
    const WAVEFORMATEX* chosenRenderFmt = renderMixFmt;
    const WAVEFORMATEX* chosenCaptureFmt = captureMixFmt;

    if (exclusive_mode_) {
      if (SelectSupportedExclusiveFormat(renderClient, targetRate, 2, exclRenderFmt)) {
        chosenRenderFmt = reinterpret_cast<const WAVEFORMATEX*>(&exclRenderFmt);
      } else {
        exclRenderFmt = BuildPcmOrFloatExtensibleFormat(targetRate, 2, 32, 32, true);
        chosenRenderFmt = reinterpret_cast<const WAVEFORMATEX*>(&exclRenderFmt);
      }
      if (SelectSupportedExclusiveFormat(captureClient, targetRate, 2, exclCaptureFmt)) {
        chosenCaptureFmt = reinterpret_cast<const WAVEFORMATEX*>(&exclCaptureFmt);
      } else {
        exclCaptureFmt = BuildPcmOrFloatExtensibleFormat(targetRate, 2, 32, 32, true);
        chosenCaptureFmt = reinterpret_cast<const WAVEFORMATEX*>(&exclCaptureFmt);
      }
    }

    HRESULT hrR = renderClient->Initialize(shareMode, streamFlags, requestedHns,
                                           exclusive_mode_ ? requestedHns : 0, chosenRenderFmt,
                                           nullptr);
    if (hrR == AUDCLNT_E_BUFFER_SIZE_NOT_ALIGNED) {
      UINT32 alignedFrames = 0;
      renderClient->GetBufferSize(&alignedFrames);
      SafeRelease(renderClient);
      renderDev->Activate(__uuidof(IAudioClient), CLSCTX_ALL, nullptr,
                          reinterpret_cast<void**>(&renderClient));
      const REFERENCE_TIME alignedHns = static_cast<REFERENCE_TIME>(
          std::llround((10000000.0 * alignedFrames) / chosenRenderFmt->nSamplesPerSec));
      hrR = renderClient->Initialize(shareMode, streamFlags, alignedHns,
                                     exclusive_mode_ ? alignedHns : 0, chosenRenderFmt, nullptr);
    }

    if (FAILED(hrR)) {
      CoTaskMemFree(renderMixFmt);
      CoTaskMemFree(captureMixFmt);
      SafeRelease(renderClient);
      SafeRelease(captureClient);
      SafeRelease(renderDev);
      SafeRelease(captureDev);
      if (comOwned) CoUninitialize();
      out_error = exclusive_mode_
                      ? "WASAPI Exclusive rechazó el formato o dispositivo ocupado (HRESULT=" +
                            std::to_string(hrR) + ")."
                      : "WASAPI Shared falló al inicializar salida.";
      return false;
    }

    HRESULT hrC = captureClient->Initialize(shareMode, streamFlags, requestedHns,
                                            exclusive_mode_ ? requestedHns : 0, chosenCaptureFmt,
                                            nullptr);
    if (hrC == AUDCLNT_E_BUFFER_SIZE_NOT_ALIGNED) {
      UINT32 alignedFrames = 0;
      captureClient->GetBufferSize(&alignedFrames);
      SafeRelease(captureClient);
      captureDev->Activate(__uuidof(IAudioClient), CLSCTX_ALL, nullptr,
                           reinterpret_cast<void**>(&captureClient));
      const REFERENCE_TIME alignedHns = static_cast<REFERENCE_TIME>(
          std::llround((10000000.0 * alignedFrames) / chosenCaptureFmt->nSamplesPerSec));
      hrC = captureClient->Initialize(shareMode, streamFlags, alignedHns,
                                      exclusive_mode_ ? alignedHns : 0, chosenCaptureFmt, nullptr);
    }

    if (FAILED(hrC)) {
      CoTaskMemFree(renderMixFmt);
      CoTaskMemFree(captureMixFmt);
      SafeRelease(renderClient);
      SafeRelease(captureClient);
      SafeRelease(renderDev);
      SafeRelease(captureDev);
      if (comOwned) CoUninitialize();
      out_error = exclusive_mode_
                      ? "WASAPI Exclusive rechazó el stream de captura (HRESULT=" +
                            std::to_string(hrC) + ")."
                      : "WASAPI Shared falló al inicializar captura.";
      return false;
    }

    HANDLE renderEvent = CreateEventW(nullptr, FALSE, FALSE, nullptr);
    HANDLE captureEvent = CreateEventW(nullptr, FALSE, FALSE, nullptr);
    renderClient->SetEventHandle(renderEvent);
    captureClient->SetEventHandle(captureEvent);

    IAudioRenderClient* renderSvc = nullptr;
    IAudioCaptureClient* captureSvc = nullptr;
    renderClient->GetService(__uuidof(IAudioRenderClient), reinterpret_cast<void**>(&renderSvc));
    captureClient->GetService(__uuidof(IAudioCaptureClient), reinterpret_cast<void**>(&captureSvc));

    UINT32 renderBufFrames = 0;
    renderClient->GetBufferSize(&renderBufFrames);

    BYTE* preData = nullptr;
    if (renderSvc && SUCCEEDED(renderSvc->GetBuffer(renderBufFrames, &preData)) && preData) {
      std::memset(preData, 0, renderBufFrames * chosenRenderFmt->nBlockAlign);
      renderSvc->ReleaseBuffer(renderBufFrames, 0);
    }

    REFERENCE_TIME renderLatHns = 0, captureLatHns = 0;
    renderClient->GetStreamLatency(&renderLatHns);
    captureClient->GetStreamLatency(&captureLatHns);

    const std::string friendlyName = ReadDeviceFriendlyName(renderDev);
    const std::string rawDevIdOut = ReadDeviceIdString(renderDev);

    WAVEFORMATEXTENSIBLE savedRenderFmt{};
    std::memcpy(&savedRenderFmt, chosenRenderFmt,
                std::min<std::size_t>(sizeof(savedRenderFmt),
                                      sizeof(WAVEFORMATEX) + chosenRenderFmt->cbSize));
    WAVEFORMATEXTENSIBLE savedCaptureFmt{};
    std::memcpy(&savedCaptureFmt, chosenCaptureFmt,
                std::min<std::size_t>(sizeof(savedCaptureFmt),
                                      sizeof(WAVEFORMATEX) + chosenCaptureFmt->cbSize));

    CoTaskMemFree(renderMixFmt);
    CoTaskMemFree(captureMixFmt);
    SafeRelease(renderDev);
    SafeRelease(captureDev);
    if (comOwned) CoUninitialize();

    const int negotiatedOutCh =
        std::max(2, std::min<int>(8, static_cast<int>(savedRenderFmt.Format.nChannels)));
    const int negotiatedInCh =
        std::max(1, std::min<int>(8, static_cast<int>(savedCaptureFmt.Format.nChannels)));

    running_.store(true, std::memory_order_release);
    worker_thread_ = std::thread([this,
                                  renderClient,
                                  captureClient,
                                  renderSvc,
                                  captureSvc,
                                  renderEvent,
                                  captureEvent,
                                  renderBufFrames,
                                  negotiatedInCh,
                                  negotiatedOutCh,
                                  savedRenderFmt,
                                  savedCaptureFmt,
                                  audio_cb,
                                  audio_user_data,
                                  error_cb]() mutable {
      const HRESULT wComHr = CoInitializeEx(nullptr, COINIT_MULTITHREADED);
      const bool wComOwned = (wComHr == S_OK || wComHr == S_FALSE);
      DWORD mmcssTaskIdx = 0;
      HANDLE hMmcss = AvSetMmThreadCharacteristicsW(L"Pro Audio", &mmcssTaskIdx);

      const UINT32 maxChunk = std::max<UINT32>(512u, renderBufFrames);
      std::vector<std::vector<float>> inPlanar(
          static_cast<std::size_t>(negotiatedInCh), std::vector<float>(maxChunk, 0.0f));
      std::vector<std::vector<float>> outPlanar(
          static_cast<std::size_t>(negotiatedOutCh), std::vector<float>(maxChunk, 0.0f));
      std::vector<const float*> inPtrs(static_cast<std::size_t>(negotiatedInCh));
      std::vector<float*> outPtrs(static_cast<std::size_t>(negotiatedOutCh));
      for (int ch = 0; ch < negotiatedInCh; ++ch) inPtrs[ch] = inPlanar[ch].data();
      for (int ch = 0; ch < negotiatedOutCh; ++ch) outPtrs[ch] = outPlanar[ch].data();

      captureClient->Start();
      renderClient->Start();

      while (running_.load(std::memory_order_acquire)) {
        const DWORD waitRes = WaitForSingleObject(renderEvent, 100);
        if (!running_.load(std::memory_order_acquire)) break;
        if (waitRes != WAIT_OBJECT_0) continue;

        UINT32 padding = 0;
        HRESULT hr = renderClient->GetCurrentPadding(&padding);
        if (hr == AUDCLNT_E_DEVICE_INVALIDATED) {
          if (error_cb) error_cb(RtDriverErrorCode::kWasapiRenderDeviceInvalidated, true);
          break;
        }
        const UINT32 framesToWrite =
            FAILED(hr)
                ? std::min(renderBufFrames, maxChunk)
                : (renderBufFrames > padding ? std::min(renderBufFrames - padding, maxChunk) : 0);
        if (framesToWrite == 0) continue;

        UINT32 capturedTotal = 0;
        UINT32 pktFrames = 0;
        while (capturedTotal < framesToWrite) {
          const HRESULT hrNext = captureSvc->GetNextPacketSize(&pktFrames);
          if (hrNext == AUDCLNT_E_DEVICE_INVALIDATED) {
            if (error_cb) error_cb(RtDriverErrorCode::kWasapiCaptureDeviceInvalidated, true);
            running_.store(false, std::memory_order_release);
            break;
          }
          if (FAILED(hrNext) || pktFrames == 0) break;

          BYTE* capData = nullptr;
          UINT32 numCap = 0;
          DWORD capFlags = 0;
          const HRESULT hrCap =
              captureSvc->GetBuffer(&capData, &numCap, &capFlags, nullptr, nullptr);
          if (hrCap == AUDCLNT_E_DEVICE_INVALIDATED) {
            if (error_cb) error_cb(RtDriverErrorCode::kWasapiCaptureDeviceInvalidated, true);
            running_.store(false, std::memory_order_release);
            break;
          }
          if (FAILED(hrCap)) break;

          const UINT32 take = std::min(numCap, framesToWrite - capturedTotal);
          if ((capFlags & AUDCLNT_BUFFERFLAGS_SILENT) || !capData) {
            for (int ch = 0; ch < negotiatedInCh; ++ch) {
              std::fill(inPlanar[ch].begin() + capturedTotal,
                        inPlanar[ch].begin() + capturedTotal + take, 0.0f);
            }
          } else {
            DeinterleaveToPlanarFloat(
                capData, take, capturedTotal,
                reinterpret_cast<const WAVEFORMATEX*>(&savedCaptureFmt), inPlanar,
                negotiatedInCh);
          }
          captureSvc->ReleaseBuffer(numCap);
          capturedTotal += take;
        }
        if (!running_.load(std::memory_order_acquire)) break;

        if (capturedTotal < framesToWrite) {
          for (int ch = 0; ch < negotiatedInCh; ++ch) {
            std::fill(inPlanar[ch].begin() + capturedTotal,
                      inPlanar[ch].begin() + framesToWrite, 0.0f);
          }
        }

        if (audio_cb) {
          audio_cb(audio_user_data, inPtrs.data(), negotiatedInCh, outPtrs.data(), negotiatedOutCh,
                   static_cast<int>(framesToWrite));
        }

        BYTE* outData = nullptr;
        hr = renderSvc->GetBuffer(framesToWrite, &outData);
        if (hr == AUDCLNT_E_DEVICE_INVALIDATED) {
          if (error_cb) error_cb(RtDriverErrorCode::kWasapiRenderDeviceInvalidated, true);
          break;
        }
        if (SUCCEEDED(hr) && outData) {
          InterleaveFromPlanarFloat(outPlanar, negotiatedOutCh, framesToWrite,
                                    reinterpret_cast<const WAVEFORMATEX*>(&savedRenderFmt),
                                    outData);
          renderSvc->ReleaseBuffer(framesToWrite, 0);
        }
      }

      renderClient->Stop();
      captureClient->Stop();
      if (hMmcss) AvRevertMmThreadCharacteristics(hMmcss);
      CloseHandle(renderEvent);
      CloseHandle(captureEvent);
      SafeRelease(renderSvc);
      SafeRelease(captureSvc);
      SafeRelease(renderClient);
      SafeRelease(captureClient);
      if (wComOwned) CoUninitialize();
    });

    out_info.active_backend = kind();
    out_info.device_id = (exclusive_mode_ ? "wasapi-ex:" : "wasapi-sh:") + rawDevIdOut;
    out_info.device_name = friendlyName;
    out_info.driver_name =
        exclusive_mode_ ? "Windows WASAPI Exclusive (Event)" : "Windows WASAPI Shared";
    out_info.sample_rate_hz = static_cast<int>(savedRenderFmt.Format.nSamplesPerSec);
    out_info.buffer_frames = static_cast<int>(renderBufFrames);
    out_info.input_channels = negotiatedInCh;
    out_info.output_channels = negotiatedOutCh;
    out_info.exclusive_mode = exclusive_mode_;
    out_info.synchronized_adc_dac_callback = true;
    out_info.reported_input_latency_ms =
        captureLatHns > 0 ? static_cast<double>(captureLatHns) / 10000.0 : -1.0;
    out_info.reported_output_latency_ms =
        renderLatHns > 0 ? static_cast<double>(renderLatHns) / 10000.0 : -1.0;
    return true;
  }

  void stop_and_close() override {
    running_.store(false, std::memory_order_release);
    if (worker_thread_.joinable()) {
      worker_thread_.join();
    }
  }

  bool is_running() const override { return running_.load(std::memory_order_acquire); }

 private:
  bool exclusive_mode_;
  std::atomic<bool> running_{false};
  std::thread worker_thread_;
};

}  // namespace

std::unique_ptr<INativeAudioBackend> CreateWindowsWasapiBackend(bool exclusive_mode) {
  return std::make_unique<WasapiAudioBackend>(exclusive_mode);
}

}  // namespace case_native

#endif  // _WIN32
