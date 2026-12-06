/**
 * Pure geometry and rasterization for comic panel contents (knockout
 * layers): a solid color with polygonal holes ("windows" showing the
 * layers below) plus an optional centered frame per hole. No DOM or
 * WebGL: every helper is deterministic and unit-tested; the engine only
 * rasterizes the results into its derived-raster cache.
 *
 * Panels intentionally stop short of vector editing: holes are plain
 * point lists (created by the rectangle/polygon gestures, deleted whole,
 * split by the knife line). Splitting by a line is exact half-plane
 * clipping (Sutherland-Hodgman), no bezier booleans involved.
 */
import {
  parseHexColor,
} from "./GnumarusPixelBuffer";
import { fillPolygonRows } from "../shapes/GnumarusShapes";

export interface GnumarusPanelPoint {
  x: number;
  y: number;
}

export interface GnumarusPanelHole {
  id: string;
  /** Closed implicitly; texture-pixel space; at least 3 finite points. */
  points: GnumarusPanelPoint[];
  /** Centered frame width in px (0 = no frame). */
  frameWidth: number;
  /** Frame color as `#rrggbb`. */
  frameColor: string;
}

export interface GnumarusPanelDocument {
  /** Solid color as `#rrggbb` (gutters are just the gaps between holes). */
  color: string;
  holes: GnumarusPanelHole[];
}

/** Default panel solid (paper white). */
export const GNUMARUS_PANEL_DEFAULT_COLOR = "#ffffff";
/** Default hole frame width in px. */
export const GNUMARUS_PANEL_DEFAULT_FRAME_WIDTH = 3;
/** Default hole frame color. */
export const GNUMARUS_PANEL_DEFAULT_FRAME_COLOR = "#000000";
/** Default knife gutter width in px. */
export const GNUMARUS_PANEL_DEFAULT_GUTTER = 16;

/** Sanitize a `#rrggbb` panel/frame color (fallback on garbage). */
export function sanitizePanelColor(value: string | undefined, fallback = GNUMARUS_PANEL_DEFAULT_COLOR): string {
  if (typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value)) {
    return `#${value.slice(1).toLowerCase()}`;
  }
  return fallback;
}

/** A hole is usable when it has 3+ finite points. */
export function isPanelHoleValid(hole: GnumarusPanelHole): boolean {
  if (hole.points.length < 3) {
    return false;
  }
  for (const point of hole.points) {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
      return false;
    }
  }
  return true;
}

/** Deep copy a panel document (history snapshots must never alias live state). */
export function clonePanelDocument(document: GnumarusPanelDocument): GnumarusPanelDocument {
  return {
    color: document.color,
    holes: document.holes.map((hole) => ({
      id: hole.id,
      points: hole.points.map((point) => ({ x: point.x, y: point.y })),
      frameWidth: hole.frameWidth,
      frameColor: hole.frameColor,
    })),
  };
}

/** Structural validity of a panel document (format parse uses the same rule). */
export function isPanelDocumentValid(document: GnumarusPanelDocument): boolean {
  if (typeof document.color !== "string" || !/^#[0-9a-fA-F]{6}$/.test(document.color)) {
    return false;
  }
  if (!Array.isArray(document.holes)) {
    return false;
  }
  const seen = new Set<string>();
  for (const hole of document.holes) {
    if (typeof hole.id !== "string" || hole.id === "" || seen.has(hole.id)) {
      return false;
    }
    seen.add(hole.id);
    if (!isPanelHoleValid(hole)) {
      return false;
    }
    if (typeof hole.frameWidth !== "number" || !Number.isFinite(hole.frameWidth) || hole.frameWidth < 0) {
      return false;
    }
    if (typeof hole.frameColor !== "string" || !/^#[0-9a-fA-F]{6}$/.test(hole.frameColor)) {
      return false;
    }
  }
  return true;
}

/** Even-odd point-in-polygon for pixel centers. */
export function panelHoleContains(hole: GnumarusPanelHole, x: number, y: number): boolean {
  const points = hole.points;
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const a = points[i] as GnumarusPanelPoint;
    const b = points[j] as GnumarusPanelPoint;
    if (a.y <= y !== b.y <= y) {
      const cross = a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x);
      if (x < cross) {
        inside = !inside;
      }
    }
  }
  return inside;
}

/** Signed distance of p from the directed line a->b (positive = left side). */
function lineSide(ax: number, ay: number, bx: number, by: number, px: number, py: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const length = Math.hypot(dx, dy);
  if (!(length > 1e-9)) {
    return 0;
  }
  return ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / length;
}

/**
 * Clip a polygon against one half-plane of the directed line a->b.
 * Keeps the left side (side >= -eps) or the right side (side <= eps);
 * the cut edge belongs to both halves so nothing is lost.
 */
export function clipPolygonHalf(
  points: GnumarusPanelPoint[],
  ax: number,
  ay: number,
  bx: number,
  by: number,
  keepLeft: boolean,
): GnumarusPanelPoint[] {
  const out: GnumarusPanelPoint[] = [];
  const keep = (px: number, py: number): boolean => {
    const side = lineSide(ax, ay, bx, by, px, py);
    return keepLeft ? side >= -1e-9 : side <= 1e-9;
  };
  for (let i = 0; i < points.length; i += 1) {
    const current = points[i] as GnumarusPanelPoint;
    const next = points[(i + 1) % points.length] as GnumarusPanelPoint;
    const currentIn = keep(current.x, current.y);
    const nextIn = keep(next.x, next.y);
    if (currentIn) {
      out.push({ x: current.x, y: current.y });
    }
    if (currentIn !== nextIn) {
      const dx = next.x - current.x;
      const dy = next.y - current.y;
      const denom = (by - ay) * dx - (bx - ax) * dy;
      if (Math.abs(denom) > 1e-12) {
        const t = ((by - ay) * (ax - current.x) + (bx - ax) * (current.y - ay)) / denom;
        out.push({ x: current.x + dx * t, y: current.y + dy * t });
      }
    }
  }
  return out;
}

/**
 * Split a polygon by the directed segment a->b into left/right pieces.
 * Returns one polygon (the input) when the segment misses it: both
 * endpoints strictly on the same side and no edge crossing. Concave
 * polygons may yield pieces whose shared cut edge is inset later.
 */
export function splitPolygonBySegment(
  points: GnumarusPanelPoint[],
  ax: number,
  ay: number,
  bx: number,
  by: number,
): GnumarusPanelPoint[][] {
  if (points.length < 3 || !(Math.hypot(bx - ax, by - ay) > 1e-9)) {
    return [points];
  }
  // The segment misses the polygon unless some edge crosses the line
  // (a closed polygon with vertices on both strict sides always has one).
  let crosses = false;
  for (let i = 0; i < points.length; i += 1) {
    const current = points[i] as GnumarusPanelPoint;
    const next = points[(i + 1) % points.length] as GnumarusPanelPoint;
    const sideC = lineSide(ax, ay, bx, by, current.x, current.y);
    const sideN = lineSide(ax, ay, bx, by, next.x, next.y);
    if ((sideC > 1e-9 && sideN < -1e-9) || (sideC < -1e-9 && sideN > 1e-9)) {
      crosses = true;
      break;
    }
  }
  if (!crosses) {
    return [points];
  }
  const left = clipPolygonHalf(points, ax, ay, bx, by, true);
  const right = clipPolygonHalf(points, ax, ay, bx, by, false);
  const pieces: GnumarusPanelPoint[][] = [];
  if (left.length >= 3) {
    pieces.push(left);
  }
  if (right.length >= 3) {
    pieces.push(right);
  }
  return pieces.length === 0 ? [points] : pieces;
}

/**
 * Clip an infinite line to a rect (Liang-Barsky): the segment of the line
 * through a->b inside the box, or null when the line misses it. Used to
 * extend a knife stroke to the hole bounds (mirroring Krita, which crops
 * its gap lines to the shapes' outline rect): strokes that never reach
 * the hole never cut it.
 */
export function clipLineToRect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
): [number, number, number, number] | null {
  const dx = bx - ax;
  const dy = by - ay;
  if (!(Math.hypot(dx, dy) > 1e-12)) {
    return null;
  }
  let t0 = 0;
  let t1 = 1;
  const edges: Array<[number, number]> = [
    [-dx, ax - minX],
    [dx, maxX - ax],
    [-dy, ay - minY],
    [dy, maxY - ay],
  ];
  for (const [p, q] of edges) {
    if (Math.abs(p) < 1e-12) {
      if (q < 0) {
        return null;
      }
    } else {
      const t = q / p;
      if (p < 0) {
        t0 = Math.max(t0, t);
      } else {
        t1 = Math.min(t1, t);
      }
      if (t0 > t1) {
        return null;
      }
    }
  }
  return [ax + dx * t0, ay + dy * t0, ax + dx * t1, ay + dy * t1];
}

/** Shift a directed segment along its left normal by `distance`. */
export function offsetSegment(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  distance: number,
): [number, number, number, number] | null {
  const dx = bx - ax;
  const dy = by - ay;
  const length = Math.hypot(dx, dy);
  if (!(length > 1e-12)) {
    return null;
  }
  const nx = -dy / length;
  const ny = dx / length;
  return [ax + nx * distance, ay + ny * distance, bx + nx * distance, by + ny * distance];
}

/** Drop consecutive near-duplicate vertices (cuts through existing vertices). */
export function dedupePolygon(points: GnumarusPanelPoint[]): GnumarusPanelPoint[] {
  const cleaned: GnumarusPanelPoint[] = [];
  for (const point of points) {
    const last = cleaned[cleaned.length - 1];
    if (last !== undefined && Math.hypot(point.x - last.x, point.y - last.y) < 1e-9) {
      continue;
    }
    cleaned.push(point);
  }
  if (cleaned.length > 1) {
    const first = cleaned[0] as GnumarusPanelPoint;
    const last = cleaned[cleaned.length - 1] as GnumarusPanelPoint;
    if (Math.hypot(first.x - last.x, first.y - last.y) < 1e-9) {
      cleaned.pop();
    }
  }
  return cleaned;
}

/** Exact point-set equality (order-sensitive; clip output preserves order). */
export function samePolygonPoints(a: GnumarusPanelPoint[], b: GnumarusPanelPoint[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i += 1) {
    const pa = a[i] as GnumarusPanelPoint;
    const pb = b[i] as GnumarusPanelPoint;
    if (pa.x !== pb.x || pa.y !== pb.y) {
      return false;
    }
  }
  return true;
}

/** Axis-aligned rectangle corners (closed implicitly). */
export function rectPanelHole(x0: number, y0: number, x1: number, y1: number): GnumarusPanelPoint[] {
  return [
    { x: Math.min(x0, x1), y: Math.min(y0, y1) },
    { x: Math.max(x0, x1), y: Math.min(y0, y1) },
    { x: Math.max(x0, x1), y: Math.max(y0, y1) },
    { x: Math.min(x0, x1), y: Math.max(y0, y1) },
  ];
}

/** Squared distance from a pixel center to a segment (no sqrt in hot loops). */
function distanceSqToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const squared = dx * dx + dy * dy;
  if (!(squared > 1e-12)) {
    const ddx = px - ax;
    const ddy = py - ay;
    return ddx * ddx + ddy * ddy;
  }
  const t = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / squared));
  const ddx = px - (ax + dx * t);
  const ddy = py - (ay + dy * t);
  return ddx * ddx + ddy * ddy;
}

/** 2x2 supersampled coverage of a pixel box inside a polygon (band pixels only; the raster loop early-outs uniform pixels inline). */
function holePixelCoverage(hole: GnumarusPanelHole, x: number, y: number): number {
  let covered = 0;
  for (const [ox, oy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]] as Array<[number, number]>) {
    if (panelHoleContains(hole, x + ox, y + oy)) {
      covered += 1;
    }
  }
  return covered / 4;
}

/**
 * Rasterize a panel document at canvas size: solid fill, holes knocked
 * out (supersampled), then centered frames stroked over the hole edges.
 * Returns a straight-alpha RGBA buffer.
 */
export function rasterizePanel(
  document: GnumarusPanelDocument,
  width: number,
  height: number,
): Uint8ClampedArray {
  const buffer = new Uint8ClampedArray(Math.max(0, width) * Math.max(0, height) * 4);
  if (width < 1 || height < 1) {
    return buffer;
  }
  const solid = parseHexColor(document.color) ?? { r: 255, g: 255, b: 255, a: 255 };
  for (let i = 0; i < width * height; i += 1) {
    buffer[i * 4] = solid.r;
    buffer[i * 4 + 1] = solid.g;
    buffer[i * 4 + 2] = solid.b;
    buffer[i * 4 + 3] = 255;
  }
  for (const hole of document.holes) {
    if (!isPanelHoleValid(hole)) {
      continue;
    }
    const points = hole.points;
    const count = points.length;
    // Pixels within 2px of any edge need exact supersampled coverage;
    // everything else inside a scanline span is fully covered. A span
    // pixel whose center disagreed with the span would need an edge
    // within ~1px of its center, i.e. a marked pixel, so skipping the
    // unmarked ones is bit-identical to per-pixel supersampling.
    const edgeMask = new Set<number>();
    for (let edge = 0; edge < count; edge += 1) {
      const a = points[edge] as GnumarusPanelPoint;
      const b = points[(edge + 1) % count] as GnumarusPanelPoint;
      const ex0 = Math.max(0, Math.floor(Math.min(a.x, b.x) - 2));
      const ey0 = Math.max(0, Math.floor(Math.min(a.y, b.y) - 2));
      const ex1 = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x) + 2));
      const ey1 = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y) + 2));
      for (let y = ey0; y <= ey1; y += 1) {
        for (let x = ex0; x <= ex1; x += 1) {
          if (distanceSqToSegment(x + 0.5, y + 0.5, a.x, a.y, b.x, b.y) <= 4) {
            edgeMask.add(y * width + x);
          }
        }
      }
    }
    // Exact coverage on the boundary band, over the live buffer.
    for (const index of edgeMask) {
      const x = index % width;
      const y = (index - x) / width;
      const coverage = holePixelCoverage(hole, x, y);
      if (coverage <= 0) {
        continue;
      }
      const keep = 1 - coverage;
      const at = index * 4;
      buffer[at] = Math.round((buffer[at] as number) * keep);
      buffer[at + 1] = Math.round((buffer[at + 1] as number) * keep);
      buffer[at + 2] = Math.round((buffer[at + 2] as number) * keep);
      buffer[at + 3] = Math.round((buffer[at + 3] as number) * keep);
    }
    // Solid knockout for the unmarked interior of each scanline span.
    for (const row of fillPolygonRows(points)) {
      const y = Math.round(row.y);
      if (y < 0 || y >= height) {
        continue;
      }
      const xa = Math.max(0, Math.round(row.x0));
      const xb = Math.min(width - 1, Math.round(row.x1));
      for (let x = xa; x <= xb; x += 1) {
        if (edgeMask.has(y * width + x)) {
          continue;
        }
        const at = (y * width + x) * 4;
        buffer[at] = 0;
        buffer[at + 1] = 0;
        buffer[at + 2] = 0;
        buffer[at + 3] = 0;
      }
    }
    if (hole.frameWidth > 0) {
      const frame = parseHexColor(hole.frameColor) ?? { r: 0, g: 0, b: 0, a: 255 };
      const frameColor = { r: frame.r, g: frame.g, b: frame.b, a: 255 };
      const halfWidth = hole.frameWidth / 2;
      const hw2 = halfWidth * halfWidth;
      const hi = halfWidth + 0.354;
      const hi2 = hi * hi;
      const lo = halfWidth - 0.354;
      const lo2 = lo > 0 ? lo * lo : -1;
      const pad = Math.ceil(halfWidth) + 1;
      for (let edge = 0; edge < hole.points.length; edge += 1) {
        const a = hole.points[edge] as GnumarusPanelPoint;
        const b = hole.points[(edge + 1) % hole.points.length] as GnumarusPanelPoint;
        const ex0 = Math.max(0, Math.floor(Math.min(a.x, b.x) - pad));
        const ey0 = Math.max(0, Math.floor(Math.min(a.y, b.y) - pad));
        const ex1 = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x) + pad));
        const ey1 = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y) + pad));
        for (let y = ey0; y <= ey1; y += 1) {
          for (let x = ex0; x <= ex1; x += 1) {
            const c2 = distanceSqToSegment(x + 0.5, y + 0.5, a.x, a.y, b.x, b.y);
            if (c2 > hi2) {
              continue;
            }
            let coverage: number;
            if (c2 < lo2) {
              coverage = 1;
            } else {
              let inside = 0;
              if (distanceSqToSegment(x + 0.25, y + 0.25, a.x, a.y, b.x, b.y) <= hw2) {
                inside += 1;
              }
              if (distanceSqToSegment(x + 0.75, y + 0.25, a.x, a.y, b.x, b.y) <= hw2) {
                inside += 1;
              }
              if (distanceSqToSegment(x + 0.25, y + 0.75, a.x, a.y, b.x, b.y) <= hw2) {
                inside += 1;
              }
              if (distanceSqToSegment(x + 0.75, y + 0.75, a.x, a.y, b.x, b.y) <= hw2) {
                inside += 1;
              }
              coverage = inside / 4;
              if (coverage <= 0) {
                continue;
              }
            }
            // Same math as the normal source-over blend (opaque frame color).
            const index = (y * width + x) * 4;
            const inv = 1 - coverage;
            buffer[index] = Math.round((buffer[index] as number) * inv + frameColor.r * coverage);
            buffer[index + 1] = Math.round((buffer[index + 1] as number) * inv + frameColor.g * coverage);
            buffer[index + 2] = Math.round((buffer[index + 2] as number) * inv + frameColor.b * coverage);
            buffer[index + 3] = Math.round((buffer[index + 3] as number) * inv + 255 * coverage);
          }
        }
      }
    }
  }
  return buffer;
}
