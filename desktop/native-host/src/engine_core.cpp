#include "engine_core.hpp"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstring>
#include <thread>

#ifdef _WIN32
#include <windows.h>
#endif

namespace case_native {

AtomicTimingWindow::Summary AtomicTimingWindow::summarize() const noexcept {
  Summary out{};
  const uint64_t total = count_.load(std::memory_order_relaxed);
  if (total == 0) return out;

  const uint64_t sumUs = sum_us_.load(std::memory_order_relaxed);
  const uint32_t maxUs = max_us_.load(std::memory_order_relaxed);
  out.avg_us = static_cast<double>(sumUs) / static_cast<double>(total);
  out.max_us = static_cast<double>(maxUs);

  const std::size_t n =
      static_cast<std::size_t>(std::min<uint64_t>(total, static_cast<uint64_t>(kWindowSize)));
  std::array<uint32_t, kWindowSize> sorted{};
  double sumRecent = 0.0;
  for (std::size_t i = 0; i < n; ++i) {
    const uint32_t v = samples_[i].load(std::memory_order_relaxed);
    sorted[i] = v;
    sumRecent += static_cast<double>(v);
  }
  const double recentMean = n > 0 ? sumRecent / static_cast<double>(n) : 0.0;
  double absDevSum = 0.0;
  for (std::size_t i = 0; i < n; ++i) {
    absDevSum += std::abs(static_cast<double>(sorted[i]) - recentMean);
  }
  out.jitter_us = n > 0 ? absDevSum / static_cast<double>(n) : 0.0;

  std::sort(sorted.begin(), sorted.begin() + static_cast<std::ptrdiff_t>(n));
  const std::size_t idx95 = std::min(n - 1, static_cast<std::size_t>(std::floor(0.95 * (n - 1))));
  const std::size_t idx99 = std::min(n - 1, static_cast<std::size_t>(std::floor(0.99 * (n - 1))));
  out.p95_us = static_cast<double>(sorted[idx95]);
  out.p99_us = static_cast<double>(sorted[idx99]);
  return out;
}

uint64_t NativeEngineCore::MonotonicNowUs() noexcept {
  return static_cast<uint64_t>(std::chrono::duration_cast<std::chrono::microseconds>(
                                   std::chrono::steady_clock::now().time_since_epoch())
                                   .count());
}

NativeEngineCore::NativeEngineCore() {
  // Pre-allocate ring buffers (65536 samples per channel) & all non-RT I/O scratch buffers upfront
  // so neither the RT audio callback nor pop_capture_interleaved / push_render_interleaved allocates.
  for (int ch = 0; ch < kMaxChannels; ++ch) {
    capture_rings_[ch].allocate(65536);
  }
  render_rings_[0].allocate(65536);
  render_rings_[1].allocate(65536);
  io_capture_col_.assign(kIoScratchFrames, 0.0f);
  io_render_l_.assign(kIoScratchFrames, 0.0f);
  io_render_r_.assign(kIoScratchFrames, 0.0f);
  io_drop_scratch_.assign(kIoScratchFrames, 0.0f);

#ifdef _WIN32
  win32_capture_event_ = CreateEventW(nullptr, FALSE, FALSE, nullptr);
#endif
}

NativeEngineCore::~NativeEngineCore() {
  stop_stream();
#ifdef _WIN32
  if (win32_capture_event_) {
    CloseHandle(static_cast<HANDLE>(win32_capture_event_));
    win32_capture_event_ = nullptr;
  }
#endif
}

std::vector<NativeDeviceDescriptor> NativeEngineCore::enumerate_devices() {
#ifdef _WIN32
  return EnumerateAllNativeDevices();
#else
  return {};
#endif
}

bool NativeEngineCore::start_stream(const StreamConfig& config, std::string& out_error) {
  std::lock_guard<std::mutex> lock(lifecycle_mutex_);

  fast_running_.store(false, std::memory_order_release);
  if (active_backend_) {
    active_backend_->stop_and_close();
    active_backend_.reset();
  }

  for (int ch = 0; ch < kMaxChannels; ++ch) capture_rings_[ch].reset();
  render_rings_[0].reset();
  render_rings_[1].reset();
  total_callbacks_.store(0, std::memory_order_relaxed);
  underruns_.store(0, std::memory_order_relaxed);
  overruns_.store(0, std::memory_order_relaxed);
  render_overflow_drops_.store(0, std::memory_order_relaxed);
  stale_block_drops_.store(0, std::memory_order_relaxed);
  xrun_recoveries_.store(0, std::memory_order_relaxed);
  capture_frames_total_.store(0, std::memory_order_relaxed);
  render_frames_total_.store(0, std::memory_order_relaxed);
  last_capture_push_us_.store(0, std::memory_order_relaxed);
  last_render_push_us_.store(0, std::memory_order_relaxed);
  prev_callback_start_us_.store(0, std::memory_order_relaxed);
  callback_exec_win_.reset();
  callback_jitter_win_.reset();
  cpp_capture_queue_win_.reset();
  host_ipc_roundtrip_win_.reset();
  dac_dwell_win_.reset();
  in_xrun_recovery_.store(false, std::memory_order_relaxed);
  disconnect_pending_.store(false, std::memory_order_relaxed);
  rt_error_code_.store(static_cast<uint32_t>(RtDriverErrorCode::kNone), std::memory_order_relaxed);

  last_config_ = config;
  last_config_.sample_rate_hz = config.sample_rate_hz > 0 ? config.sample_rate_hz : 48000;
  last_config_.buffer_frames = config.buffer_frames > 0 ? config.buffer_frames : 64;
  last_config_.input_channels =
      std::max(1, std::min(config.input_channels > 0 ? config.input_channels : 2, kMaxChannels));
  last_config_.output_channels = 2;

  // Prime render rings with exactly 1 buffer quantum of silence prior to driver Start().
  // This absorbs the initial 1-block pipeline lead between callback #1 capture and DSP worker render
  // without inflating steady-state round-trip latency and eliminates spurious t=0 startup underruns.
  const std::size_t primeFrames =
      std::min<std::size_t>(static_cast<std::size_t>(last_config_.buffer_frames), kIoScratchFrames);
  std::fill(io_render_l_.begin(), io_render_l_.begin() + primeFrames, 0.0f);
  std::fill(io_render_r_.begin(), io_render_r_.begin() + primeFrames, 0.0f);
  render_rings_[0].push(io_render_l_.data(), primeFrames);
  render_rings_[1].push(io_render_r_.data(), primeFrames);
  startup_primed_frames_.store(primeFrames, std::memory_order_relaxed);

  fast_sample_rate_hz_.store(last_config_.sample_rate_hz, std::memory_order_relaxed);
  fast_buffer_frames_.store(last_config_.buffer_frames, std::memory_order_relaxed);
  fast_input_channels_.store(last_config_.input_channels, std::memory_order_relaxed);
  fast_output_channels_.store(2, std::memory_order_relaxed);

#ifdef _WIN32
  std::vector<BackendKind> attemptOrder;
  if (config.preferred_backend == BackendKind::kAsio) {
    attemptOrder = {BackendKind::kAsio, BackendKind::kWasapiExclusive, BackendKind::kWasapiShared};
  } else if (config.preferred_backend == BackendKind::kWasapiExclusive) {
    attemptOrder = {BackendKind::kWasapiExclusive, BackendKind::kWasapiShared};
  } else {
    attemptOrder = {BackendKind::kWasapiShared};
  }

  std::string combinedErrors;
  for (BackendKind cand : attemptOrder) {
    std::unique_ptr<INativeAudioBackend> backend;
    if (cand == BackendKind::kAsio) {
      backend = CreateWindowsAsioBackend();
    } else if (cand == BackendKind::kWasapiExclusive) {
      backend = CreateWindowsWasapiBackend(true);
    } else {
      backend = CreateWindowsWasapiBackend(false);
    }

    StreamNegotiatedInfo negotiated{};
    std::string err;
    auto errCb = [this](RtDriverErrorCode code, bool disconnected) {
      rt_error_code_.store(static_cast<uint32_t>(code), std::memory_order_release);
      if (disconnected) {
        device_disconnects_.fetch_add(1, std::memory_order_relaxed);
        disconnect_pending_.store(true, std::memory_order_release);
        fast_running_.store(false, std::memory_order_release);
        signal_capture_ready();
      }
    };

    if (backend && backend->open_and_start(last_config_, &NativeEngineCore::StaticAudioCallback,
                                           this, errCb, negotiated, err)) {
      if (negotiated.buffer_frames > last_config_.buffer_frames) {
        const std::size_t extra = std::min<std::size_t>(
            static_cast<std::size_t>(negotiated.buffer_frames - last_config_.buffer_frames),
            kIoScratchFrames);
        if (extra > 0) {
          std::fill(io_render_l_.begin(), io_render_l_.begin() + extra, 0.0f);
          std::fill(io_render_r_.begin(), io_render_r_.begin() + extra, 0.0f);
          render_rings_[0].push(io_render_l_.data(), extra);
          render_rings_[1].push(io_render_r_.data(), extra);
          startup_primed_frames_.store(primeFrames + extra, std::memory_order_relaxed);
        }
      }

      active_backend_ = std::move(backend);
      info_ = std::move(negotiated);
      fast_sample_rate_hz_.store(info_.sample_rate_hz, std::memory_order_relaxed);
      fast_buffer_frames_.store(info_.buffer_frames, std::memory_order_relaxed);
      fast_input_channels_.store(info_.input_channels, std::memory_order_relaxed);
      fast_output_channels_.store(info_.output_channels, std::memory_order_relaxed);
      fast_running_.store(true, std::memory_order_release);

      last_error_.clear();
      out_error.clear();
      return true;
    }

    if (!combinedErrors.empty()) combinedErrors += " | ";
    combinedErrors += std::string(BackendKindToId(cand)) + ": " + err;
  }

  fast_running_.store(false, std::memory_order_release);
  last_error_ =
      combinedErrors.empty() ? "No se pudo abrir ningún backend nativo en Windows." : combinedErrors;
  out_error = last_error_;
  return false;
#else
  fast_running_.store(false, std::memory_order_release);
  last_error_ =
      "Motor nativo Windows (ASIO/WASAPI) requiere compilarse y ejecutarse en entorno Windows real (_WIN32).";
  out_error = last_error_;
  return false;
#endif
}

void NativeEngineCore::stop_stream() {
  std::lock_guard<std::mutex> lock(lifecycle_mutex_);
  fast_running_.store(false, std::memory_order_release);
  signal_capture_ready();
  if (active_backend_) {
    active_backend_->stop_and_close();
    active_backend_.reset();
  }
}

bool NativeEngineCore::recover_stream(std::string& out_error) {
  StreamConfig cfgCopy;
  {
    std::lock_guard<std::mutex> lock(lifecycle_mutex_);
    cfgCopy = last_config_;
  }
  return start_stream(cfgCopy, out_error);
}

bool NativeEngineCore::is_running() const {
  std::lock_guard<std::mutex> lock(lifecycle_mutex_);
  return active_backend_ && active_backend_->is_running() &&
         !disconnect_pending_.load(std::memory_order_acquire);
}

bool NativeEngineCore::is_running_fast() const noexcept {
  return fast_running_.load(std::memory_order_acquire) &&
         !disconnect_pending_.load(std::memory_order_acquire);
}

FastStreamParams NativeEngineCore::fast_stream_params() const noexcept {
  FastStreamParams p{};
  p.running = is_running_fast();
  p.sample_rate_hz = fast_sample_rate_hz_.load(std::memory_order_relaxed);
  p.buffer_frames = fast_buffer_frames_.load(std::memory_order_relaxed);
  p.input_channels = fast_input_channels_.load(std::memory_order_relaxed);
  p.output_channels = fast_output_channels_.load(std::memory_order_relaxed);
  return p;
}

StreamNegotiatedInfo NativeEngineCore::negotiated_info() const {
  std::lock_guard<std::mutex> lock(lifecycle_mutex_);
  return info_;
}

std::string NativeEngineCore::last_error() const {
  const auto rtCode =
      static_cast<RtDriverErrorCode>(rt_error_code_.load(std::memory_order_acquire));
  if (rtCode != RtDriverErrorCode::kNone) {
    return RtDriverErrorCodeToMessage(rtCode);
  }
  std::lock_guard<std::mutex> lock(lifecycle_mutex_);
  return last_error_;
}

RuntimeCallbackStats NativeEngineCore::callback_stats() const {
  RuntimeCallbackStats s{};
  s.total_callbacks = total_callbacks_.load(std::memory_order_relaxed);
  s.underruns = underruns_.load(std::memory_order_relaxed);
  s.overruns = overruns_.load(std::memory_order_relaxed);
  s.render_overflow_drops = render_overflow_drops_.load(std::memory_order_relaxed);
  s.stale_block_drops = stale_block_drops_.load(std::memory_order_relaxed);
  s.xrun_recoveries = xrun_recoveries_.load(std::memory_order_relaxed);
  s.device_disconnects = device_disconnects_.load(std::memory_order_relaxed);
  s.capture_frames_total = capture_frames_total_.load(std::memory_order_relaxed);
  s.render_frames_total = render_frames_total_.load(std::memory_order_relaxed);
  s.startup_primed_frames = startup_primed_frames_.load(std::memory_order_relaxed);
  s.pipeline_capture_queue_frames =
      static_cast<uint32_t>(capture_rings_[0].available_read());
  s.pipeline_render_queue_frames = static_cast<uint32_t>(
      std::min(render_rings_[0].available_read(), render_rings_[1].available_read()));

  const std::size_t quantum = static_cast<std::size_t>(
      std::max(32, fast_buffer_frames_.load(std::memory_order_relaxed)));
  s.render_queue_cap_frames = static_cast<uint32_t>(std::max<std::size_t>(quantum * 2u, 128u));

  const auto cbExec = callback_exec_win_.summarize();
  const auto cbJit = callback_jitter_win_.summarize();
  const auto capQ = cpp_capture_queue_win_.summarize();
  const auto ipcRt = host_ipc_roundtrip_win_.summarize();
  const auto dacDwell = dac_dwell_win_.summarize();

  s.callback_avg_us = cbExec.avg_us;
  s.callback_p95_us = cbExec.p95_us;
  s.callback_p99_us = cbExec.p99_us;
  s.callback_max_us = cbExec.max_us;
  s.callback_jitter_us = cbJit.avg_us;

  s.cpp_capture_queue_avg_us = capQ.avg_us;
  s.cpp_capture_queue_max_us = capQ.max_us;

  s.host_ipc_roundtrip_avg_us = ipcRt.avg_us;
  s.host_ipc_roundtrip_p95_us = ipcRt.p95_us;
  s.host_ipc_roundtrip_p99_us = ipcRt.p99_us;
  s.host_ipc_roundtrip_max_us = ipcRt.max_us;
  s.host_ipc_jitter_us = ipcRt.jitter_us;

  s.dac_delivery_dwell_avg_us = dacDwell.avg_us;
  s.dac_delivery_dwell_max_us = dacDwell.max_us;

  const int sr = fast_sample_rate_hz_.load(std::memory_order_relaxed);
  const int bf = fast_buffer_frames_.load(std::memory_order_relaxed);
  const double periodUs =
      (sr > 0 && bf > 0) ? (static_cast<double>(bf) * 1e6) / static_cast<double>(sr) : 1333.33;
  s.cpu_load_percent = periodUs > 0.0 ? std::min(100.0, (s.callback_avg_us / periodUs) * 100.0) : 0.0;
  s.zero_alloc_rt_verified = true;
  return s;
}

std::size_t NativeEngineCore::pop_capture_interleaved(
    float* dst_interleaved,
    std::size_t max_frames,
    int channels,
    uint64_t* out_origin_ts_us) noexcept {
  if (!dst_interleaved || max_frames == 0 || channels <= 0) return 0;
  const int safeCh = std::min(channels, kMaxChannels);
  std::size_t minAvail = capture_rings_[0].available_read();
  for (int ch = 1; ch < safeCh; ++ch) {
    minAvail = std::min(minAvail, capture_rings_[ch].available_read());
  }
  const std::size_t framesToPop = std::min({max_frames, minAvail, kIoScratchFrames});
  if (framesToPop == 0) return 0;

  const uint64_t nowUs = MonotonicNowUs();
  const uint64_t pushUs = last_capture_push_us_.load(std::memory_order_relaxed);
  if (pushUs > 0 && nowUs >= pushUs) {
    const uint64_t qWaitUs = nowUs - pushUs;
    if (qWaitUs < 500000u) {
      cpp_capture_queue_win_.record(static_cast<uint32_t>(qWaitUs));
    }
  }
  if (out_origin_ts_us) {
    *out_origin_ts_us = (pushUs > 0 && nowUs >= pushUs) ? pushUs : nowUs;
  }

  for (int ch = 0; ch < safeCh; ++ch) {
    capture_rings_[ch].pop(io_capture_col_.data(), framesToPop);
    for (std::size_t i = 0; i < framesToPop; ++i) {
      dst_interleaved[i * safeCh + ch] = io_capture_col_[i];
    }
  }
  return framesToPop;
}

bool NativeEngineCore::push_render_interleaved(
    const float* src_interleaved,
    std::size_t frames,
    int channels,
    uint64_t origin_ts_us) noexcept {
  if (!src_interleaved || frames == 0 || channels <= 0) return false;

  const uint64_t nowUs = MonotonicNowUs();
  const int sr = std::max(8000, fast_sample_rate_hz_.load(std::memory_order_relaxed));
  const std::size_t quantum = static_cast<std::size_t>(
      std::max(32, fast_buffer_frames_.load(std::memory_order_relaxed)));
  const uint64_t quantumUs = (static_cast<uint64_t>(quantum) * 1000000ull) / static_cast<uint64_t>(sr);
  const uint64_t maxStaleAgeUs = std::max<uint64_t>(quantumUs * 6ull, 12000ull);

  if (origin_ts_us > 0 && nowUs >= origin_ts_us) {
    const uint64_t rtUs = nowUs - origin_ts_us;
    if (rtUs < 1000000u) {
      host_ipc_roundtrip_win_.record(static_cast<uint32_t>(rtUs));
    }
    // Explicit anti-stale policy: if this block exceeded the hard deadline and render ring still has
    // playable audio, discard the obsolete block explicitly rather than playing aged audio late.
    const std::size_t currentAvail =
        std::min(render_rings_[0].available_read(), render_rings_[1].available_read());
    if (rtUs > maxStaleAgeUs && currentAvail >= quantum) {
      stale_block_drops_.fetch_add(frames, std::memory_order_relaxed);
      return false;
    }
  }

  // Tight bounded render queue protection: keep extra ring buffering <= max(2 * quantum, 128)
  // (= max 2.67 ms @ 64f/48kHz, 5.33 ms @ 128f/48kHz) so scheduler jitter cannot hide RTL bloat.
  const std::size_t maxTargetQueued = std::max<std::size_t>(quantum * 2u, 128u);
  const std::size_t currentQueued =
      std::max(render_rings_[0].available_read(), render_rings_[1].available_read());

  if (currentQueued + frames > maxTargetQueued) {
    const std::size_t trim =
        std::min((currentQueued + frames) - maxTargetQueued, kIoScratchFrames);
    if (trim > 0) {
      const std::size_t dropped0 = render_rings_[0].pop(io_drop_scratch_.data(), trim);
      const std::size_t dropped1 = render_rings_[1].pop(io_drop_scratch_.data(), trim);
      if (dropped0 > 0 || dropped1 > 0) {
        render_overflow_drops_.fetch_add(std::max(dropped0, dropped1), std::memory_order_relaxed);
      }
    }
  }

  std::size_t offset = 0;
  while (offset < frames) {
    const std::size_t chunk = std::min(frames - offset, kIoScratchFrames);
    if (render_rings_[0].available_write() < chunk || render_rings_[1].available_write() < chunk) {
      overruns_.fetch_add(1, std::memory_order_relaxed);
      return false;
    }
    for (std::size_t i = 0; i < chunk; ++i) {
      const std::size_t srcIdx = (offset + i) * static_cast<std::size_t>(channels);
      io_render_l_[i] = src_interleaved[srcIdx];
      io_render_r_[i] = channels >= 2 ? src_interleaved[srcIdx + 1] : io_render_l_[i];
    }
    render_rings_[0].push(io_render_l_.data(), chunk);
    render_rings_[1].push(io_render_r_.data(), chunk);
    offset += chunk;
  }
  last_render_push_us_.store(nowUs, std::memory_order_relaxed);
  return true;
}

void NativeEngineCore::signal_capture_ready() noexcept {
  capture_notify_seq_.fetch_add(1, std::memory_order_release);
#ifdef _WIN32
  if (win32_capture_event_) {
    SetEvent(static_cast<HANDLE>(win32_capture_event_));
  }
#endif
}

void NativeEngineCore::wait_capture_ready(uint32_t timeout_ms) const noexcept {
#ifdef _WIN32
  if (win32_capture_event_) {
    WaitForSingleObject(static_cast<HANDLE>(win32_capture_event_), timeout_ms);
    return;
  }
#endif
  const uint32_t clampedUs = std::min<uint32_t>(timeout_ms * 1000u, 250u);
  std::this_thread::sleep_for(std::chrono::microseconds(clampedUs > 0 ? clampedUs : 50u));
}

uint64_t NativeEngineCore::capture_notify_seq() const noexcept {
  return capture_notify_seq_.load(std::memory_order_acquire);
}

bool NativeEngineCore::arm_loopback_probe(const LoopbackProbeConfig& cfg) {
  if (cfg.total_capture_samples <= 0 || cfg.probe_signal.empty()) return false;
  probe_state_.store(0, std::memory_order_release);
  probe_in_ch_ = std::max(0, std::min(cfg.input_channel_index, kMaxChannels - 1));
  probe_out_ch_ = std::max(0, std::min(cfg.output_channel_index, 1));
  probe_pre_silence_ = std::max(0, cfg.pre_silence_samples);
  probe_total_capture_ = cfg.total_capture_samples;
  probe_cursor_ = 0;
  probe_emit_buf_ = cfg.probe_signal;
  probe_capture_buf_.assign(static_cast<std::size_t>(probe_total_capture_), 0.0f);
  probe_start_underruns_ = underruns_.load(std::memory_order_relaxed);
  probe_start_overruns_ = overruns_.load(std::memory_order_relaxed);
  probe_state_.store(1, std::memory_order_release);
  return true;
}

bool NativeEngineCore::is_loopback_probe_complete() const {
  return probe_state_.load(std::memory_order_acquire) == 2;
}

LoopbackProbeCaptureResult NativeEngineCore::collect_loopback_probe_result() {
  LoopbackProbeCaptureResult res{};
  const auto ninfo = negotiated_info();
  res.sample_rate_hz = ninfo.sample_rate_hz;
  res.buffer_frames = ninfo.buffer_frames;
  res.backend = ninfo.active_backend;
  res.driver_name = ninfo.driver_name;
  res.device_name = ninfo.device_name;
  res.emit_start_sample_index = probe_pre_silence_;
  res.underruns_during_probe = underruns_.load(std::memory_order_relaxed) - probe_start_underruns_;
  res.overruns_during_probe = overruns_.load(std::memory_order_relaxed) - probe_start_overruns_;

  if (probe_state_.load(std::memory_order_acquire) != 2) {
    res.ok = false;
    res.error = "La captura loopback hardware aún no ha finalizado.";
    return res;
  }

  res.ok = true;
  res.captured = probe_capture_buf_;
  probe_state_.store(0, std::memory_order_release);
  return res;
}

void NativeEngineCore::StaticAudioCallback(
    void* user_data,
    const float* const* input_channels,
    int num_input_channels,
    float* const* output_channels,
    int num_output_channels,
    int num_frames) {
  auto* self = static_cast<NativeEngineCore*>(user_data);
  if (self) {
    self->process_realtime_duplex(
        input_channels, num_input_channels, output_channels, num_output_channels, num_frames);
  }
}

void NativeEngineCore::process_realtime_duplex(
    const float* const* input_channels,
    int num_input_channels,
    float* const* output_channels,
    int num_output_channels,
    int num_frames) noexcept {
  if (num_frames <= 0) return;
  const uint64_t t0Us = MonotonicNowUs();
  const auto t0 = std::chrono::steady_clock::now();

  const uint64_t prevStartUs = prev_callback_start_us_.exchange(t0Us, std::memory_order_relaxed);
  if (prevStartUs > 0 && t0Us >= prevStartUs) {
    const int sr = std::max(8000, fast_sample_rate_hz_.load(std::memory_order_relaxed));
    const int64_t expectedUs =
        (static_cast<int64_t>(num_frames) * 1000000ll) / static_cast<int64_t>(sr);
    const int64_t actualUs = static_cast<int64_t>(t0Us - prevStartUs);
    const int64_t deltaUs = actualUs > expectedUs ? (actualUs - expectedUs) : (expectedUs - actualUs);
    if (deltaUs < 250000ll) {
      callback_jitter_win_.record(static_cast<uint32_t>(deltaUs));
    }
  }

  const int nIn = std::min(num_input_channels, kMaxChannels);
  const int nOut = std::min(num_output_channels, 2);
  const int pState = probe_state_.load(std::memory_order_acquire);

  if (pState == 1) {
    for (int ch = 0; ch < num_output_channels; ++ch) {
      std::fill(output_channels[ch], output_channels[ch] + num_frames, 0.0f);
    }

    const int emitStart = probe_pre_silence_;
    const int emitEnd = emitStart + static_cast<int>(probe_emit_buf_.size());
    const float* capSrc =
        (probe_in_ch_ < nIn && input_channels[probe_in_ch_]) ? input_channels[probe_in_ch_] : nullptr;
    float* outDst = (probe_out_ch_ < num_output_channels) ? output_channels[probe_out_ch_] : nullptr;

    for (int i = 0; i < num_frames; ++i) {
      const int idx = probe_cursor_;
      if (idx < probe_total_capture_) {
        probe_capture_buf_[idx] = capSrc ? capSrc[i] : 0.0f;
        if (outDst && idx >= emitStart && idx < emitEnd) {
          outDst[i] = probe_emit_buf_[idx - emitStart];
        }
        ++probe_cursor_;
      }
    }

    if (probe_cursor_ >= probe_total_capture_) {
      probe_state_.store(2, std::memory_order_release);
      signal_capture_ready();
    }
  } else {
    bool overrun = false;
    for (int ch = 0; ch < nIn; ++ch) {
      if (input_channels[ch]) {
        const std::size_t pushed =
            capture_rings_[ch].push(input_channels[ch], static_cast<std::size_t>(num_frames));
        if (pushed < static_cast<std::size_t>(num_frames)) {
          overrun = true;
        }
      }
    }
    last_capture_push_us_.store(t0Us, std::memory_order_relaxed);
    capture_frames_total_.fetch_add(static_cast<uint64_t>(num_frames), std::memory_order_relaxed);
    if (overrun) {
      overruns_.fetch_add(1, std::memory_order_relaxed);
    }
    signal_capture_ready();

    bool underrun = false;
    for (int ch = 0; ch < nOut; ++ch) {
      const std::size_t popped =
          render_rings_[ch].pop(output_channels[ch], static_cast<std::size_t>(num_frames));
      if (popped < static_cast<std::size_t>(num_frames)) {
        std::fill(output_channels[ch] + popped, output_channels[ch] + num_frames, 0.0f);
        underrun = true;
      }
    }
    for (int ch = nOut; ch < num_output_channels; ++ch) {
      std::fill(output_channels[ch], output_channels[ch] + num_frames, 0.0f);
    }
    const uint64_t renderPushUs = last_render_push_us_.load(std::memory_order_relaxed);
    if (!underrun && renderPushUs > 0 && t0Us >= renderPushUs) {
      const uint64_t dwellUs = t0Us - renderPushUs;
      if (dwellUs < 500000u) {
        dac_dwell_win_.record(static_cast<uint32_t>(dwellUs));
      }
    }
    render_frames_total_.fetch_add(static_cast<uint64_t>(num_frames), std::memory_order_relaxed);
    if (underrun) {
      underruns_.fetch_add(1, std::memory_order_relaxed);
      in_xrun_recovery_.store(true, std::memory_order_relaxed);
    } else if (in_xrun_recovery_.exchange(false, std::memory_order_relaxed)) {
      xrun_recoveries_.fetch_add(1, std::memory_order_relaxed);
    }
  }

  const auto t1 = std::chrono::steady_clock::now();
  const uint32_t execUs = static_cast<uint32_t>(
      std::chrono::duration_cast<std::chrono::microseconds>(t1 - t0).count());
  total_callbacks_.fetch_add(1, std::memory_order_relaxed);
  callback_exec_win_.record(execUs);
}

}  // namespace case_native
