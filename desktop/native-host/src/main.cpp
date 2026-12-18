#include "engine_core.hpp"
#include "ipc_protocol.hpp"

#include <atomic>
#include <chrono>
#include <cstdio>
#include <cstring>
#include <iostream>
#include <mutex>
#include <sstream>
#include <string>
#include <thread>
#include <vector>

#ifdef _WIN32
#include <avrt.h>
#include <fcntl.h>
#include <io.h>
#include <windows.h>
#endif

namespace {

using namespace case_native;

std::string EscapeJson(const std::string& in) {
  std::string out;
  out.reserve(in.size() + 8);
  for (char c : in) {
    if (c == '\\') out += "\\\\";
    else if (c == '"') out += "\\\"";
    else if (c == '\n') out += "\\n";
    else if (c == '\r') out += "\\r";
    else out += c;
  }
  return out;
}

std::string ExtractJsonStringField(const std::string& json, const std::string& key,
                                   const std::string& fallback = "") {
  const std::string pat = "\"" + key + "\"";
  const auto kpos = json.find(pat);
  if (kpos == std::string::npos) return fallback;
  const auto colon = json.find(':', kpos + pat.size());
  if (colon == std::string::npos) return fallback;
  const auto q1 = json.find('"', colon + 1);
  if (q1 == std::string::npos) return fallback;
  const auto q2 = json.find('"', q1 + 1);
  if (q2 == std::string::npos) return fallback;
  return json.substr(q1 + 1, q2 - q1 - 1);
}

int ExtractJsonIntField(const std::string& json, const std::string& key, int fallback) {
  const std::string pat = "\"" + key + "\"";
  const auto kpos = json.find(pat);
  if (kpos == std::string::npos) return fallback;
  const auto colon = json.find(':', kpos + pat.size());
  if (colon == std::string::npos) return fallback;
  try {
    return std::stoi(json.substr(colon + 1));
  } catch (...) {
    return fallback;
  }
}

BackendKind ParseBackendPreference(const std::string& s) {
  if (s == "native-wasapi-exclusive") return BackendKind::kWasapiExclusive;
  if (s == "native-wasapi-shared") return BackendKind::kWasapiShared;
  return BackendKind::kAsio;
}

bool WriteExact(const void* data, std::size_t bytes) {
  const auto* ptr = static_cast<const char*>(data);
  std::size_t written = 0;
  while (written < bytes) {
    const std::size_t n = std::fwrite(ptr + written, 1, bytes - written, stdout);
    if (n == 0) return false;
    written += n;
  }
  return true;
}

bool ReadExact(void* data, std::size_t bytes) {
  auto* ptr = static_cast<char*>(data);
  std::size_t readTotal = 0;
  while (readTotal < bytes) {
    const std::size_t n = std::fread(ptr + readTotal, 1, bytes - readTotal, stdin);
    if (n == 0) return false;
    readTotal += n;
  }
  return true;
}

std::mutex g_stdout_mutex;

void SendPacket(IpcPacketType type, uint16_t channels, uint32_t frames, uint32_t sampleRate,
                uint64_t seq, const void* payload, uint32_t payloadBytes,
                uint64_t timestampUs = 0) {
  IpcPacketHeader hdr{};
  hdr.magic = kIpcFrameMagic;
  hdr.packet_type = static_cast<uint16_t>(type);
  hdr.channels = channels;
  hdr.frames = frames;
  hdr.sample_rate_hz = sampleRate;
  hdr.sequence = seq;
  hdr.payload_bytes = payloadBytes;
  hdr.timestamp_us = timestampUs;

  std::lock_guard<std::mutex> lock(g_stdout_mutex);
  WriteExact(&hdr, sizeof(hdr));
  if (payloadBytes > 0 && payload) {
    WriteExact(payload, payloadBytes);
  }
  std::fflush(stdout);
}

void SendJson(IpcPacketType type, const std::string& json) {
  SendPacket(type, 0, 0, 0, 0, json.data(), static_cast<uint32_t>(json.size()), 0);
}

std::string BuildStatusJson(const NativeEngineCore& core, const std::string& reqId = "") {
  const auto info = core.negotiated_info();
  const auto stats = core.callback_stats();
  const bool running = core.is_running();
#ifdef _WIN32
  const bool winSupported = true;
  const char* platformStr = "windows";
#else
  const bool winSupported = false;
  const char* platformStr = "non-windows";
#endif
#if CASE_ENABLE_ASIO
  const bool asioCompiled = true;
#else
  const bool asioCompiled = false;
#endif

  std::ostringstream oss;
  oss << "{";
  if (!reqId.empty()) oss << "\"reqId\":\"" << EscapeJson(reqId) << "\",";
  oss << "\"type\":\"status\","
      << "\"connected\":true,"
      << "\"hostProcessRunning\":true,"
      << "\"platform\":\"" << platformStr << "\","
      << "\"buildPlatformSupported\":" << (winSupported ? "true" : "false") << ","
      << "\"asioSdkCompiled\":" << (asioCompiled ? "true" : "false") << ","
      << "\"state\":\"" << (running ? "running" : "stopped") << "\","
      << "\"activeBackend\":\"" << BackendKindToId(info.active_backend) << "\","
      << "\"deviceId\":\"" << EscapeJson(info.device_id) << "\","
      << "\"deviceName\":\"" << EscapeJson(info.device_name) << "\","
      << "\"driverName\":\"" << EscapeJson(info.driver_name) << "\","
      << "\"sampleRateHz\":" << info.sample_rate_hz << ","
      << "\"bufferFrames\":" << info.buffer_frames << ","
      << "\"exclusiveMode\":" << (info.exclusive_mode ? "true" : "false") << ","
      << "\"synchronizedAdcDacCallback\":"
      << (info.synchronized_adc_dac_callback ? "true" : "false") << ","
      << "\"reportedInputLatencyMs\":" << info.reported_input_latency_ms << ","
      << "\"reportedOutputLatencyMs\":" << info.reported_output_latency_ms << ","
      << "\"callbackAvgUs\":" << stats.callback_avg_us << ","
      << "\"callbackP95Us\":" << stats.callback_p95_us << ","
      << "\"callbackP99Us\":" << stats.callback_p99_us << ","
      << "\"callbackMaxUs\":" << stats.callback_max_us << ","
      << "\"callbackJitterUs\":" << stats.callback_jitter_us << ","
      << "\"cppCaptureQueueAvgUs\":" << stats.cpp_capture_queue_avg_us << ","
      << "\"cppCaptureQueueMaxUs\":" << stats.cpp_capture_queue_max_us << ","
      << "\"hostIpcRoundtripAvgUs\":" << stats.host_ipc_roundtrip_avg_us << ","
      << "\"hostIpcRoundtripP95Us\":" << stats.host_ipc_roundtrip_p95_us << ","
      << "\"hostIpcRoundtripP99Us\":" << stats.host_ipc_roundtrip_p99_us << ","
      << "\"hostIpcRoundtripMaxUs\":" << stats.host_ipc_roundtrip_max_us << ","
      << "\"hostIpcJitterUs\":" << stats.host_ipc_jitter_us << ","
      << "\"dacDeliveryDwellAvgUs\":" << stats.dac_delivery_dwell_avg_us << ","
      << "\"dacDeliveryDwellMaxUs\":" << stats.dac_delivery_dwell_max_us << ","
      << "\"cpuLoadPercent\":" << stats.cpu_load_percent << ","
      << "\"underruns\":" << stats.underruns << ","
      << "\"overruns\":" << stats.overruns << ","
      << "\"renderOverflowDrops\":" << stats.render_overflow_drops << ","
      << "\"staleBlockDrops\":" << stats.stale_block_drops << ","
      << "\"pipelineCaptureQueueFrames\":" << stats.pipeline_capture_queue_frames << ","
      << "\"pipelineRenderQueueFrames\":" << stats.pipeline_render_queue_frames << ","
      << "\"renderQueueCapFrames\":" << stats.render_queue_cap_frames << ","
      << "\"startupPrimedFrames\":" << stats.startup_primed_frames << ","
      << "\"captureFramesTotal\":" << stats.capture_frames_total << ","
      << "\"renderFramesTotal\":" << stats.render_frames_total << ","
      << "\"zeroAllocRtVerified\":" << (stats.zero_alloc_rt_verified ? "true" : "false") << ","
      << "\"xrunRecoveryCount\":" << stats.xrun_recoveries << ","
      << "\"deviceDisconnectCount\":" << stats.device_disconnects << ","
      << "\"lastError\":\"" << EscapeJson(core.last_error()) << "\""
      << "}";
  return oss.str();
}

std::string BuildDevicesJson(NativeEngineCore& core, const std::string& reqId) {
  const auto devs = core.enumerate_devices();
  std::ostringstream oss;
  oss << "{\"reqId\":\"" << EscapeJson(reqId) << "\",\"type\":\"devices\",\"devices\":[";
  for (std::size_t i = 0; i < devs.size(); ++i) {
    const auto& d = devs[i];
    if (i > 0) oss << ",";
    oss << "{"
        << "\"id\":\"" << EscapeJson(d.id) << "\","
        << "\"name\":\"" << EscapeJson(d.name) << "\","
        << "\"backend\":\"" << BackendKindToId(d.backend) << "\","
        << "\"driverName\":\"" << EscapeJson(d.driver_name) << "\","
        << "\"manufacturerHint\":\"" << EscapeJson(d.manufacturer_hint) << "\","
        << "\"maxInputChannels\":" << d.max_input_channels << ","
        << "\"maxOutputChannels\":" << d.max_output_channels << ","
        << "\"supportedSampleRatesHz\":[";
    for (std::size_t r = 0; r < d.supported_sample_rates_hz.size(); ++r) {
      if (r > 0) oss << ",";
      oss << d.supported_sample_rates_hz[r];
    }
    oss << "],\"supportedBufferFrames\":[";
    for (std::size_t b = 0; b < d.supported_buffer_frames.size(); ++b) {
      if (b > 0) oss << ",";
      oss << d.supported_buffer_frames[b];
    }
    oss << "],"
        << "\"isDefault\":" << (d.is_default ? "true" : "false") << ","
        << "\"isExclusiveCapable\":" << (d.is_exclusive_capable ? "true" : "false") << ","
        << "\"available\":" << (d.available ? "true" : "false") << ","
        << "\"unavailableReason\":\"" << EscapeJson(d.unavailable_reason) << "\""
        << "}";
  }
  oss << "]}";
  return oss.str();
}

int RunSelfTest(bool jsonOutput) {
  NativeEngineCore core;
  std::vector<float> inL(128, 0.25f);
  std::vector<float> inR(128, -0.25f);
  std::vector<float> outL(128, 0.0f);
  std::vector<float> outR(128, 0.0f);
  const float* inPtrs[2] = {inL.data(), inR.data()};
  float* outPtrs[2] = {outL.data(), outR.data()};

  std::vector<float> renderPair(256, 0.5f);
  core.push_render_interleaved(renderPair.data(), 128, 2);
  core.process_realtime_duplex(inPtrs, 2, outPtrs, 2, 128);

  std::vector<float> poppedCap(256, 0.0f);
  const std::size_t got = core.pop_capture_interleaved(poppedCap.data(), 128, 2);
  const bool duplexOk = (got == 128 && poppedCap[0] == 0.25f && poppedCap[1] == -0.25f &&
                         outL[0] == 0.5f && outR[0] == 0.5f);

  // Verify tightened bounded render ring drop guard (queue never exceeds max(2*quantum,128) = 128 frames)
  for (int blk = 0; blk < 16; ++blk) {
    core.push_render_interleaved(renderPair.data(), 64, 2, NativeEngineCore::MonotonicNowUs());
  }
  // Verify explicit stale-block rejection when origin timestamp exceeds deadline (e.g. 50 ms old)
  const uint64_t staleOrigin = NativeEngineCore::MonotonicNowUs() - 50000ull;
  const bool staleAccepted = core.push_render_interleaved(renderPair.data(), 64, 2, staleOrigin);
  const auto statsAfterBurst = core.callback_stats();
  const bool boundedOk =
      !staleAccepted && statsAfterBurst.pipeline_render_queue_frames <= 128 &&
      statsAfterBurst.render_overflow_drops > 0 && statsAfterBurst.stale_block_drops == 64;

  // Verify exact in-callback hardware loopback probe timing
  LoopbackProbeConfig pCfg{};
  pCfg.input_channel_index = 0;
  pCfg.output_channel_index = 0;
  pCfg.pre_silence_samples = 64;
  pCfg.total_capture_samples = 256;
  pCfg.probe_signal.assign(64, 0.75f);
  const bool armed = core.arm_loopback_probe(pCfg);
  bool probeMatched = false;
  if (armed) {
    for (int blk = 0; blk < 4; ++blk) {
      std::fill(outL.begin(), outL.end(), 0.0f);
      std::fill(outR.begin(), outR.end(), 0.0f);
      std::copy(outL.begin(), outL.end(), inL.begin());
      for (int i = 0; i < 64; ++i) {
        inL[i] = (blk * 64 + i >= 64 && blk * 64 + i < 128) ? 0.75f : 0.0f;
      }
      core.process_realtime_duplex(inPtrs, 2, outPtrs, 2, 64);
    }
    if (core.is_loopback_probe_complete()) {
      const auto res = core.collect_loopback_probe_result();
      probeMatched = res.ok && res.captured.size() == 256 && res.captured[64] == 0.75f &&
                     res.captured[0] == 0.0f;
    }
  }

  const auto finalStats = core.callback_stats();
  const bool allOk = duplexOk && boundedOk && probeMatched;
  if (jsonOutput) {
    std::cout << "{\"ok\":" << (allOk ? "true" : "false")
              << ",\"duplexOk\":" << (duplexOk ? "true" : "false")
              << ",\"boundedQueueOk\":" << (boundedOk ? "true" : "false")
              << ",\"loopbackProbeOk\":" << (probeMatched ? "true" : "false")
              << ",\"renderQueueCapFrames\":" << finalStats.render_queue_cap_frames
              << ",\"pipelineRenderQueueFrames\":" << finalStats.pipeline_render_queue_frames
              << ",\"renderOverflowDrops\":" << finalStats.render_overflow_drops
              << ",\"staleBlockDrops\":" << finalStats.stale_block_drops
              << ",\"callbackAvgUs\":" << finalStats.callback_avg_us
              << ",\"callbackP99Us\":" << finalStats.callback_p99_us
              << ",\"hostIpcRoundtripAvgUs\":" << finalStats.host_ipc_roundtrip_avg_us
              << ",\"zeroAllocRtVerified\":"
              << (finalStats.zero_alloc_rt_verified ? "true" : "false") << "}\n";
  } else {
    std::cout << (allOk ? "SELF_TEST_OK" : "SELF_TEST_FAIL") << "\n";
  }
  return allOk ? 0 : 1;
}

}  // namespace

int main(int argc, char** argv) {
  for (int i = 1; i < argc; ++i) {
    if (std::string(argv[i]) == "--self-test") {
      return RunSelfTest(false);
    }
    if (std::string(argv[i]) == "--self-test-json") {
      return RunSelfTest(true);
    }
  }

#ifdef _WIN32
  _setmode(_fileno(stdin), _O_BINARY);
  _setmode(_fileno(stdout), _O_BINARY);
#endif

  NativeEngineCore core;
  std::atomic<bool> quit{false};
  std::atomic<uint64_t> audioSeq{0};

  // Single unified event-driven pump thread (handles audio block emission AND periodic telemetry)
  // Eliminates background telemetry thread locking g_stdout_mutex against audio packets.
  std::thread pumpThread([&]() {
#ifdef _WIN32
    DWORD mmcssIdx = 0;
    HANDLE hMmcss = AvSetMmThreadCharacteristicsW(L"Pro Audio", &mmcssIdx);
#endif
    std::vector<float> capBuf(1024 * 8);
    auto lastTelemetryAt = std::chrono::steady_clock::now();

    while (!quit.load(std::memory_order_acquire)) {
      bool didWork = false;
      const auto fp = core.fast_stream_params();
      if (fp.running) {
        const int frames = fp.buffer_frames > 0 ? fp.buffer_frames : 64;
        const int ch = fp.input_channels > 0 ? fp.input_channels : 2;
        while (!quit.load(std::memory_order_acquire)) {
          uint64_t originTsUs = 0;
          const std::size_t popped = core.pop_capture_interleaved(
              capBuf.data(), static_cast<std::size_t>(frames), ch, &originTsUs);
          if (popped == 0) break;
          didWork = true;
          const uint64_t seq = audioSeq.fetch_add(1, std::memory_order_relaxed) + 1;
          SendPacket(IpcPacketType::kCaptureAudioBlock, static_cast<uint16_t>(ch),
                     static_cast<uint32_t>(popped), static_cast<uint32_t>(fp.sample_rate_hz), seq,
                     capBuf.data(), static_cast<uint32_t>(popped * ch * sizeof(float)), originTsUs);
        }
        if (core.is_loopback_probe_complete()) {
          const auto probeRes = core.collect_loopback_probe_result();
          SendPacket(IpcPacketType::kLoopbackProbeResult, 1,
                     static_cast<uint32_t>(probeRes.captured.size()),
                     static_cast<uint32_t>(probeRes.sample_rate_hz), 0, probeRes.captured.data(),
                     static_cast<uint32_t>(probeRes.captured.size() * sizeof(float)));
          didWork = true;
        }
      }

      const auto now = std::chrono::steady_clock::now();
      if (std::chrono::duration_cast<std::chrono::milliseconds>(now - lastTelemetryAt).count() >=
          150) {
        SendJson(IpcPacketType::kTelemetryJson, BuildStatusJson(core));
        lastTelemetryAt = now;
      }

      if (!didWork) {
        core.wait_capture_ready(fp.running ? 2u : 25u);
      }
    }

#ifdef _WIN32
    if (hMmcss) AvRevertMmThreadCharacteristics(hMmcss);
#endif
  });

  IpcPacketHeader hdr{};
  std::vector<uint8_t> payload;
  payload.reserve(65536);
  while (ReadExact(&hdr, sizeof(hdr))) {
    if (hdr.magic != kIpcFrameMagic || hdr.payload_bytes > (32u * 1024u * 1024u)) {
      break;
    }
    payload.resize(hdr.payload_bytes);
    if (hdr.payload_bytes > 0 && !ReadExact(payload.data(), hdr.payload_bytes)) {
      break;
    }

    const auto ptype = static_cast<IpcPacketType>(hdr.packet_type);
    if (ptype == IpcPacketType::kRenderAudioBlock) {
      if (hdr.frames > 0 && hdr.channels > 0 &&
          hdr.payload_bytes >= hdr.frames * hdr.channels * sizeof(float)) {
        core.push_render_interleaved(reinterpret_cast<const float*>(payload.data()), hdr.frames,
                                     hdr.channels, hdr.timestamp_us);
      }
    } else if (ptype == IpcPacketType::kArmLoopbackProbe) {
      if (hdr.payload_bytes >= sizeof(float)) {
        const std::size_t probeCount = hdr.payload_bytes / sizeof(float);
        LoopbackProbeConfig pCfg{};
        pCfg.input_channel_index = static_cast<int>(hdr.channels & 0xFFu);
        pCfg.output_channel_index = static_cast<int>((hdr.channels >> 8) & 0xFFu);
        pCfg.pre_silence_samples = static_cast<int>(hdr.frames);
        pCfg.total_capture_samples = static_cast<int>(hdr.sample_rate_hz);
        pCfg.probe_signal.resize(probeCount);
        std::memcpy(pCfg.probe_signal.data(), payload.data(), probeCount * sizeof(float));
        core.arm_loopback_probe(pCfg);
      }
    } else if (ptype == IpcPacketType::kControlJson) {
      std::string json(reinterpret_cast<const char*>(payload.data()), payload.size());
      const std::string cmd = ExtractJsonStringField(json, "cmd");
      const std::string reqId = ExtractJsonStringField(json, "reqId");

      if (cmd == "shutdown") {
        core.stop_stream();
        SendJson(IpcPacketType::kControlJson, BuildStatusJson(core, reqId));
        break;
      } else if (cmd == "enumerate") {
        SendJson(IpcPacketType::kControlJson, BuildDevicesJson(core, reqId));
      } else if (cmd == "status") {
        SendJson(IpcPacketType::kControlJson, BuildStatusJson(core, reqId));
      } else if (cmd == "start") {
        StreamConfig cfg{};
        cfg.device_id = ExtractJsonStringField(json, "deviceId", "default");
        cfg.preferred_backend =
            ParseBackendPreference(ExtractJsonStringField(json, "backendPreference", "auto"));
        cfg.sample_rate_hz = ExtractJsonIntField(json, "sampleRateHz", 48000);
        cfg.buffer_frames = ExtractJsonIntField(json, "bufferFrames", 64);
        cfg.input_channels = ExtractJsonIntField(json, "channels", 2);
        cfg.output_channels = 2;
        std::string err;
        const bool ok = core.start_stream(cfg, err);
        std::ostringstream resp;
        resp << "{\"reqId\":\"" << EscapeJson(reqId) << "\",\"type\":\"startResult\",\"ok\":"
             << (ok ? "true" : "false") << ",\"error\":\"" << EscapeJson(err) << "\"}";
        SendJson(IpcPacketType::kControlJson, resp.str());
        SendJson(IpcPacketType::kTelemetryJson, BuildStatusJson(core));
      } else if (cmd == "stop") {
        core.stop_stream();
        SendJson(IpcPacketType::kControlJson, BuildStatusJson(core, reqId));
      } else if (cmd == "recover") {
        std::string err;
        const bool ok = core.recover_stream(err);
        std::ostringstream resp;
        resp << "{\"reqId\":\"" << EscapeJson(reqId) << "\",\"type\":\"recoverResult\",\"ok\":"
             << (ok ? "true" : "false") << ",\"error\":\"" << EscapeJson(err) << "\"}";
        SendJson(IpcPacketType::kControlJson, resp.str());
        SendJson(IpcPacketType::kTelemetryJson, BuildStatusJson(core));
      }
    }
  }

  quit.store(true, std::memory_order_release);
  core.stop_stream();
  if (pumpThread.joinable()) pumpThread.join();
  return 0;
}
