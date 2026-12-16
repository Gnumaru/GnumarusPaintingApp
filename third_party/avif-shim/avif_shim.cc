// Minimal embind bridge over the public libavif encoder/decoder API.
//
// Exposes still-image decode (any AVIF still -> 8-bit RGBA, first frame of
// sequences), encode (8-bit RGBA -> AVIF bytes, lossless or lossy) and
// single-file sequence encode (repeated avifEncoderAddImage + Finish).
// Single-threaded by design: everything runs synchronously on the calling
// thread (maxThreads 1, aom single-threaded under Emscripten).
//
// This file is our own code; it only *uses* the libavif public headers and
// links the static libraries built from the third_party/libavif submodule
// (BSD-2-Clause) with the local libaom codec (BSD-2-Clause).
#include <cstddef>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <vector>

#include <emscripten/bind.h>
#include <emscripten/val.h>

#include "avif/avif.h"

namespace {

constexpr size_t kMaxDimension = 16384;
constexpr size_t kMaxFrames = 10000;

int g_last_error_stage = 0;

bool DecodeFirstFrame(const uint8_t* data, size_t len, uint32_t* out_w, uint32_t* out_h,
                      std::vector<uint8_t>* out_rgba) {
  avifDecoder* decoder = avifDecoderCreate();
  if (decoder == nullptr) {
    g_last_error_stage = 101;
    return false;
  }
  decoder->maxThreads = 1;
  avifResult setRes = avifDecoderSetIOMemory(decoder, data, len);
  if (setRes != AVIF_RESULT_OK) {
    avifDecoderDestroy(decoder);
    g_last_error_stage = 102;
    return false;
  }
  avifResult parseRes = avifDecoderParse(decoder);
  if (parseRes != AVIF_RESULT_OK) {
    avifDecoderDestroy(decoder);
    g_last_error_stage = 103;
    return false;
  }
  avifResult nextRes = avifDecoderNextImage(decoder);
  if (nextRes != AVIF_RESULT_OK) {
    avifDecoderDestroy(decoder);
    g_last_error_stage = 104;
    return false;
  }
  const avifImage* image = decoder->image;
  if (image == nullptr || image->width == 0 || image->height == 0 ||
      image->width > kMaxDimension || image->height > kMaxDimension) {
    avifDecoderDestroy(decoder);
    g_last_error_stage = 105;
    return false;
  }
  avifRGBImage rgb;
  memset(&rgb, 0, sizeof(rgb));
  avifRGBImageSetDefaults(&rgb, image);
  rgb.format = AVIF_RGB_FORMAT_RGBA;
  rgb.depth = 8;
  if (avifRGBImageAllocatePixels(&rgb) != AVIF_RESULT_OK) {
    avifDecoderDestroy(decoder);
    g_last_error_stage = 106;
    return false;
  }
  bool ok = false;
  if (avifImageYUVToRGB(image, &rgb) == AVIF_RESULT_OK) {
    const size_t bytes = static_cast<size_t>(rgb.width) * static_cast<size_t>(rgb.height) * 4;
    out_rgba->assign(rgb.pixels, rgb.pixels + bytes);
    *out_w = image->width;
    *out_h = image->height;
    ok = true;
  } else {
    g_last_error_stage = 107;
  }
  avifRGBImageFreePixels(&rgb);
  avifDecoderDestroy(decoder);
  return ok;
}

// libavif encoder speed: 0 (slowest, smallest files) .. 10 (fastest).
// Negative or out-of-range values keep the codec default.
int SpeedFromArgument(int speed) {
  if (speed < 0 || speed > 10) {
    return AVIF_SPEED_DEFAULT;
  }
  return speed;
}

avifImage* RgbaToImage(const uint8_t* rgba, uint32_t w, uint32_t h) {
  avifImage* image = avifImageCreate(w, h, 8, AVIF_PIXEL_FORMAT_YUV444);
  if (image == nullptr) {
    return nullptr;
  }
  image->colorPrimaries = AVIF_COLOR_PRIMARIES_SRGB;
  image->transferCharacteristics = AVIF_TRANSFER_CHARACTERISTICS_SRGB;
  image->matrixCoefficients = AVIF_MATRIX_COEFFICIENTS_IDENTITY;
  image->yuvRange = AVIF_RANGE_FULL;
  image->alphaPremultiplied = AVIF_FALSE;
  avifRGBImage rgb;
  memset(&rgb, 0, sizeof(rgb));
  avifRGBImageSetDefaults(&rgb, image);
  rgb.format = AVIF_RGB_FORMAT_RGBA;
  rgb.depth = 8;
  rgb.pixels = const_cast<uint8_t*>(rgba);
  rgb.rowBytes = static_cast<uint32_t>(w) * 4;
  if (avifImageRGBToYUV(image, &rgb) != AVIF_RESULT_OK) {
    avifImageDestroy(image);
    return nullptr;
  }
  return image;
}

void ConfigureEncoder(avifEncoder* encoder, bool lossless, int quality, int speed) {
  encoder->maxThreads = 1;
  encoder->speed = SpeedFromArgument(speed);
  if (lossless) {
    encoder->quality = AVIF_QUALITY_LOSSLESS;
    encoder->qualityAlpha = AVIF_QUALITY_LOSSLESS;
  } else {
    const int q = quality < 0 ? 0 : (quality > 100 ? 100 : quality);
    encoder->quality = q;
    encoder->qualityAlpha = q;
  }
}

bool EncodeStill(const uint8_t* rgba, uint32_t w, uint32_t h, bool lossless, int quality, int speed,
                 std::vector<uint8_t>* out_bytes) {
  avifImage* image = RgbaToImage(rgba, w, h);
  if (image == nullptr) {
    g_last_error_stage = 201;
    return false;
  }
  avifEncoder* encoder = avifEncoderCreate();
  if (encoder == nullptr) {
    avifImageDestroy(image);
    g_last_error_stage = 202;
    return false;
  }
  ConfigureEncoder(encoder, lossless, quality, speed);
  avifRWData output = AVIF_DATA_EMPTY;
  avifResult res = avifEncoderWrite(encoder, image, &output);
  avifEncoderDestroy(encoder);
  avifImageDestroy(image);
  if (res != AVIF_RESULT_OK || output.size == 0) {
    if (output.data != nullptr) {
      avifRWDataFree(&output);
    }
    g_last_error_stage = 203;
    return false;
  }
  out_bytes->assign(output.data, output.data + output.size);
  avifRWDataFree(&output);
  return true;
}

emscripten::val ToUint8Array(const uint8_t* data, size_t len) {
  emscripten::val js_array = emscripten::val::global("Uint8Array").new_(len);
  js_array.call<void>("set", emscripten::val(emscripten::typed_memory_view(len, data)));
  return js_array;
}

}  // namespace

emscripten::val avif_decode_js(emscripten::val data) {
  emscripten::val result = emscripten::val::object();
  std::vector<uint8_t> input = emscripten::convertJSArrayToNumberVector<uint8_t>(data);
  if (input.empty()) {
    result.set("ok", false);
    result.set("stage", 1);
    return result;
  }
  uint32_t w = 0, h = 0;
  std::vector<uint8_t> rgba;
  g_last_error_stage = 0;
  if (!DecodeFirstFrame(input.data(), input.size(), &w, &h, &rgba)) {
    result.set("ok", false);
    result.set("stage", g_last_error_stage);
    return result;
  }
  result.set("ok", true);
  result.set("width", w);
  result.set("height", h);
  result.set("buffer", ToUint8Array(rgba.data(), rgba.size()));
  return result;
}

emscripten::val avif_encode_js(emscripten::val pixels, int w, int h, bool lossless, int quality, int speed) {
  emscripten::val result = emscripten::val::object();
  std::vector<uint8_t> input = emscripten::convertJSArrayToNumberVector<uint8_t>(pixels);
  if (w <= 0 || h <= 0 || static_cast<size_t>(w) > kMaxDimension || static_cast<size_t>(h) > kMaxDimension ||
      input.size() != static_cast<size_t>(w) * static_cast<size_t>(h) * 4) {
    result.set("ok", false);
    result.set("stage", 1);
    return result;
  }
  if (!lossless && (quality < 0 || quality > 100)) {
    result.set("ok", false);
    result.set("stage", 2);
    return result;
  }
  g_last_error_stage = 0;
  std::vector<uint8_t> encoded;
  if (!EncodeStill(input.data(), static_cast<uint32_t>(w), static_cast<uint32_t>(h), lossless, quality, speed,
                   &encoded) ||
      encoded.empty()) {
    result.set("ok", false);
    result.set("stage", g_last_error_stage == 0 ? 200 : g_last_error_stage);
    return result;
  }
  result.set("ok", true);
  result.set("data", ToUint8Array(encoded.data(), encoded.size()));
  return result;
}

emscripten::val avif_encode_animation_js(emscripten::val allPixels, int w, int h, emscripten::val durationsMs,
                                         bool lossless, int quality, int numLoops, int speed) {
  emscripten::val result = emscripten::val::object();
  std::vector<uint8_t> input = emscripten::convertJSArrayToNumberVector<uint8_t>(allPixels);
  std::vector<uint32_t> durations = emscripten::convertJSArrayToNumberVector<uint32_t>(durationsMs);
  if (w <= 0 || h <= 0 || static_cast<size_t>(w) > kMaxDimension || static_cast<size_t>(h) > kMaxDimension ||
      durations.empty() || durations.size() > kMaxFrames) {
    result.set("ok", false);
    result.set("stage", 1);
    return result;
  }
  if (input.size() != durations.size() * static_cast<size_t>(w) * static_cast<size_t>(h) * 4) {
    result.set("ok", false);
    result.set("stage", 2);
    return result;
  }
  if (!lossless && (quality < 0 || quality > 100)) {
    result.set("ok", false);
    result.set("stage", 3);
    return result;
  }
  avifEncoder* encoder = avifEncoderCreate();
  if (encoder == nullptr) {
    result.set("ok", false);
    result.set("stage", 4);
    return result;
  }
  ConfigureEncoder(encoder, lossless, quality, speed);
  encoder->timescale = 1000;
  encoder->repetitionCount = numLoops <= 0 ? AVIF_REPETITION_COUNT_INFINITE : numLoops - 1;
  const size_t frame_bytes = static_cast<size_t>(w) * static_cast<size_t>(h) * 4;
  bool ok = true;
  int stage = 0;
  for (size_t f = 0; f < durations.size() && ok; f += 1) {
    avifImage* image =
        RgbaToImage(input.data() + f * frame_bytes, static_cast<uint32_t>(w), static_cast<uint32_t>(h));
    if (image == nullptr) {
      ok = false;
      stage = 5;
      break;
    }
    const uint64_t duration = durations[f] < 1 ? 1 : durations[f];
    const avifAddImageFlags flags =
        (f + 1 == durations.size()) ? AVIF_ADD_IMAGE_FLAG_NONE : AVIF_ADD_IMAGE_FLAG_NONE;
    if (avifEncoderAddImage(encoder, image, duration, flags) != AVIF_RESULT_OK) {
      avifImageDestroy(image);
      ok = false;
      stage = 6;
      break;
    }
    avifImageDestroy(image);
  }
  avifRWData output = AVIF_DATA_EMPTY;
  if (ok) {
    if (avifEncoderFinish(encoder, &output) != AVIF_RESULT_OK || output.size == 0) {
      ok = false;
      stage = 7;
    }
  }
  avifEncoderDestroy(encoder);
  if (!ok) {
    if (output.data != nullptr) {
      avifRWDataFree(&output);
    }
    result.set("ok", false);
    result.set("stage", stage);
    return result;
  }
  result.set("ok", true);
  result.set("data", ToUint8Array(output.data, output.size));
  avifRWDataFree(&output);
  return result;
}

emscripten::val avif_frame_count_js(emscripten::val data) {
  emscripten::val result = emscripten::val::object();
  std::vector<uint8_t> input = emscripten::convertJSArrayToNumberVector<uint8_t>(data);
  if (input.empty()) {
    result.set("ok", false);
    return result;
  }
  avifDecoder* decoder = avifDecoderCreate();
  if (decoder == nullptr) {
    result.set("ok", false);
    return result;
  }
  decoder->maxThreads = 1;
  bool ok = false;
  uint32_t count = 0;
  if (avifDecoderSetIOMemory(decoder, input.data(), input.size()) == AVIF_RESULT_OK &&
      avifDecoderParse(decoder) == AVIF_RESULT_OK) {
    // imageCount is exact for stills (1); walk sequences to count frames.
    for (;;) {
      avifResult nextRes = avifDecoderNextImage(decoder);
      if (nextRes == AVIF_RESULT_OK) {
        count += 1;
        if (count > 100000) {
          break;
        }
        continue;
      }
      if (nextRes == AVIF_RESULT_NO_IMAGES_REMAINING) {
        ok = count > 0;
      }
      break;
    }
  }
  avifDecoderDestroy(decoder);
  if (!ok) {
    result.set("ok", false);
    return result;
  }
  result.set("ok", true);
  result.set("count", count);
  return result;
}

EMSCRIPTEN_BINDINGS(avif_bridge) {
  emscripten::function("avif_decode_js", &avif_decode_js);
  emscripten::function("avif_encode_js", &avif_encode_js);
  emscripten::function("avif_encode_animation_js", &avif_encode_animation_js);
  emscripten::function("avif_frame_count_js", &avif_frame_count_js);
}
