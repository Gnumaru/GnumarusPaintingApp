/**
 * Raw HDRI support (Radiance .hdr / OpenEXR .exr): project metadata,
 * headless decode through the existing three.js loaders into a bounded
 * linear preview cache, and CPU tone mapping for display/thumbnails.
 * Raw bytes are always preserved verbatim in the project's `hdri/` folder.
 */
import { clampHue } from "../color/GnumarusColorModels";

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, value));
}

export type GnumarusHdriExtension = "hdr" | "exr";

export const GNUMARUS_HDRI_EXTENSIONS: readonly GnumarusHdriExtension[] = ["hdr", "exr"];

/** Lowercase HDRI extension of a file name, or null when unsupported. */
export function parseHdriExtension(fileName: string): GnumarusHdriExtension | null {
  const lower = fileName.toLowerCase();
  const dot = lower.lastIndexOf(".");
  if (dot < 0) {
    return null;
  }
  const ext = lower.slice(dot + 1);
  return ext === "hdr" || ext === "exr" ? ext : null;
}

/** True when bytes start with the signature of the requested HDRI format. */
export function isHdriSignature(bytes: Uint8Array, ext: GnumarusHdriExtension): boolean {
  if (!(bytes instanceof Uint8Array)) {
    return false;
  }
  if (ext === "hdr") {
    return bytes.length >= 2 && bytes[0] === 0x23 && bytes[1] === 0x3f;
  }
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x76 &&
    bytes[1] === 0x2f &&
    bytes[2] === 0x31 &&
    bytes[3] === 0x01
  );
}

export const GNUMARUS_HDRI_OPERATORS = [
  "linear",
  "reinhard",
  "gamma",
  "logarithmic",
  "falsecolour",
  "aces",
] as const;

export type GnumarusHdriOperator = (typeof GNUMARUS_HDRI_OPERATORS)[number];

export function isHdriOperator(value: unknown): value is GnumarusHdriOperator {
  return typeof value === "string" && (GNUMARUS_HDRI_OPERATORS as readonly string[]).includes(value);
}

/** One HDRI tone-mapping configuration (asset-level, like 3D model view/lighting). */
export interface GnumarusHdriToneMapping {
  operator: GnumarusHdriOperator;
  /** Exposure in EV stops. */
  exposure: number;
  /** Extra power exponent applied before the display gamma (Gamma operator). */
  gamma: number;
  /** Photographic/Reinhard key (alpha). */
  reinhardKey: number;
  /** Photographic/Reinhard white point. */
  reinhardWhite: number;
  /** Logarithmic operator base. */
  logBase: number;
  /** Maximum luminance used by Logarithmic/False Colour. */
  maxLuminance: number;
}

export const GNUMARUS_HDRI_DEFAULT_TONE_MAPPING: Readonly<GnumarusHdriToneMapping> = {
  operator: "linear",
  exposure: 0,
  gamma: 1,
  reinhardKey: 0.5,
  reinhardWhite: 500,
  logBase: 2,
  maxLuminance: 1,
};

/** Image statistics used for tone-mapper defaults (computed while decoding). */
export interface GnumarusHdriStats {
  maxLuminance: number;
  logAverageLuminance: number;
}

/** Fresh mapping copy, optionally seeded with the image's luminance range. */
export function defaultHdriToneMapping(stats?: GnumarusHdriStats): GnumarusHdriToneMapping {
  const mapping = { ...GNUMARUS_HDRI_DEFAULT_TONE_MAPPING };
  if (stats !== undefined && Number.isFinite(stats.maxLuminance) && stats.maxLuminance > 0) {
    const white = Math.max(1, stats.maxLuminance);
    mapping.reinhardWhite = white;
    mapping.maxLuminance = white;
  }
  return mapping;
}

function finiteClamp(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === "number" && Number.isFinite(value) ? clamp(value, min, max) : fallback;
}

/** Lenient settings parse for project JSON; missing/invalid fields fall back to defaults. */
export function parseHdriToneMapping(value: unknown): GnumarusHdriToneMapping {
  if (typeof value !== "object" || value === null) {
    return { ...GNUMARUS_HDRI_DEFAULT_TONE_MAPPING };
  }
  const record = value as Record<string, unknown>;
  const d = GNUMARUS_HDRI_DEFAULT_TONE_MAPPING;
  return {
    operator: isHdriOperator(record["operator"]) ? record["operator"] : d.operator,
    exposure: finiteClamp(record["exposure"], d.exposure, -15, 15),
    gamma: finiteClamp(record["gamma"], d.gamma, 0.05, 8),
    reinhardKey: finiteClamp(record["reinhardKey"], d.reinhardKey, 0.001, 10),
    reinhardWhite: finiteClamp(record["reinhardWhite"], d.reinhardWhite, 0.001, 1e8),
    logBase: finiteClamp(record["logBase"], d.logBase, 1.0001, 100),
    maxLuminance: finiteClamp(record["maxLuminance"], d.maxLuminance, 0.000001, 1e8),
  };
}

/** Longest side of the cached/tone-mapped preview kept in memory. */
export const GNUMARUS_HDRI_PREVIEW_MAX_SIDE = 1024;
export const GNUMARUS_HDRI_MAX_SOURCE_DIMENSION = 16384;

/** Bounded preview raster size preserving the source aspect ratio. */
export function hdriPreviewSize(
  sourceWidth: number,
  sourceHeight: number,
): { width: number; height: number } {
  const width = Math.max(1, Math.floor(sourceWidth));
  const height = Math.max(1, Math.floor(sourceHeight));
  const longest = Math.max(width, height);
  if (longest <= GNUMARUS_HDRI_PREVIEW_MAX_SIDE) {
    return { width, height };
  }
  const scale = GNUMARUS_HDRI_PREVIEW_MAX_SIDE / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** Decoded linear-light HDRI preview plus its source dimensions and luminance statistics. */
export interface GnumarusDecodedHdri extends GnumarusHdriStats {
  /** Source file pixel dimensions. */
  sourceWidth: number;
  sourceHeight: number;
  /** Bounded preview dimensions (rows top-to-bottom). */
  width: number;
  height: number;
  /** Linear RGB triples, three floats per preview pixel. */
  rgb: Float32Array;
}

export interface GnumarusHdriRaster {
  width: number;
  height: number;
  buffer: Uint8ClampedArray;
}


function validateHdrStructure(bytes: Uint8Array): void {
  const limit = Math.min(bytes.length, 65536);
  let offset = 0;
  let formatOk = false;
  let dimensions: { width: number; height: number } | null = null;
  let sawBlank = false;
  const readLine = (): string | null => {
    if (offset >= limit) {
      return null;
    }
    const start = offset;
    while (offset < limit && bytes[offset] !== 0x0a) {
      offset += 1;
    }
    if (offset >= limit) {
      return null;
    }
    const line = new TextDecoder("latin1").decode(bytes.subarray(start, offset)).replace(/\r$/, "");
    offset += 1;
    return line;
  };
  while (offset < limit) {
    const line = readLine();
    if (line === null) {
      break;
    }
    if (line === "") {
      sawBlank = true;
      break;
    }
    if (line.startsWith("FORMAT=")) {
      formatOk = line.includes("32-bit_rle_rgbe") || line.includes("32-bit_rle_xyze");
    }
  }
  if (!sawBlank || !formatOk) {
    throw new Error("Invalid Radiance HDR header");
  }
  const dimensionsLine = readLine();
  if (dimensionsLine === null) {
    throw new Error("Missing Radiance HDR dimensions");
  }
  const match = /^-Y\s+(\d+)\s+\+X\s+(\d+)\s*$/.exec(dimensionsLine);
  if (match === null) {
    throw new Error("Invalid Radiance HDR dimensions");
  }
  const height = Number.parseInt(match[1] ?? "", 10);
  const width = Number.parseInt(match[2] ?? "", 10);
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width > GNUMARUS_HDRI_MAX_SOURCE_DIMENSION ||
    height > GNUMARUS_HDRI_MAX_SOURCE_DIMENSION
  ) {
    throw new Error("Unsupported Radiance HDR dimensions");
  }
  dimensions = { width, height };
  if (dimensions.width * dimensions.height > 0 && offset >= bytes.length) {
    throw new Error("Truncated Radiance HDR pixel data");
  }
}

function validateExrStructure(bytes: Uint8Array): void {
  if (bytes.length < 16 || !isHdriSignature(bytes, "exr")) {
    throw new Error("Invalid OpenEXR header");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const readU32 = (pos: number): number => {
    if (pos < 0 || pos + 4 > bytes.length) {
      throw new Error("Truncated OpenEXR header");
    }
    return view.getUint32(pos, true);
  };
  const readCString = (pos: { value: number }): string => {
    const start = pos.value;
    let end = start;
    const cap = Math.min(bytes.length, start + 256);
    while (end < cap && bytes[end] !== 0) {
      end += 1;
    }
    if (end >= cap || bytes[end] !== 0) {
      throw new Error("Invalid OpenEXR attribute name");
    }
    pos.value = end + 1;
    return new TextDecoder("latin1").decode(bytes.subarray(start, end));
  };
  const offset = { value: 8 };
  let sawHeader = false;
  while (offset.value < bytes.length) {
    if (bytes[offset.value] === 0) {
      offset.value += 1;
      if (sawHeader) {
        break;
      }
      continue;
    }
    sawHeader = true;
    const attrs = new Map<string, { type: string; start: number; size: number }>();
    while (true) {
      if (offset.value >= bytes.length) {
        throw new Error("Truncated OpenEXR header");
      }
      if (bytes[offset.value] === 0) {
        offset.value += 1;
        break;
      }
      const name = readCString(offset);
      const type = readCString(offset);
      const size = readU32(offset.value);
      offset.value += 4;
      if (size > bytes.length - offset.value) {
        throw new Error("Truncated OpenEXR attribute");
      }
      attrs.set(name, { type, start: offset.value, size });
      offset.value += size;
    }
    if (!attrs.has("channels") || !attrs.has("compression") || !attrs.has("dataWindow")) {
      throw new Error("Incomplete OpenEXR header");
    }
    const dataWindow = attrs.get("dataWindow")!;
    if (dataWindow.type !== "box2i" || dataWindow.size !== 16) {
      throw new Error("Invalid OpenEXR data window");
    }
    const xMin = view.getInt32(dataWindow.start, true);
    const yMin = view.getInt32(dataWindow.start + 4, true);
    const xMax = view.getInt32(dataWindow.start + 8, true);
    const yMax = view.getInt32(dataWindow.start + 12, true);
    const width = xMax - xMin + 1;
    const height = yMax - yMin + 1;
    if (
      !Number.isInteger(width) ||
      !Number.isInteger(height) ||
      width < 1 ||
      height < 1 ||
      width > GNUMARUS_HDRI_MAX_SOURCE_DIMENSION ||
      height > GNUMARUS_HDRI_MAX_SOURCE_DIMENSION
    ) {
      throw new Error("Unsupported OpenEXR dimensions");
    }
    const compression = attrs.get("compression")!;
    if (compression.type !== "compression" || compression.size !== 1) {
      throw new Error("Invalid OpenEXR compression");
    }
    const channels = attrs.get("channels")!;
    if (channels.type !== "chlist" || channels.size < 1) {
      throw new Error("Invalid OpenEXR channels");
    }
    if (offset.value + 8 > bytes.length) {
      throw new Error("Truncated OpenEXR offset table");
    }
    break;
  }
  if (!sawHeader) {
    throw new Error("Missing OpenEXR header");
  }
}

function exactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  if (bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength && bytes.buffer instanceof ArrayBuffer) {
    return bytes.buffer;
  }
  const out = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(out).set(bytes);
  return out;
}

/**
 * Parse a raw `.hdr`/`.exr` file into the bounded linear preview cache.
 * Uses the existing three.js loaders lazily so they stay out of the main
 * bundle until an HDRI is actually decoded. Rejects wrong/corrupt files.
 */
export async function decodeHdriImage(
  bytes: Uint8Array,
  ext: GnumarusHdriExtension,
): Promise<GnumarusDecodedHdri> {
  if (!isHdriSignature(bytes, ext)) {
    throw new Error(`Invalid ${ext.toUpperCase()} HDRI signature`);
  }
  if (ext === "hdr") {
    validateHdrStructure(bytes);
  } else {
    validateExrStructure(bytes);
  }
  const [{ DataUtils, HalfFloatType }, loaderModule] =
    ext === "hdr"
      ? await Promise.all([import("three"), import("three/addons/loaders/HDRLoader.js")])
      : await Promise.all([import("three"), import("three/addons/loaders/EXRLoader.js")]);
  const buffer = exactArrayBuffer(bytes);
  let width: number;
  let height: number;
  let data: Float32Array | Uint16Array;
  let type: number;
  if (ext === "hdr") {
    const loader = new (loaderModule as typeof import("three/addons/loaders/HDRLoader.js")).HDRLoader();
    loader.setDataType(HalfFloatType);
    const parsed = loader.parse(buffer);
    width = parsed.width;
    height = parsed.height;
    data = parsed.data;
    type = parsed.type;
  } else {
    const loader = new (loaderModule as typeof import("three/addons/loaders/EXRLoader.js")).EXRLoader();
    loader.setDataType(HalfFloatType);
    const parsed = loader.parse(buffer);
    width = parsed.width;
    height = parsed.height;
    data = parsed.data;
    type = parsed.type;
  }
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width > GNUMARUS_HDRI_MAX_SOURCE_DIMENSION ||
    height > GNUMARUS_HDRI_MAX_SOURCE_DIMENSION
  ) {
    throw new Error("Unsupported HDRI dimensions");
  }
  const pixelCount = width * height;
  const channels = data.length >= pixelCount * 4 ? 4 : data.length >= pixelCount * 3 ? 3 : 0;
  if (channels === 0) {
    throw new Error("HDRI has no RGB channels");
  }
  const read = (index: number): number => {
    if (type === HalfFloatType) {
      return DataUtils.fromHalfFloat((data as Uint16Array)[index] ?? 0);
    }
    return (data as Float32Array)[index] ?? 0;
  };
  const preview = hdriPreviewSize(width, height);
  const pw = preview.width;
  const ph = preview.height;
  const sum = new Float64Array(pw * ph * 3);
  const counts = new Uint32Array(pw * ph);
  let maxLuminance = 0;
  let sumLog = 0;
  let sampled = 0;
  for (let sy = 0; sy < height; sy += 1) {
    const py = ph === height ? sy : Math.min(ph - 1, Math.floor((sy * ph) / height));
    // EXRLoader returns rows bottom-up (for its flipY:false texture); keep
    // our cached preview top-down like every other raster in the app.
    const sourceY = ext === "exr" ? height - 1 - sy : sy;
    for (let sx = 0; sx < width; sx += 1) {
      const px = pw === width ? sx : Math.min(pw - 1, Math.floor((sx * pw) / width));
      const src = (sourceY * width + sx) * channels;
      const r = read(src);
      const g = read(src + 1);
      const b = read(src + 2);
      const target = (py * pw + px) * 3;
      sum[target] = (sum[target] ?? 0) + r;
      sum[target + 1] = (sum[target + 1] ?? 0) + g;
      sum[target + 2] = (sum[target + 2] ?? 0) + b;
      counts[py * pw + px] = (counts[py * pw + px] ?? 0) + 1;
      const lum = 0.2126 * Math.max(0, r) + 0.7152 * Math.max(0, g) + 0.0722 * Math.max(0, b);
      if (lum > maxLuminance) {
        maxLuminance = lum;
      }
      sumLog += Math.log(Math.max(lum, 1e-6));
      sampled += 1;
    }
  }
  const rgb = new Float32Array(pw * ph * 3);
  for (let index = 0; index < pw * ph; index += 1) {
    const count = counts[index] ?? 0;
    if (count === 0) {
      continue;
    }
    const base = index * 3;
    rgb[base] = (sum[base] ?? 0) / count;
    rgb[base + 1] = (sum[base + 1] ?? 0) / count;
    rgb[base + 2] = (sum[base + 2] ?? 0) / count;
  }
  return {
    sourceWidth: width,
    sourceHeight: height,
    width: pw,
    height: ph,
    rgb,
    maxLuminance,
    logAverageLuminance: sampled > 0 ? Math.exp(sumLog / sampled) : 0,
  };
}

function clamp01(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

function displayGamma(value: number): number {
  return Math.pow(clamp01(value), 1 / 2.2);
}

function hsvToRgbDisplay(hueDegrees: number, saturation: number, value: number): [number, number, number] {
  const h = clampHue(hueDegrees) / 60;
  const sector = Math.floor(h) % 6;
  const f = h - Math.floor(h);
  const p = value * (1 - saturation);
  const q = value * (1 - saturation * f);
  const t = value * (1 - saturation * (1 - f));
  switch (sector) {
    case 0:
      return [value, t, p];
    case 1:
      return [q, value, p];
    case 2:
      return [p, value, t];
    case 3:
      return [p, q, value];
    case 4:
      return [t, p, value];
    default:
      return [value, p, q];
  }
}

const ACES_INPUT: readonly [number, number, number, number, number, number, number, number, number] = [
  0.59719, 0.35458, 0.04823,
  0.076, 0.90834, 0.01566,
  0.0284, 0.13383, 0.83777,
];
const ACES_OUTPUT: readonly [number, number, number, number, number, number, number, number, number] = [
  1.60475, -0.53108, -0.07367,
  -0.10208, 1.10813, -0.00605,
  -0.00327, -0.07276, 1.07602,
];

function acesFitted(r: number, g: number, b: number): [number, number, number] {
  const ir = ACES_INPUT[0]! * r + ACES_INPUT[1]! * g + ACES_INPUT[2]! * b;
  const ig = ACES_INPUT[3]! * r + ACES_INPUT[4]! * g + ACES_INPUT[5]! * b;
  const ib = ACES_INPUT[6]! * r + ACES_INPUT[7]! * g + ACES_INPUT[8]! * b;
  const fit = (v: number): number => {
    const a = v * (v + 0.0245786) - 0.000090537;
    const d = v * (0.983729 * v + 0.432951) + 0.238081;
    return Math.abs(d) < 1e-12 ? 0 : a / d;
  };
  const fr = fit(ir);
  const fg = fit(ig);
  const fb = fit(ib);
  return [
    ACES_OUTPUT[0]! * fr + ACES_OUTPUT[1]! * fg + ACES_OUTPUT[2]! * fb,
    ACES_OUTPUT[3]! * fr + ACES_OUTPUT[4]! * fg + ACES_OUTPUT[5]! * fb,
    ACES_OUTPUT[6]! * fr + ACES_OUTPUT[7]! * fg + ACES_OUTPUT[8]! * fb,
  ];
}

/** Apply one tone-mapping configuration to a decoded HDRI preview (8-bit sRGB RGBA). */
export function toneMapHdri(decoded: GnumarusDecodedHdri, settings: GnumarusHdriToneMapping): GnumarusHdriRaster {
  const { width, height, rgb } = decoded;
  const buffer = new Uint8ClampedArray(width * height * 4);
  const operator = settings.operator;
  const exposureFactor = Math.pow(2, clamp(settings.exposure, -15, 15));
  const gammaExponent = Math.max(0.01, settings.gamma);
  const logBase = Math.max(1.0001, settings.logBase);
  const logDenominator = Math.log(logBase + 1);
  const logMax = settings.maxLuminance > 0 ? settings.maxLuminance : decoded.maxLuminance;
  const falseColorMax = settings.maxLuminance > 0 ? settings.maxLuminance : decoded.maxLuminance;
  const reinhardLavg =
    decoded.logAverageLuminance > 1e-6 ? decoded.logAverageLuminance : 1;
  const reinhardWhite = Math.max(0.001, settings.reinhardWhite);
  const reinhardWhite2 = reinhardWhite * reinhardWhite;
  const reinhardKey = Math.max(0, settings.reinhardKey);
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    const source = pixel * 3;
    const r = rgb[source] ?? 0;
    const g = rgb[source + 1] ?? 0;
    const b = rgb[source + 2] ?? 0;
    let or = 0;
    let og = 0;
    let ob = 0;
    if (operator === "linear") {
      or = displayGamma(r * exposureFactor);
      og = displayGamma(g * exposureFactor);
      ob = displayGamma(b * exposureFactor);
    } else if (operator === "reinhard") {
      const luminance = 0.2126 * Math.max(0, r) + 0.7152 * Math.max(0, g) + 0.0722 * Math.max(0, b);
      if (luminance > 1e-9) {
        const l = (reinhardKey * luminance) / reinhardLavg;
        const ld = (l * (1 + l / reinhardWhite2)) / (1 + l);
        const scale = ld / luminance;
        or = displayGamma(r * scale);
        og = displayGamma(g * scale);
        ob = displayGamma(b * scale);
      }
    } else if (operator === "gamma") {
      or = displayGamma(Math.pow(Math.max(0, r * exposureFactor), gammaExponent));
      og = displayGamma(Math.pow(Math.max(0, g * exposureFactor), gammaExponent));
      ob = displayGamma(Math.pow(Math.max(0, b * exposureFactor), gammaExponent));
    } else if (operator === "logarithmic") {
      const maxLum = logMax > 1e-9 ? logMax : 1;
      or = displayGamma(Math.log1p(Math.max(0, r) / maxLum) / logDenominator);
      og = displayGamma(Math.log1p(Math.max(0, g) / maxLum) / logDenominator);
      ob = displayGamma(Math.log1p(Math.max(0, b) / maxLum) / logDenominator);
    } else if (operator === "falsecolour") {
      const maxLum = falseColorMax > 1e-9 ? falseColorMax : 1;
      const luminance = 0.2126 * Math.max(0, r) + 0.7152 * Math.max(0, g) + 0.0722 * Math.max(0, b);
      const tempY = (0.18 * luminance) / maxLum;
      const sig = tempY / (tempY + 1);
      const [cr, cg, cb] = hsvToRgbDisplay(240 * (1 - sig), 1, 1);
      or = clamp01(cr);
      og = clamp01(cg);
      ob = clamp01(cb);
    } else {
      const [cr, cg, cb] = acesFitted(r * exposureFactor, g * exposureFactor, b * exposureFactor);
      or = clamp01(cr);
      og = clamp01(cg);
      ob = clamp01(cb);
    }
    const out = pixel * 4;
    buffer[out] = Math.round(clamp01(or) * 255);
    buffer[out + 1] = Math.round(clamp01(og) * 255);
    buffer[out + 2] = Math.round(clamp01(ob) * 255);
    buffer[out + 3] = 255;
  }
  return { width, height, buffer };
}
