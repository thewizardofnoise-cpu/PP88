#pragma once

#include <atomic>
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <vector>

namespace case_native {

/**
 * Lock-free Single-Producer / Single-Consumer (SPSC) float audio ring buffer.
 * Pre-allocated prior to audio callback start; performs ZERO heap allocations,
 * ZERO mutex locks, and ZERO blocking syscalls on read/write hot paths.
 */
class LockFreeAudioRingBuffer {
 public:
  LockFreeAudioRingBuffer() = default;

  void allocate(std::size_t capacity_samples) {
    // Round up to power of two for branchless bitmask indexing
    std::size_t cap = 256;
    while (cap < capacity_samples) {
      cap <<= 1;
    }
    buffer_.assign(cap, 0.0f);
    mask_ = cap - 1;
    capacity_ = cap;
    reset();
  }

  void reset() noexcept {
    write_pos_.store(0, std::memory_order_relaxed);
    read_pos_.store(0, std::memory_order_relaxed);
  }

  std::size_t capacity() const noexcept { return capacity_; }

  std::size_t available_read() const noexcept {
    const uint64_t w = write_pos_.load(std::memory_order_acquire);
    const uint64_t r = read_pos_.load(std::memory_order_relaxed);
    return static_cast<std::size_t>(w - r);
  }

  std::size_t available_write() const noexcept {
    const uint64_t w = write_pos_.load(std::memory_order_relaxed);
    const uint64_t r = read_pos_.load(std::memory_order_acquire);
    return capacity_ - static_cast<std::size_t>(w - r);
  }

  std::size_t push(const float* src, std::size_t sample_count) noexcept {
    if (capacity_ == 0 || !src || sample_count == 0) return 0;
    const uint64_t w = write_pos_.load(std::memory_order_relaxed);
    const uint64_t r = read_pos_.load(std::memory_order_acquire);
    const std::size_t free_space = capacity_ - static_cast<std::size_t>(w - r);
    const std::size_t to_write = sample_count <= free_space ? sample_count : free_space;
    if (to_write == 0) return 0;

    const std::size_t idx = static_cast<std::size_t>(w) & mask_;
    const std::size_t first = capacity_ - idx;
    if (to_write <= first) {
      std::memcpy(buffer_.data() + idx, src, to_write * sizeof(float));
    } else {
      std::memcpy(buffer_.data() + idx, src, first * sizeof(float));
      std::memcpy(buffer_.data(), src + first, (to_write - first) * sizeof(float));
    }
    write_pos_.store(w + to_write, std::memory_order_release);
    return to_write;
  }

  std::size_t pop(float* dst, std::size_t sample_count) noexcept {
    if (capacity_ == 0 || !dst || sample_count == 0) return 0;
    const uint64_t w = write_pos_.load(std::memory_order_acquire);
    const uint64_t r = read_pos_.load(std::memory_order_relaxed);
    const std::size_t avail = static_cast<std::size_t>(w - r);
    const std::size_t to_read = sample_count <= avail ? sample_count : avail;
    if (to_read == 0) return 0;

    const std::size_t idx = static_cast<std::size_t>(r) & mask_;
    const std::size_t first = capacity_ - idx;
    if (to_read <= first) {
      std::memcpy(dst, buffer_.data() + idx, to_read * sizeof(float));
    } else {
      std::memcpy(dst, buffer_.data() + idx, first * sizeof(float));
      std::memcpy(dst + first, buffer_.data(), (to_read - first) * sizeof(float));
    }
    read_pos_.store(r + to_read, std::memory_order_release);
    return to_read;
  }

 private:
  std::vector<float> buffer_;
  std::size_t capacity_ = 0;
  std::size_t mask_ = 0;
  alignas(64) std::atomic<uint64_t> write_pos_{0};
  alignas(64) std::atomic<uint64_t> read_pos_{0};
};

}  // namespace case_native
