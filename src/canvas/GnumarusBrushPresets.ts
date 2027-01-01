/**
 * Shareable brush presets: every brush paint setting as versioned JSON.
 * Tip *images* are intentionally excluded (bitmaps don't belong in a
 * settings preset): applying an `image`-kind preset without an installed
 * tip paints nothing until one is imported. Dual tips are likewise
 * excluded; dual tuning (scale/strength) is included.
 */
import type { GnumarusBlendMode } from "./GnumarusPixelBuffer";
import type { GnumarusBrushTipKind } from "./GnumarusPaintBrush";
import type { GnumarusPressureCurve } from "./GnumarusPaintBrush";
import { GNUMARUS_MAX_AIRBRUSH_RATE } from "./GnumarusPaintBrush";
import type {
  GnumarusBrushSource,
  GnumarusPressureResponse,
  GnumarusSelectionBrushMode,
} from "./GnumarusPixelBuffer";
import type { GnumarusStabilizerMode } from "./GnumarusStabilizer";
import type { GnumarusSymmetryMode } from "./GnumarusPaintBrush";
import type { GnumarusTipAngleMode } from "./GnumarusPaintBrush";
import type { GnumarusWrapMode } from "./GnumarusViewportMath";
import type { GnumarusBrushShape, GnumarusShadeDirection } from "./GnumarusPixelBuffer";
import { GNUMARUS_MAX_MAX_BRUSH_SIZE } from "../settings/GnumarusBrushSettings";
import {
  isBuiltInBrushTipId,
  type GnumarusBuiltInBrushTipId,
} from "../settings/GnumarusBrushTipTextures";
import type { GnumarusLocale } from "../i18n/GnumarusI18n";

/** Brush color source: solid foreground or stepping through a palette. */
export type GnumarusBrushColorMode = "solid" | "palette";

export interface GnumarusBrushPreset {
  version: 1;
  name: string;
  /** Brazilian Portuguese display label; absent means showing `name`. */
  labelPt?: string;
  /** Latin American Spanish display label; absent means showing `name`. */
  labelEs?: string;
  /** French display label; absent means showing `name`. */
  labelFr?: string;
  /** German display label; absent means showing `name`. */
  labelDe?: string;
  /** Italian display label; absent means showing `name`. */
  labelIt?: string;
  /** Ukrainian display label; absent means showing `name`. */
  labelUk?: string;
  /** Russian display label; absent means showing `name`. */
  labelRu?: string;
  /** Simplified Chinese display label; absent means showing `name`. */
  labelZhHans?: string;
  /** Japanese display label; absent means showing `name`. */
  labelJa?: string;
  /** Korean display label; absent means showing `name`. */
  labelKo?: string;
  /** Arabic display label; absent means showing `name`. */
  labelAr?: string;
  /** Hindi display label; absent means showing `name`. */
  labelHi?: string;
  brushSize: number;
  /** Minimum pressure size; absent in older files means a fixed brushSize. */
  brushSizeMin?: number;
  brushShape: GnumarusBrushShape;
  brushTipKind: GnumarusBrushTipKind;
  /** Built-in bundled main image tip id; absent keeps the session tip. */
  brushTipTexture?: GnumarusBuiltInBrushTipId;
  /** Built-in bundled secondary (dual) image tip id; absent keeps the session tip. */
  dualTipTexture?: GnumarusBuiltInBrushTipId;
  brushHardness: number;
  brushSpacing: number;
  brushFlow: number;
  pressureResponse: GnumarusPressureResponse;
  pressureSizeCurve: GnumarusPressureCurve;
  pressureAlphaCurve: GnumarusPressureCurve;
  paintFuzzy: number;
  paintGrainStrength: number;
  paintGrainScale: number;
  tiltSizeAmount: number;
  speedFadeAmount: number;
  tipAngleMode: GnumarusTipAngleMode;
  airbrushRate: number;
  smudgeRate: number;
  smudgeWet: number;
  paintDualScale: number;
  paintDualStrength: number;
  /** Scatter reach as a dab-diameter fraction; absent in older files means 0 (off). */
  paintScatter?: number;
  /** Scatter fills a disk when true, else runs perpendicular; absent means false. */
  paintScatterBothAxes?: boolean;
  /** Dabs per spacing step; absent in older files means 1. */
  paintCount?: number;
  /** Count randomization 0..1; absent in older files means 0. */
  paintCountJitter?: number;
  /** Fixed tip angle in degrees (angle mode "fixed"); absent means 0. */
  tipFixedAngle?: number;
  /** Tip rotation jitter 0..1 (+/-180 deg); absent in older files means 0. */
  paintAngleJitter?: number;
  /** Footprint roundness 0.05..1; absent in older files means 1 (round). */
  paintRoundness?: number;
  /** Roundness jitter 0..1; absent in older files means 0. */
  paintRoundnessJitter?: number;
  /** Floor for jittered roundness 0.01..1; absent in older files means 1. */
  paintRoundnessMin?: number;
  /** Size jitter 0..1; absent in older files means 0. */
  paintSizeJitter?: number;
  /** Floor for jittered size 0.01..1; absent in older files means 1. */
  paintSizeMin?: number;
  /** Hue jitter 0..1 (+/-180 deg); absent in older files means 0. */
  paintHueJitter?: number;
  /** Saturation jitter 0..1; absent in older files means 0. */
  paintSatJitter?: number;
  /** Brightness (lightness) jitter 0..1; absent in older files means 0. */
  paintBrightJitter?: number;
  /** Fraction of pixels kept (pixel spray); absent in older files means 1. */
  pixelSprayDensity?: number;
  /** Ordered Bayer-4x4 dithering; absent in older files means false. */
  brushDither?: boolean;
  /** Solid foreground vs palette stepping; absent in older files means solid. */
  brushColorMode?: GnumarusBrushColorMode;
  /** Palette-shading step direction; absent in older files means forward. */
  shadeDirection?: GnumarusShadeDirection;
  blendMode: GnumarusBlendMode;
  accumulate: boolean;
  /** Symmetry mode; absent in older files means off. */
  symmetryMode?: GnumarusSymmetryMode;
  /** Wrap-around mode; absent in older files means off. */
  wrapMode?: GnumarusWrapMode;
  /** Fixed dab rotation in degrees (-180..180); absent in older files means 0. */
  brushAngle?: number;
  /** Anti-aliasing toggle; absent in older files means false. */
  brushAntialias?: boolean;
  /** Pixel-perfect 1px thinning toggle; absent in older files means false. */
  brushPixelPerfect?: boolean;
  /** Pixel tip vs captured selection brush; absent in older files means "tip". */
  brushSource?: GnumarusBrushSource;
  /** Captured selection brush stamping mode; absent means "stamp". */
  selectionBrushMode?: GnumarusSelectionBrushMode;
  /** Stroke stabilizer mode; absent in older files means "none". */
  stabilizerMode?: GnumarusStabilizerMode;
  /** Rope stabilizer leash length in pixels (1..200); absent means 20. */
  ropeLength?: number;
  /** Follow stabilizer strength (1..100); absent means 20. */
  followStrength?: number;
}

export const BRUSH_PRESET_STORAGE_KEY = "gnumarus.brushPresets.v1";

export class GnumarusBrushPresetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GnumarusBrushPresetError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function checkString(value: unknown, field: string, allowed: readonly string[]): string {
  if (typeof value !== "string" || !allowed.includes(value)) {
    throw new GnumarusBrushPresetError(`preset has an invalid ${field}`);
  }
  return value;
}

function checkSymmetry(value: unknown): GnumarusSymmetryMode {
  if (value === undefined) {
    return "off";
  }
  if (value === "mirror-x" || value === "mirror-y" || value === "both" || value === "off") {
    return value;
  }
  throw new GnumarusBrushPresetError("preset has an invalid symmetryMode");
}

function checkWrapMode(value: unknown): GnumarusWrapMode {
  if (value === undefined) {
    return "off";
  }
  if (value === "x" || value === "y" || value === "both" || value === "off") {
    return value;
  }
  throw new GnumarusBrushPresetError("preset has an invalid wrapMode");
}

function optionalEnum<T extends string>(
  value: unknown,
  field: string,
  allowed: readonly T[],
): T | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string" || !(allowed as readonly string[]).includes(value)) {
    throw new GnumarusBrushPresetError(`preset has an invalid ${field}`);
  }
  return value as T;
}

function optionalBoolean(value: unknown, field: string): boolean | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "boolean") {
    throw new GnumarusBrushPresetError(`preset has an invalid ${field}`);
  }
  return value;
}

function optionalBuiltInBrushTip(
  value: unknown,
  field: string,
): GnumarusBuiltInBrushTipId | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!isBuiltInBrushTipId(value)) {
    throw new GnumarusBrushPresetError(`preset has an invalid ${field}`);
  }
  return value;
}

function optionalNumber(
  value: unknown,
  field: string,
  min: number,
  max: number,
): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!isFiniteNumber(value) || value < min || value > max) {
    throw new GnumarusBrushPresetError(`preset has an invalid ${field}`);
  }
  return value;
}

/** Validate unknown JSON into a brush preset (v1 only). */
export function parseBrushPreset(jsonText: string): GnumarusBrushPreset {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText) as unknown;
  } catch {
    throw new GnumarusBrushPresetError("preset is not valid JSON");
  }
  if (!isRecord(parsed)) {
    throw new GnumarusBrushPresetError("preset root must be an object");
  }
  if (parsed["version"] !== 1) {
    throw new GnumarusBrushPresetError("unsupported preset version");
  }
  const name = parsed["name"];
  if (typeof name !== "string" || name.length === 0 || name.length > 64) {
    throw new GnumarusBrushPresetError("preset has an invalid name");
  }
  const labelPtRaw = parsed["labelPt"];
  if (labelPtRaw !== undefined && (typeof labelPtRaw !== "string" || labelPtRaw.length === 0 || labelPtRaw.length > 64)) {
    throw new GnumarusBrushPresetError("preset has an invalid labelPt");
  }
  const labelPt = labelPtRaw === undefined ? undefined : (labelPtRaw as string);
  const labelEsRaw = parsed["labelEs"];
  if (labelEsRaw !== undefined && (typeof labelEsRaw !== "string" || labelEsRaw.length === 0 || labelEsRaw.length > 64)) {
    throw new GnumarusBrushPresetError("preset has an invalid labelEs");
  }
  const labelEs = labelEsRaw === undefined ? undefined : (labelEsRaw as string);
  const labelFrRaw = parsed["labelFr"];
  if (labelFrRaw !== undefined && (typeof labelFrRaw !== "string" || labelFrRaw.length === 0 || labelFrRaw.length > 64)) {
    throw new GnumarusBrushPresetError("preset has an invalid labelFr");
  }
  const labelFr = labelFrRaw === undefined ? undefined : (labelFrRaw as string);
  const labelDeRaw = parsed["labelDe"];
  if (labelDeRaw !== undefined && (typeof labelDeRaw !== "string" || labelDeRaw.length === 0 || labelDeRaw.length > 64)) {
    throw new GnumarusBrushPresetError("preset has an invalid labelDe");
  }
  const labelDe = labelDeRaw === undefined ? undefined : (labelDeRaw as string);
  const labelItRaw = parsed["labelIt"];
  if (labelItRaw !== undefined && (typeof labelItRaw !== "string" || labelItRaw.length === 0 || labelItRaw.length > 64)) {
    throw new GnumarusBrushPresetError("preset has an invalid labelIt");
  }
  const labelIt = labelItRaw === undefined ? undefined : (labelItRaw as string);
  const labelUkRaw = parsed["labelUk"];
  if (labelUkRaw !== undefined && (typeof labelUkRaw !== "string" || labelUkRaw.length === 0 || labelUkRaw.length > 64)) {
    throw new GnumarusBrushPresetError("preset has an invalid labelUk");
  }
  const labelUk = labelUkRaw === undefined ? undefined : (labelUkRaw as string);
  const labelRuRaw = parsed["labelRu"];
  if (labelRuRaw !== undefined && (typeof labelRuRaw !== "string" || labelRuRaw.length === 0 || labelRuRaw.length > 64)) {
    throw new GnumarusBrushPresetError("preset has an invalid labelRu");
  }
  const labelRu = labelRuRaw === undefined ? undefined : (labelRuRaw as string);
  const labelZhHansRaw = parsed["labelZhHans"];
  if (labelZhHansRaw !== undefined && (typeof labelZhHansRaw !== "string" || labelZhHansRaw.length === 0 || labelZhHansRaw.length > 64)) {
    throw new GnumarusBrushPresetError("preset has an invalid labelZhHans");
  }
  const labelZhHans = labelZhHansRaw === undefined ? undefined : (labelZhHansRaw as string);
  const labelJaRaw = parsed["labelJa"];
  if (labelJaRaw !== undefined && (typeof labelJaRaw !== "string" || labelJaRaw.length === 0 || labelJaRaw.length > 64)) {
    throw new GnumarusBrushPresetError("preset has an invalid labelJa");
  }
  const labelJa = labelJaRaw === undefined ? undefined : (labelJaRaw as string);
  const labelKoRaw = parsed["labelKo"];
  if (labelKoRaw !== undefined && (typeof labelKoRaw !== "string" || labelKoRaw.length === 0 || labelKoRaw.length > 64)) {
    throw new GnumarusBrushPresetError("preset has an invalid labelKo");
  }
  const labelKo = labelKoRaw === undefined ? undefined : (labelKoRaw as string);
  const labelArRaw = parsed["labelAr"];
  if (labelArRaw !== undefined && (typeof labelArRaw !== "string" || labelArRaw.length === 0 || labelArRaw.length > 64)) {
    throw new GnumarusBrushPresetError("preset has an invalid labelAr");
  }
  const labelAr = labelArRaw === undefined ? undefined : (labelArRaw as string);
  const labelHiRaw = parsed["labelHi"];
  if (labelHiRaw !== undefined && (typeof labelHiRaw !== "string" || labelHiRaw.length === 0 || labelHiRaw.length > 64)) {
    throw new GnumarusBrushPresetError("preset has an invalid labelHi");
  }
  const labelHi = labelHiRaw === undefined ? undefined : (labelHiRaw as string);
  const numbers: Array<[string, number, number]> = [
    ["brushSize", 0.1, GNUMARUS_MAX_MAX_BRUSH_SIZE],
    ["brushSizeMin", 0.1, GNUMARUS_MAX_MAX_BRUSH_SIZE],
    ["brushHardness", 0, 1],
    ["brushSpacing", 0.05, 4],
    ["brushFlow", 0.01, 1],
    ["paintFuzzy", 0, 1],
    ["paintGrainStrength", 0, 1],
    ["paintGrainScale", 2, 64],
    ["tiltSizeAmount", 0, 1],
    ["speedFadeAmount", 0, 1],
    ["airbrushRate", 0, GNUMARUS_MAX_AIRBRUSH_RATE],
    ["smudgeRate", 0, 1],
    ["smudgeWet", 0, 1],
    ["paintDualScale", 0.25, 4],
    ["paintDualStrength", 0, 1],
    ["paintScatter", 0, 4],
    ["paintCount", 1, 32],
    ["paintCountJitter", 0, 1],
    ["tipFixedAngle", 0, 360],
    ["paintAngleJitter", 0, 1],
    ["paintRoundness", 0.05, 1],
    ["paintRoundnessJitter", 0, 1],
    ["paintRoundnessMin", 0.01, 1],
    ["paintSizeJitter", 0, 1],
    ["paintSizeMin", 0.01, 1],
    ["paintHueJitter", 0, 1],
    ["paintSatJitter", 0, 1],
    ["paintBrightJitter", 0, 1],
    ["pixelSprayDensity", 0.01, 1],
  ];
  const optionalNumeric = new Set([
    "brushSizeMin",
    "pixelSprayDensity",
    "paintScatter",
    "paintCount",
    "paintCountJitter",
    "tipFixedAngle",
    "paintAngleJitter",
    "paintRoundness",
    "paintRoundnessJitter",
    "paintRoundnessMin",
    "paintSizeJitter",
    "paintSizeMin",
    "paintHueJitter",
    "paintSatJitter",
    "paintBrightJitter",
  ]);
  const numeric: Record<string, number> = {};
  for (const [field, min, max] of numbers) {
    const value = parsed[field];
    if (value === undefined) {
      if (optionalNumeric.has(field)) {
        continue;
      }
      throw new GnumarusBrushPresetError(`preset has an invalid ${field}`);
    }
    if (!isFiniteNumber(value) || value < min || value > max) {
      throw new GnumarusBrushPresetError(`preset has an invalid ${field}`);
    }
    numeric[field] = value;
  }
  const accumulate = parsed["accumulate"];
  if (typeof accumulate !== "boolean") {
    throw new GnumarusBrushPresetError("preset has an invalid accumulate flag");
  }
  const brushTipTexture = optionalBuiltInBrushTip(parsed["brushTipTexture"], "brushTipTexture");
  const dualTipTexture = optionalBuiltInBrushTip(parsed["dualTipTexture"], "dualTipTexture");
  const brushAngle = optionalNumber(parsed["brushAngle"], "brushAngle", -180, 180);
  const brushAntialias = optionalBoolean(parsed["brushAntialias"], "brushAntialias");
  const brushPixelPerfect = optionalBoolean(parsed["brushPixelPerfect"], "brushPixelPerfect");
  const brushSource = optionalEnum(parsed["brushSource"], "brushSource", ["tip", "selection"] as const);
  const selectionBrushMode = optionalEnum(parsed["selectionBrushMode"], "selectionBrushMode", [
    "stamp",
    "origin",
    "destination",
  ] as const);
  const stabilizerMode = optionalEnum(parsed["stabilizerMode"], "stabilizerMode", [
    "none",
    "rope",
    "follow",
  ] as const);
  const ropeLength = optionalNumber(parsed["ropeLength"], "ropeLength", 1, 200);
  const followStrength = optionalNumber(parsed["followStrength"], "followStrength", 1, 100);
  const preset: GnumarusBrushPreset = {
    version: 1,
    name,
    ...(labelPt === undefined ? {} : { labelPt }),
    ...(labelEs === undefined ? {} : { labelEs }),
    ...(labelFr === undefined ? {} : { labelFr }),
    ...(labelDe === undefined ? {} : { labelDe }),
    ...(labelIt === undefined ? {} : { labelIt }),
    ...(labelUk === undefined ? {} : { labelUk }),
    ...(labelRu === undefined ? {} : { labelRu }),
    ...(labelZhHans === undefined ? {} : { labelZhHans }),
    ...(labelJa === undefined ? {} : { labelJa }),
    ...(labelKo === undefined ? {} : { labelKo }),
    ...(labelAr === undefined ? {} : { labelAr }),
    ...(labelHi === undefined ? {} : { labelHi }),
    brushSize: numeric["brushSize"] ?? 1,
    brushSizeMin: numeric["brushSizeMin"] ?? numeric["brushSize"] ?? 1,
    brushShape: checkString(parsed["brushShape"], "brushShape", ["square", "circle", "line"]) as GnumarusBrushShape,
    brushTipKind: checkString(parsed["brushTipKind"], "brushTipKind", ["pixel", "soft", "image"]) as GnumarusBrushTipKind,
    ...(brushTipTexture === undefined ? {} : { brushTipTexture }),
    ...(dualTipTexture === undefined ? {} : { dualTipTexture }),
    brushHardness: numeric["brushHardness"] ?? 0.5,
    brushSpacing: numeric["brushSpacing"] ?? 0.15,
    brushFlow: numeric["brushFlow"] ?? 1,
    pressureResponse: checkString(parsed["pressureResponse"], "pressureResponse", [
      "none",
      "size",
      "opacity",
      "size+opacity",
    ]) as GnumarusPressureResponse,
    pressureSizeCurve: checkString(parsed["pressureSizeCurve"], "pressureSizeCurve", [
      "linear",
      "soft",
      "firm",
    ]) as GnumarusPressureCurve,
    pressureAlphaCurve: checkString(parsed["pressureAlphaCurve"], "pressureAlphaCurve", [
      "linear",
      "soft",
      "firm",
    ]) as GnumarusPressureCurve,
    paintFuzzy: numeric["paintFuzzy"] ?? 0,
    paintGrainStrength: numeric["paintGrainStrength"] ?? 0,
    paintGrainScale: numeric["paintGrainScale"] ?? 8,
    tiltSizeAmount: numeric["tiltSizeAmount"] ?? 0,
    speedFadeAmount: numeric["speedFadeAmount"] ?? 0,
    tipAngleMode: checkString(parsed["tipAngleMode"], "tipAngleMode", ["none", "direction", "fixed"]) as GnumarusTipAngleMode,
    airbrushRate: numeric["airbrushRate"] ?? 0,
    smudgeRate: numeric["smudgeRate"] ?? 0,
    smudgeWet: numeric["smudgeWet"] ?? 0,
    paintDualScale: numeric["paintDualScale"] ?? 1,
    paintDualStrength: numeric["paintDualStrength"] ?? 1,
    paintScatter: numeric["paintScatter"] ?? 0,
    paintScatterBothAxes: parsed["paintScatterBothAxes"] === true,
    paintCount: numeric["paintCount"] ?? 1,
    paintCountJitter: numeric["paintCountJitter"] ?? 0,
    tipFixedAngle: numeric["tipFixedAngle"] ?? 0,
    paintAngleJitter: numeric["paintAngleJitter"] ?? 0,
    paintRoundness: numeric["paintRoundness"] ?? 1,
    paintRoundnessJitter: numeric["paintRoundnessJitter"] ?? 0,
    paintRoundnessMin: numeric["paintRoundnessMin"] ?? 1,
    paintSizeJitter: numeric["paintSizeJitter"] ?? 0,
    paintSizeMin: numeric["paintSizeMin"] ?? 1,
    paintHueJitter: numeric["paintHueJitter"] ?? 0,
    paintSatJitter: numeric["paintSatJitter"] ?? 0,
    paintBrightJitter: numeric["paintBrightJitter"] ?? 0,
    pixelSprayDensity: numeric["pixelSprayDensity"] ?? 1,
    brushDither: parsed["brushDither"] === true,
    brushColorMode: checkString(parsed["brushColorMode"] ?? "solid", "brushColorMode", [
      "solid",
      "palette",
    ]) as GnumarusBrushColorMode,
    shadeDirection: checkString(parsed["shadeDirection"] ?? "forward", "shadeDirection", [
      "forward",
      "backward",
    ]) as GnumarusShadeDirection,
    blendMode: checkString(parsed["blendMode"], "blendMode", ["normal", "copy", "eraser"]) as GnumarusBlendMode,
    accumulate,
    symmetryMode: checkSymmetry(parsed["symmetryMode"]),
    wrapMode: checkWrapMode(parsed["wrapMode"]),
    ...(brushAngle === undefined ? {} : { brushAngle }),
    ...(brushAntialias === undefined ? {} : { brushAntialias }),
    ...(brushPixelPerfect === undefined ? {} : { brushPixelPerfect }),
    ...(brushSource === undefined ? {} : { brushSource }),
    ...(selectionBrushMode === undefined ? {} : { selectionBrushMode }),
    ...(stabilizerMode === undefined ? {} : { stabilizerMode }),
    ...(ropeLength === undefined ? {} : { ropeLength }),
    ...(followStrength === undefined ? {} : { followStrength }),
  };
  return preset;
}

export function serializeBrushPreset(preset: GnumarusBrushPreset): string {
  return JSON.stringify(preset, null, 2);
}

/**
 * Display name of a preset for a locale: the localized label when asked
 * and present, otherwise the stable English identity name. Custom
 * (user-named) presets have no label and always show their name.
 */
export function displayBrushPresetName(preset: GnumarusBrushPreset, locale: GnumarusLocale): string {
  if (locale === "pt-BR" && preset.labelPt !== undefined && preset.labelPt.length > 0) {
    return preset.labelPt;
  }
  if (locale === "es" && preset.labelEs !== undefined && preset.labelEs.length > 0) {
    return preset.labelEs;
  }
  if (locale === "fr" && preset.labelFr !== undefined && preset.labelFr.length > 0) {
    return preset.labelFr;
  }
  if (locale === "de" && preset.labelDe !== undefined && preset.labelDe.length > 0) {
    return preset.labelDe;
  }
  if (locale === "it" && preset.labelIt !== undefined && preset.labelIt.length > 0) {
    return preset.labelIt;
  }
  if (locale === "uk" && preset.labelUk !== undefined && preset.labelUk.length > 0) {
    return preset.labelUk;
  }
  if (locale === "ru" && preset.labelRu !== undefined && preset.labelRu.length > 0) {
    return preset.labelRu;
  }
  if (locale === "zh-Hans" && preset.labelZhHans !== undefined && preset.labelZhHans.length > 0) {
    return preset.labelZhHans;
  }
  if (locale === "ja" && preset.labelJa !== undefined && preset.labelJa.length > 0) {
    return preset.labelJa;
  }
  if (locale === "ko" && preset.labelKo !== undefined && preset.labelKo.length > 0) {
    return preset.labelKo;
  }
  if (locale === "ar" && preset.labelAr !== undefined && preset.labelAr.length > 0) {
    return preset.labelAr;
  }
  if (locale === "hi" && preset.labelHi !== undefined && preset.labelHi.length > 0) {
    return preset.labelHi;
  }
  return preset.name;
}

/** Parse a stored custom-preset list (array of preset JSON strings or objects). */
export function parseBrushPresetList(jsonText: string): GnumarusBrushPreset[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText) as unknown;
  } catch {
    throw new GnumarusBrushPresetError("preset list is not valid JSON");
  }
  if (!Array.isArray(parsed)) {
    throw new GnumarusBrushPresetError("preset list root must be an array");
  }
  return parsed.map((entry) => parseBrushPreset(JSON.stringify(entry)));
}

export function serializeBrushPresetList(presets: GnumarusBrushPreset[]): string {
  return JSON.stringify(presets, null, 2);
}

/** Built-in presets shipped with the app (always valid by construction). */
export const BUILT_IN_BRUSH_PRESETS: GnumarusBrushPreset[] = [  {
    version: 1,
    name: "Pixel Hard",
    labelPt: "Pixel duro",
    labelEs: "Píxel duro",
    labelFr: "Pixel dur",
    labelDe: "Harter Pixel",
    labelIt: "Pixel duro",
    labelUk: "Твердий піксель",
    labelRu: "Твёрдый пиксель",
    labelZhHans: "硬像素",
    labelJa: "ハードピクセル",
    labelKo: "하드 픽셀",
    labelAr: "بكسل صلب",
    labelHi: "हार्ड पिक्सेल",
    brushSize: 1,
    brushSizeMin: 1,
    brushShape: "circle",
    brushTipKind: "pixel",
    brushHardness: 0.5,
    brushSpacing: 0.15,
    brushFlow: 1,
    pressureResponse: "none",
    pressureSizeCurve: "linear",
    pressureAlphaCurve: "linear",
    paintFuzzy: 0,
    paintGrainStrength: 0,
    paintGrainScale: 8,
    tiltSizeAmount: 0,
    speedFadeAmount: 0,
    tipAngleMode: "none",
    paintScatter: 0,
    paintScatterBothAxes: false,
    paintCount: 1,
    paintCountJitter: 0,
    tipFixedAngle: 0,
    paintAngleJitter: 0,
    paintRoundness: 1,
    paintRoundnessJitter: 0,
    paintRoundnessMin: 1,
    paintSizeJitter: 0,
    paintSizeMin: 1,
    paintHueJitter: 0,
    paintSatJitter: 0,
    paintBrightJitter: 0,
    airbrushRate: 0,
    smudgeRate: 0,
    smudgeWet: 0,
    paintDualScale: 1,
    paintDualStrength: 1,
    pixelSprayDensity: 1,
    brushDither: false,
    brushColorMode: "solid",
    shadeDirection: "forward",
    blendMode: "normal",
    accumulate: true,
    symmetryMode: "off",
    wrapMode: "off",
  },
  {
    version: 1,
    name: "Pixel Hard (Pressure = Size)",
    labelPt: "Pixel duro (pressão = tamanho)",
    labelEs: "Píxel duro (presión = tamaño)",
    labelFr: "Pixel dur (pression = taille)",
    labelDe: "Harter Pixel (Druck = Größe)",
    labelIt: "Pixel duro (pressione = dimensione)",
    labelUk: "Твердий піксель (натиск = розмір)",
    labelRu: "Твёрдый пиксель (нажатие = размер)",
    labelZhHans: "硬像素（压力 = 大小）",
    labelJa: "ハードピクセル（筆圧 = サイズ）",
    labelKo: "하드 픽셀(필압 = 크기)",
    labelAr: "بكسل صلب (الضغط = الحجم)",
    labelHi: "हार्ड पिक्सेल (दबाव = आकार)",
    brushSize: 8,
    brushSizeMin: 1,
    brushShape: "circle",
    brushTipKind: "pixel",
    brushHardness: 0.5,
    brushSpacing: 0.15,
    brushFlow: 1,
    pressureResponse: "size",
    pressureSizeCurve: "linear",
    pressureAlphaCurve: "linear",
    paintFuzzy: 0,
    paintGrainStrength: 0,
    paintGrainScale: 8,
    tiltSizeAmount: 0,
    speedFadeAmount: 0,
    tipAngleMode: "none",
    paintScatter: 0,
    paintScatterBothAxes: false,
    paintCount: 1,
    paintCountJitter: 0,
    tipFixedAngle: 0,
    paintAngleJitter: 0,
    paintRoundness: 1,
    paintRoundnessJitter: 0,
    paintRoundnessMin: 1,
    paintSizeJitter: 0,
    paintSizeMin: 1,
    paintHueJitter: 0,
    paintSatJitter: 0,
    paintBrightJitter: 0,
    airbrushRate: 0,
    smudgeRate: 0,
    smudgeWet: 0,
    paintDualScale: 1,
    paintDualStrength: 1,
    pixelSprayDensity: 1,
    brushDither: false,
    brushColorMode: "solid",
    shadeDirection: "forward",
    blendMode: "normal",
    accumulate: true,
    symmetryMode: "off",
    wrapMode: "off",
  },
  {
    version: 1,
    name: "Pixel Spray",
    labelPt: "Spray de pixels",
    labelEs: "Rociado de píxeles",
    labelFr: "Vaporisation de pixels",
    labelDe: "Pixel-Spray",
    labelIt: "Spruzzo di pixel",
    labelUk: "Розпилення пікселів",
    labelRu: "Распыление пикселей",
    labelZhHans: "像素喷雾",
    labelJa: "ピクセルスプレー",
    labelKo: "픽셀 스프레이",
    labelAr: "رش البكسل",
    labelHi: "पिक्सेल स्प्रे",
    brushSize: 8,
    brushSizeMin: 8,
    brushShape: "circle",
    brushTipKind: "pixel",
    brushHardness: 0.5,
    brushSpacing: 0.15,
    brushFlow: 1,
    pressureResponse: "none",
    pressureSizeCurve: "linear",
    pressureAlphaCurve: "linear",
    paintFuzzy: 0,
    paintGrainStrength: 0,
    paintGrainScale: 8,
    tiltSizeAmount: 0,
    speedFadeAmount: 0,
    tipAngleMode: "none",
    paintScatter: 0,
    paintScatterBothAxes: false,
    paintCount: 1,
    paintCountJitter: 0,
    tipFixedAngle: 0,
    paintAngleJitter: 0,
    paintRoundness: 1,
    paintRoundnessJitter: 0,
    paintRoundnessMin: 1,
    paintSizeJitter: 0,
    paintSizeMin: 1,
    paintHueJitter: 0,
    paintSatJitter: 0,
    paintBrightJitter: 0,
    airbrushRate: 0,
    smudgeRate: 0,
    smudgeWet: 0,
    paintDualScale: 1,
    paintDualStrength: 1,
    pixelSprayDensity: 0.35,
    brushDither: false,
    brushColorMode: "solid",
    shadeDirection: "forward",
    blendMode: "normal",
    accumulate: true,
    symmetryMode: "off",
    wrapMode: "off",
  },
  {
    version: 1,
    name: "Pixel Spray (Pressure = Size)",
    labelPt: "Spray de pixels (pressão = tamanho)",
    labelEs: "Rociado de píxeles (presión = tamaño)",
    labelFr: "Vaporisation de pixels (pression = taille)",
    labelDe: "Pixel-Spray (Druck = Größe)",
    labelIt: "Spruzzo di pixel (pressione = dimensione)",
    labelUk: "Розпилення пікселів (натиск = розмір)",
    labelRu: "Распыление пикселей (нажатие = размер)",
    labelZhHans: "像素喷雾（压力 = 大小）",
    labelJa: "ピクセルスプレー（筆圧 = サイズ）",
    labelKo: "픽셀 스프레이(필압 = 크기)",
    labelAr: "رش البكسل (الضغط = الحجم)",
    labelHi: "पिक्सेल स्प्रे (दबाव = आकार)",
    brushSize: 8,
    brushSizeMin: 1,
    brushShape: "circle",
    brushTipKind: "pixel",
    brushHardness: 0.5,
    brushSpacing: 0.15,
    brushFlow: 1,
    pressureResponse: "size",
    pressureSizeCurve: "linear",
    pressureAlphaCurve: "linear",
    paintFuzzy: 0,
    paintGrainStrength: 0,
    paintGrainScale: 8,
    tiltSizeAmount: 0,
    speedFadeAmount: 0,
    tipAngleMode: "none",
    paintScatter: 0,
    paintScatterBothAxes: false,
    paintCount: 1,
    paintCountJitter: 0,
    tipFixedAngle: 0,
    paintAngleJitter: 0,
    paintRoundness: 1,
    paintRoundnessJitter: 0,
    paintRoundnessMin: 1,
    paintSizeJitter: 0,
    paintSizeMin: 1,
    paintHueJitter: 0,
    paintSatJitter: 0,
    paintBrightJitter: 0,
    airbrushRate: 0,
    smudgeRate: 0,
    smudgeWet: 0,
    paintDualScale: 1,
    paintDualStrength: 1,
    pixelSprayDensity: 0.35,
    brushDither: false,
    brushColorMode: "solid",
    shadeDirection: "forward",
    blendMode: "normal",
    accumulate: true,
    symmetryMode: "off",
    wrapMode: "off",
  },
  {
    version: 1,
    name: "Pixel Dither",
    labelPt: "Dithering de pixels",
    labelEs: "Tramado de píxeles",
    labelFr: "Tramage de pixels",
    labelDe: "Pixel-Dithering",
    labelIt: "Tramatura di pixel",
    labelUk: "Піксельний дизеринг",
    labelRu: "Пиксельный дизеринг",
    labelZhHans: "像素抖动",
    labelJa: "ピクセルディザ",
    labelKo: "픽셀 디더링",
    labelAr: "تنقيط البكسل",
    labelHi: "पिक्सेल डिदरिंग",
    brushSize: 8,
    brushSizeMin: 8,
    brushShape: "circle",
    brushTipKind: "pixel",
    brushHardness: 0.5,
    brushSpacing: 0.15,
    brushFlow: 1,
    pressureResponse: "opacity",
    pressureSizeCurve: "linear",
    pressureAlphaCurve: "linear",
    paintFuzzy: 0,
    paintGrainStrength: 0,
    paintGrainScale: 8,
    tiltSizeAmount: 0,
    speedFadeAmount: 0,
    tipAngleMode: "none",
    paintScatter: 0,
    paintScatterBothAxes: false,
    paintCount: 1,
    paintCountJitter: 0,
    tipFixedAngle: 0,
    paintAngleJitter: 0,
    paintRoundness: 1,
    paintRoundnessJitter: 0,
    paintRoundnessMin: 1,
    paintSizeJitter: 0,
    paintSizeMin: 1,
    paintHueJitter: 0,
    paintSatJitter: 0,
    paintBrightJitter: 0,
    airbrushRate: 0,
    smudgeRate: 0,
    smudgeWet: 0,
    paintDualScale: 1,
    paintDualStrength: 1,
    pixelSprayDensity: 1,
    brushDither: true,
    brushColorMode: "solid",
    shadeDirection: "forward",
    blendMode: "normal",
    accumulate: true,
    symmetryMode: "off",
    wrapMode: "off",
  },
  {
    version: 1,
    name: "Palette Shade",
    labelPt: "Sombreamento de paleta",
    labelEs: "Sombreado de paleta",
    labelFr: "Ombrage de palette",
    labelDe: "Paletten-Schattierung",
    labelIt: "Ombreggiatura della tavolozza",
    labelUk: "Затінення палітрою",
    labelRu: "Затенение палитрой",
    labelZhHans: "调色板明暗",
    labelJa: "パレットシェード",
    labelKo: "팔레트 셰이드",
    labelAr: "تظليل لوحة الألوان",
    labelHi: "पैलेट शेड",
    brushSize: 4,
    brushSizeMin: 4,
    brushShape: "circle",
    brushTipKind: "pixel",
    brushHardness: 0.5,
    brushSpacing: 0.15,
    brushFlow: 1,
    pressureResponse: "none",
    pressureSizeCurve: "linear",
    pressureAlphaCurve: "linear",
    paintFuzzy: 0,
    paintGrainStrength: 0,
    paintGrainScale: 8,
    tiltSizeAmount: 0,
    speedFadeAmount: 0,
    tipAngleMode: "none",
    paintScatter: 0,
    paintScatterBothAxes: false,
    paintCount: 1,
    paintCountJitter: 0,
    tipFixedAngle: 0,
    paintAngleJitter: 0,
    paintRoundness: 1,
    paintRoundnessJitter: 0,
    paintRoundnessMin: 1,
    paintSizeJitter: 0,
    paintSizeMin: 1,
    paintHueJitter: 0,
    paintSatJitter: 0,
    paintBrightJitter: 0,
    airbrushRate: 0,
    smudgeRate: 0,
    smudgeWet: 0,
    paintDualScale: 1,
    paintDualStrength: 1,
    pixelSprayDensity: 1,
    brushDither: false,
    brushColorMode: "palette",
    shadeDirection: "forward",
    blendMode: "normal",
    accumulate: true,
    symmetryMode: "off",
    wrapMode: "off",
  },
  {
    version: 1,
    name: "Soft Round",
    labelPt: "Redonda suave",
    labelEs: "Redondo suave",
    labelFr: "Rond doux",
    labelDe: "Weicher Rundpinsel",
    labelIt: "Tondo morbido",
    labelUk: "М'який круглий",
    labelRu: "Мягкая круглая",
    labelZhHans: "柔边圆头",
    labelJa: "ソフト円形",
    labelKo: "소프트 원형",
    labelAr: "دائري ناعم",
    labelHi: "सॉफ़्ट गोल",
    brushSize: 16,
    brushSizeMin: 4,
    brushShape: "circle",
    brushTipKind: "soft",
    brushHardness: 0.5,
    brushSpacing: 0.1,
    brushFlow: 1,
    pressureResponse: "opacity",
    pressureSizeCurve: "linear",
    pressureAlphaCurve: "linear",
    paintFuzzy: 0,
    paintGrainStrength: 0,
    paintGrainScale: 8,
    tiltSizeAmount: 0,
    speedFadeAmount: 0,
    tipAngleMode: "none",
    paintScatter: 0,
    paintScatterBothAxes: false,
    paintCount: 1,
    paintCountJitter: 0,
    tipFixedAngle: 0,
    paintAngleJitter: 0,
    paintRoundness: 1,
    paintRoundnessJitter: 0,
    paintRoundnessMin: 1,
    paintSizeJitter: 0,
    paintSizeMin: 1,
    paintHueJitter: 0,
    paintSatJitter: 0,
    paintBrightJitter: 0,
    airbrushRate: 0,
    smudgeRate: 0,
    smudgeWet: 0,
    paintDualScale: 1,
    paintDualStrength: 1,
    pixelSprayDensity: 1,
    brushDither: false,
    brushColorMode: "solid",
    shadeDirection: "forward",
    blendMode: "normal",
    accumulate: false,
    symmetryMode: "off",
    wrapMode: "off",
  },
  {
    version: 1,
    name: "Chalk",
    labelPt: "Giz",
    labelEs: "Tiza",
    labelFr: "Craie",
    labelDe: "Kreide",
    labelIt: "Gesso",
    labelUk: "Крейда",
    labelRu: "Мел",
    labelZhHans: "粉笔",
    labelJa: "チョーク",
    labelKo: "분필",
    labelAr: "طباشير",
    labelHi: "चॉक",
    brushSize: 20,
    brushSizeMin: 6,
    brushShape: "circle",
    brushTipKind: "soft",
    brushHardness: 0.7,
    brushSpacing: 0.25,
    brushFlow: 0.9,
    pressureResponse: "size+opacity",
    pressureSizeCurve: "soft",
    pressureAlphaCurve: "linear",
    paintFuzzy: 0.4,
    paintGrainStrength: 0.6,
    paintGrainScale: 4,
    tiltSizeAmount: 0.5,
    speedFadeAmount: 0,
    tipAngleMode: "none",
    paintScatter: 0,
    paintScatterBothAxes: false,
    paintCount: 1,
    paintCountJitter: 0,
    tipFixedAngle: 0,
    paintAngleJitter: 0,
    paintRoundness: 1,
    paintRoundnessJitter: 0,
    paintRoundnessMin: 1,
    paintSizeJitter: 0,
    paintSizeMin: 1,
    paintHueJitter: 0,
    paintSatJitter: 0,
    paintBrightJitter: 0,
    airbrushRate: 0,
    smudgeRate: 0,
    smudgeWet: 0,
    paintDualScale: 1,
    paintDualStrength: 1,
    pixelSprayDensity: 1,
    brushDither: false,
    brushColorMode: "solid",
    shadeDirection: "forward",
    blendMode: "normal",
    accumulate: true,
    symmetryMode: "off",
    wrapMode: "off",
  },
  {
    version: 1,
    name: "Ink",
    labelPt: "Nanquim",
    labelEs: "Tinta",
    labelFr: "Encre",
    labelDe: "Tinte",
    labelIt: "Inchiostro",
    labelUk: "Туш",
    labelRu: "Тушь",
    labelZhHans: "墨水",
    labelJa: "インク",
    labelKo: "잉크",
    labelAr: "حبر",
    labelHi: "स्याही",
    brushSize: 8,
    brushSizeMin: 2,
    brushShape: "circle",
    brushTipKind: "soft",
    brushHardness: 0.8,
    brushSpacing: 0.08,
    brushFlow: 0.9,
    pressureResponse: "size",
    pressureSizeCurve: "firm",
    pressureAlphaCurve: "linear",
    paintFuzzy: 0,
    paintGrainStrength: 0,
    paintGrainScale: 8,
    tiltSizeAmount: 0,
    speedFadeAmount: 0,
    tipAngleMode: "none",
    paintScatter: 0,
    paintScatterBothAxes: false,
    paintCount: 1,
    paintCountJitter: 0,
    tipFixedAngle: 0,
    paintAngleJitter: 0,
    paintRoundness: 1,
    paintRoundnessJitter: 0,
    paintRoundnessMin: 1,
    paintSizeJitter: 0,
    paintSizeMin: 1,
    paintHueJitter: 0,
    paintSatJitter: 0,
    paintBrightJitter: 0,
    airbrushRate: 0,
    smudgeRate: 0,
    smudgeWet: 0,
    paintDualScale: 1,
    paintDualStrength: 1,
    pixelSprayDensity: 1,
    brushDither: false,
    brushColorMode: "solid",
    shadeDirection: "forward",
    blendMode: "normal",
    accumulate: true,
    symmetryMode: "off",
    wrapMode: "off",
  },
  {
    version: 1,
    name: "Airbrush",
    labelPt: "Aerógrafo",
    labelEs: "Aerógrafo",
    labelFr: "Aérographe",
    labelDe: "Spritzpistole",
    labelIt: "Aerografo",
    labelUk: "Аерограф",
    labelRu: "Аэрограф",
    labelZhHans: "喷枪",
    labelJa: "エアブラシ",
    labelKo: "에어브러시",
    labelAr: "بخاخ هوائي",
    labelHi: "एयरब्रश",
    brushSize: 32,
    brushSizeMin: 8,
    brushShape: "circle",
    brushTipKind: "soft",
    brushHardness: 0,
    brushSpacing: 0.1,
    brushFlow: 0.25,
    pressureResponse: "opacity",
    pressureSizeCurve: "linear",
    pressureAlphaCurve: "linear",
    paintFuzzy: 0,
    paintGrainStrength: 0,
    paintGrainScale: 8,
    tiltSizeAmount: 0,
    speedFadeAmount: 0,
    tipAngleMode: "none",
    paintScatter: 0,
    paintScatterBothAxes: false,
    paintCount: 1,
    paintCountJitter: 0,
    tipFixedAngle: 0,
    paintAngleJitter: 0,
    paintRoundness: 1,
    paintRoundnessJitter: 0,
    paintRoundnessMin: 1,
    paintSizeJitter: 0,
    paintSizeMin: 1,
    paintHueJitter: 0,
    paintSatJitter: 0,
    paintBrightJitter: 0,
    airbrushRate: 120,
    smudgeRate: 0,
    smudgeWet: 0,
    paintDualScale: 1,
    paintDualStrength: 1,
    pixelSprayDensity: 1,
    brushDither: false,
    brushColorMode: "solid",
    shadeDirection: "forward",
    blendMode: "normal",
    accumulate: false,
    symmetryMode: "off",
    wrapMode: "off",
  },
  {
    version: 1,
    name: "Smudge",
    labelPt: "Esfuminho",
    labelEs: "Difumino",
    labelFr: "Estompe",
    labelDe: "Wischfinger",
    labelIt: "Sfumino",
    labelUk: "Розтушовка",
    labelRu: "Растушёвка",
    labelZhHans: "涂抹",
    labelJa: "スミッジ",
    labelKo: "스머지",
    labelAr: "إصبع",
    labelHi: "स्मज",
    brushSize: 24,
    brushSizeMin: 8,
    brushShape: "circle",
    brushTipKind: "soft",
    brushHardness: 0.3,
    brushSpacing: 0.15,
    brushFlow: 0.6,
    pressureResponse: "size",
    pressureSizeCurve: "linear",
    pressureAlphaCurve: "linear",
    paintFuzzy: 0,
    paintGrainStrength: 0,
    paintGrainScale: 8,
    tiltSizeAmount: 0,
    speedFadeAmount: 0,
    tipAngleMode: "none",
    paintScatter: 0,
    paintScatterBothAxes: false,
    paintCount: 1,
    paintCountJitter: 0,
    tipFixedAngle: 0,
    paintAngleJitter: 0,
    paintRoundness: 1,
    paintRoundnessJitter: 0,
    paintRoundnessMin: 1,
    paintSizeJitter: 0,
    paintSizeMin: 1,
    paintHueJitter: 0,
    paintSatJitter: 0,
    paintBrightJitter: 0,
    airbrushRate: 0,
    smudgeRate: 0.8,
    smudgeWet: 0,
    paintDualScale: 1,
    paintDualStrength: 1,
    pixelSprayDensity: 1,
    brushDither: false,
    brushColorMode: "solid",
    shadeDirection: "forward",
    blendMode: "normal",
    accumulate: true,
    symmetryMode: "off",
    wrapMode: "off",
  },
  {
    version: 1,
    name: "Eraser Hard",
    labelPt: "Borracha dura",
    labelEs: "Borrador duro",
    labelFr: "Gomme dure",
    labelDe: "Harter Radierer",
    labelIt: "Gomma dura",
    labelUk: "Тверда гумка",
    labelRu: "Жёсткий ластик",
    labelZhHans: "硬橡皮擦",
    labelJa: "ハード消しゴム",
    labelKo: "하드 지우개",
    labelAr: "ممحاة صلبة",
    labelHi: "हार्ड इरेज़र",
    brushSize: 32,
    brushSizeMin: 8,
    brushShape: "circle",
    brushTipKind: "pixel",
    brushHardness: 0.5,
    brushSpacing: 0.05,
    brushFlow: 1,
    pressureResponse: "size",
    pressureSizeCurve: "linear",
    pressureAlphaCurve: "linear",
    paintFuzzy: 0,
    paintGrainStrength: 0,
    paintGrainScale: 8,
    tiltSizeAmount: 0,
    speedFadeAmount: 0,
    tipAngleMode: "none",
    paintScatter: 0,
    paintScatterBothAxes: false,
    paintCount: 1,
    paintCountJitter: 0,
    tipFixedAngle: 0,
    paintAngleJitter: 0,
    paintRoundness: 1,
    paintRoundnessJitter: 0,
    paintRoundnessMin: 1,
    paintSizeJitter: 0,
    paintSizeMin: 1,
    paintHueJitter: 0,
    paintSatJitter: 0,
    paintBrightJitter: 0,
    airbrushRate: 0,
    smudgeRate: 0,
    smudgeWet: 0,
    paintDualScale: 1,
    paintDualStrength: 1,
    pixelSprayDensity: 1,
    brushDither: false,
    brushColorMode: "solid",
    shadeDirection: "forward",
    blendMode: "eraser",
    accumulate: true,
    symmetryMode: "off",
    wrapMode: "off",
  },
  {
    version: 1,
    name: "Eraser Soft",
    labelPt: "Borracha suave",
    labelEs: "Borrador suave",
    labelFr: "Gomme douce",
    labelDe: "Weicher Radierer",
    labelIt: "Gomma morbida",
    labelUk: "М'яка гумка",
    labelRu: "Мягкий ластик",
    labelZhHans: "软橡皮擦",
    labelJa: "ソフト消しゴム",
    labelKo: "소프트 지우개",
    labelAr: "ممحاة ناعمة",
    labelHi: "सॉफ़्ट इरेज़र",
    brushSize: 48,
    brushSizeMin: 12,
    brushShape: "circle",
    brushTipKind: "soft",
    brushHardness: 0,
    brushSpacing: 0.1,
    brushFlow: 1,
    pressureResponse: "size+opacity",
    pressureSizeCurve: "soft",
    pressureAlphaCurve: "linear",
    paintFuzzy: 0,
    paintGrainStrength: 0,
    paintGrainScale: 8,
    tiltSizeAmount: 0,
    speedFadeAmount: 0,
    tipAngleMode: "none",
    paintScatter: 0,
    paintScatterBothAxes: false,
    paintCount: 1,
    paintCountJitter: 0,
    tipFixedAngle: 0,
    paintAngleJitter: 0,
    paintRoundness: 1,
    paintRoundnessJitter: 0,
    paintRoundnessMin: 1,
    paintSizeJitter: 0,
    paintSizeMin: 1,
    paintHueJitter: 0,
    paintSatJitter: 0,
    paintBrightJitter: 0,
    airbrushRate: 0,
    smudgeRate: 0,
    smudgeWet: 0,
    paintDualScale: 1,
    paintDualStrength: 1,
    pixelSprayDensity: 1,
    brushDither: false,
    brushColorMode: "solid",
    shadeDirection: "forward",
    blendMode: "eraser",
    accumulate: false,
    symmetryMode: "off",
    wrapMode: "off",
  },
  {
    version: 1,
    name: "Glaze",
    labelPt: "Veladura",
    labelEs: "Veladura",
    labelFr: "Glacis",
    labelDe: "Lasur",
    labelIt: "Velatura",
    labelUk: "Лісирування",
    labelRu: "Лессировка",
    labelZhHans: "罩染",
    labelJa: "グレーズ",
    labelKo: "글레이즈",
    labelAr: "تزجيج",
    labelHi: "ग्लेज़",
    brushSize: 64,
    brushSizeMin: 16,
    brushShape: "circle",
    brushTipKind: "soft",
    brushHardness: 0.1,
    brushSpacing: 0.05,
    brushFlow: 0.25,
    pressureResponse: "opacity",
    pressureSizeCurve: "linear",
    pressureAlphaCurve: "soft",
    paintFuzzy: 0,
    paintGrainStrength: 0,
    paintGrainScale: 8,
    tiltSizeAmount: 0,
    speedFadeAmount: 0,
    tipAngleMode: "none",
    paintScatter: 0,
    paintScatterBothAxes: false,
    paintCount: 1,
    paintCountJitter: 0,
    tipFixedAngle: 0,
    paintAngleJitter: 0,
    paintRoundness: 1,
    paintRoundnessJitter: 0,
    paintRoundnessMin: 1,
    paintSizeJitter: 0,
    paintSizeMin: 1,
    paintHueJitter: 0,
    paintSatJitter: 0,
    paintBrightJitter: 0,
    airbrushRate: 0,
    smudgeRate: 0,
    smudgeWet: 0,
    paintDualScale: 1,
    paintDualStrength: 1,
    pixelSprayDensity: 1,
    brushDither: false,
    brushColorMode: "solid",
    shadeDirection: "forward",
    blendMode: "normal",
    accumulate: false,
    symmetryMode: "off",
    wrapMode: "off",
  },
  {
    version: 1,
    name: "Dry Brush",
    labelPt: "Pincel seco",
    labelEs: "Pincel seco",
    labelFr: "Pinceau sec",
    labelDe: "Trockenpinsel",
    labelIt: "Pennello asciutto",
    labelUk: "Сухий пензель",
    labelRu: "Сухая кисть",
    labelZhHans: "干画笔",
    labelJa: "ドライブラシ",
    labelKo: "드라이 브러시",
    labelAr: "فرشاة جافة",
    labelHi: "ड्राई ब्रश",
    brushSize: 32,
    brushSizeMin: 8,
    brushShape: "circle",
    brushTipKind: "soft",
    brushHardness: 0.8,
    brushSpacing: 0.3,
    brushFlow: 0.7,
    pressureResponse: "size",
    pressureSizeCurve: "firm",
    pressureAlphaCurve: "linear",
    paintFuzzy: 0,
    paintGrainStrength: 0.6,
    paintGrainScale: 24,
    tiltSizeAmount: 0,
    speedFadeAmount: 0,
    tipAngleMode: "none",
    paintScatter: 0,
    paintScatterBothAxes: false,
    paintCount: 1,
    paintCountJitter: 0,
    tipFixedAngle: 0,
    paintAngleJitter: 0,
    paintRoundness: 1,
    paintRoundnessJitter: 0,
    paintRoundnessMin: 1,
    paintSizeJitter: 0,
    paintSizeMin: 1,
    paintHueJitter: 0,
    paintSatJitter: 0,
    paintBrightJitter: 0,
    airbrushRate: 0,
    smudgeRate: 0,
    smudgeWet: 0,
    paintDualScale: 1,
    paintDualStrength: 1,
    pixelSprayDensity: 1,
    brushDither: false,
    brushColorMode: "solid",
    shadeDirection: "forward",
    blendMode: "normal",
    accumulate: true,
    symmetryMode: "off",
    wrapMode: "off",
  },
  {
    version: 1,
    name: "Charcoal",
    labelPt: "Carvão",
    labelEs: "Carbón",
    labelFr: "Fusain",
    labelDe: "Kohlestift",
    labelIt: "Carboncino",
    labelUk: "Вугілля",
    labelRu: "Уголь",
    labelZhHans: "炭笔",
    labelJa: "木炭",
    labelKo: "목탄",
    labelAr: "فحم",
    labelHi: "चारकोल",
    brushSize: 24,
    brushSizeMin: 6,
    brushShape: "circle",
    brushTipKind: "soft",
    brushHardness: 0.4,
    brushSpacing: 0.1,
    brushFlow: 0.6,
    pressureResponse: "opacity",
    pressureSizeCurve: "linear",
    pressureAlphaCurve: "soft",
    paintFuzzy: 0.2,
    paintGrainStrength: 0.5,
    paintGrainScale: 16,
    tiltSizeAmount: 0,
    speedFadeAmount: 0,
    tipAngleMode: "none",
    paintScatter: 0,
    paintScatterBothAxes: false,
    paintCount: 1,
    paintCountJitter: 0,
    tipFixedAngle: 0,
    paintAngleJitter: 0,
    paintRoundness: 1,
    paintRoundnessJitter: 0,
    paintRoundnessMin: 1,
    paintSizeJitter: 0,
    paintSizeMin: 1,
    paintHueJitter: 0,
    paintSatJitter: 0,
    paintBrightJitter: 0,
    airbrushRate: 0,
    smudgeRate: 0,
    smudgeWet: 0,
    paintDualScale: 1,
    paintDualStrength: 1,
    pixelSprayDensity: 1,
    brushDither: false,
    brushColorMode: "solid",
    shadeDirection: "forward",
    blendMode: "normal",
    accumulate: true,
    symmetryMode: "off",
    wrapMode: "off",
  },
  {
    version: 1,
    name: "Blender",
    labelPt: "Misturador",
    labelEs: "Mezclador",
    labelFr: "Mélangeur",
    labelDe: "Mischpinsel",
    labelIt: "Miscelatore",
    labelUk: "Змішувач",
    labelRu: "Смеситель",
    labelZhHans: "混合器",
    labelJa: "ブレンダー",
    labelKo: "블렌더",
    labelAr: "مازج",
    labelHi: "ब्लेंडर",
    brushSize: 24,
    brushSizeMin: 8,
    brushShape: "circle",
    brushTipKind: "soft",
    brushHardness: 0.3,
    brushSpacing: 0.15,
    brushFlow: 0.15,
    pressureResponse: "none",
    pressureSizeCurve: "linear",
    pressureAlphaCurve: "linear",
    paintFuzzy: 0,
    paintGrainStrength: 0,
    paintGrainScale: 8,
    tiltSizeAmount: 0,
    speedFadeAmount: 0,
    tipAngleMode: "none",
    paintScatter: 0,
    paintScatterBothAxes: false,
    paintCount: 1,
    paintCountJitter: 0,
    tipFixedAngle: 0,
    paintAngleJitter: 0,
    paintRoundness: 1,
    paintRoundnessJitter: 0,
    paintRoundnessMin: 1,
    paintSizeJitter: 0,
    paintSizeMin: 1,
    paintHueJitter: 0,
    paintSatJitter: 0,
    paintBrightJitter: 0,
    airbrushRate: 0,
    smudgeRate: 0.8,
    smudgeWet: 1,
    paintDualScale: 1,
    paintDualStrength: 1,
    pixelSprayDensity: 1,
    brushDither: false,
    brushColorMode: "solid",
    shadeDirection: "forward",
    blendMode: "normal",
    accumulate: true,
    symmetryMode: "off",
    wrapMode: "off",
  },
  {
    version: 1,
    name: "Spray",
    labelPt: "Spray",
    labelEs: "Pulverizador",
    labelFr: "Vaporisateur",
    labelDe: "Sprühpinsel",
    labelIt: "Spruzzatore",
    labelUk: "Розпилювач",
    labelRu: "Распылитель",
    labelZhHans: "喷雾",
    labelJa: "スプレー",
    labelKo: "스프레이",
    labelAr: "بخاخ",
    labelHi: "स्प्रे",
    brushSize: 16,
    brushSizeMin: 16,
    brushShape: "circle",
    brushTipKind: "soft",
    brushHardness: 0.3,
    brushSpacing: 0.4,
    brushFlow: 0.4,
    pressureResponse: "none",
    pressureSizeCurve: "linear",
    pressureAlphaCurve: "linear",
    paintFuzzy: 0.5,
    paintGrainStrength: 0,
    paintGrainScale: 8,
    tiltSizeAmount: 0,
    speedFadeAmount: 0,
    tipAngleMode: "none",
    paintScatter: 0,
    paintScatterBothAxes: false,
    paintCount: 1,
    paintCountJitter: 0,
    tipFixedAngle: 0,
    paintAngleJitter: 0,
    paintRoundness: 1,
    paintRoundnessJitter: 0,
    paintRoundnessMin: 1,
    paintSizeJitter: 0,
    paintSizeMin: 1,
    paintHueJitter: 0,
    paintSatJitter: 0,
    paintBrightJitter: 0,
    airbrushRate: 8,
    smudgeRate: 0,
    smudgeWet: 0,
    paintDualScale: 1,
    paintDualStrength: 1,
    pixelSprayDensity: 1,
    brushDither: false,
    brushColorMode: "solid",
    shadeDirection: "forward",
    blendMode: "normal",
    accumulate: true,
    symmetryMode: "off",
    wrapMode: "off",
  },
  {
    version: 1,
    name: "Chisel Marker",
    labelPt: "Marcador chanfrado",
    labelEs: "Marcador biselado",
    labelFr: "Marqueur biseauté",
    labelDe: "Schrägmarker",
    labelIt: "Pennarello a scalpello",
    labelUk: "Скошений маркер",
    labelRu: "Скошенный маркер",
    labelZhHans: "斜头马克笔",
    labelJa: "斜角マーカー",
    labelKo: "비스듬한 마커",
    labelAr: "ماركر مشطوف",
    labelHi: "बेवल मार्कर",
    brushSize: 16,
    brushSizeMin: 4,
    brushShape: "square",
    brushTipKind: "pixel",
    brushHardness: 0.5,
    brushSpacing: 0.05,
    brushFlow: 1,
    pressureResponse: "size",
    pressureSizeCurve: "soft",
    pressureAlphaCurve: "linear",
    paintFuzzy: 0,
    paintGrainStrength: 0,
    paintGrainScale: 8,
    tiltSizeAmount: 0,
    speedFadeAmount: 0,
    tipAngleMode: "direction",
    paintScatter: 0,
    paintScatterBothAxes: false,
    paintCount: 1,
    paintCountJitter: 0,
    tipFixedAngle: 0,
    paintAngleJitter: 0,
    paintRoundness: 1,
    paintRoundnessJitter: 0,
    paintRoundnessMin: 1,
    paintSizeJitter: 0,
    paintSizeMin: 1,
    paintHueJitter: 0,
    paintSatJitter: 0,
    paintBrightJitter: 0,
    airbrushRate: 0,
    smudgeRate: 0,
    smudgeWet: 0,
    paintDualScale: 1,
    paintDualStrength: 1,
    pixelSprayDensity: 1,
    brushDither: false,
    brushColorMode: "solid",
    shadeDirection: "forward",
    blendMode: "normal",
    accumulate: true,
    symmetryMode: "off",
    wrapMode: "off",
  },
  {
    version: 1,
    name: "Velocity Ink",
    labelPt: "Nanquim por velocidade",
    labelEs: "Tinta por velocidad",
    labelFr: "Encre par vélocité",
    labelDe: "Geschwindigkeits-Tinte",
    labelIt: "Inchiostro per velocità",
    labelUk: "Туш за швидкістю",
    labelRu: "Тушь по скорости",
    labelZhHans: "速度墨水",
    labelJa: "速度インク",
    labelKo: "속도 잉크",
    labelAr: "حبر حسب السرعة",
    labelHi: "गति स्याही",
    brushSize: 12,
    brushSizeMin: 2,
    brushShape: "circle",
    brushTipKind: "pixel",
    brushHardness: 0.5,
    brushSpacing: 0.05,
    brushFlow: 1,
    pressureResponse: "size",
    pressureSizeCurve: "firm",
    pressureAlphaCurve: "linear",
    paintFuzzy: 0,
    paintGrainStrength: 0,
    paintGrainScale: 8,
    tiltSizeAmount: 0,
    speedFadeAmount: 0.7,
    tipAngleMode: "none",
    paintScatter: 0,
    paintScatterBothAxes: false,
    paintCount: 1,
    paintCountJitter: 0,
    tipFixedAngle: 0,
    paintAngleJitter: 0,
    paintRoundness: 1,
    paintRoundnessJitter: 0,
    paintRoundnessMin: 1,
    paintSizeJitter: 0,
    paintSizeMin: 1,
    paintHueJitter: 0,
    paintSatJitter: 0,
    paintBrightJitter: 0,
    airbrushRate: 0,
    smudgeRate: 0,
    smudgeWet: 0,
    paintDualScale: 1,
    paintDualStrength: 1,
    pixelSprayDensity: 1,
    brushDither: false,
    brushColorMode: "solid",
    shadeDirection: "forward",
    blendMode: "normal",
    accumulate: true,
    symmetryMode: "off",
    wrapMode: "off",
  },
  {
    version: 1,
    name: "Tilt Brush",
    labelPt: "Pincel de inclinação",
    labelEs: "Pincel de inclinación",
    labelFr: "Pinceau à inclinaison",
    labelDe: "Neigungspinsel",
    labelIt: "Pennello a inclinazione",
    labelUk: "Пензель із нахилом",
    labelRu: "Кисть с наклоном",
    labelZhHans: "倾斜画笔",
    labelJa: "チルトブラシ",
    labelKo: "기울기 브러시",
    labelAr: "فرشاة الإمالة",
    labelHi: "टिल्ट ब्रश",
    brushSize: 16,
    brushSizeMin: 4,
    brushShape: "circle",
    brushTipKind: "soft",
    brushHardness: 0.5,
    brushSpacing: 0.1,
    brushFlow: 0.5,
    pressureResponse: "opacity",
    pressureSizeCurve: "linear",
    pressureAlphaCurve: "soft",
    paintFuzzy: 0,
    paintGrainStrength: 0.2,
    paintGrainScale: 8,
    tiltSizeAmount: 0.7,
    speedFadeAmount: 0,
    tipAngleMode: "none",
    paintScatter: 0,
    paintScatterBothAxes: false,
    paintCount: 1,
    paintCountJitter: 0,
    tipFixedAngle: 0,
    paintAngleJitter: 0,
    paintRoundness: 1,
    paintRoundnessJitter: 0,
    paintRoundnessMin: 1,
    paintSizeJitter: 0,
    paintSizeMin: 1,
    paintHueJitter: 0,
    paintSatJitter: 0,
    paintBrightJitter: 0,
    airbrushRate: 0,
    smudgeRate: 0,
    smudgeWet: 0,
    paintDualScale: 1,
    paintDualStrength: 1,
    pixelSprayDensity: 1,
    brushDither: false,
    brushColorMode: "solid",
    shadeDirection: "forward",
    blendMode: "normal",
    accumulate: true,
    symmetryMode: "off",
    wrapMode: "off",
  },
  {
    version: 1,
    name: "Pencil",
    labelPt: "Lápis",
    labelEs: "Lápiz",
    labelFr: "Crayon",
    labelDe: "Bleistift",
    labelIt: "Matita",
    labelUk: "Олівець",
    labelRu: "Карандаш",
    labelZhHans: "铅笔",
    labelJa: "鉛筆",
    labelKo: "연필",
    labelAr: "قلم رصاص",
    labelHi: "पेंसिल",
    brushSize: 4,
    brushSizeMin: 4,
    brushShape: "circle",
    brushTipKind: "image",
    brushTipTexture: "pencil-texture",
    dualTipTexture: "circle-mask",
    brushHardness: 0.5,
    brushSpacing: 0.2,
    brushFlow: 0.4,
    pressureResponse: "opacity",
    pressureSizeCurve: "linear",
    pressureAlphaCurve: "soft",
    paintFuzzy: 0,
    paintGrainStrength: 0,
    paintGrainScale: 8,
    tiltSizeAmount: 0,
    speedFadeAmount: 0,
    tipAngleMode: "direction",
    paintScatter: 0.09,
    paintScatterBothAxes: true,
    paintCount: 1,
    paintCountJitter: 0,
    tipFixedAngle: 0,
    paintAngleJitter: 0,
    paintRoundness: 1,
    paintRoundnessJitter: 0,
    paintRoundnessMin: 1,
    paintSizeJitter: 0,
    paintSizeMin: 1,
    paintHueJitter: 0,
    paintSatJitter: 0,
    paintBrightJitter: 0,
    airbrushRate: 0,
    smudgeRate: 0,
    smudgeWet: 0,
    paintDualScale: 1,
    paintDualStrength: 1,
    pixelSprayDensity: 1,
    brushDither: false,
    brushColorMode: "solid",
    shadeDirection: "forward",
    blendMode: "normal",
    accumulate: true,
    symmetryMode: "off",
    wrapMode: "off",
  },
];

/** Default brush preset for fresh sessions (fresh projects start here too). */
export const DEFAULT_BRUSH_PRESET_NAME = "Soft Round";

/** The default preset entry, falling back to the first built-in. */
export function defaultBrushPreset(): GnumarusBrushPreset {
  return (
    BUILT_IN_BRUSH_PRESETS.find((entry) => entry.name === DEFAULT_BRUSH_PRESET_NAME) ??
    BUILT_IN_BRUSH_PRESETS[0] ??
    (() => {
      throw new GnumarusBrushPresetError("no built-in brush presets");
    })()
  );
}