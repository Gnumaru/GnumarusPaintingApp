/**
 * AV1 Image File Format read/write through the Emscripten libavif module
 * built from the `third_party/libavif` submodule with the local libaom
 * codec (`src/codec/avif/avif_shim.js` + `.wasm`). Single-threaded WASM,
 * so no special hosting headers are required.
 *
 * The module instance is created lazily from explicit WASM bytes: the shell
 * fetches the bundled `.wasm` asset, unit tests read it from disk. This
 * keeps bundler-specific URL handling out of the codec itself.
 */
import createAvifModule, { type AvifShimModule } from "./avif_shim.js";

export class GnumarusAvifError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GnumarusAvifError";
  }
}

export interface GnumarusAvifImage {
  width: number;
  height: number;
  buffer: Uint8ClampedArray;
}

export interface GnumarusAvifEncodeOptions {
  /** Mathematically lossless when true (default). */
  lossless?: boolean;
  /** Lossy quality 0..100 (higher is better); ignored when lossless. */
  quality?: number;
  /**
   * Encoder effort 1 (fastest) to 10 (slowest, smallest files), mapped
   * onto the aom speed 10..0. Omitted (or out of range) keeps the default.
   */
  effort?: number;
}

const AVIF_MAX_DIMENSION = 16384;

export class GnumarusAvifCodec {
  private constructor(private readonly module: AvifShimModule) {}

  /**
   * When `wasmBinary` is omitted the module locates its sibling `.wasm`
   * file itself (works in Node; browsers must pass explicit bytes since
   * bundlers relocate the script).
   */
  static async create(wasmBinary?: Uint8Array): Promise<GnumarusAvifCodec> {
    const module = await createAvifModule(wasmBinary === undefined ? {} : { wasmBinary });
    return new GnumarusAvifCodec(module);
  }

  /** Decode AVIF bytes to 8-bit RGBA (first frame of sequences). */
  decode(data: Uint8Array): GnumarusAvifImage {
    if (data.length === 0) {
      throw new GnumarusAvifError("cannot decode an empty AVIF file");
    }
    const result = this.module.avif_decode_js(data);
    if (!result.ok || typeof result.width !== "number" || typeof result.height !== "number" || !(result.buffer instanceof Uint8Array)) {
      throw new GnumarusAvifError(`failed to decode AVIF data (stage ${result.stage ?? "?"})`);
    }
    const { width, height } = result;
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > AVIF_MAX_DIMENSION || height > AVIF_MAX_DIMENSION) {
      throw new GnumarusAvifError(`decoded AVIF has invalid dimensions ${width}x${height}`);
    }
    if (result.buffer.length !== width * height * 4) {
      throw new GnumarusAvifError("decoded AVIF buffer size does not match dimensions");
    }
    return { width, height, buffer: new Uint8ClampedArray(result.buffer) };
  }

  /** Encode 8-bit RGBA pixels to AVIF bytes. */
  encode(buffer: Uint8ClampedArray, width: number, height: number, options?: GnumarusAvifEncodeOptions): Uint8Array {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
      throw new GnumarusAvifError(`cannot encode AVIF with invalid dimensions ${width}x${height}`);
    }
    if (buffer.length !== width * height * 4) {
      throw new GnumarusAvifError("pixel buffer size does not match dimensions");
    }
    const lossless = options?.lossless ?? true;
    const quality = options?.quality ?? 90;
    if (!lossless && (!Number.isFinite(quality) || quality < 0 || quality > 100)) {
      throw new GnumarusAvifError(`invalid AVIF quality ${quality}`);
    }
    const bytes = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    const result = this.module.avif_encode_js(bytes, width, height, lossless, quality, options?.effort ?? 0);
    if (!result.ok || !(result.data instanceof Uint8Array) || result.data.length < 1) {
      throw new GnumarusAvifError(`failed to encode AVIF data (stage ${result.stage ?? "?"})`);
    }
    return new Uint8Array(result.data);
  }

  /**
   * Encode uniform RGBA frames to a single AVIF image sequence. Durations
   * are milliseconds; `numLoops` follows the container convention (0 loops
   * forever). Decoding reads back the first frame.
   */
  encodeAnimation(
    flat: Uint8Array,
    width: number,
    height: number,
    durationsMs: number[],
    lossless: boolean,
    quality: number,
    numLoops: number,
    options?: GnumarusAvifEncodeOptions,
  ): Uint8Array {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
      throw new GnumarusAvifError(`cannot encode AVIF with invalid dimensions ${width}x${height}`);
    }
    if (durationsMs.length === 0 || flat.length !== durationsMs.length * width * height * 4) {
      throw new GnumarusAvifError("AVIF animation frames must share one size");
    }
    if (!lossless && (!Number.isFinite(quality) || quality < 0 || quality > 100)) {
      throw new GnumarusAvifError(`invalid AVIF quality ${quality}`);
    }
    const result = this.module.avif_encode_animation_js(flat, width, height, durationsMs, lossless, quality, numLoops, options?.effort ?? 0);
    if (!result.ok || !(result.data instanceof Uint8Array) || result.data.length < 1) {
      throw new GnumarusAvifError(`failed to encode AVIF animation (stage ${result.stage ?? "?"})`);
    }
    return new Uint8Array(result.data);
  }

  /** Number of frames in an AVIF file (still or sequence). */
  frameCount(data: Uint8Array): number {
    if (data.length === 0) {
      throw new GnumarusAvifError("cannot inspect an empty AVIF file");
    }
    const result = this.module.avif_frame_count_js(data);
    if (!result.ok || typeof result.count !== "number") {
      throw new GnumarusAvifError("failed to read AVIF frame count");
    }
    return result.count;
  }
}

let cachedCodec: Promise<GnumarusAvifCodec> | null = null;

/** Shared codec instance; the module is instantiated once per session. */
export function getAvifCodec(wasmBinary?: Uint8Array): Promise<GnumarusAvifCodec> {
  if (cachedCodec === null) {
    cachedCodec = GnumarusAvifCodec.create(wasmBinary);
  }
  return cachedCodec;
}
