/**
 * AVIF export through the Emscripten libavif module built from the
 * `third_party/libavif` submodule with the local libaom codec
 * (`avif_shim.js` + `avif_shim.wasm`). Browsers cannot encode AVIF through
 * a canvas portably (support varies and there is no lossless control), so
 * still frames, spritesheets and single-file sequences go through this
 * codec. Unit tests cover the pure quality mapping; encoding itself is
 * covered by round-trip unit tests of the codec plus end-to-end tests.
 */
import { getAvifCodec, type GnumarusAvifCodec } from "../codec/avif/GnumarusAvif";
import wasmUrl from "../codec/avif/avif_shim.wasm?url";

export const AVIF_MIME = "image/avif";
export const AVIF_EXT = "avif";
export const AVIF_LABEL = "AVIF";

let wasmBinary: Uint8Array | null = null;
let codecPromise: Promise<GnumarusAvifCodec> | null = null;

/** Fetch (once) the WASM bytes the Emscripten module instantiates from. */
async function loadAvifWasm(): Promise<Uint8Array> {
  if (wasmBinary === null) {
    const response = await fetch(wasmUrl);
    if (!response.ok) {
      throw new Error(`could not load the AVIF codec (${response.status})`);
    }
    wasmBinary = new Uint8Array(await response.arrayBuffer());
  }
  return wasmBinary;
}

function getCodec(): Promise<GnumarusAvifCodec> {
  if (codecPromise === null) {
    codecPromise = loadAvifWasm().then((bytes) => getAvifCodec(bytes));
  }
  return codecPromise;
}

export interface GnumarusAvifQuality {
  /** Mathematically lossless when true (default). */
  lossless?: boolean;
  /** Lossy quality 0..100 (higher is better); ignored when lossless. */
  quality?: number;
  /**
   * Encoder effort 1 (fastest) to 10 (slowest, smallest files), mapped
   * onto the aom speed. Omitted keeps the default.
   */
  effort?: number;
}

/** Project texture storage always encodes as fast as possible. */
export const AVIF_STORAGE_EFFORT = 1;

/**
 * Encode RGBA pixels to an AVIF file blob. Lossless by default; lossy maps
 * the 1-100 percent scale directly onto the libavif quality.
 */
export async function encodeAvifStill(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  options?: GnumarusAvifQuality,
): Promise<Uint8Array> {
  const lossless = options?.lossless ?? true;
  const quality = options?.quality ?? 90;
  const codec = await getCodec();
  return codec.encode(buffer, width, height, { lossless, quality, effort: options?.effort });
}

export interface GnumarusAvifAnimationFrame {
  buffer: Uint8ClampedArray;
  delayMs: number;
}

/** Decode AVIF bytes to RGBA pixels (first frame of sequences). */
export async function decodeAvifBytes(data: Uint8Array): Promise<{
  width: number;
  height: number;
  buffer: Uint8ClampedArray;
}> {
  const codec = await getCodec();
  const decoded = codec.decode(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
  return decoded;
}

export async function encodeAvifAnimation(
  frames: GnumarusAvifAnimationFrame[],
  width: number,
  height: number,
  loop: boolean,
  options?: GnumarusAvifQuality,
): Promise<Uint8Array> {
  if (frames.length === 0) {
    throw new Error("cannot encode an AVIF animation without frames");
  }
  const lossless = options?.lossless ?? true;
  const quality = options?.quality ?? 90;
  const flat = new Uint8Array(frames.length * width * height * 4);
  const durations: number[] = [];
  for (let i = 0; i < frames.length; i += 1) {
    const frame = frames[i];
    if (frame === undefined || frame.buffer.length !== width * height * 4) {
      throw new Error("AVIF animation frames must share one size");
    }
    flat.set(frame.buffer, i * width * height * 4);
    durations.push(Math.max(1, Math.round(frame.delayMs)));
  }
  const codec = await getCodec();
  const result = codec.encodeAnimation(flat, width, height, durations, lossless, quality, loop ? 0 : 1, {
    effort: options?.effort,
  });
  return result;
}
