/**
 * Painting assistants: canvas-space guide overlays (Krita-style) that painting
 * snaps to. This module is pure geometry (project-space pixels, centered
 * origin) with no DOM or WebGL, so every snap function is unit-testable.
 * Rendering, gestures and history live in GnumarusCanvasEngine.
 *
 * Clean-room reimplementation of the *idea* (Krita is GPL; no Krita code,
 * names or structure are used here).
 */

/** Assistant kinds (the 12 Krita assistant types; enabled in phases). */
export type GnumarusAssistantType =
  | "ruler"
  | "parallel-ruler"
  | "vanishing-point"
  | "ellipse"
  | "infinite-ruler"
  | "concentric-ellipse"
  | "spline"
  | "perspective"
  | "two-point"
  | "perspective-ellipse"
  | "fisheye-point"
  | "curvilinear";

/** Every known assistant type id (including not-yet-implemented ones). Order drives the guide dropdown. */
export const GNUMARUS_ASSISTANT_TYPES: readonly GnumarusAssistantType[] = [
  "spline",
  "ruler",
  "infinite-ruler",
  "parallel-ruler",
  "ellipse",
  "concentric-ellipse",
  "perspective-ellipse",
  "vanishing-point",
  "two-point",
  "perspective",
  "fisheye-point",
  "curvilinear",
];

/** Assistant kinds with geometry + snapping implemented (the rest parse but stay inert). */
const IMPLEMENTED_ASSISTANT_TYPES: ReadonlySet<GnumarusAssistantType> = new Set([
  "ruler",
  "parallel-ruler",
  "vanishing-point",
  "ellipse",
  "infinite-ruler",
  "concentric-ellipse",
  "spline",
  "perspective",
  "two-point",
  "perspective-ellipse",
  "fisheye-point",
] as const);

/** True when the type has projectPoint/guideDistance/defaultHandles support. */
export function isAssistantTypeImplemented(type: GnumarusAssistantType): boolean {
  return IMPLEMENTED_ASSISTANT_TYPES.has(type);
}

/** Default snap distance in screen pixels (magnet reach around static guides). */
export const DEFAULT_ASSISTANT_SNAP_DISTANCE_PX = 200;
/** Snap distance bounds in screen pixels (0 = exact contact only). */
export const MIN_ASSISTANT_SNAP_DISTANCE_PX = 0;
export const MAX_ASSISTANT_SNAP_DISTANCE_PX = 1000;

/** Clamp a snap distance to 0..1000 screen px (integers; garbage falls back to 200). */
export function clampAssistantSnapDistance(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_ASSISTANT_SNAP_DISTANCE_PX;
  }
  return Math.min(MAX_ASSISTANT_SNAP_DISTANCE_PX, Math.max(MIN_ASSISTANT_SNAP_DISTANCE_PX, Math.round(value)));
}

/**
 * True for guides whose snap locks to the stroke origin
 * (Krita-style: the whole stroke projects onto the VP→begin line or the
 * temporary parallel/ellipse, no magnet distance cutoff). Static guides
 * (ruler, ellipse, ...) keep the snap-distance magnet threshold;
 * directional ones always compete once the stroke has begun, so a drifted
 * stroke still locks to the same line/ellipse. Parallel-ruler is
 * directional too: the stroke origin pins a temporary infinite ruler
 * parallel to the base guide, and the stroke locks to that temporary
 * (never to the base itself). Concentric-ellipse is the same idea for
 * ellipses: the stroke origin pins a temporary concentric ellipse of the
 * same shape (different radii), vanishing on release.
 */
export function isDirectionLockedAssistant(type: GnumarusAssistantType): boolean {
  return (
    type === "vanishing-point" ||
    type === "perspective" ||
    type === "two-point" ||
    type === "fisheye-point" ||
    type === "parallel-ruler" ||
    type === "concentric-ellipse"
  );
}

/**
 * True when a ruler snap would clamp to a segment endpoint, i.e. the
 * cursor sits beyond the start/end points along the ruler axis (t<0 or
 * t>1). Krita-style: the stroke stays trapped inside the limits instead
 * of escaping far past the tips. Inside the segment the normal magnet
 * threshold still applies, so far perpendicular stays free. Degenerate
 * (zero-length) rulers never clamp.
 */
export function isRulerEndpointProjection(
  type: GnumarusAssistantType,
  handles: readonly GnumarusAssistantHandle[],
  pt: { x: number; y: number },
): boolean {
  if (type !== "ruler" || handles.length !== 2) {
    return false;
  }
  const first = handles[0];
  const second = handles[1];
  if (first === undefined || second === undefined) {
    return false;
  }
  const ux = second.x - first.x;
  const uy = second.y - first.y;
  const lengthSquared = ux * ux + uy * uy;
  if (!(lengthSquared > 0)) {
    return false;
  }
  const t = ((pt.x - first.x) * ux + (pt.y - first.y) * uy) / lengthSquared;
  return t < 0 || t > 1;
}

/** Every known type id (parse-time allowlist, incl. not-yet-implemented). */
export function parseAssistantType(value: unknown): GnumarusAssistantType | null {
  switch (value) {
    case "ruler":
    case "parallel-ruler":
    case "vanishing-point":
    case "ellipse":
    case "infinite-ruler":
    case "concentric-ellipse":
    case "spline":
    case "perspective":
    case "two-point":
    case "perspective-ellipse":
    case "fisheye-point":
    case "curvilinear":
      return value;
    default:
      return null;
  }
}

/** One assistant control point in project pixels (centered origin). */
export interface GnumarusAssistantHandle {
  x: number;
  y: number;
}

/** A painting assistant: guide overlay plus its snap parameters. */
export interface GnumarusAssistant {
  id: string;
  name: string;
  type: GnumarusAssistantType;
  visible: boolean;
  locked: boolean;
  snapping: boolean;
  /** Exclusive single-guide snap (Krita "snap to single line"): when any assistant is solo, only solo ones compete. */
  solo: boolean;
  handles: GnumarusAssistantHandle[];
  /** Per-type numeric options (reserved; ruler uses none). */
  options: Record<string, number>;
}

/** Expected handle count per type (parse validation). */
export function assistantHandleCount(type: GnumarusAssistantType): number {
  switch (type) {
    case "ruler":
    case "parallel-ruler":
    case "infinite-ruler":
      return 2;
    case "vanishing-point":
      // Rig: center + middle/tip per arm (lever mechanics below).
      return 5;
    case "fisheye-point":
    case "ellipse":
    case "concentric-ellipse":
      // [p1,p2,p3]: p1-p2 one diameter, p3 rim point (3 clicks, rotated).
      return 3;
    case "perspective-ellipse":
      // Quad corners only; ellipse is always inscribed (touches each side).
      return 4;
    case "spline":
      return -1; // variable (2+)
    case "perspective":
      return 4;
    case "two-point":
      // [vp1,vp2,center]: two vanishing points plus center of vision.
      return 3;
    case "curvilinear":
      return -1; // variable
  }
}

/** Finite project-space point check. */
function isProjectPoint(value: unknown): value is { x: number; y: number } {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const point = value as Record<string, unknown>;
  return (
    typeof point["x"] === "number" &&
    Number.isFinite(point["x"] as number) &&
    typeof point["y"] === "number" &&
    Number.isFinite(point["y"] as number)
  );
}

function handlesValid(type: GnumarusAssistantType, handles: unknown): handles is GnumarusAssistantHandle[] {
  if (!Array.isArray(handles)) {
    return false;
  }
  const expected = assistantHandleCount(type);
  if (expected >= 0 && handles.length !== expected) {
    return false;
  }
  if (expected < 0 && handles.length < 2) {
    return false;
  }
  return handles.every(isProjectPoint);
}

/** Parse one stored assistant; null skips the entry (never breaks a project open). */
export function parseAssistant(value: unknown): GnumarusAssistant | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  const entry = value as Record<string, unknown>;
  const type = parseAssistantType(entry["type"]);
  if (type === null) {
    return null;
  }
  if (typeof entry["id"] !== "string" || (entry["id"] as string).length === 0) {
    return null;
  }
  if (typeof entry["name"] !== "string") {
    return null;
  }
  // Legacy single-handle vanishing points (pre-rig) expand around the center.
  if (type === "vanishing-point" && Array.isArray(entry["handles"]) && entry["handles"].length === 1) {
    const upgraded = upgradeLegacyVanishingPointHandles(entry["handles"]);
    if (upgraded === null) {
      return null;
    }
    return {
      id: entry["id"] as string,
      name: entry["name"] as string,
      type,
      visible: entry["visible"] !== false,
      locked: entry["locked"] === true,
      snapping: entry["snapping"] !== false,
      solo: entry["solo"] === true,
      handles: upgraded,
      options: {},
    };
  }
  // Legacy 2-handle fisheye circles [c,e] upgrade to [p1,p2,p3] preserving
  // the circle; old files open identically.
  if (type === "fisheye-point" && Array.isArray(entry["handles"]) && entry["handles"].length === 2) {
    const upgraded = upgradeLegacyFisheyeHandles(entry["handles"] as GnumarusAssistantHandle[]);
    if (upgraded === null) {
      return null;
    }
    return {
      id: entry["id"] as string,
      name: entry["name"] as string,
      type,
      visible: entry["visible"] !== false,
      locked: entry["locked"] === true,
      snapping: entry["snapping"] !== false,
      solo: entry["solo"] === true,
      handles: upgraded,
      options: {},
    };
  }
  // Legacy 2-handle two-point VPs [vp1,vp2] upgrade with center = midpoint.
  if (type === "two-point" && Array.isArray(entry["handles"]) && entry["handles"].length === 2) {
    const upgraded = upgradeLegacyTwoPointHandles(entry["handles"] as GnumarusAssistantHandle[]);
    if (upgraded === null) {
      return null;
    }
    return {
      id: entry["id"] as string,
      name: entry["name"] as string,
      type,
      visible: entry["visible"] !== false,
      locked: entry["locked"] === true,
      snapping: entry["snapping"] !== false,
      solo: entry["solo"] === true,
      handles: upgraded,
      options: {},
    };
  }
  // Legacy 6-handle perspective ellipses (quad + center + edge) drop to the
  // quad; ellipse is always inscribed now. Old quads open identically.
  if (type === "perspective-ellipse" && Array.isArray(entry["handles"]) && entry["handles"].length === 6) {
    const quad = (entry["handles"] as GnumarusAssistantHandle[]).slice(0, 4).map((handle) => ({ x: handle.x, y: handle.y }));
    return {
      id: entry["id"] as string,
      name: entry["name"] as string,
      type,
      visible: entry["visible"] !== false,
      locked: entry["locked"] === true,
      snapping: entry["snapping"] !== false,
      solo: entry["solo"] === true,
      handles: quad,
      options: {},
    };
  }
  if (!handlesValid(type, entry["handles"])) {
    return null;
  }
  let rawHandles = (entry["handles"] as GnumarusAssistantHandle[]).map((handle) => ({ x: handle.x, y: handle.y }));
  // Legacy center-first ellipse handles (pre-rotation, bbox drag) upgrade to
  // [p1,p2,p3] preserving the shape; old files open identically.
  if ((type === "ellipse" || type === "concentric-ellipse") && isLegacyEllipseHandles(rawHandles)) {
    const upgraded = upgradeLegacyEllipseHandles(rawHandles);
    if (upgraded === null) {
      return null;
    }
    rawHandles = upgraded;
  }
  const options: Record<string, number> = {};
  if (entry["options"] !== undefined) {
    if (typeof entry["options"] !== "object" || entry["options"] === null || Array.isArray(entry["options"])) {
      return null;
    }
    for (const [key, option] of Object.entries(entry["options"] as Record<string, unknown>)) {
      if (typeof option !== "number" || !Number.isFinite(option)) {
        return null;
      }
      options[key] = option;
    }
  }
  return {
    id: entry["id"] as string,
    name: entry["name"] as string,
    type,
    visible: entry["visible"] !== false,
    locked: entry["locked"] === true,
    snapping: entry["snapping"] !== false,
    solo: entry["solo"] === true,
    handles: rawHandles,
    options,
  };
}

/** Default arm offsets for a fresh vanishing-point rig: middles ±32, tips ±64 project px. */
export const VANISHING_POINT_MIDDLE_OFFSET = 32;
export const VANISHING_POINT_TIP_OFFSET = 64;

/** Fresh 5-handle rig around a center: [center, middleA, tipA, middleB, tipB]. */
export function defaultVanishingPointHandles(center: { x: number; y: number }): GnumarusAssistantHandle[] {
  return [
    { x: center.x, y: center.y },
    { x: center.x - VANISHING_POINT_MIDDLE_OFFSET, y: center.y },
    { x: center.x - VANISHING_POINT_TIP_OFFSET, y: center.y },
    { x: center.x + VANISHING_POINT_MIDDLE_OFFSET, y: center.y },
    { x: center.x + VANISHING_POINT_TIP_OFFSET, y: center.y },
  ];
}

/** Expand a legacy single-handle vanishing point to the 5-handle rig; null when not applicable. */
export function upgradeLegacyVanishingPointHandles(handles: unknown): GnumarusAssistantHandle[] | null {
  if (!Array.isArray(handles) || handles.length !== 1) {
    return null;
  }
  const center = handles[0] as unknown;
  if (!isProjectPoint(center)) {
    return null;
  }
  return defaultVanishingPointHandles(center);
}

/** Intersection of the infinite lines (a1,a2) and (b1,b2); null when parallel. */
export function lineIntersection(
  a1: { x: number; y: number },
  a2: { x: number; y: number },
  b1: { x: number; y: number },
  b2: { x: number; y: number },
): { x: number; y: number } | null {
  const dxa = a2.x - a1.x;
  const dya = a2.y - a1.y;
  const dxb = b2.x - b1.x;
  const dyb = b2.y - b1.y;
  const denom = dxa * dyb - dya * dxb;
  if (!(Math.abs(denom) > 1e-9)) {
    return null;
  }
  const t = ((b1.x - a1.x) * dyb - (b1.y - a1.y) * dxb) / denom;
  return { x: a1.x + t * dxa, y: a1.y + t * dya };
}

/**
 * Lever-constraint for a vanishing-point handle drag (Krita-style rig).
 * `before` is the rig at press time, `after` the rig with the dragged
 * handle already at the cursor; returns the constrained rig:
 * - middle (1/3): the arm rotates around the center, the tip follows on
 *   the center→middle ray preserving the press-time middle→tip length
 *   (floored at 2px so the arm never collapses);
 * - tip (2/4): the center relocates to the crossing of the two arm lines
 *   (parallel arms keep the old center; the untouched arm stays pinned);
 * - center (0): both tips re-extend along the new rays preserving their
 *   press-time middle→tip lengths (middles stay pinned like a compass).
 */
export function applyVanishingPointHandleDrag(
  before: readonly GnumarusAssistantHandle[],
  after: readonly GnumarusAssistantHandle[],
  draggedIndex: number,
): GnumarusAssistantHandle[] {
  const copy = after.map((handle) => ({ ...handle }));
  const centerBefore = before[0];
  const middleABefore = before[1];
  const tipABefore = before[2];
  const middleBBefore = before[3];
  const tipBBefore = before[4];
  const center = copy[0];
  const middleA = copy[1];
  const tipA = copy[2];
  const middleB = copy[3];
  const tipB = copy[4];
  if (
    centerBefore === undefined ||
    middleABefore === undefined ||
    tipABefore === undefined ||
    middleBBefore === undefined ||
    tipBBefore === undefined ||
    center === undefined ||
    middleA === undefined ||
    tipA === undefined ||
    middleB === undefined ||
    tipB === undefined
  ) {
    return copy;
  }
  const extendTip = (
    pivot: { x: number; y: number },
    middle: { x: number; y: number },
    oldLength: number,
  ): { x: number; y: number } | null => {
    const dx = middle.x - pivot.x;
    const dy = middle.y - pivot.y;
    const ray = Math.hypot(dx, dy);
    if (!(ray > 1e-9)) {
      return null;
    }
    const length = Math.max(2, oldLength) + ray;
    return { x: pivot.x + (dx / ray) * length, y: pivot.y + (dy / ray) * length };
  };
  if (draggedIndex === 1) {
    const placed = extendTip(center, middleA, Math.hypot(tipABefore.x - middleABefore.x, tipABefore.y - middleABefore.y));
    if (placed !== null) {
      copy[2] = placed;
    }
  } else if (draggedIndex === 3) {
    const placed = extendTip(center, middleB, Math.hypot(tipBBefore.x - middleBBefore.x, tipBBefore.y - middleBBefore.y));
    if (placed !== null) {
      copy[4] = placed;
    }
  } else if (draggedIndex === 2) {
    if (Math.hypot(tipA.x - middleA.x, tipA.y - middleA.y) > 1e-9) {
      const crossing = lineIntersection(middleA, tipA, middleB, tipB);
      if (crossing !== null) {
        copy[0] = crossing;
      }
    }
  } else if (draggedIndex === 4) {
    if (Math.hypot(tipB.x - middleB.x, tipB.y - middleB.y) > 1e-9) {
      const crossing = lineIntersection(middleA, tipA, middleB, tipB);
      if (crossing !== null) {
        copy[0] = crossing;
      }
    }
  } else if (draggedIndex === 0) {
    const placedA = extendTip(center, middleA, Math.hypot(tipABefore.x - middleABefore.x, tipABefore.y - middleABefore.y));
    if (placedA !== null) {
      copy[2] = placedA;
    }
    const placedB = extendTip(center, middleB, Math.hypot(tipBBefore.x - middleBBefore.x, tipBBefore.y - middleBBefore.y));
    if (placedB !== null) {
      copy[4] = placedB;
    }
  }
  return copy;
}

/** Default handles for a creation drag (project space); null for unimplemented types. */
export function defaultAssistantHandles(
  type: GnumarusAssistantType,
  from: { x: number; y: number },
  to: { x: number; y: number },
): GnumarusAssistantHandle[] | null {
  if (!isAssistantTypeImplemented(type)) {
    return null;
  }
  switch (type) {
    case "ruler":
    case "parallel-ruler":
    case "infinite-ruler":
      return [
        { x: from.x, y: from.y },
        { x: to.x, y: to.y },
      ];
    case "vanishing-point":
      // Click plants the rig (drag ignored): center plus two arms.
      return defaultVanishingPointHandles(from);
    case "ellipse":
    case "concentric-ellipse":
    case "fisheye-point":
      // Created by three clicks (p1, p2 = diameter ends, p3 = rim point),
      // not by drag: drag creation cannot express rotation.
      return null;
    case "spline": {
      // Subdivide the drag so the curve is editable right away (four
      // control points; a straight drag draws a straight spline).
      return [0, 1, 2, 3].map((index) => ({
        x: from.x + ((to.x - from.x) * index) / 3,
        y: from.y + ((to.y - from.y) * index) / 3,
      }));
    }
    case "perspective": {
      // The drag defines the bbox diagonal; corners run TL, TR, BR, BL.
      const left = Math.min(from.x, to.x);
      const right = Math.max(from.x, to.x);
      const top = Math.min(from.y, to.y);
      const bottom = Math.max(from.y, to.y);
      return [
        { x: left, y: top },
        { x: right, y: top },
        { x: right, y: bottom },
        { x: left, y: bottom },
      ];
    }
    case "two-point":
      // Created by three clicks (vp1, vp2, center of vision), not by drag.
      return null;
    case "perspective-ellipse": {
      // Quad corners only from the bbox diagonal; ellipse is always inscribed.
      const left = Math.min(from.x, to.x);
      const right = Math.max(from.x, to.x);
      const top = Math.min(from.y, to.y);
      const bottom = Math.max(from.y, to.y);
      return [
        { x: left, y: top },
        { x: right, y: top },
        { x: right, y: bottom },
        { x: left, y: bottom },
      ];
    }
    default:
      return null;
  }
}

/**
 * Nearest point on the axis-aligned ellipse (center, x/y radii), Newton-refined
 * from the parametric guess; null when degenerate. Shared by ellipse and
 * the concentric-ellipse temporary.
 */
function nearestEllipsePoint(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  pt: { x: number; y: number },
): { x: number; y: number } | null {
  if (!(rx > 0) || !(ry > 0)) {
    return null;
  }
  const dx = pt.x - cx;
  const dy = pt.y - cy;
  let angle = Math.atan2(dy / ry, dx / rx);
  for (let iteration = 0; iteration < 6; iteration += 1) {
    const s = Math.sin(angle);
    const c = Math.cos(angle);
    const first = rx * dx * s - ry * dy * c - (rx * rx - ry * ry) * s * c;
    const second = rx * dx * c + ry * dy * s - (rx * rx - ry * ry) * (c * c - s * s);
    if (Math.abs(second) < 1e-12) {
      break;
    }
    angle -= first / second;
  }
  return { x: cx + rx * Math.cos(angle), y: cy + ry * Math.sin(angle) };
}

/** Rotated ellipse frame from 3-point handles [p1,p2,p3]: p1-p2 is one diameter, p3 is a rim point. Null when degenerate. */
export function ellipseFrameFromHandles(handles: readonly GnumarusAssistantHandle[]): {
  cx: number;
  cy: number;
  ux: number;
  uy: number;
  a: number;
  b: number;
} | null {
  if (handles.length !== 3) {
    return null;
  }
  const p1 = handles[0];
  const p2 = handles[1];
  const p3 = handles[2];
  if (p1 === undefined || p2 === undefined || p3 === undefined) {
    return null;
  }
  const cx = (p1.x + p2.x) / 2;
  const cy = (p1.y + p2.y) / 2;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const length = Math.hypot(dx, dy);
  if (!(length > 1e-9) || !Number.isFinite(length)) {
    return null;
  }
  const a = length / 2;
  const ux = dx / length;
  const uy = dy / length;
  const px = p3.x - cx;
  const py = p3.y - cy;
  // Canonical coords: x along the p1-p2 axis, y along the perpendicular.
  const x = px * ux + py * uy;
  const y = -px * uy + py * ux;
  if (!(Math.abs(x) < a) || !(Math.abs(y) > 1e-9)) {
    return null;
  }
  const b = Math.abs(y) / Math.sqrt(1 - (x * x) / (a * a));
  if (!(b > 1e-9) || !Number.isFinite(b)) {
    return null;
  }
  return { cx, cy, ux, uy, a, b };
}

/** Nearest point on a rotated ellipse frame; null never (frame is valid). */
function nearestRotatedEllipsePoint(
  frame: { cx: number; cy: number; ux: number; uy: number; a: number; b: number },
  pt: { x: number; y: number },
): { x: number; y: number } | null {
  const dx = pt.x - frame.cx;
  const dy = pt.y - frame.cy;
  const x = dx * frame.ux + dy * frame.uy;
  const y = -dx * frame.uy + dy * frame.ux;
  const nearest = nearestEllipsePoint(0, 0, frame.a, frame.b, { x, y });
  if (nearest === null) {
    return null;
  }
  const perpX = -frame.uy;
  const perpY = frame.ux;
  return {
    x: frame.cx + nearest.x * frame.ux + nearest.y * perpX,
    y: frame.cy + nearest.x * frame.uy + nearest.y * perpY,
  };
}

/** Detect the legacy axis-aligned center-first handles [c,(cx+rx,cy),(cx,cy+ry)]. */
function isLegacyEllipseHandles(handles: readonly GnumarusAssistantHandle[]): boolean {
  if (handles.length !== 3) {
    return false;
  }
  const c = handles[0];
  const xEnd = handles[1];
  const yEnd = handles[2];
  if (c === undefined || xEnd === undefined || yEnd === undefined) {
    return false;
  }
  return xEnd.y === c.y && yEnd.x === c.x;
}

/** Upgrade legacy center-first handles to [p1,p2,p3] preserving the shape; null when degenerate. */
export function upgradeLegacyEllipseHandles(
  handles: readonly GnumarusAssistantHandle[],
): GnumarusAssistantHandle[] | null {
  if (!isLegacyEllipseHandles(handles)) {
    return null;
  }
  const c = handles[0] as GnumarusAssistantHandle;
  const xEnd = handles[1] as GnumarusAssistantHandle;
  const yEnd = handles[2] as GnumarusAssistantHandle;
  const rx = Math.abs(xEnd.x - c.x);
  const ry = Math.abs(yEnd.y - c.y);
  if (!(rx > 1e-9) || !(ry > 1e-9)) {
    return null;
  }
  if (rx >= ry) {
    return [
      { x: c.x - rx, y: c.y },
      { x: c.x + rx, y: c.y },
      { x: c.x, y: c.y + ry },
    ];
  }
  return [
    { x: c.x, y: c.y - ry },
    { x: c.x, y: c.y + ry },
    { x: c.x + rx, y: c.y },
  ];
}

/**
 * True when a snapped segment would paint outside the allowed path and must
 * break into a single dab (no connecting line). Breaks whenever the snapped
 * span outruns the input span by more than `slack` layer px (default 4,
 * covering floor/Newton wobble but far below a diameter/threshold jump):
 * snap->snap jumps across the guide, and long snap<->free ticks (up to the
 * magnet reach) when scribbling across the threshold. Short smooth
 * exit/entry ticks (within slack+input) are kept.
 */
export function shouldBreakSnapJump(
  ux0: number,
  uy0: number,
  ux1: number,
  uy1: number,
  sx0: number,
  sy0: number,
  sx1: number,
  sy1: number,
  slack = 4,
): boolean {
  const unsnappedDist = Math.hypot(ux1 - ux0, uy1 - uy0);
  const snappedDist = Math.hypot(sx1 - sx0, sy1 - sy0);
  return snappedDist > unsnappedDist + slack;
}

/** Upgrade legacy 2-handle fisheye circles [c,e] to [p1,p2,p3] preserving the circle; null when degenerate. */
export function upgradeLegacyFisheyeHandles(
  handles: readonly GnumarusAssistantHandle[],
): GnumarusAssistantHandle[] | null {
  if (handles.length !== 2) {
    return null;
  }
  const center = handles[0];
  const edge = handles[1];
  if (center === undefined || edge === undefined) {
    return null;
  }
  const dx = edge.x - center.x;
  const dy = edge.y - center.y;
  const radius = Math.hypot(dx, dy);
  if (!(radius > 1e-9) || !Number.isFinite(radius)) {
    return null;
  }
  const ux = dx / radius;
  const uy = dy / radius;
  const perpX = -uy;
  const perpY = ux;
  return [
    { x: center.x - radius * ux, y: center.y - radius * uy },
    { x: center.x + radius * ux, y: center.y + radius * uy },
    { x: center.x + radius * perpX, y: center.y + radius * perpY },
  ];
}

/** Temporary fisheye ellipse for a stroke origin: central strip first, then right/left neighbor strips (same width, displaced along the diameter). Null when the origin sits on a wall/axis or outside all three strips (free painting). */
export function fisheyeTemporaryFrame(
  handles: readonly GnumarusAssistantHandle[],
  strokeBegin: { x: number; y: number },
): { cx: number; cy: number; ux: number; uy: number; a: number; b: number } | null {
  if (handles.length !== 3) {
    return null;
  }
  const h0 = handles[0];
  const h1 = handles[1];
  if (h0 === undefined || h1 === undefined) {
    return null;
  }
  const central = ellipseFrameFromHandles([h0, h1, strokeBegin]);
  if (central !== null) {
    return central;
  }
  const dx = h1.x - h0.x;
  const dy = h1.y - h0.y;
  const length = Math.hypot(dx, dy);
  if (!(length > 1e-9) || !Number.isFinite(length)) {
    return null;
  }
  const right = ellipseFrameFromHandles(
    [h1, { x: 2 * h1.x - h0.x, y: 2 * h1.y - h0.y }, strokeBegin],
  );
  if (right !== null) {
    return right;
  }
  return ellipseFrameFromHandles(
    [{ x: 2 * h0.x - h1.x, y: 2 * h0.y - h1.y }, h0, strokeBegin],
  );
}

/** Upgrade legacy 2-handle two-point VPs [vp1,vp2] to [vp1,vp2,midpoint]; null when degenerate. */
export function upgradeLegacyTwoPointHandles(
  handles: readonly GnumarusAssistantHandle[],
): GnumarusAssistantHandle[] | null {
  if (handles.length !== 2) {
    return null;
  }
  const first = handles[0];
  const second = handles[1];
  if (first === undefined || second === undefined) {
    return null;
  }
  if (!(Math.hypot(second.x - first.x, second.y - first.y) > 1e-9)) {
    return null;
  }
  return [
    { x: first.x, y: first.y },
    { x: second.x, y: second.y },
    { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
  ];
}

/** Two-point local frame: horizon unit dir, origin = projection of the center onto the horizon, size = cone radius (geometric mean); null when degenerate. Own math (Krita idea). */
export function twoPointLocalFrame(
  vp1: { x: number; y: number },
  vp2: { x: number; y: number },
  center: { x: number; y: number },
): { ux: number; uy: number; ox: number; oy: number; size: number } | null {
  const dx = vp2.x - vp1.x;
  const dy = vp2.y - vp1.y;
  const length = Math.hypot(dx, dy);
  if (!(length > 1e-9) || !Number.isFinite(length)) {
    return null;
  }
  const ux = dx / length;
  const uy = dy / length;
  const t = (center.x - vp1.x) * ux + (center.y - vp1.y) * uy;
  const ox = vp1.x + t * ux;
  const oy = vp1.y + t * uy;
  const xa = (vp1.x - ox) * ux + (vp1.y - oy) * uy;
  const xb = (vp2.x - ox) * ux + (vp2.y - oy) * uy;
  if (!(xa * xb < 0) || !Number.isFinite(xa) || !Number.isFinite(xb)) {
    return null;
  }
  const size = Math.sqrt(-xa * xb);
  if (!(size > 1e-9) || !Number.isFinite(size)) {
    return null;
  }
  return { ux, uy, ox, oy, size };
}

/** Uniform Catmull-Rom point at t in [0, 1] between p1 and p2 (open ends). */
function catmullRomPoint(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number },
  t: number,
): { x: number; y: number } {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

/** Point on the open spline at global u in [0, handles.length - 1]. */
function splinePointAt(
  handles: readonly GnumarusAssistantHandle[],
  u: number,
): { x: number; y: number } | null {
  const count = handles.length;
  if (count < 2) {
    return null;
  }
  const clamped = Math.min(count - 1, Math.max(0, u));
  const span = Math.min(count - 2, Math.floor(clamped));
  const t = clamped - span;
  const p1 = handles[span];
  const p2 = handles[span + 1];
  if (p1 === undefined || p2 === undefined) {
    return null;
  }
  const p0 = handles[span - 1] ?? p1;
  const p3 = handles[span + 2] ?? p2;
  return catmullRomPoint(p0, p1, p2, p3, t);
}

/**
 * Nearest spline point: coarse uniform sampling per span, then local
 * refinement around the best parameter. Deterministic; an all-coincident
 * spline snaps to its point, fewer than 2 handles snap nowhere.
 */
function nearestSplinePoint(
  handles: readonly GnumarusAssistantHandle[],
  pt: { x: number; y: number },
): { x: number; y: number } | null {
  const count = handles.length;
  if (count < 2) {
    return null;
  }
  const first = handles[0];
  if (first === undefined) {
    return null;
  }
  const coarsePerSpan = 16;
  let bestU = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  let best: { x: number; y: number } = { x: first.x, y: first.y };
  for (let span = 0; span < count - 1; span += 1) {
    for (let step = 0; step <= coarsePerSpan; step += 1) {
      const candidate = splinePointAt(handles, span + step / coarsePerSpan);
      if (candidate === null) {
        continue;
      }
      const distance = Math.hypot(pt.x - candidate.x, pt.y - candidate.y);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestU = span + step / coarsePerSpan;
        best = candidate;
      }
    }
  }
  if (!(bestDistance < Number.POSITIVE_INFINITY)) {
    return { x: first.x, y: first.y };
  }
  let radius = 1 / coarsePerSpan;
  for (let round = 0; round < 3; round += 1) {
    for (let step = -4; step <= 4; step += 1) {
      const candidate = splinePointAt(handles, bestU + (step * radius) / 4);
      if (candidate === null) {
        continue;
      }
      const distance = Math.hypot(pt.x - candidate.x, pt.y - candidate.y);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestU += (step * radius) / 4;
        best = candidate;
      }
    }
    radius /= 4;
  }
  return best;
}

/** Snap context: the stroke origin, in project pixels (direction-locked
 * guides need it); `rayVp` pins the two-point snap to one vanishing point
 * for the whole stroke (anti-flicker, chosen by the engine on the first
 * off-origin dab). `twoPointLock` pins the two-point snap to one of its
 * three rails (0 = first VP, 1 = second VP, 2 = vertical); it supersedes
 * `rayVp` when present. */
export interface GnumarusAssistantSnapContext {
  strokeBegin?: { x: number; y: number };
  rayVp?: { x: number; y: number };
  twoPointLock?: number;
}

/** Project `pt` onto the line through `origin` along `dir`; null when degenerate. */
function projectOnLineThrough(
  origin: { x: number; y: number },
  dir: { x: number; y: number },
  pt: { x: number; y: number },
): { x: number; y: number } | null {
  const lengthSquared = dir.x * dir.x + dir.y * dir.y;
  if (!(lengthSquared > 0)) {
    return null;
  }
  const t = ((pt.x - origin.x) * dir.x + (pt.y - origin.y) * dir.y) / lengthSquared;
  return { x: origin.x + t * dir.x, y: origin.y + t * dir.y };
}

/** Quad corners in drag order [TL, TR, BR, BL]; null when malformed. */
function quadCorners(handles: readonly GnumarusAssistantHandle[]): {
  c0: { x: number; y: number };
  c1: { x: number; y: number };
  c2: { x: number; y: number };
  c3: { x: number; y: number };
} | null {
  if (handles.length !== 4) {
    return null;
  }
  const c0 = handles[0];
  const c1 = handles[1];
  const c2 = handles[2];
  const c3 = handles[3];
  if (c0 === undefined || c1 === undefined || c2 === undefined || c3 === undefined) {
    return null;
  }
  return { c0, c1, c2, c3 };
}

/** Solve A*x=b (n x n) via Gauss-Jordan with partial pivot; null when singular. */
function solveLinearSystem(matrix: number[][], vector: number[]): number[] | null {
  const n = vector.length;
  if (matrix.length !== n || matrix.some((row) => row.length !== n)) {
    return null;
  }
  const augmented: number[][] = matrix.map((row, index) => [...row, vector[index] as number]);
  for (let column = 0; column < n; column += 1) {
    let pivot = column;
    let best = Math.abs(augmented[pivot]?.[column] ?? 0);
    for (let row = column + 1; row < n; row += 1) {
      const candidate = Math.abs(augmented[row]?.[column] ?? 0);
      if (candidate > best) {
        best = candidate;
        pivot = row;
      }
    }
    if (!(best > 1e-12)) {
      return null;
    }
    if (pivot !== column) {
      const upper = augmented[column] as number[];
      augmented[column] = augmented[pivot] as number[];
      augmented[pivot] = upper;
    }
    const divisor = augmented[column]?.[column] as number;
    for (let index = column; index <= n; index += 1) {
      augmented[column]![index]! /= divisor;
    }
    for (let row = 0; row < n; row += 1) {
      if (row === column) {
        continue;
      }
      const factor = augmented[row]?.[column] as number;
      if (factor !== 0) {
        for (let index = column; index <= n; index += 1) {
          augmented[row]![index]! -= factor * (augmented[column]?.[index] as number);
        }
      }
    }
  }
  return augmented.map((row) => row[n] as number);
}

/** 3x3 homography mapping unit (0,0),(1,0),(1,1),(0,1) to c0,c1,c2,c3; null when degenerate. */
export function squareToQuadHomography(corners: {
  c0: { x: number; y: number };
  c1: { x: number; y: number };
  c2: { x: number; y: number };
  c3: { x: number; y: number };
}): number[][] | null {
  const { c0, c1, c2, c3 } = corners;
  const pairs: Array<[{ x: number; y: number }, { x: number; y: number }]> = [
    [{ x: 0, y: 0 }, c0],
    [{ x: 1, y: 0 }, c1],
    [{ x: 1, y: 1 }, c2],
    [{ x: 0, y: 1 }, c3],
  ];
  const rows: number[][] = [];
  const rhs: number[] = [];
  for (const [unit, doc] of pairs) {
    rows.push([unit.x, unit.y, 1, 0, 0, 0, -doc.x * unit.x, -doc.x * unit.y]);
    rhs.push(doc.x);
    rows.push([0, 0, 0, unit.x, unit.y, 1, -doc.y * unit.x, -doc.y * unit.y]);
    rhs.push(doc.y);
  }
  const solved = solveLinearSystem(rows, rhs);
  if (solved === null || solved.length !== 8 || solved.some((value) => !Number.isFinite(value))) {
    return null;
  }
  return [
    [solved[0] as number, solved[1] as number, solved[2] as number],
    [solved[3] as number, solved[4] as number, solved[5] as number],
    [solved[6] as number, solved[7] as number, 1],
  ];
}

/** Apply a 3x3 homography to unit (u,v); null when w vanishes. */
function applyHomography(h: number[][], u: number, v: number): { x: number; y: number } | null {
  const w = (h[2]?.[0] as number) * u + (h[2]?.[1] as number) * v + (h[2]?.[2] as number);
  if (!(Math.abs(w) > 1e-12)) {
    return null;
  }
  return {
    x: ((h[0]?.[0] as number) * u + (h[0]?.[1] as number) * v + (h[0]?.[2] as number)) / w,
    y: ((h[1]?.[0] as number) * u + (h[1]?.[1] as number) * v + (h[1]?.[2] as number)) / w,
  };
}

/** Invert a 3x3 homography; null when singular. */
function invertHomography(h: number[][]): number[][] | null {
  const det =
    (h[0]?.[0] as number) * ((h[1]?.[1] as number) * (h[2]?.[2] as number) - (h[1]?.[2] as number) * (h[2]?.[1] as number)) -
    (h[0]?.[1] as number) * ((h[1]?.[0] as number) * (h[2]?.[2] as number) - (h[1]?.[2] as number) * (h[2]?.[0] as number)) +
    (h[0]?.[2] as number) * ((h[1]?.[0] as number) * (h[2]?.[1] as number) - (h[1]?.[1] as number) * (h[2]?.[0] as number));
  if (!(Math.abs(det) > 1e-12) || !Number.isFinite(det)) {
    return null;
  }
  return [
    [
      (((h[1]?.[1] as number) * (h[2]?.[2] as number) - (h[1]?.[2] as number) * (h[2]?.[1] as number)) as number) / det,
      (((h[0]?.[2] as number) * (h[2]?.[1] as number) - (h[0]?.[1] as number) * (h[2]?.[2] as number)) as number) / det,
      (((h[0]?.[1] as number) * (h[1]?.[2] as number) - (h[0]?.[2] as number) * (h[1]?.[1] as number)) as number) / det,
    ],
    [
      (((h[1]?.[2] as number) * (h[2]?.[0] as number) - (h[1]?.[0] as number) * (h[2]?.[2] as number)) as number) / det,
      (((h[0]?.[0] as number) * (h[2]?.[2] as number) - (h[0]?.[2] as number) * (h[2]?.[0] as number)) as number) / det,
      (((h[0]?.[2] as number) * (h[1]?.[0] as number) - (h[0]?.[0] as number) * (h[1]?.[2] as number)) as number) / det,
    ],
    [
      (((h[1]?.[0] as number) * (h[2]?.[1] as number) - (h[1]?.[1] as number) * (h[2]?.[0] as number)) as number) / det,
      (((h[0]?.[1] as number) * (h[2]?.[0] as number) - (h[0]?.[0] as number) * (h[2]?.[1] as number)) as number) / det,
      (((h[0]?.[0] as number) * (h[1]?.[1] as number) - (h[0]?.[1] as number) * (h[1]?.[0] as number)) as number) / det,
    ],
  ];
}

/** Map a document point back to unit square via H; null when w vanishes. */
function applyInverseHomography(
  h: number[][],
  x: number,
  y: number,
): { u: number; v: number } | null {
  const inv = invertHomography(h);
  if (inv === null) {
    return null;
  }
  const w = (inv[2]?.[0] as number) * x + (inv[2]?.[1] as number) * y + (inv[2]?.[2] as number);
  if (!(Math.abs(w) > 1e-12)) {
    return null;
  }
  const u = ((inv[0]?.[0] as number) * x + (inv[0]?.[1] as number) * y + (inv[0]?.[2] as number)) / w;
  const v = ((inv[1]?.[0] as number) * x + (inv[1]?.[1] as number) * y + (inv[1]?.[2] as number)) / w;
  if (!Number.isFinite(u) || !Number.isFinite(v)) {
    return null;
  }
  return { u, v };
}

/** Inscribed-ellipse frame (center/orientation/semi-axes) for a quad; null when the perspective circle is not an ellipse. */
export function perspectiveEllipseFrame(
  corners: { c0: { x: number; y: number }; c1: { x: number; y: number }; c2: { x: number; y: number }; c3: { x: number; y: number } },
): { cx: number; cy: number; ux: number; uy: number; a: number; b: number } | null {
  const h = squareToQuadHomography(corners);
  if (h === null) {
    return null;
  }
  // Circle (x-0.5)^2 + (y-0.5)^2 = 0.25  <=>  x^2 + y^2 - x - y + 0.25 = 0.
  const a0 = 1;
  const b0 = 0;
  const c0 = 1;
  const d0 = -1;
  const e0 = -1;
  const f0 = 0.25;
  // C' = H^-T * C * H^-1 (3x3 conic transform).
  const det =
    (h[0]?.[0] as number) * ((h[1]?.[1] as number) * (h[2]?.[2] as number) - (h[1]?.[2] as number) * (h[2]?.[1] as number)) -
    (h[0]?.[1] as number) * ((h[1]?.[0] as number) * (h[2]?.[2] as number) - (h[1]?.[2] as number) * (h[2]?.[0] as number)) +
    (h[0]?.[2] as number) * ((h[1]?.[0] as number) * (h[2]?.[1] as number) - (h[1]?.[1] as number) * (h[2]?.[0] as number));
  if (!(Math.abs(det) > 1e-12) || !Number.isFinite(det)) {
    return null;
  }
  const inv: number[][] = [
    [
      ((h[1]?.[1] as number) * (h[2]?.[2] as number) - (h[1]?.[2] as number) * (h[2]?.[1] as number)) / det,
      ((h[0]?.[2] as number) * (h[2]?.[1] as number) - (h[0]?.[1] as number) * (h[2]?.[2] as number)) / det,
      ((h[0]?.[1] as number) * (h[1]?.[2] as number) - (h[0]?.[2] as number) * (h[1]?.[1] as number)) / det,
    ],
    [
      ((h[1]?.[2] as number) * (h[2]?.[0] as number) - (h[1]?.[0] as number) * (h[2]?.[2] as number)) / det,
      ((h[0]?.[0] as number) * (h[2]?.[2] as number) - (h[0]?.[2] as number) * (h[2]?.[0] as number)) / det,
      ((h[0]?.[2] as number) * (h[1]?.[0] as number) - (h[0]?.[0] as number) * (h[1]?.[2] as number)) / det,
    ],
    [
      ((h[1]?.[0] as number) * (h[2]?.[1] as number) - (h[1]?.[1] as number) * (h[2]?.[0] as number)) / det,
      ((h[0]?.[1] as number) * (h[2]?.[0] as number) - (h[0]?.[0] as number) * (h[2]?.[1] as number)) / det,
      ((h[0]?.[0] as number) * (h[1]?.[1] as number) - (h[0]?.[1] as number) * (h[1]?.[0] as number)) / det,
    ],
  ];
  const circle: number[][] = [
    [a0, b0 / 2, d0 / 2],
    [b0 / 2, c0, e0 / 2],
    [d0 / 2, e0 / 2, f0],
  ];
  // tmp = C * H^-1 ; out = H^-T * tmp.
  const tmp: number[][] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      tmp[row]![column]! =
        (circle[row]?.[0] as number) * (inv[0]?.[column] as number) +
        (circle[row]?.[1] as number) * (inv[1]?.[column] as number) +
        (circle[row]?.[2] as number) * (inv[2]?.[column] as number);
    }
  }
  const out: number[][] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      out[row]![column]! =
        (inv[0]?.[row] as number) * (tmp[0]?.[column] as number) +
        (inv[1]?.[row] as number) * (tmp[1]?.[column] as number) +
        (inv[2]?.[row] as number) * (tmp[2]?.[column] as number);
    }
  }
  const a = out[0]?.[0] as number;
  const b = 2 * (out[0]?.[1] as number);
  const c = out[1]?.[1] as number;
  const d = 2 * (out[0]?.[2] as number);
  const e = 2 * (out[1]?.[2] as number);
  const f = out[2]?.[2] as number;
  if (![a, b, c, d, e, f].every((value) => Number.isFinite(value))) {
    return null;
  }
  if (!(b * b - 4 * a * c < 0)) {
    return null;
  }
  const denom = 4 * a * c - b * b;
  if (!(Math.abs(denom) > 1e-12)) {
    return null;
  }
  const cx = (b * e - 2 * c * d) / denom;
  const cy = (b * d - 2 * a * e) / denom;
  if (!Number.isFinite(cx) || !Number.isFinite(cy)) {
    return null;
  }
  const angle = Math.atan2(b, a - c) / 2;
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const cos2 = ux * ux;
  const sin2 = uy * uy;
  const sincos = ux * uy;
  const aprime = a * cos2 + b * sincos + c * sin2;
  const cprime = a * sin2 - b * sincos + c * cos2;
  const translated =
    a * cx * cx + b * cx * cy + c * cy * cy + d * cx + e * cy + f;
  if (!(Number.isFinite(translated) && Number.isFinite(aprime) && Number.isFinite(cprime))) {
    return null;
  }
  if (!((aprime > 0 && cprime > 0) || (aprime < 0 && cprime < 0))) {
    return null;
  }
  const raSquared = -translated / aprime;
  const rbSquared = -translated / cprime;
  if (!(raSquared > 1e-12 && rbSquared > 1e-12)) {
    return null;
  }
  return { cx, cy, ux, uy, a: Math.sqrt(raSquared), b: Math.sqrt(rbSquared) };
}

/** Cross product (q-p) x (r-p); sign gives turn direction. */
function crossSign(
  px: number,
  py: number,
  qx: number,
  qy: number,
  rx: number,
  ry: number,
): number {
  return (qx - px) * (ry - py) - (qy - py) * (rx - px);
}

/** Strict point-in-triangle (boundary excluded with 1e-9); own math. */
function pointInTriangleStrict(
  p: { x: number; y: number },
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number },
): boolean {
  const d1 = crossSign(p.x, p.y, a.x, a.y, b.x, b.y);
  const d2 = crossSign(p.x, p.y, b.x, b.y, c.x, c.y);
  const d3 = crossSign(p.x, p.y, c.x, c.y, a.x, a.y);
  const eps = 1e-9;
  return (d1 > eps && d2 > eps && d3 > eps) || (d1 < -eps && d2 < -eps && d3 < -eps);
}

/**
 * Index of a quad vertex strictly inside the triangle of the other three
 * (concave quad); null when convex, bowtie, or degenerate. Own math.
 */
export function quadInteriorVertexIndex(corners: {
  c0: { x: number; y: number };
  c1: { x: number; y: number };
  c2: { x: number; y: number };
  c3: { x: number; y: number };
}): number | null {
  const points = [corners.c0, corners.c1, corners.c2, corners.c3];
  for (let index = 0; index < 4; index += 1) {
    const p = points[index];
    const rest = [points[(index + 1) % 4], points[(index + 2) % 4], points[(index + 3) % 4]] as [
      { x: number; y: number },
      { x: number; y: number },
      { x: number; y: number },
    ];
    if (p !== undefined && pointInTriangleStrict(p, rest[0], rest[1], rest[2])) {
      return index;
    }
  }
  return null;
}

/** Proper segment crossing (touching endpoints excluded); own math. */
function segmentsCrossProper(
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number },
  p4: { x: number; y: number },
): boolean {
  const d1 = crossSign(p3.x, p3.y, p4.x, p4.y, p1.x, p1.y);
  const d2 = crossSign(p3.x, p3.y, p4.x, p4.y, p2.x, p2.y);
  const d3 = crossSign(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
  const d4 = crossSign(p1.x, p1.y, p2.x, p2.y, p4.x, p4.y);
  return (d1 > 0) !== (d2 > 0) && (d3 > 0) !== (d4 > 0) && d1 !== 0 && d2 !== 0 && d3 !== 0 && d4 !== 0;
}

/** True when opposite quad edges properly cross (bowtie); own math. */
export function quadHasCrossing(corners: {
  c0: { x: number; y: number };
  c1: { x: number; y: number };
  c2: { x: number; y: number };
  c3: { x: number; y: number };
}): boolean {
  return (
    segmentsCrossProper(corners.c0, corners.c1, corners.c2, corners.c3) ||
    segmentsCrossProper(corners.c1, corners.c2, corners.c3, corners.c0)
  );
}

/**
 * Guided point nearest to `pt` (project space); null when the type is not
 * implemented, the guide is degenerate, or the context lacks a required
 * stroke origin (then the stroke stays free).
 */
export function projectAssistantPoint(
  type: GnumarusAssistantType,
  handles: readonly GnumarusAssistantHandle[],
  _options: Readonly<Record<string, number>>,
  pt: { x: number; y: number },
  context: GnumarusAssistantSnapContext = {},
): { x: number; y: number } | null {
  if (!isAssistantTypeImplemented(type)) {
    return null;
  }
  switch (type) {
    case "ruler": {
      if (handles.length !== 2) {
        return null;
      }
      const first = handles[0];
      const second = handles[1];
      if (first === undefined || second === undefined) {
        return null;
      }
      const ux = second.x - first.x;
      const uy = second.y - first.y;
      const lengthSquared = ux * ux + uy * uy;
      if (!(lengthSquared > 0)) {
        return null;
      }
      const t = Math.min(
        1,
        Math.max(0, ((pt.x - first.x) * ux + (pt.y - first.y) * uy) / lengthSquared),
      );
      return { x: first.x + t * ux, y: first.y + t * uy };
    }
    case "parallel-ruler": {
      // Temporary parallel ruler through the stroke origin (Krita-style).
      // Without a stroke there is no temporary yet: fall back to the base
      // infinite line so guide hit-testing still grabs the drawn ruler.
      // Once the stroke begins, the origin pins the temporary and every
      // dab projects onto begin + t*dir (never onto the base itself); the
      // temporary vanishes with the stroke (no state is stored).
      if (handles.length !== 2) {
        return null;
      }
      const first = handles[0];
      const second = handles[1];
      if (first === undefined || second === undefined) {
        return null;
      }
      const ux = second.x - first.x;
      const uy = second.y - first.y;
      const lengthSquared = ux * ux + uy * uy;
      if (!(lengthSquared > 0)) {
        return null;
      }
      const begin = context.strokeBegin;
      if (begin === undefined) {
        const t = ((pt.x - first.x) * ux + (pt.y - first.y) * uy) / lengthSquared;
        return { x: first.x + t * ux, y: first.y + t * uy };
      }
      const t = ((pt.x - begin.x) * ux + (pt.y - begin.y) * uy) / lengthSquared;
      return { x: begin.x + t * ux, y: begin.y + t * uy };
    }
    case "vanishing-point": {
      // Lock the stroke to the ray through the VP established at stroke start.
      // Only the center matters; the rig arms never affect the snap math.
      if (handles.length !== 5) {
        return null;
      }
      const vp = handles[0];
      const begin = context.strokeBegin;
      if (vp === undefined || begin === undefined) {
        return null;
      }
      const ux = begin.x - vp.x;
      const uy = begin.y - vp.y;
      const lengthSquared = ux * ux + uy * uy;
      if (!(lengthSquared > 0)) {
        return null;
      }
      const t = ((pt.x - vp.x) * ux + (pt.y - vp.y) * uy) / lengthSquared;
      return { x: vp.x + t * ux, y: vp.y + t * uy };
    }
    case "ellipse": {
      const frame = ellipseFrameFromHandles(handles);
      if (frame === null) {
        return null;
      }
      return nearestRotatedEllipsePoint(frame, pt);
    }
    case "infinite-ruler": {
      // Like the ruler without clamping (same projection as parallel-ruler).
      if (handles.length !== 2) {
        return null;
      }
      const first = handles[0];
      const second = handles[1];
      if (first === undefined || second === undefined) {
        return null;
      }
      const ux = second.x - first.x;
      const uy = second.y - first.y;
      const lengthSquared = ux * ux + uy * uy;
      if (!(lengthSquared > 0)) {
        return null;
      }
      const t = ((pt.x - first.x) * ux + (pt.y - first.y) * uy) / lengthSquared;
      return { x: first.x + t * ux, y: first.y + t * uy };
    }
    case "concentric-ellipse": {
      // Temporary concentric ellipse through the stroke origin (Krita-style).
      // Without a stroke there is no temporary yet: fall back to the base
      // single ellipse so guide hit-testing still grabs the drawn guide.
      // Once the stroke begins, the origin pins the temporary with the same
      // center/orientation/shape and radii scaled to pass exactly through
      // the origin (no jump on the first dab); the temporary vanishes with
      // the stroke. Center is a deadzone (null) like the VP. Rings option
      // is legacy: parsed but ignored (single temporary, like Krita).
      const frame = ellipseFrameFromHandles(handles);
      if (frame === null) {
        return null;
      }
      const begin = context.strokeBegin;
      if (begin === undefined) {
        return nearestRotatedEllipsePoint(frame, pt);
      }
      const bdx = begin.x - frame.cx;
      const bdy = begin.y - frame.cy;
      const bx = bdx * frame.ux + bdy * frame.uy;
      const by = -bdx * frame.uy + bdy * frame.ux;
      const scale = Math.sqrt((bx * bx) / (frame.a * frame.a) + (by * by) / (frame.b * frame.b));
      if (!(scale > 1e-9) || !Number.isFinite(scale)) {
        return null;
      }
      return nearestRotatedEllipsePoint(
        { cx: frame.cx, cy: frame.cy, ux: frame.ux, uy: frame.uy, a: frame.a * scale, b: frame.b * scale },
        pt,
      );
    }
    case "spline": {
      return nearestSplinePoint(handles, pt);
    }
    case "perspective": {
      // Nearest of the two perspective grid families through the stroke
      // origin (rails converge to the vanishing points, Krita-style).
      // Illegal quads (bowtie, concave with a vertex inside the others'
      // triangle) snap nowhere (free painting). Only strokes starting
      // inside the quad snap (like Krita's containsPoint gate).
      if (handles.length !== 4) {
        return null;
      }
      const corners = quadCorners(handles);
      const begin = context.strokeBegin;
      if (corners === null || begin === undefined) {
        return null;
      }
      if (quadHasCrossing(corners) || quadInteriorVertexIndex(corners) !== null) {
        return null;
      }
      const h = squareToQuadHomography(corners);
      if (h === null) {
        return null;
      }
      const startUv = applyInverseHomography(h, begin.x, begin.y);
      if (startUv === null || !(startUv.u >= 0) || !(startUv.u <= 1) || !(startUv.v >= 0) || !(startUv.v <= 1)) {
        return null;
      }
      const verticalTo = applyHomography(h, startUv.u, startUv.v + 1);
      const horizontalTo = applyHomography(h, startUv.u + 1, startUv.v);
      if (verticalTo === null && horizontalTo === null) {
        return null;
      }
      const alongU = horizontalTo === null ? null : projectOnLineThrough(begin, { x: horizontalTo.x - begin.x, y: horizontalTo.y - begin.y }, pt);
      const alongV = verticalTo === null ? null : projectOnLineThrough(begin, { x: verticalTo.x - begin.x, y: verticalTo.y - begin.y }, pt);
      if (alongU === null) {
        return alongV;
      }
      if (alongV === null) {
        return alongU;
      }
      const du = Math.hypot(pt.x - alongU.x, pt.y - alongU.y);
      const dv = Math.hypot(pt.x - alongV.x, pt.y - alongV.y);
      return du <= dv ? alongU : alongV;
    }
    case "two-point": {
      // Nearest of the three rails through the stroke origin: ray VP1,
      // ray VP2, or vertical through the origin perpendicular to the
      // horizon (Krita-style). Always snaps when stroking (direction-locked,
      // no cutoff, like the other directional guides); the third handle
      // (center of vision) will drive the future grid. A locked rail
      // (twoPointLock, chosen by the engine on the first off-origin dab)
      // wins for the whole stroke so painting never jumps rails mid-stroke.
      if (handles.length !== 3) {
        return null;
      }
      const first = handles[0];
      const second = handles[1];
      if (first === undefined || second === undefined) {
        return null;
      }
      const ux = second.x - first.x;
      const uy = second.y - first.y;
      const lengthSquared = ux * ux + uy * uy;
      if (!(lengthSquared > 1e-12)) {
        return null;
      }
      const length = Math.sqrt(lengthSquared);
      const locked = context.twoPointLock;
      const vertical: { x: number; y: number } = { x: -uy / length, y: ux / length };
      const begin = context.strokeBegin;
      if (begin === undefined) {
        return null;
      }
      if (locked === 0) {
        return projectOnLineThrough(begin, { x: first.x - begin.x, y: first.y - begin.y }, pt);
      }
      if (locked === 1) {
        return projectOnLineThrough(begin, { x: second.x - begin.x, y: second.y - begin.y }, pt);
      }
      if (locked === 2) {
        return projectOnLineThrough(begin, vertical, pt);
      }
      // Legacy rayVp lock (engine versions before the vertical rail): pin VP.
      if (context.rayVp !== undefined) {
        return projectOnLineThrough(begin, { x: context.rayVp.x - begin.x, y: context.rayVp.y - begin.y }, pt);
      }
      const fromFirst = projectOnLineThrough(begin, { x: first.x - begin.x, y: first.y - begin.y }, pt);
      const fromSecond = projectOnLineThrough(begin, { x: second.x - begin.x, y: second.y - begin.y }, pt);
      const fromVertical = projectOnLineThrough(begin, vertical, pt);
      let best: { x: number; y: number } | null = null;
      let bestDistance = Number.POSITIVE_INFINITY;
      for (const candidate of [fromFirst, fromSecond, fromVertical]) {
        if (candidate === null) {
          continue;
        }
        const distance = Math.hypot(pt.x - candidate.x, pt.y - candidate.y);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = candidate;
        }
      }
      return best;
    }
    case "perspective-ellipse": {
      // Inscribed ellipse: perspective image of the unit circle (always
      // touches each side at the perspective midlines). No stroke origin
      // needed; static like ellipse. Illegal quads (bowtie, concave with a
      // vertex inside the others' triangle) snap nowhere (free painting).
      if (handles.length !== 4) {
        return null;
      }
      const corners = quadCorners(handles);
      if (corners === null) {
        return null;
      }
      if (quadHasCrossing(corners) || quadInteriorVertexIndex(corners) !== null) {
        return null;
      }
      const h = squareToQuadHomography(corners);
      if (h === null) {
        return null;
      }
      // Coarse sweep over the unit circle mapped through H, then refinement.
      let bestAngle = 0;
      let bestDistance = Number.POSITIVE_INFINITY;
      let best: { x: number; y: number } | null = null;
      const samples = 64;
      for (let index = 0; index < samples; index += 1) {
        const angle = (index / samples) * Math.PI * 2;
        const candidate = applyHomography(h, 0.5 + 0.5 * Math.cos(angle), 0.5 + 0.5 * Math.sin(angle));
        if (candidate === null) {
          continue;
        }
        const distance = Math.hypot(pt.x - candidate.x, pt.y - candidate.y);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestAngle = angle;
          best = candidate;
        }
      }
      if (best === null) {
        return null;
      }
      let step = (Math.PI * 2) / samples;
      for (let round = 0; round < 3; round += 1) {
        step /= 4;
        for (let delta = -4; delta <= 4; delta += 1) {
          const angle = bestAngle + delta * step;
          const candidate = applyHomography(h, 0.5 + 0.5 * Math.cos(angle), 0.5 + 0.5 * Math.sin(angle));
          if (candidate === null) {
            continue;
          }
          const distance = Math.hypot(pt.x - candidate.x, pt.y - candidate.y);
          if (distance < bestDistance) {
            bestDistance = distance;
            bestAngle = angle;
            best = candidate;
          }
        }
      }
      return best;
    }
    case "fisheye-point": {
      // Temporary ellipse sharing the base diameter (Krita-style): central
      // strip first, then right/left neighbor strips displaced by one width.
      // Without a stroke there is no temporary yet: fall back to the base
      // ellipse so hit-testing still grabs the drawn guide. Null on walls,
      // on the axis, or outside all three strips (free painting).
      if (handles.length !== 3) {
        return null;
      }
      const base = ellipseFrameFromHandles(handles);
      if (base === null) {
        return null;
      }
      const begin = context.strokeBegin;
      if (begin === undefined) {
        return nearestRotatedEllipsePoint(base, pt);
      }
      const temp = fisheyeTemporaryFrame(handles, begin);
      if (temp === null) {
        return null;
      }
      return nearestRotatedEllipsePoint(temp, pt);
    }
    default:
      return null;
  }
}

/** Guide distance (pixels in project space) for hit-testing. */
export function assistantGuideDistance(
  type: GnumarusAssistantType,
  handles: readonly GnumarusAssistantHandle[],
  options: Readonly<Record<string, number>>,
  pt: { x: number; y: number },
  context: GnumarusAssistantSnapContext = {},
): number {
  const guided = projectAssistantPoint(type, handles, options, pt, context);
  if (guided === null) {
    return Number.POSITIVE_INFINITY;
  }
  return Math.hypot(pt.x - guided.x, pt.y - guided.y);
}

/** Sampled rotated ellipse outline in project space (64 segments). */
function rotatedEllipseOutline(
  cx: number,
  cy: number,
  ux: number,
  uy: number,
  a: number,
  b: number,
): Array<{ x: number; y: number }> {
  const perpX = -uy;
  const perpY = ux;
  const points: Array<{ x: number; y: number }> = [];
  for (let index = 0; index < 64; index += 1) {
    const angle = (index / 64) * Math.PI * 2;
    const qx = a * Math.cos(angle);
    const qy = b * Math.sin(angle);
    points.push({ x: cx + qx * ux + qy * perpX, y: cy + qx * uy + qy * perpY });
  }
  return points;
}

/**
 * Guide polylines in project space for rendering. Infinite guides use long
 * segments (±1e6); callers clip to the visible rect (see clipPolylineToRect).
 */
export function assistantGuidePolylines(
  type: GnumarusAssistantType,
  handles: readonly GnumarusAssistantHandle[],
  _options: Readonly<Record<string, number>>,
): Array<Array<{ x: number; y: number }>> | null {
  if (!isAssistantTypeImplemented(type)) {
    return null;
  }
  switch (type) {
    case "ruler": {
      if (handles.length !== 2) {
        return null;
      }
      const first = handles[0];
      const second = handles[1];
      if (first === undefined || second === undefined) {
        return null;
      }
      return [
        [
          { x: first.x, y: first.y },
          { x: second.x, y: second.y },
        ],
      ];
    }
    case "parallel-ruler": {
      if (handles.length !== 2) {
        return null;
      }
      const first = handles[0];
      const second = handles[1];
      if (first === undefined || second === undefined) {
        return null;
      }
      const ux = second.x - first.x;
      const uy = second.y - first.y;
      const length = Math.hypot(ux, uy);
      if (!(length > 0)) {
        return null;
      }
      const far = 1e6;
      return [
        [
          { x: first.x - (ux / length) * far, y: first.y - (uy / length) * far },
          { x: second.x + (ux / length) * far, y: second.y + (uy / length) * far },
        ],
      ];
    }
    case "vanishing-point": {
      if (handles.length !== 5) {
        return null;
      }
      const vp = handles[0];
      const tipA = handles[2];
      const tipB = handles[4];
      if (vp === undefined || tipA === undefined || tipB === undefined) {
        return null;
      }
      // Twelve full lines through the VP (every 15 degrees); callers clip.
      const far = 1e6;
      const lines: Array<Array<{ x: number; y: number }>> = [];
      for (let index = 0; index < 12; index += 1) {
        const angle = (index * Math.PI) / 12;
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        lines.push([
          { x: vp.x - dx * far, y: vp.y - dy * far },
          { x: vp.x + dx * far, y: vp.y + dy * far },
        ]);
      }
      // The two structural arms (center to each tip) sit on top of the fan.
      lines.push([
        { x: vp.x, y: vp.y },
        { x: tipA.x, y: tipA.y },
      ]);
      lines.push([
        { x: vp.x, y: vp.y },
        { x: tipB.x, y: tipB.y },
      ]);
      return lines;
    }
    case "ellipse": {
      const frame = ellipseFrameFromHandles(handles);
      if (frame === null) {
        return null;
      }
      return [rotatedEllipseOutline(frame.cx, frame.cy, frame.ux, frame.uy, frame.a, frame.b)];
    }
    case "infinite-ruler": {
      if (handles.length !== 2) {
        return null;
      }
      const first = handles[0];
      const second = handles[1];
      if (first === undefined || second === undefined) {
        return null;
      }
      const ux = second.x - first.x;
      const uy = second.y - first.y;
      const length = Math.hypot(ux, uy);
      if (!(length > 0)) {
        return null;
      }
      // The infinite line plus a short tick across each handle, so the
      // guide reads as a ruler instead of a bare parallel-ruler line.
      const far = 1e6;
      const dx = ux / length;
      const dy = uy / length;
      const tick = 10;
      const px = -dy * tick;
      const py = dx * tick;
      const tickFor = (point: { x: number; y: number }): Array<{ x: number; y: number }> => [
        { x: point.x - px, y: point.y - py },
        { x: point.x + px, y: point.y + py },
      ];
      return [
        [
          { x: first.x - dx * far, y: first.y - dy * far },
          { x: second.x + dx * far, y: second.y + dy * far },
        ],
        tickFor(first),
        tickFor(second),
      ];
    }
    case "concentric-ellipse": {
      // Single base ellipse (Krita draws one; `rings` is legacy and ignored).
      const frame = ellipseFrameFromHandles(handles);
      if (frame === null) {
        return null;
      }
      return [rotatedEllipseOutline(frame.cx, frame.cy, frame.ux, frame.uy, frame.a, frame.b)];
    }
    case "spline": {
      if (handles.length < 2) {
        return null;
      }
      const points: Array<{ x: number; y: number }> = [];
      const samplesPerSpan = 16;
      for (let span = 0; span < handles.length - 1; span += 1) {
        for (let step = 0; step < samplesPerSpan; step += 1) {
          const point = splinePointAt(handles, span + step / samplesPerSpan);
          if (point !== null) {
            points.push(point);
          }
        }
      }
      const last = handles[handles.length - 1];
      if (last !== undefined) {
        points.push({ x: last.x, y: last.y });
      }
      return points.length >= 2 ? [points] : null;
    }
    case "perspective": {
      if (handles.length !== 4) {
        return null;
      }
      const corners = quadCorners(handles);
      if (corners === null) {
        return null;
      }
      const { c0, c1, c2, c3 } = corners;
      const quad: Array<{ x: number; y: number }> = [c0, c1, c2, c3, c0];
      // Illegal concave quad: outer triangle plus spokes to the interior
      // point (same rule as perspective-ellipse).
      const interior = quadInteriorVertexIndex(corners);
      if (interior !== null) {
        const points = [c0, c1, c2, c3];
        const inner = points[interior] as { x: number; y: number };
        const outer = [points[(interior + 1) % 4], points[(interior + 2) % 4], points[(interior + 3) % 4]] as [
          { x: number; y: number },
          { x: number; y: number },
          { x: number; y: number },
        ];
        return [
          [outer[0], outer[1], outer[2], outer[0]],
          [inner, outer[0]],
          [inner, outer[1]],
          [inner, outer[2]],
        ];
      }
      // Bowtie or singular mapping: show the quad border so handles stay
      // draggable; no grid snap (projectAssistantPoint returns null).
      if (quadHasCrossing(corners)) {
        return [quad];
      }
      const lines: Array<Array<{ x: number; y: number }>> = [
        [c0, c1, c2, c3, c0],
      ];
      // 7+7 interior grid through the perspective transform (squareToQuad):
      // unit lines map to converging document lines (correct vanishing
      // geometry, not equally-spaced affine interpolation).
      const h = squareToQuadHomography(corners);
      if (h === null) {
        return lines;
      }
      for (let index = 1; index <= 7; index += 1) {
        const t = index / 8;
        const vTop = applyHomography(h, t, 0);
        const vBottom = applyHomography(h, t, 1);
        if (vTop !== null && vBottom !== null) {
          lines.push([vTop, vBottom]);
        }
        const hLeft = applyHomography(h, 0, t);
        const hRight = applyHomography(h, 1, t);
        if (hLeft !== null && hRight !== null) {
          lines.push([hLeft, hRight]);
        }
      }
      return lines;
    }
    case "two-point": {
      if (handles.length !== 3) {
        return null;
      }
      const first = handles[0];
      const second = handles[1];
      const center = handles[2];
      if (first === undefined || second === undefined || center === undefined) {
        return null;
      }
      // Horizon line through both VPs (infinite, clipped by callers).
      const ux = second.x - first.x;
      const uy = second.y - first.y;
      const length = Math.hypot(ux, uy);
      if (!(length > 0)) {
        return null;
      }
      const far = 1e6;
      const out: Array<Array<{ x: number; y: number }>> = [
        [
          { x: first.x - (ux / length) * far, y: first.y - (uy / length) * far },
          { x: second.x + (ux / length) * far, y: second.y + (uy / length) * far },
        ],
      ];
      // Ceiling/floor perspective grid (Krita-style): station points above
      // and below the center of vision, fan lines to both VPs with
      // perspective-correct spacing (uniform 3D steps, own math).
      // Local frame: horizon = x-axis, origin = center projection,
      // VPs at (xa,0),(xb,0), stations at (0,+/-size). Offsets run
      // parallel to the horizon; each line is infinite through the VP.
      const frame = twoPointLocalFrame(first, second, center);
      if (frame !== null) {
        const density = 1;
        const xa = (first.x - frame.ox) * frame.ux + (first.y - frame.oy) * frame.uy;
        const xb = (second.x - frame.ox) * frame.ux + (second.y - frame.oy) * frame.uy;
        const px = -frame.uy;
        const py = frame.ux;
        for (const sy of [frame.size, -frame.size]) {
          for (const xv of [xa, xb]) {
            const dist = Math.hypot(xv, sy);
            if (!(dist > 1e-9) || !Number.isFinite(dist)) {
              continue;
            }
            const interval = density * dist;
            for (const dir of [-1, 1]) {
              for (let index = 0; index <= 7; index += 1) {
                if (index === 0 && dir === 1) {
                  continue; // center line drawn once
                }
                const oxLocal = interval * index * dir;
                const dxl = oxLocal - xv;
                const dyl = sy;
                const len = Math.hypot(dxl, dyl);
                if (!(len > 1e-9) || !Number.isFinite(len)) {
                  continue;
                }
                // Nearly parallel to the horizon: stop this direction.
                if (Math.abs(dyl) / len < 0.00436) {
                  break;
                }
                const uxw = (dxl * frame.ux + dyl * px) / len;
                const uyw = (dxl * frame.uy + dyl * py) / len;
                const vp = xv === xa ? first : second;
                // Ray from the VP through the offset station point (Krita
                // crops with extendFirst=true, extendSecond=false): it ends
                // at the VP, never crossing to the other side.
                out.push([
                  { x: vp.x, y: vp.y },
                  { x: vp.x + uxw * far, y: vp.y + uyw * far },
                ]);
              }
            }
          }
        }
      }
      return out;
    }
    case "perspective-ellipse": {
      if (handles.length !== 4) {
        return null;
      }
      const corners = quadCorners(handles);
      if (corners === null) {
        return null;
      }
      const { c0, c1, c2, c3 } = corners;
      const quad: Array<{ x: number; y: number }> = [c0, c1, c2, c3, c0];
      // Illegal concave quad (a vertex inside the others' triangle): draw the
      // outer triangle plus spokes to the interior point (instead of random).
      const interior = quadInteriorVertexIndex(corners);
      if (interior !== null) {
        const points = [c0, c1, c2, c3];
        const inner = points[interior] as { x: number; y: number };
        const outer = [points[(interior + 1) % 4], points[(interior + 2) % 4], points[(interior + 3) % 4]] as [
          { x: number; y: number },
          { x: number; y: number },
          { x: number; y: number },
        ];
        return [
          [outer[0], outer[1], outer[2], outer[0]],
          [inner, outer[0]],
          [inner, outer[1]],
          [inner, outer[2]],
        ];
      }
      // Bowtie or singular mapping: show the quad border so handles stay
      // draggable; no ellipse snap (projectAssistantPoint returns null).
      if (quadHasCrossing(corners)) {
        return [quad];
      }
      const h = squareToQuadHomography(corners);
      if (h === null) {
        return [quad];
      }
      // Perspective midlines joining opposite sides (correct middle per
      // perspective, not half the document length).
      const midTopBottom0 = applyHomography(h, 0.5, 0);
      const midTopBottom1 = applyHomography(h, 0.5, 1);
      const midLeftRight0 = applyHomography(h, 0, 0.5);
      const midLeftRight1 = applyHomography(h, 1, 0.5);
      const mids: Array<Array<{ x: number; y: number }>> = [];
      if (midTopBottom0 !== null && midTopBottom1 !== null) {
        mids.push([midTopBottom0, midTopBottom1]);
      }
      if (midLeftRight0 !== null && midLeftRight1 !== null) {
        mids.push([midLeftRight0, midLeftRight1]);
      }
      // Inscribed ellipse: unit circle mapped through H (always touches).
      // Non-ellipse conic (degenerate view): border + midlines stay visible.
      const frame = perspectiveEllipseFrame(corners);
      if (frame === null) {
        return [quad, ...mids];
      }
      const curve: Array<{ x: number; y: number }> = [];
      for (let index = 0; index < 64; index += 1) {
        const angle = (index / 64) * Math.PI * 2;
        const mapped = applyHomography(h, 0.5 + 0.5 * Math.cos(angle), 0.5 + 0.5 * Math.sin(angle));
        if (mapped === null) {
          return [quad, ...mids];
        }
        curve.push(mapped);
      }
      const out: Array<Array<{ x: number; y: number }>> = [curve, quad];
      // Diameters over the inscribed ellipse axes (Krita-style pair).
      {
        const perpX = -frame.uy;
        const perpY = frame.ux;
        out.push([
          { x: frame.cx - frame.ux * frame.a, y: frame.cy - frame.uy * frame.a },
          { x: frame.cx + frame.ux * frame.a, y: frame.cy + frame.uy * frame.a },
        ]);
        out.push([
          { x: frame.cx - perpX * frame.b, y: frame.cy - perpY * frame.b },
          { x: frame.cx + perpX * frame.b, y: frame.cy + perpY * frame.b },
        ]);
      }
      out.push(...mids);
      return out;
    }
    case "fisheye-point": {
      // Base ellipse plus short walls through h0/h1, perpendicular to the
      // diameter (Krita-style strip markers, half-length b each side).
      const frame = ellipseFrameFromHandles(handles);
      if (frame === null) {
        return null;
      }
      const base = rotatedEllipseOutline(frame.cx, frame.cy, frame.ux, frame.uy, frame.a, frame.b);
      const perpX = -frame.uy;
      const perpY = frame.ux;
      const h0 = handles[0] as GnumarusAssistantHandle;
      const h1 = handles[1] as GnumarusAssistantHandle;
      const wall0 = [
        { x: h0.x - perpX * frame.b, y: h0.y - perpY * frame.b },
        { x: h0.x + perpX * frame.b, y: h0.y + perpY * frame.b },
      ];
      const wall1 = [
        { x: h1.x - perpX * frame.b, y: h1.y - perpY * frame.b },
        { x: h1.x + perpX * frame.b, y: h1.y + perpY * frame.b },
      ];
      return [base, wall0, wall1];
    }
    default:
      return null;
  }
}

/** Canonical per-type label for auto-naming new assistants ("Ruler 1", "Ellipse 1", ...). English-only like the old "Assistant N": the engine has no locale and project files stay stable across UI languages. */
export const ASSISTANT_TYPE_LABELS: Record<GnumarusAssistantType, string> = {
  ruler: "Ruler",
  "parallel-ruler": "Parallel ruler",
  "vanishing-point": "Vanishing point",
  ellipse: "Ellipse",
  "infinite-ruler": "Infinite ruler",
  "concentric-ellipse": "Concentric ellipse",
  spline: "Spline",
  perspective: "Perspective",
  "two-point": "Two point",
  "perspective-ellipse": "Perspective ellipse",
  "fisheye-point": "Fisheye point",
  curvilinear: "Curvilinear",
};

/** First free "<Type> N" name for newly created assistants (counter per type). */
export function nextAssistantName(taken: ReadonlySet<string>, type: GnumarusAssistantType): string {
  const label = ASSISTANT_TYPE_LABELS[type] ?? "Assistant";
  let index = 1;
  for (;;) {
    const name = `${label} ${index}`;
    if (!taken.has(name)) {
      return name;
    }
    index += 1;
  }
}
