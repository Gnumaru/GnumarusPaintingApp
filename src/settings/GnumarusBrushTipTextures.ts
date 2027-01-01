/**
 * Identifiers for the built-in brush tip textures bundled with the
 * application. Presets reference these ids; the decoded tip images are
 * shipped assets, never stored in project folders or preset JSON.
 */

export type GnumarusBuiltInBrushTipId = "pencil-texture" | "circle-mask";

export const GNUMARUS_BUILT_IN_BRUSH_TIP_IDS: readonly GnumarusBuiltInBrushTipId[] = [
  "pencil-texture",
  "circle-mask",
];

export interface GnumarusBuiltInBrushTipMeta {
  id: GnumarusBuiltInBrushTipId;
  fileName: string;
  /** Display label shown in the tool options tip name. */
  displayName: string;
}

export const GNUMARUS_BUILT_IN_BRUSH_TIP_META: Record<
  GnumarusBuiltInBrushTipId,
  GnumarusBuiltInBrushTipMeta
> = {
  "pencil-texture": {
    id: "pencil-texture",
    fileName: "PencilTextureA128q100.jxl",
    displayName: "PencilTextureA128q100.jxl (128x128)",
  },
  "circle-mask": {
    id: "circle-mask",
    fileName: "CircleMask128.jxl",
    displayName: "CircleMask128.jxl (128x128)",
  },
};

export function isBuiltInBrushTipId(value: unknown): value is GnumarusBuiltInBrushTipId {
  return value === "pencil-texture" || value === "circle-mask";
}

export function parseBuiltInBrushTipId(value: unknown): GnumarusBuiltInBrushTipId | null {
  return isBuiltInBrushTipId(value) ? value : null;
}
