/**
 * Loads and decodes the built-in brush tip textures bundled with the
 * application (128x128 JPEG XL images). Decoded masks are cached for the
 * session and shared by every brush preset that references them.
 */
import { decodeJxlBytes } from "../export/GnumarusJxlExport";
import { paintTipImageFromRgba, type GnumarusPaintTipImage } from "./GnumarusPaintBrush";
import {
  GNUMARUS_BUILT_IN_BRUSH_TIP_META,
  type GnumarusBuiltInBrushTipId,
} from "../settings/GnumarusBrushTipTextures";
import pencilTextureUrl from "../assets/brush/PencilTextureA128q100.jxl?url";
import circleMaskUrl from "../assets/brush/CircleMask128.jxl?url";

export type GnumarusBuiltInBrushTipSet = Record<GnumarusBuiltInBrushTipId, GnumarusPaintTipImage>;

const TIP_URLS: Record<GnumarusBuiltInBrushTipId, string> = {
  "pencil-texture": pencilTextureUrl,
  "circle-mask": circleMaskUrl,
};

async function loadOne(id: GnumarusBuiltInBrushTipId): Promise<GnumarusPaintTipImage> {
  const response = await fetch(TIP_URLS[id]);
  if (!response.ok) {
    throw new Error(`could not load brush tip texture ${GNUMARUS_BUILT_IN_BRUSH_TIP_META[id].fileName} (${response.status})`);
  }
  const decoded = await decodeJxlBytes(new Uint8Array(await response.arrayBuffer()));
  if (
    !Number.isInteger(decoded.width) ||
    !Number.isInteger(decoded.height) ||
    decoded.width < 1 ||
    decoded.height < 1 ||
    decoded.buffer.length !== decoded.width * decoded.height * 4
  ) {
    throw new Error(`invalid brush tip texture size (${id})`);
  }
  // Pencil texture is an opaque grayscale tooth map: lighter paper grain
  // carries more pencil coverage (black is transparent). Circle mask uses
  // its alpha channel as-is.
  const mode = id === "circle-mask" ? "alpha-only" : "black-is-transparent";
  const tip = paintTipImageFromRgba(decoded.buffer, decoded.width, decoded.height, mode);
  if (tip === null) {
    throw new Error(`brush tip texture has no coverage (${id})`);
  }
  return tip;
}

let cached: GnumarusBuiltInBrushTipSet | null = null;
let cachedPromise: Promise<GnumarusBuiltInBrushTipSet> | null = null;

/** Already-decoded built-in tips, or null when the lazy load has not finished. */
export function getLoadedGnumarusBuiltInBrushTips(): GnumarusBuiltInBrushTipSet | null {
  return cached;
}

export function loadGnumarusBuiltInBrushTips(): Promise<GnumarusBuiltInBrushTipSet> {
  if (cached !== null) {
    return Promise.resolve(cached);
  }
  if (cachedPromise !== null) {
    return cachedPromise;
  }
  const promise = Promise.all([
    loadOne("pencil-texture"),
    loadOne("circle-mask"),
  ]).then(([pencilTexture, circleMask]) => {
    const set: GnumarusBuiltInBrushTipSet = {
      "pencil-texture": pencilTexture,
      "circle-mask": circleMask,
    };
    cached = set;
    return set;
  });
  cachedPromise = promise.catch((error: unknown) => {
    cachedPromise = null;
    throw error;
  });
  return cachedPromise;
}
