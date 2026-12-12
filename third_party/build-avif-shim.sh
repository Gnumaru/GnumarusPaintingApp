#!/bin/bash
# Build the libavif <-> JS bridge (third_party/avif-shim/avif_shim.cc) with
# Emscripten and place avif_shim.js + avif_shim.wasm in src/codec/avif/.
#
# Requires an emscripten toolchain (apt `emscripten` provides /usr/bin/em++),
# and a configured libavif WASM build (see third_party/build-avif-wasm.sh;
# BUILD_DIR defaults to ./tmp/avif-build-wasm, which holds the local libaom
# under ext/aom/build.libavif).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BUILD_DIR="${BUILD_DIR:-$ROOT/tmp/avif-build-wasm}"
OUT_DIR="$ROOT/src/codec/avif"

if [[ ! -x /usr/bin/em++ && -z "${EMSDK:-}" ]]; then
  echo "emscripten not found (no /usr/bin/em++ and EMSDK is empty)" >&2
  exit 1
fi
if [[ ! -f "$BUILD_DIR/src/libavif.a" && ! -f "$BUILD_DIR/libavif.a" ]]; then
  echo "libavif.a not found in $BUILD_DIR; run third_party/build-avif-wasm.sh first" >&2
  exit 1
fi

AVIF_LIB=""
if [[ -f "$BUILD_DIR/src/libavif.a" ]]; then
  AVIF_LIB="$BUILD_DIR/src/libavif.a"
else
  AVIF_LIB="$BUILD_DIR/libavif.a"
fi

# Local libaom built by libavif's CMake (AVIF_CODEC_AOM=LOCAL).
AOM_LIB="$(find "$BUILD_DIR" -name libaom.a -print -quit)"
if [[ -z "$AOM_LIB" ]]; then
  echo "libaom.a not found under $BUILD_DIR; the libavif build did not produce the local aom codec" >&2
  exit 1
fi

# NOTE: 8MB stack (default 64KB overflows): slow aom speeds keep large
# search structures on the stack and crash with "memory access out of
# bounds" / undecodable output without this.

mkdir -p "$OUT_DIR"
em++ "$ROOT/third_party/avif-shim/avif_shim.cc" \
  -I "$ROOT/third_party/libavif/include" \
  -O3 -msimd128 -lembind \
  "$AVIF_LIB" \
  "$AOM_LIB" \
  -sMODULARIZE=1 \
  -sEXPORT_ES6=1 \
  -sEXPORT_NAME=createAvifModule \
  -sENVIRONMENT=web,worker,node \
  -sALLOW_MEMORY_GROWTH=1 \
  -sSTACK_SIZE=8MB \
  -o "$OUT_DIR/avif_shim.js"

ls -la "$OUT_DIR/avif_shim.js" "$OUT_DIR/avif_shim.wasm"
echo "avif shim build finished"
