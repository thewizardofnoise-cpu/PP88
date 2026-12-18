#pragma once

#include <cstdint>

namespace case_native {

// Binary framing header over host <-> Electron DSP worker pipe.
// Magic = 'CASE' (little endian 0x45534143).
constexpr uint32_t kIpcFrameMagic = 0x45534143u;

enum class IpcPacketType : uint16_t {
  kControlJson = 1,
  kCaptureAudioBlock = 2,   // C++ native host -> JS DSP worker (float32 interleaved channels)
  kRenderAudioBlock = 3,    // JS DSP worker -> C++ native host (float32 stereo L/R)
  kTelemetryJson = 4,
  kLoopbackProbeResult = 5, // Raw captured float32 hardware loopback buffer (NOT estimated)
  kArmLoopbackProbe = 6,    // Arm RT callback with probe floats (payload = probe float32[])
};

#pragma pack(push, 1)
struct IpcPacketHeader {
  uint32_t magic;
  uint16_t packet_type;
  uint16_t channels;
  uint32_t frames;
  uint32_t sample_rate_hz;
  uint64_t sequence;
  uint32_t payload_bytes;
  uint64_t timestamp_us;    // Monotonic origin timestamp (steady_clock us) for stage timing
};
#pragma pack(pop)

static_assert(sizeof(IpcPacketHeader) == 36, "IpcPacketHeader must stay 36 bytes packed");

}  // namespace case_native
