import { describe, expect, it } from "vitest";
import {
  applyPaintDualTip,
  applyTipColorDynamics,
  airbrushDabsDue,
  blendDabAngle,
  ditherPaintColor,
  clampAirbrushRate,
  clampBrushFlow,
  clampBrushHardness,
  clampBrushSpacing,
  clampPaintCount,
  clampPaintDualScale,
  clampPaintDualStrength,
  clampPaintDynamicsAmount,
  clampPaintFuzzy,
  clampPaintGrainScale,
  clampPaintGrainStrength,
  clampPaintJitterMin,
  clampPaintRoundness,
  clampPaintScatter,
  clampTipFixedAngle,
  DEFAULT_BRUSH_FLOW,
  DEFAULT_BRUSH_HARDNESS,
  DEFAULT_BRUSH_SPACING,
  DEFAULT_AIRBRUSH_RATE,
  GNUMARUS_AIRBRUSH_TICK_MS,
  GNUMARUS_MAX_AIRBRUSH_RATE,
  DEFAULT_PAINT_COUNT,
  DEFAULT_PAINT_DUAL_SCALE,
  DEFAULT_PAINT_DUAL_STRENGTH,
  DEFAULT_PAINT_FUZZY,
  DEFAULT_PAINT_GRAIN_SCALE,
  DEFAULT_PAINT_GRAIN_STRENGTH,
  DEFAULT_PAINT_JITTER_MIN,
  DEFAULT_PAINT_ROUNDNESS,
  DEFAULT_PAINT_SCATTER,
  DEFAULT_PAINT_SMUDGE_RATE,
  DEFAULT_PAINT_SMUDGE_WET,
  DEFAULT_TIP_FIXED_ANGLE,
  effectiveSoftHardness,
  evalPressureCurve,
  GNUMARUS_MAX_PAINT_COUNT,
  GNUMARUS_MAX_PAINT_SCATTER,
  hashDabRandom,
  normalizePointerTilt,
  pixelSprayAllow,
  mirrorSegmentEnds,
  mirrorSegmentEndsOnAxis,
  paintDabFuzzyAlpha,  paintDabFuzzyOffset,
  paintDabFuzzySize,
  paintGrainFactor,
  paintGrainValue,
  paintSoftDab,
  paintSpeedFlowGain,
  paintTiltSizeGain,
  guessTipTransparencyMode,
  paintTipImageFromRgba,
  parseBrushTipKind,
  parsePressureCurve,
  parseSymmetryMode,
  parseTipAngleMode,
  parseTipTransparencyMode,
  resolveTipDabCount,
  rotateDabUV,
  samplePaintTipAlpha,
  clampPaintSmudgeRate,
  clampPaintSmudgeWet,
  snapSymmetryAxis,
  smoothStrokeVelocity,
  smudgeDabAlpha,
  smudgeMixColor,
  softCoverageLut,
  softFullCoverage,
  softLutCoverage,
  softTipCoverage,
  softDabGain,
  softRimCoverage,
  stampPaintDabCoverage,
  strokeDabPositions,
  strokeSpeedNorm,
  tipDabAngle,
  tipDabRoundness,
  tipDabScatterOffset,
  tipDabSizeFactor,
  tipDynamicsRandom,
  type GnumarusPaintTipImage,
} from "../src/canvas/GnumarusPaintBrush";

function tipOf(alpha: number[]): GnumarusPaintTipImage {
  return { width: 2, height: 2, alpha: Uint8Array.from(alpha) };
}

describe("GnumarusPaintBrush", () => {
  it("parses the tip kind, defaulting to pixel", () => {
    expect(parseBrushTipKind("soft")).toBe("soft");
    expect(parseBrushTipKind("image")).toBe("image");
    expect(parseBrushTipKind("pixel")).toBe("pixel");
    expect(parseBrushTipKind("fancy")).toBe("pixel");
    expect(parseBrushTipKind(undefined)).toBe("pixel");
  });

  it("clamps hardness and spacing to their ranges", () => {
    expect(clampBrushHardness(0.5)).toBe(0.5);
    expect(clampBrushHardness(-1)).toBe(0);
    expect(clampBrushHardness(2)).toBe(1);
    expect(clampBrushHardness(Number.NaN)).toBe(DEFAULT_BRUSH_HARDNESS);
    expect(clampBrushSpacing(0.15)).toBe(0.15);
    expect(clampBrushSpacing(0)).toBe(0.05);
    expect(clampBrushSpacing(9)).toBe(4);
    expect(clampBrushSpacing(Number.NaN)).toBe(DEFAULT_BRUSH_SPACING);
  });

  it("effectiveSoftHardness preserves the capped halo and lets hardness 0 fade across the radius", () => {
    // Small dabs keep the authored hardness exactly (1..10px and presets).
    for (const diameter of [1, 8, 10, 16, 32, 48]) {
      expect(effectiveSoftHardness(0.5, diameter)).toBe(0.5);
      expect(effectiveSoftHardness(0, diameter)).toBe(0);
      expect(effectiveSoftHardness(0.8, diameter)).toBe(0.8);
    }
    // Size 200 with hardness 0.5 matches the ~12px reference halo (hardness 0.88).
    expect(effectiveSoftHardness(0.5, 200)).toBeCloseTo(0.88, 10);
    // Full-soft (0%) is never re-hardened: it fades across the whole radius.
    expect(effectiveSoftHardness(0, 200)).toBe(0);
    // Low hardnesses blend smoothly toward the capped profile instead of jumping.
    const low = effectiveSoftHardness(0.1, 200);
    expect(low).toBeGreaterThan(0.1);
    expect(low).toBeLessThan(0.5);
    // Hard disks and degenerate diameters pass through.
    expect(effectiveSoftHardness(1, 200)).toBe(1);
    expect(effectiveSoftHardness(0.5, 0)).toBe(0.5);
  });

  it("a big full-soft dab fades across its whole radius with a Gaussian-like falloff", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const buffer = new Uint8ClampedArray(256 * 256 * 4);
    paintSoftDab(buffer, 256, 256, 128, 128, 200, "soft", 0, null, red, 1);
    const alphaAt = (x: number, y: number): number => buffer[(y * 256 + x) * 4 + 3] ?? 0;
    const center = alphaAt(128, 128);
    const halfRadius = alphaAt(178, 128);
    const nearRim = alphaAt(203, 128);
    expect(center).toBe(255);
    // Mid-radius is ~27% (soft eraser reference), not a half-faded cosine.
    expect(halfRadius).toBeGreaterThan(55);
    expect(halfRadius).toBeLessThan(90);
    expect(nearRim).toBeGreaterThan(0);
    expect(nearRim).toBeLessThan(35);
  });

  it("full-soft hardness 0 uses the normalized Gaussian falloff and matching LUT", () => {
    expect(softTipCoverage(0, 0, 0)).toBe(1);
    expect(softTipCoverage(1, 0, 0)).toBe(0);
    expect(softFullCoverage(0)).toBe(1);
    expect(softFullCoverage(1)).toBe(0);
    expect(softFullCoverage(1.2)).toBe(0);
    const mid = softTipCoverage(0.5, 0, 0);
    expect(mid).toBeGreaterThan(0.24);
    expect(mid).toBeLessThan(0.3);
    const rim = softTipCoverage(0.75, 0, 0);
    expect(rim).toBeGreaterThan(0.02);
    expect(rim).toBeLessThan(0.08);
    const lut = softCoverageLut(0);
    for (const r of [0, 0.2, 0.4, 0.5, 0.75, 0.95]) {
      expect(softLutCoverage(lut, r)).toBeCloseTo(softFullCoverage(r), 2);
    }
  });

  it("paintSoftDab narrows the halo for big dabs, not small ones", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const alphaAt = (buffer: Uint8ClampedArray, width: number, x: number, y: number): number =>
      buffer[(y * width + x) * 4 + 3] ?? 0;
    // Big dab (size 200): opaque out to ~88% of the radius (reference-like),
    // instead of fading from 50%.
    const big = new Uint8ClampedArray(256 * 256 * 4);
    paintSoftDab(big, 256, 256, 128, 128, 200, "soft", 0.5, null, red, 1);
    expect(alphaAt(big, 256, 128, 128)).toBe(255);
    expect(alphaAt(big, 256, 208, 128)).toBe(255);
    expect(alphaAt(big, 256, 220, 128)).toBeGreaterThan(128);
    expect(alphaAt(big, 256, 232, 128)).toBe(0);
    // Small dab (size 8): identical to the proportional falloff.
    const small = new Uint8ClampedArray(16 * 16 * 4);
    paintSoftDab(small, 16, 16, 8, 8, 8, "soft", 0.5, null, red, 1);
    expect(alphaAt(small, 16, 8, 8)).toBe(255);
    expect(alphaAt(small, 16, 12, 8)).toBeLessThan(8);
  });

  it("softTipCoverage is solid in the core and falls off to the rim", () => {
    expect(softTipCoverage(0, 0, 0.5)).toBe(1);
    expect(softTipCoverage(2, 0, 0.5)).toBe(0);
    expect(softTipCoverage(1, 0, 1)).toBe(0);
    const mid = softTipCoverage(0.75, 0, 0.5);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
    expect(softTipCoverage(0.9, 0, 0.5)).toBeLessThan(mid);
    // Hardness 1 keeps a solid core out to the rim.
    expect(softTipCoverage(0.99, 0, 1)).toBe(1);
  });

  it("builds image tips from luminance and samples nearest", () => {
    const buffer = new Uint8ClampedArray([
      255, 255, 255, 255, 0, 0, 0, 255, 255, 0, 0, 255, 0, 0, 255, 255,
    ]);
    const tip = paintTipImageFromRgba(buffer, 2, 2);
    expect(tip?.width).toBe(2);
    expect(tip?.height).toBe(2);
    expect(tip === null ? [] : Array.from(tip.alpha)).toEqual([255, 0, 76, 29]);
    expect(paintTipImageFromRgba(new Uint8ClampedArray(3), 2, 2)).toBeNull();
    expect(paintTipImageFromRgba(new Uint8ClampedArray(16), 0, 2)).toBeNull();
    if (tip !== null) {
      expect(samplePaintTipAlpha(tip, -1, -1)).toBeCloseTo(1, 5);
      expect(samplePaintTipAlpha(tip, 0, -1)).toBeCloseTo(0, 5);
    }
  });

  it("uses the alpha channel for transparent tip images", () => {
    const buffer = new Uint8ClampedArray([
      0, 0, 0, 255, 255, 255, 255, 0,
      12, 34, 56, 128, 255, 255, 255, 0,
    ]);
    const tip = paintTipImageFromRgba(buffer, 2, 2);
    expect(tip === null ? [] : Array.from(tip.alpha)).toEqual([255, 0, 128, 0]);
    // Explicit alpha-only treats an opaque image as a solid rectangle.
    const forced = paintTipImageFromRgba(new Uint8ClampedArray([0, 0, 0, 255]), 1, 1, "alpha-only");
    expect(forced === null ? [] : Array.from(forced.alpha)).toEqual([255]);
    // Fully transparent images have no usable tip shape.
    expect(paintTipImageFromRgba(new Uint8ClampedArray([255, 255, 255, 0]), 1, 1)).toBeNull();
    // Opaque images use luminance by default (white paints, black blocks).
    const opaque = paintTipImageFromRgba(new Uint8ClampedArray([
      255, 255, 255, 255, 0, 0, 0, 255,
    ]), 2, 1);
    expect(opaque === null ? [] : Array.from(opaque.alpha)).toEqual([255, 0]);
    // An all-black opaque matrix is still a zero luminance mask at this
    // layer; the shell promotes it to a solid stamp for legacy hook paths.
    const black = paintTipImageFromRgba(new Uint8ClampedArray([0, 0, 0, 255]), 1, 1);
    expect(black === null ? [] : Array.from(black.alpha)).toEqual([0]);
  });

  it("applies explicit transparency interpretation modes", () => {
    const buffer = new Uint8ClampedArray([
      255, 255, 255, 255, 0, 0, 0, 255,
    ]);
    const alpha = paintTipImageFromRgba(buffer, 2, 1, "alpha-only");
    expect(alpha === null ? [] : Array.from(alpha.alpha)).toEqual([255, 255]);
    const blackTransparent = paintTipImageFromRgba(buffer, 2, 1, "black-is-transparent");
    expect(blackTransparent === null ? [] : Array.from(blackTransparent.alpha)).toEqual([255, 0]);
    const whiteTransparent = paintTipImageFromRgba(buffer, 2, 1, "white-is-transparent");
    expect(whiteTransparent === null ? [] : Array.from(whiteTransparent.alpha)).toEqual([0, 255]);
    expect(parseTipTransparencyMode("black-is-transparent")).toBe("black-is-transparent");
    expect(parseTipTransparencyMode("bogus")).toBe("alpha-only");
    // Mode ignores the alpha channel completely.
    const translucent = new Uint8ClampedArray([
      0, 0, 0, 0, 255, 255, 255, 0,
    ]);
    const alphaOnly = paintTipImageFromRgba(translucent, 2, 1, "alpha-only");
    expect(alphaOnly).toBeNull();
    const blackMode = paintTipImageFromRgba(translucent, 2, 1, "black-is-transparent");
    expect(blackMode === null ? [] : Array.from(blackMode.alpha)).toEqual([0, 255]);
  });

  it("guesses transparency interpretation from image content", () => {
    const white = [255, 255, 255, 255];
    const black = [0, 0, 0, 255];
    const clear = [0, 0, 0, 0];
    expect(guessTipTransparencyMode(new Uint8ClampedArray([...white, ...clear]), 2, 1)).toBe("alpha-only");
    expect(guessTipTransparencyMode(new Uint8ClampedArray([...black, ...black]), 2, 1)).toBe(
      "white-is-transparent",
    );
    expect(guessTipTransparencyMode(new Uint8ClampedArray([...white, ...white]), 2, 1)).toBe(
      "black-is-transparent",
    );
    // White border with black center reads as black shape on white paper.
    const whiteBorder = new Uint8ClampedArray([
      ...white, ...white, ...white,
      ...white, ...black, ...white,
      ...white, ...white, ...white,
    ]);
    expect(guessTipTransparencyMode(whiteBorder, 3, 3)).toBe("white-is-transparent");
    // Black border with white center reads as white shape on black.
    const blackBorder = new Uint8ClampedArray([
      ...black, ...black, ...black,
      ...black, ...white, ...black,
      ...black, ...black, ...black,
    ]);
    expect(guessTipTransparencyMode(blackBorder, 3, 3)).toBe("black-is-transparent");
  });

  it("strokeDabPositions spaces dabs by diameter fraction with carry", () => {    const first = strokeDabPositions(0, 0, 10, 0, 10, 0.5, 0, true);
    expect(first.positions.map((p) => p.x)).toEqual([0, 5, 10]);
    expect(first.carryOut).toBeCloseTo(0, 9);
    // Carry shifts the next segment so density stays even.
    const second = strokeDabPositions(10, 0, 14, 0, 10, 0.5, 2, false);
    expect(second.positions.map((p) => p.x)).toEqual([13]);
    expect(second.carryOut).toBeCloseTo(1, 9);
    // Degenerate segments still stamp once at the origin.
    const dot = strokeDabPositions(4, 4, 4, 4, 8, 0.15, 0, true);
    expect(dot.positions).toEqual([{ x: 4, y: 4 }]);
  });

  it("paintSoftDab fades edges and honors the tip mask", () => {
    const soft = new Uint8ClampedArray(16 * 16 * 4);
    paintSoftDab(soft, 16, 16, 8, 8, 8, "soft", 0.5, null, { r: 255, g: 0, b: 0, a: 255 }, 1);
    const center = soft[(8 * 16 + 8) * 4 + 3] ?? 0;
    const edge = soft[(4 * 16 + 8) * 4 + 3] ?? 0;
    expect(center).toBe(255);
    expect(edge).toBeGreaterThanOrEqual(0);
    expect(edge).toBeLessThan(center);
    // Opaque blacks in the tip block paint; whites let it through.
    const masked = new Uint8ClampedArray(16 * 16 * 4);
    paintSoftDab(
      masked, 16, 16, 8, 8, 8, "image", 1, tipOf([255, 0, 0, 255]),
      { r: 255, g: 0, b: 0, a: 255 }, 1,
    );
    const maskedCenter = masked[(8 * 16 + 8) * 4 + 3] ?? 0;
    expect(maskedCenter).toBeLessThanOrEqual(center);
    // Image tips stamp their own mask across the full square footprint,
    // without the circular soft falloff at the corners.
    const solidTip = { width: 1, height: 1, alpha: new Uint8Array([255]) };
    const square = new Uint8ClampedArray(16 * 16 * 4);
    paintSoftDab(
      square, 16, 16, 8, 8, 8, "image", 1, solidTip,
      { r: 255, g: 0, b: 0, a: 255 }, 1,
    );
    expect((square[(4 * 16 + 4) * 4 + 3] ?? 0)).toBe(255);
    expect((square[(4 * 16 + 11) * 4 + 3] ?? 0)).toBe(255);
    expect((square[(3 * 16 + 3) * 4 + 3] ?? 0)).toBe(0);
    expect((square[(12 * 16 + 12) * 4 + 3] ?? 0)).toBe(0);
    // A null image tip paints nothing, and pixel kind is a no-op here.
    const empty = new Uint8ClampedArray(16 * 16 * 4);
    paintSoftDab(empty, 16, 16, 8, 8, 8, "image", 1, null, { r: 255, g: 0, b: 0, a: 255 }, 1);
    expect(Array.from(empty).every((v) => v === 0)).toBe(true);
    const pixel = new Uint8ClampedArray(16 * 16 * 4);
    paintSoftDab(pixel, 16, 16, 8, 8, 8, "pixel", 1, null, { r: 255, g: 0, b: 0, a: 255 }, 1);
    expect(Array.from(pixel).every((v) => v === 0)).toBe(true);
  });

  it("clamps flow, fuzzy and grain settings", () => {
    expect(clampBrushFlow(1)).toBe(1);
    expect(clampBrushFlow(0)).toBe(0.01);
    expect(clampBrushFlow(9)).toBe(1);
    expect(clampBrushFlow(Number.NaN)).toBe(DEFAULT_BRUSH_FLOW);
    expect(clampPaintFuzzy(0.5)).toBe(0.5);
    expect(clampPaintFuzzy(-1)).toBe(0);
    expect(clampPaintFuzzy(2)).toBe(1);
    expect(clampPaintFuzzy(Number.NaN)).toBe(DEFAULT_PAINT_FUZZY);
    expect(clampPaintGrainStrength(0.4)).toBe(0.4);
    expect(clampPaintGrainStrength(3)).toBe(1);
    expect(clampPaintGrainStrength(Number.NaN)).toBe(DEFAULT_PAINT_GRAIN_STRENGTH);
    expect(clampPaintGrainScale(8)).toBe(8);
    expect(clampPaintGrainScale(1)).toBe(2);
    expect(clampPaintGrainScale(200)).toBe(64);
    expect(clampPaintGrainScale(Number.NaN)).toBe(DEFAULT_PAINT_GRAIN_SCALE);
  });

  it("hashDabRandom is deterministic and uniform in 0..1", () => {
    expect(hashDabRandom(7, 42)).toBe(hashDabRandom(7, 42));
    expect(hashDabRandom(7, 42)).not.toBe(hashDabRandom(7, 43));
    expect(hashDabRandom(7, 42)).not.toBe(hashDabRandom(8, 42));
    for (let i = 0; i < 50; i += 1) {
      const v = hashDabRandom(3, i);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("pixelSprayAllow keeps everything at density 1 and nothing at 0", () => {
    for (let x = 0; x < 8; x += 1) {
      for (let y = 0; y < 8; y += 1) {
        expect(pixelSprayAllow(7, 3, x, y, 1)).toBe(true);
        expect(pixelSprayAllow(7, 3, x, y, 0)).toBe(false);
        expect(pixelSprayAllow(7, 3, x, y, -1)).toBe(false);
      }
    }
  });

  it("ditherPaintColor keeps full base opacity under dithering", () => {
    const base = { r: 10, g: 20, b: 30, a: 200 };
    const pressured = { r: 10, g: 20, b: 30, a: 100 };
    expect(ditherPaintColor(base, pressured, true)).toEqual({ r: 10, g: 20, b: 30, a: 200 });
    expect(ditherPaintColor(base, pressured, false)).toEqual(pressured);
    expect(ditherPaintColor(base, base, true)).toEqual(base);
  });

  it("pixelSprayAllow is deterministic per pixel and varies across pixels and strokes", () => {
    expect(pixelSprayAllow(7, 3, 2, 5, 0.5)).toBe(pixelSprayAllow(7, 3, 2, 5, 0.5));
    const kept = new Set<string>();
    const total = 16 * 16;
    let hits = 0;
    for (let x = 0; x < 16; x += 1) {
      for (let y = 0; y < 16; y += 1) {
        if (pixelSprayAllow(7, 3, x, y, 0.5)) {
          hits += 1;
          kept.add(`${x},${y}`);
        }
      }
    }
    // Roughly half kept, and a different salt gives a different pattern.
    expect(hits).toBeGreaterThan(total * 0.25);
    expect(hits).toBeLessThan(total * 0.75);
    expect(kept.size).toBe(hits);
    let sameSaltHits = 0;
    for (let x = 0; x < 16; x += 1) {
      for (let y = 0; y < 16; y += 1) {
        if (pixelSprayAllow(7, 99, x, y, 0.5) && kept.has(`${x},${y}`)) {
          sameSaltHits += 1;
        }
      }
    }
    expect(sameSaltHits).toBeLessThan(hits);
  });



  it("fuzzy jitter stays bounded and off means identity", () => {
    const off = { fuzzy: 0, seed: 5, dabIndex: 9, grainStrength: 0, grainScale: 8, grainSeed: 5 };
    expect(paintDabFuzzyAlpha(off)).toBe(1);
    expect(paintDabFuzzySize(off, 12)).toBe(12);
    expect(paintDabFuzzyOffset(off, 12)).toEqual({ x: 0, y: 0 });
    const on = { ...off, fuzzy: 1 };
    expect(paintDabFuzzyAlpha(on)).toBeGreaterThanOrEqual(0.25);
    expect(paintDabFuzzyAlpha(on)).toBeLessThanOrEqual(1);
    expect(paintDabFuzzySize(on, 12)).toBeGreaterThanOrEqual(6);
    expect(paintDabFuzzySize(on, 12)).toBeLessThanOrEqual(18);
    const offset = paintDabFuzzyOffset(on, 12);
    expect(Math.abs(offset.x)).toBeLessThanOrEqual(3);
    expect(Math.abs(offset.y)).toBeLessThanOrEqual(3);
  });

  it("paper grain is anchored, smooth and strength-gated", () => {
    expect(paintGrainValue(10, 10, 8, 3)).toBe(paintGrainValue(10, 10, 8, 3));
    expect(paintGrainValue(10, 10, 8, 3)).not.toBe(paintGrainValue(40, 40, 8, 3));
    for (const [x, y] of [[0, 0], [5, 9], [33, 21]] as Array<[number, number]>) {
      const v = paintGrainValue(x, y, 8, 3);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
    const off = { fuzzy: 0, seed: 1, dabIndex: 0, grainStrength: 0, grainScale: 8, grainSeed: 1 };
    expect(paintGrainFactor(off, 10, 10)).toBe(1);
    const on = { ...off, grainStrength: 1 };
    expect(paintGrainFactor(on, 10, 10)).toBe(paintGrainValue(10, 10, 8, 1));
  });

  it("grain reduces dab alpha without touching the core logic", () => {    const red = { r: 255, g: 0, b: 0, a: 255 };
    const plain = new Uint8ClampedArray(32 * 32 * 4);
    paintSoftDab(plain, 32, 32, 16, 16, 16, "soft", 1, null, red, 1);
    const grained = new Uint8ClampedArray(32 * 32 * 4);
    const jitter = {
      fuzzy: 0, seed: 11, dabIndex: 0, grainStrength: 1, grainScale: 2, grainSeed: 11,
    };
    paintSoftDab(grained, 32, 32, 16, 16, 16, "soft", 1, null, red, 1, undefined, "normal", jitter);
    const plainAlpha = plain[(16 * 32 + 16) * 4 + 3] ?? 0;
    const grainedAlpha = grained[(16 * 32 + 16) * 4 + 3] ?? 0;
    expect(plainAlpha).toBe(255);
    expect(grainedAlpha).toBeGreaterThan(0);
    expect(grainedAlpha).toBeLessThanOrEqual(255);
    expect(Array.from(grained)).not.toEqual(Array.from(plain));
  });

  it("pressure curves map 0..1 with linear/soft/firm response", () => {
    expect(parsePressureCurve("soft")).toBe("soft");
    expect(parsePressureCurve("firm")).toBe("firm");
    expect(parsePressureCurve("linear")).toBe("linear");
    expect(parsePressureCurve("wobbly")).toBe("linear");
    expect(parsePressureCurve(undefined)).toBe("linear");
    expect(evalPressureCurve("linear", 0.5)).toBeCloseTo(0.5, 9);
    expect(evalPressureCurve("soft", 0.25)).toBeCloseTo(0.5, 9);
    expect(evalPressureCurve("firm", 0.5)).toBeCloseTo(0.25, 9);
    expect(evalPressureCurve("soft", 0)).toBe(0);
    expect(evalPressureCurve("firm", 1)).toBe(1);
    expect(evalPressureCurve("linear", -2)).toBe(0);
    expect(evalPressureCurve("linear", 9)).toBe(1);
    expect(evalPressureCurve("soft", Number.NaN)).toBe(1);
  });

  it("dual tip masks the primary coverage", () => {
    const white = tipOf([255, 255, 255, 255]);
    const black = tipOf([0, 0, 0, 0]);
    expect(applyPaintDualTip(0.8, null, 0, 0)).toBe(0.8);
    expect(applyPaintDualTip(0.8, { tip: white, scale: 1, strength: 1 }, 0, 0)).toBeCloseTo(0.8, 9);
    expect(applyPaintDualTip(0.8, { tip: black, scale: 1, strength: 1 }, 0, 0)).toBe(0);
    expect(applyPaintDualTip(0.8, { tip: black, scale: 1, strength: 0 }, 0, 0)).toBeCloseTo(0.8, 9);
    expect(applyPaintDualTip(0.8, { tip: black, scale: 1, strength: 0.5 }, 0, 0)).toBeCloseTo(0.4, 9);
    expect(clampPaintDualScale(0)).toBe(0.25);
    expect(clampPaintDualScale(9)).toBe(4);
    expect(clampPaintDualScale(Number.NaN)).toBe(DEFAULT_PAINT_DUAL_SCALE);
    expect(clampPaintDualStrength(2)).toBe(1);
    expect(clampPaintDualStrength(-1)).toBe(0);
    expect(clampPaintDualStrength(Number.NaN)).toBe(DEFAULT_PAINT_DUAL_STRENGTH);
  });

  it("dual tip blocks paintSoftDab at full strength", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const black = tipOf([0, 0, 0, 0]);
    const blocked = new Uint8ClampedArray(16 * 16 * 4);
    paintSoftDab(
      blocked, 16, 16, 8, 8, 12, "soft", 1, null, red, 1,
      undefined, "normal", undefined, { tip: black, scale: 1, strength: 1 },
    );
    expect(Array.from(blocked).every((v) => v === 0)).toBe(true);
  });

  it("normalizes pointer tilt to magnitude and azimuth", () => {
    expect(normalizePointerTilt(0, 0)).toEqual({ magnitude: 0, azimuth: 0 });
    expect(normalizePointerTilt(90, 0).magnitude).toBeCloseTo(1, 9);
    expect(normalizePointerTilt(45, 0).magnitude).toBeCloseTo(0.5, 9);
    expect(normalizePointerTilt(200, 0).magnitude).toBe(1);
    expect(normalizePointerTilt(0, 90).azimuth).toBeCloseTo(Math.PI / 2, 9);
    expect(normalizePointerTilt(Number.NaN, 0).magnitude).toBe(0);
    expect(clampPaintDynamicsAmount(0.4)).toBe(0.4);
    expect(clampPaintDynamicsAmount(3)).toBe(1);
    expect(clampPaintDynamicsAmount(Number.NaN)).toBe(0);
  });

  it("tilt grows size and speed fades flow", () => {
    expect(paintTiltSizeGain(0, 1)).toBe(1);
    expect(paintTiltSizeGain(1, 1)).toBe(2);
    expect(paintTiltSizeGain(0.5, 0)).toBe(1);
    expect(paintSpeedFlowGain(0, 1)).toBe(1);
    expect(paintSpeedFlowGain(1, 1)).toBe(0);
    expect(paintSpeedFlowGain(1, 0)).toBe(1);
    expect(paintSpeedFlowGain(0.5, 0.5)).toBeCloseTo(0.75, 9);
  });

  it("tracks stroke speed from travel over time", () => {
    expect(strokeSpeedNorm(0, 10)).toBe(0);
    expect(strokeSpeedNorm(30, 10)).toBe(1);
    expect(strokeSpeedNorm(15, 10)).toBeCloseTo(0.5, 9);
    expect(strokeSpeedNorm(10, 0)).toBe(0);
    expect(smoothStrokeVelocity(0, 1, 0)).toBe(1);
    const stepped = smoothStrokeVelocity(0, 1, 120);
    expect(stepped).toBeGreaterThan(0);
    expect(stepped).toBeLessThan(1);
    expect(smoothStrokeVelocity(0.5, 0.5, 50)).toBeCloseTo(0.5, 9);
  });

  it("rotates tip lookups and blends dab angles on the short arc", () => {
    expect(parseTipAngleMode("direction")).toBe("direction");
    expect(parseTipAngleMode("spin")).toBe("none");
    expect(rotateDabUV(1, 0, 0)).toEqual({ u: 1, v: 0 });
    const quarter = rotateDabUV(1, 0, Math.PI / 2);
    expect(quarter.u).toBeCloseTo(0, 9);
    expect(quarter.v).toBeCloseTo(-1, 9);
    expect(blendDabAngle(0, Math.PI, 0.5)).toBeCloseTo(Math.PI / 2, 9);
    // 350° -> 10° blends through 0°, not the long way around.
    const wrapped = blendDabAngle((350 * Math.PI) / 180, (10 * Math.PI) / 180, 0.5);
    const normalized = ((wrapped % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    expect(normalized).toBeCloseTo(0, 6);
  });

  it("tip rotation turns an asymmetric image tip", () => {    const red = { r: 255, g: 0, b: 0, a: 255 };
    const quadrant = tipOf([0, 255, 0, 0]);
    const straight = new Uint8ClampedArray(32 * 32 * 4);
    paintSoftDab(straight, 32, 32, 16, 16, 16, "image", 1, { width: 2, height: 2, alpha: quadrant.alpha }, red, 1);
    const rotated = new Uint8ClampedArray(32 * 32 * 4);
    paintSoftDab(
      rotated, 32, 32, 16, 16, 16, "image", 1, { width: 2, height: 2, alpha: quadrant.alpha },
      red, 1, undefined, "normal", undefined, undefined, Math.PI / 2,
    );
    const straightTop = straight[(12 * 32 + 16) * 4 + 3] ?? 0;
    const rotatedTop = rotated[(12 * 32 + 16) * 4 + 3] ?? 0;
    expect(straightTop).toBe(255);
    expect(rotatedTop).toBe(0);
  });

  it("airbrush scheduling emits timed dabs with carry", () => {    expect(clampAirbrushRate(10)).toBe(10);
    expect(clampAirbrushRate(0)).toBe(0);
    expect(clampAirbrushRate(99)).toBe(99);
    expect(clampAirbrushRate(999)).toBe(GNUMARUS_MAX_AIRBRUSH_RATE);
    expect(GNUMARUS_MAX_AIRBRUSH_RATE).toBe(240);
    expect(GNUMARUS_AIRBRUSH_TICK_MS).toBe(16);
    expect(clampAirbrushRate(-1)).toBe(0);
    expect(clampAirbrushRate(Number.NaN)).toBe(DEFAULT_AIRBRUSH_RATE);
    expect(airbrushDabsDue(1000, 10, 0)).toEqual({ count: 10, carryOut: 0 });
    expect(airbrushDabsDue(0, 10, 0)).toEqual({ count: 0, carryOut: 0 });
    expect(airbrushDabsDue(1000, 0, 0)).toEqual({ count: 0, carryOut: 0 });
    const partial = airbrushDabsDue(50, 10, 0);
    expect(partial.count).toBe(0);
    expect(partial.carryOut).toBeCloseTo(0.5, 9);
    const completes = airbrushDabsDue(50, 10, partial.carryOut);
    expect(completes.count).toBe(1);
    expect(completes.carryOut).toBeCloseTo(0, 9);
  });

  it("snaps symmetry axes to half-pixel steps", () => {
    expect(snapSymmetryAxis(0)).toBe(0);
    expect(snapSymmetryAxis(10.5)).toBe(10.5);
    expect(snapSymmetryAxis(10.2)).toBe(10);
    expect(snapSymmetryAxis(10.3)).toBe(10.5);
    expect(snapSymmetryAxis(10.74)).toBe(10.5);
    expect(snapSymmetryAxis(10.76)).toBe(11);
    expect(snapSymmetryAxis(Number.NaN)).toBe(0);
    expect(snapSymmetryAxis(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it("mirrors segments across texture axes", () => {
    expect(parseSymmetryMode("mirror-x")).toBe("mirror-x");
    expect(parseSymmetryMode("mirror-y")).toBe("mirror-y");
    expect(parseSymmetryMode("both")).toBe("both");
    expect(parseSymmetryMode("off")).toBe("off");
    expect(parseSymmetryMode("diagonal")).toBe("off");
    expect(mirrorSegmentEnds(0, 0, 10, 10, 64, 64, "off")).toEqual([]);
    expect(mirrorSegmentEnds(16, 32, 16, 32, 64, 64, "mirror-x")).toEqual([
      { x0: 47, y0: 32, x1: 47, y1: 32 },
    ]);
    expect(mirrorSegmentEnds(16, 32, 16, 32, 64, 64, "mirror-y")).toEqual([
      { x0: 16, y0: 31, x1: 16, y1: 31 },
    ]);
    expect(mirrorSegmentEnds(0, 0, 10, 10, 64, 64, "both")).toEqual([
      { x0: 63, y0: 0, x1: 53, y1: 10 },
      { x0: 0, y0: 63, x1: 10, y1: 53 },
      { x0: 63, y0: 63, x1: 53, y1: 53 },
    ]);
  });

  it("mirrors segments around a configurable axis", () => {
    // Center axis matches the legacy center mirror exactly.
    expect(mirrorSegmentEndsOnAxis(16, 32, 16, 32, 31.5, 31.5, "mirror-x")).toEqual([
      { x0: 47, y0: 32, x1: 47, y1: 32 },
    ]);
    // Offset axis shifts the mirror: 2*40 - 16 = 64.
    expect(mirrorSegmentEndsOnAxis(16, 32, 16, 32, 40, 31.5, "mirror-x")).toEqual([
      { x0: 64, y0: 32, x1: 64, y1: 32 },
    ]);
    expect(mirrorSegmentEndsOnAxis(16, 20, 30, 40, 31.5, 10, "mirror-y")).toEqual([
      { x0: 16, y0: 0, x1: 30, y1: -20 },
    ]);
    expect(mirrorSegmentEndsOnAxis(0, 0, 10, 10, 31.5, 31.5, "off")).toEqual([]);
    // Fractional axes round to whole pixels.
    expect(mirrorSegmentEndsOnAxis(16, 0, 16, 0, 10.2, 0, "mirror-x")).toEqual([
      { x0: 4, y0: 0, x1: 4, y1: 0 },
    ]);
  });

  it("smudge mixes pickup paint with the brush color", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const blue = { r: 0, g: 0, b: 255, a: 255 };
    expect(smudgeMixColor(red, blue, 0)).toEqual(red);
    expect(smudgeMixColor(red, blue, 1)).toEqual(blue);
    expect(smudgeMixColor(red, blue, 0.5)).toEqual({ r: 128, g: 0, b: 128, a: 255 });
    expect(clampPaintSmudgeRate(2)).toBe(1);
    expect(clampPaintSmudgeRate(Number.NaN)).toBe(DEFAULT_PAINT_SMUDGE_RATE);
    expect(clampPaintSmudgeWet(-1)).toBe(0);
    expect(clampPaintSmudgeWet(Number.NaN)).toBe(DEFAULT_PAINT_SMUDGE_WET);
    expect(smudgeDabAlpha(0.3, 0)).toBe(0.3);
    expect(smudgeDabAlpha(0.3, 1)).toBe(1);
    expect(smudgeDabAlpha(1, 1)).toBe(1);
  });

  it("dry smudge drags paint instead of laying brush color", () => {
    const buffer = new Uint8ClampedArray(32 * 32 * 4);
    buffer[(16 * 32 + 20) * 4] = 255;
    buffer[(16 * 32 + 20) * 4 + 3] = 255;
    const blue = { r: 0, g: 0, b: 255, a: 255 };
    const smeared = new Uint8ClampedArray(buffer);
    paintSoftDab(
      smeared, 32, 32, 20, 16, 8, "soft", 1, null, blue, 1,
      undefined, "normal", undefined, undefined, 0, { rate: 1, wet: 0 },
    );
    // Center samples the red texel and paints it instead of blue.
    const moved = smeared[(16 * 32 + 22) * 4] ?? 0;
    const movedBlue = smeared[(16 * 32 + 22) * 4 + 2] ?? 0;
    expect(moved).toBeGreaterThan(movedBlue);
    // Wet smudge paints mostly brush color.
    const wet = new Uint8ClampedArray(buffer);
    paintSoftDab(
      wet, 32, 32, 16, 16, 8, "soft", 1, null, blue, 1,
      undefined, "normal", undefined, undefined, 0, { rate: 1, wet: 1 },
    );
    expect(wet[(16 * 32 + 16) * 4 + 2]).toBe(255);
  });
});

describe("selection-clipped soft dabs", () => {
  const leftHalf = {
    allow: (x: number): boolean => x < 8,
    colorFor: (_x: number, _y: number, base: { r: number; g: number; b: number; a: number }): { r: number; g: number; b: number; a: number } => base,
  };
  const red = { r: 255, g: 0, b: 0, a: 255 };

  it("paintSoftDab writes only inside the gate", () => {
    const buffer = new Uint8ClampedArray(16 * 16 * 4);
    paintSoftDab(
      buffer, 16, 16, 8, 8, 10, "soft", 1, null, red, 1,
      undefined, "normal", undefined, undefined, 0, undefined, "off", leftHalf,
    );
    expect(buffer[(8 * 16 + 7) * 4 + 3]).toBeGreaterThan(0);
    for (let y = 0; y < 16; y += 1) {
      for (let x = 8; x < 16; x += 1) {
        expect(buffer[(y * 16 + x) * 4 + 3]).toBe(0);
      }
    }
  });

  it("stampPaintDabCoverage fills overlapping dabs up to the alpha ceiling and keeps higher pressure", () => {
    const tip: GnumarusPaintTipImage = { width: 1, height: 1, alpha: Uint8Array.from([128]) };
    const mask = new Uint8Array(16 * 16);
    // One partial dab lands at coverage * alpha.
    stampPaintDabCoverage(mask, 16, 16, 8.5, 8.5, 10, "image", 1, tip, 0.8, undefined, null, 0, "off", undefined, 1, true);
    const first = mask[8 * 16 + 8] ?? 0;
    expect(first).toBe(Math.round((128 / 255) * 0.8 * 255));
    // A second identical dab fills toward the ceiling without exceeding it.
    stampPaintDabCoverage(mask, 16, 16, 8.5, 8.5, 10, "image", 1, tip, 0.8, undefined, null, 0, "off", undefined, 1, true);
    const second = mask[8 * 16 + 8] ?? 0;
    expect(second).toBeGreaterThan(first);
    expect(second).toBeLessThan(Math.round(0.8 * 255));
    // A later lower-pressure dab never lowers earlier coverage.
    stampPaintDabCoverage(mask, 16, 16, 8.5, 8.5, 10, "image", 1, tip, 0.3, undefined, null, 0, "off", undefined, 1, true);
    expect(mask[8 * 16 + 8]).toBe(second);
    // A later higher-pressure dab raises coverage toward the new ceiling.
    stampPaintDabCoverage(mask, 16, 16, 8.5, 8.5, 10, "image", 1, tip, 1, undefined, null, 0, "off", undefined, 1, true);
    const raised = mask[8 * 16 + 8] ?? 0;
    expect(raised).toBeGreaterThan(second);
    expect(raised).toBeLessThanOrEqual(255);
    // Default (paint wash) keeps the legacy max-union behavior.
    const union = new Uint8Array(16 * 16);
    stampPaintDabCoverage(union, 16, 16, 8.5, 8.5, 10, "image", 1, tip, 0.8);
    stampPaintDabCoverage(union, 16, 16, 8.5, 8.5, 10, "image", 1, tip, 0.8);
    expect(union[8 * 16 + 8]).toBe(first);
  });

  it("stampPaintDabCoverage stamps only inside the gate", () => {
    const mask = new Uint8Array(16 * 16);
    stampPaintDabCoverage(mask, 16, 16, 8, 8, 10, "soft", 1, null, 1, undefined, undefined, 0, "off", leftHalf);
    expect(mask[8 * 16 + 7]).toBeGreaterThan(0);
    for (let y = 0; y < 16; y += 1) {
      for (let x = 8; x < 16; x += 1) {
        expect(mask[y * 16 + x]).toBe(0);
      }
    }
  });
});

describe("soft dab rim anti-aliasing", () => {
  const red = { r: 255, g: 0, b: 0, a: 255 };

  it("softRimCoverage fades partial overlaps and vanishes far out", () => {
    // Quarter-pixel taps around a rim point give a mid value, far points zero.
    const mid = softRimCoverage(0.9, 0, 0.25, 0.5, null);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
    expect(softRimCoverage(3, 0, 0.25, 0.5, null)).toBe(0);
    // Matches a manual 2x2 average of the analytic falloff.
    const taps = [
      [0.65, -0.25],
      [1.15, -0.25],
      [0.65, 0.25],
      [1.15, 0.25],
    ].map(([u, v]) => {
      const r = Math.sqrt(u * u + v * v);
      if (!(r < 1)) {
        return 0;
      }
      const t = (r - 0.5) / 0.5;
      return 0.5 * (1 + Math.cos(Math.PI * t));
    });
    const expected = (taps[0]! + taps[1]! + taps[2]! + taps[3]!) / 4;
    expect(mid).toBeCloseTo(expected, 9);
  });

  it("a size-1 soft dab centered between pixels still deposits paint", () => {
    // Dab center exactly on integer coords: every pixel center sits on or
    // past the rim, which used to paint nothing at all.
    const buffer = new Uint8ClampedArray(16 * 16 * 4);
    paintSoftDab(buffer, 16, 16, 8, 8, 1, "soft", 0.5, null, red, 1);
    let total = 0;
    for (let i = 3; i < buffer.length; i += 4) {
      total += buffer[i] ?? 0;
    }
    expect(total).toBeGreaterThan(0);
    // The deposit stays local to the dab footprint.
    expect(buffer[(0 * 16 + 0) * 4 + 3]).toBe(0);
    expect(buffer[(15 * 16 + 15) * 4 + 3]).toBe(0);
  });

  it("a size-1 soft dab centered on a pixel deposits a partial dot", () => {
    // Like a resampled tip, a tiny dab never punches a fully opaque
    // peak: size 1 lands around 40% (matches a real soft-brush stroke).
    const buffer = new Uint8ClampedArray(16 * 16 * 4);
    paintSoftDab(buffer, 16, 16, 8.5, 8.5, 1, "soft", 0.5, null, red, 1);
    const center = buffer[(8 * 16 + 8) * 4 + 3] ?? 0;
    expect(center).toBeGreaterThan(50);
    expect(center).toBeLessThan(150);
  });

  it("softDabGain caps small-dab peaks and leaves large dabs alone", () => {
    expect(softDabGain(0)).toBe(0);
    expect(softDabGain(-3)).toBe(0);
    expect(softDabGain(1)).toBeCloseTo(0.22, 9);
    expect(softDabGain(2)).toBeCloseTo(0.45, 9);
    expect(softDabGain(4)).toBeCloseTo(0.91, 9);
    expect(softDabGain(64)).toBe(1);
  });

  it("a size-1 coverage mask stamp is never empty", () => {
    const mask = new Uint8Array(16 * 16);
    stampPaintDabCoverage(mask, 16, 16, 8, 8, 1, "soft", 0.5, null, 1);
    let total = 0;
    for (const v of mask) {
      total += v ?? 0;
    }
    expect(total).toBeGreaterThan(0);
  });
});

describe("soft dab AA footprint", () => {
  const red = { r: 255, g: 0, b: 0, a: 255 };

  it("stretches the falloff half a pixel past the nominal disk", () => {
    // Hard disk, diameter 2 centered on a pixel center: the 2x2 core paints
    // at the resampled-tip peak (gain-capped), the pixel just
    // past the rim gets partial AA coverage instead of vanishing, and two
    // pixels out stays empty.
    const buffer = new Uint8ClampedArray(16 * 16 * 4);
    paintSoftDab(buffer, 16, 16, 8.5, 8.5, 2, "soft", 1, null, red, 1);
    const core = buffer[(8 * 16 + 8) * 4 + 3] ?? 0;
    expect(core).toBeGreaterThan(100);
    expect(core).toBeLessThan(140);
    const fringe = buffer[(9 * 16 + 8) * 4 + 3] ?? 0;
    expect(fringe).toBeGreaterThan(0);
    expect(fringe).toBeLessThan(255);
    expect(buffer[(10 * 16 + 8) * 4 + 3]).toBe(0);
  });
});

describe("tip dynamics", () => {
  it("clamps scatter, count, fixed angle, roundness and jitter floors", () => {
    expect(DEFAULT_PAINT_SCATTER).toBe(0);
    expect(clampPaintScatter(Number.NaN)).toBe(0);
    expect(clampPaintScatter(-1)).toBe(0);
    expect(clampPaintScatter(99)).toBe(GNUMARUS_MAX_PAINT_SCATTER);
    expect(clampPaintScatter(1.5)).toBe(1.5);
    expect(DEFAULT_PAINT_COUNT).toBe(1);
    expect(clampPaintCount(Number.NaN)).toBe(1);
    expect(clampPaintCount(0)).toBe(1);
    expect(clampPaintCount(1.6)).toBe(2);
    expect(clampPaintCount(99)).toBe(GNUMARUS_MAX_PAINT_COUNT);
    expect(DEFAULT_TIP_FIXED_ANGLE).toBe(0);
    expect(clampTipFixedAngle(Number.NaN)).toBe(0);
    expect(clampTipFixedAngle(-30)).toBe(330);
    expect(clampTipFixedAngle(720)).toBe(0);
    expect(clampTipFixedAngle(45)).toBe(45);
    expect(DEFAULT_PAINT_ROUNDNESS).toBe(1);
    expect(clampPaintRoundness(Number.NaN)).toBe(1);
    expect(clampPaintRoundness(0)).toBeCloseTo(0.05, 9);
    expect(clampPaintRoundness(2)).toBe(1);
    expect(DEFAULT_PAINT_JITTER_MIN).toBe(1);
    expect(clampPaintJitterMin(Number.NaN)).toBe(1);
    expect(clampPaintJitterMin(0)).toBeCloseTo(0.01, 9);
    expect(clampPaintJitterMin(2)).toBe(1);
    expect(parseTipAngleMode("fixed")).toBe("fixed");
    expect(parseTipAngleMode("direction")).toBe("direction");
    expect(parseTipAngleMode("diagonal")).toBe("none");
    expect(parseTipAngleMode(undefined)).toBe("none");
  });

  it("identity settings paint exactly like the legacy path", () => {
    for (let dab = 0; dab < 16; dab += 1) {
      expect(resolveTipDabCount(1, 0, 7, dab)).toBe(1);
      expect(resolveTipDabCount(5, 0, 7, dab)).toBe(5);
      expect(tipDabScatterOffset(0, false, 10, 7, dab, 0.3)).toEqual({ x: 0, y: 0 });
      expect(tipDabScatterOffset(0, true, 10, 7, dab, 0.3)).toEqual({ x: 0, y: 0 });
      expect(tipDabSizeFactor(0, 1, 7, dab)).toBe(1);
      expect(tipDabSizeFactor(0, 0.2, 7, dab)).toBe(1);
      expect(tipDabAngle("none", 45, 0.7, 0, 7, dab)).toBe(0);
      expect(tipDabAngle("direction", 45, 0.7, 0, 7, dab)).toBe(0.7);
      expect(tipDabAngle("fixed", 45, 0.7, 0, 7, dab)).toBeCloseTo(Math.PI / 4, 12);
      expect(tipDabRoundness(0.6, 0, 0.2, 7, dab)).toBeCloseTo(0.6, 12);
      const red = { r: 255, g: 0, b: 0, a: 255 };
      expect(applyTipColorDynamics(red, 0, 0, 0, 7, dab, false)).toBe(red);
      expect(applyTipColorDynamics(red, 1, 1, 1, 7, dab, true)).toBe(red);
    }
  });

  it("stays within bounds and deterministic per channel", () => {
    for (let dab = 0; dab < 64; dab += 1) {
      const off = tipDabScatterOffset(2, false, 10, 7, dab, 0);
      expect(Math.sqrt(off.x * off.x + off.y * off.y)).toBeLessThanOrEqual(10 + 1e-9);
      const disk = tipDabScatterOffset(2, true, 10, 7, dab, 0);
      expect(Math.sqrt(disk.x * disk.x + disk.y * disk.y)).toBeLessThanOrEqual(10 + 1e-9);
      const count = resolveTipDabCount(4, 1, 7, dab);
      expect(count).toBeGreaterThanOrEqual(1);
      expect(count).toBeLessThanOrEqual(8);
      expect(Number.isInteger(count)).toBe(true);
      const factor = tipDabSizeFactor(1, 0.5, 7, dab);
      expect(factor).toBeGreaterThanOrEqual(0.5 - 1e-12);
      expect(factor).toBeLessThanOrEqual(1 + 1e-12);
      const round = tipDabRoundness(1, 1, 0.5, 7, dab);
      expect(round).toBeGreaterThanOrEqual(0.5 - 1e-12);
      expect(round).toBeLessThanOrEqual(1);
      const angle = tipDabAngle("none", 0, 0, 1, 7, dab);
      expect(Math.abs(angle)).toBeLessThanOrEqual(Math.PI + 1e-12);
    }
    expect(tipDabAngle("none", 0, 0, 1, 7, 3)).toBe(tipDabAngle("none", 0, 0, 1, 7, 3));
    // Distinct channels produce distinct streams over a stroke.
    const size: number[] = [];
    const hue: number[] = [];
    for (let dab = 0; dab < 32; dab += 1) {
      size.push(tipDabSizeFactor(1, 0, 7, dab));
      hue.push(tipDynamicsRandom(7, dab, 9917));
    }
    expect(new Set(size).size).toBeGreaterThan(1);
    expect(size).not.toEqual(hue);
    for (let dab = 0; dab < 32; dab += 1) {
      expect(tipDynamicsRandom(7, dab, 9917)).toBeGreaterThanOrEqual(0);
      expect(tipDynamicsRandom(7, dab, 9917)).toBeLessThan(1);
    }
  });

  it("hue jitter wraps the wheel and saturation/lightness clamp", () => {
    const red = { r: 255, g: 0, b: 0, a: 200 };
    const shifted = applyTipColorDynamics(red, 1, 0, 0, 7, 3, false);
    expect(shifted.a).toBe(200);
    expect(shifted).not.toEqual(red);
    // Full desaturation jitter can reach gray; alpha is always preserved.
    for (let dab = 0; dab < 32; dab += 1) {
      const out = applyTipColorDynamics(red, 0, 1, 1, 7, dab, false);
      expect(out.a).toBe(200);
      for (const channel of [out.r, out.g, out.b]) {
        expect(channel).toBeGreaterThanOrEqual(0);
        expect(channel).toBeLessThanOrEqual(255);
      }
    }
  });

  it("roundness 1 with angle 0 renders bit-identical dabs", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const plain = new Uint8ClampedArray(32 * 32 * 4);
    const explicit = new Uint8ClampedArray(32 * 32 * 4);
    paintSoftDab(plain, 32, 32, 16, 16, 20, "soft", 0.5, null, red, 1);
    paintSoftDab(explicit, 32, 32, 16, 16, 20, "soft", 0.5, null, red, 1, undefined, "normal", undefined, null, 0, undefined, "off", undefined, 1);
    expect(explicit).toEqual(plain);
    const maskPlain = new Uint8Array(32 * 32);
    const maskExplicit = new Uint8Array(32 * 32);
    stampPaintDabCoverage(maskPlain, 32, 32, 16, 16, 20, "soft", 0.5, null, 1);
    stampPaintDabCoverage(maskExplicit, 32, 32, 16, 16, 20, "soft", 0.5, null, 1, undefined, undefined, 0, "off", undefined, 1);
    expect(maskExplicit).toEqual(maskPlain);
  });

  it("roundness below 1 flattens the footprint across the angle", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const round = new Uint8ClampedArray(32 * 32 * 4);
    const flat = new Uint8ClampedArray(32 * 32 * 4);
    paintSoftDab(round, 32, 32, 16.5, 16.5, 20, "soft", 1, null, red, 1);
    paintSoftDab(flat, 32, 32, 16.5, 16.5, 20, "soft", 1, null, red, 1, undefined, "normal", undefined, null, 0, undefined, "off", undefined, 0.4);
    const alphaAt = (buffer: Uint8ClampedArray, x: number, y: number): number =>
      buffer[(y * 32 + x) * 4 + 3] ?? 0;
    // Far along +x both dabs paint; far along +y only the round one does.
    expect(alphaAt(round, 25, 16)).toBeGreaterThan(0);
    expect(alphaAt(flat, 25, 16)).toBeGreaterThan(0);
    expect(alphaAt(round, 16, 25)).toBeGreaterThan(0);
    expect(alphaAt(flat, 16, 25)).toBe(0);
  });
});
