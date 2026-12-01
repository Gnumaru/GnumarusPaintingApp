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

/** Every known assistant type id (including not-yet-implemented ones). */
export const GNUMARUS_ASSISTANT_TYPES: readonly GnumarusAssistantType[] = [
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
  "curvilinear",
];

/** Assistant kinds with geometry + snapping implemented (the rest parse but stay inert). */
const IMPLEMENTED_ASSISTANT_TYPES: ReadonlySet<GnumarusAssistantType> = new Set([
  "ruler",
] as const);

/** True when the type has projectPoint/guideDistance/defaultHandles support. */
export function isAssistantTypeImplemented(type: GnumarusAssistantType): boolean {
  return IMPLEMENTED_ASSISTANT_TYPES.has(type);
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
    case "fisheye-point":
      return 1;
    case "ellipse":
    case "concentric-ellipse":
    case "perspective-ellipse":
      return 3;
    case "spline":
      return -1; // variable (2+)
    case "perspective":
      return 4;
    case "two-point":
      return 2;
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
  if (!handlesValid(type, entry["handles"])) {
    return null;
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
    handles: (entry["handles"] as GnumarusAssistantHandle[]).map((handle) => ({ x: handle.x, y: handle.y })),
    options,
  };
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
      return [
        { x: from.x, y: from.y },
        { x: to.x, y: to.y },
      ];
    default:
      return null;
  }
}

/**
 * Guided point nearest to `pt` (project space); null when the type is not
 * implemented or the guide is degenerate (then the stroke stays free).
 */
export function projectAssistantPoint(
  type: GnumarusAssistantType,
  handles: readonly GnumarusAssistantHandle[],
  options: Readonly<Record<string, number>>,
  pt: { x: number; y: number },
): { x: number; y: number } | null {
  void options;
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
        return { x: pt.x, y: pt.y };
      }
      const t = Math.min(
        1,
        Math.max(0, ((pt.x - first.x) * ux + (pt.y - first.y) * uy) / lengthSquared),
      );
      return { x: first.x + t * ux, y: first.y + t * uy };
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
): number {
  const guided = projectAssistantPoint(type, handles, options, pt);
  if (guided === null) {
    return Number.POSITIVE_INFINITY;
  }
  return Math.hypot(pt.x - guided.x, pt.y - guided.y);
}

/** Guide polyline in project space for rendering (sampled for curves). */
export function assistantGuidePolyline(
  type: GnumarusAssistantType,
  handles: readonly GnumarusAssistantHandle[],
  options: Readonly<Record<string, number>>,
): Array<{ x: number; y: number }> | null {
  void options;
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
        { x: first.x, y: first.y },
        { x: second.x, y: second.y },
      ];
    }
    default:
      return null;
  }
}

/** First free "Assistant N" name for newly created assistants. */
export function nextAssistantName(taken: ReadonlySet<string>): string {
  let index = taken.size + 1;
  for (;;) {
    const name = `Assistant ${index}`;
    if (!taken.has(name)) {
      return name;
    }
    index += 1;
  }
}
