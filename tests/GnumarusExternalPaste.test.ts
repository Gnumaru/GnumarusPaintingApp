import { describe, expect, it } from "vitest";
import { clipCenteredPasteRect, hashImageBytes } from "../src/canvas/GnumarusCanvasEngine";

describe("clipCenteredPasteRect", () => {
  it("centers a smaller image in the texture", () => {
    // 8x8 image in a 64x64 texture starts at (28, 28).
    expect(clipCenteredPasteRect(8, 8, 64, 64)).toEqual({
      originX: 28,
      originY: 28,
      minX: 28,
      minY: 28,
      width: 8,
      height: 8,
      shiftX: 0,
      shiftY: 0,
    });
  });

  it("centers exactly when sizes match", () => {
    expect(clipCenteredPasteRect(64, 64, 64, 64)).toEqual({
      originX: 0,
      originY: 0,
      minX: 0,
      minY: 0,
      width: 64,
      height: 64,
      shiftX: 0,
      shiftY: 0,
    });
  });

  it("rounds odd offsets toward the center", () => {
    // (64-7)/2 = 28.5 rounds to 29; floating center stays at 32.5.
    const rect = clipCenteredPasteRect(7, 5, 64, 64);
    expect(rect?.minX).toBe(29);
    expect(rect?.minX).toBe(rect?.originX);
    expect(rect?.width).toBe(7);
    expect(rect?.height).toBe(5);
  });

  it("clips a larger image to the texture center", () => {
    // 128x128 screenshot into a 64x64 cell: middle 64x64, offset 32.
    expect(clipCenteredPasteRect(128, 128, 64, 64)).toEqual({
      originX: -32,
      originY: -32,
      minX: 0,
      minY: 0,
      width: 64,
      height: 64,
      shiftX: 32,
      shiftY: 32,
    });
  });

  it("clips mixed larger/smaller axes independently", () => {
    const rect = clipCenteredPasteRect(100, 10, 64, 64);
    expect(rect).toEqual({
      originX: -18,
      originY: 27,
      minX: 0,
      minY: 27,
      width: 64,
      height: 10,
      shiftX: 18,
      shiftY: 0,
    });
  });

  it("rejects invalid dimensions", () => {
    expect(clipCenteredPasteRect(0, 8, 64, 64)).toBeNull();
    expect(clipCenteredPasteRect(8, 0, 64, 64)).toBeNull();
    expect(clipCenteredPasteRect(8, 8, 0, 64)).toBeNull();
    expect(clipCenteredPasteRect(-4, 8, 64, 64)).toBeNull();
    expect(clipCenteredPasteRect(8.5, 8, 64, 64)).toBeNull();
    expect(clipCenteredPasteRect(Number.NaN, 8, 64, 64)).toBeNull();
  });
});

describe("hashImageBytes", () => {
  it("is deterministic for identical pixels", () => {
    const first = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]);
    const second = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]);
    expect(hashImageBytes(first, 2, 1)).toBe(hashImageBytes(second, 2, 1));
  });

  it("changes with a single byte or different dimensions", () => {
    const base = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]);
    const tweaked = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 254, 255]);
    expect(hashImageBytes(tweaked, 2, 1)).not.toBe(hashImageBytes(base, 2, 1));
    expect(hashImageBytes(base, 1, 2)).not.toBe(hashImageBytes(base, 2, 1));
  });
});
