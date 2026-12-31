import { describe, expect, it } from "vitest";
import {
  applyCoverageMask,
  applyShadeMask,
  applyAlphaPlane,
  buildShadeRemap,
  blendLayerChannel,
  blendWholePixel,
  dissolvePixelThreshold,
  buffersEqual,
  clampBrushSize,
  closeWallGaps,
  compositeBlendPixelOver,
  extractAlphaPlane,
  clampBrushSizeFloat,
  clearPixelBuffer,
  clampBrushAngle,
  compositeOver,
  createPixelBuffer,
  cropBufferBox,
  downscalePixelBufferNearest,
  drawBrushLine,
  drawBrushStamp,
  drawCubicBezier,
  drawCubicBezierCoverage,
  drawImagePatternStamp,
  drawImageStamp,
  drawLineSegment,
  drawPixelLine,
  findAlphaBoundingBox,
  floodFill,
  getPixel,
  parseBlendMode,
  normalizePointerPressure,
  parseBrushShape,
  parseBrushSource,
  parseHexColor,
  parseLayerBlendMode,
  parsePressureResponse,
  parseSelectionBrushMode,
  pressureAlphaMultiplier,
  pressureSizeInRange,
  pressureSizeMultiplier,
  rotatedStampOffsets,
  roundBrushSizeForAliased,
  setPixel,
  stampSegmentCoverage,
  type GnumarusRgba,
} from "../src/canvas/GnumarusPixelBuffer";

describe("GnumarusPixelBuffer", () => {
  it("creates a transparent buffer", () => {
    const buffer = createPixelBuffer(4, 4);
    expect(buffer.length).toBe(64);
    expect(getPixel(buffer, 4, 4, 0, 0)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });

  it("downscales to the nearest source texel", () => {
    const buffer = createPixelBuffer(4, 2);
    // Left half red, right half blue; alpha ramps per pixel.
    for (let y = 0; y < 2; y += 1) {
      for (let x = 0; x < 4; x += 1) {
        const i = (y * 4 + x) * 4;
        buffer[i] = x < 2 ? 255 : 0;
        buffer[i + 2] = x < 2 ? 0 : 255;
        buffer[i + 3] = (x + y * 4) * 16;
      }
    }
    const half = downscalePixelBufferNearest(buffer, 4, 2, 0.5);
    expect(half.width).toBe(2);
    expect(half.height).toBe(1);
    // (0,0) samples (0,0); (1,0) samples (2,0).
    expect(Array.from(half.buffer.slice(0, 8))).toEqual([255, 0, 0, 0, 0, 0, 255, 32]);
    // Invalid scales fall back to full size; tiny canvases floor at 1px.
    expect(downscalePixelBufferNearest(buffer, 4, 2, 0).width).toBe(4);
    expect(downscalePixelBufferNearest(buffer, 4, 2, 2).width).toBe(4);
    const tiny = downscalePixelBufferNearest(createPixelBuffer(1, 1), 1, 1, 0.1);
    expect([tiny.width, tiny.height]).toEqual([1, 1]);
  });

  it("sets and reads a solid pixel", () => {
    const buffer = createPixelBuffer(4, 4);
    const ok = setPixel(buffer, 4, 4, 2, 1, { r: 255, g: 0, b: 0, a: 255 });
    expect(ok).toBe(true);
    expect(getPixel(buffer, 4, 4, 2, 1)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  });

  it("rejects out-of-bounds pixels", () => {
    const buffer = createPixelBuffer(4, 4);
    expect(setPixel(buffer, 4, 4, -1, 0, { r: 1, g: 2, b: 3, a: 255 })).toBe(false);
    expect(setPixel(buffer, 4, 4, 4, 0, { r: 1, g: 2, b: 3, a: 255 })).toBe(false);
    expect(getPixel(buffer, 4, 4, 0, 9)).toBeNull();
  });

  it("clears pixels", () => {
    const buffer = createPixelBuffer(2, 2);
    setPixel(buffer, 2, 2, 0, 0, { r: 10, g: 20, b: 30, a: 255 });
    clearPixelBuffer(buffer);
    expect(getPixel(buffer, 2, 2, 0, 0)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });

  it("draws solid horizontal and diagonal lines without gaps", () => {
    const buffer = createPixelBuffer(8, 8);
    const black = { r: 0, g: 0, b: 0, a: 255 };
    drawPixelLine(buffer, 8, 8, 0, 3, 7, 3, black);
    for (let x = 0; x < 8; x += 1) {
      expect(getPixel(buffer, 8, 8, x, 3)).toEqual(black);
    }
    const diagonal = createPixelBuffer(8, 8);
    drawPixelLine(diagonal, 8, 8, 0, 0, 7, 7, black);
    for (let i = 0; i < 8; i += 1) {
      expect(getPixel(diagonal, 8, 8, i, i)).toEqual(black);
    }
  });

  it("parses hex colors", () => {
    expect(parseHexColor("#ff0000")).toEqual({ r: 255, g: 0, b: 0, a: 255 });
    expect(parseHexColor("#0f0")).toEqual({ r: 0, g: 255, b: 0, a: 255 });
    expect(parseHexColor("not-a-color")).toBeNull();
    expect(parseHexColor("#gggggg")).toBeNull();
  });

  it("composites source-over with opacity", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const blue = { r: 0, g: 0, b: 255, a: 255 };
    const dst = createPixelBuffer(2, 2);
    setPixel(dst, 2, 2, 0, 0, blue);
    const src = createPixelBuffer(2, 2);
    setPixel(src, 2, 2, 0, 0, red);
    compositeOver(dst, src, 2, 2, 1);
    expect(getPixel(dst, 2, 2, 0, 0)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
    expect(getPixel(dst, 2, 2, 1, 1)).toEqual({ r: 0, g: 0, b: 0, a: 0 });

    const half = createPixelBuffer(2, 2);
    setPixel(half, 2, 2, 0, 0, blue);
    const halfSrc = createPixelBuffer(2, 2);
    setPixel(halfSrc, 2, 2, 0, 0, red);
    compositeOver(half, halfSrc, 2, 2, 0.5);
    expect(getPixel(half, 2, 2, 0, 0)).toEqual({ r: 128, g: 0, b: 128, a: 255 });

    const empty = createPixelBuffer(2, 2);
    const emptySrc = createPixelBuffer(2, 2);
    compositeOver(empty, emptySrc, 2, 2, 1);
    expect(getPixel(empty, 2, 2, 0, 0)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });

  it("flood fills a contiguous region without leaking through barriers", () => {
    const buffer = createPixelBuffer(5, 5);
    const white = { r: 255, g: 255, b: 255, a: 255 };
    const black = { r: 0, g: 0, b: 0, a: 255 };
    const red = { r: 255, g: 0, b: 0, a: 255 };
    for (let x = 0; x < 5; x += 1) {
      setPixel(buffer, 5, 5, x, 2, black);
    }
    const filled = floodFill(buffer, 5, 5, 0, 0, white);
    expect(filled).toBe(10);
    for (let y = 0; y < 2; y += 1) {
      for (let x = 0; x < 5; x += 1) {
        expect(getPixel(buffer, 5, 5, x, y)).toEqual(white);
      }
    }
    expect(getPixel(buffer, 5, 5, 0, 2)).toEqual(black);
    for (let y = 3; y < 5; y += 1) {
      for (let x = 0; x < 5; x += 1) {
        expect(getPixel(buffer, 5, 5, x, y)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
      }
    }
    const second = floodFill(buffer, 5, 5, 0, 4, red);
    expect(second).toBe(10);
    expect(getPixel(buffer, 5, 5, 4, 4)).toEqual(red);
  });

  it("flood fill is a no-op for same color or out of bounds", () => {
    const buffer = createPixelBuffer(3, 3);
    const red = { r: 255, g: 0, b: 0, a: 255 };
    setPixel(buffer, 3, 3, 1, 1, red);
    expect(floodFill(buffer, 3, 3, 1, 1, red, undefined, "copy")).toBe(0);
    expect(floodFill(buffer, 3, 3, -1, 0, red)).toBe(0);
    expect(floodFill(buffer, 3, 3, 9, 9, red)).toBe(0);
    expect(getPixel(buffer, 3, 3, 1, 1)).toEqual(red);
  });

  it("flood fill respects channel locks", () => {
    const buffer = createPixelBuffer(2, 2);
    const target = { r: 10, g: 20, b: 30, a: 40 };
    const fill = { r: 200, g: 210, b: 220, a: 230 };
    for (let y = 0; y < 2; y += 1) {
      for (let x = 0; x < 2; x += 1) {
        setPixel(buffer, 2, 2, x, y, target);
      }
    }
    const filled = floodFill(buffer, 2, 2, 0, 0, fill, { r: true, g: false, b: false, a: false }, "copy");
    expect(filled).toBe(4);
    expect(getPixel(buffer, 2, 2, 1, 1)).toEqual({ r: 10, g: 210, b: 220, a: 230 });
  });

  it("clamps brush size and parses brush shape", () => {
    expect(clampBrushSize(1)).toBe(1);
    expect(clampBrushSize(64)).toBe(64);
    expect(clampBrushSize(0)).toBe(1);
    expect(clampBrushSize(65)).toBe(64);
    expect(clampBrushSize(3.9)).toBe(3);
    expect(clampBrushSize(Number.NaN)).toBe(1);
    expect(clampBrushSizeFloat(0.1)).toBeCloseTo(0.1, 5);
    expect(clampBrushSizeFloat(1.5)).toBeCloseTo(1.5, 5);
    expect(clampBrushSizeFloat(0)).toBeCloseTo(0.1, 5);
    expect(clampBrushSizeFloat(99)).toBe(64);
    expect(clampBrushSizeFloat(Number.NaN)).toBe(1);
    expect(roundBrushSizeForAliased(1.4)).toBe(1);
    expect(roundBrushSizeForAliased(1.5)).toBe(2);
    expect(roundBrushSizeForAliased(0.1)).toBe(1);
    expect(roundBrushSizeForAliased(0)).toBe(1);
    expect(roundBrushSizeForAliased(99)).toBe(64);
    expect(parseBrushShape("circle")).toBe("circle");
    expect(parseBrushShape("square")).toBe("square");
    expect(parseBrushShape("triangle")).toBe("square");
    expect(parseBrushShape(undefined)).toBe("square");
  });

  it("wraps painted pixels around texture edges", () => {    const buffer = createPixelBuffer(8, 8);
    const red = { r: 255, g: 0, b: 0, a: 255 };
    // Outside without wrap: nothing happens.
    expect(setPixel(buffer, 8, 8, 10, 3, red, undefined, "normal", "off")).toBe(false);
    expect(getPixel(buffer, 8, 8, 2, 3)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    // With horizontal wrap, x folds back into the texture.
    expect(setPixel(buffer, 8, 8, 10, 3, red, undefined, "normal", "x")).toBe(true);
    expect(getPixel(buffer, 8, 8, 2, 3)).toEqual(red);
    // Vertical stays clamped when only x wraps.
    expect(setPixel(buffer, 8, 8, 2, 10, red, undefined, "normal", "x")).toBe(false);
    expect(setPixel(buffer, 8, 8, 2, 10, red, undefined, "normal", "both")).toBe(true);
    expect(getPixel(buffer, 8, 8, 2, 2)).toEqual(red);
    // Strokes crossing the edge continue on the other side.
    const line = createPixelBuffer(8, 8);
    drawBrushLine(line, 8, 8, 6, 4, 10, 4, 1, "square", red, undefined, "normal", "x");
    expect(getPixel(line, 8, 8, 6, 4)).toEqual(red);
    expect(getPixel(line, 8, 8, 7, 4)).toEqual(red);
    expect(getPixel(line, 8, 8, 0, 4)).toEqual(red);
    expect(getPixel(line, 8, 8, 2, 4)).toEqual(red);
    expect(getPixel(line, 8, 8, 3, 4)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });

  it("stamps square and circle tips", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const square = createPixelBuffer(5, 5);
    drawBrushStamp(square, 5, 5, 2, 2, 3, "square", red);
    for (let y = 1; y <= 3; y += 1) {
      for (let x = 1; x <= 3; x += 1) {
        expect(getPixel(square, 5, 5, x, y)).toEqual(red);
      }
    }
    expect(getPixel(square, 5, 5, 0, 0)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    const circle = createPixelBuffer(5, 5);
    drawBrushStamp(circle, 5, 5, 2, 2, 3, "circle", red);
    expect(getPixel(circle, 5, 5, 2, 2)).toEqual(red);
    expect(getPixel(circle, 5, 5, 2, 1)).toEqual(red);
    expect(getPixel(circle, 5, 5, 1, 1)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(getPixel(circle, 5, 5, 3, 3)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });

  it("parses the line brush shape and clamps dab angles", () => {
    expect(parseBrushShape("line")).toBe("line");
    expect(parseBrushShape("circle")).toBe("circle");
    expect(parseBrushShape("square")).toBe("square");
    expect(parseBrushShape("triangle")).toBe("square");
    expect(parseBrushShape(undefined)).toBe("square");
    expect(clampBrushAngle(190)).toBe(180);
    expect(clampBrushAngle(-200)).toBe(-180);
    expect(clampBrushAngle(45.7)).toBe(45.7);
    expect(clampBrushAngle(Number.NaN)).toBe(0);
    expect(clampBrushAngle("90")).toBe(0);
  });

  it("stamps a straight horizontal line tip at angle 0", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const buffer = createPixelBuffer(7, 7);
    drawBrushStamp(buffer, 7, 7, 3, 3, 5, "line", red, undefined, "normal", "off", 64, undefined, 0);
    // Length 5 centered on row 3, single pixel tall.
    for (let x = 1; x <= 5; x += 1) {
      expect(getPixel(buffer, 7, 7, x, 3)).toEqual(red);
    }
    expect(getPixel(buffer, 7, 7, 3, 2)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(getPixel(buffer, 7, 7, 3, 4)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(getPixel(buffer, 7, 7, 0, 3)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    const single = createPixelBuffer(3, 3);
    drawBrushStamp(single, 3, 3, 1, 1, 1, "line", red, undefined, "normal", "off", 64, undefined, 45);
    expect(getPixel(single, 3, 3, 1, 1)).toEqual(red);
    expect(getPixel(single, 3, 3, 0, 0)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });

  it("rotates the line tip to vertical at 90 degrees", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const buffer = createPixelBuffer(7, 7);
    drawBrushStamp(buffer, 7, 7, 3, 3, 5, "line", red, undefined, "normal", "off", 64, undefined, 90);
    for (let y = 1; y <= 5; y += 1) {
      expect(getPixel(buffer, 7, 7, 3, y)).toEqual(red);
    }
    expect(getPixel(buffer, 7, 7, 2, 3)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(getPixel(buffer, 7, 7, 4, 3)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });

  it("stamps a diagonal line tip at 45 degrees", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const buffer = createPixelBuffer(9, 9);
    drawBrushStamp(buffer, 9, 9, 4, 4, 5, "line", red, undefined, "normal", "off", 64, undefined, 45);
    expect(getPixel(buffer, 9, 9, 3, 3)).toEqual(red);
    expect(getPixel(buffer, 9, 9, 4, 4)).toEqual(red);
    expect(getPixel(buffer, 9, 9, 5, 5)).toEqual(red);
    expect(getPixel(buffer, 9, 9, 3, 4)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(getPixel(buffer, 9, 9, 5, 3)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });

  it("rotates square tips and leaves circles alone", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const diamond = createPixelBuffer(9, 9);
    drawBrushStamp(diamond, 9, 9, 4, 4, 5, "square", red, undefined, "normal", "off", 64, undefined, 45);
    expect(getPixel(diamond, 9, 9, 4, 4)).toEqual(red);
    expect(getPixel(diamond, 9, 9, 4, 2)).toEqual(red);
    expect(getPixel(diamond, 9, 9, 0, 0)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    const plain = createPixelBuffer(9, 9);
    drawBrushStamp(plain, 9, 9, 4, 4, 5, "square", red);
    const rotated = createPixelBuffer(9, 9);
    drawBrushStamp(rotated, 9, 9, 4, 4, 5, "square", red, undefined, "normal", "off", 64, undefined, 0);
    expect(buffersEqual(plain, rotated)).toBe(true);
    const circled = createPixelBuffer(9, 9);
    drawBrushStamp(circled, 9, 9, 4, 4, 5, "circle", red, undefined, "normal", "off", 64, undefined, 45);
    const circledPlain = createPixelBuffer(9, 9);
    drawBrushStamp(circledPlain, 9, 9, 4, 4, 5, "circle", red);
    expect(buffersEqual(circled, circledPlain)).toBe(true);
  });

  it("lists rotated line offsets symmetric about the dab center", () => {
    const horizontal = rotatedStampOffsets(5, "line", 0);
    expect(horizontal).toContainEqual([-2, 0]);
    expect(horizontal).toContainEqual([2, 0]);
    expect(horizontal).toHaveLength(5);
    const vertical = rotatedStampOffsets(5, "line", 90);
    expect(vertical).toContainEqual([0, -2]);
    expect(vertical).toContainEqual([0, 2]);
    expect(vertical).toHaveLength(5);
    // Every offset has its mirror (Bresenham through the center; +0 fixes -0).
    for (const [dx, dy] of rotatedStampOffsets(7, "line", 30)) {
      expect(rotatedStampOffsets(7, "line", 30)).toContainEqual([0 - dx + 0, 0 - dy + 0]);
    }
    expect(rotatedStampOffsets(1, "line", 123)).toEqual([[0, 0]]);
  });

  it("stamps line dabs along mask segments", () => {
    const width = 8;
    const height = 5;
    const mask = new Uint8Array(width * height);
    stampSegmentCoverage(mask, width, height, 0, 2, 6, 2, 3, "line", false);
    for (let x = 0; x <= 6; x += 1) {
      expect(mask[2 * width + x]).toBe(255);
    }
    expect(mask[1 * width + 3]).toBe(0);
    expect(mask[3 * width + 3]).toBe(0);
  });

  it("drags the line footprint along strokes", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const buffer = createPixelBuffer(7, 7);
    // A horizontal drag stamps a 5-wide line at every step: full row 3.
    drawLineSegment(buffer, 7, 7, 0, 3, 6, 3, 5, "line", false, red);
    for (let x = 0; x <= 6; x += 1) {
      expect(getPixel(buffer, 7, 7, x, 3)).toEqual(red);
    }
    expect(getPixel(buffer, 7, 7, 3, 2)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(getPixel(buffer, 7, 7, 3, 4)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    // A diagonal drag unions the horizontal dabs into a band.
    const diagonal = createPixelBuffer(7, 7);
    drawLineSegment(diagonal, 7, 7, 0, 0, 4, 4, 5, "line", false, red);
    expect(getPixel(diagonal, 7, 7, 2, 2)).toEqual(red);
    expect(getPixel(diagonal, 7, 7, 0, 2)).toEqual(red);
    expect(getPixel(diagonal, 7, 7, 6, 0)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });

  it("stamps line tips without gaps when stroking across the tip", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    // Horizontal stroke across a vertical 10px line tip: every path pixel
    // stays painted (dab spacing follows the 1px across-tip footprint,
    // not the 10px tip length).
    const across = createPixelBuffer(60, 20);
    drawBrushLine(across, 60, 20, 5, 10, 54, 10, 10, "line", red, undefined, "normal", "off", undefined, undefined, 90);
    for (let x = 5; x <= 54; x += 1) {
      expect(getPixel(across, 60, 20, x, 10)).toEqual(red);
    }
    // Vertical stroke across a horizontal 10px line tip: full column.
    const down = createPixelBuffer(20, 60);
    drawBrushLine(down, 20, 60, 10, 5, 10, 54, 10, "line", red, undefined, "normal", "off", undefined, undefined, 0);
    for (let y = 5; y <= 54; y += 1) {
      expect(getPixel(down, 20, 60, 10, y)).toEqual(red);
    }
    // Along the tip the long footprint still paints a solid band.
    const along = createPixelBuffer(60, 20);
    drawBrushLine(along, 60, 20, 5, 10, 54, 10, 10, "line", red, undefined, "normal", "off", undefined, undefined, 0);
    for (let x = 5; x <= 54; x += 1) {
      expect(getPixel(along, 60, 20, x, 10)).toEqual(red);
    }
  });

  it("stamps mask coverage without gaps when stroking across the tip", () => {
    const width = 60;
    const height = 20;
    const mask = new Uint8Array(width * height);
    stampSegmentCoverage(mask, width, height, 5, 10, 54, 10, 10, "line", false, "off", undefined, undefined, 90);
    for (let x = 5; x <= 54; x += 1) {
      expect(mask[10 * width + x]).toBe(255);
    }
  });

  it("rotates single square dabs", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const straight = createPixelBuffer(9, 9);
    drawBrushStamp(straight, 9, 9, 4, 4, 5, "square", red);
    const rotated = createPixelBuffer(9, 9);
    drawBrushStamp(rotated, 9, 9, 4, 4, 5, "square", red, undefined, "normal", "off", 64, undefined, 45);
    // Corner of the plain box falls outside the 45-degree diamond.
    expect(getPixel(straight, 9, 9, 2, 2)).toEqual(red);
    expect(getPixel(rotated, 9, 9, 2, 2)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(getPixel(straight, 9, 9, 4, 4)).toEqual(red);
    expect(getPixel(rotated, 9, 9, 4, 4)).toEqual(red);
    expect(buffersEqual(straight, rotated)).toBe(false);
  });

  it("forwards the dab angle through line segments", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const straight = createPixelBuffer(9, 9);
    drawLineSegment(straight, 9, 9, 4, 4, 4, 4, 9, "square", false, red);
    const rotated = createPixelBuffer(9, 9);
    drawLineSegment(rotated, 9, 9, 4, 4, 4, 4, 9, "square", false, red, undefined, "normal", "off", 64, undefined, 45);
    expect(getPixel(straight, 9, 9, 0, 0)).toEqual(red);
    expect(getPixel(rotated, 9, 9, 0, 0)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(getPixel(rotated, 9, 9, 4, 4)).toEqual(red);
  });

  it("parses brush source and selection-brush modes", () => {
    expect(parseBrushSource("selection")).toBe("selection");
    expect(parseBrushSource("tip")).toBe("tip");
    expect(parseBrushSource("nope")).toBe("tip");
    expect(parseSelectionBrushMode("stamp")).toBe("stamp");
    expect(parseSelectionBrushMode("origin")).toBe("origin");
    expect(parseSelectionBrushMode("destination")).toBe("destination");
    expect(parseSelectionBrushMode("nope")).toBe("stamp");
  });

  it("stamps a captured selection centered on the dab", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const brush = {
      buffer: new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 0]),
      mask: new Uint8Array([255, 255, 255, 255]),
      width: 2,
      height: 2,
    };
    const target = createPixelBuffer(6, 6);
    drawImageStamp(target, 6, 6, 2, 2, brush, 1);
    expect(getPixel(target, 6, 6, 2, 2)).toEqual(red);
    expect(getPixel(target, 6, 6, 3, 2)).toEqual({ r: 0, g: 255, b: 0, a: 255 });
    expect(getPixel(target, 6, 6, 2, 3)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
    expect(getPixel(target, 6, 6, 3, 3)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(getPixel(target, 6, 6, 1, 1)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    // Mask zeroes whole texels out.
    const masked = createPixelBuffer(6, 6);
    const holed = { ...brush, mask: new Uint8Array([255, 0, 0, 255]) };
    drawImageStamp(masked, 6, 6, 2, 2, holed, 1);
    expect(getPixel(masked, 6, 6, 2, 2)).toEqual(red);
    expect(getPixel(masked, 6, 6, 3, 2)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(getPixel(masked, 6, 6, 2, 3)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    // Flow scales the stamped alpha.
    const faint = createPixelBuffer(6, 6);
    drawImageStamp(faint, 6, 6, 2, 2, brush, 0.5);
    expect(getPixel(faint, 6, 6, 2, 2)).toEqual({ r: 255, g: 0, b: 0, a: 128 });
    // Bad brushes paint nothing and never throw.
    const empty = createPixelBuffer(2, 2);
    drawImageStamp(empty, 2, 2, 0, 0, { buffer: new Uint8ClampedArray(0), mask: new Uint8Array(0), width: 0, height: 0 }, 1);
    expect(getPixel(empty, 2, 2, 0, 0)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });

  it("paints origin-anchored patterns that stay put", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    // 4x1 stripe: red, green, blue, white.
    const brush = {
      buffer: new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255]),
      mask: new Uint8Array([255, 255, 255, 255]),
      width: 4,
      height: 1,
    };
    const canvas = createPixelBuffer(8, 4);
    // Dab at x=6 with a 1px line tip: pixel (6,1) samples brush x=(6-2)%4=0.
    drawImagePatternStamp(canvas, 8, 4, 6, 1, 1, "line", 0, brush, 2, 1, 1);
    expect(getPixel(canvas, 8, 4, 6, 1)).toEqual(red);
    expect(getPixel(canvas, 8, 4, 6, 0)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    // Same dab elsewhere reads the same anchor-relative texel.
    const moved = createPixelBuffer(8, 4);
    drawImagePatternStamp(moved, 8, 4, 2, 1, 1, "line", 0, brush, -2, 1, 1);
    expect(getPixel(moved, 8, 4, 2, 1)).toEqual(red);
    // Wrapping repeats the stripe every 4 px.
    const wrapped = createPixelBuffer(12, 1);
    drawImagePatternStamp(wrapped, 12, 1, 5, 0, 9, "square", 0, brush, 0, 0, 1);
    expect(getPixel(wrapped, 12, 1, 4, 0)).toEqual(red);
    expect(getPixel(wrapped, 12, 1, 8, 0)).toEqual(red);
    expect(getPixel(wrapped, 12, 1, 5, 0)).toEqual({ r: 0, g: 255, b: 0, a: 255 });
    expect(getPixel(wrapped, 12, 1, 1, 0)).toEqual({ r: 0, g: 255, b: 0, a: 255 });
  });

  it("draws brush lines with thickness and locks", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const thick = createPixelBuffer(8, 8);
    drawBrushLine(thick, 8, 8, 1, 1, 5, 1, 3, "square", red);
    expect(getPixel(thick, 8, 8, 3, 0)).toEqual(red);
    expect(getPixel(thick, 8, 8, 3, 2)).toEqual(red);
    expect(getPixel(thick, 8, 8, 3, 3)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    const masked = createPixelBuffer(4, 4);
    const target = { r: 10, g: 20, b: 30, a: 40 };
    for (let y = 0; y < 4; y += 1) {
      for (let x = 0; x < 4; x += 1) {
        setPixel(masked, 4, 4, x, y, target);
      }
    }
    drawBrushStamp(masked, 4, 4, 1, 1, 2, "square", red, { r: true, g: false, b: false, a: false });
    expect(getPixel(masked, 4, 4, 1, 1)).toEqual({ r: 10, g: 0, b: 0, a: 255 });
  });

  it("draws aliased line segments with width and shape", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const thin = createPixelBuffer(8, 8);
    drawLineSegment(thin, 8, 8, 0, 0, 7, 0, 1, "square", false, red);
    for (let x = 0; x < 8; x += 1) {
      expect(getPixel(thin, 8, 8, x, 0)).toEqual(red);
    }
    expect(getPixel(thin, 8, 8, 0, 1)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    const wide = createPixelBuffer(8, 8);
    drawLineSegment(wide, 8, 8, 0, 3, 7, 3, 3, "square", false, red);
    expect(getPixel(wide, 8, 8, 3, 2)).toEqual(red);
    expect(getPixel(wide, 8, 8, 3, 4)).toEqual(red);
    expect(getPixel(wide, 8, 8, 3, 5)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    const dot = createPixelBuffer(4, 4);
    drawLineSegment(dot, 4, 4, 2, 2, 2, 2, 3, "circle", false, red);
    expect(getPixel(dot, 4, 4, 2, 2)).toEqual(red);
    expect(getPixel(dot, 4, 4, 1, 1)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });

  it("parses blend modes defaulting to normal", () => {
    expect(parseBlendMode("normal")).toBe("normal");
    expect(parseBlendMode("copy")).toBe("copy");
    expect(parseBlendMode("eraser")).toBe("eraser");
    expect(parseBlendMode("additive")).toBe("normal");
    expect(parseBlendMode(undefined)).toBe("normal");
    expect(parseBlendMode(null)).toBe("normal");
  });

  it("builds union coverage masks and applies them uniformly", () => {
    const mask = new Uint8Array(8 * 8);
    stampSegmentCoverage(mask, 8, 8, 0, 0, 7, 0, 1, "square", false);
    expect(mask[0 * 8 + 3]).toBe(255);
    expect(mask[1 * 8 + 3]).toBe(0);
    // Re-stamping the same segment does not change the union mask.
    const snapshot = mask.slice();
    stampSegmentCoverage(mask, 8, 8, 0, 0, 7, 0, 1, "square", false);
    expect(mask).toEqual(snapshot);
    // Anti-aliased edges record partial coverage.
    const smooth = new Uint8Array(8 * 8);
    stampSegmentCoverage(smooth, 8, 8, 0, 0, 7, 7, 1, "square", true);
    expect(smooth[3 * 8 + 3]).toBe(255);
    const edge = smooth[4 * 8 + 3]!;
    expect(edge).toBeGreaterThan(0);
    expect(edge).toBeLessThan(255);
    // Applying the same mask twice is identical to applying it once.
    // Applying the same mask onto two fresh bases gives identical results.
    const buffer = createPixelBuffer(8, 8);
    const red = { r: 255, g: 0, b: 0, a: 255 };
    applyCoverageMask(buffer, smooth, 8, 8, red, "normal", undefined);
    const other = createPixelBuffer(8, 8);
    applyCoverageMask(other, smooth, 8, 8, red, "normal", undefined);
    expect(buffer).toEqual(other);
    expect(getPixel(buffer, 8, 8, 3, 3)).toEqual(red);
    const soft = getPixel(buffer, 8, 8, 3, 4);
    expect(soft).not.toBeNull();
    expect(soft!.a).toBeGreaterThan(0);
    expect(soft!.a).toBeLessThan(255);
    // Bezier coverage flattens the curve and applies uniformly too.
    const curveMask = new Uint8Array(8 * 8);
    drawCubicBezierCoverage(
      curveMask,
      8,
      8,
      { x: 1, y: 1 },
      { x: 2, y: 4 },
      { x: 5, y: 4 },
      { x: 6, y: 1 },
      1,
      "square",
      false,
    );
    expect(curveMask[1 * 8 + 1]).toBe(255);
    expect(curveMask[1 * 8 + 6]).toBe(255);
    expect(curveMask[6 * 8 + 1]).toBe(0);
    expect(curveMask[0 * 8 + 0]).toBe(0);
    const curveBuffer = createPixelBuffer(8, 8);
    applyCoverageMask(curveBuffer, curveMask, 8, 8, red, "copy", undefined);
    expect(getPixel(curveBuffer, 8, 8, 1, 1)).toEqual(red);
    expect(getPixel(curveBuffer, 8, 8, 6, 1)).toEqual(red);
  });

  it("composites translucent paint over the background in normal mode", () => {
    const buffer = createPixelBuffer(2, 2);
    const halfBlack = { r: 0, g: 0, b: 0, a: 128 };
    expect(setPixel(buffer, 2, 2, 0, 0, halfBlack, undefined, "normal")).toBe(true);
    expect(getPixel(buffer, 2, 2, 0, 0)).toEqual({ r: 0, g: 0, b: 0, a: 128 });
    // Painting again darkens/accumulates toward opaque.
    expect(setPixel(buffer, 2, 2, 0, 0, halfBlack, undefined, "normal")).toBe(true);
    expect(getPixel(buffer, 2, 2, 0, 0)).toEqual({ r: 0, g: 0, b: 0, a: 192 });
    // Fully transparent paint is a no-op in normal mode.
    expect(setPixel(buffer, 2, 2, 1, 1, { r: 255, g: 0, b: 0, a: 0 }, undefined, "normal")).toBe(true);
    expect(getPixel(buffer, 2, 2, 1, 1)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    // Opaque paint matches copy mode exactly.
    const opaque = createPixelBuffer(1, 1);
    setPixel(opaque, 1, 1, 0, 0, { r: 10, g: 20, b: 30, a: 40 });
    setPixel(opaque, 1, 1, 0, 0, { r: 200, g: 210, b: 220, a: 255 }, undefined, "normal");
    expect(getPixel(opaque, 1, 1, 0, 0)).toEqual({ r: 200, g: 210, b: 220, a: 255 });
    // Locks still mask the composite write.
    const masked = createPixelBuffer(1, 1);
    setPixel(masked, 1, 1, 0, 0, { r: 0, g: 0, b: 255, a: 255 });
    setPixel(
      masked,
      1,
      1,
      0,
      0,
      { r: 255, g: 0, b: 0, a: 128 },
      { r: false, g: false, b: true, a: false },
      "normal",
    );
    expect(getPixel(masked, 1, 1, 0, 0)).toEqual({ r: 128, g: 0, b: 255, a: 255 });
  });

  it("erases only alpha, subtracting the paint alpha down to zero", () => {
    const buffer = createPixelBuffer(1, 1);
    setPixel(buffer, 1, 1, 0, 0, { r: 10, g: 20, b: 30, a: 100 });
    expect(setPixel(buffer, 1, 1, 0, 0, { r: 255, g: 255, b: 255, a: 255 }, undefined, "eraser")).toBe(true);
    expect(getPixel(buffer, 1, 1, 0, 0)).toEqual({ r: 10, g: 20, b: 30, a: 0 });
    setPixel(buffer, 1, 1, 0, 0, { r: 10, g: 20, b: 30, a: 100 });
    expect(setPixel(buffer, 1, 1, 0, 0, { r: 0, g: 0, b: 0, a: 32 }, undefined, "eraser")).toBe(true);
    expect(getPixel(buffer, 1, 1, 0, 0)).toEqual({ r: 10, g: 20, b: 30, a: 68 });
    expect(setPixel(buffer, 1, 1, 0, 0, { r: 0, g: 0, b: 0, a: 32 }, undefined, "eraser")).toBe(true);
    expect(getPixel(buffer, 1, 1, 0, 0)).toEqual({ r: 10, g: 20, b: 30, a: 36 });
    // A locked alpha channel blocks the eraser.
    setPixel(
      buffer,
      1,
      1,
      0,
      0,
      { r: 0, g: 0, b: 0, a: 255 },
      { r: false, g: false, b: false, a: true },
      "eraser",
    );
    expect(getPixel(buffer, 1, 1, 0, 0)).toEqual({ r: 10, g: 20, b: 30, a: 36 });
  });

  it("flood fills in copy mode only for new colors and always otherwise", () => {
    const red = { r: 255, g: 0, b: 0, a: 200 };
    const buffer = createPixelBuffer(3, 3);
    setPixel(buffer, 3, 3, 1, 1, red);
    expect(floodFill(buffer, 3, 3, 1, 1, red, undefined, "copy")).toBe(0);
    expect(floodFill(buffer, 3, 3, 1, 1, red, undefined, "copy")).toBe(0);
    expect(floodFill(buffer, 3, 3, 1, 1, red, undefined, "normal")).toBe(1);
    expect(getPixel(buffer, 3, 3, 1, 1)).toEqual({ r: 255, g: 0, b: 0, a: 243 });
    expect(floodFill(buffer, 3, 3, 1, 1, red, undefined, "eraser")).toBe(1);
    expect(getPixel(buffer, 3, 3, 1, 1)).toEqual({ r: 255, g: 0, b: 0, a: 43 });
  });

  it("accumulates repeated strokes in normal blend mode", () => {
    const translucent = { r: 0, g: 0, b: 0, a: 100 };
    const buffer = createPixelBuffer(4, 4);
    drawLineSegment(buffer, 4, 4, 0, 0, 3, 0, 1, "square", false, translucent, undefined, "copy");
    expect(getPixel(buffer, 4, 4, 1, 0)).toEqual({ r: 0, g: 0, b: 0, a: 100 });
    drawLineSegment(buffer, 4, 4, 0, 0, 3, 0, 1, "square", false, translucent, undefined, "normal");
    expect(getPixel(buffer, 4, 4, 1, 0)).toEqual({ r: 0, g: 0, b: 0, a: 161 });
    const smooth = createPixelBuffer(8, 8);
    drawLineSegment(
      smooth,
      8,
      8,
      0,
      0,
      7,
      7,
      1,
      "square",
      true,
      { r: 255, g: 0, b: 0, a: 255 },
      undefined,
      "normal",
    );
    const edge = getPixel(smooth, 8, 8, 3, 4);
    expect(edge).not.toBeNull();
    expect(edge!.r).toBe(255);
    expect(edge!.a).toBeGreaterThan(0);
    expect(edge!.a).toBeLessThan(255);
  });

  it("draws anti-aliased lines with soft edges", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const smooth = createPixelBuffer(8, 8);
    drawLineSegment(smooth, 8, 8, 0, 0, 7, 7, 1, "square", true, red);
    expect(getPixel(smooth, 8, 8, 3, 3)).toEqual(red);
    const edge = getPixel(smooth, 8, 8, 3, 4);
    expect(edge).not.toBeNull();
    expect(edge!.r).toBe(255);
    expect(edge!.a).toBeGreaterThan(0);
    expect(edge!.a).toBeLessThan(255);
    expect(getPixel(smooth, 8, 8, 3, 6)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    const masked = createPixelBuffer(4, 4);
    drawLineSegment(masked, 4, 4, 0, 0, 3, 0, 1, "square", true, red, {
      r: true,
      g: false,
      b: false,
      a: false,
    });
    expect(getPixel(masked, 4, 4, 1, 0)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
  });

  it("rounds float widths when anti-aliasing is off and uses floats when on", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const rounded = createPixelBuffer(8, 8);
    drawLineSegment(rounded, 8, 8, 0, 3, 7, 3, 1.5, "square", false, red);
    expect(getPixel(rounded, 8, 8, 3, 3)).toEqual(red);
    expect(getPixel(rounded, 8, 8, 3, 4)).toEqual(red);
    expect(getPixel(rounded, 8, 8, 3, 5)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    const thin = createPixelBuffer(8, 8);
    drawLineSegment(thin, 8, 8, 0, 3, 7, 3, 1.4, "square", false, red);
    expect(getPixel(thin, 8, 8, 3, 3)).toEqual(red);
    expect(getPixel(thin, 8, 8, 3, 2)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(getPixel(thin, 8, 8, 3, 4)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    const mid = createPixelBuffer(8, 8);
    drawLineSegment(mid, 8, 8, 0, 3, 7, 3, 1.5, "square", true, red);
    const midEdge = getPixel(mid, 8, 8, 3, 2);
    expect(midEdge).not.toBeNull();
    expect(midEdge!.r).toBe(255);
    expect(midEdge!.a).toBe(64);
    const narrow = createPixelBuffer(8, 8);
    drawLineSegment(narrow, 8, 8, 0, 3, 7, 3, 1, "square", true, red);
    expect(getPixel(narrow, 8, 8, 3, 2)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    const wide = createPixelBuffer(8, 8);
    drawLineSegment(wide, 8, 8, 0, 3, 7, 3, 2, "square", true, red);
    const wideEdge = getPixel(wide, 8, 8, 3, 2);
    expect(wideEdge).not.toBeNull();
    expect(wideEdge!.r).toBe(255);
    expect(wideEdge!.a).toBe(128);
    expect(wideEdge!.a).toBeGreaterThan(midEdge!.a);
  });

  it("draws cubic beziers through endpoints with control influence", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const flat = createPixelBuffer(8, 8);
    drawCubicBezier(
      flat,
      8,
      8,
      { x: 0, y: 3 },
      { x: 2, y: 3 },
      { x: 5, y: 3 },
      { x: 7, y: 3 },
      1,
      "square",
      false,
      red,
    );
    expect(getPixel(flat, 8, 8, 0, 3)).toEqual(red);
    expect(getPixel(flat, 8, 8, 7, 3)).toEqual(red);
    expect(getPixel(flat, 8, 8, 3, 3)).toEqual(red);
    expect(getPixel(flat, 8, 8, 3, 5)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    const bowed = createPixelBuffer(8, 8);
    drawCubicBezier(
      bowed,
      8,
      8,
      { x: 1, y: 1 },
      { x: 2, y: 4 },
      { x: 5, y: 4 },
      { x: 6, y: 1 },
      1,
      "square",
      false,
      red,
    );
    expect(getPixel(bowed, 8, 8, 1, 1)).toEqual(red);
    expect(getPixel(bowed, 8, 8, 6, 1)).toEqual(red);
    expect(getPixel(bowed, 8, 8, 3, 3)).toEqual(red);
    expect(getPixel(bowed, 8, 8, 0, 0)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    const smooth = createPixelBuffer(8, 8);
    drawCubicBezier(
      smooth,
      8,
      8,
      { x: 1, y: 1 },
      { x: 2, y: 4 },
      { x: 5, y: 4 },
      { x: 6, y: 1 },
      1.5,
      "square",
      true,
      red,
    );
    const soft = getPixel(smooth, 8, 8, 3, 2);
    expect(soft).not.toBeNull();
    expect(soft!.r).toBeGreaterThan(0);
  });

  it("finds the tight alpha bounding box", () => {
    const buffer = createPixelBuffer(8, 8);
    expect(findAlphaBoundingBox(buffer, 8, 8, 0)).toBeNull();
    setPixel(buffer, 8, 8, 3, 2, { r: 255, g: 0, b: 0, a: 255 }, undefined);
    setPixel(buffer, 8, 8, 5, 6, { r: 0, g: 255, b: 0, a: 128 }, undefined);
    expect(findAlphaBoundingBox(buffer, 8, 8, 0)).toEqual({ left: 3, top: 2, width: 3, height: 5 });
    expect(findAlphaBoundingBox(buffer, 8, 8, 200)).toEqual({ left: 3, top: 2, width: 1, height: 1 });
    expect(findAlphaBoundingBox(buffer, 8, 8, 254)).toEqual({ left: 3, top: 2, width: 1, height: 1 });
    const faint = createPixelBuffer(4, 4);
    setPixel(faint, 4, 4, 1, 1, { r: 255, g: 255, b: 255, a: 100 }, undefined);
    expect(findAlphaBoundingBox(faint, 4, 4, 200)).toBeNull();
    expect(findAlphaBoundingBox(faint, 4, 4, 99)).toEqual({ left: 1, top: 1, width: 1, height: 1 });
    const full = createPixelBuffer(4, 4);
    full.fill(255);
    expect(findAlphaBoundingBox(full, 4, 4, 254)).toEqual({ left: 0, top: 0, width: 4, height: 4 });
  });

  it("cropBufferBox copies sub-rectangles clamped to the buffer", () => {
    const buffer = createPixelBuffer(4, 4);
    for (let i = 0; i < 16; i += 1) {
      buffer[i * 4] = i;
      buffer[i * 4 + 3] = 255;
    }
    const cropped = cropBufferBox(buffer, 4, 4, 1, 1, 2, 2);
    expect(cropped?.width).toBe(2);
    expect(cropped?.height).toBe(2);
    expect(cropped === null ? [] : Array.from(cropped.buffer)).toEqual([
      5, 0, 0, 255, 6, 0, 0, 255, 9, 0, 0, 255, 10, 0, 0, 255,
    ]);
    // Out-of-bounds boxes clamp instead of failing.
    const clamped = cropBufferBox(buffer, 4, 4, 3, 3, 4, 4);
    expect(clamped?.width).toBe(1);
    expect(clamped?.height).toBe(1);
    expect(cropBufferBox(buffer, 4, 4, 10, 10, 2, 2)).toBeNull();
    expect(cropBufferBox(buffer, 4, 4, 0, 0, 0, 2)).toBeNull();
    expect(cropBufferBox(new Uint8ClampedArray(3), 4, 4, 0, 0, 2, 2)).toBeNull();
  });

  it("compares pixel buffers by exact bytes", () => {
    const a = createPixelBuffer(2, 1);
    const b = createPixelBuffer(2, 1);
    expect(buffersEqual(a, b)).toBe(true);
    b[3] = 1;
    expect(buffersEqual(a, b)).toBe(false);
    expect(buffersEqual(a, createPixelBuffer(1, 1))).toBe(false);
  });

  it("splits and reapplies the alpha plane", () => {
    const color = new Uint8ClampedArray([10, 20, 30, 40, 50, 60, 70, 80]);
    const plane = extractAlphaPlane(color, 2, 1);
    expect(Array.from(plane)).toEqual([40, 40, 40, 255, 80, 80, 80, 255]);
    const flat = new Uint8ClampedArray([10, 20, 30, 255, 50, 60, 70, 255]);
    expect(Array.from(applyAlphaPlane(flat, plane, 2, 1))).toEqual([10, 20, 30, 40, 50, 60, 70, 80]);
    expect(() => extractAlphaPlane(color.slice(0, 4), 2, 1)).toThrow(/mismatch|expected/);
    expect(() => applyAlphaPlane(flat, plane.slice(0, 4), 2, 1)).toThrow(/mismatch|expected/);
  });

  it("parses pressure responses with a none default", () => {
    expect(parsePressureResponse("size")).toBe("size");
    expect(parsePressureResponse("opacity")).toBe("opacity");
    expect(parsePressureResponse("size+opacity")).toBe("size+opacity");
    expect(parsePressureResponse("none")).toBe("none");
    expect(parsePressureResponse("bogus")).toBe("none");
    expect(parsePressureResponse(undefined)).toBe("none");
  });

  it("normalizes pointer pressure with mice and zero reads pinned to full", () => {
    expect(normalizePointerPressure("mouse", 0.5)).toBe(1);
    expect(normalizePointerPressure("mouse", 0)).toBe(1);
    expect(normalizePointerPressure("pen", 0.5)).toBe(0.5);
    expect(normalizePointerPressure("pen", 2)).toBe(1);
    // Zero/negative/garbage on contact means "no force sensor" (iOS touch
    // always reads 0): full pressure, so pressure brushes still paint.
    expect(normalizePointerPressure("pen", 0)).toBe(1);
    expect(normalizePointerPressure("pen", -1)).toBe(1);
    expect(normalizePointerPressure("pen", Number.NaN)).toBe(1);
    expect(normalizePointerPressure("touch", 0)).toBe(1);
    expect(normalizePointerPressure("touch", -0.5)).toBe(1);
    expect(normalizePointerPressure("touch", Number.NaN)).toBe(1);
    expect(normalizePointerPressure("touch", 0.25)).toBe(0.25);
    expect(normalizePointerPressure("touch", 1)).toBe(1);
  });

  it("scales size and alpha per pressure mode", () => {
    expect(pressureSizeMultiplier("none", 0.5)).toBe(1);
    expect(pressureSizeMultiplier("size", 0.5)).toBe(0.5);
    expect(pressureSizeMultiplier("size+opacity", 0.5)).toBe(0.5);
    expect(pressureSizeMultiplier("opacity", 0.5)).toBe(1);
    expect(pressureAlphaMultiplier("none", 0.5)).toBe(1);
    expect(pressureAlphaMultiplier("opacity", 0.5)).toBe(0.5);
    expect(pressureAlphaMultiplier("size+opacity", 0.5)).toBe(0.5);
    expect(pressureAlphaMultiplier("size", 0.5)).toBe(1);
  });

  it("parses layer blend modes with a normal fallback", () => {
    expect(parseLayerBlendMode("multiply")).toBe("multiply");
    expect(parseLayerBlendMode("screen")).toBe("screen");
    expect(parseLayerBlendMode("darken")).toBe("darken");
    expect(parseLayerBlendMode("lighten")).toBe("lighten");
    expect(parseLayerBlendMode("add")).toBe("add");
    expect(parseLayerBlendMode("difference")).toBe("difference");
    expect(parseLayerBlendMode("exclusion")).toBe("exclusion");
    expect(parseLayerBlendMode("subtract")).toBe("subtract");
    expect(parseLayerBlendMode("divide")).toBe("divide");
    expect(parseLayerBlendMode("color-dodge")).toBe("color-dodge");
    expect(parseLayerBlendMode("color-burn")).toBe("color-burn");
    expect(parseLayerBlendMode("linear-burn")).toBe("linear-burn");
    expect(parseLayerBlendMode("overlay")).toBe("overlay");
    expect(parseLayerBlendMode("soft-light")).toBe("soft-light");
    expect(parseLayerBlendMode("hard-light")).toBe("hard-light");
    expect(parseLayerBlendMode("vivid-light")).toBe("vivid-light");
    expect(parseLayerBlendMode("linear-light")).toBe("linear-light");
    expect(parseLayerBlendMode("pin-light")).toBe("pin-light");
    expect(parseLayerBlendMode("hard-mix")).toBe("hard-mix");
    expect(parseLayerBlendMode("darker-color")).toBe("darker-color");
    expect(parseLayerBlendMode("lighter-color")).toBe("lighter-color");
    expect(parseLayerBlendMode("hue")).toBe("hue");
    expect(parseLayerBlendMode("saturation")).toBe("saturation");
    expect(parseLayerBlendMode("color")).toBe("color");
    expect(parseLayerBlendMode("luminosity")).toBe("luminosity");
    expect(parseLayerBlendMode("dissolve")).toBe("dissolve");
    expect(parseLayerBlendMode("normal")).toBe("normal");
    expect(parseLayerBlendMode("bogus")).toBe("normal");
    expect(parseLayerBlendMode(undefined)).toBe("normal");
  });

  it("blends one channel pair per layer mode", () => {
    expect(blendLayerChannel("normal", 100, 200)).toBe(100);
    expect(blendLayerChannel("multiply", 255, 128)).toBe(128);
    expect(blendLayerChannel("multiply", 0, 200)).toBe(0);
    expect(blendLayerChannel("screen", 255, 128)).toBe(255);
    expect(blendLayerChannel("screen", 0, 200)).toBe(200);
    expect(blendLayerChannel("darken", 100, 200)).toBe(100);
    expect(blendLayerChannel("lighten", 100, 200)).toBe(200);
    expect(blendLayerChannel("add", 200, 100)).toBe(255);
    expect(blendLayerChannel("add", 10, 20)).toBe(30);
    expect(blendLayerChannel("difference", 200, 100)).toBe(100);
    expect(blendLayerChannel("difference", 100, 200)).toBe(100);
    expect(blendLayerChannel("difference", 128, 128)).toBe(0);
    expect(blendLayerChannel("exclusion", 255, 255)).toBe(0);
    expect(blendLayerChannel("exclusion", 0, 200)).toBe(200);
    expect(blendLayerChannel("exclusion", 128, 128)).toBe(127);
    expect(blendLayerChannel("subtract", 200, 100)).toBe(0);
    expect(blendLayerChannel("subtract", 100, 200)).toBe(100);
    expect(blendLayerChannel("divide", 0, 200)).toBe(255);
    expect(blendLayerChannel("divide", 0, 0)).toBe(0);
    expect(blendLayerChannel("divide", 255, 200)).toBe(200);
    expect(blendLayerChannel("divide", 128, 128)).toBe(255);
    expect(blendLayerChannel("divide", 255, 0)).toBe(0);
    expect(blendLayerChannel("color-dodge", 255, 100)).toBe(255);
    expect(blendLayerChannel("color-dodge", 0, 200)).toBe(200);
    expect(blendLayerChannel("color-dodge", 128, 0)).toBe(0);
    // Color Dodge divides the backdrop by the inverted source (Krita/standard).
    expect(blendLayerChannel("color-dodge", 64, 128)).toBe(171);
    expect(blendLayerChannel("color-dodge", 128, 64)).toBe(129);
    expect(blendLayerChannel("color-burn", 0, 100)).toBe(0);
    expect(blendLayerChannel("color-burn", 255, 100)).toBe(100);
    expect(blendLayerChannel("color-burn", 128, 128)).toBe(2);
    expect(blendLayerChannel("linear-burn", 200, 100)).toBe(45);
    expect(blendLayerChannel("linear-burn", 10, 20)).toBe(0);
    expect(blendLayerChannel("overlay", 128, 128)).toBe(128);
    expect(blendLayerChannel("overlay", 0, 255)).toBe(255);
    expect(blendLayerChannel("overlay", 255, 0)).toBe(0);
    expect(blendLayerChannel("hard-light", 128, 128)).toBe(128);
    expect(blendLayerChannel("hard-light", 255, 0)).toBe(255);
    expect(blendLayerChannel("hard-light", 0, 255)).toBe(0);
    expect(blendLayerChannel("soft-light", 0, 255)).toBe(255);
    expect(blendLayerChannel("soft-light", 255, 0)).toBe(0);
    expect(blendLayerChannel("soft-light", 0, 0)).toBe(0);
    expect(blendLayerChannel("soft-light", 255, 255)).toBe(255);
    expect(blendLayerChannel("soft-light", 128, 128)).toBe(128);
    expect(blendLayerChannel("vivid-light", 0, 200)).toBe(0);
    expect(blendLayerChannel("vivid-light", 255, 100)).toBe(255);
    expect(blendLayerChannel("vivid-light", 128, 128)).toBe(129);
    expect(blendLayerChannel("linear-light", 0, 200)).toBe(0);
    expect(blendLayerChannel("linear-light", 255, 100)).toBe(255);
    expect(blendLayerChannel("linear-light", 128, 128)).toBe(129);
    expect(blendLayerChannel("pin-light", 0, 200)).toBe(0);
    expect(blendLayerChannel("pin-light", 255, 100)).toBe(255);
    expect(blendLayerChannel("pin-light", 100, 150)).toBe(150);
    expect(blendLayerChannel("pin-light", 200, 150)).toBe(150);
    expect(blendLayerChannel("hard-mix", 0, 200)).toBe(200);
    expect(blendLayerChannel("hard-mix", 255, 100)).toBe(100);
    expect(blendLayerChannel("hard-mix", 128, 128)).toBe(255);
    // Backdrop threshold: 127 uses Color Burn, 128 uses Color Dodge.
    expect(blendLayerChannel("hard-mix", 64, 127)).toBe(0);
    expect(blendLayerChannel("hard-mix", 64, 128)).toBe(171);
    expect(blendLayerChannel("hard-mix", 200, 100)).toBe(57);
    expect(() => blendLayerChannel("darker-color", 0, 0)).toThrow("whole pixels");
    expect(() => blendLayerChannel("lighter-color", 0, 0)).toThrow("whole pixels");
    expect(() => blendLayerChannel("hue", 0, 0)).toThrow("whole pixels");
    expect(() => blendLayerChannel("saturation", 0, 0)).toThrow("whole pixels");
    expect(() => blendLayerChannel("color", 0, 0)).toThrow("whole pixels");
    expect(() => blendLayerChannel("luminosity", 0, 0)).toThrow("whole pixels");
    expect(() => blendLayerChannel("dissolve", 0, 0)).toThrow("whole pixels");
    expect(blendWholePixel("multiply", 10, 20, 30, 40, 50, 60)).toBeNull();
    expect(blendWholePixel("darker-color", 0, 255, 0, 255, 0, 0)).toEqual([255, 0, 0]);
    expect(blendWholePixel("lighter-color", 0, 255, 0, 255, 0, 0)).toEqual([0, 255, 0]);
    expect(blendWholePixel("darker-color", 10, 20, 30, 10, 20, 30)).toEqual([10, 20, 30]);
    expect(blendWholePixel("luminosity", 255, 255, 255, 255, 0, 0)).toEqual([255, 255, 255]);
    expect(blendWholePixel("color", 255, 255, 255, 255, 0, 0)).toEqual([77, 77, 77]);
    expect(blendWholePixel("hue", 255, 255, 255, 255, 0, 0)).toEqual([77, 77, 77]);
    expect(blendWholePixel("saturation", 255, 0, 0, 128, 128, 128)).toEqual([128, 128, 128]);
    expect(blendWholePixel("luminosity", 255, 0, 0, 0, 0, 255)).toEqual([54, 54, 255]);
    expect(blendWholePixel("hue", 0, 255, 0, 255, 0, 0)).toEqual([0, 130, 0]);
    expect(blendWholePixel("color", 0, 255, 0, 255, 0, 0)).toEqual([0, 130, 0]);
    expect(blendWholePixel("saturation", 0, 255, 0, 255, 0, 0)).toEqual([255, 0, 0]);
    expect(dissolvePixelThreshold(7, 3)).toBe(dissolvePixelThreshold(7, 3));
    expect(dissolvePixelThreshold(7, 3)).toBeGreaterThanOrEqual(0);
    expect(dissolvePixelThreshold(7, 3)).toBeLessThan(1);
  });

  it("dissolves pixels against the effective alpha at their position", () => {
    const opaque = (r: number, g: number, b: number): Uint8ClampedArray =>
      new Uint8ClampedArray([r, g, b, 255]);
    const kept = { x: -1, y: -1 };
    const dropped = { x: -1, y: -1 };
    for (let y = 0; y < 16; y += 1) {
      for (let x = 0; x < 16; x += 1) {
        if (dissolvePixelThreshold(x, y) <= 0.5 && kept.x < 0) {
          kept.x = x;
          kept.y = y;
        }
        if (dissolvePixelThreshold(x, y) > 0.5 && dropped.x < 0) {
          dropped.x = x;
          dropped.y = y;
        }
      }
    }
    expect(kept.x).toBeGreaterThanOrEqual(0);
    expect(dropped.x).toBeGreaterThanOrEqual(0);
    const keepDst = opaque(0, 0, 0);
    compositeBlendPixelOver(keepDst, 0, opaque(255, 255, 255), 0, 0.5, "dissolve", undefined, kept);
    expect(Array.from(keepDst)).toEqual([128, 128, 128, 255]);
    const dropDst = opaque(0, 0, 0);
    compositeBlendPixelOver(dropDst, 0, opaque(255, 255, 255), 0, 0.5, "dissolve", undefined, dropped);
    expect(Array.from(dropDst)).toEqual([0, 0, 0, 255]);
    // Full opacity keeps every pixel; the dither only thins partial alpha.
    const fullDst = opaque(0, 0, 0);
    compositeBlendPixelOver(fullDst, 0, opaque(255, 255, 255), 0, 1, "dissolve", undefined, dropped);
    expect(Array.from(fullDst)).toEqual([255, 255, 255, 255]);
    let keptCount = 0;
    const total = 64 * 64;
    for (let y = 0; y < 64; y += 1) {
      for (let x = 0; x < 64; x += 1) {
        const cell = opaque(0, 0, 0);
        compositeBlendPixelOver(cell, 0, opaque(255, 255, 255), 0, 0.5, "dissolve", undefined, { x, y });
        if (cell[0] === 128) {
          keptCount += 1;
        }
      }
    }
    expect(keptCount).toBeGreaterThan(total / 4);
    expect(keptCount).toBeLessThan((3 * total) / 4);
  });

  it("composites blended colors with normal alpha", () => {
    const opaque = (r: number, g: number, b: number): Uint8ClampedArray =>
      new Uint8ClampedArray([r, g, b, 255]);
    const dst = opaque(255, 0, 0);
    compositeBlendPixelOver(dst, 0, opaque(128, 128, 128), 0, 1, "multiply");
    expect(Array.from(dst)).toEqual([128, 0, 0, 255]);
    const light = opaque(255, 0, 0);
    compositeBlendPixelOver(light, 0, opaque(128, 128, 128), 0, 1, "screen");
    expect(Array.from(light)).toEqual([255, 128, 128, 255]);
    const untouched = opaque(10, 20, 30);
    compositeBlendPixelOver(untouched, 0, new Uint8ClampedArray([0, 0, 0, 0]), 0, 1, "multiply");
    expect(Array.from(untouched)).toEqual([10, 20, 30, 255]);
    const diffed = opaque(255, 0, 0);
    compositeBlendPixelOver(diffed, 0, opaque(0, 255, 0), 0, 1, "difference");
    expect(Array.from(diffed)).toEqual([255, 255, 0, 255]);
    const halved = opaque(200, 100, 50);
    compositeBlendPixelOver(halved, 0, opaque(255, 255, 255), 0, 0.5, "subtract");
    expect(Array.from(halved)).toEqual([100, 50, 25, 255]);
    const burned = opaque(255, 0, 0);
    compositeBlendPixelOver(burned, 0, opaque(128, 128, 128), 0, 1, "linear-burn");
    expect(Array.from(burned)).toEqual([128, 0, 0, 255]);
    const darker = opaque(255, 0, 0);
    compositeBlendPixelOver(darker, 0, opaque(0, 255, 0), 0, 1, "darker-color");
    expect(Array.from(darker)).toEqual([255, 0, 0, 255]);
    const lighter = opaque(255, 0, 0);
    compositeBlendPixelOver(lighter, 0, opaque(0, 255, 0), 0, 1, "lighter-color");
    expect(Array.from(lighter)).toEqual([0, 255, 0, 255]);
    // Partial transparent backdrop: raw source shows through where the
    // backdrop is transparent (standard W3C/PDF/Krita blend composition).
    // Darken(#808080 alpha 128, opaque #c8c8c8) = 128*(128/255) + 200*(127/255) = 164.
    const partialBackdrop = new Uint8ClampedArray([128, 128, 128, 128]);
    compositeBlendPixelOver(partialBackdrop, 0, opaque(200, 200, 200), 0, 1, "darken");
    expect(Array.from(partialBackdrop)).toEqual([164, 164, 164, 255]);
  });

  it("maps pressure gain into a min/max size range", () => {
    expect(pressureSizeInRange("size", 0, 2, 10)).toBe(2);
    expect(pressureSizeInRange("size", 1, 2, 10)).toBe(10);
    expect(pressureSizeInRange("size", 0.5, 2, 10)).toBe(6);
    expect(pressureSizeInRange("size+opacity", 0.25, 1, 5)).toBe(2);
    expect(pressureSizeInRange("none", 0.5, 2, 10)).toBe(10);
    expect(pressureSizeInRange("opacity", 0.5, 2, 10)).toBe(10);
    expect(pressureSizeInRange("size", 0.5, 10, 10)).toBe(10);
    expect(pressureSizeInRange("size", Number.NaN, 2, 10)).toBe(10);
  });
  it("buildShadeRemap steps each entry to the next and drops the last", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const green = { r: 0, g: 255, b: 0, a: 255 };
    const blue = { r: 0, g: 0, b: 255, a: 255 };
    expect(buildShadeRemap([]).size).toBe(0);
    expect(buildShadeRemap([red]).size).toBe(0);
    const remap = buildShadeRemap([red, green, blue]);
    expect(remap.get((255 << 16) | (0 << 8) | 0)).toEqual({ r: 0, g: 255, b: 0, a: 255 });
    expect(remap.get((0 << 16) | (255 << 8) | 0)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
    expect(remap.has((0 << 16) | (0 << 8) | 255)).toBe(false);
    const back = buildShadeRemap([red, green, blue], "backward");
    expect(back.get((0 << 16) | (255 << 8) | 0)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
    expect(back.has((255 << 16) | (0 << 8) | 0)).toBe(false);
  });

  it("applyShadeMask steps base pixels and leaves misses alone", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const green = { r: 0, g: 255, b: 0, a: 255 };
    const blue = { r: 0, g: 0, b: 255, a: 255 };
    const palette = [red, green, blue];
    const base = createPixelBuffer(4, 1);
    setPixel(base, 4, 1, 0, 0, red);
    setPixel(base, 4, 1, 1, 0, green);
    setPixel(base, 4, 1, 2, 0, blue);
    // x=3 stays transparent.
    const mask = new Uint8Array([255, 255, 255, 255]);
    const buffer = base.slice();
    applyShadeMask(buffer, base, mask, 4, 1, palette);
    // Red -> green, green -> blue, blue (last) untouched, transparent untouched.
    expect(getPixel(buffer, 4, 1, 0, 0)).toEqual({ r: 0, g: 255, b: 0, a: 255 });
    expect(getPixel(buffer, 4, 1, 1, 0)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
    expect(getPixel(buffer, 4, 1, 2, 0)).toEqual(blue);
    expect(getPixel(buffer, 4, 1, 3, 0)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });

  it("applyShadeMask ignores off-palette colors and preserves source alpha", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const green = { r: 0, g: 255, b: 0, a: 255 };
    const base = createPixelBuffer(2, 1);
    setPixel(base, 2, 1, 0, 0, { r: 1, g: 2, b: 3, a: 128 });
    setPixel(base, 2, 1, 1, 0, { ...red, a: 128 });
    const mask = new Uint8Array([255, 255]);
    const buffer = base.slice();
    applyShadeMask(buffer, base, mask, 2, 1, [red, green]);
    expect(getPixel(buffer, 2, 1, 0, 0)).toEqual({ r: 1, g: 2, b: 3, a: 128 });
    expect(getPixel(buffer, 2, 1, 1, 0)).toEqual({ r: 0, g: 255, b: 0, a: 128 });
  });
});

describe("selection-clipped flood fill", () => {
  it("fills only inside the gate while traversing through it", () => {
    const buffer = createPixelBuffer(6, 6);
    const red = { r: 255, g: 0, b: 0, a: 255 };
    // Gate: left half only (x < 3). The fill starts left and the whole
    // canvas is one contiguous region, but only the left half writes.
    const gate = {
      allow: (x: number): boolean => x < 3,
      colorFor: (_x: number, _y: number, base: GnumarusRgba): GnumarusRgba => base,
    };
    const filled = floodFill(buffer, 6, 6, 0, 0, red, undefined, "normal", gate);
    expect(filled).toBe(18);
    for (let y = 0; y < 6; y += 1) {
      for (let x = 0; x < 6; x += 1) {
        const pixel = getPixel(buffer, 6, 6, x, y);
        if (x < 3) {
          expect(pixel).toEqual(red);
        } else {
          expect(pixel).toEqual({ r: 0, g: 0, b: 0, a: 0 });
        }
      }
    }
  });
});

describe("closeWallGaps", () => {
  it("returns an identical copy for radius 0 or degenerate input", () => {
    const walls = new Uint8Array([0, 1, 0, 1]);
    expect(closeWallGaps(walls, 2, 2, 0)).toEqual(walls);
    expect(closeWallGaps(walls, 2, 2, 0)).not.toBe(walls);
    expect(closeWallGaps(walls, 3, 3, 2)).toEqual(walls);
  });

  it("bridges a short straight gap while keeping the wall", () => {
    // 1px wall row with a 2px gap at x=4..5, free rows above and below.
    const walls = new Uint8Array(30);
    for (let x = 0; x < 10; x += 1) {
      if (x !== 4 && x !== 5) {
        walls[1 * 10 + x] = 1;
      }
    }
    const closed = closeWallGaps(walls, 10, 3, 1);
    for (let x = 0; x < 10; x += 1) {
      expect(closed[1 * 10 + x]).toBe(1);
    }
    expect(closed).not.toBe(walls);
  });

  it("leaves a gap wider than twice the radius open", () => {
    // 5px gap at x=2..6, radius 1: the middle stays open.
    const walls = new Uint8Array(10);
    walls[0] = 1;
    walls[1] = 1;
    walls[7] = 1;
    walls[8] = 1;
    walls[9] = 1;
    const closed = closeWallGaps(walls, 10, 1, 1);
    expect(closed[0]).toBe(1);
    expect(closed[4]).toBe(0);
    expect(closed[7]).toBe(1);
    // Radius 2 bridges a 4px gap but a 5px gap stays open.
    const wider = new Uint8Array([1, 1, 1, 0, 0, 0, 0, 0, 1, 1, 1]);
    const closedWide = closeWallGaps(wider, 11, 1, 2);
    expect(closedWide).toEqual(wider);
  });

  it("bridges a diagonal gap (orientation independent)", () => {
    const at = (x: number, y: number): number => y * 8 + x;
    const walls = new Uint8Array(64);
    for (let i = 0; i < 8; i += 1) {
      if (i !== 3) {
        walls[at(i, i)] = 1;
      }
    }
    const closed = closeWallGaps(walls, 8, 8, 1);
    expect(closed[at(3, 3)]).toBe(1);
    expect(closed[at(0, 0)]).toBe(1);
    expect(closed[at(7, 7)]).toBe(1);
    expect(closed[at(0, 7)]).toBe(0);
  });

  it("round-trips an intact wall unchanged", () => {
    const walls = new Uint8Array([1, 1, 1, 0, 0, 0, 0, 0, 1, 1, 1]);
    expect(closeWallGaps(walls, 11, 1, 2)).toEqual(walls);
  });
});

describe("gap-aware flood fill", () => {
  const RED = { r: 255, g: 0, b: 0, a: 255 };
  const CLEAR = { r: 0, g: 0, b: 0, a: 0 };

  /** 12x12 canvas with a black 1px box (2,2)-(9,9); top edge gap at x=gapX0..gapX1. */
  function gappedBox(gapX0: number, gapX1: number): Uint8ClampedArray {
    const buffer = new Uint8ClampedArray(12 * 12 * 4);
    const wall = (x: number, y: number): void => {
      const at = (y * 12 + x) * 4;
      buffer[at] = 0;
      buffer[at + 1] = 0;
      buffer[at + 2] = 0;
      buffer[at + 3] = 255;
    };
    for (let x = 2; x <= 9; x += 1) {
      if (x < gapX0 || x > gapX1) {
        wall(x, 2);
      }
      wall(x, 9);
    }
    for (let y = 3; y <= 8; y += 1) {
      wall(2, y);
      wall(9, y);
    }
    return buffer;
  }

  it("leaks through a 2px gap with radius 0 and is contained with radius 1", () => {
    const open = gappedBox(5, 6);
    const leaked = floodFill(open, 12, 12, 5, 5, RED, undefined, "normal", undefined, 0);
    expect(leaked).toBeGreaterThan(36);
    expect(getPixel(open, 12, 12, 5, 0)).toEqual(RED);

    const closed = gappedBox(5, 6);
    const filled = floodFill(closed, 12, 12, 5, 5, RED, undefined, "normal", undefined, 1);
    // Interior x=3..8, y=3..8 fully painted, nothing outside.
    expect(filled).toBe(36);
    for (let y = 0; y < 12; y += 1) {
      for (let x = 0; x < 12; x += 1) {
        const pixel = getPixel(closed, 12, 12, x, y);
        if (x >= 3 && x <= 8 && y >= 3 && y <= 8) {
          expect(pixel).toEqual(RED);
        } else {
          expect(pixel).not.toEqual(RED);
        }
      }
    }
    // The bridged gap itself stays unpainted (free space, never a wall).
    expect(getPixel(closed, 12, 12, 5, 2)).toEqual(CLEAR);
    expect(getPixel(closed, 12, 12, 6, 2)).toEqual(CLEAR);
  });

  it("keeps an intact box identical with and without a gap radius", () => {
    const plain = gappedBox(10, 9);
    const filledPlain = floodFill(plain, 12, 12, 5, 5, RED, undefined, "normal", undefined, 0);
    const gapped = gappedBox(10, 9);
    const filledGap = floodFill(gapped, 12, 12, 5, 5, RED, undefined, "normal", undefined, 2);
    expect(filledPlain).toBe(36);
    expect(filledGap).toBe(36);
    expect(buffersEqual(plain, gapped)).toBe(true);
  });
});
