export interface GnumarusViewTransform {
  zoom: number;
  panX: number;
  panY: number;
  /** Canvas rotation in radians, clockwise-positive on screen. */
  rotation: number;
  flipX: boolean;
  flipY: boolean;
}

export interface GnumarusLayerTransform {
  /** Layer center offset in project pixels from the project center (y down). */
  x: number;
  y: number;
  /** Layer rotation in radians, clockwise-positive on screen. */
  rotation: number;
  flipX: boolean;
  flipY: boolean;
  /** Multipliers, always positive. */
  scaleX: number;
  scaleY: number;
  /** Shear factors (horizontal shear per vertical unit and vice versa). */
  skewX: number;
  skewY: number;
  /** Tilt about the layer X axis in radians (top toward viewer when positive). */
  rotationX: number;
  /** Tilt about the layer Y axis in radians (right edge toward viewer when positive). */
  rotationY: number;
}

export const IDENTITY_LAYER_TRANSFORM: GnumarusLayerTransform = {
  x: 0,
  y: 0,
  rotation: 0,
  flipX: false,
  flipY: false,
  scaleX: 1,
  scaleY: 1,
  skewX: 0,
  skewY: 0,
  rotationX: 0,
  rotationY: 0,
};

/** Clamp for layer shear factors (keeps mapping safely invertible). */
export const GNUMARUS_MAX_LAYER_SKEW = 2;

export interface GnumarusRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Full 3x3 rotation `Rz(rotation) * Ry(rotationY) * Rx(rotationX)` in
 * layer/project space (x right, y down, z toward the viewer, angles
 * clockwise-positive on screen). Row-major `m[row][col]`.
 */
export function layerRotate3(layer: Pick<GnumarusLayerTransform, "rotation" | "rotationX" | "rotationY">): [
  [number, number, number],
  [number, number, number],
  [number, number, number],
] {
  const cx = Math.cos(layer.rotationX);
  const sx = Math.sin(layer.rotationX);
  const cy = Math.cos(layer.rotationY);
  const sy = Math.sin(layer.rotationY);
  const cz = Math.cos(layer.rotation);
  const sz = Math.sin(layer.rotation);
  // Rx (y-down adapted) then Ry (y-down adapted), then Rz.
  // Rx = [[1,0,0],[0,cx,sx],[0,-sx,cx]], Ry = [[cy,0,-sy],[0,1,0],[sy,0,cy]].
  const ryRx: [[number, number, number], [number, number, number], [number, number, number]] = [
    [cy, sy * sx, -sy * cx],
    [0, cx, sx],
    [sy, -cy * sx, cy * cx],
  ];
  return [
    [cz * ryRx[0][0] - sz * ryRx[1][0], cz * ryRx[0][1] - sz * ryRx[1][1], cz * ryRx[0][2] - sz * ryRx[1][2]],
    [sz * ryRx[0][0] + cz * ryRx[1][0], sz * ryRx[0][1] + cz * ryRx[1][1], sz * ryRx[0][2] + cz * ryRx[1][2]],
    [ryRx[2][0], ryRx[2][1], ryRx[2][2]],
  ];
}

/** In-plane scale/shear part (flips are applied to the coords beforehand). */
function layerAffine2(layer: GnumarusLayerTransform): { a: number; b: number; c: number; d: number } {
  return {
    a: layer.scaleX,
    b: layer.skewX * layer.scaleY,
    c: layer.skewY * layer.scaleX,
    d: layer.scaleY,
  };
}

/** Linear part of the layer-image (flip-applied, layer-centered) to project map. */
export function layerLinearMatrix(layer: GnumarusLayerTransform): { a: number; b: number; c: number; d: number } {
  const rotation = layerRotate3(layer);
  const affine = layerAffine2(layer);
  // Top-left 2x2 of R3 * S*K (content lives at z = 0).
  return {
    a: rotation[0][0] * affine.a + rotation[0][1] * affine.c,
    b: rotation[0][0] * affine.b + rotation[0][1] * affine.d,
    c: rotation[1][0] * affine.a + rotation[1][1] * affine.c,
    d: rotation[1][0] * affine.b + rotation[1][1] * affine.d,
  };
}

/** Determinant of the layer linear part (tilt scales it by cosRX*cosRY). */
export function layerMatrixDeterminant(layer: GnumarusLayerTransform): number {
  return (
    Math.cos(layer.rotationX) *
    Math.cos(layer.rotationY) *
    layer.scaleX *
    layer.scaleY *
    (1 - layer.skewX * layer.skewY)
  );
}

/** Continuous image coordinates to project pixels (origin at project center, y down). */
export function layerImageToProject(
  imageX: number,
  imageY: number,
  layerWidth: number,
  layerHeight: number,
  layer: GnumarusLayerTransform,
): { x: number; y: number } {
  const qx = (imageX - layerWidth / 2) * (layer.flipX ? -1 : 1);
  const qy = (imageY - layerHeight / 2) * (layer.flipY ? -1 : 1);
  const matrix = layerLinearMatrix(layer);
  return {
    x: matrix.a * qx + matrix.b * qy + layer.x,
    y: matrix.c * qx + matrix.d * qy + layer.y,
  };
}

/** Center of an image pixel in project pixels (origin at project center, y down). */
export function layerPixelCenterToProject(
  imageX: number,
  imageY: number,
  layerWidth: number,
  layerHeight: number,
  layer: GnumarusLayerTransform,
): { x: number; y: number } {
  return layerImageToProject(imageX + 0.5, imageY + 0.5, layerWidth, layerHeight, layer);
}

/** Project pixels (origin at project center, y down) to image pixel. Null when outside. */
export function projectToLayerPixel(
  projectX: number,
  projectY: number,
  layerWidth: number,
  layerHeight: number,
  layer: GnumarusLayerTransform,
): { x: number; y: number } | null {
  const mapped = projectToLayerImageFloat(projectX, projectY, layerWidth, layerHeight, layer);
  if (mapped === null) {
    return null;
  }
  const x = Math.floor(mapped.x);
  const y = Math.floor(mapped.y);
  if (x < 0 || y < 0 || x >= layerWidth || y >= layerHeight) {
    return null;
  }
  return { x, y };
}

/**
 * Project pixels to continuous layer image coordinates (unbounded floats).
 * Null when the transform is degenerate (not invertible).
 */
export function projectToLayerImageFloat(
  projectX: number,
  projectY: number,
  layerWidth: number,
  layerHeight: number,
  layer: GnumarusLayerTransform,
): { x: number; y: number } | null {
  const matrix = layerLinearMatrix(layer);
  const determinant = matrix.a * matrix.d - matrix.b * matrix.c;
  if (!(Math.abs(determinant) > 1e-9)) {
    return null;
  }
  const rx = projectX - layer.x;
  const ry = projectY - layer.y;
  const qx = (matrix.d * rx - matrix.b * ry) / determinant;
  const qy = (-matrix.c * rx + matrix.a * ry) / determinant;
  return {
    x: qx / (layer.flipX ? -1 : 1) + layerWidth / 2,
    y: qy / (layer.flipY ? -1 : 1) + layerHeight / 2,
  };
}

/** Client (CSS pixel) point to project pixels (origin at project center, y down). */
export function screenToProject(
  clientX: number,
  clientY: number,
  rect: GnumarusRect,
  view: GnumarusViewTransform,
): { x: number; y: number } | null {
  if (view.zoom <= 0 || rect.width <= 0 || rect.height <= 0) {
    return null;
  }
  const centerX = rect.left + rect.width / 2 + view.panX;
  const centerY = rect.top + rect.height / 2 + view.panY;
  const dx = clientX - centerX;
  const dy = clientY - centerY;
  const cos = Math.cos(view.rotation);
  const sin = Math.sin(view.rotation);
  return {
    x: (cos * dx + sin * dy) / view.zoom / (view.flipX ? -1 : 1),
    y: (-sin * dx + cos * dy) / view.zoom / (view.flipY ? -1 : 1),
  };
}

/** Project pixels (origin at project center, y down) to client (CSS pixel) coordinates. */
export function projectToScreen(
  projectX: number,
  projectY: number,
  rect: GnumarusRect,
  view: GnumarusViewTransform,
): { x: number; y: number } {
  const centerX = rect.left + rect.width / 2 + view.panX;
  const centerY = rect.top + rect.height / 2 + view.panY;
  const ux = projectX * (view.flipX ? -1 : 1) * view.zoom;
  const uy = projectY * (view.flipY ? -1 : 1) * view.zoom;
  const cos = Math.cos(view.rotation);
  const sin = Math.sin(view.rotation);
  return {
    x: centerX + cos * ux - sin * uy,
    y: centerY + sin * ux + cos * uy,
  };
}

/**
 * Orbit a screen-space pan vector by a view-rotation delta (same matrix as
 * the projection, y-down clockwise-positive). Rotating the view by `delta`
 * while replacing `pan` with this result keeps the viewport-center content
 * fixed: the composed transform equals a rotation about the camera center.
 * Zero pan is a fixed point, so centered views are unaffected.
 */
export function orbitPanForRotation(
  panX: number,
  panY: number,
  deltaRadians: number,
): { panX: number; panY: number } {
  if (!(Math.abs(deltaRadians) > 1e-12) || (panX === 0 && panY === 0)) {
    return { panX, panY };
  }
  const cos = Math.cos(deltaRadians);
  const sin = Math.sin(deltaRadians);
  return {
    panX: cos * panX - sin * panY,
    panY: sin * panX + cos * panY,
  };
}

/**
 * Map a client (CSS pixel) point to a layer's image pixel.
 * Returns null when outside the layer.
 */
export function screenToLayerPixel(
  clientX: number,
  clientY: number,
  rect: GnumarusRect,
  layerWidth: number,
  layerHeight: number,
  view: GnumarusViewTransform,
  layer: GnumarusLayerTransform,
): { x: number; y: number } | null {
  const project = screenToProject(clientX, clientY, rect, view);
  if (project === null) {
    return null;
  }
  return projectToLayerPixel(project.x, project.y, layerWidth, layerHeight, layer);
}

/** Map a layer image pixel to its center position in client (CSS pixel) coordinates. */
export function layerPixelToScreen(
  imageX: number,
  imageY: number,
  rect: GnumarusRect,
  layerWidth: number,
  layerHeight: number,
  view: GnumarusViewTransform,
  layer: GnumarusLayerTransform,
): { x: number; y: number } {
  const project = layerPixelCenterToProject(imageX, imageY, layerWidth, layerHeight, layer);
  return projectToScreen(project.x, project.y, rect, view);
}

/**
 * Map a client (CSS pixel) point to image pixel coordinates for a layer
 * that fills the project (identity layer transform).
 */
export function screenToImagePixel(
  clientX: number,
  clientY: number,
  rect: GnumarusRect,
  imageWidth: number,
  imageHeight: number,
  view: GnumarusViewTransform,
): { x: number; y: number } | null {
  return screenToLayerPixel(clientX, clientY, rect, imageWidth, imageHeight, view, IDENTITY_LAYER_TRANSFORM);
}

/**
 * Map an image pixel to its center position in client (CSS pixel)
 * coordinates for a layer that fills the project. Exact inverse of
 * `screenToImagePixel` for the un-floored position.
 */
export function imageToScreenPixel(
  imageX: number,
  imageY: number,
  rect: GnumarusRect,
  imageWidth: number,
  imageHeight: number,
  view: GnumarusViewTransform,
): { x: number; y: number } {
  return layerPixelToScreen(imageX, imageY, rect, imageWidth, imageHeight, view, IDENTITY_LAYER_TRANSFORM);
}

export function clampZoom(zoom: number): number {
  if (Number.isNaN(zoom)) {
    return 1;
  }
  return Math.min(64, Math.max(0.5, zoom));
}

/**
 * Largest layer/texture dimension in pixels (matches the maximum project
 * and import size): transform clamps keep at least 1px and at most this
 * many effective pixels per axis.
 */
export const GNUMARUS_MAX_LAYER_DIMENSION = 16384;

/** Normalize radians to (-PI, PI]. */
export function normalizeRotation(radians: number): number {
  const twoPi = Math.PI * 2;
  let result = radians % twoPi;
  if (result <= -Math.PI) {
    result += twoPi;
  } else if (result > Math.PI) {
    result -= twoPi;
  }
  return result;
}

/** Project-space bbox union for the wrap background: canvas plus ghost tiles. */
export interface GnumarusBackgroundUnion {
  width: number;
  height: number;
  centerX: number;
  centerY: number;
}

/**
 * Background plane rect covering the canvas and every wrap ghost tile,
 * with the min corner snapped down to whole checker cells (relative to the
 * canvas origin) so the image-space checker pattern keeps its alignment.
 * Identity (canvas rect) when wrapping is off or the layer is degenerate.
 */
export function backgroundUnionForWrap(
  canvasWidth: number,
  canvasHeight: number,
  layerWidth: number,
  layerHeight: number,
  layer: GnumarusLayerTransform,
  mode: GnumarusWrapMode,
  cellX: number,
  cellY: number,
): GnumarusBackgroundUnion {
  const canvas = {
    minX: -canvasWidth / 2,
    maxX: canvasWidth / 2,
    minY: -canvasHeight / 2,
    maxY: canvasHeight / 2,
  };
  if (mode === "off" || !(layerWidth >= 1 && layerHeight >= 1)) {
    return { width: canvasWidth, height: canvasHeight, centerX: 0, centerY: 0 };
  }
  const corners = [
    { x: 0, y: 0 },
    { x: layerWidth, y: 0 },
    { x: 0, y: layerHeight },
    { x: layerWidth, y: layerHeight },
  ].map((p) => layerImageToProject(p.x, p.y, layerWidth, layerHeight, layer));
  const base = {
    minX: Math.min(...corners.map((p) => p.x)),
    maxX: Math.max(...corners.map((p) => p.x)),
    minY: Math.min(...corners.map((p) => p.y)),
    maxY: Math.max(...corners.map((p) => p.y)),
  };
  let minX = Math.min(canvas.minX, base.minX);
  let maxX = Math.max(canvas.maxX, base.maxX);
  let minY = Math.min(canvas.minY, base.minY);
  let maxY = Math.max(canvas.maxY, base.maxY);
  for (const offset of wrapTileOffsets(mode)) {
    const shift = wrapTileShift(layer, offset.x, offset.y, layerWidth, layerHeight);
    minX = Math.min(minX, base.minX + shift.x);
    maxX = Math.max(maxX, base.maxX + shift.x);
    minY = Math.min(minY, base.minY + shift.y);
    maxY = Math.max(maxY, base.maxY + shift.y);
  }
  const cellW = Number.isFinite(cellX) && cellX >= 1 ? cellX : 1;
  const cellH = Number.isFinite(cellY) && cellY >= 1 ? cellY : 1;
  const snappedMinX = canvas.minX - Math.ceil((canvas.minX - minX) / cellW) * cellW;
  const snappedMinY = canvas.minY - Math.ceil((canvas.minY - minY) / cellH) * cellH;
  const width = Math.max(1, maxX - snappedMinX);
  const height = Math.max(1, maxY - snappedMinY);
  return { width, height, centerX: snappedMinX + width / 2, centerY: snappedMinY + height / 2 };
}

/** Axis-aligned box segment for overlays, in container-local CSS pixels. */
export interface GnumarusOverlaySegment {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

/**
 * Clip a segment to an axis-aligned box (Liang-Barsky). Null when the
 * segment misses the box entirely. Used for viewport-spanning guides.
 */
export function clipSegmentToRect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
): GnumarusOverlaySegment | null {
  let t0 = 0;
  let t1 = 1;
  const dx = bx - ax;
  const dy = by - ay;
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
      continue;
    }
    const r = q / p;
    if (p < 0) {
      t0 = Math.max(t0, r);
    } else {
      t1 = Math.min(t1, r);
    }
    if (t0 > t1) {
      return null;
    }
  }
  return { ax: ax + dx * t0, ay: ay + dy * t0, bx: ax + dx * t1, by: ay + dy * t1 };
}

/** Integer texture-pixel box: sub-rectangle produced by cropping. */
export interface GnumarusCropBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Wrap-around painting mode: repeat the texture infinitely per axis. */
export type GnumarusWrapMode = "off" | "x" | "y" | "both";

/** Parse a wrap mode, defaulting to off for missing or invalid input. */
export function parseWrapMode(value: unknown): GnumarusWrapMode {
  if (value === "x" || value === "y" || value === "both") {
    return value;
  }
  return "off";
}

/**
 * Floor float coords to pixels and wrap them into the texture on the
 * enabled axes. Null when a non-wrapped axis is out of bounds (or the
 * texture is degenerate), so painting outside only lands when wrapping
 * covers that axis.
 */
export function wrapLayerPixel(
  x: number,
  y: number,
  width: number,
  height: number,
  mode: GnumarusWrapMode,
): { x: number; y: number } | null {
  if (!(width >= 1 && height >= 1)) {
    return null;
  }
  const wrapX = mode === "x" || mode === "both";
  const wrapY = mode === "y" || mode === "both";
  const fx = Math.floor(x);
  const fy = Math.floor(y);
  if (!wrapX && (fx < 0 || fx >= width)) {
    return null;
  }
  if (!wrapY && (fy < 0 || fy >= height)) {
    return null;
  }
  return {
    x: wrapX ? ((fx % width) + width) % width : fx,
    y: wrapY ? ((fy % height) + height) % height : fy,
  };
}

/** Tile offsets (in whole textures) for the ghost planes, excluding (0,0). */
export function wrapTileOffsets(mode: GnumarusWrapMode): Array<{ x: number; y: number }> {
  const xs = mode === "x" || mode === "both" ? [-1, 0, 1] : [0];
  const ys = mode === "y" || mode === "both" ? [-1, 0, 1] : [0];
  const out: Array<{ x: number; y: number }> = [];
  for (const j of ys) {
    for (const i of xs) {
      if (i !== 0 || j !== 0) {
        out.push({ x: i, y: j });
      }
    }
  }
  return out;
}

/**
 * Project-space shift of tile (i,j): the layer-linear map applied to the
 * whole-texture image offset (flip-aware), so tiles stay glued under
 * rotation, scale, skew and flips.
 */
export function wrapTileShift(
  layer: GnumarusLayerTransform,
  i: number,
  j: number,
  width: number,
  height: number,
): { x: number; y: number } {
  const matrix = layerLinearMatrix(layer);
  const sx = i * width * (layer.flipX ? -1 : 1);
  const sy = j * height * (layer.flipY ? -1 : 1);
  return { x: matrix.a * sx + matrix.b * sy, y: matrix.c * sx + matrix.d * sy };
}

/**
 * Clamp a crop box so no dimension drops below 1px: textures are never
 * smaller than 1x1, so a shrinking action that would compute a 0 width or
 * height keeps a single row/column instead of failing or emptying the
 * texture. Position is preserved; callers compare against the entry size
 * for their own no-op checks.
 */
export function clampCropBoxToMin1(box: GnumarusCropBox): GnumarusCropBox {
  return {
    left: box.left,
    top: box.top,
    width: Math.max(1, Math.floor(box.width)),
    height: Math.max(1, Math.floor(box.height)),
  };
}

/**
 * Snap a crop-box drag to whole pixels (floor the min corner, ceil the max
 * corner), so box edges and handles always sit on pixel boundaries instead
 * of arbitrary floats. This matches the outward snap the commit paths
 * already apply, so the dragged preview and the committed texture agree.
 * Corner identity is preserved (no min/max swap), so reversing the drag
 * direction keeps tracking the original press anchor.
 */
export function snapCropBox(x0: number, y0: number, x1: number, y1: number): {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
} {
  const minX = Math.floor(Math.min(x0, x1));
  const maxX = Math.ceil(Math.max(x0, x1));
  const minY = Math.floor(Math.min(y0, y1));
  const maxY = Math.ceil(Math.max(y0, y1));
  return {
    x0: x0 <= x1 ? minX : maxX,
    y0: y0 <= y1 ? minY : maxY,
    x1: x0 <= x1 ? maxX : minX,
    y1: y0 <= y1 ? maxY : minY,
  };
}

/** Grow-or-crop box corner/edge handle ids (same set as pending selection). */
export type GnumarusGrowBoxHandle = "nw" | "ne" | "sw" | "se" | "n" | "s" | "e" | "w";

/**
 * Normalize two image-space corners into an integer box snapped outward
 * (floor left/top, ceil right/bottom) with a 1px minimum, so a drawn
 * rectangle always covers at least the touched pixel and negative origins
 * (growing past the texture edge) survive intact.
 */
export function normalizeGrowBox(x0: number, y0: number, x1: number, y1: number): GnumarusCropBox {
  const left = Math.floor(Math.min(x0, x1));
  const top = Math.floor(Math.min(y0, y1));
  const right = Math.ceil(Math.max(x0, x1));
  const bottom = Math.ceil(Math.max(y0, y1));
  return { left, top, width: Math.max(1, right - left), height: Math.max(1, bottom - top) };
}

/**
 * Nearest grow-box border handle in container pixels (corners win ties),
 * mirroring the pending-selection grab zones: 14px corner radius, 8px
 * edge band. Null when the point is nowhere near the outline.
 */
export function hitGrowBoxHandles(
  left: number,
  top: number,
  right: number,
  bottom: number,
  x: number,
  y: number,
  cornerRadius = 14,
  band = 8,
): GnumarusGrowBoxHandle | null {
  const corners: Array<{ id: GnumarusGrowBoxHandle; cx: number; cy: number }> = [
    { id: "nw", cx: left, cy: top },
    { id: "ne", cx: right, cy: top },
    { id: "sw", cx: left, cy: bottom },
    { id: "se", cx: right, cy: bottom },
  ];
  for (const corner of corners) {
    const dx = corner.cx - x;
    const dy = corner.cy - y;
    if (dx * dx + dy * dy <= cornerRadius * cornerRadius) {
      return corner.id;
    }
  }
  const loX = Math.min(left, right);
  const hiX = Math.max(left, right);
  const loY = Math.min(top, bottom);
  const hiY = Math.max(top, bottom);
  const withinX = x >= loX - band && x <= hiX + band;
  const withinY = y >= loY - band && y <= hiY + band;
  const edges: Array<{ id: GnumarusGrowBoxHandle; dist: number; near: boolean }> = [
    { id: "n", dist: Math.abs(y - top), near: withinX },
    { id: "s", dist: Math.abs(y - bottom), near: withinX },
    { id: "w", dist: Math.abs(x - left), near: withinY },
    { id: "e", dist: Math.abs(x - right), near: withinY },
  ];
  let best: GnumarusGrowBoxHandle | null = null;
  let bestDist = band;
  for (const edge of edges) {
    if (edge.near && edge.dist <= bestDist) {
      bestDist = edge.dist;
      best = edge.id;
    }
  }
  return best;
}

/** One mapped corner of a rotated box outline. */
export interface GnumarusQuadCorner {
  x: number;
  y: number;
}

/** Point-to-segment projection factor (unclamped) and perpendicular distance. */
function pointSegmentProjection(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): { dist: number; t: number } {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  if (!(len > 0)) {
    return { dist: Math.hypot(px - ax, py - ay), t: 0 };
  }
  const t = ((px - ax) * dx + (py - ay) * dy) / (len * len);
  return { dist: Math.abs((px - ax) * dy - (py - ay) * dx) / len, t };
}

/**
 * Nearest outline handle of a (possibly rotated) box quad, same zones as
 * hitGrowBoxHandles: corners win ties at 14px, then the closest edge
 * within the perpendicular 8px band (span extended past the edge ends,
 * later edges win ties in n/s/w/e order). Null when nowhere near the
 * outline. Axis-aligned quads decide exactly like hitGrowBoxHandles.
 */
export function hitQuadHandles(
  nw: GnumarusQuadCorner,
  ne: GnumarusQuadCorner,
  sw: GnumarusQuadCorner,
  se: GnumarusQuadCorner,
  x: number,
  y: number,
  cornerRadius = 14,
  band = 8,
): GnumarusGrowBoxHandle | null {
  const corners: Array<{ id: GnumarusGrowBoxHandle; corner: GnumarusQuadCorner }> = [
    { id: "nw", corner: nw },
    { id: "ne", corner: ne },
    { id: "sw", corner: sw },
    { id: "se", corner: se },
  ];
  for (const { id, corner } of corners) {
    const dx = corner.x - x;
    const dy = corner.y - y;
    if (dx * dx + dy * dy <= cornerRadius * cornerRadius) {
      return id;
    }
  }
  const edges: Array<{ id: GnumarusGrowBoxHandle; from: GnumarusQuadCorner; to: GnumarusQuadCorner }> = [
    { id: "n", from: nw, to: ne },
    { id: "s", from: sw, to: se },
    { id: "w", from: nw, to: sw },
    { id: "e", from: ne, to: se },
  ];
  let best: GnumarusGrowBoxHandle | null = null;
  let bestDist = band;
  for (const edge of edges) {
    const { dist, t } = pointSegmentProjection(x, y, edge.from.x, edge.from.y, edge.to.x, edge.to.y);
    const len = Math.hypot(edge.to.x - edge.from.x, edge.to.y - edge.from.y);
    const margin = len > 0 ? band / len : 0;
    if (t >= -margin && t <= 1 + margin && dist <= bestDist) {
      bestDist = dist;
      best = edge.id;
    }
  }
  return best;
}

/**
 * Float bounds of the canvas area in texture space, by inverse-mapping the
 * four canvas corners. Null when the transform is degenerate.
 */
function textureSpaceCanvasBounds(
  canvasWidth: number,
  canvasHeight: number,
  textureWidth: number,
  textureHeight: number,
  transform: GnumarusLayerTransform,
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  const corners: Array<[number, number]> = [
    [-canvasWidth / 2, -canvasHeight / 2],
    [canvasWidth / 2, -canvasHeight / 2],
    [canvasWidth / 2, canvasHeight / 2],
    [-canvasWidth / 2, canvasHeight / 2],
  ];
  for (const [projectX, projectY] of corners) {
    const mapped = projectToLayerImageFloat(projectX, projectY, textureWidth, textureHeight, transform);
    if (mapped === null) {
      return null;
    }
    minX = Math.min(minX, mapped.x);
    minY = Math.min(minY, mapped.y);
    maxX = Math.max(maxX, mapped.x);
    maxY = Math.max(maxY, mapped.y);
  }
  return { minX, minY, maxX, maxY };
}

/**
 * Texture-pixel box visible on the canvas through a content transform.
 * Inverse-maps the four canvas corners into texture space, expands outward
 * to whole texels and clamps to the texture, so no visible texel is ever
 * dropped (at most a fringe of partially covered texels is kept).
 * Null when the transform is degenerate or the content lies fully outside
 * the canvas.
 */
export function canvasVisibleTextureBox(
  canvasWidth: number,
  canvasHeight: number,
  textureWidth: number,
  textureHeight: number,
  transform: GnumarusLayerTransform,
): GnumarusCropBox | null {
  const bounds = textureSpaceCanvasBounds(canvasWidth, canvasHeight, textureWidth, textureHeight, transform);
  if (bounds === null) {
    return null;
  }
  const left = Math.max(0, Math.floor(bounds.minX));
  const top = Math.max(0, Math.floor(bounds.minY));
  const right = Math.min(textureWidth, Math.ceil(bounds.maxX));
  const bottom = Math.min(textureHeight, Math.ceil(bounds.maxY));
  if (left >= right || top >= bottom) {
    return null;
  }
  return { left, top, width: right - left, height: bottom - top };
}

/**
 * Texture-pixel box that both drops invisible excess and pads transparent
 * pixels so the whole canvas maps inside the texture: the outward-snapped
 * canvas footprint in texture space. Null when degenerate or fully outside
 * (same cases as the visible box, which it always contains).
 */
export function canvasResizeTextureBox(
  canvasWidth: number,
  canvasHeight: number,
  textureWidth: number,
  textureHeight: number,
  transform: GnumarusLayerTransform,
): GnumarusCropBox | null {
  const bounds = textureSpaceCanvasBounds(canvasWidth, canvasHeight, textureWidth, textureHeight, transform);
  if (bounds === null) {
    return null;
  }
  const visibleLeft = Math.max(0, Math.floor(bounds.minX));
  const visibleTop = Math.max(0, Math.floor(bounds.minY));
  const visibleRight = Math.min(textureWidth, Math.ceil(bounds.maxX));
  const visibleBottom = Math.min(textureHeight, Math.ceil(bounds.maxY));
  if (visibleLeft >= visibleRight || visibleTop >= visibleBottom) {
    return null;
  }
  const left = Math.floor(bounds.minX);
  const top = Math.floor(bounds.minY);
  const right = Math.ceil(bounds.maxX);
  const bottom = Math.ceil(bounds.maxY);
  return { left, top, width: right - left, height: bottom - top };
}

/** Axis-aligned bbox of a width x height image rotated by radians. Flips preserve the bbox. */
export function rotatedBounds(width: number, height: number, rotation: number): { width: number; height: number } {
  const cos = Math.abs(Math.cos(rotation));
  const sin = Math.abs(Math.sin(rotation));
  return {
    width: width * cos + height * sin,
    height: width * sin + height * cos,
  };
}

/**
 * Outward-snapped union of a texture rect with a transformed content box,
 * so merged selections are never clipped: e.g. a 100x100 square rotated
 * 45 degrees needs a 142x142 texture (the diagonal length, rounded up).
 * Returns null when the content already fits (nothing to do) or when the
 * union would exceed maxDim (the caller falls back to a clipped merge).
 */
export function growTextureBoxForPlacement(
  texWidth: number,
  texHeight: number,
  box: { minX: number; minY: number; maxX: number; maxY: number },
  maxDim: number,
): GnumarusCropBox | null {
  if (
    !Number.isInteger(texWidth) ||
    texWidth < 1 ||
    !Number.isInteger(texHeight) ||
    texHeight < 1 ||
    !Number.isFinite(box.minX) ||
    !Number.isFinite(box.minY) ||
    !Number.isFinite(box.maxX) ||
    !Number.isFinite(box.maxY) ||
    !Number.isFinite(maxDim)
  ) {
    return null;
  }
  const left = Math.min(0, Math.floor(box.minX));
  const top = Math.min(0, Math.floor(box.minY));
  const right = Math.max(texWidth, Math.ceil(box.maxX));
  const bottom = Math.max(texHeight, Math.ceil(box.maxY));
  if (left === 0 && top === 0 && right === texWidth && bottom === texHeight) {
    return null;
  }
  const width = right - left;
  const height = bottom - top;
  if (!(width >= 1) || !(height >= 1) || width > maxDim || height > maxDim) {
    return null;
  }
  return { left, top, width, height };
}

/** Visible client rectangle of a scroll container (CSS px, viewport space). */
export interface GnumarusScrollView {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Child rectangle to bring into view (CSS px, same space as the view). */
export interface GnumarusScrollChild {
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** Zero-area children are ignored (nothing to reveal). */
  empty: boolean;
}

/**
 * Minimal scroll deltas (add to `scrollTop`/`scrollLeft`) that fully reveal
 * a child inside a scroll view, preferring the top/left edge. Zero when the
 * child already fits. The caller builds the view from the container's client
 * area (borders and classic scrollbars excluded) minus overlaid margins
 * such as sticky headers.
 */
export function scrollIntoViewDelta(view: GnumarusScrollView, child: GnumarusScrollChild): {
  dTop: number;
  dLeft: number;
} {
  if (child.empty) {
    return { dTop: 0, dLeft: 0 };
  }
  let dTop = 0;
  if (child.top < view.top) {
    dTop = child.top - view.top;
  } else if (child.bottom > view.bottom) {
    dTop = child.bottom - view.bottom;
  }
  let dLeft = 0;
  if (child.left < view.left) {
    dLeft = child.left - view.left;
  } else if (child.right > view.right) {
    dLeft = child.right - view.right;
  }
  return { dTop, dLeft };
}

/**
 * Constrain a corner drag to equal dimensions (perfect square / circle):
 * the side is the larger of |dx| and |dy|, keeping each axis' own drag
 * direction so the locked shape follows the dragged quadrant. Zero
 * movement on an axis stays zero.
 */
export function constrainSquareDrag(x0: number, y0: number, x1: number, y1: number): { x1: number; y1: number } {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const side = Math.max(Math.abs(dx), Math.abs(dy));
  return {
    x1: x0 + Math.sign(dx) * side,
    y1: y0 + Math.sign(dy) * side,
  };
}

/**
 * Snap a drag endpoint to multiples of `step` radians around its start,
 * keeping the drag length (used for Shift-constrained strokes: knife,
 * line and polygonal lasso all snap to 15 degrees by default).
 */
export function snapToAngleStep(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  step: number = Math.PI / 12,
): { x: number; y: number } {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const length = Math.hypot(dx, dy);
  if (!(length > 1e-9) || !(step > 0)) {
    return { x: x1, y: y1 };
  }
  const snapped = Math.round(Math.atan2(dy, dx) / step) * step;
  return { x: x0 + Math.cos(snapped) * length, y: y0 + Math.sin(snapped) * length };
}

/**
 * Snap a rotation to multiples of `step` radians (15 degrees by
 * default): used for Ctrl-constrained transform-handle rotation in the
 * 2D destructive and non-destructive tools. Snaps the total angle, so
 * holding Ctrl from an arbitrary start jumps to the nearest step.
 */
export function snapRotationStep(radians: number, step: number = Math.PI / 12): number {
  if (!Number.isFinite(radians) || !(step > 0)) {
    return radians;
  }
  return Math.round(radians / step) * step;
}

/**
 * Couple a resize drag to a uniform scale that preserves the start
 * proportions (Alt-drag on transform handles): among the adjusted axes,
 * the one with the largest change relative to its start scale drives and
 * the other follows the `startScaleY / startScaleX` ratio. Non-adjusted
 * axes (edge handles) count as followers when adjusted. Degenerate
 * (near-zero start) or untouched axes keep their computed values.
 */
export function proportionalResizeScale(
  scaleX: number,
  scaleY: number,
  startScaleX: number,
  startScaleY: number,
  adjustX: boolean,
  adjustY: boolean,
): { scaleX: number; scaleY: number } {
  const validX = adjustX && Math.abs(startScaleX) > 1e-12 && Number.isFinite(scaleX);
  const validY = adjustY && Math.abs(startScaleY) > 1e-12 && Number.isFinite(scaleY);
  if (!validX && !validY) {
    return { scaleX, scaleY };
  }
  const changeX = validX ? Math.abs(scaleX / startScaleX - 1) : -1;
  const changeY = validY ? Math.abs(scaleY / startScaleY - 1) : -1;
  if (changeX >= changeY) {
    return { scaleX, scaleY: scaleX * (startScaleY / startScaleX) };
  }
  return { scaleX: scaleY * (startScaleX / startScaleY), scaleY };
}

/** Project-space clip box (inclusive edges) for infinite guide polylines. */
export interface GnumarusClipBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/**
 * Clip a polyline to an axis-aligned box, preserving runs: consecutive
 * kept segments merge, corner crossings split into separate runs.
 * Built on clipSegmentToRect (Liang-Barsky core).
 */
export function clipPolylineToRect(
  points: ReadonlyArray<{ x: number; y: number }>,
  box: GnumarusClipBox,
): Array<Array<{ x: number; y: number }>> {
  const runs: Array<Array<{ x: number; y: number }>> = [];
  let current: Array<{ x: number; y: number }> | null = null;
  const flush = (): void => {
    if (current !== null && current.length > 1) {
      runs.push(current);
    }
    current = null;
  };
  for (let index = 0; index + 1 < points.length; index += 1) {
    const a = points[index];
    const b = points[index + 1];
    if (a === undefined || b === undefined) {
      flush();
      continue;
    }
    const clipped = clipSegmentToRect(a.x, a.y, b.x, b.y, box.minX, box.minY, box.maxX, box.maxY);
    if (clipped === null) {
      flush();
      continue;
    }
    if (current === null) {
      current = [{ x: clipped.ax, y: clipped.ay }];
    }
    current.push({ x: clipped.bx, y: clipped.by });
  }
  flush();
  return runs;
}

/** Quadrant (0..3) of an exact 90-degree-multiple rotation, or null when tilted. */
function quarterTurnQuadrant(rotation: number): number | null {
  const quarter = Math.PI / 2;
  const full = quarter * 4;
  const normalized = ((rotation % full) + full) % full;
  const nearest = Math.round(normalized / quarter) * quarter;
  if (Math.abs(normalized - nearest) > 1e-9) {
    return null;
  }
  return Math.round(normalized / quarter) % 4;
}

/**
 * Device-pixel size of one image texel when the view is pixel-exact, or
 * null otherwise. Pixel-exact alignment applies only at exactly 100% zoom
 * (zoom === 1 within 1e-6) and an axis-aligned view (rotation within 1e-9
 * of a 90-degree multiple). View flips only mirror the image around its
 * center, so they never change its bounding edges and stay exact in every
 * flip combination. Any positive DPR is accepted: the canvas box is
 * aligned to physical device pixels and each texel covers zoom * dpr device
 * pixels.
 *
 * This predicate is also what gates the exact-100% overlay treatment
 * (axis-arrow suppression and 0.5-device-pixel outward border nudges), as
 * distinct from the general pan snap that applies at every view.
 */
export function pixelExactSnapGrid(zoom: number, rotation: number, dpr: number): number | null {
  if (!Number.isFinite(zoom) || !Number.isFinite(rotation) || !Number.isFinite(dpr) || dpr <= 0) {
    return null;
  }
  if (Math.abs(zoom - 1) > 1e-6) {
    return null;
  }
  if (quarterTurnQuadrant(rotation) === null) {
    return null;
  }
  const step = zoom * dpr;
  return step > 0 ? step : null;
}

/**
 * Canonical pan for the physical screen pixel grid. The view pan always
 * snaps so panning translates the rendered image in whole device-pixel
 * steps (stable sampling phase) instead of sliding through subpixel
 * offsets.
 *
 * At 90-degree-multiple rotations (including 0/180) with valid image
 * dimensions, the image's bounding edges land on physical device-pixel
 * boundaries. At exactly 100% zoom that makes every texel align to the
 * device grid (even and odd canvas sizes alike); at other zooms the edges
 * and sampling phase still snap, though fractional texel widths remain
 * inherent to the zoom.
 *
 * At tilted rotations, bounding edges are not axis-aligned, so instead the
 * project origin (image center) snaps to the physical device-pixel grid.
 * With a fixed rotation this makes pan translate the whole raster pattern
 * by whole device pixels, keeping the nearest/area sampling phase stable.
 * The same center anchor is the fallback when image dimensions are absent
 * or invalid.
 */
export function snapPanToPixelGrid(
  panX: number,
  panY: number,
  rect: GnumarusRect,
  zoom: number,
  rotation: number,
  dpr: number,
  imageWidth?: number,
  imageHeight?: number,
): { panX: number; panY: number } {
  if (
    !Number.isFinite(panX) ||
    !Number.isFinite(panY) ||
    !Number.isFinite(zoom) ||
    !Number.isFinite(rotation) ||
    !Number.isFinite(dpr) ||
    !Number.isFinite(rect.left) ||
    !Number.isFinite(rect.top) ||
    !Number.isFinite(rect.width) ||
    !Number.isFinite(rect.height) ||
    zoom <= 0 ||
    dpr <= 0 ||
    rect.width <= 0 ||
    rect.height <= 0
  ) {
    return { panX, panY };
  }
  const centerX = rect.left + rect.width / 2 + panX;
  const centerY = rect.top + rect.height / 2 + panY;
  if (!Number.isFinite(centerX) || !Number.isFinite(centerY)) {
    return { panX, panY };
  }
  const quadrant = quarterTurnQuadrant(rotation);
  if (
    quadrant !== null &&
    imageWidth !== undefined &&
    imageHeight !== undefined &&
    Number.isFinite(imageWidth) &&
    Number.isFinite(imageHeight) &&
    imageWidth >= 1 &&
    imageHeight >= 1
  ) {
    const swapped = quadrant === 1 || quadrant === 3;
    const effectiveWidth = swapped ? imageHeight : imageWidth;
    const effectiveHeight = swapped ? imageWidth : imageHeight;
    const halfX = (effectiveWidth * zoom) / 2;
    const halfY = (effectiveHeight * zoom) / 2;
    // Snap the image edges in global client coordinates to the physical
    // screen/device-pixel grid (screenX * dpr integer), independent of
    // where the canvas element itself sits.
    const edgeLeft = centerX - halfX;
    const edgeTop = centerY - halfY;
    const relX = edgeLeft * dpr;
    const relY = edgeTop * dpr;
    if (!Number.isFinite(relX) || !Number.isFinite(relY)) {
      return { panX, panY };
    }
    const snappedRelX = Math.round(relX);
    const snappedRelY = Math.round(relY);
    const shiftX = (snappedRelX - relX) / dpr;
    const shiftY = (snappedRelY - relY) / dpr;
    if (shiftX === 0 && shiftY === 0) {
      return { panX, panY };
    }
    return { panX: panX + shiftX, panY: panY + shiftY };
  }
  // Tilted rotation or missing image dimensions: snap the project origin
  // (image center) to the physical device grid instead.
  const shiftX = (Math.round(centerX * dpr) - centerX * dpr) / dpr;
  const shiftY = (Math.round(centerY * dpr) - centerY * dpr) / dpr;
  if (shiftX === 0 && shiftY === 0) {
    return { panX, panY };
  }
  return { panX: panX + shiftX, panY: panY + shiftY };
}

/**
 * Push a point away from a rectangle center by `amount` CSS pixels along
 * each axis (sign-preserving, zero stays). Used to slide 1px outline
 * segments (canvas border, cell axes) just outside the artwork at exact
 * 100% pixel-aligned views, so the lines never cover texel interiors while
 * staying glued to the edges.
 */
export function nudgePointOutward(
  x: number,
  y: number,
  centerX: number,
  centerY: number,
  amount: number,
): { x: number; y: number } {
  if (!(amount > 0)) {
    return { x, y };
  }
  const dx = x - centerX;
  const dy = y - centerY;
  return {
    x: dx > 0 ? x + amount : dx < 0 ? x - amount : x,
    y: dy > 0 ? y + amount : dy < 0 ? y - amount : y,
  };
}
