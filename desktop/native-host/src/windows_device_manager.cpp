#ifdef _WIN32

#include "native_audio_backend.hpp"

namespace case_native {

std::vector<NativeDeviceDescriptor> EnumerateAllNativeDevices() {
  std::vector<NativeDeviceDescriptor> all;

  // Priority 1: ASIO devices (manufacturer-agnostic via HKLM\SOFTWARE\ASIO)
  auto asio = CreateWindowsAsioBackend();
  for (auto& d : asio->enumerate_devices()) {
    all.push_back(std::move(d));
  }

  // Priority 2: WASAPI Exclusive endpoints
  auto wasapiEx = CreateWindowsWasapiBackend(true);
  for (auto& d : wasapiEx->enumerate_devices()) {
    all.push_back(std::move(d));
  }

  // Priority 3: WASAPI Shared compatibility endpoints
  auto wasapiSh = CreateWindowsWasapiBackend(false);
  for (auto& d : wasapiSh->enumerate_devices()) {
    all.push_back(std::move(d));
  }

  return all;
}

}  // namespace case_native

#endif  // _WIN32
