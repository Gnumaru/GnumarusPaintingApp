import {
  compositeBlendPixelOver,
  compositePixelOver,
  parseHexColor,
  parseLayerBlendMode,
  type GnumarusLayerBlendMode,
  type GnumarusRgba,
} from "../canvas/GnumarusPixelBuffer";
import { layerPixelCenterToProject, projectToLayerPixel, IDENTITY_LAYER_TRANSFORM, layerLinearMatrix } from "../canvas/GnumarusViewportMath";
import type { GnumarusLayerTransform } from "../canvas/GnumarusViewportMath";
import {
  parsePaperTextureId,
  type GnumarusPaperTexture,
  type GnumarusPaperTextureId,
  type GnumarusPaperTextureSet,
} from "../settings/GnumarusPaperTexture";

export interface GnumarusFlattenMaskInput {
  width: number;
  height: number;
  buffer: Uint8ClampedArray;
  transform: GnumarusLayerTransform;
  /** Mask layer opacity (0..1): 0 disables the mask. */
  opacity: number;
}

export interface GnumarusFlattenLayerInput {
  width: number;
  height: number;
  buffer: Uint8ClampedArray;
  transform: GnumarusLayerTransform;
  visible: boolean;
  opacity: number;
  /** Compositing blend mode; absent means normal. */
  blend?: GnumarusLayerBlendMode;
  /** Layer masks (modulate this layer's alpha; empty when none). */
  masks?: GnumarusFlattenMaskInput[];
}

/**
 * Canvas background to paint under the flattened layers, mirroring the
 * background plane of the canvas engine. Checkerboard squares use the same
 * image-space layout as the canvas shader (`floor(x / sizeX)` columns and
 * `floor((height - 1 - y) / sizeY)` rows, matching `vUv` with the origin at
 * the bottom); screen-space squares use the same sizes in preview pixels.
 * Sizes outside 1..128 fall back to the 16px default.
 */
export interface GnumarusPreviewBackground {
  mode: "solid" | "checkerboard" | "paper";
  checkerMode: "image" | "screen";
  sizeX: number;
  sizeY: number;
  colorA: string;
  colorB: string;
  color: string;
  /** Resolved built-in paper tile when mode is "paper" (absent/null falls back to color). */
  paper?: GnumarusPaperTexture | null;
}

/** Export background source picked in the export dialog. */
export type GnumarusExportBackgroundType = "project" | "solid" | "checkers" | "paper";

/** Parse an export background type, defaulting to the project background. */
export function parseExportBackgroundType(value: unknown): GnumarusExportBackgroundType {
  if (value === "solid") {
    return "solid";
  }
  if (value === "checkers") {
    return "checkers";
  }
  if (value === "paper") {
    return "paper";
  }
  return "project";
}

/** Inputs for resolving the export background (dialog state + project). */
export interface GnumarusExportBackgroundRequest {
  enabled: boolean;
  type: GnumarusExportBackgroundType;
  /** "Same as project" background, already resolved from settings. */
  project: GnumarusPreviewBackground;
  /** Solid color hex when type is "solid". */
  solidColor: string;
  /** Built-in paper texture when type is "paper". */
  backgroundPaper?: GnumarusPaperTextureId;
  /** Loaded built-in paper textures, or null while unavailable. */
  paperTextures?: GnumarusPaperTextureSet | null;
  /** Checker geometry/colors when type is "checkers". */
  checkerSizeX: number;
  checkerSizeY: number;
  checkerColorA: string;
  checkerColorB: string;
  /** Checker layout (image/screen), following the project. */
  checkerMode: "image" | "screen";
}

function fallbackCheckerSize(value: number, fallback: number): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(128, Math.max(1, Math.floor(value)));
}

/**
 * Background to paint under an export, or undefined for transparency.
 * Unchecked keeps the legacy behavior (transparent when the format stores
 * alpha, project canvas background otherwise); checked bakes the chosen
 * type, opaque even for alpha formats. Invalid colors fall back to the
 * project ones, sizes clamp to 1..128.
 */
export function resolveExportBackground(
  formatHasAlpha: boolean,
  request: GnumarusExportBackgroundRequest,
): GnumarusPreviewBackground | undefined {
  if (!request.enabled) {
    return formatHasAlpha ? undefined : request.project;
  }
  if (request.type === "solid") {
    const color =
      typeof request.solidColor === "string" && parseHexColor(request.solidColor) !== null
        ? request.solidColor
        : request.project.color;
    return { ...request.project, mode: "solid", color };
  }
  if (request.type === "paper") {
    const id = parsePaperTextureId(request.backgroundPaper);
    return {
      ...request.project,
      mode: "paper",
      paper: request.paperTextures?.[id] ?? null,
    };
  }
  if (request.type === "checkers") {
    const colorA =
      typeof request.checkerColorA === "string" && parseHexColor(request.checkerColorA) !== null
        ? request.checkerColorA
        : request.project.colorA;
    const colorB =
      typeof request.checkerColorB === "string" && parseHexColor(request.checkerColorB) !== null
        ? request.checkerColorB
        : request.project.colorB;
    return {
      ...request.project,
      mode: "checkerboard",
      checkerMode: request.checkerMode,
      sizeX: fallbackCheckerSize(request.checkerSizeX, request.project.sizeX),
      sizeY: fallbackCheckerSize(request.checkerSizeY, request.project.sizeY),
      colorA,
      colorB,
    };
  }
  return request.project;
}

const GNUMARUS_PREVIEW_CHECKER_FALLBACK_SIZE = 16;

function clampPreviewCheckerSize(value: number): number {
  if (!Number.isFinite(value)) {
    return GNUMARUS_PREVIEW_CHECKER_FALLBACK_SIZE;
  }
  return Math.min(128, Math.max(1, Math.floor(value)));
}

/**
 * Composite an opaque preview background underneath already-flattened
 * straight-alpha layer pixels. Background must be applied after layer
 * blending so blend modes see the actual layer alpha instead of an opaque
 * checkerboard/backdrop color (matches the GPU composite pass and Krita).
 */
function compositePreviewBackground(
  dst: Uint8ClampedArray,
  width: number,
  height: number,
  background: GnumarusPreviewBackground,
): void {
  const blendBackground = (i: number, r: number, g: number, b: number): void => {
    const alpha = (dst[i + 3] as number) / 255;
    if (alpha >= 1) {
      return;
    }
    if (alpha <= 0) {
      dst[i] = r;
      dst[i + 1] = g;
      dst[i + 2] = b;
      dst[i + 3] = 255;
      return;
    }
    const under = 1 - alpha;
    dst[i] = Math.round((dst[i] as number) * alpha + r * under);
    dst[i + 1] = Math.round((dst[i + 1] as number) * alpha + g * under);
    dst[i + 2] = Math.round((dst[i + 2] as number) * alpha + b * under);
    dst[i + 3] = 255;
  };
  if (background.mode === "solid") {
    const parsed = parseHexColor(background.color);
    if (parsed === null) {
      return;
    }
    for (let i = 0; i < dst.length; i += 4) {
      blendBackground(i, parsed.r, parsed.g, parsed.b);
    }
    return;
  }
  if (background.mode === "paper") {
    const paper = background.paper;
    if (
      paper === null ||
      paper === undefined ||
      paper.width < 1 ||
      paper.height < 1 ||
      paper.buffer.length !== paper.width * paper.height * 4
    ) {
      const parsed = parseHexColor(background.color);
      if (parsed === null) {
        return;
      }
      for (let i = 0; i < dst.length; i += 4) {
        blendBackground(i, parsed.r, parsed.g, parsed.b);
      }
      return;
    }
    for (let y = 0; y < height; y += 1) {
      const paperRow = (y % paper.height) * paper.width * 4;
      const row = y * width * 4;
      for (let x = 0; x < width; x += 1) {
        const source = paperRow + (x % paper.width) * 4;
        blendBackground(
          row + x * 4,
          paper.buffer[source] ?? 0,
          paper.buffer[source + 1] ?? 0,
          paper.buffer[source + 2] ?? 0,
        );
      }
    }
    return;
  }
  const parsedA = parseHexColor(background.colorA);
  const parsedB = parseHexColor(background.colorB);
  if (parsedA === null || parsedB === null) {
    return;
  }
  const sizeX = clampPreviewCheckerSize(background.sizeX);
  const sizeY = clampPreviewCheckerSize(background.sizeY);
  for (let y = 0; y < height; y += 1) {
    const rowParity = Math.floor((height - 1 - y) / sizeY) % 2;
    const row = y * width * 4;
    for (let x = 0; x < width; x += 1) {
      const useA = (Math.floor(x / sizeX) + rowParity) % 2 === 0;
      const parsed = useA ? parsedA : parsedB;
      blendBackground(row + x * 4, parsed.r, parsed.g, parsed.b);
    }
  }
}

interface GnumarusPreparedLayer extends GnumarusFlattenLayerInput {
  cos: number;
  sin: number;
  matrix: { a: number; b: number; c: number; d: number };
}

/**
 * Composite visible layers bottom-to-top in project space.
 * The result is the flattened image as a single PNG export would look:
 * transparent background with all visible layers blended by opacity, or the
 * given canvas background composited underneath afterwards when provided
 * (so layer blend modes operate on layer alpha, not the background color).
 * Only allocates the destination buffer.
 */
export function compositeFinalImage(
  projectWidth: number,
  projectHeight: number,
  layers: GnumarusFlattenLayerInput[],
  background?: GnumarusPreviewBackground,
): Uint8ClampedArray {
  const width = Math.max(1, Math.floor(projectWidth));
  const height = Math.max(1, Math.floor(projectHeight));
  const dst = new Uint8ClampedArray(width * height * 4);
  const prepared = prepareFlattenLayers(layers);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dstIndex = (y * width + x) * 4;
      compositePreparedAt(prepared, width, height, x, y, dst, dstIndex);
    }
  }
  if (background !== undefined) {
    compositePreviewBackground(dst, width, height, background);
  }
  return dst;
}

function prepareFlattenLayers(layers: GnumarusFlattenLayerInput[]): GnumarusPreparedLayer[] {
  const prepared: GnumarusPreparedLayer[] = [];
  for (const layer of layers) {
    if (!layer.visible) {
      continue;
    }
    if (!Number.isInteger(layer.width) || !Number.isInteger(layer.height) || layer.width < 1 || layer.height < 1) {
      continue;
    }
    if (layer.buffer.length !== layer.width * layer.height * 4) {
      continue;
    }
    const opacity = Math.min(1, Math.max(0, layer.opacity));
    if (opacity <= 0) {
      continue;
    }
    prepared.push({
      ...layer,
      opacity,
      cos: Math.cos(layer.transform.rotation),
      sin: Math.sin(layer.transform.rotation),
      matrix: layerLinearMatrix(layer.transform),
    });
  }
  return prepared;
}

function maskFactorAt(
  projectX: number,
  projectY: number,
  masks: readonly GnumarusFlattenMaskInput[] | undefined,
): number {
  if (masks === undefined || masks.length === 0) {
    return 1;
  }
  let factor = 1;
  for (const mask of masks) {
    if (
      !Number.isInteger(mask.width) ||
      !Number.isInteger(mask.height) ||
      mask.width < 1 ||
      mask.height < 1 ||
      mask.buffer.length !== mask.width * mask.height * 4
    ) {
      continue;
    }
    const sample = projectToLayerPixel(projectX, projectY, mask.width, mask.height, mask.transform);
    if (sample === null) {
      continue;
    }
    const o = (sample.y * mask.width + sample.x) * 4;
    const r = mask.buffer[o] as number;
    const g = mask.buffer[o + 1] as number;
    const b = mask.buffer[o + 2] as number;
    const a = mask.buffer[o + 3] as number;
    if (!(a > 0)) {
      continue;
    }
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const raw = luminance * (a / 255) >= 1 ? 1 : luminance * (a / 255);
    const opacity = Math.min(1, Math.max(0, mask.opacity));
    factor *= 1 - (1 - raw) * opacity;
    if (!(factor > 0)) {
      return 0;
    }
  }
  return factor;
}

function compositePreparedAt(
  prepared: GnumarusPreparedLayer[],
  width: number,
  height: number,
  x: number,
  y: number,
  dst: Uint8ClampedArray,
  dstIndex: number,
): void {
  const project = layerPixelCenterToProject(x, y, width, height, IDENTITY_LAYER_TRANSFORM);
  for (const layer of prepared) {
    const determinant = layer.matrix.a * layer.matrix.d - layer.matrix.b * layer.matrix.c;
    if (!(Math.abs(determinant) > 1e-9)) {
      continue;
    }
    const rx = project.x - layer.transform.x;
    const ry = project.y - layer.transform.y;
    const qx = (layer.matrix.d * rx - layer.matrix.b * ry) / determinant;
    const qy = (-layer.matrix.c * rx + layer.matrix.a * ry) / determinant;
    const sx = Math.floor(qx / (layer.transform.flipX ? -1 : 1) + layer.width / 2);
    const sy = Math.floor(qy / (layer.transform.flipY ? -1 : 1) + layer.height / 2);
    if (sx < 0 || sy < 0 || sx >= layer.width || sy >= layer.height) {
      continue;
    }
    const effectiveOpacity = layer.opacity * maskFactorAt(project.x, project.y, layer.masks);
    if (!(effectiveOpacity > 0)) {
      continue;
    }
    const blend = parseLayerBlendMode((layer as { blend?: unknown }).blend);
    if (blend === "normal") {
      compositePixelOver(dst, dstIndex, layer.buffer, (sy * layer.width + sx) * 4, effectiveOpacity);
    } else {
      compositeBlendPixelOver(dst, dstIndex, layer.buffer, (sy * layer.width + sx) * 4, effectiveOpacity, blend, undefined, {
        x,
        y,
      });
    }
  }
}

/**
 * Composite the same visible layers as `compositeFinalImage` for a single
 * canvas pixel, without any background. Null when the pixel is outside
 * the canvas. Shares the exact per-pixel math, so sampling matches export.
 */
export function compositeLayersAt(
  projectWidth: number,
  projectHeight: number,
  layers: GnumarusFlattenLayerInput[],
  x: number,
  y: number,
): GnumarusRgba | null {
  const width = Math.max(1, Math.floor(projectWidth));
  const height = Math.max(1, Math.floor(projectHeight));
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= width || y >= height) {
    return null;
  }
  const dst = new Uint8ClampedArray(4);
  compositePreparedAt(prepareFlattenLayers(layers), width, height, x, y, dst, 0);
  return { r: dst[0] ?? 0, g: dst[1] ?? 0, b: dst[2] ?? 0, a: dst[3] ?? 0 };
}

/**
 * Composite the same visible layers as `compositeFinalImage` at an
 * arbitrary project-space point without clipping to project bounds. The
 * point snaps to the same project pixel grid used by `compositeLayersAt`,
 * extended infinitely, so transformed layers outside the project sample
 * exactly like their in-project pixels. Returns null for non-finite points
 * and transparent when no visible layer covers the point.
 */
export function compositeLayersAtProjectPoint(
  projectWidth: number,
  projectHeight: number,
  layers: GnumarusFlattenLayerInput[],
  projectX: number,
  projectY: number,
): GnumarusRgba | null {
  if (!Number.isFinite(projectX) || !Number.isFinite(projectY)) {
    return null;
  }
  const width = Math.max(1, Math.floor(projectWidth));
  const height = Math.max(1, Math.floor(projectHeight));
  const x = Math.floor(projectX + width / 2);
  const y = Math.floor(projectY + height / 2);
  const dst = new Uint8ClampedArray(4);
  compositePreparedAt(prepareFlattenLayers(layers), width, height, x, y, dst, 0);
  return { r: dst[0] ?? 0, g: dst[1] ?? 0, b: dst[2] ?? 0, a: dst[3] ?? 0 };
}
