import { describe, expect, it } from "vitest";
import {
  clipPolygonHalf,
  insetCutEdge,
  isPanelHoleValid,
  panelHoleContains,
  rasterizePanel,
  rectPanelHole,
  splitPolygonBySegment,
  type GnumarusPanelHole,
} from "../src/canvas/GnumarusPanel";

const SQUARE = [
  { x: 0, y: 0 },
  { x: 10, y: 0 },
  { x: 10, y: 10 },
  { x: 0, y: 10 },
];

function hole(points = SQUARE): GnumarusPanelHole {
  return { id: "h1", points: points.map((p) => ({ ...p })), frameWidth: 0, frameColor: "#000000" };
}

describe("GnumarusPanel", () => {
  it("validates holes", () => {
    expect(isPanelHoleValid(hole())).toBe(true);
    expect(isPanelHoleValid({ ...hole(), points: [{ x: 0, y: 0 }] })).toBe(false);
    expect(
      isPanelHoleValid({ ...hole(), points: [{ x: 0, y: 0 }, { x: 1, y: Number.NaN }, { x: 2, y: 2 }] }),
    ).toBe(false);
  });

  it("tests point containment even-odd", () => {
    expect(panelHoleContains(hole(), 5, 5)).toBe(true);
    expect(panelHoleContains(hole(), 15, 5)).toBe(false);
    expect(panelHoleContains(hole(), -1, 5)).toBe(false);
  });

  it("clips to a half-plane keeping the cut edge", () => {
    const left = clipPolygonHalf(SQUARE, 5, -5, 5, 15, true);
    expect(left.length).toBeGreaterThanOrEqual(3);
    for (const point of left) {
      expect(point.x).toBeLessThanOrEqual(5 + 1e-6);
    }
    const right = clipPolygonHalf(SQUARE, 5, -5, 5, 15, false);
    for (const point of right) {
      expect(point.x).toBeGreaterThanOrEqual(5 - 1e-6);
    }
  });

  it("splits a square with a crossing segment and misses otherwise", () => {
    const pieces = splitPolygonBySegment(SQUARE, 5, -5, 5, 15);
    expect(pieces.length).toBe(2);
    // Left piece stays left of x=5, right piece right of it.
    const left = pieces[0] as { x: number; y: number }[];
    const right = pieces[1] as { x: number; y: number }[];
    expect(Math.max(...left.map((p) => p.x))).toBeLessThanOrEqual(5 + 1e-6);
    expect(Math.min(...right.map((p) => p.x))).toBeGreaterThanOrEqual(5 - 1e-6);
    // A segment fully outside misses: single piece returned.
    expect(splitPolygonBySegment(SQUARE, 20, 20, 30, 30).length).toBe(1);
    expect(splitPolygonBySegment(SQUARE, 20, -5, 20, 15).length).toBe(1);
    // Degenerate segment never splits.
    expect(splitPolygonBySegment(SQUARE, 5, 5, 5, 5).length).toBe(1);
  });

  it("insets only the near-cut region", () => {
    const left = clipPolygonHalf(SQUARE, 5, -5, 5, 15, true);
    const inset = insetCutEdge(left, 5, -5, 5, 15, 2, true);
    // Cut-edge vertices (x=5) move to x=3; far vertices stay.
    for (const point of inset) {
      expect(point.x).toBeLessThanOrEqual(5);
    }
    const moved = inset.filter((p) => Math.abs(p.x - 3) < 1e-6);
    expect(moved.length).toBeGreaterThan(0);
    const kept = inset.filter((p) => Math.abs(p.x) < 1e-9);
    expect(kept.length).toBeGreaterThan(0);
    // Zero gutter returns a copy.
    expect(insetCutEdge(left, 5, -5, 5, 15, 0, true)).toEqual(left);
  });

  it("leaves original vertices near the cut line exactly in place", () => {
    // Regression: only vertices ON the cut line move. A diagonal cut
    // passing close to an original corner must not bend its edges, even
    // with a gutter wider than the distance to that corner.
    const left = clipPolygonHalf(SQUARE, 2.5, -5, 7.5, 15, true);
    const inset = insetCutEdge(left, 2.5, -5, 7.5, 15, 8, true);
    // (0,0) and (0,10) survive the inset byte-identical.
    expect(inset.some((p) => p.x === 0 && p.y === 0)).toBe(true);
    expect(inset.some((p) => p.x === 0 && p.y === 10)).toBe(true);
  });

  it("splits a rectangle diagonally into two quads with collinear cut vertices", () => {
    // Top edge cut at 1/4 width, bottom edge at 3/4: two 4-vertex pieces,
    // outer corners preserved, new vertices on the cut line.
    const pieces = splitPolygonBySegment(SQUARE, 2.5, -1, 7.5, 11);
    expect(pieces.length).toBe(2);
    for (const piece of pieces) {
      expect(piece.length).toBe(4);
    }
    const flat = pieces.flat();
    for (const corner of [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }]) {
      expect(flat.some((p) => Math.abs(p.x - corner.x) < 1e-9 && Math.abs(p.y - corner.y) < 1e-9)).toBe(true);
    }
    // Cut-line vertices are collinear with the cut segment.
    const dx = 7.5 - 2.5;
    const dy = 11 - -1;
    const length = Math.hypot(dx, dy);
    for (const piece of pieces) {
      for (const point of piece) {
        const cross = Math.abs((dx * (point.y - -1) - dy * (point.x - 2.5)) / length);
        const isOriginal = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }].some(
          (corner) => Math.abs(point.x - corner.x) < 1e-9 && Math.abs(point.y - corner.y) < 1e-9,
        );
        if (!isOriginal) {
          expect(cross).toBeLessThan(1e-6);
        }
      }
    }
  });

  it("builds rectangles", () => {
    expect(rectPanelHole(10, 10, 0, 0)).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ]);
  });

  it("rasterizes solid with knocked-out holes", () => {
    const buffer = rasterizePanel({ color: "#ffffff", holes: [hole()] }, 16, 16);
    // Inside the hole: transparent.
    expect(buffer[(5 * 16 + 5) * 4 + 3]).toBe(0);
    // Outside: solid white.
    expect(Array.from(buffer.slice((12 * 16 + 12) * 4, (12 * 16 + 12) * 4 + 4))).toEqual([255, 255, 255, 255]);
    // Empty panel: fully solid.
    const solid = rasterizePanel({ color: "#000000", holes: [] }, 4, 4);
    expect(Array.from(solid.slice(0, 4))).toEqual([0, 0, 0, 255]);
  });

  it("strokes centered frames over hole edges", () => {
    const buffer = rasterizePanel({ color: "#ffffff", holes: [{ ...hole(), frameWidth: 4, frameColor: "#000000" }] }, 16, 16);
    // On the hole edge: opaque black frame.
    expect(Array.from(buffer.slice((0 * 16 + 5) * 4, (0 * 16 + 5) * 4 + 4))).toEqual([0, 0, 0, 255]);
    // Deep inside: still transparent.
    expect(buffer[(5 * 16 + 5) * 4 + 3]).toBe(0);
  });
});
