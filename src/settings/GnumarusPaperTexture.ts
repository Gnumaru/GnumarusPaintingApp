/** Built-in paper background textures shipped with the application. */
export type GnumarusPaperTextureId = "a" | "b";

export interface GnumarusPaperTexture {
  width: number;
  height: number;
  /** Straight-alpha RGBA bytes, row-major top-to-bottom. */
  buffer: Uint8ClampedArray;
}

export type GnumarusPaperTextureSet = Record<GnumarusPaperTextureId, GnumarusPaperTexture>;

export const DEFAULT_PAPER_TEXTURE_ID: GnumarusPaperTextureId = "a";

export const GNUMARUS_PAPER_TEXTURE_IDS: readonly GnumarusPaperTextureId[] = ["a", "b"];

export function parsePaperTextureId(value: unknown): GnumarusPaperTextureId {
  return value === "b" ? "b" : "a";
}
