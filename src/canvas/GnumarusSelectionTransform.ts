/**
 * Pure affine math for the floating selection transform.
 * Floating-local coordinates span the source buffer (0..width, 0..height);
 * home coordinates span the destination cell texture. Both use y-down
 * pixels, so standard rotation matrices read clockwise-positive, matching
 * the layer transform convention. No DOM or WebGL here (unit-tested); the
 * engine owns the live selection state.
 */

import { layerRotate3 } from "./GnumarusViewportMath";

export interface GnumarusSelectionPlacement {
  /** Center in home-texture pixels. */
  cx: number;
  cy: number;
  /** Clockwise-positive radians. */
  rotation: number;
  /** Multipliers, always positive. */
  scaleX: number;
  scaleY: number;
  /** Shear factors (horizontal shear per vertical unit and vice versa). */
  skewX: number;
  skewY: number;
  /** Mirror flags, applied to buffer-centered coords before the linear map. */
  flipX: boolean;
  flipY: boolean;
  /** Tilt about the X axis in radians (top toward viewer when positive). */
  rotationX: number;
  /** Tilt about the Y axis in radians (right edge toward viewer when positive). */
  rotationY: number;
  /** Source buffer dimensions. */
  width: number;
  height: number;
}

export interface GnumarusAffineMatrix {
  a: number;
  b: number;
  c: number;
  d: number;
}

/** Clamp for shear factors (keeps commits bounded and far from singular). */
export const GNUMARUS_MAX_SELECTION_SKEW = 2;

/**
 * Rotation/scale/skew/tilt subset shared by floating selections and
 * layer transforms (both carry the same neutral-identity semantics).
 */
export interface GnumarusMoveSnapPlacement {
  rotation: number;
  rotationX: number;
  rotationY: number;
  skewX: number;
  skewY: number;
  scaleX: number;
  scaleY: number;
  /** Mirrors are accepted but ignored (see below). */
  flipX?: boolean;
  flipY?: boolean;
}

/**
 * Whether dragging a selection/layer moves it on whole pixels: true
 * when every transform except the position is neutral (zero rotations
 * and skews, unit scales). Mirrors don't count: flipping maps integer
 * offsets back to integers, so pixel-exact moves stay exact while
 * flipped. Non-finite values fail safe to free movement.
 */
export function selectionMoveSnapsToPixels(placement: GnumarusMoveSnapPlacement): boolean {
  const nearZero = (value: number): boolean => Number.isFinite(value) && Math.abs(value) <= 1e-9;
  const nearOne = (value: number): boolean => Number.isFinite(value) && Math.abs(value - 1) <= 1e-9;
  return (
    nearZero(placement.rotation) &&
    nearZero(placement.rotationX) &&
    nearZero(placement.rotationY) &&
    nearZero(placement.skewX) &&
    nearZero(placement.skewY) &&
    nearOne(placement.scaleX) &&
    nearOne(placement.scaleY)
  );
}

/** Smallest allowed selection dimension in pixels (no mirror-by-resize). */
export const GNUMARUS_MIN_SELECTION_SIZE_PX = 1;

/** Epsilon added before flooring resampled coordinates (tie-breaking). */
export const GNUMARUS_SELECTION_SAMPLE_EPSILON = 1e-6;

/** Linear part of the floating-local (buffer-centered) to home map. */
export function selectionLinearMatrix(placement: GnumarusSelectionPlacement): GnumarusAffineMatrix {
  // Top-left 2x2 of Rz*Ry*Rx applied to the in-plane scale/shear part.
  const cx = Math.cos(placement.rotationX);
  const sx = Math.sin(placement.rotationX);
  const cy = Math.cos(placement.rotationY);
  const sy = Math.sin(placement.rotationY);
  const cz = Math.cos(placement.rotation);
  const sz = Math.sin(placement.rotation);
  // R3 rows 0..1 times S*K columns.
  const r00 = cz * cy;
  const r01 = cz * sy * sx - sz * cx;
  const r10 = sz * cy;
  const r11 = sz * sy * sx + cz * cx;
  return {
    a: r00 * placement.scaleX + r01 * placement.skewY * placement.scaleX,
    b: r00 * placement.skewX * placement.scaleY + r01 * placement.scaleY,
    c: r10 * placement.scaleX + r11 * placement.skewY * placement.scaleX,
    d: r10 * placement.skewX * placement.scaleY + r11 * placement.scaleY,
  };
}

/**
 * Full 3x3 rotation `Rz(rotation) * Ry(rotationY) * Rx(rotationX)`,
 * row-major, for gizmo rings (y-down, clockwise-positive, z toward viewer).
 * Shares the layer convention exactly (a placement carries the same fields).
 */
export function selectionRotate3(
  placement: Pick<GnumarusSelectionPlacement, "rotation" | "rotationX" | "rotationY">,
): [
  [number, number, number],
  [number, number, number],
  [number, number, number],
] {
  return layerRotate3(placement);
}

/** Determinant of the linear part (tilt scales it by cosRX*cosRY). */
export function selectionMatrixDeterminant(placement: GnumarusSelectionPlacement): number {
  return (
    Math.cos(placement.rotationX) *
    Math.cos(placement.rotationY) *
    placement.scaleX *
    placement.scaleY *
    (1 - placement.skewX * placement.skewY)
  );
}

/** True when the transform cannot be inverted (degenerate shear/scales). */
export function isSelectionDegenerate(placement: GnumarusSelectionPlacement): boolean {
  return !(Math.abs(selectionMatrixDeterminant(placement)) > 1e-9);
}

/** Map a floating-local point (0..width, 0..height) to home-texture pixels. */
export function forwardSelectionPoint(
  placement: GnumarusSelectionPlacement,
  x: number,
  y: number,
): { x: number; y: number } {
  const matrix = selectionLinearMatrix(placement);
  const qx = (x - placement.width / 2) * (placement.flipX ? -1 : 1);
  const qy = (y - placement.height / 2) * (placement.flipY ? -1 : 1);
  return {
    x: matrix.a * qx + matrix.b * qy + placement.cx,
    y: matrix.c * qx + matrix.d * qy + placement.cy,
  };
}

/**
 * Map a home-texture point back to floating-local coordinates.
 * Returns null for degenerate transforms.
 */
export function inverseSelectionPoint(
  placement: GnumarusSelectionPlacement,
  x: number,
  y: number,
): { x: number; y: number } | null {
  const matrix = selectionLinearMatrix(placement);
  const determinant = matrix.a * matrix.d - matrix.b * matrix.c;
  if (!(Math.abs(determinant) > 1e-9)) {
    return null;
  }
  const dx = x - placement.cx;
  const dy = y - placement.cy;
  const qx = (matrix.d * dx - matrix.b * dy) / determinant;
  const qy = (-matrix.c * dx + matrix.a * dy) / determinant;
  return {
    x: qx / (placement.flipX ? -1 : 1) + placement.width / 2,
    y: qy / (placement.flipY ? -1 : 1) + placement.height / 2,
  };
}

/** Precomputed inverse placement for per-pixel mask tests (no trig per pixel). */
export interface GnumarusSelectionMaskTester {
  (x: number, y: number): boolean;
}

/**
 * Per-pixel mask value (0..255) sampler for a selection placement. Same
 * inverse matrix and pixel-center convention as `selectionMaskTester`;
 * out-of-mask pixels and degenerate placements read as 0.
 */
export function selectionMaskValueSampler(
  mask: Uint8Array,
  maskWidth: number,
  maskHeight: number,
  maskFull: boolean,
  placement: GnumarusSelectionPlacement,
): (x: number, y: number) => number {
  const matrix = selectionLinearMatrix(placement);
  const determinant = matrix.a * matrix.d - matrix.b * matrix.c;
  if (!(Math.abs(determinant) > 1e-9)) {
    return (): number => 0;
  }
  const invA = matrix.d / determinant;
  const invB = -matrix.b / determinant;
  const invC = -matrix.c / determinant;
  const invD = matrix.a / determinant;
  const flipX = placement.flipX ? -1 : 1;
  const flipY = placement.flipY ? -1 : 1;
  const { cx, cy } = placement;
  const halfW = placement.width / 2;
  const halfH = placement.height / 2;
  return (x: number, y: number): number => {
    const dx = x + 0.5 - cx;
    const dy = y + 0.5 - cy;
    const localX = (invA * dx + invB * dy) / flipX + halfW;
    const localY = (invC * dx + invD * dy) / flipY + halfH;
    const sx = Math.floor(localX + GNUMARUS_SELECTION_SAMPLE_EPSILON);
    const sy = Math.floor(localY + GNUMARUS_SELECTION_SAMPLE_EPSILON);
    if (sx < 0 || sy < 0 || sx >= maskWidth || sy >= maskHeight) {
      return 0;
    }
    if (maskFull) {
      return 255;
    }
    return mask[sy * maskWidth + sx] ?? 0;
  };
}

/**
 * Build a per-pixel inside-selection tester for a stroke: the placement
 * inverse is computed once, then each pixel costs a few multiplies plus one
 * mask read. Same convention as the floating merge (pixel centers).
 */
export function selectionMaskTester(
  mask: Uint8Array,
  maskWidth: number,
  maskHeight: number,
  maskFull: boolean,
  placement: GnumarusSelectionPlacement,
): GnumarusSelectionMaskTester {
  const sample = selectionMaskValueSampler(mask, maskWidth, maskHeight, maskFull, placement);
  return (x: number, y: number): boolean => sample(x, y) !== 0;
}

/**
 * True when a home-texture pixel (integer coords) falls inside the
 * selection: maps the pixel center through the placement (same convention
 * as the floating merge) and tests the mask bit. `maskFull` skips the mask
 * lookup (plain rectangles); degenerate placements match nothing, like the
 * merge. Prefer `selectionMaskTester` inside pixel loops.
 */
export function selectionMaskAt(
  mask: Uint8Array,
  maskWidth: number,
  maskHeight: number,
  maskFull: boolean,
  placement: GnumarusSelectionPlacement,
  x: number,
  y: number,
): boolean {
  return selectionMaskTester(mask, maskWidth, maskHeight, maskFull, placement)(x, y);
}

/** Axis-aligned bounding box of the transformed selection corners. */
export function selectionCornerBox(placement: GnumarusSelectionPlacement): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} {
  const corners = [
    forwardSelectionPoint(placement, 0, 0),
    forwardSelectionPoint(placement, placement.width, 0),
    forwardSelectionPoint(placement, placement.width, placement.height),
    forwardSelectionPoint(placement, 0, placement.height),
  ];
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const corner of corners) {
    minX = Math.min(minX, corner.x);
    minY = Math.min(minY, corner.y);
    maxX = Math.max(maxX, corner.x);
    maxY = Math.max(maxY, corner.y);
  }
  return { minX, minY, maxX, maxY };
}

/**
 * Integer pixel size of the axis-aligned bounding box around a selection
 * mask's tight local box (`minX..maxX`, `minY..maxY` in mask pixels) after
 * `placement`. Empty rectangles return null. Axis-aligned untransformed
 * placements return the exact local size without trig; rotated/scaled/
 * skewed/tilted boxes round outward to whole pixels.
 */
export function transformedSelectionSize(
  placement: GnumarusSelectionPlacement,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
): { width: number; height: number } | null {
  if (!(maxX > minX) || !(maxY > minY)) {
    return null;
  }
  const nearZero = (value: number): boolean => Math.abs(value) <= 1e-12;
  const nearOne = (value: number): boolean => Math.abs(value - 1) <= 1e-12;
  if (
    nearZero(placement.rotation) &&
    nearZero(placement.rotationX) &&
    nearZero(placement.rotationY) &&
    nearZero(placement.skewX) &&
    nearZero(placement.skewY) &&
    nearOne(placement.scaleX) &&
    nearOne(placement.scaleY)
  ) {
    return { width: maxX - minX, height: maxY - minY };
  }
  const corners = [
    forwardSelectionPoint(placement, minX, minY),
    forwardSelectionPoint(placement, maxX, minY),
    forwardSelectionPoint(placement, maxX, maxY),
    forwardSelectionPoint(placement, minX, maxY),
  ];
  let loX = Number.POSITIVE_INFINITY;
  let loY = Number.POSITIVE_INFINITY;
  let hiX = Number.NEGATIVE_INFINITY;
  let hiY = Number.NEGATIVE_INFINITY;
  for (const corner of corners) {
    loX = Math.min(loX, corner.x);
    loY = Math.min(loY, corner.y);
    hiX = Math.max(hiX, corner.x);
    hiY = Math.max(hiY, corner.y);
  }
  const width = Math.max(1, Math.ceil(hiX - loX - 1e-9));
  const height = Math.max(1, Math.ceil(hiY - loY - 1e-9));
  if (!Number.isFinite(width) || !Number.isFinite(height)) {
    return null;
  }
  return { width, height };
}
