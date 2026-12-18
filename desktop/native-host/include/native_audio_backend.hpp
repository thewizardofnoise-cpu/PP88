#pragma once

#include <atomic>
#include <cstdint>
#include <functional>
#include <memory>
#include <string>
#include <vector>

namespace case_native {

enum class BackendKind {
  kAsio = 1,
  kWasapiExclusive = 2,
  kWasapiShared = 3,
  kCoreAudioStub = 4,
  kJackAlsaStub = 5,
};

inline const char* BackendKindToId(BackendKind kind) {
  switch (kind) {
    case BackendKind::kAsio:
      return "native-asio-bridge";
    case BackendKind::kWasapiExclusive:
      return "native-wasapi-exclusive";
    case BackendKind::kWasapiShared:
      return "native-wasapi-shared";
    case BackendKind::kCoreAudioStub:
      return "native-coreaudio-hal";
    case BackendKind::kJackAlsaStub:
      return "native-jack-alsa";
  }
  return "native-wasapi-shared";
}

enum class RtDriverErrorCode : uint32_t {
  kNone = 0,
  kAsioResetRequest = 1,
  kWasapiRenderDeviceInvalidated = 2,
  kWasapiCaptureDeviceInvalidated = 3,
  kWasapiRenderStartFailed = 4,
  kDeviceStreamLost = 5,
};

inline const char* RtDriverErrorCodeToMessage(RtDriverErrorCode code) {
  switch (code) {
    case RtDriverErrorCode::kNone:
      return "";
    case RtDriverErrorCode::kAsioResetRequest:
      return "El driver ASIO solicitó reset/reconfiguración o se desconectó.";
    case RtDriverErrorCode::kWasapiRenderDeviceInvalidated:
      return "Interfaz WASAPI desconectada en endpoint de salida (AUDCLNT_E_DEVICE_INVALIDATED).";
    case RtDriverErrorCode::kWasapiCaptureDeviceInvalidated:
      return "Interfaz WASAPI desconectada en endpoint de entrada (AUDCLNT_E_DEVICE_INVALIDATED).";
    case RtDriverErrorCode::kWasapiRenderStartFailed:
      return "Error en tiempo real al escribir o sincronizar stream WASAPI.";
    case RtDriverErrorCode::kDeviceStreamLost:
      return "Dispositivo de audio nativo desconectado.";
  }
  return "Error de dispositivo nativo.";
}

struct NativeDeviceDescriptor {
  std::string id;
  std::string name;
  BackendKind backend;
  std::string driver_name;
  std::string manufacturer_hint;
  int max_input_channels = 2;
  int max_output_channels = 2;
  std::vector<int> supported_sample_rates_hz;
  std::vector<int> supported_buffer_frames;
  bool is_default = false;
  bool is_exclusive_capable = false;
  bool available = true;
  std::string unavailable_reason;
};

struct StreamConfig {
  std::string device_id;
  BackendKind preferred_backend = BackendKind::kAsio;
  int sample_rate_hz = 48000;
  int buffer_frames = 64;
  int input_channels = 2;
  int output_channels = 2;
};

struct StreamNegotiatedInfo {
  BackendKind active_backend = BackendKind::kWasapiExclusive;
  std::string device_id;
  std::string device_name;
  std::string driver_name;
  int sample_rate_hz = 48000;
  int buffer_frames = 64;
  int input_channels = 2;
  int output_channels = 2;
  bool exclusive_mode = false;
  bool synchronized_adc_dac_callback = false;
  double reported_input_latency_ms = -1.0;
  double reported_output_latency_ms = -1.0;
};

struct RuntimeCallbackStats {
  uint64_t total_callbacks = 0;
  uint64_t underruns = 0;
  uint64_t overruns = 0;
  uint64_t render_overflow_drops = 0;
  uint64_t stale_block_drops = 0;
  uint64_t xrun_recoveries = 0;
  uint64_t device_disconnects = 0;
  uint64_t capture_frames_total = 0;
  uint64_t render_frames_total = 0;
  uint64_t startup_primed_frames = 0;
  uint32_t pipeline_capture_queue_frames = 0;
  uint32_t pipeline_render_queue_frames = 0;
  uint32_t render_queue_cap_frames = 128;

  // Stage-by-stage monotonic timing & percentiles (internal host telemetry, NOT physical RTL)
  double callback_avg_us = 0.0;
  double callback_p95_us = 0.0;
  double callback_p99_us = 0.0;
  double callback_max_us = 0.0;
  double callback_jitter_us = 0.0;

  double cpp_capture_queue_avg_us = 0.0;
  double cpp_capture_queue_max_us = 0.0;

  double host_ipc_roundtrip_avg_us = 0.0;
  double host_ipc_roundtrip_p95_us = 0.0;
  double host_ipc_roundtrip_p99_us = 0.0;
  double host_ipc_roundtrip_max_us = 0.0;
  double host_ipc_jitter_us = 0.0;

  double dac_delivery_dwell_avg_us = 0.0;
  double dac_delivery_dwell_max_us = 0.0;

  double cpu_load_percent = 0.0;
  bool zero_alloc_rt_verified = true;
};

/**
 * Full-duplex audio callback signature invoked inside the real-time audio thread.
 * MUST NOT allocate memory, lock mutexes, or perform disk/GUI/blocking I/O.
 */
using DuplexAudioCallback = void (*)(
    void* user_data,
    const float* const* input_channels,
    int num_input_channels,
    float* const* output_channels,
    int num_output_channels,
    int num_frames);

/**
 * Real-time-safe device error notification callback.
 * Uses fixed enum code so it never allocates std::string on RT/driver threads.
 */
using DeviceErrorCallback = std::function<void(RtDriverErrorCode code, bool disconnected)>;

class INativeAudioBackend {
 public:
  virtual ~INativeAudioBackend() = default;
  virtual BackendKind kind() const = 0;
  virtual bool is_compiled_for_current_os() const = 0;
  virtual bool is_asio_sdk_compiled() const { return false; }
  virtual std::vector<NativeDeviceDescriptor> enumerate_devices() = 0;
  virtual bool open_and_start(
      const StreamConfig& config,
      DuplexAudioCallback audio_cb,
      void* audio_user_data,
      DeviceErrorCallback error_cb,
      StreamNegotiatedInfo& out_info,
      std::string& out_error) = 0;
  virtual void stop_and_close() = 0;
  virtual bool is_running() const = 0;
};

// Factory helpers implemented per platform
std::unique_ptr<INativeAudioBackend> CreateWindowsAsioBackend();
std::unique_ptr<INativeAudioBackend> CreateWindowsWasapiBackend(bool exclusive_mode);
std::vector<NativeDeviceDescriptor> EnumerateAllNativeDevices();

}  // namespace case_native
