/**
 * Type declarations for the Emscripten embind build of
 * `third_party/avif-shim/avif_shim.cc` (libavif decode/encode bridge).
 */
export interface AvifBridgeResult {
  readonly ok: boolean;
  readonly stage?: number;
  readonly width?: number;
  readonly height?: number;
  readonly buffer?: Uint8Array;
  readonly data?: Uint8Array;
}

export interface AvifShimModule {
  avif_decode_js(data: Uint8Array): AvifBridgeResult;
  avif_encode_js(pixels: Uint8Array, w: number, h: number, lossless: boolean, quality: number, effort: number): AvifBridgeResult;
  avif_encode_animation_js(
    pixels: Uint8Array,
    w: number,
    h: number,
    durationsMs: number[],
    lossless: boolean,
    quality: number,
    numLoops: number,
    effort: number,
  ): AvifBridgeResult;
  avif_frame_count_js(data: Uint8Array): { ok: boolean; count?: number };
}

declare const createAvifModule: (overrides?: { wasmBinary?: Uint8Array }) => Promise<AvifShimModule>;
export default createAvifModule;
