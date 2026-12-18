cmake_minimum_required(VERSION 3.16)
project(case_native_audio_host VERSION 1.0.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

# Link static C/C++ runtime on Windows MSVC so end users never need external VC++ Redistributable installers
if(MSVC)
  set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
endif()

# Optional Steinberg ASIO SDK directory (explicit -D, environment variable, or vendored folder)
set(CASE_ASIO_SDK_DIR "" CACHE PATH "Path to Steinberg ASIO SDK common directory")
if(NOT CASE_ASIO_SDK_DIR AND DEFINED ENV{CASE_ASIO_SDK_DIR})
  set(CASE_ASIO_SDK_DIR "$ENV{CASE_ASIO_SDK_DIR}")
endif()
if(NOT CASE_ASIO_SDK_DIR AND EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/third_party/asiosdk/common/asio.h")
  set(CASE_ASIO_SDK_DIR "${CMAKE_CURRENT_SOURCE_DIR}/third_party/asiosdk/common")
endif()

set(CORE_SOURCES
  src/engine_core.cpp
  src/main.cpp
)

if(WIN32)
  list(APPEND CORE_SOURCES
    src/asio_backend.cpp
    src/wasapi_backend.cpp
    src/windows_device_manager.cpp
  )
endif()

add_executable(case_native_audio_host ${CORE_SOURCES})

target_include_directories(case_native_audio_host PRIVATE
  ${CMAKE_CURRENT_SOURCE_DIR}/include
)

if(MSVC)
  target_compile_options(case_native_audio_host PRIVATE /O2 /W4 /EHsc)
else()
  target_compile_options(case_native_audio_host PRIVATE -O2 -Wall -Wextra)
endif()

if(WIN32)
  target_compile_definitions(case_native_audio_host PRIVATE
    WIN32_LEAN_AND_MEAN
    NOMINMAX
    UNICODE
    _UNICODE
    CASE_PLATFORM_WINDOWS=1
  )

  if(CASE_ASIO_SDK_DIR AND EXISTS "${CASE_ASIO_SDK_DIR}/asio.h")
    target_compile_definitions(case_native_audio_host PRIVATE CASE_ENABLE_ASIO=1)
    target_include_directories(case_native_audio_host PRIVATE
      "${CASE_ASIO_SDK_DIR}"
      "${CASE_ASIO_SDK_DIR}/../host"
      "${CASE_ASIO_SDK_DIR}/../host/pc"
    )
    if(EXISTS "${CASE_ASIO_SDK_DIR}/asio.cpp")
      target_sources(case_native_audio_host PRIVATE
        "${CASE_ASIO_SDK_DIR}/asio.cpp"
        "${CASE_ASIO_SDK_DIR}/../host/asiodrivers.cpp"
        "${CASE_ASIO_SDK_DIR}/../host/pc/asiolist.cpp"
      )
    endif()
    message(STATUS "C.A.S.E. Native Host: ASIO SDK enabled from ${CASE_ASIO_SDK_DIR}")
  else()
    target_compile_definitions(case_native_audio_host PRIVATE CASE_ENABLE_ASIO=0)
    message(STATUS "C.A.S.E. Native Host: Building Windows WASAPI Exclusive/Shared + ASIO Registry enumerator (set CASE_ASIO_SDK_DIR to link full IASIO runtime)")
  endif()

  target_link_libraries(case_native_audio_host PRIVATE
    ole32
    oleaut32
    uuid
    avrt
    winmm
    ksuser
    advapi32
  )
else()
  target_compile_definitions(case_native_audio_host PRIVATE
    CASE_PLATFORM_WINDOWS=0
    CASE_ENABLE_ASIO=0
  )
  find_package(Threads REQUIRED)
  target_link_libraries(case_native_audio_host PRIVATE Threads::Threads)
endif()
