#!/bin/bash
# Static WebAssembly build of the libavif submodule (+ local libaom codec).
#
# Usage (from the repo root):
#   ./third_party/build-avif-wasm.sh        # configure + build
#   BUILD_DIR=./tmp/avif-build-wasm SKIP_CONFIGURE=1 ./third_party/build-avif-wasm.sh
#
# Notes:
# - Single-threaded WASM (no pthreads, no SharedArrayBuffer/COOP-COEP
#   requirement), so the app keeps working on any static host. Scalar C
#   only for the glue; aom is built for the generic target.
# - Codec backend is libaom only (AVIF_CODEC_AOM=LOCAL, encode + decode),
#   downloaded and built automatically by libavif's CMake. No libyuv /
#   libsharpyuv / apps / examples / tests: pure RGBA still + sequence
#   encode/decode for project textures.
# - Libraries only; command line tools (avifenc/avifdec) are off.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="$ROOT/third_party/libavif"
BUILD_DIR="${BUILD_DIR:-$ROOT/tmp/avif-build-wasm}"

if [[ ! -f "$SRC/CMakeLists.txt" ]]; then
  echo "libavif submodule missing at $SRC" >&2
  exit 1
fi
if [[ -z "${EMSDK:-}" && ! -x /usr/bin/emcc ]]; then
  echo "emscripten not found (EMSDK empty and no /usr/bin/emcc)" >&2
  exit 1
fi

mkdir -p "$BUILD_DIR"
if [[ "${SKIP_CONFIGURE:-0}" != "1" ]]; then
  emcmake cmake -S "$SRC" -B "$BUILD_DIR" -G Ninja \
    -DCMAKE_BUILD_TYPE=Release \
    -DBUILD_SHARED_LIBS=OFF \
    -DAVIF_BUILD_APPS=OFF \
    -DAVIF_BUILD_EXAMPLES=OFF \
    -DAVIF_BUILD_TESTS=OFF \
    -DAVIF_CODEC_AOM=LOCAL \
    -DAVIF_CODEC_DAV1D=OFF \
    -DAVIF_CODEC_LIBGAV1=OFF \
    -DAVIF_CODEC_RAV1E=OFF \
    -DAVIF_CODEC_SVT=OFF \
    -DAVIF_LIBYUV=OFF \
    -DAVIF_LIBSHARPYUV=OFF \
    -DAVIF_JPEG=OFF \
    -DAVIF_ZLIBPNG=OFF \
    -DAOM_TARGET_CPU=generic
fi

cmake --build "$BUILD_DIR" -- -j"$(nproc --all || echo 8)"
echo "libavif WASM build finished in $BUILD_DIR"
