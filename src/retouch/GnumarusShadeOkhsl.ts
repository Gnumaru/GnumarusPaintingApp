/**
 * Fast OKHSL conversion path dedicated to the shading tool's hot loops.
 *
 * The canonical OKHSL conversion in GnumarusColorModels recomputes the
 * sRGB gamut cusp, the ST mid curve and the gamut intersection for every
 * pixel (both directions), which costs microseconds per pixel. This module
 * precomputes the hue-only pieces (cusp L, ST max, ST mid per hue sector)
 * in a small branch-aware lookup table, uses a sqrt-spaced sRGB byte LUT,
 * and keeps the remaining exact formulas inline without allocations.
 * Results match the canonical OKHSL conversion up to byte rounding.
 *
 * The module also memoizes byte RGB -> OKHSL and RGB -> OKHSL hue in tiny
 * direct-mapped caches so flat painted areas and repeated dab overlaps skip
 * the OKHSL math entirely.
 */
const TOE_K1 = 0.206;
const TOE_K2 = 0.03;
const TOE_K3 = (1 + TOE_K1) / (1 + TOE_K2);

function oklabToe(x: number): number {
  return 0.5 * (
    TOE_K3 * x -
    TOE_K1 +
    Math.sqrt((TOE_K3 * x - TOE_K1) * (TOE_K3 * x - TOE_K1) + 4 * TOE_K2 * TOE_K3 * x)
  );
}

function oklabToeInv(x: number): number {
  return (x * x + TOE_K1 * x) / (TOE_K3 * (x + TOE_K2));
}

/** Cached sRGB byte -> linear light lookup (256 entries). */
const BYTE_TO_LINEAR = new Float64Array(256);
for (let i = 0; i < 256; i += 1) {
  const v = i / 255;
  BYTE_TO_LINEAR[i] = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

/* ------------------------------------------------------------------ */
/* Lazy tables: branch-aware hue cusp/ST entries + sRGB encode LUT.    */
/* ------------------------------------------------------------------ */

const HUE_LUT_SIZE = 1024;
let tablesReady = false;
const CUSP_L = [
  new Float32Array(HUE_LUT_SIZE + 1),
  new Float32Array(HUE_LUT_SIZE + 1),
  new Float32Array(HUE_LUT_SIZE + 1),
];
const ST_MAX_S = [
  new Float32Array(HUE_LUT_SIZE + 1),
  new Float32Array(HUE_LUT_SIZE + 1),
  new Float32Array(HUE_LUT_SIZE + 1),
];
const ST_MAX_T = [
  new Float32Array(HUE_LUT_SIZE + 1),
  new Float32Array(HUE_LUT_SIZE + 1),
  new Float32Array(HUE_LUT_SIZE + 1),
];
const ST_MID_S = new Float32Array(HUE_LUT_SIZE + 1);
const ST_MID_T = new Float32Array(HUE_LUT_SIZE + 1);

const GAMMA_STEPS = 2048;
const GAMMA_LUT = new Float32Array(GAMMA_STEPS + 1);

const Oklab = { r: 0, g: 0, b: 0 };


function oklabToLinearInline(l: number, a: number, b: number): void {
  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;
  const ll = l_ * l_ * l_;
  const mm = m_ * m_ * m_;
  const ss = s_ * s_ * s_;
  Oklab.r = 4.0767416621 * ll - 3.3077115913 * mm + 0.2309699292 * ss;
  Oklab.g = -1.2684380046 * ll + 2.6097574011 * mm - 0.3413193965 * ss;
  Oklab.b = -0.0041960863 * ll - 0.7034186147 * mm + 1.707614701 * ss;
}

function satForBranch(a: number, b: number, branch: 0 | 1 | 2): number {
  let k0: number;
  let k1: number;
  let k2: number;
  let k3: number;
  let k4: number;
  let wl: number;
  let wm: number;
  let ws: number;
  if (branch === 0) {
    k0 = 1.19086277;
    k1 = 1.76576728;
    k2 = 0.59662641;
    k3 = 0.75515197;
    k4 = 0.56771245;
    wl = 4.0767416621;
    wm = -3.3077115913;
    ws = 0.2309699292;
  } else if (branch === 1) {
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
    s -= (f * f1) / denom;
  }
  return s;
}

function stMidS(a: number, b: number): number {
  const den =
    7.4477897 +
    4.1590124 * b +
    a *
      (-2.19557347 +
        1.75198401 * b +
        a *
          (-2.13704948 -
            10.02301043 * b +
            a * (-4.24894561 + 5.38770819 * b + 4.69891013 * a)));
  return 0.11516993 + 1 / den;
}

function stMidT(a: number, b: number): number {
  const den =
    1.6132032 -
    0.68124379 * b +
    a *
      (0.40370612 +
        0.90148123 * b +
        a *
          (-0.27087943 +
            0.6122399 * b +
            a * (0.00299215 - 0.45399568 * b - 0.14661872 * a)));
  return 0.11239642 + 1 / den;
}

function ensureTables(): void {
  if (tablesReady) {
    return;
  }
  tablesReady = true;
  for (let i = 0; i <= HUE_LUT_SIZE; i += 1) {
    const rad = (i / HUE_LUT_SIZE) * 2 * Math.PI;
    const a = Math.cos(rad);
    const b = Math.sin(rad);
    for (let branch = 0; branch < 3; branch += 1) {
      const sc = satForBranch(a, b, branch as 0 | 1 | 2);
      oklabToLinearInline(1, sc * a, sc * b);
      const lc = Math.cbrt(
        1 / Math.max(Math.max(Oklab.r, Oklab.g), Math.max(Oklab.b, 1e-12)),
      );
      const cc = lc * sc;
      CUSP_L[branch]![i] = lc;
      ST_MAX_S[branch]![i] = cc / lc;
      ST_MAX_T[branch]![i] = cc / (1 - lc);
    }
    ST_MID_S[i] = stMidS(a, b);
    ST_MID_T[i] = stMidT(a, b);
  }
  for (let i = 0; i <= GAMMA_STEPS; i += 1) {
    const u = i / GAMMA_STEPS;
    const v = u * u;
    const srgb = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
    GAMMA_LUT[i] = Math.min(1, Math.max(0, srgb)) * 255;
  }
}

/** sRGB encode from linear light to a rounded byte using the sqrt-spaced LUT. */
function gammaByte(v: number): number {
  if (!(v > 0)) {
    return 0;
  }
  if (v >= 1) {
    return 255;
  }
  const scaled = Math.sqrt(v) * GAMMA_STEPS;
  const i = scaled | 0;
  if (i >= GAMMA_STEPS) {
    return 255;
  }
  const frac = scaled - i;
  const a = GAMMA_LUT[i]!;
  const b = GAMMA_LUT[i + 1]!;
  return (a + (b - a) * frac + 0.5) | 0;
}

/* ------------------------------------------------------------------ */
/* Direct-mapped caches.                                               */
/* ------------------------------------------------------------------ */

const OKH_SLOT_COUNT = 4096;
const OKH_SLOT_MASK = OKH_SLOT_COUNT - 1;
const OKH_KEYS = new Int32Array(OKH_SLOT_COUNT);
OKH_KEYS.fill(-1);
const OKH_H = new Float64Array(OKH_SLOT_COUNT);
const OKH_S = new Float64Array(OKH_SLOT_COUNT);
const OKH_L = new Float64Array(OKH_SLOT_COUNT);

const HUE_SLOT_COUNT = 1024;
const HUE_SLOT_MASK = HUE_SLOT_COUNT - 1;
const HUE_KEYS = new Int32Array(HUE_SLOT_COUNT);
HUE_KEYS.fill(-1);
const HUE_VALUES = new Float64Array(HUE_SLOT_COUNT);

function slotFor(rgbKey: number, mask: number): number {
  return (Math.imul(rgbKey ^ (rgbKey >>> 8), 2654435761) >>> 20) & mask;
}

/** Scratch output of `readOkhslFast` (module-private, zero allocation). */
export const shadeOkhsl = new Float64Array(3);

/** Ensure the lazy lookup tables are built before a batch of conversions. */
export function warmShadeOkhslTables(): void {
  ensureTables();
}

/**
 * Read byte RGB into `shadeOkhsl` ([hue degrees, saturation 0..1, lightness 0..1]).
 * Memoized per RGB triple; matches the canonical OKHSL conversion.
 */
export function readOkhslFast(r: number, g: number, b: number): void {
  const key = (r << 16) | (g << 8) | b;
  const slot = slotFor(key, OKH_SLOT_MASK);
  if (OKH_KEYS[slot] === key) {
    shadeOkhsl[0] = OKH_H[slot]!;
    shadeOkhsl[1] = OKH_S[slot]!;
    shadeOkhsl[2] = OKH_L[slot]!;
    return;
  }
  ensureTables();
  const rl = BYTE_TO_LINEAR[r] ?? 0;
  const gl = BYTE_TO_LINEAR[g] ?? 0;
  const bl = BYTE_TO_LINEAR[b] ?? 0;
  const lm = 0.4122214708 * rl + 0.5363325363 * gl + 0.0514459929 * bl;
  const mm = 0.2119034982 * rl + 0.6806995451 * gl + 0.1073969566 * bl;
  const sm = 0.0883024619 * rl + 0.2817188376 * gl + 0.6299787005 * bl;
  const lc = Math.cbrt(lm > 0 ? lm : 0);
  const mc = Math.cbrt(mm > 0 ? mm : 0);
  const sc = Math.cbrt(sm > 0 ? sm : 0);
  const labL = 0.2104542553 * lc + 0.793617785 * mc - 0.0040720468 * sc;
  const labA = 1.9779984951 * lc - 2.428592205 * mc + 0.4505937099 * sc;
  const labB = 0.0259040371 * lc + 0.7827717662 * mc - 0.808675766 * sc;
  const c = Math.sqrt(labA * labA + labB * labB);
  let h = 0;
  let s = 0;
  if (c >= 1e-6) {
    let hf = 0.5 + (0.5 * Math.atan2(-labB, -labA)) / Math.PI;
    if (!Number.isFinite(hf)) {
      hf = 0;
    }
    hf = ((hf % 1) + 1) % 1;
    h = hf * 360;
    const a = labA / c;
    const bUnit = labB / c;
    const branch: 0 | 1 | 2 =
      -1.88170328 * a - 0.80936493 * bUnit > 1
        ? 0
        : 1.81444104 * a - 1.19445276 * bUnit > 1
          ? 1
          : 2;
    const f = hf * HUE_LUT_SIZE;
    const i0 = f | 0;
    const i1 = i0 + 1;
    const t = f - i0;
    const clArr = CUSP_L[branch]!;
    const sSArr = ST_MAX_S[branch]!;
    const sTArr = ST_MAX_T[branch]!;
    const cl = clArr[i0]! + (clArr[i1]! - clArr[i0]!) * t;
    const stS = sSArr[i0]! + (sSArr[i1]! - sSArr[i0]!) * t;
    const stT = sTArr[i0]! + (sTArr[i1]! - sTArr[i0]!) * t;
    let cMax: number;
    if (labL <= cl) {
      cMax = labL * stS;
    } else {
      let tt = (1 - labL) * stT;
      const kl = 0.3963377774 * a + 0.2158037573 * bUnit;
      const km = -0.1055613458 * a - 0.0638541728 * bUnit;
      const ks = -0.0894841775 * a - 1.291485548 * bUnit;
      const l_ = labL + tt * kl;
      const m_ = labL + tt * km;
      const s_ = labL + tt * ks;
      const ll = l_ * l_ * l_;
      const mm = m_ * m_ * m_;
      const s2 = s_ * s_ * s_;
      const ldt2 = 3 * kl * l_ * l_;
      const mdt2 = 3 * km * m_ * m_;
      const sdt2 = 3 * ks * s_ * s_;
      const ldt22 = 6 * kl * kl * l_;
      const mdt22 = 6 * km * km * m_;
      const sdt22 = 6 * ks * ks * s_;
      const r = 4.0767416621 * ll - 3.3077115913 * mm + 0.2309699292 * s2 - 1;
      const r1 = 4.0767416621 * ldt2 - 3.3077115913 * mdt2 + 0.2309699292 * sdt2;
      const r2 = 4.0767416621 * ldt22 - 3.3077115913 * mdt22 + 0.2309699292 * sdt22;
      const g = -1.2684380046 * ll + 2.6097574011 * mm - 0.3413193965 * s2 - 1;
      const g1 = -1.2684380046 * ldt2 + 2.6097574011 * mdt2 - 0.3413193965 * sdt2;
      const g2 = -1.2684380046 * ldt22 + 2.6097574011 * mdt22 - 0.3413193965 * sdt22;
      const bl = -0.0041960863 * ll - 0.7034186147 * mm + 1.707614701 * s2 - 1;
      const b1 = -0.0041960863 * ldt2 - 0.7034186147 * mdt2 + 1.707614701 * sdt2;
      const b2 = -0.0041960863 * ldt22 - 0.7034186147 * mdt22 + 1.707614701 * sdt22;
      const uR = r1 / (r1 * r1 - 0.5 * r * r2);
      const uG = g1 / (g1 * g1 - 0.5 * g * g2);
      const uB = b1 / (b1 * b1 - 0.5 * bl * b2);
      let tR = -r * uR;
      let tG = -g * uG;
      let tB = -bl * uB;
      tR = uR >= 0 ? tR : Number.POSITIVE_INFINITY;
      tG = uG >= 0 ? tG : Number.POSITIVE_INFINITY;
      tB = uB >= 0 ? tB : Number.POSITIVE_INFINITY;
      tt += Math.min(tR, Math.min(tG, tB));
      cMax = tt;
    }
    const k = cMax / Math.max(Math.min(labL * stS, (1 - labL) * stT), 1e-12);
    const midS = ST_MID_S[i0]! + (ST_MID_S[i1]! - ST_MID_S[i0]!) * t;
    const midT = ST_MID_T[i0]! + (ST_MID_T[i1]! - ST_MID_T[i0]!) * t;
    const ca = labL * midS;
    const cb = (1 - labL) * midT;
    const ca4 = ca * ca * ca * ca + 1e-12;
    const cb4 = cb * cb * cb * cb + 1e-12;
    const cMid = (0.9 * k * Math.sqrt(Math.sqrt((ca4 * cb4) / (ca4 + cb4)))) || 0;
    const c0a = labL * 0.4;
    const c0b = (1 - labL) * 0.8;
    const c0a2 = c0a * c0a + 1e-12;
    const c0b2 = c0b * c0b + 1e-12;
    const c0 = Math.sqrt((c0a2 * c0b2) / (c0a2 + c0b2));
    if (c < cMid) {
      const k1 = 0.8 * c0;
      const k2 = 1 - k1 / Math.max(cMid, 1e-12);
      const tS = c / (k1 + k2 * c);
      s = tS * 0.8;
    } else {
      const k0 = cMid;
      const k1 = (0.2 * cMid * cMid * 1.25 * 1.25) / Math.max(c0, 1e-12);
      const k2 = 1 - k1 / Math.max(cMax - cMid, 1e-12);
      const tS = (c - k0) / (k1 + k2 * (c - k0));
      s = 0.8 + 0.2 * tS;
    }
    s = s < 0 ? 0 : s > 1 ? 1 : s;
  }
  const l = oklabToe(labL < 0 ? 0 : labL > 1 ? 1 : labL);
  OKH_KEYS[slot] = key;
  OKH_H[slot] = h;
  OKH_S[slot] = s;
  OKH_L[slot] = l;
  shadeOkhsl[0] = h;
  shadeOkhsl[1] = s;
  shadeOkhsl[2] = l;
}

/** Remember the OKHSL state of an RGB output just produced by shading. */
export function rememberOkhslOutput(r: number, g: number, b: number, h: number, s: number, l: number): void {
  const key = (r << 16) | (g << 8) | b;
  const slot = slotFor(key, OKH_SLOT_MASK);
  OKH_KEYS[slot] = key;
  OKH_H[slot] = h;
  OKH_S[slot] = s;
  OKH_L[slot] = l;
}

/**
 * Read only the OKHSL hue of byte RGB (for direction-mask precompute).
 * Returns -1 for neutral/near-neutral colors. Cheaper than full OKHSL
 * because it stops after OKLab + atan2 (no gamut cusp math) and memoizes.
 */
export function readOkhslHueFast(r: number, g: number, b: number): number {
  const key = (r << 16) | (g << 8) | b;
  const slot = slotFor(key, HUE_SLOT_MASK);
  if (HUE_KEYS[slot] === key) {
    return HUE_VALUES[slot]!;
  }
  const rl = BYTE_TO_LINEAR[r] ?? 0;
  const gl = BYTE_TO_LINEAR[g] ?? 0;
  const bl = BYTE_TO_LINEAR[b] ?? 0;
  const lm = 0.4122214708 * rl + 0.5363325363 * gl + 0.0514459929 * bl;
  const mm = 0.2119034982 * rl + 0.6806995451 * gl + 0.1073969566 * bl;
  const sm = 0.0883024619 * rl + 0.2817188376 * gl + 0.6299787005 * bl;
  const lc = Math.cbrt(lm > 0 ? lm : 0);
  const mc = Math.cbrt(mm > 0 ? mm : 0);
  const sc = Math.cbrt(sm > 0 ? sm : 0);
  const labA = 1.9779984951 * lc - 2.428592205 * mc + 0.4505937099 * sc;
  const labB = 0.0259040371 * lc + 0.7827717662 * mc - 0.808675766 * sc;
  const c2 = labA * labA + labB * labB;
  let hue = -1;
  if (c2 > 1e-12) {
    let hf = 0.5 + (0.5 * Math.atan2(-labB, -labA)) / Math.PI;
    if (!Number.isFinite(hf)) {
      hf = 0;
    }
    hf = ((hf % 1) + 1) % 1;
    hue = hf * 360;
  }
  HUE_KEYS[slot] = key;
  HUE_VALUES[slot] = hue;
  return hue;
}

/**
 * Convert OKHSL (hue degrees, saturation 0..1, lightness 0..1) to packed
 * 0xRRGGBB bytes. Shares the branch-aware hue tables and skips allocations.
 */
export function writeOkhslFastPacked(hue: number, saturation: number, lightness: number): number {
  if (lightness >= 1 - 1e-9) {
    return 0xffffff;
  }
  if (lightness <= 1e-9) {
    return 0;
  }
  ensureTables();
  let u = hue / 360;
  if (!Number.isFinite(u)) {
    u = 0;
  } else {
    u -= Math.floor(u);
  }
  const rad = u * 2 * Math.PI;
  const a = Math.cos(rad);
  const bUnit = Math.sin(rad);
  const labL = oklabToeInv(lightness);
  const branch: 0 | 1 | 2 =
    -1.88170328 * a - 0.80936493 * bUnit > 1
      ? 0
      : 1.81444104 * a - 1.19445276 * bUnit > 1
        ? 1
        : 2;
  const f = u * HUE_LUT_SIZE;
  const i0 = f | 0;
  const i1 = i0 + 1;
  const t = f - i0;
  const clArr = CUSP_L[branch]!;
  const sSArr = ST_MAX_S[branch]!;
  const sTArr = ST_MAX_T[branch]!;
  const cl = clArr[i0]! + (clArr[i1]! - clArr[i0]!) * t;
  const stS = sSArr[i0]! + (sSArr[i1]! - sSArr[i0]!) * t;
  const stT = sTArr[i0]! + (sTArr[i1]! - sTArr[i0]!) * t;
  let cMax: number;
  if (labL <= cl) {
    cMax = labL * stS;
  } else {
    let tt = (1 - labL) * stT;
    const kl = 0.3963377774 * a + 0.2158037573 * bUnit;
    const km = -0.1055613458 * a - 0.0638541728 * bUnit;
    const ks = -0.0894841775 * a - 1.291485548 * bUnit;
    const l_ = labL + tt * kl;
    const m_ = labL + tt * km;
    const s_ = labL + tt * ks;
    const ll = l_ * l_ * l_;
    const mm = m_ * m_ * m_;
    const s2 = s_ * s_ * s_;
    const ldt2 = 3 * kl * l_ * l_;
    const mdt2 = 3 * km * m_ * m_;
    const sdt2 = 3 * ks * s_ * s_;
    const ldt22 = 6 * kl * kl * l_;
    const mdt22 = 6 * km * km * m_;
    const sdt22 = 6 * ks * ks * s_;
    const r = 4.0767416621 * ll - 3.3077115913 * mm + 0.2309699292 * s2 - 1;
    const r1 = 4.0767416621 * ldt2 - 3.3077115913 * mdt2 + 0.2309699292 * sdt2;
    const r2 = 4.0767416621 * ldt22 - 3.3077115913 * mdt22 + 0.2309699292 * sdt22;
    const g = -1.2684380046 * ll + 2.6097574011 * mm - 0.3413193965 * s2 - 1;
    const g1 = -1.2684380046 * ldt2 + 2.6097574011 * mdt2 - 0.3413193965 * sdt2;
    const g2 = -1.2684380046 * ldt22 + 2.6097574011 * mdt22 - 0.3413193965 * sdt22;
    const bl = -0.0041960863 * ll - 0.7034186147 * mm + 1.707614701 * s2 - 1;
    const b1 = -0.0041960863 * ldt2 - 0.7034186147 * mdt2 + 1.707614701 * sdt2;
    const b2 = -0.0041960863 * ldt22 - 0.7034186147 * mdt22 + 1.707614701 * sdt22;
    const uR = r1 / (r1 * r1 - 0.5 * r * r2);
    const uG = g1 / (g1 * g1 - 0.5 * g * g2);
    const uB = b1 / (b1 * b1 - 0.5 * bl * b2);
    let tR = -r * uR;
    let tG = -g * uG;
    let tB = -bl * uB;
    tR = uR >= 0 ? tR : Number.POSITIVE_INFINITY;
    tG = uG >= 0 ? tG : Number.POSITIVE_INFINITY;
    tB = uB >= 0 ? tB : Number.POSITIVE_INFINITY;
    tt += Math.min(tR, Math.min(tG, tB));
    cMax = tt;
  }
  const k = cMax / Math.max(Math.min(labL * stS, (1 - labL) * stT), 1e-12);
  const midS = ST_MID_S[i0]! + (ST_MID_S[i1]! - ST_MID_S[i0]!) * t;
  const midT = ST_MID_T[i0]! + (ST_MID_T[i1]! - ST_MID_T[i0]!) * t;
  const ca = labL * midS;
  const cb = (1 - labL) * midT;
  const ca4 = ca * ca * ca * ca + 1e-12;
  const cb4 = cb * cb * cb * cb + 1e-12;
  const cMid = (0.9 * k * Math.sqrt(Math.sqrt((ca4 * cb4) / (ca4 + cb4)))) || 0;
  const c0a = labL * 0.4;
  const c0b = (1 - labL) * 0.8;
  const c0a2 = c0a * c0a + 1e-12;
  const c0b2 = c0b * c0b + 1e-12;
  const c0 = Math.sqrt((c0a2 * c0b2) / (c0a2 + c0b2));
  const ss = saturation < 0 ? 0 : saturation > 1 ? 1 : saturation;
  let c: number;
  if (ss < 0.8) {
    const tS = 1.25 * ss;
    const k1 = 0.8 * c0;
    const k2 = 1 - k1 / Math.max(cMid, 1e-12);
    c = (tS * k1) / (1 - k2 * tS);
  } else {
    const tS = (ss - 0.8) / 0.2;
    const k0 = cMid;
    const k1 = (0.2 * cMid * cMid * 1.25 * 1.25) / Math.max(c0, 1e-12);
    const k2 = 1 - k1 / Math.max(cMax - cMid, 1e-12);
    c = k0 + (tS * k1) / (1 - k2 * tS);
  }
  const chromaA = c * a;
  const chromaB = c * bUnit;
  const l_ = labL + 0.3963377774 * chromaA + 0.2158037573 * chromaB;
  const m_ = labL - 0.1055613458 * chromaA - 0.0638541728 * chromaB;
  const s_ = labL - 0.0894841775 * chromaA - 1.291485548 * chromaB;
  const ll = l_ * l_ * l_;
  const mm = m_ * m_ * m_;
  const sb = s_ * s_ * s_;
  const linR = 4.0767416621 * ll - 3.3077115913 * mm + 0.2309699292 * sb;
  const linG = -1.2684380046 * ll + 2.6097574011 * mm - 0.3413193965 * sb;
  const linB = -0.0041960863 * ll - 0.7034186147 * mm + 1.707614701 * sb;
  const r = gammaByte(linR);
  const g = gammaByte(linG);
  const bl = gammaByte(linB);
  return (r << 16) | (g << 8) | bl;
}
