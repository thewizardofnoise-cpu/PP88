#ifdef _WIN32

#include "native_audio_backend.hpp"

#include <windows.h>
#include <objbase.h>

#include <algorithm>
#include <array>
#include <atomic>
#include <cctype>
#include <cstring>
#include <mutex>
#include <string>
#include <vector>

#if CASE_ENABLE_ASIO
#include "asio.h"
#include "asiodrivers.h"
#endif

namespace case_native {

namespace {

std::string WideToUtf8(const wchar_t* wstr) {
  if (!wstr || !*wstr) return {};
  const int needed = WideCharToMultiByte(CP_UTF8, 0, wstr, -1, nullptr, 0, nullptr, nullptr);
  if (needed <= 1) return {};
  std::string out(static_cast<std::size_t>(needed - 1), '\0');
  WideCharToMultiByte(CP_UTF8, 0, wstr, -1, out.data(), needed, nullptr, nullptr);
  return out;
}

std::string ExtractManufacturerHint(const std::string& label) {
  std::string lower = label;
  std::transform(lower.begin(), lower.end(), lower.begin(), [](unsigned char c) {
    return static_cast<char>(std::tolower(c));
  });
  if (lower.find("presonus") != std::string::npos || lower.find("audiobox") != std::string::npos) {
    return "PreSonus";
  }
  if (lower.find("focusrite") != std::string::npos || lower.find("scarlett") != std::string::npos) {
    return "Focusrite";
  }
  if (lower.find("steinberg") != std::string::npos || lower.find("ur22") != std::string::npos ||
      lower.find("ur44") != std::string::npos) {
    return "Steinberg";
  }
  if (lower.find("rme") != std::string::npos || lower.find("babyface") != std::string::npos ||
      lower.find("fireface") != std::string::npos) {
    return "RME";
  }
  if (lower.find("motu") != std::string::npos) return "MOTU";
  if (lower.find("behringer") != std::string::npos || lower.find("umc") != std::string::npos) {
    return "Behringer";
  }
  if (lower.find("universal audio") != std::string::npos || lower.find("volt") != std::string::npos ||
      lower.find("apollo") != std::string::npos) {
    return "Universal Audio";
  }
  if (lower.find("audient") != std::string::npos) return "Audient";
  if (lower.find("solid state logic") != std::string::npos || lower.find("ssl") != std::string::npos) {
    return "SSL";
  }
  if (lower.find("tascam") != std::string::npos) return "TASCAM";
  if (lower.find("asio4all") != std::string::npos) return "ASIO4ALL";
  return "Generic ASIO Driver";
}

struct RegistryAsioEntry {
  std::string key_name;
  std::string description;
  std::string clsid;
};

std::vector<RegistryAsioEntry> ScanWindowsAsioRegistry() {
  std::vector<RegistryAsioEntry> entries;
  HKEY hAsio = nullptr;
  if (RegOpenKeyExW(HKEY_LOCAL_MACHINE, L"SOFTWARE\\ASIO", 0, KEY_READ, &hAsio) != ERROR_SUCCESS) {
    return entries;
  }

  wchar_t subkeyName[256]{};
  for (DWORD idx = 0;; ++idx) {
    DWORD subkeyLen = static_cast<DWORD>(std::size(subkeyName));
    if (RegEnumKeyExW(hAsio, idx, subkeyName, &subkeyLen, nullptr, nullptr, nullptr, nullptr) !=
        ERROR_SUCCESS) {
      break;
    }
    HKEY hSub = nullptr;
    if (RegOpenKeyExW(hAsio, subkeyName, 0, KEY_READ, &hSub) == ERROR_SUCCESS) {
      wchar_t clsidBuf[128]{};
      wchar_t descBuf[256]{};
      DWORD clsidSize = sizeof(clsidBuf);
      DWORD descSize = sizeof(descBuf);
      RegQueryValueExW(hSub, L"CLSID", nullptr, nullptr, reinterpret_cast<LPBYTE>(clsidBuf),
                       &clsidSize);
      RegQueryValueExW(hSub, L"Description", nullptr, nullptr, reinterpret_cast<LPBYTE>(descBuf),
                       &descSize);
      RegCloseKey(hSub);

      RegistryAsioEntry e;
      e.key_name = WideToUtf8(subkeyName);
      e.description = descBuf[0] ? WideToUtf8(descBuf) : e.key_name;
      e.clsid = WideToUtf8(clsidBuf);
      if (!e.clsid.empty()) {
        entries.push_back(std::move(e));
      }
    }
  }
  RegCloseKey(hAsio);
  return entries;
}

#if CASE_ENABLE_ASIO
constexpr int kMaxAsioChannels = 32;

inline float ConvertSampleToFloat(const void* ptr, ASIOSampleType type, int index) noexcept {
  switch (type) {
    case ASIOSTFloat32LSB:
      return reinterpret_cast<const float*>(ptr)[index];
    case ASIOSTFloat64LSB:
      return static_cast<float>(reinterpret_cast<const double*>(ptr)[index]);
    case ASIOSTInt32LSB:
    case ASIOSTInt32LSB24:
      return static_cast<float>(reinterpret_cast<const int32_t*>(ptr)[index]) *
             (1.0f / 2147483648.0f);
    case ASIOSTInt16LSB:
      return static_cast<float>(reinterpret_cast<const int16_t*>(ptr)[index]) * (1.0f / 32768.0f);
    case ASIOSTInt24LSB: {
      const auto* b = reinterpret_cast<const uint8_t*>(ptr) + index * 3;
      const int32_t v = (static_cast<int32_t>(static_cast<int8_t>(b[2])) << 16) |
                        (static_cast<int32_t>(b[1]) << 8) | static_cast<int32_t>(b[0]);
      return static_cast<float>(v) * (1.0f / 8388608.0f);
    }
    default:
      return 0.0f;
  }
}

inline void ConvertFloatToSample(float val, void* ptr, ASIOSampleType type, int index) noexcept {
  const float clamped = val < -1.0f ? -1.0f : (val > 1.0f ? 1.0f : val);
  switch (type) {
    case ASIOSTFloat32LSB:
      reinterpret_cast<float*>(ptr)[index] = clamped;
      break;
    case ASIOSTFloat64LSB:
      reinterpret_cast<double*>(ptr)[index] = static_cast<double>(clamped);
      break;
    case ASIOSTInt32LSB:
    case ASIOSTInt32LSB24:
      reinterpret_cast<int32_t*>(ptr)[index] =
          static_cast<int32_t>(clamped * 2147483647.0f);
      break;
    case ASIOSTInt16LSB:
      reinterpret_cast<int16_t*>(ptr)[index] = static_cast<int16_t>(clamped * 32767.0f);
      break;
    case ASIOSTInt24LSB: {
      const int32_t v = static_cast<int32_t>(clamped * 8388607.0f);
      auto* b = reinterpret_cast<uint8_t*>(ptr) + index * 3;
      b[0] = static_cast<uint8_t>(v & 0xFF);
      b[1] = static_cast<uint8_t>((v >> 8) & 0xFF);
      b[2] = static_cast<uint8_t>((v >> 16) & 0xFF);
      break;
    }
    default:
      break;
  }
}

std::atomic<class AsioAudioBackend*> g_active_asio_instance{nullptr};
#endif  // CASE_ENABLE_ASIO

class AsioAudioBackend final : public INativeAudioBackend {
 public:
  AsioAudioBackend() = default;
  ~AsioAudioBackend() override { stop_and_close(); }

  BackendKind kind() const override { return BackendKind::kAsio; }
  bool is_compiled_for_current_os() const override { return true; }
  bool is_asio_sdk_compiled() const override {
#if CASE_ENABLE_ASIO
    return true;
#else
    return false;
#endif
  }

  std::vector<NativeDeviceDescriptor> enumerate_devices() override {
    std::vector<NativeDeviceDescriptor> list;
    const auto regEntries = ScanWindowsAsioRegistry();
    for (std::size_t i = 0; i < regEntries.size(); ++i) {
      const auto& e = regEntries[i];
      NativeDeviceDescriptor desc;
      desc.id = "asio:" + e.key_name;
      desc.name = e.description;
      desc.backend = BackendKind::kAsio;
      desc.driver_name = e.key_name + " (ASIO)";
      desc.manufacturer_hint = ExtractManufacturerHint(e.description + " " + e.key_name);
      desc.max_input_channels = 8;
      desc.max_output_channels = 8;
      desc.supported_sample_rates_hz = {44100, 48000, 88200, 96000};
      desc.supported_buffer_frames = {64, 128, 256};
      desc.is_default = (i == 0);
      desc.is_exclusive_capable = true;
#if CASE_ENABLE_ASIO
      desc.available = true;
#else
      desc.available = false;
      desc.unavailable_reason =
          "Driver ASIO detectado en Registro Windows, pero esta compilación no incluyó Steinberg ASIO SDK (-DCASE_ASIO_SDK_DIR). C.A.S.E. usa WASAPI Exclusive como alternativa automática.";
#endif
      list.push_back(std::move(desc));
    }
    return list;
  }

  bool open_and_start(
      const StreamConfig& config,
      DuplexAudioCallback audio_cb,
      void* audio_user_data,
      DeviceErrorCallback error_cb,
      StreamNegotiatedInfo& out_info,
      std::string& out_error) override {
#if !CASE_ENABLE_ASIO
    (void)config;
    (void)audio_cb;
    (void)audio_user_data;
    (void)error_cb;
    (void)out_info;
    out_error =
        "Steinberg ASIO SDK no enlazado en esta compilación (-DCASE_ASIO_SDK_DIR requerido para IASIO).";
    return false;
#else
    std::lock_guard<std::mutex> lock(lifecycle_mutex_);
    stop_and_close_locked();

    const auto regEntries = ScanWindowsAsioRegistry();
    if (regEntries.empty()) {
      out_error = "No se encontraron drivers ASIO registrados en HKLM\\SOFTWARE\\ASIO.";
      return false;
    }

    const RegistryAsioEntry* chosen = &regEntries[0];
    if (!config.device_id.empty() && config.device_id != "default") {
      for (const auto& entry : regEntries) {
        if (("asio:" + entry.key_name) == config.device_id ||
            entry.key_name == config.device_id ||
            entry.description == config.device_id) {
          chosen = &entry;
          break;
        }
      }
    }

    const HRESULT comHr = CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED);
    com_initialized_on_open_ = (comHr == S_OK || comHr == S_FALSE);

    std::string mutableDriverName = chosen->key_name;
    if (!asio_drivers_.loadDriver(mutableDriverName.data())) {
      if (com_initialized_on_open_) {
        CoUninitialize();
        com_initialized_on_open_ = false;
      }
      out_error = "No se pudo cargar el driver ASIO: " + chosen->description;
      return false;
    }
    driver_loaded_ = true;

    ASIODriverInfo driverInfo{};
    driverInfo.asioVersion = 2;
    if (ASIOInit(&driverInfo) != ASE_OK) {
      asio_drivers_.removeCurrentDriver();
      driver_loaded_ = false;
      if (com_initialized_on_open_) {
        CoUninitialize();
        com_initialized_on_open_ = false;
      }
      out_error = std::string("ASIOInit falló para ") + chosen->description + ": " +
                  driverInfo.errorMessage;
      return false;
    }

    long inChTotal = 0;
    long outChTotal = 0;
    ASIOGetChannels(&inChTotal, &outChTotal);
    const int activeInCh =
        std::max(1, std::min<int>({config.input_channels, static_cast<int>(inChTotal), kMaxAsioChannels}));
    const int activeOutCh =
        std::max(2, std::min<int>({config.output_channels, static_cast<int>(outChTotal), kMaxAsioChannels}));

    long minSize = 0, maxSize = 0, prefSize = 0, gran = 0;
    ASIOGetBufferSize(&minSize, &maxSize, &prefSize, &gran);
    long chosenBuffer = config.buffer_frames > 0 ? config.buffer_frames : prefSize;
    if (minSize > 0 && chosenBuffer < minSize) chosenBuffer = minSize;
    if (maxSize > 0 && chosenBuffer > maxSize) chosenBuffer = maxSize;

    const double targetRate =
        static_cast<double>(config.sample_rate_hz > 0 ? config.sample_rate_hz : 48000);
    if (ASIOCanSampleRate(targetRate) == ASE_OK) {
      ASIOSetSampleRate(targetRate);
    }
    double actualRate = targetRate;
    ASIOGetSampleRate(&actualRate);

    const std::size_t totalBuffers = static_cast<std::size_t>(activeInCh + activeOutCh);
    buffer_infos_.assign(totalBuffers, ASIOBufferInfo{});
    channel_infos_.assign(totalBuffers, ASIOChannelInfo{});

    for (int i = 0; i < activeInCh; ++i) {
      buffer_infos_[i].isInput = ASIOTrue;
      buffer_infos_[i].channelNum = i;
    }
    for (int o = 0; o < activeOutCh; ++o) {
      buffer_infos_[activeInCh + o].isInput = ASIOFalse;
      buffer_infos_[activeInCh + o].channelNum = o;
    }

    // Pre-allocate all planar float scratch buffers BEFORE starting RT callback (0 alloc in callback)
    in_scratch_.assign(activeInCh, std::vector<float>(chosenBuffer, 0.0f));
    out_scratch_.assign(activeOutCh, std::vector<float>(chosenBuffer, 0.0f));
    in_ptrs_.resize(activeInCh);
    out_ptrs_.resize(activeOutCh);
    for (int i = 0; i < activeInCh; ++i) in_ptrs_[i] = in_scratch_[i].data();
    for (int o = 0; o < activeOutCh; ++o) out_ptrs_[o] = out_scratch_[o].data();

    active_in_channels_ = activeInCh;
    active_out_channels_ = activeOutCh;
    negotiated_buffer_frames_ = static_cast<int>(chosenBuffer);
    audio_cb_ = audio_cb;
    audio_user_data_ = audio_user_data;
    error_cb_ = std::move(error_cb);

    callbacks_.bufferSwitch = &AsioAudioBackend::StaticBufferSwitch;
    callbacks_.sampleRateDidChange = &AsioAudioBackend::StaticSampleRateChanged;
    callbacks_.asioMessage = &AsioAudioBackend::StaticAsioMessage;
    callbacks_.bufferSwitchTimeInfo = &AsioAudioBackend::StaticBufferSwitchTimeInfo;

    g_active_asio_instance.store(this, std::memory_order_release);
    if (ASIOCreateBuffers(buffer_infos_.data(), static_cast<long>(totalBuffers), chosenBuffer,
                          &callbacks_) != ASE_OK) {
      g_active_asio_instance.store(nullptr, std::memory_order_release);
      ASIOExit();
      asio_drivers_.removeCurrentDriver();
      driver_loaded_ = false;
      if (com_initialized_on_open_) {
        CoUninitialize();
        com_initialized_on_open_ = false;
      }
      out_error = "ASIOCreateBuffers falló (buffer solicitado: " + std::to_string(chosenBuffer) + ").";
      return false;
    }

    for (std::size_t idx = 0; idx < totalBuffers; ++idx) {
      channel_infos_[idx].channel = buffer_infos_[idx].channelNum;
      channel_infos_[idx].isInput = buffer_infos_[idx].isInput;
      ASIOGetChannelInfo(&channel_infos_[idx]);
    }

    long inLatSamples = 0, outLatSamples = 0;
    ASIOGetLatencies(&inLatSamples, &outLatSamples);

    running_.store(true, std::memory_order_release);
    if (ASIOStart() != ASE_OK) {
      running_.store(false, std::memory_order_release);
      ASIODisposeBuffers();
      g_active_asio_instance.store(nullptr, std::memory_order_release);
      ASIOExit();
      asio_drivers_.removeCurrentDriver();
      driver_loaded_ = false;
      if (com_initialized_on_open_) {
        CoUninitialize();
        com_initialized_on_open_ = false;
      }
      out_error = "ASIOStart falló al iniciar stream full-duplex.";
      return false;
    }

    out_info.active_backend = BackendKind::kAsio;
    out_info.device_id = "asio:" + chosen->key_name;
    out_info.device_name = chosen->description;
    out_info.driver_name = chosen->key_name + " (ASIO)";
    out_info.sample_rate_hz = static_cast<int>(actualRate);
    out_info.buffer_frames = static_cast<int>(chosenBuffer);
    out_info.input_channels = activeInCh;
    out_info.output_channels = activeOutCh;
    out_info.exclusive_mode = true;
    out_info.synchronized_adc_dac_callback = true;
    out_info.reported_input_latency_ms =
        actualRate > 0 ? (static_cast<double>(inLatSamples) * 1000.0 / actualRate) : -1.0;
    out_info.reported_output_latency_ms =
        actualRate > 0 ? (static_cast<double>(outLatSamples) * 1000.0 / actualRate) : -1.0;
    return true;
#endif
  }

  void stop_and_close() override {
#if CASE_ENABLE_ASIO
    std::lock_guard<std::mutex> lock(lifecycle_mutex_);
    stop_and_close_locked();
#endif
  }

  bool is_running() const override { return running_.load(std::memory_order_acquire); }

 private:
#if CASE_ENABLE_ASIO
  void stop_and_close_locked() {
    if (running_.exchange(false, std::memory_order_acq_rel)) {
      ASIOStop();
      ASIODisposeBuffers();
      ASIOExit();
    }
    if (driver_loaded_) {
      asio_drivers_.removeCurrentDriver();
      driver_loaded_ = false;
    }
    if (com_initialized_on_open_) {
      CoUninitialize();
      com_initialized_on_open_ = false;
    }
    AsioAudioBackend* expected = this;
    g_active_asio_instance.compare_exchange_strong(expected, nullptr, std::memory_order_release);
  }

  void on_buffer_switch(long doubleBufferIndex) noexcept {
    if (!running_.load(std::memory_order_acquire) || !audio_cb_) return;
    const int frames = negotiated_buffer_frames_;
    for (int ch = 0; ch < active_in_channels_; ++ch) {
      const void* raw = buffer_infos_[ch].buffers[doubleBufferIndex];
      const ASIOSampleType st = channel_infos_[ch].type;
      float* dst = in_scratch_[ch].data();
      for (int i = 0; i < frames; ++i) {
        dst[i] = ConvertSampleToFloat(raw, st, i);
      }
    }

    audio_cb_(audio_user_data_, in_ptrs_.data(), active_in_channels_, out_ptrs_.data(),
              active_out_channels_, frames);

    for (int ch = 0; ch < active_out_channels_; ++ch) {
      void* raw = buffer_infos_[active_in_channels_ + ch].buffers[doubleBufferIndex];
      const ASIOSampleType st = channel_infos_[active_in_channels_ + ch].type;
      const float* src = out_scratch_[ch].data();
      for (int i = 0; i < frames; ++i) {
        ConvertFloatToSample(src[i], raw, st, i);
      }
    }
    ASIOOutputReady();
  }

  static void StaticBufferSwitch(long idx, ASIOBool /*directProcess*/) {
    auto* inst = g_active_asio_instance.load(std::memory_order_acquire);
    if (inst) inst->on_buffer_switch(idx);
  }
  static ASIOTime* StaticBufferSwitchTimeInfo(ASIOTime* params, long idx, ASIOBool /*direct*/) {
    auto* inst = g_active_asio_instance.load(std::memory_order_acquire);
    if (inst) inst->on_buffer_switch(idx);
    return params;
  }
  static void StaticSampleRateChanged(ASIOSampleRate /*sRate*/) {}
  static long StaticAsioMessage(long selector, long value, void* /*message*/, double* /*opt*/) {
    switch (selector) {
      case kAsioSelectorSupported:
        return (value == kAsioResetRequest || value == kAsioEngineVersion ||
                value == kAsioResyncRequest)
                   ? 1L
                   : 0L;
      case kAsioEngineVersion:
        return 2L;
      case kAsioResetRequest: {
        auto* inst = g_active_asio_instance.load(std::memory_order_acquire);
        if (inst && inst->error_cb_) {
          inst->error_cb_(RtDriverErrorCode::kAsioResetRequest, true);
        }
        return 1L;
      }
      case kAsioResyncRequest:
        return 1L;
      default:
        return 0L;
    }
  }

  std::mutex lifecycle_mutex_;
  AsioDrivers asio_drivers_;
  bool driver_loaded_ = false;
  bool com_initialized_on_open_ = false;
  ASIOCallbacks callbacks_{};
  std::vector<ASIOBufferInfo> buffer_infos_;
  std::vector<ASIOChannelInfo> channel_infos_;
  std::vector<std::vector<float>> in_scratch_;
  std::vector<std::vector<float>> out_scratch_;
  std::vector<const float*> in_ptrs_;
  std::vector<float*> out_ptrs_;
  int active_in_channels_ = 2;
  int active_out_channels_ = 2;
  int negotiated_buffer_frames_ = 64;
  DuplexAudioCallback audio_cb_ = nullptr;
  void* audio_user_data_ = nullptr;
  DeviceErrorCallback error_cb_;
#endif
  std::atomic<bool> running_{false};
};

}  // namespace

std::unique_ptr<INativeAudioBackend> CreateWindowsAsioBackend() {
  return std::make_unique<AsioAudioBackend>();
}

}  // namespace case_native

#endif  // _WIN32
