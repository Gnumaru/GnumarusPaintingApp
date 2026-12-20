import { describe, expect, it } from "vitest";
import {
  blurSelectionMask,
  cellRectCells,
  clampSelectionRect,
  colorDistanceRGBA,
  colorSelectTolerance,
  dilateSelectionMask,
  ellipseSelectMask,
  ellipseSelectionTightSize,
  erodeSelectionMask,
  featherSelectionMask,
  floodSelectMask,
  globalSelectMask,
  countSelectionMask,
  intersectSelectionRects,
  isEmptySelectionRect,
  normalizeSelectionRect,
  polygonSelectMask,
  polygonSelectMaskUnbounded,
  resizeSelectionBox,
  previewEllipseSelection,
  selectionMaskBoundaryPath,
  selectionMaskBox,
  toggleSelectedFrame,
  toggleSelectedId,
  unionSelectedFrameRange,
  unionSelectedIdRange,
  unionSelectionBox,
} from "../src/canvas/GnumarusSelectionBoolean";

describe("GnumarusSelectionBoolean", () => {
  it("normalizes corners to exclusive-max rects", () => {
    expect(normalizeSelectionRect(5, 8, 2, 3)).toEqual({ minX: 2, minY: 3, maxX: 6, maxY: 9 });
    expect(normalizeSelectionRect(2, 3, 2, 3)).toEqual({ minX: 2, minY: 3, maxX: 3, maxY: 4 });
    expect(isEmptySelectionRect({ minX: 4, minY: 1, maxX: 4, maxY: 9 })).toBe(true);
    expect(isEmptySelectionRect({ minX: 1, minY: 1, maxX: 4, maxY: 9 })).toBe(false);
  });

  it("clamps rects into texture bounds", () => {
    expect(clampSelectionRect({ minX: -4, minY: -2, maxX: 100, maxY: 90 }, 64, 64)).toEqual({
      minX: 0,
      minY: 0,
      maxX: 64,
      maxY: 64,
    });
    expect(clampSelectionRect({ minX: 70, minY: 70, maxX: 80, maxY: 80 }, 64, 64)).toBeNull();
    expect(clampSelectionRect({ minX: 60, minY: 60, maxX: 70, maxY: 70 }, 64, 64)).toEqual({
      minX: 60,
      minY: 60,
      maxX: 64,
      maxY: 64,
    });
  });

  it("intersects rects, null when disjoint", () => {
    const a = normalizeSelectionRect(10, 10, 20, 20);
    const b = normalizeSelectionRect(15, 15, 25, 25);
    expect(intersectSelectionRects(a, b)).toEqual({ minX: 15, minY: 15, maxX: 21, maxY: 21 });
    expect(intersectSelectionRects(a, normalizeSelectionRect(30, 30, 40, 40))).toBeNull();
    // Touching edges share no pixel.
    expect(intersectSelectionRects(a, normalizeSelectionRect(21, 10, 30, 20))).toBeNull();
    expect(intersectSelectionRects(a, a)).toEqual({ minX: 10, minY: 10, maxX: 21, maxY: 21 });
  });

  it("unions rects into the bounding box", () => {
    const box = unionSelectionBox(normalizeSelectionRect(10, 10, 12, 12), normalizeSelectionRect(40, 40, 42, 42));
    expect(box).toEqual({ minX: 10, minY: 10, maxX: 43, maxY: 43 });
  });

  it("counts mask bits and finds the tight box", () => {
    const mask = new Uint8Array(4 * 4);
    expect(countSelectionMask(mask)).toBe(0);
    expect(selectionMaskBox(mask, 4, 4)).toBeNull();
    mask[1 * 4 + 1] = 255;
    mask[2 * 4 + 3] = 255;
    expect(countSelectionMask(mask)).toBe(2);
    expect(selectionMaskBox(mask, 4, 4)).toEqual({ minX: 1, minY: 1, maxX: 4, maxY: 3 });
    expect(selectionMaskBox(new Uint8Array(3), 4, 4)).toBeNull();
  });
});

describe("selectionMaskBoundaryPath", () => {
  it("emits an empty path for empty or invalid masks", () => {
    expect(selectionMaskBoundaryPath(new Uint8Array(16), 4, 4)).toBe("");
    expect(selectionMaskBoundaryPath(new Uint8Array(3), 4, 4)).toBe("");
  });

  it("traces a single pixel as four unit edges", () => {
    expect(selectionMaskBoundaryPath(new Uint8Array([255]), 1, 1)).toBe("M0,0L1,0 M0,1L1,1 M0,0L0,1 M1,0L1,1");
  });

  it("merges box sides into one run per side", () => {
    const mask = new Uint8Array(3 * 3).fill(255);
    expect(selectionMaskBoundaryPath(mask, 3, 3)).toBe("M0,0L3,0 M0,3L3,3 M0,0L0,3 M3,0L3,3");
  });

  it("keeps disjoint regions disjoint", () => {
    const mask = new Uint8Array(5 * 5);
    mask[0] = 255;
    mask[4 * 5 + 4] = 255;
    const path = selectionMaskBoundaryPath(mask, 5, 5);
    expect(path.match(/M/g)?.length ?? 0).toBe(8);
    expect(path).toContain("M0,0L1,0");
    expect(path).toContain("M4,4L5,4");
  });

  it("traces holes and L shapes with exact runs", () => {
    // L tromino: 6 runs.
    const l = new Uint8Array([255, 255, 255, 0]);
    const lPath = selectionMaskBoundaryPath(l, 2, 2);
    expect(lPath.match(/M/g)?.length ?? 0).toBe(6);
    expect(lPath).toContain("M0,0L2,0");
    // 5x5 box with the center pixel missing: outer rect plus hole rect.
    const donut = new Uint8Array(5 * 5).fill(255);
    donut[2 * 5 + 2] = 0;
    const donutPath = selectionMaskBoundaryPath(donut, 5, 5);
    expect(donutPath.match(/M/g)?.length ?? 0).toBe(8);
    expect(donutPath).toContain("M0,0L5,0");
    expect(donutPath).toContain("M2,2L3,2");
  });
});

describe("selection shape masks", () => {
  it("masks an inscribed ellipse (1px box selects its pixel)", () => {
    expect(Array.from(ellipseSelectMask({ minX: 5, minY: 5, maxX: 6, maxY: 6 }))).toEqual([255]);
    const mask = ellipseSelectMask({ minX: 0, minY: 0, maxX: 5, maxY: 5 });
    expect(mask.length).toBe(25);
    // Corners out, edge centers in.
    expect(mask[0]).toBe(0);
    expect(mask[2]).toBe(255);
    expect(mask[12]).toBe(255);
    expect(countSelectionMask(mask)).toBeGreaterThan(0);
  });

  it("fills lasso polygons with the even-odd rule", () => {
    const triangle = polygonSelectMask(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 0, y: 10 },
      ],
      64,
      64,
    );
    expect(triangle).not.toBeNull();
    expect(triangle?.minX).toBe(0);
    expect(triangle?.minY).toBe(0);
    expect(countSelectionMask(triangle?.mask ?? new Uint8Array(0))).toBeGreaterThan(0);
    expect(polygonSelectMask([{ x: 1, y: 1 }], 64, 64)).toBeNull();
    expect(polygonSelectMask([], 64, 64)).toBeNull();
  });

  it("fills lasso polygons without clamping to a texture box", () => {
    const triangle = polygonSelectMaskUnbounded([
      { x: -5, y: -5 },
      { x: 10, y: -5 },
      { x: -5, y: 10 },
    ]);
    expect(triangle).not.toBeNull();
    expect(triangle?.minX).toBe(-5);
    expect(triangle?.minY).toBe(-5);
    expect(countSelectionMask(triangle?.mask ?? new Uint8Array(0))).toBeGreaterThan(0);
    expect(polygonSelectMaskUnbounded([{ x: 1, y: 1 }])).toBeNull();
    expect(polygonSelectMaskUnbounded([])).toBeNull();
    expect(
      polygonSelectMaskUnbounded([
        { x: 0, y: 0 },
        { x: 5000, y: 0 },
        { x: 0, y: 5000 },
      ]),
    ).toBeNull();
  });

  it("matches colors by RGBA distance with a threshold", () => {
    expect(colorDistanceRGBA(0, 0, 0, 0, 0, 0, 0, 0)).toBe(0);
    expect(colorSelectTolerance(0)).toBe(0);
    expect(colorSelectTolerance(100)).toBeCloseTo(510, 0);
    // 4x1: red, near-red, blue, transparent.
    const buffer = new Uint8ClampedArray([255, 0, 0, 255, 254, 0, 0, 255, 0, 0, 255, 255, 0, 0, 0, 0]);
    const exact = floodSelectMask(buffer, 4, 1, 0, 0, colorSelectTolerance(0));
    expect(Array.from(exact)).toEqual([255, 0, 0, 0]);
    const loose = floodSelectMask(buffer, 4, 1, 0, 0, colorSelectTolerance(100));
    expect(countSelectionMask(loose)).toBe(4);
    const global = globalSelectMask(buffer, 4, 1, 2, 0, colorSelectTolerance(0));
    expect(Array.from(global)).toEqual([0, 0, 255, 0]);
    expect(countSelectionMask(floodSelectMask(buffer, 4, 1, 9, 9, 10))).toBe(0);
  });
});

describe("GnumarusSelectionMaskOps", () => {
  it("blurs hard mask edges into ramps", () => {
    const mask = new Uint8Array(25).fill(0);
    for (const [x, y] of [[1, 1], [2, 1], [3, 1], [1, 2], [2, 2], [3, 2], [1, 3], [2, 3], [3, 3]] as Array<[number, number]>) {
      mask[y * 5 + x] = 255;
    }
    const blurred = blurSelectionMask(mask, 5, 5, 1);
    expect(blurred[2 * 5 + 2]).toBe(255);
    expect(blurred[1 * 5 + 2]).toBeGreaterThan(0);
    expect(blurred[1 * 5 + 2]).toBeLessThan(255);
    expect(blurred[0]).toBeLessThan(blurred[1 * 5 + 2]);
    expect(Array.from(blurSelectionMask(mask, 5, 5, 0))).toEqual(Array.from(mask));
  });

  it("dilates set pixels outward and erodes them inward", () => {
    const mask = new Uint8Array(25).fill(0);
    mask[12] = 255;
    const grown = dilateSelectionMask(mask, 5, 5, 1);
    expect(countSelectionMask(grown)).toBe(9);
    const shrunk = erodeSelectionMask(grown, 5, 5, 1);
    expect(countSelectionMask(shrunk)).toBe(1);
    expect(erodeSelectionMask(mask, 5, 5, 1)[12]).toBe(0);
    expect(dilateSelectionMask(mask, 5, 5, 0)[12]).toBe(255);
  });

  it("erodes full-mask borders inward (outside is empty)", () => {
    const full = new Uint8Array(16).fill(255);
    const once = erodeSelectionMask(full, 4, 4, 1);
    expect(countSelectionMask(once)).toBe(4);
    expect(once[0]).toBe(0);
    expect(once[1 * 4 + 1]).toBe(255);
  });
});

describe("GnumarusFeatherMask", () => {
  it("pads symmetrically and fades to zero at the border", () => {
    const mask = new Uint8Array(16).fill(255);
    const grown = featherSelectionMask(mask, 4, 4, 1);
    expect(grown.width).toBe(6);
    expect(grown.height).toBe(6);
    // Interior keeps full weight (full kernel coverage).
    const center = grown.mask[3 * 6 + 3] as number;
    expect(center).toBe(255);
    // Falloff: edge of the source area is partial, padded border is fainter.
    const edge = grown.mask[1 * 6 + 1] as number;
    expect(edge).toBeGreaterThan(0);
    expect(edge).toBeLessThan(255);
    const corner = grown.mask[0] as number;
    expect(corner).toBeLessThan(edge);
    // Symmetric padding keeps the center aligned with the old center.
    expect(grown.mask[2 * 6 + 2]).toBe(grown.mask[3 * 6 + 3]);
  });

  it("passes invalid input through unchanged", () => {
    const mask = new Uint8Array([255, 0, 0, 255]);
    const same = featherSelectionMask(mask, 2, 2, 0);
    expect(Array.from(same.mask)).toEqual([255, 0, 0, 255]);
    expect({ width: same.width, height: same.height }).toEqual({ width: 2, height: 2 });
  });
});

describe("GnumarusMultiSelection", () => {
  it("toggles frame membership keeping ascending order", () => {
    expect(toggleSelectedFrame([0, 1], 9, 10)).toEqual([0, 1, 9]);
    expect(toggleSelectedFrame([0, 1, 9], 9, 10)).toEqual([0, 1]);
    expect(toggleSelectedFrame([0, 1], 10, 10)).toEqual([0, 1]);
    expect(toggleSelectedFrame([1, 0], 0, 5)).toEqual([1]);
  });

  it("unions frame intervals clamped to the project", () => {
    expect(unionSelectedFrameRange([0], 9, 7, 10)).toEqual([0, 7, 8, 9]);
    expect(unionSelectedFrameRange([0, 1], 1, 2, 10)).toEqual([0, 1, 2]);
    expect(unionSelectedFrameRange([], 0, 99, 4)).toEqual([0, 1, 2, 3]);
  });

  it("toggles ids keeping stack order", () => {
    const order = ["a", "b", "c"];
    expect(toggleSelectedId(["a"], "c", order)).toEqual(["a", "c"]);
    expect(toggleSelectedId(["a", "c"], "c", order)).toEqual(["a"]);
    expect(toggleSelectedId(["a"], "zzz", order)).toEqual(["a"]);
  });

  it("unions id intervals or returns null for unknown endpoints", () => {
    const order = ["a", "b", "c", "d"];
    expect(unionSelectedIdRange(["a"], "c", "b", order)).toEqual(["a", "b", "c"]);
    expect(unionSelectedIdRange([], null, "b", order)).toBeNull();
    expect(unionSelectedIdRange(["a"], "zzz", "b", order)).toBeNull();
  });

  it("previews the exact clamped ellipse commit mask", () => {
    const preview = previewEllipseSelection(10, 10, 20, 20, 64, 64);
    expect(preview).not.toBeNull();
    expect(preview?.minX).toBe(10);
    expect(preview?.minY).toBe(10);
    expect(preview?.width).toBe(11);
    expect(preview?.height).toBe(11);
    // Same mask the commit path would build for the same drag.
    const box = { minX: 10, minY: 10, maxX: 21, maxY: 21 };
    expect(Array.from(preview?.mask ?? [])).toEqual(Array.from(ellipseSelectMask(box)));
    // Drag direction does not matter.
    const reversed = previewEllipseSelection(20, 20, 10, 10, 64, 64);
    expect(Array.from(reversed?.mask ?? [])).toEqual(Array.from(preview?.mask ?? []));
    // Out-of-bounds drags clamp; fully outside is null.
    const clamped = previewEllipseSelection(-10, -10, 5, 5, 64, 64);
    expect(clamped?.minX).toBe(0);
    expect(clamped?.minY).toBe(0);
    expect(previewEllipseSelection(70, 70, 80, 80, 64, 64)).toBeNull();
  });

  it("collects cell rectangles in visual row order", () => {
    const order = ["bottom", "middle", "top"];
    expect(cellRectCells({ layerId: "middle", frame: 1 }, { layerId: "middle", frame: 1 }, order, 4)).toEqual([
      { layerId: "middle", frame: 1 },
    ]);
    // Corner order does not matter; rows follow the given order.
    expect(cellRectCells({ layerId: "top", frame: 0 }, { layerId: "bottom", frame: 2 }, order, 4)).toEqual([
      { layerId: "bottom", frame: 0 },
      { layerId: "bottom", frame: 1 },
      { layerId: "bottom", frame: 2 },
      { layerId: "middle", frame: 0 },
      { layerId: "middle", frame: 1 },
      { layerId: "middle", frame: 2 },
      { layerId: "top", frame: 0 },
      { layerId: "top", frame: 1 },
      { layerId: "top", frame: 2 },
    ]);
    // Unknown layers or out-of-range frames yield nothing.
    expect(cellRectCells({ layerId: "ghost", frame: 0 }, { layerId: "top", frame: 0 }, order, 4)).toEqual([]);
    expect(cellRectCells({ layerId: "top", frame: 0 }, { layerId: "top", frame: 9 }, order, 4)).toEqual([]);
    expect(cellRectCells({ layerId: "top", frame: 0 }, { layerId: "top", frame: 1 }, order, 0)).toEqual([]);
  });


  it("computes the exact tight size of ellipse selection masks", () => {
    for (let width = 1; width <= 24; width += 1) {
      for (let height = 1; height <= 24; height += 1) {
        const mask = ellipseSelectMask({ minX: 0, minY: 0, maxX: width, maxY: height });
        const box = selectionMaskBox(mask, width, height);
        expect(ellipseSelectionTightSize(width, height)).toEqual({
          width: (box?.maxX ?? 0) - (box?.minX ?? 0),
          height: (box?.maxY ?? 0) - (box?.minY ?? 0),
        });
      }
    }
    // Flat ellipses lose edge columns whose centers fall outside the curve.
    expect(ellipseSelectionTightSize(100, 2)).toEqual({ width: 86, height: 2 });
    expect(ellipseSelectionTightSize(0, 10)).toEqual({ width: 0, height: 0 });
  });

  it("resizeSelectionBox drags corners and edges with clamping", () => {
    const box = { x0: 10, y0: 10, x1: 21, y1: 21 };
    // East edge +6 grows; west edge -6 shrinks; minimum 1px holds.
    expect(resizeSelectionBox(box, "e", 27, 15, 64, 64)).toEqual({ x0: 10, y0: 10, x1: 27, y1: 21 });
    expect(resizeSelectionBox(box, "w", 4, 15, 64, 64)).toEqual({ x0: 4, y0: 10, x1: 21, y1: 21 });
    expect(resizeSelectionBox(box, "w", 20, 15, 64, 64)).toEqual({ x0: 20, y0: 10, x1: 21, y1: 21 });
    expect(resizeSelectionBox(box, "se", 30, 30, 64, 64)).toEqual({ x0: 10, y0: 10, x1: 30, y1: 30 });
    expect(resizeSelectionBox(box, "n", 15, 3, 64, 64)).toEqual({ x0: 10, y0: 3, x1: 21, y1: 21 });
    // Clamped to the texture and to whole pixels.
    expect(resizeSelectionBox(box, "e", 100.6, 15, 64, 64)).toEqual({ x0: 10, y0: 10, x1: 64, y1: 21 });
    expect(resizeSelectionBox(box, "nw", -5.4, -5.4, 64, 64)).toEqual({ x0: 0, y0: 0, x1: 21, y1: 21 });
    // West past east collapses to the 1px minimum instead of inverting.
    expect(resizeSelectionBox(box, "w", 100, 15, 64, 64)).toEqual({ x0: 20, y0: 10, x1: 21, y1: 21 });
    // Degenerate textures collapse to null.
    expect(resizeSelectionBox(box, "e", 5, 5, 0, 0)).toBeNull();
  });
});
