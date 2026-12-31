/**
 * Gnumarus color models: conversions between sRGB and the picker models
 * (RGB, CMYK, HSV, HSL, OKHSL, OKHSV, ARD, LAB/CIELab, LCH/CIELCH, OKLAB, OKLCH, YPbPr, HWB)
 * plus axis metadata and gradient helpers for the custom color picker.
 *
 * All code below is our own implementation. The Oklab mathematics follows the
 * published Oklab/Okhsl/Okhsv specifications and CIELab follows the published
 * CIE 1976 definition with sRGB/D65 matrices; LCH is the polar form of that
 * same D65 LAB (L*, C* = hypot(a*, b*), H° = atan2(b*, a*)); OKLCH is the
 * same polar form of our OKLAB (L, C = hypot(a, b), H° = atan2(b, a)); YPbPr is
 * full-range BT.601 component video on gamma-encoded sRGB; HWB follows the
 * CSS `hwb()` whiteness/blackness semantics. Matrices and
 * constants are numerical facts. The ARD model is our own cylindrical
 * interpretation of the angle/ratio/diagonal concept (polar coordinates around
 * the RGB cube main diagonal).
 */

export type GnumarusColorModelId = "rgb" | "cmyk" | "hsv" | "hsl" | "okhsl" | "okhsv" | "ard" | "lab" | "lch" | "oklab" | "oklch" | "ypbpr" | "hwb";

export type GnumarusAxisUnit = "percent" | "degrees" | "byte" | "scalar";

export interface GnumarusColorAxis {
  key: string;
  label: string;
  min: number;
  max: number;
  decimals: number;
  unit: GnumarusAxisUnit;
}

export interface GnumarusColorModelDef {
  id: GnumarusColorModelId;
  label: string;
  axes: GnumarusColorAxis[];
}

/** sRGB bytes plus alpha byte. */
export interface GnumarusRgbaBytes {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** Floating-point sRGB channels, each nominally 0..1 (double precision). */
export interface GnumarusRgb01 {
  r: number;
  g: number;
  b: number;
}

const PERCENT_AXIS = (key: string, label: string): GnumarusColorAxis => ({
  key,
  label,
  min: 0,
  max: 100,
  decimals: 1,
  unit: "percent",
});

const HUE_AXIS = (key: string, label: string): GnumarusColorAxis => ({
  key,
  label,
  min: 0,
  max: 360,
  decimals: 1,
  unit: "degrees",
});

const BYTE_AXIS = (key: string, label: string): GnumarusColorAxis => ({
  key,
  label,
  min: 0,
  max: 255,
  decimals: 0,
  unit: "byte",
});

export const GNUMARUS_COLOR_MODELS: GnumarusColorModelDef[] = [
  {
    id: "hsl",
    label: "HSL",
    axes: [HUE_AXIS("h", "Hue"), PERCENT_AXIS("s", "Saturation"), PERCENT_AXIS("l", "Lightness"), BYTE_AXIS("a", "Alpha")],
  },
  {
    id: "okhsl",
    label: "OKHSL",
    axes: [HUE_AXIS("h", "Hue"), PERCENT_AXIS("s", "Saturation"), PERCENT_AXIS("l", "Lightness"), BYTE_AXIS("a", "Alpha")],
  },
  {
    id: "hsv",
    label: "HSV",
    axes: [HUE_AXIS("h", "Hue"), PERCENT_AXIS("s", "Saturation"), PERCENT_AXIS("v", "Value"), BYTE_AXIS("a", "Alpha")],
  },
  {
    id: "okhsv",
    label: "OKHSV",
    axes: [HUE_AXIS("h", "Hue"), PERCENT_AXIS("s", "Saturation"), PERCENT_AXIS("v", "Value"), BYTE_AXIS("a", "Alpha")],
  },
  {
    id: "ard",
    label: "ARD",
    axes: [
      HUE_AXIS("a", "Angle"),
      { key: "r", label: "Ratio", min: 0, max: 255, decimals: 0, unit: "byte" },
      { key: "d", label: "Diagonal", min: 0, max: 360, decimals: 1, unit: "scalar" },
      BYTE_AXIS("alpha", "Alpha"),
    ],
  },
  {
    id: "hwb",
    label: "HWB",
    axes: [HUE_AXIS("h", "Hue"), PERCENT_AXIS("w", "Whiteness"), PERCENT_AXIS("b", "Blackness"), BYTE_AXIS("a", "Alpha")],
  },
  {
    id: "ypbpr",
    label: "YPbPr",
    axes: [
      { key: "y", label: "Y", min: 0, max: 1, decimals: 3, unit: "scalar" },
      { key: "pb", label: "Pb", min: -0.5, max: 0.5, decimals: 3, unit: "scalar" },
      { key: "pr", label: "Pr", min: -0.5, max: 0.5, decimals: 3, unit: "scalar" },
      BYTE_AXIS("alpha", "Alpha"),
    ],
  },
  {
    id: "lab",
    label: "LAB",
    axes: [
      { key: "l", label: "L*", min: 0, max: 100, decimals: 1, unit: "scalar" },
      { key: "a", label: "a*", min: -128, max: 128, decimals: 1, unit: "scalar" },
      { key: "b", label: "b*", min: -128, max: 128, decimals: 1, unit: "scalar" },
      BYTE_AXIS("alpha", "Alpha"),
    ],
  },
  {
    id: "oklab",
    label: "OKLAB",
    axes: [
      { key: "l", label: "L", min: 0, max: 1, decimals: 3, unit: "scalar" },
      { key: "a", label: "a", min: -0.4, max: 0.4, decimals: 3, unit: "scalar" },
      { key: "b", label: "b", min: -0.4, max: 0.4, decimals: 3, unit: "scalar" },
      BYTE_AXIS("alpha", "Alpha"),
    ],
  },
  {
    id: "lch",
    label: "LCH",
    axes: [
      { key: "l", label: "L*", min: 0, max: 100, decimals: 1, unit: "scalar" },
      { key: "c", label: "C*", min: 0, max: 181, decimals: 1, unit: "scalar" },
      HUE_AXIS("h", "H°"),
      BYTE_AXIS("alpha", "Alpha"),
    ],
  },
  {
    id: "oklch",
    label: "OKLCH",
    axes: [
      { key: "l", label: "L", min: 0, max: 1, decimals: 3, unit: "scalar" },
      { key: "c", label: "C", min: 0, max: 0.566, decimals: 3, unit: "scalar" },
      HUE_AXIS("h", "H°"),
      BYTE_AXIS("alpha", "Alpha"),
    ],
  },
  {
    id: "rgb",
    label: "RGB",
    axes: [BYTE_AXIS("r", "Red"), BYTE_AXIS("g", "Green"), BYTE_AXIS("b", "Blue"), BYTE_AXIS("a", "Alpha")],
  },
  {
    id: "cmyk",
    label: "CMYK",
    axes: [
      PERCENT_AXIS("c", "Cyan"),
      PERCENT_AXIS("m", "Magenta"),
      PERCENT_AXIS("y", "Yellow"),
      PERCENT_AXIS("k", "Black"),
      BYTE_AXIS("a", "Alpha"),
    ],
  },
];

export function getColorModelDef(id: GnumarusColorModelId): GnumarusColorModelDef {
  const found = GNUMARUS_COLOR_MODELS.find((entry) => entry.id === id);
  return found ?? GNUMARUS_COLOR_MODELS[0]!;
}

export function isColorModelId(value: unknown): value is GnumarusColorModelId {
  return (
    value === "rgb" ||
    value === "cmyk" ||
    value === "hsv" ||
    value === "hsl" ||
    value === "okhsl" ||
    value === "okhsv" ||
    value === "ard" ||
    value === "lab" ||
    value === "lch" ||
    value === "oklab" ||
    value === "oklch" ||
    value === "ypbpr" ||
    value === "hwb"
  );
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, value));
}

export function clampByte(value: number): number {
  return Math.round(clamp(value, 0, 255));
}

/** Clamp floating-point sRGB channels to 0..1 (non-finite channels become 0). */
export function clampRgb01(color: GnumarusRgb01): GnumarusRgb01 {
  return {
    r: clamp(color.r, 0, 1),
    g: clamp(color.g, 0, 1),
    b: clamp(color.b, 0, 1),
  };
}

export function clampPercent(value: number): number {
  return clamp(value, 0, 100);
}

export function clampHue(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  let result = value % 360;
  if (result < 0) {
    result += 360;
  }
  if (result >= 360) {
    return 0;
  }
  return result;
}

export function formatAxisValue(value: number, axis: GnumarusColorAxis): string {
  const text = clamp(value, axis.min, axis.max).toFixed(axis.decimals);
  // Normalize signed zero so CIELab neutral axes never display "-0.0".
  return /^-0(?:\.0+)?$/.test(text) ? text.slice(1) : text;
}

export function parseAxisInput(text: string, axis: GnumarusColorAxis): number | null {
  const normalized = text.trim().replace(",", ".");
  if (normalized.length === 0) {
    return null;
  }
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return null;
  }
  if (axis.unit === "degrees") {
    return clampHue(parsed);
  }
  if (axis.unit === "scalar") {
    const factor = 10 ** axis.decimals;
    const rounded = Math.round(clamp(parsed, axis.min, axis.max) * factor) / factor;
    return clamp(rounded, axis.min, axis.max);
  }
  const rounded =
    axis.decimals <= 0 ? Math.round(parsed) : Math.round(parsed * 10 ** axis.decimals) / 10 ** axis.decimals;
  return clamp(rounded, axis.min, axis.max);
}

function toHexByte(value: number): string {
  return clampByte(value).toString(16).padStart(2, "0");
}

/** Format bytes as `#rrggbb`, or `#rrggbbaa` when not fully opaque. */
export function rgbaBytesToHex(color: GnumarusRgbaBytes): string {
  const base = `#${toHexByte(color.r)}${toHexByte(color.g)}${toHexByte(color.b)}`;
  if (color.a >= 255) {
    return base;
  }
  return `${base}${toHexByte(color.a)}`;
}

function parseHexByte(pair: string): number | null {
  if (!/^[0-9a-fA-F]{2}$/.test(pair)) {
    return null;
  }
  return Number.parseInt(pair, 16);
}

/** Parse `#rgb`, `#rrggbb` and `#rrggbbaa` (alpha defaults to 255). */
export function parseHexToRgbaBytes(hex: string): GnumarusRgbaBytes | null {
  const normalized = hex.trim();
  const shortMatch = /^#([0-9a-fA-F]{3})$/.exec(normalized);
  if (shortMatch !== null && shortMatch[1] !== undefined) {
    const digits = shortMatch[1];
    return {
      r: Number.parseInt(digits[0]! + digits[0]!, 16),
      g: Number.parseInt(digits[1]! + digits[1]!, 16),
      b: Number.parseInt(digits[2]! + digits[2]!, 16),
      a: 255,
    };
  }
  const longMatch = /^#([0-9a-fA-F]{6})([0-9a-fA-F]{2})?$/.exec(normalized);
  if (longMatch !== null && longMatch[1] !== undefined) {
    const digits = longMatch[1];
    const alphaPair = longMatch[2];
    const r = parseHexByte(digits.slice(0, 2));
    const g = parseHexByte(digits.slice(2, 4));
    const b = parseHexByte(digits.slice(4, 6));
    if (r === null || g === null || b === null) {
      return null;
    }
    let a = 255;
    if (alphaPair !== undefined) {
      const parsedAlpha = parseHexByte(alphaPair);
      if (parsedAlpha === null) {
        return null;
      }
      a = parsedAlpha;
    }
    return { r, g, b, a };
  }
  return null;
}

/** sRGB channel (0..1) to linear light (0..1). */
function srgb01ToLinear(value: number): number {
  const v = clamp(value, 0, 1);
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

/** Linear light (0..1) to sRGB channel (0..1). */
function linearToSrgb01(linear: number): number {
  const v = clamp(linear, 0, 1);
  const srgb = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
  return clamp(srgb, 0, 1);
}

/** sRGB byte (0..255) to linear light (0..1). */
export function srgbByteToLinear(byte: number): number {
  return srgb01ToLinear(clamp(byte, 0, 255) / 255);
}

/** Linear light (0..1) to sRGB byte (0..255). */
export function linearToSrgbByte(linear: number): number {
  return clampByte(linearToSrgb01(linear) * 255);
}

/** Convert sRGB bytes to unquantized floating-point channels in 0..1. */
export function rgbBytesToRgb01(color: GnumarusRgbaBytes): GnumarusRgb01 {
  return {
    r: clamp(color.r, 0, 255) / 255,
    g: clamp(color.g, 0, 255) / 255,
    b: clamp(color.b, 0, 255) / 255,
  };
}

/** Round floating-point sRGB channels to bytes (alpha defaults to opaque). */
export function rgb01ToRgbaBytes(color: GnumarusRgb01, alpha = 255): GnumarusRgbaBytes {
  return {
    r: clampByte(color.r * 255),
    g: clampByte(color.g * 255),
    b: clampByte(color.b * 255),
    a: clampByte(alpha),
  };
}

/** Grayscale preview mode of the global grayscale dropdown. */
export type GnumarusGrayscaleMode = "none" | "luma" | "linear" | "cielab";

/** Parse a grayscale mode, defaulting to "none" for missing or invalid input. */
export function parseGrayscaleMode(value: unknown): GnumarusGrayscaleMode {
  return value === "luma" || value === "linear" || value === "cielab" ? value : "none";
}

/** Raw luma bytes (ITU-R BT.601) of an sRGB color, 0..255. */
export function grayscaleLuma601(r: number, g: number, b: number): number {
  return clampByte(0.299 * r + 0.587 * g + 0.114 * b);
}

/**
 * Relative luminance (ITU-R BT.709) of linearized sRGB, re-encoded with the
 * sRGB transfer curve for display, 0..255.
 */
export function grayscaleLinear709(r: number, g: number, b: number): number {
  const y =
    0.2126 * srgbByteToLinear(r) + 0.7152 * srgbByteToLinear(g) + 0.0722 * srgbByteToLinear(b);
  return linearToSrgbByte(y);
}

/**
 * CIE L* lightness (0..100 scaled to 0..255) of an sRGB color under D65.
 * Linearizes sRGB, converts to XYZ, then applies the CIELAB lightness curve.
 */
export function grayscaleCielab(r: number, g: number, b: number): number {
  const rl = srgbByteToLinear(r);
  const gl = srgbByteToLinear(g);
  const bl = srgbByteToLinear(b);
  const y = 0.2126729 * rl + 0.7151522 * gl + 0.072175 * bl;
  const fy = y > 0.008856 ? y ** (1 / 3) : 7.787 * y + 16 / 116;
  return clampByte(((116 * fy - 16) / 100) * 255);
}

/**
 * Gray byte (0..255) of an sRGB color under a grayscale mode. Callers must
 * skip conversion entirely for "none" (the fallback here is a plain average
 * and must never reach the screen).
 */
export function grayscalePixel(r: number, g: number, b: number, mode: GnumarusGrayscaleMode): number {
  switch (mode) {
    case "luma":
      return grayscaleLuma601(r, g, b);
    case "linear":
      return grayscaleLinear709(r, g, b);
    case "cielab":
      return grayscaleCielab(r, g, b);
    default:
      return clampByte((r + g + b) / 3);
  }
}

export interface GnumarusHsv {
  h: number;
  s: number;
  v: number;
}

export interface GnumarusHsl {
  h: number;
  s: number;
  l: number;
}

export function rgb01ToHsv(r: number, g: number, b: number): GnumarusHsv {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  if (delta > 1e-9) {
    if (max === r) {
      h = 60 * (((g - b) / delta) % 6);
    } else if (max === g) {
      h = 60 * ((b - r) / delta + 2);
    } else {
      h = 60 * ((r - g) / delta + 4);
    }
    if (h < 0) {
      h += 360;
    }
  }
  const s = max <= 1e-9 ? 0 : delta / max;
  return { h, s, v: clamp(max, 0, 1) };
}

export function hsvToRgb01(h: number, s: number, v: number): { r: number; g: number; b: number } {
  const hh = clampHue(h);
  const ss = clamp(s, 0, 1);
  const vv = clamp(v, 0, 1);
  const c = vv * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = vv - c;
  let r = 0;
  let g = 0;
  let b = 0;
  const sector = Math.floor(hh / 60) % 6;
  if (sector === 0) {
    r = c;
    g = x;
  } else if (sector === 1) {
    r = x;
    g = c;
  } else if (sector === 2) {
    g = c;
    b = x;
  } else if (sector === 3) {
    g = x;
    b = c;
  } else if (sector === 4) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  return { r: r + m, g: g + m, b: b + m };
}

export function rgb01ToHsl(r: number, g: number, b: number): GnumarusHsl {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const delta = max - min;
  if (delta < 1e-9) {
    return { h: 0, s: 0, l: clamp(l, 0, 1) };
  }
  const s = delta / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (max === r) {
    h = 60 * (((g - b) / delta) % 6);
  } else if (max === g) {
    h = 60 * ((b - r) / delta + 2);
  } else {
    h = 60 * ((r - g) / delta + 4);
  }
  if (h < 0) {
    h += 360;
  }
  return { h, s: clamp(s, 0, 1), l: clamp(l, 0, 1) };
}

export function hslToRgb01(h: number, s: number, l: number): { r: number; g: number; b: number } {
  const hh = clampHue(h);
  const ss = clamp(s, 0, 1);
  const ll = clamp(l, 0, 1);
  const c = (1 - Math.abs(2 * ll - 1)) * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = ll - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  const sector = Math.floor(hh / 60) % 6;
  if (sector === 0) {
    r = c;
    g = x;
  } else if (sector === 1) {
    r = x;
    g = c;
  } else if (sector === 2) {
    g = c;
    b = x;
  } else if (sector === 3) {
    g = x;
    b = c;
  } else if (sector === 4) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  return { r: r + m, g: g + m, b: b + m };
}

/* ------------------------------------------------------------------ */
/* HWB: CSS hwb() hue + whiteness/blackness on gamma-encoded sRGB.    */
/* ------------------------------------------------------------------ */

export interface GnumarusHwb {
  h: number;
  w: number;
  b: number;
}

export function rgb01ToHwb(r: number, g: number, b: number): GnumarusHwb {
  const hsv = rgb01ToHsv(r, g, b);
  const min = Math.min(r, g, b);
  const max = Math.max(r, g, b);
  return { h: hsv.h, w: clamp(min, 0, 1), b: clamp(1 - max, 0, 1) };
}

export function hwbToRgb01(h: number, w: number, b: number): { r: number; g: number; b: number } {
  const ww = clamp(w, 0, 1);
  const bb = clamp(b, 0, 1);
  // CSS hwb(): when whiteness + blackness reaches 100%, normalize to a gray.
  if (ww + bb >= 1) {
    const gray = ww / (ww + bb);
    return { r: gray, g: gray, b: gray };
  }
  const pure = hsvToRgb01(h, 1, 1);
  const factor = 1 - ww - bb;
  return {
    r: pure.r * factor + ww,
    g: pure.g * factor + ww,
    b: pure.b * factor + ww,
  };
}

/* ------------------------------------------------------------------ */
/* HSV triangle + hue ring helpers for the always-visible picker.      */
/* s/v are fractions (0..1), hue is degrees (0..360).                   */
/* ------------------------------------------------------------------ */

/** HSV (degrees, fractions) to sRGB bytes (alpha always 255). */
export function hsvToRgbBytes(h: number, s: number, v: number): GnumarusRgbaBytes {
  const rgb = hsvToRgb01(h, s, v);
  return { r: clampByte(rgb.r * 255), g: clampByte(rgb.g * 255), b: clampByte(rgb.b * 255), a: 255 };
}

/** sRGB bytes to HSV (degrees, fractions). */
export function rgbBytesToHsv(color: GnumarusRgbaBytes): GnumarusHsv {
  return rgb01ToHsv(clamp(color.r, 0, 255) / 255, clamp(color.g, 0, 255) / 255, clamp(color.b, 0, 255) / 255);
}

/** HSL fractions to sRGB bytes. */
export function hslToRgbBytes(h: number, s: number, l: number): GnumarusRgbaBytes {
  const rgb = hslToRgb01(h, s, l);
  return { r: clampByte(rgb.r * 255), g: clampByte(rgb.g * 255), b: clampByte(rgb.b * 255), a: 255 };
}

/** sRGB bytes to HSL (degrees, fractions). */
export function rgbBytesToHsl(color: GnumarusRgbaBytes): GnumarusHsl {
  return rgb01ToHsl(clamp(color.r, 0, 255) / 255, clamp(color.g, 0, 255) / 255, clamp(color.b, 0, 255) / 255);
}

/**
 * Vertices of the flat-top saturation/value triangle: white (S = 0, V = 1),
 * pure hue (S = 1, V = 1) and black (V = 0, hue meaningless).
 */
export interface GnumarusSvTriangle {
  white: { x: number; y: number };
  hue: { x: number; y: number };
  black: { x: number; y: number };
}

/**
 * Equilateral flat-top triangle inscribed in a circle: the two top
 * vertices sit at -60°/+60° (touching the circle's inner edge left and
 * right) and the apex points straight down at 180° (touching the bottom).
 */
export function svTriangleInCircle(cx: number, cy: number, r: number): GnumarusSvTriangle {
  const half = (r * Math.sqrt(3)) / 2;
  return {
    white: { x: cx - half, y: cy - r / 2 },
    hue: { x: cx + half, y: cy - r / 2 },
    black: { x: cx, y: cy + r },
  };
}

/**
 * Map saturation/value fractions to a point in the triangle: walk S along
 * the white→hue top edge, then V from that point down toward black.
 */
export function svToTrianglePoint(s: number, v: number, tri: GnumarusSvTriangle): { x: number; y: number } {
  const topX = tri.white.x + s * (tri.hue.x - tri.white.x);
  const topY = tri.white.y + s * (tri.hue.y - tri.white.y);
  return {
    x: v * topX + (1 - v) * tri.black.x,
    y: v * topY + (1 - v) * tri.black.y,
  };
}

/**
 * Map a point to saturation/value fractions, clamped inside the triangle
 * with barycentric coordinates (points outside snap to the nearest edge).
 */
export function trianglePointToSv(x: number, y: number, tri: GnumarusSvTriangle): { s: number; v: number } {
  const v0x = tri.hue.x - tri.white.x;
  const v0y = tri.hue.y - tri.white.y;
  const v1x = tri.black.x - tri.white.x;
  const v1y = tri.black.y - tri.white.y;
  const v2x = x - tri.white.x;
  const v2y = y - tri.white.y;
  const d00 = v0x * v0x + v0y * v0y;
  const d01 = v0x * v1x + v0y * v1y;
  const d11 = v1x * v1x + v1y * v1y;
  const d20 = v2x * v0x + v2y * v0y;
  const d21 = v2x * v1x + v2y * v1y;
  const denom = d00 * d11 - d01 * d01;
  if (!(denom > 0)) {
    return { s: 0, v: 1 };
  }
  const beta = Math.max(0, (d11 * d20 - d01 * d21) / denom);
  const gamma = Math.max(0, (d00 * d21 - d01 * d20) / denom);
  const alpha = Math.max(0, 1 - beta - gamma);
  const total = alpha + beta + gamma;
  if (!(total > 0)) {
    return { s: 0, v: 1 };
  }
  return {
    s: alpha + beta > 0 ? beta / (alpha + beta) : 0,
    v: (alpha + beta) / total,
  };
}

/**
 * Map a pointer offset from the hue ring center to degrees.
 * Hue 0 points up and grows clockwise, matching a `conic-gradient`
 * that starts red at the top.
 */
export function hsvWheelHue(dx: number, dy: number): number {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || (dx === 0 && dy === 0)) {
    return 0;
  }
  return (((Math.atan2(dx, -dy) * 180) / Math.PI) % 360 + 360) % 360;
}

/** Map a point offset from the HSV disc center to hue and saturation (radius normalized). */
export function hsvDiscHueSat(dx: number, dy: number, radius = 1): { h: number; s: number } {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(radius) || radius <= 0) {
    return { h: 0, s: 0 };
  }
  return { h: hsvWheelHue(dx, dy), s: clamp(Math.hypot(dx, dy) / radius, 0, 1) };
}

/**
 * RYB wheel anchors clockwise from the top: [wheel angle, standard HSV hue].
 * Red is at the top, orange upper right, yellow lower right, green at the
 * bottom and blue lower left. Compared with the RGB wheel this stretches the
 * red→yellow arc and compresses the yellow→blue arc, while the 120° blue→red
 * arc keeps the same linear hue progression as RGB (blue→magenta→red).
 */
const RYB_WHEEL_HUE_STOPS: ReadonlyArray<readonly [wheel: number, hsv: number]> = [
  [0, 0],
  [60, 30],
  [120, 60],
  [180, 120],
  [240, 240],
  [360, 360],
];

/** Map an RYB wheel angle (clockwise from the top) to a standard HSV hue. */
export function rybWheelToHsvHue(wheelAngle: number): number {
  const angle = clampHue(wheelAngle);
  for (let index = 0; index < RYB_WHEEL_HUE_STOPS.length - 1; index += 1) {
    const from = RYB_WHEEL_HUE_STOPS[index];
    const to = RYB_WHEEL_HUE_STOPS[index + 1];
    if (from === undefined || to === undefined) {
      continue;
    }
    if (angle >= from[0] && angle <= to[0]) {
      const t = (angle - from[0]) / (to[0] - from[0]);
      return from[1] + t * (to[1] - from[1]);
    }
  }
  return 0;
}

/** Map a standard HSV hue to its position on the RYB wheel (clockwise from the top). */
export function hsvHueToRybWheelAngle(hsvHue: number): number {
  const hue = clampHue(hsvHue);
  for (let index = 0; index < RYB_WHEEL_HUE_STOPS.length - 1; index += 1) {
    const from = RYB_WHEEL_HUE_STOPS[index];
    const to = RYB_WHEEL_HUE_STOPS[index + 1];
    if (from === undefined || to === undefined) {
      continue;
    }
    if (hue >= from[1] && hue <= to[1]) {
      const t = (hue - from[1]) / (to[1] - from[1]);
      return from[0] + t * (to[0] - from[0]);
    }
  }
  return 0;
}

/** Map a point offset from the RYB disc center to HSV hue and saturation (radius normalized). */
export function rybDiscHueSat(dx: number, dy: number, radius = 1): { h: number; s: number } {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(radius) || radius <= 0) {
    return { h: 0, s: 0 };
  }
  const disc = hsvDiscHueSat(dx, dy, radius);
  return { h: rybWheelToHsvHue(disc.h), s: disc.s };
}

/**
 * Map normalized coordinates inside the HSV square (0,0 top-left) to
 * saturation (left→right) and value (bottom→top). Both bottom corners
 * map to black (v = 0); the top edge runs white→pure hue.
 */
export function hsvSquareSv(x: number, y: number): { s: number; v: number } {
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return { s: 0, v: 1 };
  }
  return { s: clamp(x, 0, 1), v: 1 - clamp(y, 0, 1) };
}

/**
 * Map normalized coordinates inside the HSL rectangle (0,0 top-left) to
 * hue (left→right, 0..359.9) and lightness (top white = 1, bottom black = 0).
 */
export function hslRectangleHueLight(x: number, y: number): { h: number; l: number } {
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return { h: 0, l: 1 };
  }
  const clampedX = clamp(x, 0, 1);
  return { h: clampedX >= 1 ? 359.9 : clampedX * 360, l: 1 - clamp(y, 0, 1) };
}

/**
 * Map normalized coordinates inside the HSV rectangle (0,0 top-left) to
 * hue (left→right, 0..359.9) and saturation (top = 1, bottom = 0).
 */
export function hsvRectangleHueSat(x: number, y: number): { h: number; s: number } {
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return { h: 0, s: 1 };
  }
  const clampedX = clamp(x, 0, 1);
  return { h: clampedX >= 1 ? 359.9 : clampedX * 360, s: 1 - clamp(y, 0, 1) };
}

/** Color harmony schemes shown in the picker's Harmony dropdown. */
export type GnumarusColorHarmonyId =
  | "off"
  | "complementary"
  | "analogous"
  | "triadic"
  | "splitComplementary"
  | "tetradic"
  | "square"
  | "monochromatic";

export const GNUMARUS_COLOR_HARMONY_IDS: readonly GnumarusColorHarmonyId[] = [
  "off",
  "complementary",
  "analogous",
  "triadic",
  "splitComplementary",
  "tetradic",
  "square",
  "monochromatic",
];

export function isColorHarmonyId(value: unknown): value is GnumarusColorHarmonyId {
  return typeof value === "string" && (GNUMARUS_COLOR_HARMONY_IDS as readonly string[]).includes(value);
}

/** Hue offsets (degrees) for the hue-wheel schemes; the first entry is the anchor. */
const COLOR_HARMONY_HUE_OFFSETS: Record<
  Exclude<GnumarusColorHarmonyId, "off" | "monochromatic">,
  readonly number[]
> = {
  complementary: [0, 180],
  analogous: [0, 30, -30],
  triadic: [0, 120, 240],
  splitComplementary: [0, 150, 210],
  tetradic: [0, 60, 180, 240],
  square: [0, 90, 180, 270],
};

/** Four distinct HSL lightness tones anchored on the base lightness. */
function monochromaticLightnessTones(lightness: number): number[] {
  const tones = [lightness];
  const candidates = [
    lightness + (1 - lightness) * 0.5,
    lightness * 0.5,
    lightness + (1 - lightness) * 0.25,
    lightness * 0.75,
    lightness + (1 - lightness) * 0.75,
    lightness * 0.25,
    0.5,
    0.25,
    0.75,
    0.1,
    0.9,
    0.35,
    0.65,
    0.2,
    0.8,
  ];
  for (const candidate of candidates) {
    if (tones.length >= 4) {
      break;
    }
    const clamped = clamp(candidate, 0, 1);
    if (tones.every((tone) => Math.abs(tone - clamped) > 1e-3)) {
      tones.push(clamped);
    }
  }
  return tones;
}

/**
 * Colors of a harmony scheme anchored on `color`: the current color comes
 * first, followed by its hue-rotated siblings on the HSL wheel (or four
 * lightness tones sharing hue and saturation for monochromatic). Every
 * derived color keeps the anchor alpha; `off` yields no entries.
 */
export function colorHarmonyColors(color: GnumarusRgbaBytes, harmony: GnumarusColorHarmonyId): GnumarusRgbaBytes[] {
  if (harmony === "off") {
    return [];
  }
  const anchor: GnumarusRgbaBytes = {
    r: clampByte(color.r),
    g: clampByte(color.g),
    b: clampByte(color.b),
    a: clampByte(color.a),
  };
  const hsl = rgbBytesToHsl(anchor);
  if (harmony === "monochromatic") {
    return monochromaticLightnessTones(hsl.l).map((lightness, index) =>
      index === 0 ? { ...anchor } : { ...hslToRgbBytes(hsl.h, hsl.s, lightness), a: anchor.a },
    );
  }
  return COLOR_HARMONY_HUE_OFFSETS[harmony].map((offset, index) =>
    index === 0 ? { ...anchor } : { ...hslToRgbBytes(hsl.h + offset, hsl.s, hsl.l), a: anchor.a },
  );
}

export interface GnumarusCmyk {
  c: number;
  m: number;
  y: number;
  k: number;
}

export function rgb01ToCmyk(r: number, g: number, b: number): GnumarusCmyk {
  const k = 1 - Math.max(r, g, b);
  if (k >= 1 - 1e-9) {
    return { c: 0, m: 0, y: 0, k: 1 };
  }
  return {
    c: (1 - r - k) / (1 - k),
    m: (1 - g - k) / (1 - k),
    y: (1 - b - k) / (1 - k),
    k,
  };
}

export function cmykToRgb01(c: number, m: number, y: number, k: number): { r: number; g: number; b: number } {
  const cc = clamp(c, 0, 1);
  const mm = clamp(m, 0, 1);
  const yy = clamp(y, 0, 1);
  const kk = clamp(k, 0, 1);
  return { r: (1 - cc) * (1 - kk), g: (1 - mm) * (1 - kk), b: (1 - yy) * (1 - kk) };
}

/* ------------------------------------------------------------------ */
/* CIELab (CIE 1976 L*a*b*) relative to the sRGB D65 white point.      */
/* ------------------------------------------------------------------ */

export interface GnumarusCielab {
  l: number;
  a: number;
  b: number;
}

const CIELAB_D65_X = 0.95047;
const CIELAB_D65_Y = 1;
const CIELAB_D65_Z = 1.08883;
const CIELAB_DELTA = 6 / 29;
const CIELAB_EPSILON = CIELAB_DELTA * CIELAB_DELTA * CIELAB_DELTA;
const CIELAB_KAPPA = 24389 / 27;

function cielabF(t: number): number {
  return t > CIELAB_EPSILON ? Math.cbrt(t) : (CIELAB_KAPPA * t + 16) / 116;
}

function cielabFInverse(t: number): number {
  return t > CIELAB_DELTA ? t * t * t : (116 * t - 16) / CIELAB_KAPPA;
}

export function linearSrgbToCielab(r: number, g: number, b: number): GnumarusCielab {
  const x = 0.4124564 * r + 0.3575761 * g + 0.1804375 * b;
  const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
  const z = 0.0193339 * r + 0.119192 * g + 0.9503041 * b;
  const fx = cielabF(x / CIELAB_D65_X);
  const fy = cielabF(y / CIELAB_D65_Y);
  const fz = cielabF(z / CIELAB_D65_Z);
  return { l: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

export function cielabToLinearSrgb(l: number, a: number, b: number): { r: number; g: number; b: number } {
  const fy = (l + 16) / 116;
  const fx = fy + a / 500;
  const fz = fy - b / 200;
  const x = CIELAB_D65_X * cielabFInverse(fx);
  const y = CIELAB_D65_Y * cielabFInverse(fy);
  const z = CIELAB_D65_Z * cielabFInverse(fz);
  return {
    r: 3.2404542 * x - 1.5371385 * y - 0.4985314 * z,
    g: -0.969266 * x + 1.8760108 * y + 0.041556 * z,
    b: 0.0556434 * x - 0.2040259 * y + 1.0572252 * z,
  };
}

/* ------------------------------------------------------------------ */
/* CIELCH: polar form of our D65 CIELab (identical white point and    */
/* L*; C* = hypot(a*, b*), H° = atan2(b*, a*) normalized to 0..360).  */
/* ------------------------------------------------------------------ */

export interface GnumarusCielch {
  l: number;
  c: number;
  h: number;
}

export function linearSrgbToCielch(r: number, g: number, b: number): GnumarusCielch {
  const lab = linearSrgbToCielab(r, g, b);
  const c = Math.sqrt(lab.a * lab.a + lab.b * lab.b);
  // The hue is powerless at zero chroma (neutral axis); pin it to 0.
  let h = c < 1e-4 ? 0 : (Math.atan2(lab.b, lab.a) * 180) / Math.PI;
  if (h < 0) {
    h += 360;
  }
  return { l: lab.l, c, h };
}

export function cielchToLinearSrgb(l: number, c: number, h: number): { r: number; g: number; b: number } {
  const radius = Math.max(0, c);
  const hueRadians = (clampHue(h) * Math.PI) / 180;
  return cielabToLinearSrgb(l, radius * Math.cos(hueRadians), radius * Math.sin(hueRadians));
}

/* ------------------------------------------------------------------ */
/* Oklab core (forward and inverse between linear sRGB and Oklab).     */
/* ------------------------------------------------------------------ */

export interface GnumarusOklab {
  l: number;
  a: number;
  b: number;
}

export function linearSrgbToOklab(r: number, g: number, bl: number): GnumarusOklab {
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * bl;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * bl;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * bl;
  const l_ = Math.cbrt(Math.max(0, l));
  const m_ = Math.cbrt(Math.max(0, m));
  const s_ = Math.cbrt(Math.max(0, s));
  return {
    l: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  };
}

export function oklabToLinearSrgb(lab: GnumarusOklab): { r: number; g: number; b: number } {
  const l_ = lab.l + 0.3963377774 * lab.a + 0.2158037573 * lab.b;
  const m_ = lab.l - 0.1055613458 * lab.a - 0.0638541728 * lab.b;
  const s_ = lab.l - 0.0894841775 * lab.a - 1.291485548 * lab.b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  return {
    r: 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    b: -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  };
}

/* ------------------------------------------------------------------ */
/* OKLCH: polar form of Oklab (same L, C = hypot(a, b), H° = atan2).  */
/* ------------------------------------------------------------------ */

export interface GnumarusOklch {
  l: number;
  c: number;
  h: number;
}

export function linearSrgbToOklch(r: number, g: number, b: number): GnumarusOklch {
  const lab = linearSrgbToOklab(r, g, b);
  const c = Math.sqrt(lab.a * lab.a + lab.b * lab.b);
  // The hue is powerless at zero chroma (neutral axis); pin it to 0.
  let h = c < 1e-4 ? 0 : (Math.atan2(lab.b, lab.a) * 180) / Math.PI;
  if (h < 0) {
    h += 360;
  }
  return { l: lab.l, c, h };
}

export function oklchToLinearSrgb(l: number, c: number, h: number): { r: number; g: number; b: number } {
  const radius = Math.max(0, c);
  const hueRadians = (clampHue(h) * Math.PI) / 180;
  return oklabToLinearSrgb({ l, a: radius * Math.cos(hueRadians), b: radius * Math.sin(hueRadians) });
}

const OKLAB_TOE_K1 = 0.206;
const OKLAB_TOE_K2 = 0.03;
const OKLAB_TOE_K3 = (1 + OKLAB_TOE_K1) / (1 + OKLAB_TOE_K2);

function oklabToe(x: number): number {
  return 0.5 * (OKLAB_TOE_K3 * x - OKLAB_TOE_K1 + Math.sqrt((OKLAB_TOE_K3 * x - OKLAB_TOE_K1) ** 2 + 4 * OKLAB_TOE_K2 * OKLAB_TOE_K3 * x));
}

function oklabToeInv(x: number): number {
  return (x * x + OKLAB_TOE_K1 * x) / (OKLAB_TOE_K3 * (x + OKLAB_TOE_K2));
}

function computeMaxSaturation(a: number, b: number): number {
  let k0: number;
  let k1: number;
  let k2: number;
  let k3: number;
  let k4: number;
  let wl: number;
  let wm: number;
  let ws: number;
  if (-1.88170328 * a - 0.80936493 * b > 1) {
    k0 = 1.19086277;
    k1 = 1.76576728;
    k2 = 0.59662641;
    k3 = 0.75515197;
    k4 = 0.56771245;
    wl = 4.0767416621;
    wm = -3.3077115913;
    ws = 0.2309699292;
  } else if (1.81444104 * a - 1.19445276 * b > 1) {
    k0 = 0.73956515;
    k1 = -0.45954404;
    k2 = 0.08285427;
    k3 = 0.1254107;
    k4 = 0.14503204;
    wl = -1.2684380046;
    wm = 2.6097574011;
    ws = -0.3413193965;
  } else {
    k0 = 1.35733652;
    k1 = -0.00915799;
    k2 = -1.1513021;
    k3 = -0.50559606;
    k4 = 0.00692167;
    wl = -0.0041960863;
    wm = -0.7034186147;
    ws = 1.707614701;
  }
  let s = k0 + k1 * a + k2 * b + k3 * a * a + k4 * a * b;
  const kl = 0.3963377774 * a + 0.2158037573 * b;
  const km = -0.1055613458 * a - 0.0638541728 * b;
  const ks = -0.0894841775 * a - 1.291485548 * b;
  const l_ = 1 + s * kl;
  const m_ = 1 + s * km;
  const s_ = 1 + s * ks;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const ss = s_ * s_ * s_;
  const lds = 3 * kl * l_ * l_;
  const mds = 3 * km * m_ * m_;
  const sds = 3 * ks * s_ * s_;
  const lds2 = 6 * kl * kl * l_;
  const mds2 = 6 * km * km * m_;
  const sds2 = 6 * ks * ks * s_;
  const f = wl * l + wm * m + ws * ss;
  const f1 = wl * lds + wm * mds + ws * sds;
  const f2 = wl * lds2 + wm * mds2 + ws * sds2;
  const denom = f1 * f1 - 0.5 * f * f2;
  if (Math.abs(denom) > 1e-12) {
    s = s - (f * f1) / denom;
  }
  return s;
}

interface GnumarusCusp {
  l: number;
  c: number;
}

function findCusp(a: number, b: number): GnumarusCusp {
  const sCusp = computeMaxSaturation(a, b);
  const rgb = oklabToLinearSrgb({ l: 1, a: sCusp * a, b: sCusp * b });
  const lCusp = Math.cbrt(1 / Math.max(Math.max(rgb.r, rgb.g), Math.max(rgb.b, 1e-12)));
  return { l: lCusp, c: lCusp * sCusp };
}

interface GnumarusST {
  s: number;
  t: number;
}

function cuspToST(cusp: GnumarusCusp): GnumarusST {
  return { s: cusp.c / Math.max(cusp.l, 1e-12), t: cusp.c / Math.max(1 - cusp.l, 1e-12) };
}

function getSTMid(a: number, b: number): GnumarusST {
  const s =
    0.11516993 +
    1 /
      (7.4477897 +
        4.1590124 * b +
        a *
          (-2.19557347 +
            1.75198401 * b +
            a *
              (-2.13704948 -
                10.02301043 * b +
                a * (-4.24894561 + 5.38770819 * b + 4.69891013 * a))));
  const t =
    0.11239642 +
    1 /
      (1.6132032 -
        0.68124379 * b +
        a *
          (0.40370612 +
            0.90148123 * b +
            a *
              (-0.27087943 +
                0.6122399 * b +
                a * (0.00299215 - 0.45399568 * b - 0.14661872 * a))));
  return { s, t };
}

interface GnumarusCs {
  c0: number;
  cMid: number;
  cMax: number;
}

function findGamutIntersection(a: number, b: number, l1: number, c1: number, l0: number, cusp: GnumarusCusp): number {
  let t: number;
  if ((l1 - l0) * cusp.c - (cusp.l - l0) * c1 <= 0) {
    const denom = c1 * cusp.l + cusp.c * (l0 - l1);
    if (Math.abs(denom) < 1e-12) {
      return 0;
    }
    t = (cusp.c * l0) / denom;
  } else {
    const denom = c1 * (cusp.l - 1) + cusp.c * (l0 - l1);
    if (Math.abs(denom) < 1e-12) {
      return 1;
    }
    t = (cusp.c * (l0 - 1)) / denom;
    const dl = l1 - l0;
    const dc = c1;
    const kl = 0.3963377774 * a + 0.2158037573 * b;
    const km = -0.1055613458 * a - 0.0638541728 * b;
    const ks = -0.0894841775 * a - 1.291485548 * b;
    const ldt = dl + dc * kl;
    const mdt = dl + dc * km;
    const sdt = dl + dc * ks;
    const l = l0 * (1 - t) + t * l1;
    const c = t * c1;
    const l_ = l + c * kl;
    const m_ = l + c * km;
    const s_ = l + c * ks;
    const ll = l_ * l_ * l_;
    const mm = m_ * m_ * m_;
    const ss = s_ * s_ * s_;
    const ldt2 = 3 * ldt * l_ * l_;
    const mdt2 = 3 * mdt * m_ * m_;
    const sdt2 = 3 * sdt * s_ * s_;
    const ldt22 = 6 * ldt * ldt * l_;
    const mdt22 = 6 * mdt * mdt * m_;
    const sdt22 = 6 * sdt * sdt * s_;
    const r = 4.0767416621 * ll - 3.3077115913 * mm + 0.2309699292 * ss - 1;
    const r1 = 4.0767416621 * ldt2 - 3.3077115913 * mdt2 + 0.2309699292 * sdt2;
    const r2 = 4.0767416621 * ldt22 - 3.3077115913 * mdt22 + 0.2309699292 * sdt22;
    const gg = -1.2684380046 * ll + 2.6097574011 * mm - 0.3413193965 * ss - 1;
    const g1 = -1.2684380046 * ldt2 + 2.6097574011 * mdt2 - 0.3413193965 * sdt2;
    const g2 = -1.2684380046 * ldt22 + 2.6097574011 * mdt22 - 0.3413193965 * sdt22;
    const bb = -0.0041960863 * ll - 0.7034186147 * mm + 1.707614701 * ss - 1;
    const b1 = -0.0041960863 * ldt2 - 0.7034186147 * mdt2 + 1.707614701 * sdt2;
    const b2 = -0.0041960863 * ldt22 - 0.7034186147 * mdt22 + 1.707614701 * sdt22;
    const uR = r1 / (r1 * r1 - 0.5 * r * r2);
    const uG = g1 / (g1 * g1 - 0.5 * gg * g2);
    const uB = b1 / (b1 * b1 - 0.5 * bb * b2);
    let tR = -r * uR;
    let tG = -gg * uG;
    let tB = -bb * uB;
    tR = uR >= 0 ? tR : Number.POSITIVE_INFINITY;
    tG = uG >= 0 ? tG : Number.POSITIVE_INFINITY;
    tB = uB >= 0 ? tB : Number.POSITIVE_INFINITY;
    t += Math.min(tR, Math.min(tG, tB));
  }
  return t;
}

function getCs(l: number, a: number, b: number): GnumarusCs {
  const cusp = findCusp(a, b);
  const cMax = findGamutIntersection(a, b, l, 1, l, cusp);
  const stMax = cuspToST(cusp);
  const k = cMax / Math.max(Math.min(l * stMax.s, (1 - l) * stMax.t), 1e-12);
  const stMid = getSTMid(a, b);
  const ca = l * stMid.s;
  const cb = (1 - l) * stMid.t;
  const cMid =
    (0.9 *
      k *
      Math.sqrt(
        Math.sqrt(1 / (1 / (ca * ca * ca * ca + 1e-12) + 1 / (cb * cb * cb * cb + 1e-12))),
      )) ||
    0;
  const c0a = l * 0.4;
  const c0b = (1 - l) * 0.8;
  const c0 = Math.sqrt(1 / (1 / (c0a * c0a + 1e-12) + 1 / (c0b * c0b + 1e-12)));
  return { c0, cMid, cMax };
}

export interface GnumarusOkhsl {
  h: number;
  s: number;
  l: number;
}

export interface GnumarusOkhsv {
  h: number;
  s: number;
  v: number;
}

export function linearSrgbToOkhsl(r: number, g: number, b: number): GnumarusOkhsl {
  const lab = linearSrgbToOklab(clamp(r, 0, 1), clamp(g, 0, 1), clamp(b, 0, 1));
  const c = Math.sqrt(lab.a * lab.a + lab.b * lab.b);
  if (c < 1e-6) {
    return { h: 0, s: 0, l: oklabToe(clamp(lab.l, 0, 1)) };
  }
  const a_ = lab.a / c;
  const b_ = lab.b / c;
  const l = lab.l;
  let h = 0.5 + (0.5 * Math.atan2(-lab.b, -lab.a)) / Math.PI;
  if (!Number.isFinite(h)) {
    h = 0;
  }
  h = ((h % 1) + 1) % 1;
  const cs = getCs(l, a_, b_);
  const mid = 0.8;
  const midInv = 1.25;
  let s: number;
  if (c < cs.cMid) {
    const k1 = mid * cs.c0;
    const k2 = 1 - k1 / Math.max(cs.cMid, 1e-12);
    const t = c / (k1 + k2 * c);
    s = t * mid;
  } else {
    const k0 = cs.cMid;
    const k1 = ((1 - mid) * cs.cMid * cs.cMid * midInv * midInv) / Math.max(cs.c0, 1e-12);
    const k2 = 1 - k1 / Math.max(cs.cMax - cs.cMid, 1e-12);
    const t = (c - k0) / (k1 + k2 * (c - k0));
    s = mid + (1 - mid) * t;
  }
  return { h: h * 360, s: clamp(s, 0, 1), l: oklabToe(clamp(l, 0, 1)) };
}

export function okhslToLinearSrgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  const hh = clampHue(h) / 360;
  const ss = clamp(s, 0, 1);
  const ll = clamp(l, 0, 1);
  if (ll >= 1 - 1e-9) {
    return { r: 1, g: 1, b: 1 };
  }
  if (ll <= 1e-9) {
    return { r: 0, g: 0, b: 0 };
  }
  const a_ = Math.cos(2 * Math.PI * hh);
  const b_ = Math.sin(2 * Math.PI * hh);
  const L = oklabToeInv(ll);
  const cs = getCs(L, a_, b_);
  const mid = 0.8;
  const midInv = 1.25;
  let c: number;
  if (ss < mid) {
    const t = midInv * ss;
    const k1 = mid * cs.c0;
    const k2 = 1 - k1 / Math.max(cs.cMid, 1e-12);
    c = (t * k1) / (1 - k2 * t);
  } else {
    const t = (ss - mid) / (1 - mid);
    const k0 = cs.cMid;
    const k1 = ((1 - mid) * cs.cMid * cs.cMid * midInv * midInv) / Math.max(cs.c0, 1e-12);
    const k2 = 1 - k1 / Math.max(cs.cMax - cs.cMid, 1e-12);
    c = k0 + (t * k1) / (1 - k2 * t);
  }
  return oklabToLinearSrgb({ l: L, a: c * a_, b: c * b_ });
}

export function linearSrgbToOkhsv(r: number, g: number, b: number): GnumarusOkhsv {
  const lab = linearSrgbToOklab(clamp(r, 0, 1), clamp(g, 0, 1), clamp(b, 0, 1));
  const c = Math.sqrt(lab.a * lab.a + lab.b * lab.b);
  const l = lab.l;
  if (c < 1e-6 || l < 1e-9) {
    if (l < 1e-9) {
      return { h: 0, s: 0, v: 0 };
    }
    return { h: 0, s: 0, v: oklabToe(clamp(l, 0, 1)) };
  }
  const a_ = lab.a / c;
  const b_ = lab.b / c;
  let h = 0.5 + (0.5 * Math.atan2(-lab.b, -lab.a)) / Math.PI;
  if (!Number.isFinite(h)) {
    h = 0;
  }
  h = ((h % 1) + 1) % 1;
  const cusp = findCusp(a_, b_);
  const stMax = cuspToST(cusp);
  const sMax = stMax.s;
  const tMax = stMax.t;
  const s0 = 0.5;
  const k = 1 - s0 / Math.max(sMax, 1e-12);
  const t = tMax / (c + l * tMax);
  const lV = t * l;
  const cV = t * c;
  if (lV < 1e-12) {
    return { h: h * 360, s: 0, v: 0 };
  }
  const lVt = oklabToeInv(lV);
  const cVt = (cV * lVt) / lV;
  const scaled = oklabToLinearSrgb({ l: lVt, a: a_ * cVt, b: b_ * cVt });
  const scaleL = Math.cbrt(1 / Math.max(Math.max(scaled.r, scaled.g), Math.max(scaled.b, 1e-12)));
  const lAdj = l / scaleL;
  const lToe = oklabToe(clamp(lAdj, 0, 1));
  const v = lToe / lV;
  const s = ((s0 + tMax) * cV) / (tMax * s0 + tMax * k * cV);
  return { h: h * 360, s: clamp(s, 0, 1), v: clamp(v, 0, 1) };
}

export function okhsvToLinearSrgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  const hh = clampHue(h) / 360;
  const ss = clamp(s, 0, 1);
  const vv = clamp(v, 0, 1);
  if (vv <= 1e-9) {
    return { r: 0, g: 0, b: 0 };
  }
  const a_ = Math.cos(2 * Math.PI * hh);
  const b_ = Math.sin(2 * Math.PI * hh);
  const cusp = findCusp(a_, b_);
  const stMax = cuspToST(cusp);
  const sMax = stMax.s;
  const tMax = stMax.t;
  const s0 = 0.5;
  const k = 1 - s0 / Math.max(sMax, 1e-12);
  const lV = 1 - (ss * s0) / (s0 + tMax - tMax * k * ss);
  const cV = (ss * tMax * s0) / (s0 + tMax - tMax * k * ss);
  const lVt = oklabToeInv(lV);
  const cVt = (cV * lVt) / Math.max(lV, 1e-12);
  const scaled = oklabToLinearSrgb({ l: lVt, a: a_ * cVt, b: b_ * cVt });
  const scaleL = Math.cbrt(1 / Math.max(Math.max(scaled.r, scaled.g), Math.max(scaled.b, 1e-12)));
  const lNew = oklabToeInv(vv * lV);
  const chroma = (cV * lNew) / Math.max(lV, 1e-12);
  return oklabToLinearSrgb({ l: lNew * scaleL, a: chroma * a_ * scaleL, b: chroma * b_ * scaleL });
}

/* ------------------------------------------------------------------ */
/* ARD: cylindrical coordinates around the RGB cube main diagonal.     */
/* A = angle around the diagonal (like hue), R = percentage of the     */
/* distance from the diagonal to the gamut edge in that direction       */
/* (like saturation + gain), D = position along the black-white         */
/* diagonal (like base value/lightness).                                */
/* ------------------------------------------------------------------ */

const ARD_U = [1 / Math.SQRT2, -1 / Math.SQRT2, 0];
const ARD_V = [1 / Math.sqrt(6), 1 / Math.sqrt(6), -2 / Math.sqrt(6)];

function ardMaxRadius(d: number, dx: number, dy: number, dz: number): number {
  let max = Number.POSITIVE_INFINITY;
  const comps: Array<[number, number]> = [
    [d, dx],
    [d, dy],
    [d, dz],
  ];
  for (const [center, dir] of comps) {
    if (dir > 1e-12) {
      max = Math.min(max, (1 - center) / dir);
    } else if (dir < -1e-12) {
      max = Math.min(max, (0 - center) / dir);
    }
  }
  if (!Number.isFinite(max) || max < 0) {
    return 0;
  }
  return max;
}

export interface GnumarusArd {
  a: number;
  r: number;
  d: number;
}

export function rgb01ToArd(r: number, g: number, b: number): GnumarusArd {
  const d = (clamp(r, 0, 1) + clamp(g, 0, 1) + clamp(b, 0, 1)) / 3;
  const px = clamp(r, 0, 1) - d;
  const py = clamp(g, 0, 1) - d;
  const pz = clamp(b, 0, 1) - d;
  const ru = px * ARD_U[0]! + py * ARD_U[1]! + pz * ARD_U[2]!;
  const rv = px * ARD_V[0]! + py * ARD_V[1]! + pz * ARD_V[2]!;
  const mag = Math.sqrt(ru * ru + rv * rv);
  if (mag < 1e-9) {
    return { a: 0, r: 0, d };
  }
  const angle = ((Math.atan2(rv, ru) * 180) / Math.PI + 360) % 360;
  const len = Math.sqrt(ru * ru + rv * rv);
  const dx = (ru / len) * ARD_U[0]! + (rv / len) * ARD_V[0]!;
  const dy = (ru / len) * ARD_U[1]! + (rv / len) * ARD_V[1]!;
  const dz = (ru / len) * ARD_U[2]! + (rv / len) * ARD_V[2]!;
  const maxR = ardMaxRadius(d, dx, dy, dz);
  const ratio = maxR > 1e-12 ? clamp(mag / maxR, 0, 1) : 0;
  return { a: angle, r: ratio, d };
}

export function ardToRgb01(a: number, r: number, d: number): { r: number; g: number; b: number } {
  const dd = clamp(d, 0, 1);
  const ratio = clamp(r, 0, 1);
  const rad = (clampHue(a) * Math.PI) / 180;
  const ca = Math.cos(rad);
  const sa = Math.sin(rad);
  const dx = ca * ARD_U[0]! + sa * ARD_V[0]!;
  const dy = ca * ARD_U[1]! + sa * ARD_V[1]!;
  const dz = ca * ARD_U[2]! + sa * ARD_V[2]!;
  const maxR = ardMaxRadius(dd, dx, dy, dz);
  const m = ratio * maxR;
  return {
    r: clamp(dd + m * dx, 0, 1),
    g: clamp(dd + m * dy, 0, 1),
    b: clamp(dd + m * dz, 0, 1),
  };
}

/* ------------------------------------------------------------------ */
/* YPbPr: full-range BT.601 component video on gamma-encoded sRGB.    */
/* ------------------------------------------------------------------ */

export interface GnumarusYpbpr {
  y: number;
  pb: number;
  pr: number;
}

export function rgbToYpbpr(r: number, g: number, b: number): GnumarusYpbpr {
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  return { y, pb: (b - y) / 1.772, pr: (r - y) / 1.402 };
}

export function ypbprToRgb(y: number, pb: number, pr: number): { r: number; g: number; b: number } {
  const r = y + 1.402 * pr;
  const b = y + 1.772 * pb;
  const g = (y - 0.299 * r - 0.114 * b) / 0.587;
  return { r, g, b };
}

/* ------------------------------------------------------------------ */
/* Model <-> sRGB bytes in display units.                              */
/* ------------------------------------------------------------------ */

/** Convert unquantized sRGB channels (0..1) to display-unit model axes. */
export function rgb01ToModelAxes(color: GnumarusRgb01, alpha: number, model: GnumarusColorModelId): number[] {
  const r = clamp(color.r, 0, 1);
  const g = clamp(color.g, 0, 1);
  const b = clamp(color.b, 0, 1);
  const a = clampByte(alpha);
  switch (model) {
    case "rgb":
      return [clampByte(r * 255), clampByte(g * 255), clampByte(b * 255), a];
    case "cmyk": {
      const cmyk = rgb01ToCmyk(r, g, b);
      return [cmyk.c * 100, cmyk.m * 100, cmyk.y * 100, cmyk.k * 100, a];
    }
    case "hsv": {
      const hsv = rgb01ToHsv(r, g, b);
      return [hsv.h, hsv.s * 100, hsv.v * 100, a];
    }
    case "hsl": {
      const hsl = rgb01ToHsl(r, g, b);
      return [hsl.h, hsl.s * 100, hsl.l * 100, a];
    }
    case "okhsl": {
      const lin = { r: srgb01ToLinear(r), g: srgb01ToLinear(g), b: srgb01ToLinear(b) };
      const ok = linearSrgbToOkhsl(lin.r, lin.g, lin.b);
      return [clampHue(ok.h), clampPercent(ok.s * 100), clampPercent(ok.l * 100), a];
    }
    case "okhsv": {
      const lin = { r: srgb01ToLinear(r), g: srgb01ToLinear(g), b: srgb01ToLinear(b) };
      const ok = linearSrgbToOkhsv(lin.r, lin.g, lin.b);
      return [clampHue(ok.h), clampPercent(ok.s * 100), clampPercent(ok.v * 100), a];
    }
    case "ard": {
      const ard = rgb01ToArd(r, g, b);
      return [clampHue(ard.a), clamp(ard.r * 255, 0, 255), clamp(ard.d * 360, 0, 360), a];
    }
    case "lab": {
      const lin = { r: srgb01ToLinear(r), g: srgb01ToLinear(g), b: srgb01ToLinear(b) };
      const lab = linearSrgbToCielab(lin.r, lin.g, lin.b);
      return [clamp(lab.l, 0, 100), clamp(lab.a, -128, 128), clamp(lab.b, -128, 128), a];
    }
    case "lch": {
      const lin = { r: srgb01ToLinear(r), g: srgb01ToLinear(g), b: srgb01ToLinear(b) };
      const lch = linearSrgbToCielch(lin.r, lin.g, lin.b);
      return [clamp(lch.l, 0, 100), clamp(lch.c, 0, 181), clampHue(lch.h), a];
    }
    case "oklab": {
      const lin = { r: srgb01ToLinear(r), g: srgb01ToLinear(g), b: srgb01ToLinear(b) };
      const ok = linearSrgbToOklab(lin.r, lin.g, lin.b);
      return [clamp(ok.l, 0, 1), clamp(ok.a, -0.4, 0.4), clamp(ok.b, -0.4, 0.4), a];
    }
    case "oklch": {
      const lin = { r: srgb01ToLinear(r), g: srgb01ToLinear(g), b: srgb01ToLinear(b) };
      const ok = linearSrgbToOklch(lin.r, lin.g, lin.b);
      return [clamp(ok.l, 0, 1), clamp(ok.c, 0, 0.566), clampHue(ok.h), a];
    }
    case "ypbpr": {
      const ypbpr = rgbToYpbpr(r, g, b);
      return [clamp(ypbpr.y, 0, 1), clamp(ypbpr.pb, -0.5, 0.5), clamp(ypbpr.pr, -0.5, 0.5), a];
    }
    case "hwb": {
      const hwb = rgb01ToHwb(r, g, b);
      return [clampHue(hwb.h), clampPercent(hwb.w * 100), clampPercent(hwb.b * 100), a];
    }
  }
}

/** Convert bytes to display-unit axis values for a model. */
export function rgbBytesToModelAxes(color: GnumarusRgbaBytes, model: GnumarusColorModelId): number[] {
  const r = clamp(color.r, 0, 255) / 255;
  const g = clamp(color.g, 0, 255) / 255;
  const b = clamp(color.b, 0, 255) / 255;
  switch (model) {
    case "rgb":
      return [color.r, color.g, color.b, clampByte(color.a)];
    case "cmyk": {
      const cmyk = rgb01ToCmyk(r, g, b);
      return [cmyk.c * 100, cmyk.m * 100, cmyk.y * 100, cmyk.k * 100, clampByte(color.a)];
    }
    case "hsv": {
      const hsv = rgb01ToHsv(r, g, b);
      return [hsv.h, hsv.s * 100, hsv.v * 100, clampByte(color.a)];
    }
    case "hsl": {
      const hsl = rgb01ToHsl(r, g, b);
      return [hsl.h, hsl.s * 100, hsl.l * 100, clampByte(color.a)];
    }
    case "okhsl": {
      const lin = { r: srgbByteToLinear(color.r), g: srgbByteToLinear(color.g), b: srgbByteToLinear(color.b) };
      const ok = linearSrgbToOkhsl(lin.r, lin.g, lin.b);
      return [clampHue(ok.h), clampPercent(ok.s * 100), clampPercent(ok.l * 100), clampByte(color.a)];
    }
    case "okhsv": {
      const lin = { r: srgbByteToLinear(color.r), g: srgbByteToLinear(color.g), b: srgbByteToLinear(color.b) };
      const ok = linearSrgbToOkhsv(lin.r, lin.g, lin.b);
      return [clampHue(ok.h), clampPercent(ok.s * 100), clampPercent(ok.v * 100), clampByte(color.a)];
    }
    case "ard": {
      const ard = rgb01ToArd(r, g, b);
      return [clampHue(ard.a), clamp(ard.r * 255, 0, 255), clamp(ard.d * 360, 0, 360), clampByte(color.a)];
    }
    case "lab": {
      const lin = { r: srgbByteToLinear(color.r), g: srgbByteToLinear(color.g), b: srgbByteToLinear(color.b) };
      const lab = linearSrgbToCielab(lin.r, lin.g, lin.b);
      return [clamp(lab.l, 0, 100), clamp(lab.a, -128, 128), clamp(lab.b, -128, 128), clampByte(color.a)];
    }
    case "lch": {
      const lin = { r: srgbByteToLinear(color.r), g: srgbByteToLinear(color.g), b: srgbByteToLinear(color.b) };
      const lch = linearSrgbToCielch(lin.r, lin.g, lin.b);
      return [clamp(lch.l, 0, 100), clamp(lch.c, 0, 181), clampHue(lch.h), clampByte(color.a)];
    }
    case "oklab": {
      const lin = { r: srgbByteToLinear(color.r), g: srgbByteToLinear(color.g), b: srgbByteToLinear(color.b) };
      const ok = linearSrgbToOklab(lin.r, lin.g, lin.b);
      return [clamp(ok.l, 0, 1), clamp(ok.a, -0.4, 0.4), clamp(ok.b, -0.4, 0.4), clampByte(color.a)];
    }
    case "oklch": {
      const lin = { r: srgbByteToLinear(color.r), g: srgbByteToLinear(color.g), b: srgbByteToLinear(color.b) };
      const ok = linearSrgbToOklch(lin.r, lin.g, lin.b);
      return [clamp(ok.l, 0, 1), clamp(ok.c, 0, 0.566), clampHue(ok.h), clampByte(color.a)];
    }
    case "ypbpr": {
      const ypbpr = rgbToYpbpr(clamp(color.r, 0, 255) / 255, clamp(color.g, 0, 255) / 255, clamp(color.b, 0, 255) / 255);
      return [clamp(ypbpr.y, 0, 1), clamp(ypbpr.pb, -0.5, 0.5), clamp(ypbpr.pr, -0.5, 0.5), clampByte(color.a)];
    }
    case "hwb": {
      const hwb = rgb01ToHwb(r, g, b);
      return [clampHue(hwb.h), clampPercent(hwb.w * 100), clampPercent(hwb.b * 100), clampByte(color.a)];
    }
  }
}

function clampDisplayValues(model: GnumarusColorModelId, values: number[]): number[] {
  const def = getColorModelDef(model);
  return def.axes.map((axis, index) => {
    const raw = values[index] ?? axis.min;
    if (axis.unit === "degrees") {
      return clampHue(raw);
    }
    if (axis.unit === "byte") {
      return clampByte(raw);
    }
    return clamp(raw, axis.min, axis.max);
  });
}

/** Convert display-unit axis values back to unquantized sRGB channels (0..1). */
export function modelAxesToRgb01(model: GnumarusColorModelId, values: number[]): GnumarusRgb01 {
  const v = clampDisplayValues(model, values);
  let rgb: GnumarusRgb01;
  switch (model) {
    case "rgb":
      rgb = { r: (v[0] ?? 0) / 255, g: (v[1] ?? 0) / 255, b: (v[2] ?? 0) / 255 };
      break;
    case "cmyk":
      rgb = cmykToRgb01((v[0] ?? 0) / 100, (v[1] ?? 0) / 100, (v[2] ?? 0) / 100, (v[3] ?? 0) / 100);
      break;
    case "hsv":
      rgb = hsvToRgb01(v[0] ?? 0, (v[1] ?? 0) / 100, (v[2] ?? 0) / 100);
      break;
    case "hsl":
      rgb = hslToRgb01(v[0] ?? 0, (v[1] ?? 0) / 100, (v[2] ?? 0) / 100);
      break;
    case "okhsl": {
      const lin = okhslToLinearSrgb(v[0] ?? 0, (v[1] ?? 0) / 100, (v[2] ?? 0) / 100);
      rgb = { r: linearToSrgb01(lin.r), g: linearToSrgb01(lin.g), b: linearToSrgb01(lin.b) };
      break;
    }
    case "okhsv": {
      const lin = okhsvToLinearSrgb(v[0] ?? 0, (v[1] ?? 0) / 100, (v[2] ?? 0) / 100);
      rgb = { r: linearToSrgb01(lin.r), g: linearToSrgb01(lin.g), b: linearToSrgb01(lin.b) };
      break;
    }
    case "ard":
      rgb = ardToRgb01(v[0] ?? 0, (v[1] ?? 0) / 255, (v[2] ?? 0) / 360);
      break;
    case "lab": {
      const lin = cielabToLinearSrgb(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0);
      rgb = { r: linearToSrgb01(lin.r), g: linearToSrgb01(lin.g), b: linearToSrgb01(lin.b) };
      break;
    }
    case "lch": {
      const lin = cielchToLinearSrgb(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0);
      rgb = { r: linearToSrgb01(lin.r), g: linearToSrgb01(lin.g), b: linearToSrgb01(lin.b) };
      break;
    }
    case "oklab": {
      const lin = oklabToLinearSrgb({ l: v[0] ?? 0, a: v[1] ?? 0, b: v[2] ?? 0 });
      rgb = { r: linearToSrgb01(lin.r), g: linearToSrgb01(lin.g), b: linearToSrgb01(lin.b) };
      break;
    }
    case "oklch": {
      const lin = oklchToLinearSrgb(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0);
      rgb = { r: linearToSrgb01(lin.r), g: linearToSrgb01(lin.g), b: linearToSrgb01(lin.b) };
      break;
    }
    case "ypbpr":
      rgb = ypbprToRgb(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0);
      break;
    case "hwb":
      rgb = hwbToRgb01(v[0] ?? 0, (v[1] ?? 0) / 100, (v[2] ?? 0) / 100);
      break;
  }
  return clampRgb01(rgb);
}

/** Convert display-unit axis values back to sRGB bytes (alpha handled separately). */
export function modelAxesToRgbBytes(model: GnumarusColorModelId, values: number[]): { r: number; g: number; b: number } {
  const rgb = modelAxesToRgb01(model, values);
  return {
    r: clampByte(rgb.r * 255),
    g: clampByte(rgb.g * 255),
    b: clampByte(rgb.b * 255),
  };
}

/** Read the Alpha axis value of any model (all models carry alpha). */
export function modelAlphaFromValues(model: GnumarusColorModelId, values: number[], fallback = 255): number {
  const def = getColorModelDef(model);
  const index = def.axes.findIndex((axis) => axis.label === "Alpha");
  if (index < 0) {
    return clampByte(fallback);
  }
  const raw = values[index];
  return typeof raw === "number" && Number.isFinite(raw) ? clampByte(raw) : clampByte(fallback);
}

/**
 * Build a CSS gradient for one axis by sampling its range while holding the
 * other axes fixed. Returns `linear-gradient(...)` with hard stops.
 */
export function modelAxisGradientCss(model: GnumarusColorModelId, axisIndex: number, currentValues: number[], stops = 11): string {
  const def = getColorModelDef(model);
  const axis = def.axes[axisIndex];
  if (axis === undefined) {
    return "linear-gradient(to right, #000000, #ffffff)";
  }
  const count = Math.max(2, Math.floor(stops));
  const parts: string[] = [];
  const isAlpha = axis.label === "Alpha";
  // Alpha is orthogonal to every model: hold the current color, fade its opacity.
  const alphaBase = isAlpha ? modelAxesToRgbBytes(model, currentValues) : null;
  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0 : i / (count - 1);
    const sample = [...currentValues];
    sample[axisIndex] = axis.min + t * (axis.max - axis.min);
    const percent = Math.round(t * 1000) / 10;
    if (isAlpha && alphaBase !== null) {
      const alpha = Math.round((axis.min + t * (axis.max - axis.min)) * 10) / 10 / 255;
      parts.push(`rgba(${alphaBase.r}, ${alphaBase.g}, ${alphaBase.b}, ${Math.min(1, Math.max(0, alpha))}) ${percent}%`);
      continue;
    }
    const rgb = modelAxesToRgbBytes(model, sample);
    parts.push(`rgb(${rgb.r}, ${rgb.g}, ${rgb.b}) ${percent}%`);
  }
  return `linear-gradient(to right, ${parts.join(", ")})`;
}

/** Black below which the picker switches out instead of converting (bytes). */
const BLACK_SWITCH_CUTOFF = 1;

/** True for black in every channel (the degenerate point of every model). */
export function isSwitchableBlack(color: GnumarusRgbaBytes): boolean {
  return color.r < BLACK_SWITCH_CUTOFF && color.g < BLACK_SWITCH_CUTOFF && color.b < BLACK_SWITCH_CUTOFF;
}

/**
 * Display-unit axis values that switch out of black when changing to the
 * given model: vivid, opinionated starting points instead of the degenerate
 * all-zero conversion. `hue` seeds the hue axes the spec leaves untouched
 * (the picker's tracked hue); alpha is always preserved. Null for models
 * without a switch (rgb/cmyk) or for non-black colors.
 */
export function blackSwitchModelValues(
  model: GnumarusColorModelId,
  color: GnumarusRgbaBytes,
  hue: number,
): number[] | null {
  if (!isSwitchableBlack(color)) {
    return null;
  }
  const alpha = clampByte(color.a);
  switch (model) {
    case "hsl":
      return [clampHue(hue), 100, 50, alpha];
    case "okhsl":
      return [29.2, 100, 56.8, alpha];
    case "hsv":
      return [clampHue(hue), 100, 100, alpha];
    case "okhsv":
      return [29.2, 100, 100, alpha];
    case "ard":
      return [30, 255, 120, alpha];
    case "lab":
      return [53.2, 80.1, 67.2, alpha];
    case "lch":
      return [53.2, 104.6, 40, alpha];
    case "oklab":
      return [0.628, 0.225, 0.126, alpha];
    case "oklch":
      return [0.628, 0.258, 29.2, alpha];
    case "ypbpr":
      return [0.299, -0.169, 0.5, alpha];
    case "hwb":
      return [0, 0, 0, alpha];
    default:
      return null;
  }
}

/** Round display values to their axis precision (used when committing manual input). */
export function normalizeModelValues(model: GnumarusColorModelId, values: number[]): number[] {
  const def = getColorModelDef(model);
  return def.axes.map((axis, index) => {
    const raw = values[index] ?? axis.min;
    if (axis.unit === "degrees") {
      const rounded = Math.round(clampHue(raw) * 10) / 10;
      return rounded >= 360 ? 0 : rounded;
    }
    if (axis.unit === "byte") {
      return clampByte(raw);
    }
    const factor = 10 ** axis.decimals;
    const rounded = Math.round(clamp(raw, axis.min, axis.max) * factor) / factor;
    return clamp(rounded, axis.min, axis.max);
  });
}

/* ------------------------------------------------------------------ */
/* Image palette panel: default procedural palette, raster import with */
/* proximity reduction, and hue/saturation/brightness/lightness sort.  */
/* ------------------------------------------------------------------ */

/**
 * One palette color with its source channels (alpha is always dropped)
 * and its pixel count (1 for procedural colors, area share for images).
 */
export interface GnumarusPaletteEntry {
  hex: string;
  r: number;
  g: number;
  b: number;
  count: number;
}

/**
 * Default palette: 120 fixed colors sampled from the reference 12x10
 * swatch sheet (row-major: grayscale ramp first, then hue ramps getting
 * lighter downward). Order is the sheet order.
 */
const DEFAULT_PALETTE_HEX = [
  "#ffffff", "#eaebeb", "#d5d6d6", "#c2c2c3", "#adadad", "#999999", "#858685", "#6f7070", "#5c5c5d", "#474748", "#323233", "#000000",
  "#00374b", "#001c57", "#13053b", "#2f053e", "#3c071b", "#5c0602", "#591d01", "#583301", "#563e00", "#656100", "#4f5505", "#263d10",
  "#014d66", "#01307c", "#1b0a51", "#450c5a", "#531028", "#841100", "#7c2900", "#7a4a01", "#795802", "#8d8601", "#6f770a", "#38571a",
  "#026e8f", "#0141aa", "#2d0978", "#5f187b", "#791a3c", "#b51901", "#ae3f01", "#aa6900", "#a57b02", "#c4bb04", "#9ba510", "#4e7927",
  "#058cb5", "#0056d7", "#371a94", "#7a229e", "#992450", "#e22500", "#da5100", "#d48204", "#d19d00", "#f6ed07", "#c3d117", "#669d38",
  "#00a0d9", "#0261fd", "#4d21b2", "#992bbe", "#b82c5d", "#fe4016", "#fd6a00", "#feab06", "#fcc604", "#fffb40", "#d9ec39", "#77bb40",
  "#02c6fc", "#3b88fd", "#5f30eb", "#be37f3", "#e43c7a", "#fe6251", "#fe8649", "#ffb43f", "#fecb3e", "#fdf76c", "#e4ef65", "#97d45f",
  "#53d6fc", "#73a7ff", "#854ffc", "#d257fe", "#ef719f", "#fe8c82", "#fea47c", "#ffc877", "#ffd978", "#fef993", "#ebf28e", "#b2dd8b",
  "#93e3fe", "#a7c6ff", "#b18cfe", "#e192fe", "#f4a4c2", "#feb5af", "#fec4ab", "#fed9a8", "#fee4a8", "#fffcb8", "#f2f7b7", "#cde8b6",
  "#cbf0ff", "#d3e3ff", "#d9c9fe", "#eecafe", "#f9d3e1", "#fedbd7", "#fee3d6", "#feecd4", "#fff2d5", "#fefbdc", "#f6fadb", "#e0eed5",
];

export function defaultHslPalette(): GnumarusPaletteEntry[] {
  return DEFAULT_PALETTE_HEX.map((hex) => {
    const r = Number.parseInt(hex.slice(1, 3), 16);
    const g = Number.parseInt(hex.slice(3, 5), 16);
    const b = Number.parseInt(hex.slice(5, 7), 16);
    return { hex, r, g, b, count: 1 };
  });
}

/**
 * Collect the unique RGB colors of raw RGBA pixels, dropping the alpha
 * channel. Order is first appearance.
 */
export function imagePixelsToPaletteEntries(pixels: Uint8ClampedArray): GnumarusPaletteEntry[] {
  const counts = new Map<number, { entry: GnumarusPaletteEntry; count: number }>();
  const order: number[] = [];
  for (let i = 0; i + 3 < pixels.length + 1; i += 4) {
    const alpha = pixels[i + 3] as number;
    if (alpha === 0) {
      continue;
    }
    const r = pixels[i] as number;
    const g = pixels[i + 1] as number;
    const b = pixels[i + 2] as number;
    const key = (r << 16) | (g << 8) | b;
    const slot = counts.get(key);
    if (slot === undefined) {
      counts.set(key, {
        entry: { hex: rgbaBytesToHex({ r, g, b, a: 255 }), r, g, b, count: 1 },
        count: 1,
      });
      order.push(key);
    } else {
      slot.count += 1;
      slot.entry.count += 1;
    }
  }
  return order.map((key) => (counts.get(key) as { entry: GnumarusPaletteEntry }).entry);
}

/** Maximum colors of a reduced image palette (256). */
export const GNUMARUS_PALETTE_MAX_COLORS = 256;

interface GnumarusPaletteBox {
  entries: GnumarusPaletteEntry[];
  count: number;
}

/**
 * Reduce a color list to at most `maxColors` with median-cut quantization
 * by proximity: repeatedly split the box with the largest count x channel
 * range at the median (by cumulative pixel count), then average each box
 * weighted by count. Deterministic for stable input order.
 */
export function reducePaletteMedianCut(
  entries: GnumarusPaletteEntry[],
  maxColors: number = GNUMARUS_PALETTE_MAX_COLORS,
): GnumarusPaletteEntry[] {
  const items = entries.map((entry) => ({ entry, count: entry.count }));
  if (items.length <= maxColors) {
    return entries.map((entry) => ({ ...entry }));
  }
  const boxes: GnumarusPaletteBox[] = [
    { entries: items.map((item) => item.entry), count: items.reduce((sum, item) => sum + item.count, 0) },
  ];
  // Keep per-color counts aligned with the boxes for median splits.
  const boxCounts: number[][] = [items.map((item) => item.count)];
  while (boxes.length < maxColors) {
    let pick = -1;
    let pickScore = -1;
    for (let i = 0; i < boxes.length; i += 1) {
      const box = boxes[i];
      if (box === undefined || box.entries.length < 2) {
        continue;
      }
      let minR = 255;
      let maxR = 0;
      let minG = 255;
      let maxG = 0;
      let minB = 255;
      let maxB = 0;
      for (const entry of box.entries) {
        if (entry.r < minR) minR = entry.r;
        if (entry.r > maxR) maxR = entry.r;
        if (entry.g < minG) minG = entry.g;
        if (entry.g > maxG) maxG = entry.g;
        if (entry.b < minB) minB = entry.b;
        if (entry.b > maxB) maxB = entry.b;
      }
      const range = Math.max(maxR - minR, maxG - minG, maxB - minB);
      const score = box.count * (range + 1);
      if (score > pickScore) {
        pickScore = score;
        pick = i;
      }
    }
    if (pick < 0) {
      break;
    }
    const box = boxes[pick] as GnumarusPaletteBox;
    const counts = boxCounts[pick] as number[];
    let minR = 255;
    let maxR = 0;
    let minG = 255;
    let maxG = 0;
    let minB = 255;
    let maxB = 0;
    for (const entry of box.entries) {
      if (entry.r < minR) minR = entry.r;
      if (entry.r > maxR) maxR = entry.r;
      if (entry.g < minG) minG = entry.g;
      if (entry.g > maxG) maxG = entry.g;
      if (entry.b < minB) minB = entry.b;
      if (entry.b > maxB) maxB = entry.b;
    }
    const ranges = [
      { channel: 0, span: maxR - minR },
      { channel: 1, span: maxG - minG },
      { channel: 2, span: maxB - minB },
    ];
    ranges.sort((a, b) => b.span - a.span || a.channel - b.channel);
    const channel = ranges[0]?.channel ?? 0;
    const order = box.entries
      .map((entry, index) => ({ entry, count: counts[index] ?? 1, index }))
      .sort((a, b) => {
        const av = channel === 0 ? a.entry.r : channel === 1 ? a.entry.g : a.entry.b;
        const bv = channel === 0 ? b.entry.r : channel === 1 ? b.entry.g : b.entry.b;
        return av - bv || a.index - b.index;
      });
    const half = box.count / 2;
    let running = 0;
    let cut = 1;
    for (let i = 0; i < order.length - 1; i += 1) {
      running += order[i]?.count ?? 0;
      if (running >= half) {
        cut = i + 1;
        break;
      }
    }
    const lower = order.slice(0, cut);
    const upper = order.slice(cut);
    if (lower.length === 0 || upper.length === 0) {
      break;
    }
    const lowerCount = lower.reduce((sum, item) => sum + item.count, 0);
    boxes[pick] = {
      entries: lower.map((item) => item.entry),
      count: lowerCount,
    };
    boxCounts[pick] = lower.map((item) => item.count);
    boxes.push({
      entries: upper.map((item) => item.entry),
      count: box.count - lowerCount,
    });
    boxCounts.push(upper.map((item) => item.count));
  }
  return boxes.map((box) => {
    let r = 0;
    let g = 0;
    let b = 0;
    let total = 0;
    const idx = boxes.indexOf(box);
    const counts = boxCounts[idx] ?? [];
    box.entries.forEach((entry, i) => {
      const count = counts[i] ?? 1;
      r += entry.r * count;
      g += entry.g * count;
      b += entry.b * count;
      total += count;
    });
    const n = Math.max(1, total);
    const ar = Math.round(r / n);
    const ag = Math.round(g / n);
    const ab = Math.round(b / n);
    return { hex: rgbaBytesToHex({ r: ar, g: ag, b: ab, a: 255 }), r: ar, g: ag, b: ab, count: n };
  });
}

/** Sort criterion for the image palette panel. */
export type GnumarusPaletteSortKey = "hue" | "saturation" | "brightness" | "lightness";

/** Relative luminance (Rec. 709) used as perceptual lightness for sorting. */
export function paletteEntryLightness(entry: { r: number; g: number; b: number }): number {
  const lin = (byte: number): number => {
    const v = srgbByteToLinear(byte);
    return Number.isFinite(v) ? v : 0;
  };
  return 0.2126 * lin(entry.r) + 0.7152 * lin(entry.g) + 0.0722 * lin(entry.b);
}

/**
 * Sort palette entries by one criterion, ascending or descending.
 * Hue comes from HSL, saturation from perceptual OKHSL, brightness is
 * the channel sum, and lightness is perceptual (Rec. 709 luma).
 * Ties keep the input order (stable).
 */
export function sortPaletteEntries(
  entries: GnumarusPaletteEntry[],
  key: GnumarusPaletteSortKey,
  descending: boolean,
): GnumarusPaletteEntry[] {
  const scored = entries.map((entry, index) => {
    let score: number;
    if (key === "brightness") {
      score = entry.r + entry.g + entry.b;
    } else if (key === "lightness") {
      score = paletteEntryLightness(entry);
    } else if (key === "hue") {
      score = rgb01ToHsl(entry.r / 255, entry.g / 255, entry.b / 255).h;
    } else {
      score = linearSrgbToOkhsl(
        srgbByteToLinear(entry.r),
        srgbByteToLinear(entry.g),
        srgbByteToLinear(entry.b),
      ).s;
    }
    return { entry, score, index };
  });
  scored.sort((a, b) => {
    if (a.score !== b.score) {
      return descending ? b.score - a.score : a.score - b.score;
    }
    return a.index - b.index;
  });
  return scored.map((item) => ({ ...item.entry }));
}
