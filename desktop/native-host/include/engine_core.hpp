#pragma once

#include "native_audio_backend.hpp"
#include "ring_buffer.hpp"

#include <array>
#include <atomic>
#include <cstdint>
#include <memory>
#include <mutex>
#include <string>
#include <vector>

namespace case_native {

struct LoopbackProbeConfig {
  int input_channel_index = 0;
  int output_channel_index = 0;
  int pre_silence_samples = 0;
  int total_capture_samples = 0;
  std::vector<float> probe_signal;
};

struct LoopbackProbeCaptureResult {
  bool ok = false;
  std::vector<float> captured;
  int sample_rate_hz = 48000;
  int buffer_frames = 64;
  BackendKind backend = BackendKind::kWasapiExclusive;
  std::string driver_name;
  std::string device_name;
  int emit_start_sample_index = 0;
  uint64_t underruns_during_probe = 0;
  uint64_t overruns_during_probe = 0;
  std::string error;
};

struct FastStreamParams {
  bool running = false;
  int sample_rate_hz = 48000;
  int buffer_frames = 64;
  int input_channels = 2;
  int output_channels = 2;
};

/**
 * Fixed-size lock-free atomic sliding sample window (ZERO allocation, ZERO locks).
 * Used to compute P95, P99, max, and jitter off the RT audio thread.
 */
class AtomicTimingWindow {
 public:
  static constexpr std::size_t kWindowSize = 256;

  void reset() noexcept {
    count_.store(0, std::memory_order_relaxed);
    sum_us_.store(0, std::memory_order_relaxed);
    max_us_.store(0, std::memory_order_relaxed);
    for (auto& s : samples_) {
      s.store(0, std::memory_order_relaxed);
    }
  }

  void record(uint32_t sample_us) noexcept {
    const uint64_t idx = count_.fetch_add(1, std::memory_order_relaxed);
    samples_[idx & (kWindowSize - 1)].store(sample_us, std::memory_order_relaxed);
    sum_us_.fetch_add(sample_us, std::memory_order_relaxed);
    uint32_t prevMax = max_us_.load(std::memory_order_relaxed);
    while (sample_us > prevMax && !max_us_.compare_exchange_weak(prevMax, sample_us)) {
    }
  }

  struct Summary {
    double avg_us = 0.0;
    double p95_us = 0.0;
    double p99_us = 0.0;
    double max_us = 0.0;
    double jitter_us = 0.0;
  };

  Summary summarize() const noexcept;

 private:
  std::array<std::atomic<uint32_t>, kWindowSize> samples_{};
  std::atomic<uint64_t> count_{0};
  std::atomic<uint64_t> sum_us_{0};
  std::atomic<uint32_t> max_us_{0};
};

class NativeEngineCore {
 public:
  NativeEngineCore();
  ~NativeEngineCore();

  std::vector<NativeDeviceDescriptor> enumerate_devices();

  bool start_stream(const StreamConfig& config, std::string& out_error);
  void stop_stream();
  bool recover_stream(std::string& out_error);

  bool is_running() const;
  bool is_running_fast() const noexcept;
  FastStreamParams fast_stream_params() const noexcept;

  StreamNegotiatedInfo negotiated_info() const;
  RuntimeCallbackStats callback_stats() const;
  std::string last_error() const;

  static uint64_t MonotonicNowUs() noexcept;

  // Pre-allocated, ZERO-heap-allocation ring exchange for IPC pump / DSP worker thread
  std::size_t pop_capture_interleaved(
      float* dst_interleaved,
      std::size_t max_frames,
      int channels,
      uint64_t* out_origin_ts_us = nullptr) noexcept;
  bool push_render_interleaved(
      const float* src_interleaved,
      std::size_t frames,
      int channels,
      uint64_t origin_ts_us = 0) noexcept;

  // Event-driven wakeup helpers so pumpThread waits with sub-100us jitter without mutexes
  void wait_capture_ready(uint32_t timeout_ms) const noexcept;
  uint64_t capture_notify_seq() const noexcept;

  // Sample-exact physical loopback probe executed inside the live RT audio callback
  bool arm_loopback_probe(const LoopbackProbeConfig& cfg);
  bool is_loopback_probe_complete() const;
  LoopbackProbeCaptureResult collect_loopback_probe_result();

  // Direct RT hook (exposed for C++ deterministic ring/callback unit tests without OS driver)
  void process_realtime_duplex(
      const float* const* input_channels,
      int num_input_channels,
      float* const* output_channels,
      int num_output_channels,
      int num_frames) noexcept;

 private:
  static void StaticAudioCallback(
      void* user_data,
      const float* const* input_channels,
      int num_input_channels,
      float* const* output_channels,
      int num_output_channels,
      int num_frames);

  void signal_capture_ready() noexcept;

  mutable std::mutex lifecycle_mutex_;
  std::unique_ptr<INativeAudioBackend> active_backend_;
  StreamConfig last_config_{};
  StreamNegotiatedInfo info_{};
  std::string last_error_;

  // Pre-allocated RT lock-free SPSC rings (max 8 in / 2 out channels)
  static constexpr int kMaxChannels = 8;
  static constexpr std::size_t kIoScratchFrames = 8192;
  LockFreeAudioRingBuffer capture_rings_[kMaxChannels];
  LockFreeAudioRingBuffer render_rings_[2];
  std::vector<float> io_capture_col_;
  std::vector<float> io_render_l_;
  std::vector<float> io_render_r_;
  std::vector<float> io_drop_scratch_;

  // Lock-free fast stream state atomics (read without lifecycle_mutex_ on pump thread)
  std::atomic<bool> fast_running_{false};
  std::atomic<int> fast_sample_rate_hz_{48000};
  std::atomic<int> fast_buffer_frames_{64};
  std::atomic<int> fast_input_channels_{2};
  std::atomic<int> fast_output_channels_{2};
  std::atomic<uint64_t> capture_notify_seq_{0};
  void* win32_capture_event_ = nullptr;

  // RT atomic telemetry counters & monotonic timestamps (zero mutex access in audio callback)
  std::atomic<uint64_t> total_callbacks_{0};
  std::atomic<uint64_t> underruns_{0};
  std::atomic<uint64_t> overruns_{0};
  std::atomic<uint64_t> render_overflow_drops_{0};
  std::atomic<uint64_t> stale_block_drops_{0};
  std::atomic<uint64_t> xrun_recoveries_{0};
  std::atomic<uint64_t> device_disconnects_{0};
  std::atomic<uint64_t> capture_frames_total_{0};
  std::atomic<uint64_t> render_frames_total_{0};
  std::atomic<uint64_t> startup_primed_frames_{0};
  std::atomic<uint64_t> last_capture_push_us_{0};
  std::atomic<uint64_t> last_render_push_us_{0};
  std::atomic<uint64_t> prev_callback_start_us_{0};
  std::atomic<bool> in_xrun_recovery_{false};
  std::atomic<bool> disconnect_pending_{false};
  std::atomic<uint32_t> rt_error_code_{0};

  AtomicTimingWindow callback_exec_win_;
  AtomicTimingWindow callback_jitter_win_;
  AtomicTimingWindow cpp_capture_queue_win_;
  AtomicTimingWindow host_ipc_roundtrip_win_;
  AtomicTimingWindow dac_dwell_win_;

  // Pre-allocated hardware loopback probe slots (armed only while idle)
  std::atomic<int> probe_state_{0};  // 0=idle, 1=running, 2=complete
  int probe_in_ch_ = 0;
  int probe_out_ch_ = 0;
  int probe_pre_silence_ = 0;
  int probe_total_capture_ = 0;
  int probe_cursor_ = 0;
  uint64_t probe_start_underruns_ = 0;
  uint64_t probe_start_overruns_ = 0;
  std::vector<float> probe_emit_buf_;
  std::vector<float> probe_capture_buf_;
};

}  // namespace case_native
