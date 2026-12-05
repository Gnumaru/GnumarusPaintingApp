import * as THREE from "three";
import { eventInTextField } from "../focus/GnumarusFocus";
import {
  resolveEffectiveShortcuts,
  shortcutMatchesEvent,
  shortcutModifiersSatisfied,
  type GnumarusShortcutEffective,
  type GnumarusShortcutKeyboard,
} from "../settings/GnumarusShortcuts";
import { compositeFinalImage, compositeLayersAt, type GnumarusFlattenLayerInput, type GnumarusPreviewBackground } from "../preview/GnumarusFinalRender";
import {
  GNUMARUS_TEXT_MAX_RASTER_DIMENSION,
  GNUMARUS_TEXT_RASTER_SCALE,
  type GnumarusTextDocument,
  type GnumarusTextEntry,
} from "../text/GnumarusText";
import { sanitizeTextHtml } from "../text/GnumarusTextSanitize";
import {
  GNUMARUS_SVG_DEFAULT_SIZE,
  GNUMARUS_SVG_MAX_DIMENSION,
  parseSvgDimensions,
  withSvgSize,
} from "../vector/GnumarusSvg";
import { GNUMARUS_MODEL3D_DEFAULT_VIEW, parseModel3dView, SUPPORTED_MODEL3D_EXTENSIONS, type GnumarusModel3dExtension, type GnumarusModel3dView } from "../project/GnumarusProjectFormat";
import {
  applyNewProjectPreset,
  DEFAULT_NEW_PROJECT_PRESET,
} from "../settings/GnumarusNewProjectPresets";
import type { GnumarusSvgEntry } from "../vector/GnumarusSvg";
import { tileLineCells, tileRectCells, wrappedTileBlits, type GnumarusTilePlacement, type GnumarusTileRotation } from "../tilemap/GnumarusTilemap";
import {
  countSvgElements,
  type GnumarusContentSnapshot,
  type GnumarusManagedUsageCell,
} from "../content/GnumarusContentManager";
import {
  bayerThreshold,
  fillPolygonRows,
  fillShapeRows,
  paintEllipseFilled,
  paintGradient,
  paintRectFilled,
  type GnumarusShapeStyle,
} from "../shapes/GnumarusShapes";
import {
  blendBlurPixel,
  blendRecolorPixel,
  blurAverageColor,
  jumbleOffset,
  parseBlurMode,
  parseShadeMode,
  recolorTowardPaint,
  shadePixelColor,
  swapJumblePixels,
  type GnumarusBlurMode,
  type GnumarusShadeMode,
} from "../retouch/GnumarusRetouch";
import { layoutTextDocument, parseTextDocument } from "../text/GnumarusTextLayout";
import { rasterizeLaidOutText } from "../text/GnumarusTextRaster";
import {
  applyCoverageMask,
  clearPixelBuffer,
  clampBrushAngle,
  clampBrushSizeFloat,
  clampFillGap,
  clampLayerDim,
  compositePixelOver,
  createPixelBuffer,
  downscalePixelBufferNearest,
  drawBrushStamp,
  drawImagePatternStamp,
  drawImageStamp,
  drawLineSegment,
  findAlphaBoundingBox,
  GNUMARUS_MAX_TEXTURE_DIM,
  buffersEqual,
  floodFill,
  getPixel,
  normalizePointerPressure,
  parseBrushShape,
  parseBrushSource,
  parsePressureResponse,
  pressureSizeInRange,
  parseBlendMode,
  parseChannelLock,
  parseHexColor,
  parseLayerBlendMode,
  parseSelectionBrushMode,
  resizePixelBuffer,
  setPixel,
  stampSegmentCoverage,
  applyShadeMask,
  blendPixelCoverage,
  aaSegmentCoverageAt,
  rotatedStampOffsets,
  type GnumarusBlendMode,
  type GnumarusBrushShape,
  type GnumarusBrushSource,
  type GnumarusChannelLock,
  type GnumarusDabDirtyRect,
  type GnumarusLayerBlendMode,
  type GnumarusPixelWriteGate,
  type GnumarusPressureResponse,
  type GnumarusRgba,
  type GnumarusSelectionBrush,
  type GnumarusSelectionBrushMode,
  type GnumarusShadeDirection,
} from "./GnumarusPixelBuffer";
import {
  GnumarusPixelPerfectStroke,
  walkBresenhamLinePixels,
} from "./GnumarusPixelPerfect";
import {
  airbrushDabsDue,
  clampAirbrushRate,
  clampBrushFlow,
  DEFAULT_AIRBRUSH_RATE,
  clampBrushHardness,
  clampBrushSpacing,
  clampPaintDualScale,
  clampPaintDualStrength,
  clampPaintDynamicsAmount,
  clampPaintFuzzy,
  clampPaintGrainScale,
  clampPaintGrainStrength,
  clampPaintSmudgeRate,
  clampPaintSmudgeWet,
  DEFAULT_BRUSH_FLOW,
  DEFAULT_BRUSH_HARDNESS,
  DEFAULT_BRUSH_SPACING,
  DEFAULT_PAINT_DUAL_SCALE,
  DEFAULT_PAINT_DUAL_STRENGTH,
  DEFAULT_PAINT_DYNAMICS_AMOUNT,
  DEFAULT_PAINT_FUZZY,
  DEFAULT_PAINT_GRAIN_SCALE,
  DEFAULT_PAINT_GRAIN_STRENGTH,
  DEFAULT_PAINT_SMUDGE_RATE,
  DEFAULT_PAINT_SMUDGE_WET,
  blendDabAngle,
  ditherPaintColor,
  evalPressureCurve,
  normalizePointerTilt,
  paintDabFuzzyAlpha,
  paintDabFuzzyOffset,
  paintDabFuzzySize,
  paintGrainFactor,
  paintSoftDab,
  paintSpeedFlowGain,
  paintTiltSizeGain,
  parseBrushTipKind,
  parsePressureCurve,
  parseSymmetryMode,
  parseTipAngleMode,
  mirrorSegmentEndsOnAxis,
  pixelSprayAllow,
  samplePaintTipAlpha,
  smoothStrokeVelocity,
  softCoverageLut,
  softDabGain,
  softLutCoverage,
  softRimCoverage,
  softTipCoverage,
  stampPaintDabCoverage,
  strokeDabPositions,
  strokeSpeedNorm,
  type GnumarusBrushTipKind,
  type GnumarusPaintDabJitter,
  type GnumarusPaintDualTip,
  type GnumarusPaintSmudge,
  type GnumarusPaintTipImage,
  type GnumarusPressureCurve,
  type GnumarusSymmetryMode,
  type GnumarusTipAngleMode,
} from "./GnumarusPaintBrush";
import { getFilterDef, runFilterKernel, type GnumarusFilterValues } from "./GnumarusFilters";
import type { GnumarusBrushColorMode } from "./GnumarusBrushPresets";
import {
  combineMasksForParent,
  indentLayerIntoAbove,
  isEffectivelyVisible,
  layerBlockRange,
  makeRootLayer,
  moveLayerBlock,
  moveLayerBlockWrapping,
  outdentLayer,
  rebuildLayerOrder,
  reparentLayer,
  sanitizeLayerMasks,
  sanitizeLayerParents,
  type GnumarusMaskContribution,
} from "./GnumarusLayerTree";
import {
  clipPolylineToRect,
  clipSegmentToRect,
  constrainSquareDrag,
  parseWrapMode,
  wrapLayerPixel,
  wrapTileOffsets,
  wrapTileShift,
  backgroundUnionForWrap,
  type GnumarusWrapMode,
} from "./GnumarusViewportMath";
import {
  blurSelectionMask,
  clampColorThreshold,
  clampSelectionRect,
  colorSelectTolerance,
  countSelectionMask,
  dilateSelectionMask,
  ellipseSelectMask,
  erodeSelectionMask,
  floodSelectMask,
  globalSelectMask,
  intersectSelectionRects,
  isEmptySelectionRect,
  resizeSelectionBox,
  normalizeSelectionRect,
  polygonSelectMask,
  previewEllipseSelection,
  selectionMaskBoundaryRuns,
  selectionMaskBox,
  unionSelectionBox,
  type GnumarusPendingResizeHandleId,
  type GnumarusSelectionRect,
} from "./GnumarusSelectionBoolean";
import {
  GNUMARUS_MAX_SELECTION_SKEW,
  forwardSelectionPoint,
  inverseSelectionPoint,
  isSelectionDegenerate,
  selectionCornerBox,
  selectionLinearMatrix,
  selectionMaskTester,
  selectionRotate3,
  type GnumarusSelectionPlacement,
} from "./GnumarusSelectionTransform";
import {
  GNUMARUS_DEFAULT_FOLLOW_STRENGTH,
  GNUMARUS_DEFAULT_ROPE_LENGTH,
  GNUMARUS_DEFAULT_STABILIZER_MODE,
  clampFollowStrength,
  clampRopeLength,
  parseStabilizerMode,
  stabilizerDistance,
  stabilizerFollowStep,
  stabilizerRopeStep,
  type GnumarusStabilizerMode,
} from "./GnumarusStabilizer";
import {
  assistantGuidePolylines,
  defaultAssistantHandles,
  isAssistantTypeImplemented,
  nextAssistantName,
  parseAssistant,
  projectAssistantPoint,
  type GnumarusAssistant,
  type GnumarusAssistantHandle,
  type GnumarusAssistantSnapContext,
  type GnumarusAssistantType,
} from "./GnumarusAssistants";
import {
  canvasResizeTextureBox,
  canvasVisibleTextureBox,
  clampCropBoxToMin1,
  growTextureBoxForPlacement,
  hitQuadHandles,
  normalizeGrowBox,
  snapCropBox,
  GNUMARUS_MAX_LAYER_SKEW,
  IDENTITY_LAYER_TRANSFORM,
  layerImageToProject,
  layerLinearMatrix,
  layerPixelCenterToProject,
  layerRotate3,
  normalizeRotation,
  orbitPanForRotation,
  proportionalResizeScale,
  projectToLayerImageFloat,
  projectToLayerPixel,
  projectToScreen,
  rotatedBounds,
  screenToLayerPixel,
  screenToProject,
  GNUMARUS_MAX_LAYER_DIMENSION,
} from "./GnumarusViewportMath";
import type {
  GnumarusCropBox,
  GnumarusGrowBoxHandle,
  GnumarusLayerTransform,
  GnumarusRect,
  GnumarusViewTransform,
} from "./GnumarusViewportMath";
import {
  clampCheckerSize,
  DEFAULT_CHECKER_SETTINGS,
  type GnumarusCheckerMode,
  type GnumarusCheckerSettings,
} from "../settings/GnumarusCheckerSettings";
import {
  clampGridMinZoom,
  clampGridOpacityPercent,
  DEFAULT_GRID_SETTINGS,
  shouldShowPixelGrid,
} from "../settings/GnumarusGridSettings";
import {
  clampRotationStepDeg,
  DEFAULT_ROTATION_SETTINGS,
} from "../settings/GnumarusRotationSettings";
import {
  clampMaxBrushSize,
  DEFAULT_BRUSH_SETTINGS,
} from "../settings/GnumarusBrushSettings";
import {
  DEFAULT_STORAGE_SETTINGS,
  parseModelLighting,
  type GnumarusModelLighting,
} from "../settings/GnumarusStorageSettings";
import {
  FLY_KEY_STEP_DEG,
  FLY_LOOK_DEG_PER_PX,
  FLY_MAX_PITCH_DEG,
  FLY_MOVE_SPEED_UNITS_PER_SEC,
  FLY_MOVE_STEP,
  FLY_PITCH_SPEED_DEG_PER_SEC,
  FLY_TURN_SPEED_DEG_PER_SEC,
  flyForward,
  flyLookByDegrees,
  flyOrbitByDegrees,
  flyOrbitPose,
  flyPoseFromDirection,
  flyRight,
  parseFlyCamPose,
  type GnumarusFlyPose,
} from "./GnumarusFlyCamera";
import {
  animationCellKey,
  clampFrameDurationSec,
  defaultFrameName,
  effectiveFrameDurationSec,
  ensureFrameNames,
  frameIndexAfterRemoval,
  GNUMARUS_DEFAULT_FRAME_DURATION_SEC,
  insertFrameCells,
  insertFrameDurations,
  insertFrameNames,
  normalizeFrameName,
  normalizeFrameSet,
  removeFramesCells,
  removeFramesDurations,
  removeFramesNames,
  resolveAnimationFrame,
  holdEmptyCellsForward,
  swapFrameCells,
  swapFrameDurations,
  swapFrameNames,
  type GnumarusResolvedCell,
  type GnumarusTexturePixels,
} from "../animation/GnumarusAnimationModel";
import {
  isLinearFrameSequence,
  mapNamedAnimationFrames,
  normalizeAnimationColor,
  randomAnimationColor,
  type GnumarusNamedAnimation,
  type GnumarusNamedAnimationFrame,
} from "../animation/GnumarusNamedAnimations";
import {
  DEFAULT_BACKGROUND_SETTINGS,
  type GnumarusBackgroundMode,
  type GnumarusBackgroundSettings,
} from "../settings/GnumarusBackgroundSettings";
import { rgbaBytesToHex, type GnumarusGrayscaleMode } from "../color/GnumarusColorModels";
import {
  adjustPixel,
  adjustPixelHsl,
  clampAdjustLevels,
  clampHslAdjustLevels,
  type GnumarusAdjustLevels,
  type GnumarusHslAdjustModel,
  type GnumarusHslAdjustMode,
} from "../color/GnumarusAdjustments";
import {
  cellTransformsEqual,
  computeImageDiff,
  floatingPlacementsEqual,
  GnumarusHistory,
  type GnumarusAddedContentSnapshot,
  type GnumarusAddedFrameSnapshot,
  type GnumarusAddedLayerSnapshot,
  type GnumarusAssistantSnapshot,
  type GnumarusFitRecord,
  type GnumarusFloatingPlacement,
  type GnumarusFloatingSnapshot,
  type GnumarusHistoryEntry,
  type GnumarusMergedLayerSnapshot,
  type GnumarusRegionChange,
  type GnumarusRegionSnapshot,
  type GnumarusReloadRecord,
} from "../history/GnumarusHistory";
import type { GnumarusMaterializedLoad } from "../history/GnumarusHistoryPersist";

export interface GnumarusEngineStats {
  width: number;
  height: number;
  zoom: number;
  rotationDeg: number;
  flipX: boolean;
  flipY: boolean;
  canUndo: boolean;
  canRedo: boolean;
  cursorX: number | null;
  cursorY: number | null;
}

export type GnumarusCanvasTool =
  | "brush"
  | "bucket"
  | "line"
  | "curve"
  | "loupe"
  | "pan"
  | "rotatecanvas"
  | "transform"
  | "transform3d"
  | "eyedropper"
  | "assistants"
  | "rectselect"
  | "ellipse"
  | "lasso"
  | "polylasso"
  | "colorselect"
  | "regions"
  | "text"
  | "tilebrush"
  | "modeltransform"
  | "flycam"
  | "rectangle"
  | "ellipseShape"
  | "polygon"
  | "gradient"
  | "shading"
  | "blur"
  | "clone"
  | "recolor"
  | "jumble"
  | "crop"
  | "growcrop"
  | "destransform"
  | "destransform3d";

/** Gradient falloff mode: linear along the drag axis or radial from the drag start. */
export type GnumarusGradientMode = "linear" | "radial";

/** Selection-family tools sharing the floating mask model. */
export type GnumarusSelectionTool = "rectselect" | "ellipse" | "lasso" | "polylasso" | "colorselect";

/** Floating selection cut out of a cell texture, without a cell of its own. */
export interface GnumarusFloatingSelection {
  /** Source pixels as cut (never resampled in place). */
  buffer: Uint8ClampedArray;
  width: number;
  height: number;
  /**
   * Selected pixels (`255`) within the buffer box; boolean ops clear bits
   * instead of shrinking the box, so holes survive. Merge copies only set
   * bits back into the layer.
   */
  mask: Uint8Array;
  /** True when every mask bit is set (plain rectangular selection). */
  maskFull: boolean;
  /** Center in home texture pixels (floats, unbounded). */
  cx: number;
  cy: number;
  /** Clockwise-positive radians. */
  rotation: number;
  /** Multipliers, always positive. */
  scaleX: number;
  scaleY: number;
  /** Shear factors. */
  skewX: number;
  skewY: number;
  /** Tilt about the X/Y axes in radians (managed by the 3D rotation tools). */
  rotationX: number;
  rotationY: number;
  /** Mirror flags (toggled by the flip anchors). */
  flipX: boolean;
  flipY: boolean;
  /** Placement snapshot taken at cut time; the center anchor restores it. */
  initial: {
    cx: number;
    cy: number;
    rotation: number;
    scaleX: number;
    scaleY: number;
    skewX: number;
    skewY: number;
    rotationX: number;
    rotationY: number;
    flipX: boolean;
    flipY: boolean;
  };
  layerId: string;
  frame: number;
  textureId: string;
  /** History undo depth right after the cut entry was pushed. */
  cutDepth: number;
  active: boolean;
  /**
   * True while the selection is mask-only: the layer is intact and
   * `buffer` is empty. The hole is cut by `materializeFloatingCut` on the
   * first texture-needing operation (explicit cut, transform/move, adjust
   * bake). Copy reads without materializing; commit just clears.
   */
  pendingCut: boolean;
  /** Selection tool shape while pending (resize handles); null once free-form or materialized. */
  selectionKind: "rect" | "ellipse" | null;
}

/** Anchor ids for the destructive selection transform overlay. */
export type GnumarusSelectionHandleId =
  | "resize-nw"
  | "resize-ne"
  | "resize-sw"
  | "resize-se"
  | "resize-n"
  | "resize-s"
  | "resize-e"
  | "resize-w"
  | "rotate-nw"
  | "rotate-ne"
  | "rotate-sw"
  | "rotate-se"
  | "skew-n"
  | "skew-s"
  | "skew-e"
  | "skew-w"
  | "flip-n"
  | "flip-s"
  | "flip-e"
  | "flip-w"
  | "rot3d-x"
  | "rot3d-y"
  | "rot3d-z"
  | "center";

/** Draggable symmetry guide handles: line ends plus the four-way intersection. */
export type GnumarusSymmetryHandleId = "sym-x-min" | "sym-x-max" | "sym-y-min" | "sym-y-max" | "sym-center";

/** Resize handles of a pending (mask-only) rect/ellipse selection. */

export interface GnumarusLayerInfo {
  id: string;
  name: string;
  visible: boolean;
  /** Edit lock (blocks content edits like invisibility, but keeps rendering). */
  locked: boolean;
  opacity: number;
  /** Per-layer compositing blend mode (normal paints over). */
  blend: GnumarusLayerBlendMode;
  width: number;
  height: number;
  transform: GnumarusLayerTransform;
  lockedChannels: GnumarusChannelLock;
  /** Nesting parent (null = root). Only ordering/render order is affected. */
  parentId: string | null;
  /** Layer mask: never renders on its own, modulates the alpha of its parent. */
  isMask: boolean;
}

export interface GnumarusLayerPixels {
  id: string;
  width: number;
  height: number;
  buffer: Uint8ClampedArray;
}

/**
 * Live adjust dialog session (brightness/contrast or hue/saturation):
 * dialog-open snapshot plus rebase point. Targets either a cell texture
 * (undoable via history) or the active floating selection content (baked
 * into the floating buffer like feather/grow, undoable via the merge).
 */
interface GnumarusAdjustSession {
  /** True when the session targets the floating selection content. */
  floating: boolean;
  /** Owning texture for cell targets; null for floating targets. */
  textureId: string | null;
  original: Uint8ClampedArray;
  base: Uint8ClampedArray;
  /** Snapshot before the last filter Apply (Cancel target once applied). */
  preApply?: Uint8ClampedArray | null;
  /** Channel locks at session start; floating targets ignore locks (like cut/merge). */
  locked: GnumarusChannelLock;
}

/** Resolved live adjust target: pixel buffer plus selection mask, if any. */
interface GnumarusAdjustTarget {
  buffer: Uint8ClampedArray;
  width: number;
  height: number;
  /** Selection mask (0..255) for floating targets; null paints the whole buffer. */
  mask: Uint8Array | null;
  /** Owning texture for cell targets; null for floating targets (no history). */
  textureId: string | null;
}

interface GnumarusLayer extends GnumarusLayerInfo {
  buffer: Uint8ClampedArray;
  texture: THREE.DataTexture;
  material: THREE.ShaderMaterial;
  plane: THREE.Mesh;
  /** Texture id currently shown, or null when the active cell is empty. */
  renderTextureId: string | null;
  /** Combined mask multiplier (parent texture space) or null when unused. */
  maskTexture: THREE.DataTexture | null;
}

/** Stored pixel pool entry: one per layer plus any textures created later. */
interface GnumarusTextureEntry {
  id: string;
  name: string;
  width: number;
  height: number;
  buffer: Uint8ClampedArray;
}

/**
 * Paint target for every pixel-writing stroke path: live cell textures
 * carry their registry id (lets the selection gate verify the home
 * texture); scratch buffers (shape previews) omit it and fall back to a
 * home dims check.
 */
interface GnumarusPaintTarget {
  id?: string;
  buffer: Uint8ClampedArray;
  width: number;
  height: number;
}

/** Shareable cell content: optional texture or rich text plus per-cell transform settings. */
/** Runtime tilemap entry: tileset plus grid placements plus tile size. */
interface GnumarusTilemapEntry {
  id: string;
  name: string;
  tilesetId: string;
  tileWidth: number;
  tileHeight: number;
  tiles: GnumarusTilePlacement[];
  /** Bumped on every edit; raster cache keys include it. */
  revision: number;
}

interface GnumarusCellContent {
  id: string;
  name: string;
  textureId: string | null;
  /** Rich-text entry shown instead of a texture; mutually exclusive with textureId. */
  textId: string | null;
  /** Vector graphic shown instead of a texture or text; mutually exclusive with both. */
  svgId: string | null;
  /** 3D model shown instead of a texture, text or vector; mutually exclusive with all. */
  model3dId: string | null;
  /** Tilemap shown instead of a texture, text, vector or 3D model; mutually exclusive with all. */
  tilemapId: string | null;
  /** Saved fly-camera pose for editing this content; null when never flown. */
  flyCam: GnumarusFlyPose | null;
  transform: GnumarusLayerTransform;
}

/** Named frame sub-rectangle (an arbitrary crop of a composited frame). */
export interface GnumarusRegion {
  id: string;
  name: string;
  /** 0-based project frame this region crops. */
  frame: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface GnumarusMatrixCellView {
  layerId: string;
  frame: number;
  contentId: string | null;
  contentName: string | null;
  hasTexture: boolean;
}

export interface GnumarusMatrixRowView {
  layerId: string;
  layerName: string;
  isMask: boolean;
  /** Own visibility flag (the eye state the user toggles). */
  visible: boolean;
  /** Own edit-lock flag (the lock state the user toggles; still renders). */
  locked: boolean;
  /** Own flag plus every ancestor must be visible to render. */
  effectivelyVisible: boolean;
  cells: GnumarusMatrixCellView[];
}

export interface GnumarusAnimationMatrixView {
  frameCount: number;
  currentFrame: number;
  activeLayerId: string;
  frameNames: string[];
  rows: GnumarusMatrixRowView[];
  contents: Array<{
    id: string;
    name: string;
    textureId: string | null;
    textId: string | null;
    svgId: string | null;
    model3dId: string | null;
    tilemapId: string | null;
    width: number;
    height: number;
    transform: GnumarusLayerTransform;
  }>;
  textures: Array<{ id: string; name: string; width: number; height: number }>;
}

export interface GnumarusAnimationProjectData {
  layers: Array<{
    id: string;
    name: string;
    visible: boolean;
    /** Edit lock; absent in legacy data means unlocked. */
    locked?: boolean;
    opacity: number;
    blend?: GnumarusLayerBlendMode;
    lockedChannels: GnumarusChannelLock;
    parentId: string | null;
    isMask: boolean;
  }>;
  textures: GnumarusTexturePixels[];
  texts?: Array<{ id: string; name: string; document: GnumarusTextDocument }>;
  svgs?: Array<{ id: string; name: string; svg: string }>;
  tilemaps?: Array<{ id: string; name: string; tilesetId: string; tileWidth: number; tileHeight: number; tiles: GnumarusTilePlacement[] }>;
  models3d?: Array<{ id: string; name: string; ext: string; bytes: Uint8Array; view?: GnumarusModel3dView; lighting?: GnumarusModelLighting }>;
  contents: Array<{ id: string; name: string; textureId: string | null; textId?: string | null; svgId?: string | null; model3dId?: string | null; tilemapId?: string | null; flyCam?: GnumarusFlyPose | null; transform: GnumarusLayerTransform }>;
  cells: Array<{ layer: string; frame: number; content: string }>;
  frames: number;
  currentFrame: number;
  defaultFrameDuration: number;
  frameDurations: Array<{ frame: number; duration: number }>;
  frameNames: string[];
  namedAnimations: GnumarusNamedAnimation[];
  activeAnimation: string | null;
  /** Active layer id at export time; absent for fresh imports (top layer). */
  activeLayer?: string | null;
  regions: GnumarusRegion[];
  /** Painting assistants (frame-independent guides). */
  assistants: GnumarusAssistant[];
}

export interface GnumarusProjectLayerInput {
  id: string;
  name: string;
  visible: boolean;
  /** Edit lock; absent means unlocked. */
  locked?: boolean;
  opacity: number;
  blend?: GnumarusLayerBlendMode;
  width: number;
  height: number;
  buffer: Uint8ClampedArray;
  transform: GnumarusLayerTransform;
  lockedChannels: GnumarusChannelLock;
  parentId?: string | null;
  isMask?: boolean;
}

/**
 * Point on a 3D gizmo great circle (plane perpendicular to `axis`) at ring
 * parameter `phi`, for a rigid sphere of radius `r` in layer/project units.
 */
function rot3DRingPoint(axis: "x" | "y" | "z", phi: number, r: number): [number, number, number] {
  const c = Math.cos(phi) * r;
  const s = Math.sin(phi) * r;
  return axis === "x" ? [0, c, s] : axis === "y" ? [c, 0, s] : [c, s, 0];
}

/** Endpoints of a 3D gizmo axis line (negative, positive) for radius `r`. */
function rot3DAxisEnds(axis: "x" | "y" | "z", r: number): [[number, number, number], [number, number, number]] {
  return axis === "x"
    ? [[-r, 0, 0], [r, 0, 0]]
    : axis === "y"
      ? [[0, -r, 0], [0, r, 0]]
      : [[0, 0, -r], [0, 0, r]];
}

/**
 * Shift a cell content transform so its texture keeps the same apparent
 * project position after the texture is cropped to `box` (a sub-rectangle
 * of the old `oldWidth` x `oldHeight` buffer). Rotation, flips, scale and
 * skew are preserved; only the center offset changes. The shift accounts
 * for the content's own full linear map.
 */
export function shiftTransformForCrop(
  transform: GnumarusLayerTransform,
  oldWidth: number,
  oldHeight: number,
  box: { left: number; top: number; width: number; height: number },
): GnumarusLayerTransform {
  const shiftX = (box.left + (box.width - oldWidth) / 2) * (transform.flipX ? -1 : 1);
  const shiftY = (box.top + (box.height - oldHeight) / 2) * (transform.flipY ? -1 : 1);
  const matrix = layerLinearMatrix(transform);
  return {
    ...transform,
    x: transform.x + matrix.a * shiftX + matrix.b * shiftY,
    y: transform.y + matrix.c * shiftX + matrix.d * shiftY,
  };
}

/** Centered placement of an external image inside a texture, clipped to it. */
export interface GnumarusCenteredPasteRect {
  /** Top-left origin of the full image in texture pixels (may be negative). */
  originX: number;
  originY: number;
  /** Top-left of the visible part inside the texture. */
  minX: number;
  minY: number;
  /** Visible size inside the texture. */
  width: number;
  height: number;
  /** Offset into the source image where the visible part starts. */
  shiftX: number;
  shiftY: number;
}

/**
 * Clip a `imgW` x `imgH` image centered in a `texW` x `texH` texture.
 * Null when dimensions are invalid or nothing overlaps.
 */
export function clipCenteredPasteRect(
  imgW: number,
  imgH: number,
  texW: number,
  texH: number,
): GnumarusCenteredPasteRect | null {
  if (
    !Number.isInteger(imgW) ||
    !Number.isInteger(imgH) ||
    !Number.isInteger(texW) ||
    !Number.isInteger(texH)
  ) {
    return null;
  }
  if (imgW < 1 || imgH < 1 || texW < 1 || texH < 1) {
    return null;
  }
  const originX = Math.round((texW - imgW) / 2);
  const originY = Math.round((texH - imgH) / 2);
  const minX = Math.max(0, originX);
  const minY = Math.max(0, originY);
  const width = Math.max(0, Math.min(imgW - (minX - originX), texW - minX));
  const height = Math.max(0, Math.min(imgH - (minY - originY), texH - minY));
  if (width < 1 || height < 1) {
    return null;
  }
  return {
    originX,
    originY,
    minX,
    minY,
    width,
    height,
    shiftX: minX - originX,
    shiftY: minY - originY,
  };
}

/**
 * Short identity key for system clipboard images (`width` x `height` plus
 * a 32-bit FNV-1a hash of the raw bytes). Lets the shell tell a fresh
 * screenshot apart from the one already pasted without keeping a second
 * full-size copy around.
 */
export function hashImageBytes(buffer: Uint8ClampedArray, width: number, height: number): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < buffer.length; index += 1) {
    hash ^= buffer[index] as number;
    hash = Math.imul(hash, 0x01000193);
  }
  return `${width}x${height}:${(hash >>> 0).toString(16)}`;
}

const LAYER_VERTEX_SHADER = [
  "varying vec2 vUv;",
  "void main() {",
  "  vUv = uv;",
  "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
  "}",
].join("\n");

const CHECKER_FRAGMENT_SHADER = [
  "precision mediump float;",
  "varying vec2 vUv;",
  "uniform float uImageW;",
  "uniform float uImageH;",
  "uniform float uMode;",
  "uniform float uSizeX;",
  "uniform float uSizeY;",
  "uniform float uPixelRatio;",
  "uniform vec3 uColorA;",
  "uniform vec3 uColorB;",
  "uniform vec3 uSolidColor;",
  "void main() {",
  "  if (uMode > 1.5) {",
  "    gl_FragColor = vec4(uSolidColor, 1.0);",
  "    return;",
  "  }",
  "  vec2 cell = vec2(max(uSizeX, 1.0), max(uSizeY, 1.0));",
  "  vec2 grid = uMode < 0.5",
  "    ? floor(vec2(vUv.x * uImageW, vUv.y * uImageH) / cell)",
  "    : floor(gl_FragCoord.xy / max(cell * uPixelRatio, vec2(1.0)));",
  "  float c = mod(grid.x + grid.y, 2.0);",
  "  vec3 check = mix(uColorA, uColorB, c);",
  "  gl_FragColor = vec4(check, 1.0);",
  "}",
].join("\n");

const LAYER_FRAGMENT_SHADER = [
  "precision mediump float;",
  "varying vec2 vUv;",
  "uniform sampler2D uMap;",
  "uniform sampler2D uMaskMap;",
  "uniform float uOpacity;",
  "uniform float uUseMask;",
  "uniform float uGrayscale;",
  "float grayLuma601(vec3 c) {",
  "  return dot(c, vec3(0.299, 0.587, 0.114));",
  "}",
  "float graySrgbToLinear(float c) {",
  "  return c <= 0.04045 ? c / 12.92 : pow((c + 0.055) / 1.055, 2.4);",
  "}",
  "float grayLinearToSrgb(float c) {",
  "  return c <= 0.0031308 ? c * 12.92 : 1.055 * pow(c, 1.0 / 2.4) - 0.055;",
  "}",
  "float grayLinear709(vec3 c) {",
  "  vec3 l = vec3(graySrgbToLinear(c.r), graySrgbToLinear(c.g), graySrgbToLinear(c.b));",
  "  return grayLinearToSrgb(dot(l, vec3(0.2126, 0.7152, 0.0722)));",
  "}",
  "float grayCielab(vec3 c) {",
  "  vec3 l = vec3(graySrgbToLinear(c.r), graySrgbToLinear(c.g), graySrgbToLinear(c.b));",
  "  float y = dot(l, vec3(0.2126729, 0.7151522, 0.0721750));",
  "  float f = y > 0.008856 ? pow(y, 1.0 / 3.0) : 7.787 * y + 16.0 / 116.0;",
  "  return clamp((116.0 * f - 16.0) / 100.0, 0.0, 1.0);",
  "}",
  "void main() {",
  "  vec4 tex = texture2D(uMap, vUv);",
  "  float mask = mix(1.0, texture2D(uMaskMap, vUv).r, uUseMask);",
  "  float alpha = tex.a * uOpacity * mask;",
  // Fully transparent fragments must not touch the framebuffer: blend-mode
  // equations (multiply factors, min/max) cannot see alpha, so without this
  // an untouched transparent-black texel would paint black instead of
  // showing the layers below.
  "  if (alpha <= 0.0) { discard; }",
  "  vec3 rgb = tex.rgb;",
  "  if (uGrayscale > 0.5 && uGrayscale < 1.5) { rgb = vec3(grayLuma601(rgb)); }",
  "  else if (uGrayscale > 1.5 && uGrayscale < 2.5) { rgb = vec3(grayLinear709(rgb)); }",
  "  else if (uGrayscale > 2.5) { rgb = vec3(grayCielab(rgb)); }",
  "  gl_FragColor = vec4(rgb, alpha);",
  "}",
].join("\n");

export const GRID_FRAGMENT_SHADER = [
  "precision highp float;",
  "varying vec2 vUv;",
  "uniform float uLayerW;",
  "uniform float uLayerH;",
  "uniform float uOpacity;",
  "void main() {",
  "  if (uLayerW < 1.0 || uLayerH < 1.0) { discard; }",
  "  vec2 coord = vec2(vUv.x * uLayerW, vUv.y * uLayerH);",
  "  vec2 fw = fwidth(coord);",
  "  vec2 g = abs(fract(coord - 0.5) - 0.5) / max(fw, vec2(1e-4));",
  "  float line = 1.0 - min(min(g.x, g.y), 1.0);",
  "  if (line < 0.02) { discard; }",
  "  gl_FragColor = vec4(1.0, 1.0, 1.0, line * 0.45 * uOpacity);",
  "}",
].join("\n");

export type GnumarusSizedTool = "brush" | "line" | "curve" | "shading" | "blur" | "clone" | "recolor" | "jumble" | "rectangle" | "ellipseShape" | "polygon";
export type GnumarusToolSizeKind = "brush" | "line" | "curve" | "shading" | "blur" | "clone" | "recolor" | "jumble" | "rectangle" | "ellipseShape" | "polygon";

export interface GnumarusEngineOptions {
  onStats: (stats: GnumarusEngineStats) => void;
  onPixelsChanged: () => void;
  onToolChanged?: (tool: GnumarusCanvasTool) => void;
  onLayersChanged?: () => void;
  onToolSizeChanged?: (kind: GnumarusToolSizeKind, size: number) => void;
  onEyedropperPick?: (hex: string) => void;
  /** Fired when right-click on the canvas should open the paint color picker. */
  onOpenColorPicker?: (clientX: number, clientY: number) => void;
  /** Fired when a cell content transform changes (move/rotate/flip/reset). */
  onTransformChanged?: () => void;
  /** Fired when the text tool requests the text editor for a cell. */
  onTextEditRequested?: (info: { layerId: string; frame: number; contentId: string; textId: string }) => void;
  /** Fired when the crop tool resolves a drag (for status/toast display). */
  onCropOutcome?: (outcome: "cropped" | "unchanged" | "outside" | "empty", width: number, height: number) => void;
  /** Fired for user-facing notices that need a toast (blocked paint on derived cells). */
  onNotice?: (kind: "text-paint-blocked" | "vector-paint-blocked" | "model3d-paint-blocked" | "tilemap-paint-blocked" | "tile-rot-needs-square" | "model3d-needs-cell" | "region-name-taken" | "region-name-empty" | "edits-locked" | "edits-grayscale" | "edits-hidden-layer" | "edits-locked-layer") => void;
  /** Tile-brush click outcomes for shell status/toast display. */
  onTileBrushOutcome?: (outcome: "placed" | "erased" | "no-tileset" | "occupied" | "nothing") => void;
  /** Fired when a line chain arms (status hint only, no toast). */
  onLineArmed?: () => void;
  checker?: GnumarusCheckerSettings;
  gridMinZoom?: number;
  gridOpacityPercent?: number;
  viewMinZoom?: number;
  background?: GnumarusBackgroundSettings;
  /**
   * Boot project size override (mobile: physical screen pixels). When absent
   * or invalid the default new-project preset dimensions apply.
   */
  initialProjectSize?: { width: number; height: number };
}

/** Screen pixels of horizontal drag per tool-size unit for shift-drag resizing. */
export const GNUMARUS_SIZE_DRAG_PX_PER_UNIT = 20;

/** Canvas-limits outline: neutral edges with an origin accent (top/left). */
export const CANVAS_BORDER_NEUTRAL = 0x808080;
export const CANVAS_BORDER_ACCENT = 0x4fc3f7;

/** Clamp a view minimum-zoom fraction (0.01..1, default 0.01). */
function normalizeViewMinZoom(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0.01, value)) : 0.01;
}

function checkerHexToVec(hex: string): THREE.Vector3 {
  const parsed = parseHexColor(hex) ?? { r: 199, g: 199, b: 199, a: 255 };
  return new THREE.Vector3(parsed.r / 255, parsed.g / 255, parsed.b / 255);
}

export class GnumarusWebGlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GnumarusWebGlError";
  }
}

function isWebGl2Context(gl: WebGLRenderingContext | WebGL2RenderingContext): gl is WebGL2RenderingContext {
  return typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext;
}

/** Camera direction for an orbit view (unit vector, y-up). */
function modelViewDirection(azimuth: number, elevation: number): THREE.Vector3 {
  const az = (normalizeModelAzimuth(azimuth) * Math.PI) / 180;
  const el = (Math.min(89, Math.max(-89, elevation)) * Math.PI) / 180;
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
}

/** Fixed field of view in degrees for 3D model renders and orbit math. */
const MODEL_ORBIT_FOV_DEG = 40;

/** Wrap an azimuth in degrees into [0, 360). */
function normalizeModelAzimuth(azimuth: number): number {
  if (!Number.isFinite(azimuth)) {
    return 0;
  }
  return ((azimuth % 360) + 360) % 360;
}

/** Stable cache key for a model view (rounded to avoid float churn). */
function modelViewKey(view: GnumarusModel3dView, lighting: GnumarusModelLighting): string {
  const rounded = (value: number): number => Math.round(value * 1000) / 1000;
  return `${lighting}:${rounded(view.azimuth)}:${rounded(view.elevation)}:${rounded(view.distance)}:${rounded(view.panX)}:${rounded(view.panY)}`;
}

/** Pending orbit gesture: uncommitted view edits for one model. */
interface GnumarusModelOrbit {
  modelId: string;
  view: GnumarusModel3dView;
}

/** Boot project side override: finite integers >= 1 win, otherwise the preset. */
function sanitizeInitialProjectSide(value: number | undefined, preset: number): number {
  if (value === undefined || !Number.isFinite(value)) {
    return preset;
  }
  return Math.max(1, Math.floor(value));
}

export class GnumarusCanvasEngine {
  private container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.OrthographicCamera;
  private readonly sharedGeometry: THREE.PlaneGeometry;
  private readonly backgroundMaterial: THREE.ShaderMaterial;
  private readonly backgroundPlane: THREE.Mesh;
  private readonly resizeObserver: ResizeObserver;
  private layers: GnumarusLayer[] = [];
  private activeLayerId = "";
  private layerCounter = 1;
  private textures = new Map<string, GnumarusTextureEntry>();
  private contents = new Map<string, GnumarusCellContent>();
  private cells = new Map<string, string>();
  /** Rich-text entries by id (inline in project.json, never files). */
  private texts = new Map<string, { id: string; name: string; document: GnumarusTextDocument }>();
  /** Raster cache by text id: rendered at 2x layout pixels, invalidated on edit. */
  private textRasters = new Map<string, { buffer: Uint8ClampedArray; width: number; height: number; html: string }>();
  private textCounter = 1;
  private textNameCounter = 1;
  /** Vector graphic entries by id (source SVG strings). */
  private svgs = new Map<string, GnumarusSvgEntry>();
  /** Raster cache by vector id, decoded asynchronously from the SVG source. */
  private svgRasters = new Map<string, { buffer: Uint8ClampedArray; width: number; height: number; svg: string }>();
  /** Vector ids with a decode already in flight (never awaited, refresh on arrival). */
  private svgPending = new Set<string>();
  private svgCounter = 1;
  private svgNameCounter = 1;
  /** 3D model entries by id (source bytes + orbit view, decoded on demand). */
  private models3d = new Map<
    string,
    { id: string; name: string; ext: string; bytes: Uint8Array; view: GnumarusModel3dView; lighting: GnumarusModelLighting }
  >();
  /** Raster cache by model id (512px offscreen renders, keyed by orbit view). */
  private modelRasters = new Map<string, { buffer: Uint8ClampedArray; width: number; height: number; key: string }>();
  /** Pending orbit gesture (uncommitted model view edits), if any. */
  private modelOrbit: GnumarusModelOrbit | null = null;
  /** Active fly-camera pose (transient free-flight view, never persisted). */
  private flycam: { modelId: string; yawDeg: number; pitchDeg: number; x: number; y: number; z: number } | null = null;
  /** Active fly-camera look drag (client-pixel anchor), if any. */
  private flyLookDrag: { x: number; y: number } | null = null;
  /** Fly-camera movement keys currently held (by KeyboardEvent.code). */
  private readonly flyHeld = new Set<string>();
  /** Pending hold-to-move frame while fly keys are held, if any. */
  private flyHoldRaf: number | null = null;
  /** Timestamp of the last hold-to-move frame, in milliseconds. */
  private flyHoldLastMs = 0;
  /** Model ids with a decode already in flight. */
  private modelPending = new Set<string>();
  private modelCounter = 1;
  private modelNameCounter = 1;
  /** Default shading stamped onto newly imported models (rendering-only). */
  private modelLighting: GnumarusModelLighting = DEFAULT_STORAGE_SETTINGS.modelLighting;

  /** Default 3D model shading mode for new imports and tool use. */
  getModelLighting(): GnumarusModelLighting {
    return this.modelLighting;
  }

  /**
   * Set the default 3D model shading mode. Only affects models imported
   * afterwards or touched by the model transform / fly camera tools, which
   * stamp the default onto the model they render; already-imported models
   * keep rendering exactly as before.
   */
  setModelLighting(mode: GnumarusModelLighting): void {
    if (mode !== "lit" && mode !== "unlit") {
      return;
    }
    this.modelLighting = mode;
  }
  /** Tilemap entries by id (tileset + grid placements). */
  private tilemaps = new Map<string, GnumarusTilemapEntry>();
  /** Raster cache by tilemap id (project-sized, keyed by content revision). */
  private tileRasters = new Map<string, { buffer: Uint8ClampedArray; width: number; height: number; key: string }>();
  private tilemapCounter = 1;
  private tilemapNameCounter = 1;
  /** Bumps on every pixel mutation; tile raster cache keys include it. */
  private pixelsVersion = 0;
  /** Tile-brush tool state (session-only). */
  private tileBrush: {
    tilesetId: string | null;
    tx: number;
    ty: number;
    flipH: boolean;
    flipV: boolean;
    rot: GnumarusTileRotation;
    stageW: number;
    stageH: number;
  } = { tilesetId: null, tx: 0, ty: 0, flipH: false, flipV: false, rot: 0, stageW: 16, stageH: 16 };
  /** Active tile-brush stroke (drag paint), or null outside one. */
  private tileDrag: {
    tilemapId: string;
    button: 0 | 2;
    before: GnumarusTilePlacement[];
    lastCell: { x: number; y: number };
    painted: Set<string>;
  } | null = null;
  /** Last stamped tile cell (line/rect anchor), with its tilemap. */
  private tileAnchor: { tilemapId: string; x: number; y: number } | null = null;
  /** Modifier snapshot for the tile line/rect rubber preview. */
  private tileModShift = false;
  private tileModCtrl = false;
  /** Shared offscreen renderer for 3D model thumbnails (lazy). */
  private modelRenderer: THREE.WebGLRenderer | null = null;
  private frameCount = 1;
  private currentFrame = 0;
  private frameDurations = new Map<number, number>();
  private defaultFrameDuration = GNUMARUS_DEFAULT_FRAME_DURATION_SEC;
  private frameNames: string[] = [defaultFrameName(0)];
  private namedAnimations: GnumarusNamedAnimation[] = [];
  private activeAnimationName: string | null = null;
  /** Named frame regions (arbitrary crops of composited frames), insertion-ordered. */
  private regions = new Map<string, GnumarusRegion>();
  private regionCounter = 1;
  /** Painting assistants (canvas-space guides), insertion-ordered, frame-independent. */
  private assistants = new Map<string, GnumarusAssistant>();
  private assistantCounter = 1;
  /** Assistant picked for editing (session selection, never persisted). */
  private activeAssistantId: string | null = null;
  /** Assistant kind created by the next drag with the assistants tool. */
  private assistantType: GnumarusAssistantType = "ruler";
  /** Global magnet: paint strokes snap to visible snapping assistants. */
  private magnetEnabled = true;
  /** Stroke origin in project space, latched on the first snapped dab (vanishing-point lock). */
  private strokeStartProject: { x: number; y: number } | null = null;
  /** Pinned vanishing point per two-point assistant id (anti-flicker for the stroke). */
  private assistantRayLock = new Map<string, { x: number; y: number }>();
  private frameNameCounter = 2;
  private contentCounter = 1;
  private textureCounter = 1;
  private textureNameCounter = 1;
  private imageWidth: number;
  private imageHeight: number;
  private zoom: number;
  private panX = 0;
  private panY = 0;
  private rotation = 0;
  private rotationStepDeg = DEFAULT_ROTATION_SETTINGS.stepDeg;
  private flipX = false;
  private flipY = false;
  private tool: GnumarusCanvasTool = "brush";
  /**
   * Edit lock (set by the shell): while true, every mutating engine entry
   * point — canvas paint/gesture paths, keyboard commits, and all public
   * mutating methods — silently no-ops (or reports editsLocked for direct
   * canvas input). View, navigation, tool and brush settings stay live.
   */
  private editsLocked = false;

  /** Grayscale preview mode: pure view filter, never baked into textures. */
  private grayscaleMode: GnumarusGrayscaleMode = "none";

  /** Lock or unlock project edits (the shell mirrors playback state here). */
  setEditsLocked(locked: boolean): void {
    this.editsLocked = locked === true;
  }

  /** Whether the grayscale preview is active (edits, frames and playback stay off). */
  isGrayscaleActive(): boolean {
    return this.grayscaleMode !== "none";
  }

  /** Shader selector value for the current grayscale mode (0 = none). */
  private grayscaleUniformValue(): number {
    return this.grayscaleMode === "luma" ? 1 : this.grayscaleMode === "linear" ? 2 : this.grayscaleMode === "cielab" ? 3 : 0;
  }

  /** Switch the grayscale preview, syncing every layer-shader material. */
  setGrayscaleMode(mode: GnumarusGrayscaleMode): void {
    this.grayscaleMode = mode;
    const value = this.grayscaleUniformValue();
    for (const layer of this.layers) {
      this.setGrayscaleUniform(layer.material, value);
    }
    for (const ghost of this.onionPlanes) {
      this.setGrayscaleUniform(ghost.mesh.material as THREE.ShaderMaterial, value);
    }
    if (this.floatingMaterial !== null) {
      this.setGrayscaleUniform(this.floatingMaterial, value);
    }
    if (this.shapePreview !== null) {
      this.setGrayscaleUniform(this.shapePreview.material, value);
    }
    this.render();
  }

  /** Point one layer-shader material at a grayscale selector value. */
  private setGrayscaleUniform(material: THREE.ShaderMaterial, value: number): void {
    const existing = material.uniforms["uGrayscale"] as { value: number } | undefined;
    if (existing === undefined) {
      material.uniforms["uGrayscale"] = { value };
    } else {
      existing.value = value;
    }
  }

  /** Whether project edits are currently locked (toasts explain the block). */
  private denyEditsLocked(): boolean {
    if (this.grayscaleMode !== "none") {
      this.onNotice?.("edits-grayscale");
      return true;
    }
    if (!this.editsLocked) {
      return false;
    }
    this.onNotice?.("edits-locked");
    return true;
  }

  /**
   * Content-edit guard for uneditable layers: pixel/text/vector/3D/tilemap
   * edits, transforms, resizes, merges and clipboard writes are denied when
   * the target layer is not effectively visible (own flag or an ancestor
   * hides it) or carries the edit lock (which keeps rendering, unlike
   * hiding). Layer administration (select, rename, reorder, opacity,
   * delete, visibility/lock toggles) stays allowed. Toasts via onNotice
   * (`edits-hidden-layer` for hidden targets, `edits-locked-layer` for
   * locked ones).
   */
  private denyEditIfLayerNotEditable(id: string): boolean {
    if (this.isLayerLocked(id)) {
      this.onNotice?.("edits-locked-layer");
      return true;
    }
    if (this.isLayerEffectivelyVisible(id)) {
      return false;
    }
    this.onNotice?.("edits-hidden-layer");
    return true;
  }

  /** Own edit-lock flag (renders normally; unknown ids are unlocked). */
  isLayerLocked(id: string): boolean {
    return this.findLayer(id)?.locked ?? false;
  }

  /**
   * True when a texture is referenced only by uneditable layers. Shared
   * textures with at least one visible, unlocked referencing layer stay
   * editable; unreferenced textures are unaffected.
   */
  private isTextureNotEditableFromEdits(textureId: string): boolean {
    let referenced = false;
    for (const [key, contentId] of this.cells) {
      const content = this.contents.get(contentId);
      if (content?.textureId !== textureId) {
        continue;
      }
      referenced = true;
      const separator = key.lastIndexOf("\n");
      const layerId = separator < 0 ? key : key.slice(0, separator);
      if (this.isLayerEffectivelyVisible(layerId) && !this.isLayerLocked(layerId)) {
        return false;
      }
    }
    return referenced;
  }

  private denyEditIfTextureNotEditable(textureId: string): boolean {
    if (!this.isTextureNotEditableFromEdits(textureId)) {
      return false;
    }
    // Blocked by locks (some referencing layer still renders) reports the
    // lock; fully hidden textures keep the hidden-layer message.
    let anyVisible = false;
    for (const [key, contentId] of this.cells) {
      if (this.contents.get(contentId)?.textureId !== textureId) {
        continue;
      }
      const separator = key.lastIndexOf("\n");
      const layerId = separator < 0 ? key : key.slice(0, separator);
      if (this.isLayerEffectivelyVisible(layerId)) {
        anyVisible = true;
        break;
      }
    }
    this.onNotice?.(anyVisible ? "edits-locked-layer" : "edits-hidden-layer");
    return true;
  }
  /** Previous tool while Ctrl temporarily holds the eyedropper, or null. */
  private toolBeforeEyedropper: GnumarusCanvasTool | null = null;
  private tempEyedropper = false;
  private rotating = false;
  private lastPointerAngle: number | null = null;
  private loupeZooming = false;
  private loupeAnchor: { x: number; y: number } | null = null;
  private transforming = false;
  private transformStart: { clientX: number; clientY: number; x: number; y: number } | null = null;
  private transformRotating = false;
  private transformLastAngle: number | null = null;
  private color: GnumarusRgba = { r: 0, g: 0, b: 0, a: 255 };
  private blendMode: GnumarusBlendMode = "normal";
  private blendBeforeEraser: GnumarusBlendMode = "normal";
  private accumulate = true;
  private brushSize = 1;
  /** Minimum brush size: pen pressure interpolates min→max, otherwise max paints. */
  private brushSizeMin = 1;
  /** Ceiling for brush/line/curve sizes (brush setting, default 512, up to 2048). */
  private maxBrushSize = DEFAULT_BRUSH_SETTINGS.maxBrushSize;
  private brushShape: GnumarusBrushShape = "circle";
  /** Fixed dab rotation in degrees (-180..180); line and rotated square pixel stamps. */
  private brushAngle = 0;
  /** Pixel tip ("tip") or captured selection ("selection") as the dab source. */
  private brushSource: GnumarusBrushSource = "tip";
  /** How a captured selection brush paints: stamped, or pattern-anchored. */
  private selectionBrushMode: GnumarusSelectionBrushMode = "stamp";
  /** Captured selection content used when the brush source is "selection". */
  private selectionBrush: GnumarusSelectionBrush | null = null;
  /** Home origin (layer pixels) of the captured selection brush. */
  private selectionBrushOrigin: { x: number; y: number } = { x: 0, y: 0 };
  /** Stroke-start dab (layer pixels), anchoring "destination" patterns. */
  private strokeAnchor: { x: number; y: number } | null = null;
  private brushTipKind: GnumarusBrushTipKind = "pixel";
  private brushHardness = DEFAULT_BRUSH_HARDNESS;
  private brushSpacing = DEFAULT_BRUSH_SPACING;
  private brushFlow = DEFAULT_BRUSH_FLOW;
  private pressureSizeCurve: GnumarusPressureCurve = "linear";
  private pressureAlphaCurve: GnumarusPressureCurve = "linear";
  private paintFuzzy = DEFAULT_PAINT_FUZZY;
  private paintGrainStrength = DEFAULT_PAINT_GRAIN_STRENGTH;
  private paintGrainScale = DEFAULT_PAINT_GRAIN_SCALE;
  private paintSeed = 1;
  /**
   * Pixel-art brush dynamics: spray density (1 = solid, lower keeps a
   * deterministic subset of pixels), ordered-dither toggle (Bayer-4x4 gate
   * on the effective alpha, painted pixels stay fully opaque), and palette
   * shading (each painted pixel steps through `shadingPalette` in order).
   */
  private pixelSprayDensity = 1;
  private brushDither = false;
  private brushColorMode: GnumarusBrushColorMode = "solid";
  private shadingPalette: GnumarusRgba[] = [];
  /** Palette-shading step direction (forward toward the end, backward toward the start). */
  private shadeDirection: GnumarusShadeDirection = "forward";
  /** Per-stroke salt so spray patterns vary between strokes, deterministically. */
  private strokeSalt = 0;
  private strokeTiltMag = 0;
  private strokeVelocity = 0;
  private velocityOverride: number | null = null;
  private tiltSizeAmount = DEFAULT_PAINT_DYNAMICS_AMOUNT;
  private speedFadeAmount = DEFAULT_PAINT_DYNAMICS_AMOUNT;
  private smudgeRate = DEFAULT_PAINT_SMUDGE_RATE;
  private smudgeWet = DEFAULT_PAINT_SMUDGE_WET;
  private tipAngleMode: GnumarusTipAngleMode = "none";
  private strokeDabAngle = 0;
  private strokeLastMoveT = 0;
  private strokeLastMovePos: { x: number; y: number } | null = null;
  private symmetryMode: GnumarusSymmetryMode = "off";
  /** Mirror point in active-layer pixels (default: layer center). */
  private symmetryCenter: { x: number; y: number } = { x: 0, y: 0 };
  /** Symmetry guide lines (vertical/horizontal mirror axes). */
  private readonly symmetryLines: THREE.LineSegments[] = [];
  /** Draggable symmetry axis handles (SVG overlay, container coords). */
  private readonly symmetryHandles: Array<{ id: GnumarusSymmetryHandleId; circle: SVGCircleElement }> = [];
  private readonly symmetrySvg: SVGSVGElement;
  /** Active symmetry handle drag, or null. */
  private symmetryDrag: { id: GnumarusSymmetryHandleId } | null = null;
  /** Whether the symmetry overlay was visible the last time it synced. */
  private symmetryOverlayVisible = false;
  private wrapMode: GnumarusWrapMode = "off";
  /** Ghost planes showing wrapped copies of the active layer (max 8). */
  private readonly wrapTiles: THREE.Mesh[] = [];
  /** Last background plane size in project pixels (test hook). */
  private backgroundPlaneSize: { width: number; height: number } = { width: 64, height: 64 };
  private airbrushRate = DEFAULT_AIRBRUSH_RATE;
  private airbrushTimer: number | null = null;
  private airbrushCarry = 0;
  private airbrushLastT = 0;
  private airbrushAt: { x: number; y: number } | null = null;
  /** True while a stroke render is queued for the next animation frame. */
  private strokeRenderScheduled = false;
  private paintTipImage: GnumarusPaintTipImage | null = null;
  private paintDualTip: GnumarusPaintTipImage | null = null;
  private paintDualScale = DEFAULT_PAINT_DUAL_SCALE;
  private paintDualStrength = DEFAULT_PAINT_DUAL_STRENGTH;
  /** Fractional spacing leftover since the previous paint dab. */
  private strokeDabCarry = 0;
  /** Paint dab counter within the current stroke (for deterministic jitter). */
  private strokeDabIndex = 0;
  /** First segment of the stroke stamps the origin dab. */
  private strokePaintStart = true;
  private pressureResponse: GnumarusPressureResponse = "none";
  private strokePressure = 1;
  /** Master switch for pen pressure (editor bar checkbox, on by default). */
  private pressureSensitivity = true;
  private brushAntialias = false;
  private brushPixelPerfect = false;
  private readonly brushPixelPerfectStroke = new GnumarusPixelPerfectStroke();
  private stabilizerMode: GnumarusStabilizerMode = GNUMARUS_DEFAULT_STABILIZER_MODE;
  private ropeLength = GNUMARUS_DEFAULT_ROPE_LENGTH;
  private followStrength = GNUMARUS_DEFAULT_FOLLOW_STRENGTH;
  private stabilizerPos: { x: number; y: number } | null = null;
  private stabilizerTarget: { x: number; y: number } | null = null;
  private followLoopId: number | null = null;
  private lineAnchor: { x: number; y: number; clientX: number; clientY: number } | null = null;
  private curvePhase: "idle" | "dragging" | "awaitC1" | "awaitC2" = "idle";
  /** Outline/fill width for the shape paint tools (always the max; no pressure). */
  private shapeWidth = 1;
  /** Filled interiors for rectangle/ellipse/polygon (false draws outlines). */
  private shapeFilled = false;
  /** Anti-aliased shape outlines. */
  private shapeAntialias = false;
  /** Gradient falloff mode. */
  private gradientMode: GnumarusGradientMode = "linear";
  /** Ordered Bayer dithering for gradients (pixel-art fades). */
  private gradientDither = false;
  /** Active rect/ellipse/gradient drag in cell image pixels (floats), or null. */
  private shapeDrag: { tool: "rectangle" | "ellipseShape" | "gradient"; x0: number; y0: number; x1: number; y1: number } | null = null;
  /** Active polygon vertices in cell image pixels (floats), or null. */
  private shapePolygon: Array<{ x: number; y: number }> | null = null;
  /** Active crop-box drag in cell image pixels (floats), or null. */
  private cropDrag: { x0: number; y0: number; x1: number; y1: number } | null = null;
  /** Persistent grow-or-crop box in cell image pixels (floats), or null. */
  private growBox: { x0: number; y0: number; x1: number; y1: number } | null = null;
  /** Active grow-box border drag, or a fresh box drag ("new"). */
  private growDrag: {
    edge: GnumarusGrowBoxHandle | "new";
    orig: { x0: number; y0: number; x1: number; y1: number } | null;
  } | null = null;
  /** Last grow-box hover handle for the canvas cursor ("" = default). */
  private growHoverCursor = "";
  /** Shared dab size for the retouch tools (no pressure response). */
  private retouchSize = 8;
  /** Shading dab mode. */
  private shadeMode: GnumarusShadeMode = "lighten";
  /** Shading strength 0..1. */
  private shadeAmount = 0.2;
  /** Blur dab mode (blur or unsharp sharpen). */
  private blurMode: GnumarusBlurMode = "blur";
  /** Recolor similarity threshold 0..100 (0 = exact match). */
  private recolorTolerance = 30;
  /** Clone source anchor (layer + cell pixel), kept until reselected. */
  private cloneSource: { layerId: string; x: number; y: number } | null = null;
  /** Onion skinning: ghost neighbor frames over the canvas. */
  private onionEnabled = false;
  private onionPast = 1;
  private onionFuture = 1;
  private onionTint = true;
  /** Ghost planes (past blue / future red), project-sized. */
  private onionPlanes: Array<{ mesh: THREE.Mesh; texture: THREE.DataTexture | null; scratch: Uint8ClampedArray | null }> = [];
  /** Stroke-start dab center for aligned clone offsets. */
  private retouchStart: { x: number; y: number } | null = null;
  /** Live raster preview of the pending shape/line/curve/gradient gesture. */
  private shapePreview: {
    width: number;
    height: number;
    buffer: Uint8ClampedArray;
    zeros: Uint8ClampedArray;
    texture: THREE.DataTexture;
    material: THREE.ShaderMaterial;
    mesh: THREE.Mesh;
    blending: number;
  } | null = null;
  /** Cache key of the last painted preview (avoids re-rasterizing). */
  private shapePreviewKey: string | null = null;
  private curveP0: { x: number; y: number; clientX: number; clientY: number } | null = null;
  private curveP3: { x: number; y: number; clientX: number; clientY: number } | null = null;
  private curveC1: { x: number; y: number; clientX: number; clientY: number } | null = null;
  private curveDragCurrent: { x: number; y: number; clientX: number; clientY: number } | null = null;
  private lastMouseClient: { x: number; y: number } | null = null;
  private readonly previewTip: HTMLDivElement;
  /** Eraser glyph riding above the brush-size preview while blend is eraser. */
  private readonly eraserBadge: HTMLDivElement;
  /** Tile-brush cursor preview (tile image, positioned over the target grid cell). */
  private readonly tileTip: HTMLDivElement;
  private readonly tileTipImage: HTMLImageElement;
  /** Cache key of the tile preview image (avoids re-encoding unchanged picks). */
  private tileTipKey = "";
  /** Clone-source crosshair marker for the clone tool. */
  private readonly cloneTip: HTMLDivElement;
  private readonly previewStabilizer: HTMLDivElement;
  private readonly previewSvg: SVGSVGElement;
  /** Live drag outline for the crop tool (the rectangle crop box). */
  private readonly previewShapeRect: SVGPolygonElement;
  /** Rubber-band ellipse for the ellipse selection tool. */
  private readonly previewSelectEllipse: SVGEllipseElement;
  /** Freehand path preview for the lasso selection tool. */
  private readonly previewLasso: SVGPathElement;
  private readonly previewHandleA: SVGLineElement;
  private readonly previewHandleB: SVGLineElement;
  private readonly previewStabilizerLine: SVGLineElement;
  private readonly previewSelectWhite: SVGPolygonElement;
  private readonly previewSelectBlack: SVGPolygonElement;
  /** Marching ants tracing the true masked boundary (non-rect selections). */
  private readonly previewSelectMaskWhite: SVGPathElement;
  private readonly previewSelectMaskBlack: SVGPathElement;
  /** Rubber preview of the armed tile line/rectangle (one rect per cell). */
  private readonly previewTileRubber: SVGGElement;
  private readonly selectionHandles: Array<{ id: GnumarusSelectionHandleId; group: SVGGElement }> = [];
  /** Resize handles of a pending rect/ellipse selection (own overlay svg). */
  /** Last hover cursor set for the pending-resize border band (avoids DOM churn). */
  private pendingHoverCursor = "";
  /** Active pending-resize drag (float image pixels at grab time), or null. */
  private pendingResizeDrag: {
    id: GnumarusPendingResizeHandleId;
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  } | null = null;
  /** 3D gizmo ring halves (front solid, back dashed) per rotation axis. */
  private readonly rot3dRings: Record<"x" | "y" | "z", { front: SVGPathElement; back: SVGPathElement }>;
  /** 3D gizmo visible axis lines per rotation axis. */
  private readonly rot3dAxes: Record<"x" | "y" | "z", SVGLineElement>;
  private readonly previewMarkers: SVGCircleElement[];
  /** Grow-or-crop corner handles (screen-space squares over the box). */
  private readonly previewGrowHandles: SVGCircleElement[];
  /** Region overlay rectangles (one pooled rect per displayed region). */
  private readonly previewRegionRects: SVGPolygonElement[] = [];
  /** Region corner dots (four pooled circles per displayed region). */
  private readonly previewRegionCorners: SVGCircleElement[] = [];
  /** Assistant guide polylines (one pooled path per displayed assistant). */
  private readonly previewAssistantGuides: SVGPathElement[] = [];
  /** Assistant handle dots (pooled circles, only with the assistants tool). */
  private readonly previewAssistantHandles: SVGCircleElement[] = [];
  /** Floating region-name editor layer (HTML inputs above the canvas). */
  private readonly regionOverlay: HTMLDivElement;
  private readonly regionInputs = new Map<string, { wrap: HTMLDivElement; input: HTMLInputElement; del: HTMLButtonElement }>();
  /** In-progress region draw on the current frame (frame pixels), or null. */
  private regionDraw: { frame: number; x0: number; y0: number; x1: number; y1: number } | null = null;
  /** Active region resize/move gesture, or null. */
  private regionGesture: {
    id: string;
    edge: GnumarusGrowBoxHandle | "move";
    orig: GnumarusRegion;
    downX: number;
    downY: number;
  } | null = null;
  /** In-progress assistant draw (project pixels), or null. */
  private assistantDraw: { type: GnumarusAssistantType; x0: number; y0: number; x1: number; y1: number } | null = null;
  /** Active assistant handle-drag/move gesture, or null. */
  private assistantGesture: {
    id: string;
    handle: number | null;
    orig: GnumarusAssistant;
    beforeAll: GnumarusAssistant[];
    downX: number;
    downY: number;
  } | null = null;
  /** Last region hover cursor (avoids DOM churn). */
  private regionHoverCursor = "";
  private drawing = false;
  private panning = false;
  private spaceDown = false;
  /** User shortcut overrides (keyboard part only; pushed by the shell). */
  private shortcutOverrides: Record<string, GnumarusShortcutKeyboard> = {};
  /** Ids with conflicting shortcuts (disabled until changed). */
  private shortcutConflicts = new Set<string>();
  /** Held main keys for drag-gesture matching (lowercased key or code). */
  private shortcutHeldKeys = new Set<string>();
  /** Shift+Left-drag tool-size gesture state (brush/line/curve only). */
  private sizeDrag: { tool: GnumarusSizedTool; startClientX: number; startSize: number } | null = null;
  private strokeBase: Uint8ClampedArray | null = null;
  private strokeLayerId: string | null = null;
  /** Shared 1x1 white mask texture (bound when a layer has no mask). */
  private whiteMaskTexture: THREE.DataTexture | null = null;
  /** Parents whose combined mask texture needs a recompute before drawing. */
  private maskRefreshQueued = new Set<string>();
  /** Coverage mask for non-accumulating brush strokes (union semantics). */
  private strokeMask: Uint8Array | null = null;
  private readonly history = new GnumarusHistory(100);
  /** True while history.undo()/redo() applies entries (materialization then records nothing). */
  private applyingHistory = false;
  /** Lazy history payloads: entry -> remaining file loads (absent = fully in RAM). */
  private historyPendingLoads = new Map<GnumarusHistoryEntry, GnumarusMaterializedLoad[]>();
  /** Reads one persisted history file (project dir); null = no lazy source. */
  private historyFileReader: ((path: string) => Promise<Uint8Array | null>) | null = null;
  /** Cell content/texture materialized by the latest edit, flushed into history with its own entry. */
  private pendingContentCreation: GnumarusAddedContentSnapshot | null = null;
  private lastPixel: { x: number; y: number } | null = null;
  private cursor: { x: number; y: number } | null = null;
  /** Floating selection cut out of a cell texture (null when none exists). */
  private floating: GnumarusFloatingSelection | null = null;
  /** Active rectangular-selection drag in cell image pixels, or null. */
  private rectDrag: { x0: number; y0: number; x1: number; y1: number } | null = null;
  /** Active ellipse-selection drag in cell image pixels, or null. */
  private ellipseDrag: { x0: number; y0: number; x1: number; y1: number } | null = null;
  /** Active freehand lasso path in cell image pixels (floats), or null. */
  private lassoPath: Array<{ x: number; y: number }> | null = null;
  /** Active polygonal lasso vertices in cell image pixels (floats), or null. */
  private polyLassoPath: Array<{ x: number; y: number }> | null = null;
  /** Color-selection similarity threshold 0..100 (0 = exact match). */
  private colorThreshold = 10;
  /** Color selection matches only the contiguous region when true. */
  private colorContiguous = true;
  /** Boundary gap size (pixels) the bucket fill bridges instead of leaking through. */
  private fillGapSize = 0;
  /** Active destructive-transform move (grab offset from the selection center). */
  private moveDrag: { grabDX: number; grabDY: number } | null = null;
  /** Active 3D model orbit/pan drag (button + last client position), if any. */
  private modelDrag: { button: 0 | 2; x: number; y: number } | null = null;
  /** Active corner/edge resize gesture. */
  private resizeDrag: {
    anchorBufferX: number;
    anchorBufferY: number;
    anchorHomeX: number;
    anchorHomeY: number;
    grabLocalX: number;
    grabLocalY: number;
    startScaleX: number;
    startScaleY: number;
    axis: "both" | "x" | "y";
    placement: GnumarusSelectionPlacement;
  } | null = null;
  /** Active rotate gesture (screen-space angles). */
  private rotateDrag: { startRotation: number; grabAngle: number; centerX: number; centerY: number } | null = null;
  /** Active skew gesture (centered shear, opposite edge mirrors). */
  private skewDrag: {
    axis: "x" | "y";
    sign: 1 | -1;
    startSkew: number;
    grabClientX: number;
    grabClientY: number;
    dirX: number;
    dirY: number;
    extent: number;
  } | null = null;
  /** Pending center-anchor tap (click without drag resets the transform). */
  private centerTap: { startClientX: number; startClientY: number; grabDX: number; grabDY: number } | null = null;
  /** Pending flip-anchor tap (click without drag toggles the mirror flag). */
  private flipTap: { axis: "x" | "y"; startClientX: number; startClientY: number } | null = null;
  /** Active non-destructive layer resize (opposite anchor fixed in project space). */
  private layerResizeDrag: {
    layerId: string;
    anchorImgX: number;
    anchorImgY: number;
    anchorProjectX: number;
    anchorProjectY: number;
    grabLocalX: number;
    grabLocalY: number;
    startScaleX: number;
    startScaleY: number;
    axis: "both" | "x" | "y";
    snapshot: GnumarusLayerTransform;
  } | null = null;
  /** Active non-destructive layer rotate (screen-space angle about the layer center). */
  private layerRotateDrag: {
    layerId: string;
    startRotation: number;
    grabAngle: number;
    centerX: number;
    centerY: number;
  } | null = null;
  /** Active non-destructive layer skew (centered shear, center fixed). */
  private layerSkewDrag: {
    layerId: string;
    axis: "x" | "y";
    sign: 1 | -1;
    startSkew: number;
    grabClientX: number;
    grabClientY: number;
    dirX: number;
    dirY: number;
    extent: number;
    snapshot: GnumarusLayerTransform;
  } | null = null;
  /** Pending non-destructive center tap (click resets, drag moves the layer). */
  private layerCenterTap: { layerId: string; startClientX: number; startClientY: number } | null = null;
  /** Pending non-destructive flip tap (click toggles the mirror flag). */
  private layerFlipTap: { layerId: string; axis: "x" | "y"; startClientX: number; startClientY: number } | null = null;
  /**
   * Open non-destructive transform session (one drag = one undo step).
   * The `before` snapshot is captured lazily on the first mutation so
   * empty cells materialize with the correct identity baseline.
   */
  private transformHistorySession: {
    layerId: string;
    frame: number;
    contentId: string | null;
    before: GnumarusLayerTransform | null;
  } | null = null;
  /**
   * Open destructive selection transform session (one drag = one undo
   * step). The `before` placement is captured at begin time; the floating
   * object identity is pinned so a replaced floating discards the session.
   */
  private floatingTransformHistorySession: {
    floating: GnumarusFloatingSelection;
    before: GnumarusFloatingPlacement;
  } | null = null;
  /** Active 3D trackball drag (screen-space sphere around the gizmo center). */
  private trackballDrag: {
    /** "layer" (non-destructive) or "floating" (destructive) target. */
    target: "layer" | "floating";
    layerId: string;
    startRotationX: number;
    startRotationY: number;
    grabClientX: number;
    grabClientY: number;
    /** Screen radius of the gizmo sphere in CSS pixels. */
    radiusPx: number;
  } | null = null;
  /** Pending 3D center tap (click resets the tool rotations, drag trackballs). */
  private rot3dCenterTap: {
    target: "layer" | "floating";
    layerId: string;
    startClientX: number;
    startClientY: number;
    radiusPx: number;
  } | null = null;
  /** Active single-axis 3D rotation (tangent projection along the ring). */
  private axisDrag: {
    target: "layer" | "floating";
    layerId: string;
    axis: "x" | "y" | "z";
    startAngle: number;
    startPhi: number;
    phi: number;
    lastClientX: number;
    lastClientY: number;
    sphereR: number;
    project: (ox: number, oy: number, oz: number) => { x: number; y: number; front: boolean };
  } | null = null;
  private floatingPlane: THREE.Mesh | null = null;
  private floatingPlaneFor: GnumarusFloatingSelection | null = null;
  private floatingMaterial: THREE.ShaderMaterial | null = null;
  private floatingTexture: THREE.DataTexture | null = null;
  private disposed = false;
  private checkerMode: GnumarusCheckerMode;
  private checkerSizeX: number;
  private checkerSizeY: number;
  private checkerColorA: string;
  private checkerColorB: string;
  private readonly checkerColorAVec: THREE.Vector3;
  private readonly checkerColorBVec: THREE.Vector3;
  private backgroundMode: GnumarusBackgroundMode;
  private backgroundColor: string;
  private readonly backgroundColorVec: THREE.Vector3;
  private gridMinZoom: number;
  private viewMinZoom = 0.01;
  private gridOpacityPercent: number;
  private readonly gridMaterial: THREE.ShaderMaterial;
  private readonly gridPlane: THREE.Mesh;
  private readonly axisXMaterial: THREE.LineBasicMaterial;
  private readonly axisXLine: THREE.LineSegments;
  private readonly axisYMaterial: THREE.LineBasicMaterial;
  private readonly axisYLine: THREE.LineSegments;
  private readonly borderMaterial: THREE.LineBasicMaterial;
  private readonly borderLine: THREE.LineSegments;
  /** Permanent canvas-limits outline (neutral rect + accent top/left edges marking the origin). */
  private readonly canvasBorderMaterial: THREE.LineBasicMaterial;
  private readonly canvasBorderLine: THREE.LineSegments;
  private readonly onStats: (stats: GnumarusEngineStats) => void;
  private readonly onPixelsChanged: () => void;
  private readonly onToolChanged: ((tool: GnumarusCanvasTool) => void) | undefined;
  private readonly onLayersChanged: (() => void) | undefined;
  private readonly onToolSizeChanged: ((kind: GnumarusToolSizeKind, size: number) => void) | undefined;
  private readonly onEyedropperPick: ((hex: string) => void) | undefined;
  private readonly onOpenColorPicker: ((clientX: number, clientY: number) => void) | undefined;
  private readonly onTransformChanged: (() => void) | undefined;
  private readonly onTextEditRequested:
    | ((info: { layerId: string; frame: number; contentId: string; textId: string }) => void)
    | undefined;
  private readonly onNotice: ((kind: "text-paint-blocked" | "vector-paint-blocked" | "model3d-paint-blocked" | "tilemap-paint-blocked" | "tile-rot-needs-square" | "model3d-needs-cell" | "region-name-taken" | "region-name-empty" | "edits-locked" | "edits-grayscale" | "edits-hidden-layer" | "edits-locked-layer") => void) | undefined;
  private readonly onTileBrushOutcome:
    | ((outcome: "placed" | "erased" | "no-tileset" | "occupied" | "nothing") => void)
    | undefined;
  private readonly onLineArmed: (() => void) | undefined;
  private readonly onCropOutcome:
    | ((outcome: "cropped" | "unchanged" | "outside" | "empty", width: number, height: number) => void)
    | undefined;

  constructor(container: HTMLElement, options: GnumarusEngineOptions) {
    this.container = container;
    this.onStats = options.onStats;
    this.onPixelsChanged = options.onPixelsChanged;
    this.onToolChanged = options.onToolChanged;
    this.onLayersChanged = options.onLayersChanged;
    this.onToolSizeChanged = options.onToolSizeChanged;
    this.onEyedropperPick = options.onEyedropperPick;
    this.onOpenColorPicker = options.onOpenColorPicker;
    this.onTransformChanged = options.onTransformChanged;
    this.onTextEditRequested = options.onTextEditRequested;
    this.onNotice = options.onNotice;
    this.onCropOutcome = options.onCropOutcome;
    this.onTileBrushOutcome = options.onTileBrushOutcome;
    this.onLineArmed = options.onLineArmed;
    const initialChecker = options.checker ?? DEFAULT_CHECKER_SETTINGS;
    this.checkerMode = initialChecker.mode;
    this.checkerSizeX = clampCheckerSize(initialChecker.sizeX);
    this.checkerSizeY = clampCheckerSize(initialChecker.sizeY);
    this.checkerColorA = initialChecker.colorA;
    this.checkerColorB = initialChecker.colorB;
    this.checkerColorAVec = checkerHexToVec(initialChecker.colorA);
    this.checkerColorBVec = checkerHexToVec(initialChecker.colorB);
    const initialBackground = options.background ?? DEFAULT_BACKGROUND_SETTINGS;
    this.backgroundMode = initialBackground.mode === "solid" ? "solid" : "checkerboard";
    this.backgroundColor = initialBackground.color;
    this.backgroundColorVec = checkerHexToVec(initialBackground.color);
    this.gridMinZoom = clampGridMinZoom(options.gridMinZoom ?? DEFAULT_GRID_SETTINGS.minZoom);
    this.gridOpacityPercent = clampGridOpacityPercent(
      options.gridOpacityPercent ?? DEFAULT_GRID_SETTINGS.opacityPercent,
    );
    this.viewMinZoom = normalizeViewMinZoom(options.viewMinZoom ?? 0.01);
    // Fresh projects start from the default new-project preset, so opening
    // the app already applies it (dimensions included); empty cells track
    // these dims in syncLayerRender, so both must come from the preset.
    const initial = applyNewProjectPreset(DEFAULT_NEW_PROJECT_PRESET);
    // A mobile boot may override the size with the physical screen pixels
    // instead (also reflected in the initial layer below and in every
    // empty-cell sync, which all track these project dims).
    this.imageWidth = sanitizeInitialProjectSide(options.initialProjectSize?.width, initial?.width ?? 64);
    this.imageHeight = sanitizeInitialProjectSide(options.initialProjectSize?.height, initial?.height ?? 64);
    this.zoom = 8;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: true,
        powerPreference: "high-performance",
        preserveDrawingBuffer: false,
      });
    } catch {
      throw new GnumarusWebGlError("WebGL2 is unavailable in this browser.");
    }
    const gl = renderer.getContext();
    if (!isWebGl2Context(gl)) {
      renderer.dispose();
      throw new GnumarusWebGlError("WebGL2 is unavailable in this browser.");
    }
    this.renderer = renderer;
    this.renderer.setClearColor(0x333333, 1);
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.renderer.domElement.style.touchAction = "none";
    container.appendChild(this.renderer.domElement);
    this.previewTip = document.createElement("div");
    this.previewTip.setAttribute("data-testid", "brush-preview");
    this.previewTip.style.position = "absolute";
    this.previewTip.style.pointerEvents = "none";
    this.previewTip.style.display = "none";
    this.previewTip.style.border = "1px solid #ffffff";
    this.previewTip.style.boxShadow = "0 0 0 1px #000000";
    this.previewTip.style.boxSizing = "border-box";
    this.previewTip.style.zIndex = "5";
    container.appendChild(this.previewTip);
    this.eraserBadge = document.createElement("div");
    this.eraserBadge.setAttribute("data-testid", "brush-eraser-badge");
    this.eraserBadge.setAttribute("aria-hidden", "true");
    this.eraserBadge.style.position = "absolute";
    this.eraserBadge.style.left = "50%";
    this.eraserBadge.style.bottom = "100%";
    this.eraserBadge.style.transform = "translateX(-50%)";
    this.eraserBadge.style.marginBottom = "5px";
    this.eraserBadge.style.width = "18px";
    this.eraserBadge.style.height = "18px";
    this.eraserBadge.style.pointerEvents = "none";
    this.eraserBadge.style.display = "none";
    this.eraserBadge.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24">' +
      '<g transform="rotate(45 12 12)">' +
      '<rect x="3" y="9" width="18" height="7" rx="1.5" fill="#f4f4f4" stroke="#111111"/>' +
      '<rect x="3" y="9" width="6" height="7" fill="#e08fa0"/>' +
      "</g></svg>";
    this.previewTip.appendChild(this.eraserBadge);
    this.tileTip = document.createElement("div");
    this.tileTip.setAttribute("data-testid", "tile-preview");
    this.tileTip.style.position = "absolute";
    this.tileTip.style.pointerEvents = "none";
    this.tileTip.style.display = "none";
    this.tileTip.style.boxSizing = "border-box";
    this.tileTip.style.zIndex = "5";
    this.tileTipImage = document.createElement("img");
    this.tileTipImage.style.display = "block";
    this.tileTipImage.style.width = "100%";
    this.tileTipImage.style.height = "100%";
    this.tileTipImage.style.imageRendering = "pixelated";
    this.tileTip.appendChild(this.tileTipImage);
    container.appendChild(this.tileTip);
    this.cloneTip = document.createElement("div");
    this.cloneTip.setAttribute("data-testid", "clone-source");
    this.cloneTip.style.position = "absolute";
    this.cloneTip.style.pointerEvents = "none";
    this.cloneTip.style.display = "none";
    this.cloneTip.style.width = "13px";
    this.cloneTip.style.height = "13px";
    this.cloneTip.style.marginLeft = "-7px";
    this.cloneTip.style.marginTop = "-7px";
    this.cloneTip.style.border = "1px dashed #ffffff";
    this.cloneTip.style.boxShadow = "0 0 0 1px #000000";
    this.cloneTip.style.borderRadius = "50%";
    this.cloneTip.style.zIndex = "6";
    container.appendChild(this.cloneTip);
    this.previewStabilizer = document.createElement("div");
    this.previewStabilizer.setAttribute("data-testid", "stabilizer-preview");
    this.previewStabilizer.style.position = "absolute";
    this.previewStabilizer.style.pointerEvents = "none";
    this.previewStabilizer.style.display = "none";
    this.previewStabilizer.style.width = "10px";
    this.previewStabilizer.style.height = "10px";
    this.previewStabilizer.style.border = "2px solid #00e5ff";
    this.previewStabilizer.style.borderRadius = "50%";
    this.previewStabilizer.style.boxShadow = "0 0 0 1px #000000";
    this.previewStabilizer.style.boxSizing = "border-box";
    this.previewStabilizer.style.zIndex = "7";
    container.appendChild(this.previewStabilizer);
    this.previewSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    this.previewSvg.setAttribute("data-testid", "line-preview");
    this.previewSvg.style.position = "absolute";
    this.previewSvg.style.inset = "0";
    this.previewSvg.style.width = "100%";
    this.previewSvg.style.height = "100%";
    this.previewSvg.style.pointerEvents = "none";
    this.previewSvg.style.display = "none";
    this.previewSvg.style.zIndex = "6";
    // Clip to the canvas box: every child is positioned in canvas-relative
    // pixels, so anything past the edge (zoomed-in selection borders,
    // rotated quads, grow boxes) must not paint over the cell matrix,
    // the menus or the sidebars.
    this.previewSvg.style.overflow = "hidden";
    this.previewShapeRect = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
    this.previewShapeRect.setAttribute("data-testid", "box-preview");
    this.previewShapeRect.setAttribute("fill", "none");
    this.previewShapeRect.setAttribute("opacity", "0.9");
    this.previewSvg.appendChild(this.previewShapeRect);
    this.previewSelectEllipse = document.createElementNS("http://www.w3.org/2000/svg", "ellipse");
    this.previewSelectEllipse.setAttribute("data-testid", "ellipse-preview");
    this.previewSelectEllipse.setAttribute("fill", "none");
    this.previewSelectEllipse.setAttribute("stroke", "#ffffff");
    this.previewSelectEllipse.setAttribute("stroke-width", "1.5");
    this.previewSelectEllipse.setAttribute("stroke-dasharray", "6 4");
    this.previewSelectEllipse.setAttribute("opacity", "0.9");
    this.previewSelectEllipse.style.display = "none";
    this.previewSvg.appendChild(this.previewSelectEllipse);
    this.previewLasso = document.createElementNS("http://www.w3.org/2000/svg", "path");
    this.previewLasso.setAttribute("data-testid", "lasso-preview");
    this.previewLasso.setAttribute("fill", "none");
    this.previewLasso.setAttribute("stroke", "#ffffff");
    this.previewLasso.setAttribute("stroke-width", "1.5");
    this.previewLasso.setAttribute("stroke-dasharray", "6 4");
    this.previewLasso.setAttribute("opacity", "0.9");
    this.previewLasso.style.display = "none";
    this.previewSvg.appendChild(this.previewLasso);
    const makeHandle = (testId: string): SVGLineElement => {
      const handle = document.createElementNS("http://www.w3.org/2000/svg", "line");
      handle.setAttribute("data-testid", testId);
      handle.setAttribute("stroke", "#ffffff");
      handle.setAttribute("stroke-width", "1");
      handle.setAttribute("opacity", "0.85");
      this.previewSvg.appendChild(handle);
      return handle;
    };
    this.previewHandleA = makeHandle("curve-handle-a");
    this.previewHandleB = makeHandle("curve-handle-b");
    this.previewStabilizerLine = document.createElementNS("http://www.w3.org/2000/svg", "line");
    this.previewStabilizerLine.setAttribute("data-testid", "stabilizer-rope");
    this.previewStabilizerLine.setAttribute("stroke", "#00e5ff");
    this.previewStabilizerLine.setAttribute("stroke-width", "1");
    this.previewStabilizerLine.setAttribute("stroke-dasharray", "4 3");
    this.previewStabilizerLine.setAttribute("opacity", "0.9");
    this.previewStabilizerLine.style.display = "none";
    this.previewSvg.appendChild(this.previewStabilizerLine);
    const makeSelectionAnts = (testId: string | null, stroke: string, dashOffset: string): SVGPolygonElement => {
      const polygon = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
      if (testId !== null) {
        polygon.setAttribute("data-testid", testId);
      }
      polygon.setAttribute("fill", "none");
      polygon.setAttribute("stroke", stroke);
      polygon.setAttribute("stroke-width", "1.5");
      polygon.setAttribute("stroke-dasharray", "6 4");
      polygon.setAttribute("opacity", "0.95");
      const march = document.createElementNS("http://www.w3.org/2000/svg", "animate");
      march.setAttribute("attributeName", "stroke-dashoffset");
      march.setAttribute("from", "0");
      march.setAttribute("to", dashOffset);
      march.setAttribute("dur", "1s");
      march.setAttribute("repeatCount", "indefinite");
      polygon.appendChild(march);
      polygon.style.display = "none";
      this.previewSvg.appendChild(polygon);
      return polygon;
    };
    this.previewSelectWhite = makeSelectionAnts("selection-rect", "#ffffff", "-20");
    this.previewSelectBlack = makeSelectionAnts(null, "#000000", "-10");
    const makeSelectionAntsPath = (testId: string | null, stroke: string, dashOffset: string): SVGPathElement => {
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      if (testId !== null) {
        path.setAttribute("data-testid", testId);
      }
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", stroke);
      path.setAttribute("stroke-width", "1.5");
      path.setAttribute("stroke-dasharray", "6 4");
      path.setAttribute("opacity", "0.95");
      const march = document.createElementNS("http://www.w3.org/2000/svg", "animate");
      march.setAttribute("attributeName", "stroke-dashoffset");
      march.setAttribute("from", "0");
      march.setAttribute("to", dashOffset);
      march.setAttribute("dur", "1s");
      march.setAttribute("repeatCount", "indefinite");
      path.appendChild(march);
      path.style.display = "none";
      this.previewSvg.appendChild(path);
      return path;
    };
    this.previewSelectMaskWhite = makeSelectionAntsPath("selection-mask", "#ffffff", "-20");
    this.previewSelectMaskBlack = makeSelectionAntsPath(null, "#000000", "-10");
    this.previewTileRubber = document.createElementNS("http://www.w3.org/2000/svg", "g");
    this.previewTileRubber.setAttribute("data-testid", "tile-rubber");
    this.previewTileRubber.style.display = "none";
    this.previewTileRubber.style.pointerEvents = "none";
    this.previewSvg.appendChild(this.previewTileRubber);
    const svgNamespace = "http://www.w3.org/2000/svg";
    const appendShape = (group: SVGGElement, tag: string, attributes: Record<string, string>): SVGElement => {
      const shape = document.createElementNS(svgNamespace, tag) as SVGElement;
      for (const [name, value] of Object.entries(attributes)) {
        shape.setAttribute(name, value);
      }
      group.appendChild(shape);
      return shape;
    };
    const underlay = { fill: "none", stroke: "#000000", "stroke-width": "4", opacity: "0.9" };
    const overlay = { fill: "none", stroke: "#ffffff", "stroke-width": "2", opacity: "0.95" };
    const solidWhite = { fill: "#ffffff", stroke: "#000000", "stroke-width": "1", opacity: "0.95" };
    const makeHandleGroup = (id: GnumarusSelectionHandleId): SVGGElement => {
      const group = document.createElementNS(svgNamespace, "g") as SVGGElement;
      group.setAttribute("data-testid", "pp-handle");
      group.setAttribute("data-handle", id);
      group.style.display = "none";
      group.style.pointerEvents = "none";
      this.previewSvg.appendChild(group);
      this.selectionHandles.push({ id, group });
      return group;
    };
    const resizeIds: GnumarusSelectionHandleId[] = [
      "resize-nw",
      "resize-ne",
      "resize-se",
      "resize-sw",
      "resize-n",
      "resize-s",
      "resize-e",
      "resize-w",
    ];
    for (const id of resizeIds) {
      const group = makeHandleGroup(id);
      appendShape(group, "rect", { x: "-4", y: "-4", width: "8", height: "8", ...solidWhite });
    }
    const rotateIds: GnumarusSelectionHandleId[] = ["rotate-nw", "rotate-ne", "rotate-se", "rotate-sw"];
    for (const id of rotateIds) {
      const group = makeHandleGroup(id);
      appendShape(group, "path", { d: "M -7 0 A 7 7 0 0 1 0 -7", ...underlay });
      appendShape(group, "path", { d: "M -7 0 A 7 7 0 0 1 0 -7", ...overlay });
      appendShape(group, "polygon", { points: "-7,-4 -11,1 -3,1", ...solidWhite });
      appendShape(group, "polygon", { points: "1,-7 -4,-11 -4,-3", ...solidWhite });
    }
    const skewIds: GnumarusSelectionHandleId[] = ["skew-n", "skew-s", "skew-e", "skew-w"];
    for (const id of skewIds) {
      const group = makeHandleGroup(id);
      appendShape(group, "line", { x1: "-7", y1: "0", x2: "7", y2: "0", ...underlay });
      appendShape(group, "line", { x1: "-7", y1: "0", x2: "7", y2: "0", ...overlay });
      appendShape(group, "polygon", { points: "-11,0 -5,-3 -5,3", ...solidWhite });
      appendShape(group, "polygon", { points: "11,0 5,-3 5,3", ...solidWhite });
    }
    // Flip anchors reuse the skew double-arrow icons: horizontal for the
    // flipX pair (above/below center), vertical for the flipY pair.
    const flipIds: GnumarusSelectionHandleId[] = ["flip-n", "flip-s", "flip-e", "flip-w"];
    for (const id of flipIds) {
      const group = makeHandleGroup(id);
      appendShape(group, "line", { x1: "-7", y1: "0", x2: "7", y2: "0", ...underlay });
      appendShape(group, "line", { x1: "-7", y1: "0", x2: "7", y2: "0", ...overlay });
      appendShape(group, "polygon", { points: "-11,0 -5,-3 -5,3", ...solidWhite });
      appendShape(group, "polygon", { points: "11,0 5,-3 5,3", ...solidWhite });
    }
    const centerGroup = makeHandleGroup("center");
    appendShape(centerGroup, "circle", { cx: "0", cy: "0", r: "6.5", ...underlay });
    appendShape(centerGroup, "circle", { cx: "0", cy: "0", r: "6.5", ...overlay });
    appendShape(centerGroup, "polygon", { points: "0,-9.5 -3.5,-4 3.5,-4", ...solidWhite });
    // 3D rotation gizmo: RGB rings (solid front, dashed back), visible axis
    // lines and colored single-axis handles. Shown only by the 3D tools.
    const rot3dColor: Record<"x" | "y" | "z", string> = { x: "#ff0000", y: "#00ff00", z: "#0000ff" };
    const makeRing = (axis: "x" | "y" | "z", front: boolean): SVGPathElement => {
      const path = document.createElementNS(svgNamespace, "path") as SVGPathElement;
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", rot3dColor[axis]);
      path.setAttribute("stroke-width", "2.5");
      path.setAttribute("opacity", front ? "0.95" : "0.45");
      if (!front) {
        path.setAttribute("stroke-dasharray", "5 4");
      }
      path.style.display = "none";
      path.style.pointerEvents = "none";
      this.previewSvg.appendChild(path);
      return path;
    };
    this.rot3dRings = {
      x: { front: makeRing("x", true), back: makeRing("x", false) },
      y: { front: makeRing("y", true), back: makeRing("y", false) },
      z: { front: makeRing("z", true), back: makeRing("z", false) },
    };
    const makeGizmoAxis = (axis: "x" | "y" | "z"): SVGLineElement => {
      const line = document.createElementNS(svgNamespace, "line") as SVGLineElement;
      line.setAttribute("stroke", rot3dColor[axis]);
      line.setAttribute("stroke-width", "2");
      line.setAttribute("opacity", "0.9");
      line.style.display = "none";
      line.style.pointerEvents = "none";
      this.previewSvg.appendChild(line);
      return line;
    };
    this.rot3dAxes = { x: makeGizmoAxis("x"), y: makeGizmoAxis("y"), z: makeGizmoAxis("z") };
    const rot3dIds: GnumarusSelectionHandleId[] = ["rot3d-x", "rot3d-y", "rot3d-z"];
    for (const id of rot3dIds) {
      const group = makeHandleGroup(id);
      const axis = id.slice(-1) as "x" | "y" | "z";
      appendShape(group, "circle", {
        cx: "0",
        cy: "0",
        r: "6",
        fill: rot3dColor[axis],
        stroke: "#000000",
        "stroke-width": "1.5",
        opacity: "0.95",
      });
    }
    this.previewMarkers = [];
    for (let i = 0; i < 4; i += 1) {
      const marker = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      marker.setAttribute("data-testid", `curve-point-${i}`);
      marker.setAttribute("r", "3.5");
      marker.setAttribute("fill", "#ffffff");
      marker.setAttribute("stroke", "#000000");
      marker.setAttribute("stroke-width", "1");
      marker.setAttribute("opacity", "0.95");
      this.previewSvg.appendChild(marker);
      this.previewMarkers.push(marker);
    }
    this.previewGrowHandles = [];
    for (let i = 0; i < 4; i += 1) {
      const handle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      handle.setAttribute("data-testid", `growcrop-corner-${i}`);
      handle.setAttribute("r", "4.5");
      handle.setAttribute("fill", "#ffffff");
      handle.setAttribute("stroke", "#000000");
      handle.setAttribute("stroke-width", "1.5");
      handle.setAttribute("opacity", "0.95");
      handle.style.display = "none";
      this.previewSvg.appendChild(handle);
      this.previewGrowHandles.push(handle);
    }
    container.appendChild(this.previewSvg);

    this.regionOverlay = document.createElement("div");
    this.regionOverlay.setAttribute("data-testid", "region-overlay");
    this.regionOverlay.style.position = "absolute";
    this.regionOverlay.style.inset = "0";
    this.regionOverlay.style.pointerEvents = "none";
    this.regionOverlay.style.display = "none";
    this.regionOverlay.style.zIndex = "7";
    this.regionOverlay.style.overflow = "hidden";
    container.appendChild(this.regionOverlay);

    this.symmetrySvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    this.symmetrySvg.style.position = "absolute";
    this.symmetrySvg.style.inset = "0";
    this.symmetrySvg.style.width = "100%";
    this.symmetrySvg.style.height = "100%";
    this.symmetrySvg.style.pointerEvents = "none";
    this.symmetrySvg.style.zIndex = "7";
    this.symmetrySvg.style.overflow = "visible";
    container.appendChild(this.symmetrySvg);
    (["sym-x-min", "sym-x-max", "sym-y-min", "sym-y-max", "sym-center"] as const).forEach((id) => {
      const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle") as SVGCircleElement;
      circle.setAttribute("data-testid", "symmetry-handle");
      circle.setAttribute("data-handle", id);
      const isCenter = id === "sym-center";
      // The intersection handle stays highly transparent so it never hides
      // the crossing guides; it drags both axes at once.
      circle.setAttribute("r", isCenter ? "8" : "7");
      circle.setAttribute("fill", "#ffffff");
      circle.setAttribute("fill-opacity", isCenter ? "0.25" : "1");
      circle.setAttribute("stroke", "#00ccff");
      circle.setAttribute("stroke-opacity", isCenter ? "0.7" : "1");
      circle.setAttribute("stroke-width", "2");
      circle.style.display = "none";
      circle.style.pointerEvents = "auto";
      circle.style.cursor =
        id === "sym-center" ? "move" : id === "sym-x-min" || id === "sym-x-max" ? "ew-resize" : "ns-resize";
      circle.addEventListener("pointerdown", (event: PointerEvent) => {
        this.beginSymmetryDrag(event, id);
      });
      this.symmetrySvg.appendChild(circle);
      this.symmetryHandles.push({ id, circle });
    });



    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
    this.camera.position.set(0, 0, 1);
    this.camera.lookAt(0, 0, 0);

    this.sharedGeometry = new THREE.PlaneGeometry(1, 1);
    this.backgroundMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uImageW: { value: this.imageWidth },
        uImageH: { value: this.imageHeight },
        uMode: { value: this.backgroundMode === "solid" ? 2 : this.checkerMode === "screen" ? 1 : 0 },
        uSizeX: { value: this.checkerSizeX },
        uSizeY: { value: this.checkerSizeY },
        uPixelRatio: { value: 1 },
        uColorA: { value: this.checkerColorAVec },
        uColorB: { value: this.checkerColorBVec },
        uSolidColor: { value: this.backgroundColorVec },
      },
      vertexShader: LAYER_VERTEX_SHADER,
      fragmentShader: CHECKER_FRAGMENT_SHADER,
      side: THREE.DoubleSide,
    });
    this.backgroundPlane = new THREE.Mesh(this.sharedGeometry, this.backgroundMaterial);
    this.backgroundPlane.matrixAutoUpdate = false;
    this.backgroundPlane.renderOrder = -1;
    this.scene.add(this.backgroundPlane);
    for (let i = 0; i < 8; i += 1) {
      const tile = new THREE.Mesh(this.sharedGeometry, this.backgroundMaterial);
      tile.matrixAutoUpdate = false;
      tile.frustumCulled = false;
      tile.visible = false;
      tile.renderOrder = -1;
      this.scene.add(tile);
      this.wrapTiles.push(tile);
    }
    this.gridMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uLayerW: { value: 64 },
        uLayerH: { value: 64 },
        uOpacity: { value: 1 },
      },
      vertexShader: LAYER_VERTEX_SHADER,
      fragmentShader: GRID_FRAGMENT_SHADER,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    this.gridPlane = new THREE.Mesh(this.sharedGeometry, this.gridMaterial);
    this.gridPlane.matrixAutoUpdate = false;
    this.gridPlane.renderOrder = 1000;
    this.gridPlane.visible = false;
    this.scene.add(this.gridPlane);
    for (let ghost = 0; ghost < 2; ghost += 1) {
      const blank = new THREE.DataTexture(new Uint8ClampedArray(4), 1, 1);
      blank.magFilter = THREE.NearestFilter;
      blank.minFilter = THREE.NearestFilter;
      blank.generateMipmaps = false;
      blank.flipY = true;
      blank.needsUpdate = true;
      const material = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: blank },
          uOpacity: { value: 1 },
          uGrayscale: { value: this.grayscaleUniformValue() },
        },
        vertexShader: LAYER_VERTEX_SHADER,
        fragmentShader: LAYER_FRAGMENT_SHADER,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.sharedGeometry, material);
      mesh.matrixAutoUpdate = false;
      mesh.renderOrder = 900 + ghost;
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.onionPlanes.push({ mesh, texture: null, scratch: null });
    }
    const makeAxisLine = (color: number): { material: THREE.LineBasicMaterial; line: THREE.LineSegments } => {
      const material = new THREE.LineBasicMaterial({ color, transparent: true, depthWrite: false });
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(18), 3));
      const line = new THREE.LineSegments(geometry, material);
      line.frustumCulled = false;
      line.renderOrder = 1001;
      line.visible = false;
      this.scene.add(line);
      return { material, line };
    };
    const axisX = makeAxisLine(0xff0000);
    this.axisXMaterial = axisX.material;
    this.axisXLine = axisX.line;
    const axisY = makeAxisLine(0x00ff00);
    this.axisYMaterial = axisY.material;
    this.axisYLine = axisY.line;
    const border = makeAxisLine(0xff00ff);
    this.borderMaterial = border.material;
    this.borderLine = border.line;
    // Canvas limits: one LineSegments with per-vertex colors (top/left
    // edges carry the origin accent, right/bottom stay neutral), so the
    // whole outline is a single draw call of 4 segments.
    const canvasBorderMaterial = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
    const canvasBorderGeometry = new THREE.BufferGeometry();
    canvasBorderGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(24), 3));
    const canvasBorderColors = new THREE.BufferAttribute(new Float32Array(24), 3);
    const setCornerColor = (index: number, hex: number): void => {
      canvasBorderColors.setXYZ(index, ((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
    };
    // Segment order: top, left (accent) then right, bottom (neutral).
    const cornerColors = [CANVAS_BORDER_ACCENT, CANVAS_BORDER_ACCENT, CANVAS_BORDER_ACCENT, CANVAS_BORDER_ACCENT, CANVAS_BORDER_NEUTRAL, CANVAS_BORDER_NEUTRAL, CANVAS_BORDER_NEUTRAL, CANVAS_BORDER_NEUTRAL];
    for (let i = 0; i < cornerColors.length; i += 1) {
      setCornerColor(i, cornerColors[i] as number);
    }
    canvasBorderColors.needsUpdate = true;
    canvasBorderGeometry.setAttribute("color", canvasBorderColors);
    const canvasBorderLine = new THREE.LineSegments(canvasBorderGeometry, canvasBorderMaterial);
    canvasBorderLine.frustumCulled = false;
    canvasBorderLine.renderOrder = 1001;
    canvasBorderLine.visible = false;
    this.scene.add(canvasBorderLine);
    this.canvasBorderMaterial = canvasBorderMaterial;
    this.canvasBorderLine = canvasBorderLine;
    for (let i = 0; i < 2; i += 1) {
      const material = new THREE.LineBasicMaterial({ color: 0x00ccff, transparent: true, depthWrite: false });
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
      const line = new THREE.LineSegments(geometry, material);
      line.frustumCulled = false;
      line.renderOrder = 1002;
      line.visible = false;
      this.scene.add(line);
      this.symmetryLines.push(line);
    }
    // Fresh projects start from the default new-project preset, so opening
    // the app already applies it (dimensions included). A mobile boot may
    // override the size with the physical screen pixels instead.
    const initialWidth = sanitizeInitialProjectSide(options.initialProjectSize?.width, initial?.width ?? 64);
    const initialHeight = sanitizeInitialProjectSide(options.initialProjectSize?.height, initial?.height ?? 64);
    const first = this.createLayerInternal("layer0", "L1", true, 1, createPixelBuffer(initialWidth, initialHeight), initialWidth, initialHeight, {
      ...IDENTITY_LAYER_TRANSFORM,
    });
    this.layers.push(first);
    this.activeLayerId = first.id;
    this.layerCounter = 1;
    this.textureNameCounter = 1;
    this.frameCount = 1;
    this.currentFrame = 0;
    this.frameNames = [defaultFrameName(0)];
    this.frameNameCounter = 2;
    this.contentCounter = 1;
    this.textureCounter = 1;
    this.textCounter = 1;
    this.textNameCounter = 1;
    this.texts.clear();
    this.textRasters.clear();
    this.svgCounter = 1;
    this.svgNameCounter = 1;
    this.svgs.clear();
    this.svgRasters.clear();
    this.svgPending.clear();
    this.modelCounter = 1;
    this.modelNameCounter = 1;
    this.models3d.clear();
    this.modelRasters.clear();
    this.modelPending.clear();
    this.modelRenderer?.dispose();
    this.modelRenderer = null;
    this.tilemapCounter = 1;
    this.tilemapNameCounter = 1;
    this.tilemaps.clear();
    this.tileRasters.clear();
    this.resetSymmetryCenter();
    this.syncAllLayerRenders();

    this.resizeObserver = new ResizeObserver(() => this.layout());
    this.resizeObserver.observe(container);
    this.attachEvents();
    this.layout();
    this.resetView();
  }

  get size(): { width: number; height: number } {
    return { width: this.imageWidth, height: this.imageHeight };
  }

  get currentZoom(): number {
    return this.zoom;
  }

  get activeLayerPixels(): Uint8ClampedArray | null {
    return this.activeLayer()?.buffer ?? null;
  }

  private createLayerInternal(
    id: string,
    name: string,
    visible: boolean,
    opacity: number,
    buffer: Uint8ClampedArray,
    width: number,
    height: number,
    transform: GnumarusLayerTransform,
    lockedChannels: GnumarusChannelLock | undefined = undefined,
    blend: GnumarusLayerBlendMode = "normal",
    parentId: string | null = null,
    isMask = false,
    locked = false,
  ): GnumarusLayer {
    const texture = new THREE.DataTexture(buffer, width, height);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    texture.flipY = true;
    texture.needsUpdate = true;
    const clampedOpacity = Math.min(1, Math.max(0, opacity));
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: texture },
        uMaskMap: { value: this.sharedWhiteMaskTexture() },
        uOpacity: { value: clampedOpacity },
        uUseMask: { value: 0 },
        uGrayscale: { value: this.grayscaleUniformValue() },
      },
      vertexShader: LAYER_VERTEX_SHADER,
      fragmentShader: LAYER_FRAGMENT_SHADER,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    const plane = new THREE.Mesh(this.sharedGeometry, material);
    plane.matrixAutoUpdate = false;
    const stackIndex = this.layers.length;
    plane.renderOrder = stackIndex;
    plane.visible = visible;
    this.scene.add(plane);
    const parsedLock = lockedChannels === undefined ? { r: false, g: false, b: false, a: false } : parseChannelLock(lockedChannels);
    const parsedBlend = parseLayerBlendMode(blend);
    const created: GnumarusLayer = {
      id,
      name,
      visible,
      locked,
      opacity: clampedOpacity,
      blend: parsedBlend,
      width,
      height,
      transform: { ...transform },
      lockedChannels: parsedLock,
      parentId,
      isMask,
      buffer,
      texture,
      material,
      plane,
      renderTextureId: null,
      maskTexture: null,
    };
    this.applyLayerBlending(created);
    return created;
  }

  /** Shared 1x1 white texture bound when a layer has no mask (uUseMask = 0). */
  private sharedWhiteMaskTexture(): THREE.DataTexture {
    if (this.whiteMaskTexture === null) {
      const white = new Uint8ClampedArray([255, 255, 255, 255]);
      const texture = new THREE.DataTexture(white, 1, 1);
      texture.magFilter = THREE.NearestFilter;
      texture.minFilter = THREE.NearestFilter;
      texture.generateMipmaps = false;
      texture.flipY = true;
      texture.needsUpdate = true;
      this.whiteMaskTexture = texture;
    }
    return this.whiteMaskTexture;
  }

  private refreshLayerStacking(): void {
    for (let i = 0; i < this.layers.length; i += 1) {
      const layer = this.layers[i];
      if (layer === undefined) {
        continue;
      }
      layer.plane.renderOrder = i;
    }
    this.layoutSceneTransforms();
  }

  private findLayer(id: string): GnumarusLayer | null {
    for (const layer of this.layers) {
      if (layer.id === id) {
        return layer;
      }
    }
    return null;
  }

  private activeLayer(): GnumarusLayer | null {
    return this.findLayer(this.activeLayerId);
  }

  private historyTextureFor(id: string): { buffer: Uint8ClampedArray; width: number } | null {
    const entry = this.textures.get(id);
    if (entry !== undefined) {
      return { buffer: entry.buffer, width: entry.width };
    }
    // Layer ids own no textures anymore: fall back to the layer itself
    // (its buffer points at the current cell texture once synced).
    const layer = this.findLayer(id);
    if (layer === null) {
      return null;
    }
    return { buffer: layer.buffer, width: layer.width };
  }

  private resolveFrame(): Map<string, GnumarusResolvedCell> {
    return this.resolveFrameAt(this.currentFrame);
  }

  private resolveFrameAt(frame: number): Map<string, GnumarusResolvedCell> {
    const textures = new Map<string, { width: number; height: number; buffer: Uint8ClampedArray }>();
    for (const [id, entry] of this.textures) {
      textures.set(id, { width: entry.width, height: entry.height, buffer: entry.buffer });
    }
    const contents = new Map<string, { textureId: string | null; transform: GnumarusLayerTransform }>();
    for (const [id, content] of this.contents) {
      let textureId = content.textureId;
      if (content.textId !== null) {
        const raster = this.rasterizeText(content.textId);
        if (raster === null) {
          textureId = null;
        } else {
          const derivedId = `text:${content.textId}`;
          textures.set(derivedId, { width: raster.width, height: raster.height, buffer: raster.buffer });
          textureId = derivedId;
        }
      } else if (content.svgId !== null) {
        const raster = this.rasterizeSvg(content.svgId);
        if (raster === null) {
          this.ensureSvgRaster(content.svgId);
          textureId = null;
        } else {
          const derivedId = `svg:${content.svgId}`;
          textures.set(derivedId, { width: raster.width, height: raster.height, buffer: raster.buffer });
          textureId = derivedId;
        }
      } else if (content.model3dId !== null) {
        const raster = this.rasterizeModel3d(content.model3dId);
        if (raster === null) {
          this.ensureModelRaster(content.model3dId);
          textureId = null;
        } else {
          const derivedId = `model3d:${content.model3dId}`;
          textures.set(derivedId, { width: raster.width, height: raster.height, buffer: raster.buffer });
          textureId = derivedId;
        }
      } else if (content.tilemapId !== null) {
        const raster = this.rasterizeTilemap(content.tilemapId);
        if (raster === null) {
          textureId = null;
        } else {
          const derivedId = `tilemap:${content.tilemapId}`;
          textures.set(derivedId, { width: raster.width, height: raster.height, buffer: raster.buffer });
          textureId = derivedId;
        }
      }
      contents.set(id, { textureId, transform: content.transform });
    }
    const layerIds = this.layers.map((layer) => layer.id);
    const resolved = resolveAnimationFrame(layerIds, textures, contents, this.cells, frame);
    if (this.holdEmptyCells) {
      holdEmptyCellsForward(layerIds, textures, contents, this.cells, frame, resolved);
    }
    return resolved;
  }

  /** Whether empty cells render the layer's last non-empty content (keyframes). */
  private holdEmptyCells = true;

  /** Switch empty-cell rendering between holding and transparency. No history entry. */
  setEmptyCellHold(hold: boolean): void {
    if (this.holdEmptyCells === hold) {
      return;
    }
    this.holdEmptyCells = hold;
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.emitStats();
  }

  /**
   * Flatten inputs for an arbitrary frame without touching live render
   * state (buffer references are shared read-only). Null for bad frames.
   * Mask layers never render on their own (`visible: false`); their
   * content is attached to the masked parent's `masks` instead.
   */
  getFrameFlattenInputs(frame: number, includeHidden = false): Array<{
    width: number;
    height: number;
    buffer: Uint8ClampedArray;
    transform: GnumarusLayerTransform;
    visible: boolean;
    opacity: number;
    blend: GnumarusLayerBlendMode;
    masks: GnumarusMaskContribution[];
  }> | null {
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.frameCount) {
      return null;
    }
    const resolved = this.resolveFrameAt(frame);
    const parents = this.layerParentMap();
    return this.layers.map((layer) => {
      if (layer.isMask) {
        return {
          width: 0,
          height: 0,
          buffer: new Uint8ClampedArray(0),
          transform: { ...IDENTITY_LAYER_TRANSFORM },
          visible: false,
          opacity: layer.opacity,
          blend: layer.blend,
          masks: [],
        };
      }
      const cell = resolved.get(layer.id);
      if (cell === undefined || cell.buffer === null || cell.width < 1 || cell.height < 1) {
        return {
          width: 0,
          height: 0,
          buffer: new Uint8ClampedArray(0),
          transform: { ...IDENTITY_LAYER_TRANSFORM },
          visible: false,
          opacity: layer.opacity,
          blend: layer.blend,
          masks: [],
        };
      }
      return {
        width: cell.width,
        height: cell.height,
        buffer: cell.buffer,
        transform: { ...cell.transform },
        visible: includeHidden ? true : this.isLayerEffectivelyVisible(layer.id),
        opacity: layer.opacity,
        blend: layer.blend,
        masks: this.collectMaskInputs(layer.id, parents, resolved),
      };
    });
  }

  /**
   * Mask contributions of one layer at the current frame (for callers that
   * build flatten inputs manually, like the final preview).
   */
  getMaskFlattenInputs(layerId: string): GnumarusMaskContribution[] {
    return this.collectMaskInputs(layerId, this.layerParentMap(), this.resolveFrame());
  }

  private collectMaskInputs(
    layerId: string,
    parents: ReadonlyMap<string, string | null>,
    resolved: Map<string, GnumarusResolvedCell>,
  ): GnumarusMaskContribution[] {
    void parents;
    const out: GnumarusMaskContribution[] = [];
    for (const mask of this.layers) {
      if (!mask.isMask || mask.parentId !== layerId) {
        continue;
      }
      if (!this.isLayerEffectivelyVisible(mask.id)) {
        continue;
      }
      const cell = resolved.get(mask.id);
      if (cell === undefined || cell.textureId === null || cell.buffer === null) {
        continue;
      }
      if (!Number.isInteger(cell.width) || !Number.isInteger(cell.height) || cell.width < 1 || cell.height < 1) {
        continue;
      }
      out.push({
        width: cell.width,
        height: cell.height,
        buffer: cell.buffer,
        transform: { ...cell.transform },
        opacity: mask.opacity,
      });
    }
    return out;
  }

  /** Point one layer render at its current-frame cell (shared buffer refs, no copies). */
  private syncLayerRender(layer: GnumarusLayer): void {
    const resolved = this.resolveFrame().get(layer.id);
    if (resolved === undefined || resolved.textureId === null || resolved.buffer === null) {
      // Empty cell: keep project-sized working dims so every tool maps the
      // same way (painting materializes at exactly this size), keep tracking
      // the cell content transform, unpoint the render texture and hide the
      // plane.
      layer.width = this.imageWidth;
      layer.height = this.imageHeight;
      layer.transform = resolved === undefined ? { ...IDENTITY_LAYER_TRANSFORM } : { ...resolved.transform };
      layer.renderTextureId = null;
      layer.plane.visible = false;
      this.syncWrapTiles();
      return;
    }
    if (layer.isMask) {
      // Masks never render on their own planes; only buffer/dims/transform
      // tracking matters (sampling reads the mask cell content directly).
      layer.buffer = resolved.buffer;
      layer.width = resolved.width;
      layer.height = resolved.height;
      layer.transform = { ...resolved.transform };
      layer.renderTextureId = resolved.textureId;
      layer.plane.visible = false;
      this.syncWrapTiles();
      return;
    }
    const texId = resolved.textureId;
    const image = layer.texture.image;
    if (layer.renderTextureId !== texId || image.data !== resolved.buffer || image.width !== resolved.width || image.height !== resolved.height) {
      layer.texture.dispose();
      const texture = new THREE.DataTexture(resolved.buffer, resolved.width, resolved.height);
      texture.magFilter = THREE.NearestFilter;
      texture.minFilter = THREE.NearestFilter;
      texture.generateMipmaps = false;
      texture.flipY = true;
      texture.needsUpdate = true;
      layer.texture = texture;
      layer.material.uniforms["uMap"]!.value = texture;
    }
    layer.buffer = resolved.buffer;
    layer.width = resolved.width;
    layer.height = resolved.height;
    layer.transform = { ...resolved.transform };
    layer.renderTextureId = texId;
    layer.plane.visible = this.isLayerEffectivelyVisible(layer.id);
    this.syncWrapTiles();
  }

  private syncAllLayerRenders(): void {
    for (const layer of this.layers) {
      this.syncLayerRender(layer);
    }
    this.queueAllMaskRefreshes();
    this.flushMaskRefreshQueue();
    if (this.onionEnabled && !this.drawing) {
      this.refreshOnionSkins();
    }
  }

  private markTextureViewsDirty(textureId: string): void {
    for (const layer of this.layers) {
      if (layer.renderTextureId === textureId) {
        layer.texture.needsUpdate = true;
      }
    }
    // Painting a mask's content changes its parent's combined mask texture.
    // Targeted cell/content lookup (no full-frame resolve or rasterization):
    // painted textures are never async derived rasters.
    let needsMask = false;
    for (const layer of this.layers) {
      if (layer.isMask) {
        needsMask = true;
        break;
      }
    }
    if (!needsMask) {
      return;
    }
    const frame = this.currentFrame;
    for (const layer of this.layers) {
      if (!layer.isMask || layer.parentId === null) {
        continue;
      }
      const contentId = this.cells.get(animationCellKey(layer.id, frame)) ?? null;
      if (contentId === null) {
        continue;
      }
      if (this.contents.get(contentId)?.textureId === textureId) {
        this.queueMaskRefresh(layer.parentId);
      }
    }
  }

  private nextContentId(): string {
    return `content${this.contentCounter++}`;
  }

  private nextTextureId(): string {
    return `tex${this.textureCounter++}`;
  }

  private nextTextureName(): string {
    return `t${this.textureNameCounter++}`;
  }

  private contentDisplaySize(content: GnumarusCellContent): { width: number; height: number } {
    if (content.textId !== null) {
      const size = this.textRasterSize(content.textId);
      if (size === null) {
        return { width: 0, height: 0 };
      }
      return size;
    }
    if (content.svgId !== null) {
      const size = this.svgRasterSize(content.svgId);
      return size === null ? { width: 0, height: 0 } : size;
    }
    if (content.model3dId !== null) {
      const size = this.model3dRasterSize(content.model3dId);
      return size === null ? { width: 0, height: 0 } : size;
    }
    if (content.tilemapId !== null) {
      const size = this.tilemapRasterSize(content.tilemapId);
      return size === null ? { width: 0, height: 0 } : size;
    }
    if (content.textureId === null) {
      return { width: 0, height: 0 };
    }
    const tex = this.textures.get(content.textureId);
    if (tex === undefined) {
      return { width: 0, height: 0 };
    }
    return { width: tex.width, height: tex.height };
  }

  getFrameCount(): number {
    return this.frameCount;
  }

  getCurrentFrame(): number {
    return this.currentFrame;
  }

  setCurrentFrame(frame: number): boolean {
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.frameCount) {
      return false;
    }
    if (frame === this.currentFrame) {
      return false;
    }
    // Frame navigation stays off while the grayscale preview is up.
    if (this.grayscaleMode !== "none") {
      this.onNotice?.("edits-grayscale");
      return false;
    }
    this.currentFrame = frame;
    this.stabilizerPos = null;
    this.stabilizerTarget = null;
    this.stopFollowLoop();
    this.resetBrushPixelPerfect();
    this.growBox = null;
    this.growDrag = null;
    this.regionDraw = null;
    this.regionGesture = null;
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.emitStats();
    this.updateSelectionOverlay();
    this.updatePreviews();
    this.onLayersChanged?.();
    return true;
  }

  addFrame(): number {
    if (this.denyEditsLocked()) {
      return -1;
    }
    return this.insertFrame(this.frameCount);
  }

  /**
   * Insert an empty frame at position `at`, shifting that frame and later
   * ones up by one slot (cells, names and explicit durations follow). Selects the
   * new frame. Returns the new frame index, or -1 for invalid positions.
   */
  insertFrame(at: number): number {
    if (this.denyEditsLocked()) {
      return -1;
    }
    if (!Number.isInteger(at) || at < 0 || at > this.frameCount) {
      return -1;
    }
    const prevFrame = this.currentFrame;
    const name = `F${this.frameNameCounter++}`;
    this.cells = insertFrameCells(this.cells, at);
    this.frameDurations = insertFrameDurations(this.frameDurations, at);
    this.frameNames = insertFrameNames(this.frameNames, at, name);
    this.namedAnimations = mapNamedAnimationFrames(this.namedAnimations, (frame) =>
      frame >= at ? frame + 1 : frame,
    );
    for (const region of this.regions.values()) {
      if (region.frame >= at) {
        region.frame += 1;
      }
    }
    this.frameCount += 1;
    if (this.floating !== null && this.floating.frame >= at) {
      this.floating.frame += 1;
    }
    this.currentFrame = at;
    this.history.push({
      type: "addFrame",
      addFrame: { frame: at, name, frameCount: this.frameCount, prevFrame },
    });
    this.stabilizerPos = null;
    this.stabilizerTarget = null;
    this.stopFollowLoop();
    this.resetBrushPixelPerfect();
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.emitStats();
    this.updateSelectionOverlay();
    this.updatePreviews();
    this.onLayersChanged?.();
    return this.currentFrame;
  }

  /**
   * Move one frame left (-1) or right (+1), wrapping around the ends.
   * Selection follows the moved frame. Returns false for invalid frames
   * and single-frame projects.
   */
  moveFrame(frame: number, direction: 1 | -1): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.frameCount || this.frameCount <= 1) {
      return false;
    }
    const target = (frame + direction + this.frameCount) % this.frameCount;
    if (target === frame) {
      return false;
    }
    this.cells = swapFrameCells(this.cells, frame, target);
    this.frameDurations = swapFrameDurations(this.frameDurations, frame, target);
    this.frameNames = swapFrameNames(this.frameNames, frame, target);
    this.namedAnimations = mapNamedAnimationFrames(this.namedAnimations, (entry) =>
      entry === frame ? target : entry === target ? frame : entry,
    );
    for (const region of this.regions.values()) {
      if (region.frame === frame) {
        region.frame = target;
      } else if (region.frame === target) {
        region.frame = frame;
      }
    }
    if (this.floating !== null) {
      if (this.floating.frame === frame) {
        this.floating.frame = target;
      } else if (this.floating.frame === target) {
        this.floating.frame = frame;
      }
    }
    this.currentFrame = target;
    this.stabilizerPos = null;
    this.stabilizerTarget = null;
    this.stopFollowLoop();
    this.resetBrushPixelPerfect();
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.emitStats();
    this.updateSelectionOverlay();
    this.updatePreviews();
    this.onLayersChanged?.();
    return true;
  }

  removeFrame(frame: number): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (this.frameCount <= 1) {
      return false;
    }
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.frameCount) {
      return false;
    }
    const kept = new Map<string, string>();
    for (const [key, contentId] of this.cells) {
      const separator = key.lastIndexOf("\n");
      const layerId = key.slice(0, separator);
      const cellFrame = Number.parseInt(key.slice(separator + 1), 10);
      if (cellFrame === frame) {
        continue;
      }
      const target = cellFrame > frame ? cellFrame - 1 : cellFrame;
      kept.set(animationCellKey(layerId, target), contentId);
    }
    this.cells = kept;
    const keptDurations = new Map<number, number>();
    for (const [at, duration] of this.frameDurations) {
      if (at === frame) {
        continue;
      }
      keptDurations.set(at > frame ? at - 1 : at, duration);
    }
    this.frameDurations = keptDurations;
    this.frameNames = [...this.frameNames.slice(0, frame), ...this.frameNames.slice(frame + 1)];
    this.namedAnimations = mapNamedAnimationFrames(this.namedAnimations, (entry) =>
      entry === frame ? null : entry > frame ? entry - 1 : entry,
    );
    for (const [id, region] of this.regions) {
      if (region.frame === frame) {
        this.regions.delete(id);
      } else if (region.frame > frame) {
        region.frame -= 1;
      }
    }
    this.frameCount -= 1;
    if (this.floating !== null) {
      if (this.floating.frame === frame) {
        this.dropFloating();
      } else if (this.floating.frame > frame) {
        this.floating.frame -= 1;
      }
    }
    if (this.currentFrame > frame) {
      this.currentFrame -= 1;
    } else if (this.currentFrame >= this.frameCount) {
      this.currentFrame = this.frameCount - 1;
    }
    this.stabilizerPos = null;
    this.stabilizerTarget = null;
    this.stopFollowLoop();
    this.resetBrushPixelPerfect();
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.emitStats();
    this.updateSelectionOverlay();
    this.updatePreviews();
    this.onLayersChanged?.();
    return true;
  }

  /**
   * Remove several frames in one pass. Duplicate and out-of-range entries are
   * ignored. Returns the number of frames removed, or 0 when the set is empty
   * or would remove every frame (at least one frame always survives).
   */
  removeFrames(frames: readonly number[]): number {
    if (this.denyEditsLocked()) {
      return -1;
    }
    const unique = normalizeFrameSet(frames, this.frameCount);
    if (unique.length === 0 || unique.length >= this.frameCount) {
      return 0;
    }
    const removed = new Set(unique);
    this.cells = removeFramesCells(this.cells, unique);
    this.frameDurations = removeFramesDurations(this.frameDurations, unique);
    this.frameNames = removeFramesNames(this.frameNames, removed);
    this.namedAnimations = mapNamedAnimationFrames(this.namedAnimations, (entry) =>
      removed.has(entry) ? null : frameIndexAfterRemoval(entry, unique),
    );
    for (const [id, region] of this.regions) {
      if (removed.has(region.frame)) {
        this.regions.delete(id);
      } else {
        region.frame = frameIndexAfterRemoval(region.frame, unique);
      }
    }
    this.frameCount -= unique.length;
    if (this.floating !== null) {
      if (removed.has(this.floating.frame)) {
        this.dropFloating();
      } else {
        this.floating.frame = frameIndexAfterRemoval(this.floating.frame, unique);
      }
    }
    this.currentFrame = Math.min(
      frameIndexAfterRemoval(this.currentFrame, unique),
      this.frameCount - 1,
    );
    this.stabilizerPos = null;
    this.stabilizerTarget = null;
    this.stopFollowLoop();
    this.resetBrushPixelPerfect();
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.emitStats();
    this.updateSelectionOverlay();
    this.updatePreviews();
    this.onLayersChanged?.();
    return unique.length;
  }

  /** Display name for a frame index, falling back to the default when out of range. */
  getFrameName(frame: number): string {
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.frameCount) {
      return defaultFrameName(frame);
    }
    return this.frameNames[frame] ?? defaultFrameName(frame);
  }

  getFrameNames(): string[] {
    return [...this.frameNames];
  }

  renameFrame(frame: number, name: string): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.frameCount) {
      return false;
    }
    const trimmed = normalizeFrameName(name);
    if (trimmed === null) {
      return false;
    }
    if (this.frameNames[frame] === trimmed) {
      return false;
    }
    this.frameNames[frame] = trimmed;
    this.emitStats();
    this.onLayersChanged?.();
    return true;
  }

  /** Explicit per-frame duration in seconds, or null for the project default. */
  getFrameDuration(frame: number): number | null {
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.frameCount) {
      return null;
    }
    return this.frameDurations.get(frame) ?? null;
  }

  getDefaultFrameDuration(): number {
    return this.defaultFrameDuration;
  }

  /** Named animations (deep copies, in definition order). */
  getNamedAnimations(): GnumarusNamedAnimation[] {
    return this.namedAnimations.map((animation) => ({
      name: animation.name,
      loop: animation.loop,
      pingpong: animation.pingpong,
      reverse: animation.reverse,
      color: normalizeAnimationColor(animation.color),
      frames: animation.frames.map((entry) => ({ frame: entry.frame, duration: entry.duration })),
    }));
  }

  /** Named frame regions (deep copies, in creation order). */
  getAllRegions(): GnumarusRegion[] {
    return [...this.regions.values()].map((region) => ({ ...region }));
  }

  /** One named region by id, or null. */
  getRegion(id: string): GnumarusRegion | null {
    const region = this.regions.get(id);
    return region === undefined ? null : { ...region };
  }

  /** Regions of one frame (deep copies, in creation order). */
  getFrameRegions(frame: number): GnumarusRegion[] {
    const out: GnumarusRegion[] = [];
    for (const region of this.regions.values()) {
      if (region.frame === frame) {
        out.push({ ...region });
      }
    }
    return out;
  }

  /** True when a region name is taken (names are unique project-wide). */
  hasRegionName(name: string): boolean {
    for (const region of this.regions.values()) {
      if (region.name === name) {
        return true;
      }
    }
    return false;
  }

  /** First free "Region N" name for newly drawn regions. */
  suggestRegionName(): string {
    let index = 1;
    while (this.hasRegionName(`Region ${index}`)) {
      index += 1;
    }
    return `Region ${index}`;
  }

  private nextRegionId(): string {
    return `region${this.regionCounter++}`;
  }

  private regionSnapshot(region: GnumarusRegion): GnumarusRegionSnapshot {
    return { ...region };
  }

  private pushRegionHistory(changes: GnumarusRegionChange[]): void {
    if (changes.length === 0) {
      return;
    }
    this.pushHistory({ type: "region", region: { regions: changes } });
  }

  private applyRegionForHistory(snapshots: Array<{ id: string; snapshot: GnumarusRegionSnapshot | null }>): boolean {
    for (const { id, snapshot } of snapshots) {
      if (snapshot === null) {
        this.regions.delete(id);
      } else {
        this.regions.set(id, { ...snapshot });
      }
    }
    this.updatePreviews();
    this.onLayersChanged?.();
    return true;
  }

  /**
   * Create a named region on a frame. The box is clamped to the project
   * size (empty results are rejected); names must be unique project-wide
   * and default to the first free "Region N". Undoable.
   */
  createRegion(frame: number, x: number, y: number, w: number, h: number, name?: string): GnumarusRegion | null {
    if (this.denyEditsLocked()) {
      return null;
    }
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.frameCount) {
      return null;
    }
    const box = this.clampRegionBox(this.imageWidth, this.imageHeight, x, y, w, h);
    if (box === null) {
      return null;
    }
    const wanted = (name ?? "").trim();
    const finalName = wanted === "" ? this.suggestRegionName() : wanted;
    if (this.hasRegionName(finalName)) {
      return null;
    }
    const region: GnumarusRegion = { id: this.nextRegionId(), name: finalName, frame, ...box };
    this.regions.set(region.id, region);
    this.pushRegionHistory([{ id: region.id, before: null, after: this.regionSnapshot(region) }]);
    this.updatePreviews();
    this.onLayersChanged?.();
    this.onPixelsChanged?.();
    return { ...region };
  }

  /**
   * Rename a region. Empty and duplicate names are rejected (names are
   * unique project-wide). Undoable.
   */
  renameRegion(id: string, name: string): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const region = this.regions.get(id);
    const wanted = name.trim();
    if (region === undefined || wanted === "" || (wanted !== region.name && this.hasRegionName(wanted))) {
      return false;
    }
    if (wanted === region.name) {
      return true;
    }
    const before = this.regionSnapshot(region);
    region.name = wanted;
    this.pushRegionHistory([{ id, before, after: this.regionSnapshot(region) }]);
    this.updatePreviews();
    this.onLayersChanged?.();
    this.onPixelsChanged?.();
    return true;
  }

  /**
   * Move/resize a region, clamped to the project size (empty results
   * rejected). Undoable.
   */
  setRegionBox(id: string, x: number, y: number, w: number, h: number): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const region = this.regions.get(id);
    if (region === undefined) {
      return false;
    }
    const box = this.clampRegionBox(this.imageWidth, this.imageHeight, x, y, w, h);
    if (box === null) {
      return false;
    }
    if (box.x === region.x && box.y === region.y && box.w === region.w && box.h === region.h) {
      return true;
    }
    const before = this.regionSnapshot(region);
    region.x = box.x;
    region.y = box.y;
    region.w = box.w;
    region.h = box.h;
    this.pushRegionHistory([{ id, before, after: this.regionSnapshot(region) }]);
    this.updatePreviews();
    this.onLayersChanged?.();
    this.onPixelsChanged?.();
    return true;
  }

  /** Delete a region by id. Undoable. */
  deleteRegion(id: string): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const region = this.regions.get(id);
    if (region === undefined) {
      return false;
    }
    this.regions.delete(id);
    this.pushRegionHistory([{ id, before: this.regionSnapshot(region), after: null }]);
    this.updatePreviews();
    this.onLayersChanged?.();
    this.onPixelsChanged?.();
    return true;
  }

  /**
   * Cropped pixels of a named region: the region's frame composited like a
   * frame export (optional background baked in), then cropped to the box.
   * Returns null for unknown regions or degenerate boxes.
   */
  readRegionPixels(id: string, background?: GnumarusPreviewBackground, includeHidden = false): { buffer: Uint8ClampedArray; width: number; height: number } | null {
    const region = this.regions.get(id);
    if (region === undefined) {
      return null;
    }
    const inputs = this.getFrameFlattenInputs(region.frame, includeHidden);
    if (inputs === null) {
      return null;
    }
    const flat = compositeFinalImage(this.imageWidth, this.imageHeight, inputs, background);
    const x = Math.min(Math.max(0, region.x), this.imageWidth);
    const y = Math.min(Math.max(0, region.y), this.imageHeight);
    const w = Math.min(region.w, this.imageWidth - x);
    const h = Math.min(region.h, this.imageHeight - y);
    if (w < 1 || h < 1) {
      return null;
    }
    const buffer = new Uint8ClampedArray(w * h * 4);
    for (let row = 0; row < h; row += 1) {
      buffer.set(flat.subarray(((y + row) * this.imageWidth + x) * 4, ((y + row) * this.imageWidth + x + w) * 4), row * w * 4);
    }
    return { buffer, width: w, height: h };
  }

  /** Validate and load one parsed region (project open). False when invalid. */
  addLoadedRegion(region: {
    id: unknown;
    name: unknown;
    frame: unknown;
    x: unknown;
    y: unknown;
    w: unknown;
    h: unknown;
  }): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (
      typeof region.id !== "string" ||
      region.id === "" ||
      typeof region.name !== "string" ||
      region.name === "" ||
      typeof region.frame !== "number" ||
      !Number.isInteger(region.frame) ||
      region.frame < 0 ||
      region.frame >= this.frameCount ||
      this.regions.has(region.id) ||
      this.hasRegionName(region.name)
    ) {
      return false;
    }
    const box = this.clampRegionBox(this.imageWidth, this.imageHeight, region.x as number, region.y as number, region.w as number, region.h as number);
    if (
      box === null ||
      !Number.isInteger(region.x) ||
      !Number.isInteger(region.y) ||
      !Number.isInteger(region.w) ||
      !Number.isInteger(region.h) ||
      box.x !== region.x ||
      box.y !== region.y ||
      box.w !== region.w ||
      box.h !== region.h
    ) {
      return false;
    }
    this.regions.set(region.id, { id: region.id, name: region.name, frame: region.frame, ...box });
    const match = /^region(\d+)$/.exec(region.id);
    if (match?.[1] !== undefined) {
      this.regionCounter = Math.max(this.regionCounter, Number.parseInt(match[1], 10) + 1);
    }
    return true;
  }

  /** Clamp a region box to project bounds, or null when nothing remains. */
  private clampRegionBox(
    textureWidth: number,
    textureHeight: number,
    x: number,
    y: number,
    w: number,
    h: number,
  ): { x: number; y: number; w: number; h: number } | null {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || !Number.isFinite(h)) {
      return null;
    }
    const left = Math.max(0, Math.floor(Math.min(x, x + w)));
    const top = Math.max(0, Math.floor(Math.min(y, y + h)));
    const right = Math.min(textureWidth, Math.ceil(Math.max(x, x + w)));
    const bottom = Math.min(textureHeight, Math.ceil(Math.max(y, y + h)));
    if (right <= left || bottom <= top) {
      return null;
    }
    return { x: left, y: top, w: right - left, h: bottom - top };
  }

  /**
   * Add a parsed named animation. False when the shape is invalid or the
   * name is already taken. Out-of-range frame entries are dropped. A
   * missing color becomes a random tag color.
   */
  addNamedAnimation(animation: Omit<GnumarusNamedAnimation, "color"> & { color?: string }): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (
      typeof animation.name !== "string" ||
      animation.name.trim().length === 0 ||
      typeof animation.loop !== "boolean" ||
      typeof animation.pingpong !== "boolean" ||
      typeof animation.reverse !== "boolean" ||
      !Array.isArray(animation.frames) ||
      this.namedAnimations.some((entry) => entry.name === animation.name)
    ) {
      return false;
    }
    const frames = animation.frames.filter(
      (entry) =>
        Number.isInteger(entry.frame) &&
        entry.frame >= 0 &&
        entry.frame < this.frameCount &&
        (entry.duration === null || (typeof entry.duration === "number" && Number.isFinite(entry.duration))),
    );
    this.namedAnimations.push({
      name: animation.name,
      loop: animation.loop,
      pingpong: animation.pingpong,
      reverse: animation.reverse,
      color:
        animation.color === undefined ? randomAnimationColor() : normalizeAnimationColor(animation.color),
      frames: frames.map((entry) => ({ frame: entry.frame, duration: entry.duration })),
    });
    return true;
  }

  /** Remove a named animation by name, clearing the selection if it pointed at it. */
  removeNamedAnimation(name: string): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const index = this.namedAnimations.findIndex((entry) => entry.name === name);
    if (index < 0) {
      return false;
    }
    this.namedAnimations.splice(index, 1);
    if (this.activeAnimationName === name) {
      this.activeAnimationName = null;
    }
    return true;
  }

  /** Rename a named animation; empty and duplicate names are rejected. */
  renameNamedAnimation(name: string, newName: string): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const wanted = newName.trim().slice(0, 64);
    if (wanted === "") {
      return false;
    }
    const entry = this.namedAnimations.find((item) => item.name === name);
    if (entry === undefined) {
      return false;
    }
    if (wanted !== name && this.namedAnimations.some((item) => item.name === wanted)) {
      return false;
    }
    entry.name = wanted;
    if (this.activeAnimationName === name) {
      this.activeAnimationName = wanted;
    }
    return true;
  }

  /** Change a named animation's loop flag. */
  setNamedAnimationLoop(name: string, loop: boolean): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const entry = this.namedAnimations.find((item) => item.name === name);
    if (entry === undefined) {
      return false;
    }
    entry.loop = loop;
    return true;
  }

  /** Change a named animation's ping-pong flag. */
  setNamedAnimationPingpong(name: string, pingpong: boolean): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const entry = this.namedAnimations.find((item) => item.name === name);
    if (entry === undefined) {
      return false;
    }
    entry.pingpong = pingpong;
    return true;
  }

  /** Change a named animation's reverse flag. */
  setNamedAnimationReverse(name: string, reverse: boolean): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const entry = this.namedAnimations.find((item) => item.name === name);
    if (entry === undefined) {
      return false;
    }
    entry.reverse = reverse;
    return true;
  }

  /** Replace a named animation's frame sequence (validated frame indices). */
  setNamedAnimationFrames(name: string, frames: GnumarusNamedAnimationFrame[]): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (!Array.isArray(frames)) {
      return false;
    }
    for (const entry of frames) {
      if (!Number.isInteger(entry.frame) || entry.frame < 0 || entry.frame >= this.frameCount) {
        return false;
      }
      if (entry.duration !== null && (typeof entry.duration !== "number" || !Number.isFinite(entry.duration))) {
        return false;
      }
    }
    const target = this.namedAnimations.find((item) => item.name === name);
    if (target === undefined) {
      return false;
    }
    target.frames = frames.map((entry) => ({ frame: entry.frame, duration: entry.duration }));
    return true;
  }

  /** Remove frame occurrences from a named animation; selected frames already outside it are ignored. Returns removed/ignored 0-based frames, or null when missing/locked. */
  removeFramesFromAnimation(name: string, frames: readonly number[]): { removed: number[]; ignored: number[] } | null {
    if (this.denyEditsLocked()) {
      return null;
    }
    const target = this.namedAnimations.find((item) => item.name === name);
    if (target === undefined) {
      return null;
    }
    const drop = new Set(frames);
    const removed = target.frames.map((entry) => entry.frame).filter((frame) => drop.has(frame));
    target.frames = target.frames.filter((entry) => !drop.has(entry.frame));
    const kept = new Set(target.frames.map((entry) => entry.frame));
    const ignored = [...new Set(frames)].filter((frame) => !removed.includes(frame) && !kept.has(frame));
    return { removed, ignored };
  }

  /**
   * Add frames (0-based) to a strictly linear named animation, skipping
   * repeats already in the sequence; new frames land in their sorted slot
   * (ascending runs grow at the right end, descending runs at the left end,
   * gaps fill in place). Single-frame and empty animations sort ascending.
   * Returns added/ignored 0-based frames, or null when missing, locked or
   * not linear (then the animation is untouched).
   */
  addFramesToAnimation(name: string, frames: readonly number[]): { added: number[]; ignored: number[] } | null {
    if (this.denyEditsLocked()) {
      return null;
    }
    const target = this.namedAnimations.find((item) => item.name === name);
    if (target === undefined) {
      return null;
    }
    const current = target.frames.map((entry) => entry.frame);
    if (!isLinearFrameSequence(current)) {
      return null;
    }
    const have = new Set(current);
    const fresh = [...new Set(frames)].filter(
      (frame) => Number.isInteger(frame) && frame >= 0 && frame < this.frameCount && !have.has(frame),
    );
    const ignored = [...new Set(frames)].filter((frame) => have.has(frame));
    const ascending = current.length < 2 || (current[1] as number) > (current[0] as number);
    const merged = [...current, ...fresh].sort((first, second) => (ascending ? first - second : second - first));
    if (!isLinearFrameSequence(merged)) {
      return null;
    }
    const kept = new Map(target.frames.map((entry) => [entry.frame, entry] as const));
    target.frames = merged.map((frame) => kept.get(frame) ?? { frame, duration: null });
    return { added: [...fresh].sort((first, second) => first - second), ignored: ignored.sort((first, second) => first - second) };
  }

  /** Recolor a named animation tag (`#rrggbb`); false for unknown names or bad colors. */
  setNamedAnimationColor(name: string, color: string): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (typeof color !== "string" || !/^#[0-9a-fA-F]{6}$/.test(color)) {
      return false;
    }
    const entry = this.namedAnimations.find((item) => item.name === name);
    if (entry === undefined) {
      return false;
    }
    entry.color = `#${color.slice(1).toLowerCase()}`;
    return true;
  }

  /** Selected named animation, or null for the full timeline. */
  getActiveAnimationName(): string | null {
    return this.activeAnimationName;
  }

  /** Select a named animation (null = full timeline). False for unknown names. */
  setActiveAnimation(name: string | null): boolean {
    if (name !== null && !this.namedAnimations.some((entry) => entry.name === name)) {
      return false;
    }
    if (this.activeAnimationName === name) {
      return false;
    }
    this.activeAnimationName = name;
    return true;
  }

  getEffectiveFrameDuration(frame: number): number {
    return effectiveFrameDurationSec(this.getFrameDuration(frame), this.defaultFrameDuration);
  }

  setFrameDuration(frame: number, durationSec: number | null): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.frameCount) {
      return false;
    }
    if (durationSec === null) {
      if (!this.frameDurations.has(frame)) {
        return false;
      }
      this.frameDurations.delete(frame);
      this.onLayersChanged?.();
      this.emitStats();
      return true;
    }
    if (!Number.isFinite(durationSec)) {
      return false;
    }
    const clamped = clampFrameDurationSec(durationSec);
    if (this.frameDurations.get(frame) === clamped) {
      return false;
    }
    this.frameDurations.set(frame, clamped);
    this.onLayersChanged?.();
    this.emitStats();
    return true;
  }

  setDefaultFrameDuration(durationSec: number): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (!Number.isFinite(durationSec)) {
      return false;
    }
    const clamped = clampFrameDurationSec(durationSec);
    if (clamped === this.defaultFrameDuration) {
      return false;
    }
    this.defaultFrameDuration = clamped;
    this.onLayersChanged?.();
    this.emitStats();
    return true;
  }

  getCellContentId(layerId: string, frame: number): string | null {
    return this.cells.get(animationCellKey(layerId, frame)) ?? null;
  }

  /** Texture id of a cell's content, or null when the cell is empty, textureless or dangling. */
  getCellTextureId(layerId: string, frame: number): string | null {
    const contentId = this.cells.get(animationCellKey(layerId, frame));
    if (contentId === undefined) {
      return null;
    }
    const content = this.contents.get(contentId);
    if (content === undefined || content.textureId === null) {
      return null;
    }
    return this.textures.has(content.textureId) ? content.textureId : null;
  }

  /** Width/height of a cell's texture, or null when the cell has no texture (read-only: never creates anything). */
  getCellTextureSize(layerId: string, frame: number): { width: number; height: number } | null {
    const textureId = this.getCellTextureId(layerId, frame);
    if (textureId === null) {
      return null;
    }
    const texture = this.textures.get(textureId);
    if (texture === undefined) {
      return null;
    }
    return { width: texture.width, height: texture.height };
  }

  /** Text id of a cell's content, or null (read-only: never creates anything). */
  getCellTextId(layerId: string, frame: number): string | null {
    const contentId = this.cells.get(animationCellKey(layerId, frame));
    if (contentId === undefined) {
      return null;
    }
    const content = this.contents.get(contentId);
    if (content === undefined || content.textId === null) {
      return null;
    }
    return this.texts.has(content.textId) ? content.textId : null;
  }

  /** Vector id of a cell's content, or null (read-only: never creates anything). */
  getCellSvgId(layerId: string, frame: number): string | null {
    const contentId = this.cells.get(animationCellKey(layerId, frame));
    if (contentId === undefined) {
      return null;
    }
    const content = this.contents.get(contentId);
    if (content === undefined || content.svgId === null) {
      return null;
    }
    return this.svgs.has(content.svgId) ? content.svgId : null;
  }

  /** 3D model id of a cell's content, or null (read-only: never creates anything). */
  getCellModel3dId(layerId: string, frame: number): string | null {
    const contentId = this.cells.get(animationCellKey(layerId, frame));
    if (contentId === undefined) {
      return null;
    }
    const content = this.contents.get(contentId);
    if (content === undefined || content.model3dId === null) {
      return null;
    }
    return this.models3d.has(content.model3dId) ? content.model3dId : null;
  }

  /** True when the cell has no content or its content renders nothing (empty or fully transparent). */
  isCellContentEmpty(layerId: string, frame: number): boolean {
    const contentId = this.cells.get(animationCellKey(layerId, frame));
    if (contentId === undefined) {
      return true;
    }
    const content = this.contents.get(contentId);
    if (content === undefined) {
      return true;
    }
    if (content.textId !== null || content.svgId !== null || content.model3dId !== null) {
      return false;
    }
    if (content.textureId === null) {
      return true;
    }
    return this.isTextureBlank(content.textureId);
  }

  /**
   * Client-space bounding box of a cell's rendered content (viewport CSS
   * pixels), or null when the cell renders nothing. Uses the same
   * content-transform plus view mapping as the layer planes, so dialogs
   * and overlays line up with what is painted. Read-only.
   */
  getCellContentScreenRect(layerId: string, frame: number): { left: number; top: number; width: number; height: number } | null {
    const resolved = this.resolveFrameAt(frame).get(layerId);
    if (resolved === undefined || resolved.buffer === null || resolved.width < 1 || resolved.height < 1) {
      return null;
    }
    const rect = this.container.getBoundingClientRect();
    const local: GnumarusRect = {
      left: 0,
      top: 0,
      width: Math.max(1, rect.width),
      height: Math.max(1, rect.height),
    };
    const view = this.viewTransform();
    const corners = [
      { x: 0, y: 0 },
      { x: resolved.width, y: 0 },
      { x: 0, y: resolved.height },
      { x: resolved.width, y: resolved.height },
    ].map((corner) => {
      const projected = layerImageToProject(corner.x, corner.y, resolved.width, resolved.height, resolved.transform);
      return projectToScreen(projected.x, projected.y, local, view);
    });
    const xs = corners.map((corner) => corner.x + rect.left);
    const ys = corners.map((corner) => corner.y + rect.top);
    const left = Math.min(...xs);
    const top = Math.min(...ys);
    return {
      left,
      top,
      width: Math.max(...xs) - left,
      height: Math.max(...ys) - top,
    };
  }

  /**
   * Paint-guard for derived cells: pixel tools cannot paint rasterized
   * text or vector graphics (rasters are derived and re-generated from
   * the source document). Also blocks any paint gesture whose active layer
   * is not effectively visible (own flag or an ancestor hides it) or
   * carries the edit lock. Notifies the shell once per blocked gesture
   * so it can toast (text suggests rasterizing).
   */
  private denyPaintOnDerived(): boolean {
    const layer = this.activeLayer();
    if (layer === null) {
      return false;
    }
    if (this.isLayerLocked(layer.id)) {
      this.onNotice?.("edits-locked-layer");
      return true;
    }
    if (!this.isLayerEffectivelyVisible(layer.id)) {
      this.onNotice?.("edits-hidden-layer");
      return true;
    }
    if (this.getCellTextId(layer.id, this.currentFrame) !== null) {
      this.onNotice?.("text-paint-blocked");
      return true;
    }
    if (this.getCellSvgId(layer.id, this.currentFrame) !== null) {
      this.onNotice?.("vector-paint-blocked");
      return true;
    }
    if (this.getCellModel3dId(layer.id, this.currentFrame) !== null) {
      this.onNotice?.("model3d-paint-blocked");
      return true;
    }
    if (this.getCellTilemapId(layer.id, this.currentFrame) !== null) {
      this.onNotice?.("tilemap-paint-blocked");
      return true;
    }
    return false;
  }

  getAnimationMatrix(): GnumarusAnimationMatrixView {
    const rows: GnumarusMatrixRowView[] = [...this.layers].reverse().map((layer) => ({
      layerId: layer.id,
      layerName: layer.name,
      isMask: layer.isMask,
      visible: layer.visible,
      locked: layer.locked,
      effectivelyVisible: this.isLayerEffectivelyVisible(layer.id),
      cells: Array.from({ length: this.frameCount }, (_unused, frame) => {
        const contentId = this.cells.get(animationCellKey(layer.id, frame)) ?? null;
        const content = contentId === null ? undefined : this.contents.get(contentId);
        return {
          layerId: layer.id,
          frame,
          contentId,
          contentName: content?.name ?? null,
          hasTexture: content?.textureId !== undefined && content.textureId !== null && this.textures.has(content.textureId),
        };
      }),
    }));
    return {
      frameCount: this.frameCount,
      currentFrame: this.currentFrame,
      activeLayerId: this.activeLayerId,
      frameNames: [...this.frameNames],
      rows,
      contents: [...this.contents.values()].map((content) => {
        const size = this.contentDisplaySize(content);
        return {
          id: content.id,
          name: content.name,
          textureId: content.textureId,
          textId: content.textId,
          svgId: content.svgId,
          model3dId: content.model3dId,
          tilemapId: content.tilemapId,
          width: size.width,
          height: size.height,
          transform: { ...content.transform },
        };
      }),
      textures: [...this.textures.values()].map((texture) => ({
        id: texture.id,
        name: texture.name,
        width: texture.width,
        height: texture.height,
      })),
    };
  }

  /**
   * Read-only whole-project snapshot for the content manager dialog: every
   * texture, cell content, text, SVG, 3D model and tilemap with payload
   * sizes plus the cells each one is used in (textures also collect cells
   * reaching them through a tilemap tileset). Vertex counts stay out (async
   * decode, see `countModel3dVertices`).
   */
  getContentManagerData(): GnumarusContentSnapshot {
    const encoder = new TextEncoder();
    const cellsByContent = new Map<string, GnumarusManagedUsageCell[]>();
    for (const layer of [...this.layers].reverse()) {
      for (let frame = 0; frame < this.frameCount; frame += 1) {
        const contentId = this.cells.get(animationCellKey(layer.id, frame));
        if (contentId === undefined) {
          continue;
        }
        const list = cellsByContent.get(contentId) ?? [];
        list.push({ layerId: layer.id, layerName: layer.name, frame });
        cellsByContent.set(contentId, list);
      }
    }
    const contentsByTexture = new Map<string, string[]>();
    const contentsByText = new Map<string, string[]>();
    const contentsBySvg = new Map<string, string[]>();
    const contentsByModel = new Map<string, string[]>();
    const contentsByTilemap = new Map<string, string[]>();
    const link = (map: Map<string, string[]>, key: string | null, contentId: string): void => {
      if (key === null) {
        return;
      }
      const list = map.get(key) ?? [];
      list.push(contentId);
      map.set(key, list);
    };
    for (const content of this.contents.values()) {
      link(contentsByTexture, content.textureId, content.id);
      link(contentsByText, content.textId, content.id);
      link(contentsBySvg, content.svgId, content.id);
      link(contentsByModel, content.model3dId, content.id);
      link(contentsByTilemap, content.tilemapId, content.id);
    }
    const cellsForContents = (contentIds: string[]): GnumarusManagedUsageCell[] => {
      const out: GnumarusManagedUsageCell[] = [];
      for (const contentId of contentIds) {
        out.push(...(cellsByContent.get(contentId) ?? []));
      }
      return out;
    };
    const tilemapsByTileset = new Map<string, string[]>();
    for (const tilemap of this.tilemaps.values()) {
      const list = tilemapsByTileset.get(tilemap.tilesetId) ?? [];
      list.push(tilemap.id);
      tilemapsByTileset.set(tilemap.tilesetId, list);
    }
    const usageForTilemap = (tilemapId: string): GnumarusManagedUsageCell[] =>
      cellsForContents(contentsByTilemap.get(tilemapId) ?? []);
    const usageForTexture = (textureId: string): GnumarusManagedUsageCell[] => {
      const direct = cellsForContents(contentsByTexture.get(textureId) ?? []);
      for (const tilemapId of tilemapsByTileset.get(textureId) ?? []) {
        direct.push(...usageForTilemap(tilemapId));
      }
      return direct;
    };
    const refsForTilemap = (tilemapId: string): string[] => [...(contentsByTilemap.get(tilemapId) ?? [])];
    const refsForTexture = (textureId: string): string[] => {
      const direct = [...(contentsByTexture.get(textureId) ?? [])];
      for (const tilemapId of tilemapsByTileset.get(textureId) ?? []) {
        direct.push(...refsForTilemap(tilemapId));
      }
      return [...new Set(direct)];
    };
    return {
      textures: [...this.textures.values()].map((texture) => ({
        id: texture.id,
        name: texture.name,
        width: texture.width,
        height: texture.height,
        sizeBytes: texture.buffer.byteLength,
      })),
      contents: [...this.contents.values()].map((content) => {
        const kind = content.textureId !== null ? "texture"
          : content.textId !== null ? "text"
          : content.svgId !== null ? "svg"
          : content.model3dId !== null ? "model3d"
          : content.tilemapId !== null ? "tilemap"
          : "empty";
        return {
          id: content.id,
          name: content.name,
          kindLabel: kind,
          refId: content.textureId ?? content.textId ?? content.svgId ?? content.model3dId ?? content.tilemapId,
          sizeBytes: encoder.encode(JSON.stringify(content)).length,
        };
      }),
      texts: [...this.texts.values()].map((entry) => ({
        id: entry.id,
        name: entry.name,
        sizeBytes: encoder.encode(entry.document.html).length,
        charCount: entry.document.html.length,
      })),
      svgs: [...this.svgs.values()].map((entry) => ({
        id: entry.id,
        name: entry.name,
        sizeBytes: encoder.encode(entry.svg).length,
        elementCount: countSvgElements(entry.svg),
      })),
      models: [...this.models3d.values()].map((entry) => ({
        id: entry.id,
        name: entry.name,
        ext: entry.ext,
        sizeBytes: entry.bytes.byteLength,
      })),
      tilemaps: [...this.tilemaps.values()].map((entry) => ({
        id: entry.id,
        name: entry.name,
        tilesetId: entry.tilesetId,
        tileWidth: entry.tileWidth,
        tileHeight: entry.tileHeight,
        tileCount: entry.tiles.length,
        sizeBytes: encoder.encode(JSON.stringify(entry.tiles)).length,
      })),
      usage: {
        textures: Object.fromEntries(
          [...this.textures.values()].map((texture) => [texture.id, usageForTexture(texture.id)]),
        ),
        contents: Object.fromEntries(
          [...this.contents.values()].map((content) => [content.id, cellsByContent.get(content.id) ?? []]),
        ),
        texts: Object.fromEntries(
          [...this.texts.values()].map((entry) => [entry.id, cellsForContents(contentsByText.get(entry.id) ?? [])]),
        ),
        svgs: Object.fromEntries(
          [...this.svgs.values()].map((entry) => [entry.id, cellsForContents(contentsBySvg.get(entry.id) ?? [])]),
        ),
        models: Object.fromEntries(
          [...this.models3d.values()].map((entry) => [entry.id, cellsForContents(contentsByModel.get(entry.id) ?? [])]),
        ),
        tilemaps: Object.fromEntries(
          [...this.tilemaps.values()].map((entry) => [entry.id, usageForTilemap(entry.id)]),
        ),
      },
      refs: {
        textures: Object.fromEntries(
          [...this.textures.values()].map((texture) => [texture.id, refsForTexture(texture.id)]),
        ),
        texts: Object.fromEntries(
          [...this.texts.values()].map((entry) => [entry.id, [...(contentsByText.get(entry.id) ?? [])]]),
        ),
        svgs: Object.fromEntries(
          [...this.svgs.values()].map((entry) => [entry.id, [...(contentsBySvg.get(entry.id) ?? [])]]),
        ),
        models: Object.fromEntries(
          [...this.models3d.values()].map((entry) => [entry.id, [...(contentsByModel.get(entry.id) ?? [])]]),
        ),
        tilemaps: Object.fromEntries(
          [...this.tilemaps.values()].map((entry) => [entry.id, refsForTilemap(entry.id)]),
        ),
      },
    };
  }

  /** In-flight 3D-model vertex count requests (deduped per dialog opening). */
  private modelVertexRequests = new Map<string, Promise<number | null>>();

  /**
   * Vertex count of a 3D model by decoding it (cached per id, null when the
   * format is unsupported or the decode fails). Async for GLTF parsing.
   */
  countModel3dVertices(modelId: string): Promise<number | null> {
    const pending = this.modelVertexRequests.get(modelId);
    if (pending !== undefined) {
      return pending;
    }
    const entry = this.models3d.get(modelId);
    if (entry === undefined) {
      return Promise.resolve(null);
    }
    const request = this.loadModel3dObject(entry.ext, entry.bytes).then((object) => {
      if (object === null) {
        return null;
      }
      let total = 0;
      object.traverse((node: THREE.Object3D) => {
        const mesh = node as unknown as {
          geometry?: { getAttribute?: (name: string) => { count?: unknown } | null } | null;
        };
        const position = mesh.geometry?.getAttribute?.("position");
        if (typeof position?.count === "number") {
          total += position.count;
        }
      });
      return total;
    }).catch(() => null);
    this.modelVertexRequests.set(modelId, request);
    return request;
  }

  /** Create fresh content with a new empty project-sized texture and attach it to the cell. */
  createCellContent(layerId: string, frame: number): string | null {
    if (this.denyEditsLocked()) {
      return null;
    }
    if (this.findLayer(layerId) === null) {
      return null;
    }
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.frameCount) {
      return null;
    }
    const textureId = this.nextTextureId();
    this.textures.set(textureId, {
      id: textureId,
      name: this.nextTextureName(),
      width: this.imageWidth,
      height: this.imageHeight,
      buffer: createPixelBuffer(this.imageWidth, this.imageHeight),
    });
    const contentId = this.nextContentId();
    this.contents.set(contentId, {
      id: contentId,
      name: `C${this.contentCounter - 1}`,
      textureId,
      textId: null,
      svgId: null,
      tilemapId: null,
      model3dId: null,
      flyCam: null,
      transform: { ...IDENTITY_LAYER_TRANSFORM },
    });
    this.cells.set(animationCellKey(layerId, frame), contentId);
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return contentId;
  }

  /** Create a textureless content and attach it to the cell (for the content picker flow). */
  createEmptyContentForCell(layerId: string, frame: number): string | null {
    if (this.denyEditsLocked()) {
      return null;
    }
    if (this.findLayer(layerId) === null) {
      return null;
    }
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.frameCount) {
      return null;
    }
    const contentId = this.nextContentId();
    this.contents.set(contentId, {
      id: contentId,
      name: `C${this.contentCounter - 1}`,
      textureId: null,
      textId: null,
      svgId: null,
      tilemapId: null,
      model3dId: null,
      flyCam: null,
      transform: { ...IDENTITY_LAYER_TRANSFORM },
    });
    this.cells.set(animationCellKey(layerId, frame), contentId);
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return contentId;
  }

  /** Create a new empty project-sized texture without attaching it to any content. */
  createEmptyTexture(): string {
    if (this.denyEditsLocked()) {
      return "";
    }
    const textureId = this.nextTextureId();
    this.textures.set(textureId, {
      id: textureId,
      name: this.nextTextureName(),
      width: this.imageWidth,
      height: this.imageHeight,
      buffer: createPixelBuffer(this.imageWidth, this.imageHeight),
    });
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return textureId;
  }

  /**
   * Reload text documents from decoded file contents (no history, like an
   * import). Entries are sanitized on the way in; unchanged documents are
   * still counted as applied so callers refresh uniformly.
   */
  reloadTextDocuments(entries: Array<{ textId: string; html: string }>): { applied: number; skipped: number } {
    if (this.denyEditsLocked()) {
      return { applied: 0, skipped: entries.length };
    }
    let applied = 0;
    let skipped = 0;
    for (const { textId, html } of entries) {
      const entry = this.texts.get(textId);
      if (entry === undefined) {
        skipped += 1;
        continue;
      }
      const sanitized = sanitizeTextHtml(html);
      if (entry.document.html !== sanitized) {
        entry.document = { html: sanitized };
      }
      this.textRasters.delete(textId);
      applied += 1;
    }
    if (applied > 0) {
      this.syncAllLayerRenders();
      this.refreshLayerStacking();
      this.render();
      this.onPixelsChanged();
      this.onLayersChanged?.();
    }
    return { applied, skipped };
  }

  /**
   * Reload vector documents from decoded file contents (no history).
   * Unchanged documents still count as applied; the async raster picks the
   * new source up through the regular resolve path.
   */
  reloadSvgDocuments(entries: Array<{ svgId: string; svg: string }>): { applied: number; skipped: number } {
    if (this.denyEditsLocked()) {
      return { applied: 0, skipped: entries.length };
    }
    let applied = 0;
    let skipped = 0;
    for (const { svgId, svg } of entries) {
      const entry = this.svgs.get(svgId);
      if (entry === undefined || typeof svg !== "string" || svg.length === 0) {
        skipped += 1;
        continue;
      }
      if (entry.svg !== svg) {
        entry.svg = svg;
      }
      this.svgRasters.delete(svgId);
      applied += 1;
    }
    if (applied > 0) {
      this.syncAllLayerRenders();
      this.refreshLayerStacking();
      this.render();
      this.onPixelsChanged();
      this.onLayersChanged?.();
    }
    return { applied, skipped };
  }

  /**
   * Reload raw 3D model bytes (no history). Entries keep their view and
   * lighting; the raster cache is dropped so the next resolve re-decodes.
   */
  reloadModel3dBytes(entries: Array<{ modelId: string; ext: string; bytes: Uint8Array }>): { applied: number; skipped: number } {
    let applied = 0;
    let skipped = 0;
    for (const { modelId, ext, bytes } of entries) {
      const entry = this.models3d.get(modelId);
      if (entry === undefined || !(bytes instanceof Uint8Array) || bytes.length === 0) {
        skipped += 1;
        continue;
      }
      const cleanExt = ext.toLowerCase();
      if (!(SUPPORTED_MODEL3D_EXTENSIONS as readonly string[]).includes(cleanExt)) {
        skipped += 1;
        continue;
      }
      const sameBytes =
        entry.bytes.length === bytes.length && entry.bytes.every((value, index) => value === (bytes as Uint8Array)[index]);
      if (entry.ext !== cleanExt || !sameBytes) {
        entry.ext = cleanExt as GnumarusModel3dExtension;
        entry.bytes = bytes.slice();
      }
      this.modelRasters.delete(modelId);
      applied += 1;
    }
    if (applied > 0) {
      this.syncAllLayerRenders();
      this.refreshLayerStacking();
      this.render();
      this.onPixelsChanged();
      this.onLayersChanged?.();
    }
    return { applied, skipped };
  }

  /**
   * Register decoded pixels as a standalone pool texture (no cell linked),
   * e.g. from content-manager discovery. Returns the new texture id, or
   * null for invalid dimensions or buffer mismatches. Structural, no history.
   */
  registerTexturePixels(name: string, width: number, height: number, buffer: Uint8ClampedArray): string | null {
    if (this.denyEditsLocked()) {
      return null;
    }
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
      return null;
    }
    if (buffer.length !== width * height * 4) {
      return null;
    }
    const textureId = this.nextTextureId();
    this.textures.set(textureId, {
      id: textureId,
      name: name === "" ? this.nextTextureName() : name,
      width,
      height,
      buffer: new Uint8ClampedArray(buffer),
    });
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return textureId;
  }

  /**
   * Register raw model bytes as a standalone pool entry (no cell linked),
   * e.g. from content-manager discovery. Returns null for unsupported
   * extensions or empty payloads. Structural, no history.
   */
  registerModel3d(name: string, ext: string, bytes: Uint8Array): string | null {
    const cleanExt = ext.toLowerCase();
    if (
      !(SUPPORTED_MODEL3D_EXTENSIONS as readonly string[]).includes(cleanExt) ||
      !(bytes instanceof Uint8Array) ||
      bytes.length === 0
    ) {
      return null;
    }
    const modelId = this.nextModelId();
    this.models3d.set(modelId, {
      id: modelId,
      name: name === "" ? this.nextModelName() : name,
      ext: cleanExt as GnumarusModel3dExtension,
      bytes: new Uint8Array(bytes),
      view: { ...GNUMARUS_MODEL3D_DEFAULT_VIEW },
      lighting: this.modelLighting,
    });
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return modelId;
  }

  dissociateCellContent(layerId: string, frame: number): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const key = animationCellKey(layerId, frame);
    if (!this.cells.has(key)) {
      return false;
    }
    this.cells.delete(key);
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return true;
  }

  associateCellContent(layerId: string, frame: number, contentId: string): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (this.findLayer(layerId) === null || !this.contents.has(contentId)) {
      return false;
    }
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.frameCount) {
      return false;
    }
    const key = animationCellKey(layerId, frame);
    if (this.cells.get(key) === contentId) {
      return false;
    }
    this.cells.set(key, contentId);
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return true;
  }

  dissociateContentTexture(contentId: string): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const content = this.contents.get(contentId);
    if (content === undefined || content.textureId === null) {
      return false;
    }
    content.textureId = null;
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return true;
  }

  associateContentTexture(contentId: string, textureId: string): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const content = this.contents.get(contentId);
    if (content === undefined || !this.textures.has(textureId)) {
      return false;
    }
    if (content.textureId === textureId) {
      return false;
    }
    if (content.textId !== null || content.svgId !== null || content.model3dId !== null) {
      return false;
    }
    content.textureId = textureId;
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return true;
  }

  private nextTextId(): string {
    return `text${this.textCounter++}`;
  }

  private nextTextName(): string {
    return `T${this.textNameCounter++}`;
  }

  /** All text entries (for pickers and matrix views), sorted by name. */
  getTextEntries(): GnumarusTextEntry[] {
    return [...this.texts.values()]
      .map((entry) => ({ id: entry.id, name: entry.name, document: entry.document }))
      .sort((left, right) => left.name.localeCompare(right.name));
  }

  /** Current sanitized document of a text entry, or null. */
  getTextDocument(textId: string): GnumarusTextDocument | null {
    const entry = this.texts.get(textId);
    return entry === undefined ? null : { ...entry.document };
  }

  /** Create a text entry with the default document (no history; structural). */
  createTextEntry(html?: string): string {
    if (this.denyEditsLocked()) {
      return "";
    }
    const id = this.nextTextId();
    this.texts.set(id, {
      id,
      name: this.nextTextName(),
      document: { html: sanitizeTextHtml(html ?? "<div>Text</div>") },
    });
    return id;
  }

  /**
   * Point a textureless content at a text entry (mirrors texture assignment).
   * Refuses textured contents: text and texture are mutually exclusive.
   */
  associateContentText(contentId: string, textId: string | null): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const content = this.contents.get(contentId);
    if (content === undefined || (textId !== null && !this.texts.has(textId))) {
      return false;
    }
    if (content.textId === textId) {
      return false;
    }
    if (content.textureId !== null || content.svgId !== null || content.model3dId !== null) {
      return false;
    }
    content.textId = textId;
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    return true;
  }

  /**
   * Create a fresh text entry plus a new content showing it, and point the
   * cell at it. Used by the text picker ("new text") flow.
   */
  createTextContent(layerId: string, frame: number, html?: string): { contentId: string; textId: string } | null {
    if (this.denyEditsLocked()) {
      return null;
    }
    if (this.findLayer(layerId) === null) {
      return null;
    }
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.frameCount) {
      return null;
    }
    const textId = this.createTextEntry(html);
    const contentId = this.nextContentId();
    this.contents.set(contentId, {
      id: contentId,
      name: `C${this.contentCounter - 1}`,
      textureId: null,
      textId,
      svgId: null,
      tilemapId: null,
      model3dId: null,
      flyCam: null,
      transform: { ...IDENTITY_LAYER_TRANSFORM },
    });
    this.cells.set(animationCellKey(layerId, frame), contentId);
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return { contentId, textId };
  }

  /**
   * Create a new content showing an existing text entry and point the cell
   * at it (shares the entry across cells/contents, like textures).
   */
  createCellContentWithText(layerId: string, frame: number, textId: string): string | null {
    if (this.denyEditsLocked()) {
      return null;
    }
    if (this.findLayer(layerId) === null || !this.texts.has(textId)) {
      return null;
    }
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.frameCount) {
      return null;
    }
    const contentId = this.nextContentId();
    this.contents.set(contentId, {
      id: contentId,
      name: `C${this.contentCounter - 1}`,
      textureId: null,
      textId,
      svgId: null,
      tilemapId: null,
      model3dId: null,
      flyCam: null,
      transform: { ...IDENTITY_LAYER_TRANSFORM },
    });
    this.cells.set(animationCellKey(layerId, frame), contentId);
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return contentId;
  }

  /**
   * Resolve a cell for the text tool: reuse the cell's text content, or
   * create a fresh text content (repointing textured cells, mirroring
   * "New content"). Returns the content and text ids for the editor.
   */
  ensureTextContent(layerId: string, frame: number): { contentId: string; textId: string } | null {
    if (this.denyEditsLocked()) {
      return null;
    }
    if (this.findLayer(layerId) === null) {
      return null;
    }
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.frameCount) {
      return null;
    }
    const key = animationCellKey(layerId, frame);
    const contentId = this.cells.get(key);
    const content = contentId === undefined ? undefined : this.contents.get(contentId);
    if (content !== undefined && content.textId !== null && this.texts.has(content.textId)) {
      return { contentId: content.id, textId: content.textId };
    }
    if (content !== undefined && content.textureId === null) {
      const textId = this.createTextEntry();
      content.textId = textId;
      this.syncAllLayerRenders();
      this.refreshLayerStacking();
      this.render();
      this.onPixelsChanged();
      this.onLayersChanged?.();
      return { contentId: content.id, textId };
    }
    return this.createTextContent(layerId, frame);
  }

  /**
   * Live text editing (no history): sanitize, store, invalidate the raster
   * and refresh the canvas. Returns false when nothing changed.
   */
  previewTextEdit(textId: string, html: string): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const entry = this.texts.get(textId);
    if (entry === undefined) {
      return false;
    }
    const clean = sanitizeTextHtml(html);
    if (clean === entry.document.html) {
      return false;
    }
    entry.document = { html: clean };
    this.textRasters.delete(textId);
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    return true;
  }

  /**
   * Commit a text edit, pushing a single undoable history entry covering
   * the change since the given pre-edit document. The live preview already
   * applied the new text; this only records history.
   */
  commitTextEdit(textId: string, beforeHtml: string): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const active = this.activeLayer();
    if (active !== null && this.denyEditIfLayerNotEditable(active.id)) {
      return false;
    }
    const entry = this.texts.get(textId);
    if (entry === undefined) {
      return false;
    }
    const before = sanitizeTextHtml(beforeHtml);
    if (before === entry.document.html) {
      return false;
    }
    this.history.push({ type: "text", text: { textId, before: { html: before }, after: { html: entry.document.html } } });
    this.emitStats();
    return true;
  }

  /** Undo/redo target: replace a text document and refresh its rasters. */
  private applyTextForHistory(textId: string, document: GnumarusTextDocument): boolean {
    const entry = this.texts.get(textId);
    if (entry === undefined) {
      return false;
    }
    entry.document = { ...document };
    this.textRasters.delete(textId);
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    return true;
  }

  /**
   * Bake the active cell's text into a texture content and repoint the cell
   * (the text entry itself is kept, still reusable elsewhere).
   */
  rasterizeTextContent(layerId: string, frame: number): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (this.denyEditIfLayerNotEditable(layerId)) {
      return false;
    }
    if (this.findLayer(layerId) === null) {
      return false;
    }
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.frameCount) {
      return false;
    }
    const key = animationCellKey(layerId, frame);
    const contentId = this.cells.get(key);
    const content = contentId === undefined ? undefined : this.contents.get(contentId);
    if (content === undefined || content.textId === null || !this.texts.has(content.textId)) {
      return false;
    }
    const raster = this.rasterizeText(content.textId);
    if (raster === null) {
      return false;
    }
    const textureId = this.nextTextureId();
    this.textures.set(textureId, {
      id: textureId,
      name: this.nextTextureName(),
      width: raster.width,
      height: raster.height,
      buffer: new Uint8ClampedArray(raster.buffer),
    });
    const bakedId = this.nextContentId();
    this.contents.set(bakedId, {
      id: bakedId,
      name: `C${this.contentCounter - 1}`,
      textureId,
      textId: null,
      svgId: null,
      tilemapId: null,
      model3dId: null,
      flyCam: null,
      transform: { ...content.transform },
    });
    this.cells.set(key, bakedId);
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return true;
  }

  /** Shared 2D context for text measurement and rasterization (lazy). */
  private textCanvas: HTMLCanvasElement | null = null;

  private textMeasureContext(): CanvasRenderingContext2D | null {
    if (this.textCanvas === null) {
      this.textCanvas = document.createElement("canvas");
    }
    // Read on every keystroke (previewTextEdit -> rasterize -> getImageData),
    // so opt into the software-backed path Chrome suggests via this warning.
    return this.textCanvas.getContext("2d", { willReadFrequently: true });
  }

  /**
   * Rasterize a text entry at 2x layout pixels, cached by exact HTML.
   * Returns null for missing entries or empty layouts.
   */
  rasterizeText(textId: string): { buffer: Uint8ClampedArray; width: number; height: number } | null {
    const entry = this.texts.get(textId);
    if (entry === undefined) {
      return null;
    }
    const cached = this.textRasters.get(textId);
    if (cached !== undefined && cached.html === entry.document.html) {
      return { buffer: cached.buffer, width: cached.width, height: cached.height };
    }
    const context = this.textMeasureContext();
    if (context === null) {
      return null;
    }
    const laidOut = layoutTextDocument(
      parseTextDocument(entry.document.html),
      (text, font) => {
        context.font = font;
        return context.measureText(text).width;
      },
      GNUMARUS_TEXT_MAX_RASTER_DIMENSION / GNUMARUS_TEXT_RASTER_SCALE,
      GNUMARUS_TEXT_MAX_RASTER_DIMENSION / GNUMARUS_TEXT_RASTER_SCALE,
      (text, font) => {
        context.font = font;
        const measured = context.measureText(text);
        // Typographic ascent keeps multi-line rhythm steady; actual bounds
        // are the per-glyph fallback when the font metrics are missing.
        const ascent =
          measured.fontBoundingBoxAscent ?? measured.actualBoundingBoxAscent;
        const descent =
          measured.fontBoundingBoxDescent ?? measured.actualBoundingBoxDescent;
        return {
          ascent: typeof ascent === "number" ? ascent : Number.NaN,
          descent: typeof descent === "number" ? descent : Number.NaN,
        };
      },
    );
    const raster = rasterizeLaidOutText(context, laidOut, GNUMARUS_TEXT_RASTER_SCALE);
    if (raster === null) {
      return null;
    }
    this.textRasters.set(textId, {
      buffer: raster.buffer,
      width: raster.width,
      height: raster.height,
      html: entry.document.html,
    });
    return { buffer: raster.buffer, width: raster.width, height: raster.height };
  }

  /** Layout-space size of a text raster (for matrix views and transforms). */
  textRasterSize(textId: string): { width: number; height: number } | null {
    const raster = this.rasterizeText(textId);
    if (raster === null) {
      return null;
    }
    return {
      width: Math.max(1, Math.round(raster.width / GNUMARUS_TEXT_RASTER_SCALE)),
      height: Math.max(1, Math.round(raster.height / GNUMARUS_TEXT_RASTER_SCALE)),
    };
  }

  private nextSvgId(): string {
    return `svg${this.svgCounter++}`;
  }

  private nextSvgName(): string {
    return `V${this.svgNameCounter++}`;
  }

  /** All vector entries (for pickers), sorted by name. */
  getSvgEntries(): GnumarusSvgEntry[] {
    return [...this.svgs.values()]
      .map((entry) => ({ id: entry.id, name: entry.name, svg: entry.svg }))
      .sort((left, right) => left.name.localeCompare(right.name));
  }

  /** Current SVG source of a vector entry, or null. */
  getSvgDocument(svgId: string): { svg: string } | null {
    const entry = this.svgs.get(svgId);
    return entry === undefined ? null : { svg: entry.svg };
  }

  /** Create a vector entry (no history; structural like text creation). */
  createSvgEntry(svg: string, name?: string): string {
    if (this.denyEditsLocked()) {
      return "";
    }
    const id = this.nextSvgId();
    this.svgs.set(id, { id, name: name ?? this.nextSvgName(), svg });
    return id;
  }

  /** True when a texture buffer is fully transparent. */
  private isTextureBlank(textureId: string): boolean {
    const texture = this.textures.get(textureId);
    if (texture === undefined) {
      return true;
    }
    for (let index = 3; index < texture.buffer.length; index += 4) {
      if (texture.buffer[index] !== 0) {
        return false;
      }
    }
    return true;
  }

  /**
   * Resolve a cell for an SVG import: reuse the cell's empty content (a
   * blank texture is detached, dropped when unshared), or create a fresh
   * vector content. Non-empty contents are refused (callers show the
   * occupied-cell error), so imports never destroy work.
   */
  ensureSvgContent(layerId: string, frame: number, svg: string, name?: string): { contentId: string; svgId: string } | null {
    if (this.denyEditsLocked()) {
      return null;
    }
    if (this.findLayer(layerId) === null) {
      return null;
    }
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.frameCount) {
      return null;
    }
    const key = animationCellKey(layerId, frame);
    const contentId = this.cells.get(key);
    const content = contentId === undefined ? undefined : this.contents.get(contentId);
    if (content !== undefined) {
      if (content.textId !== null || content.svgId !== null) {
        return null;
      }
      if (content.textureId !== null) {
        if (!this.isTextureBlank(content.textureId)) {
          return null;
        }
        let shared = false;
        for (const other of this.contents.values()) {
          if (other !== content && other.textureId === content.textureId) {
            shared = true;
            break;
          }
        }
        if (!shared) {
          this.textures.delete(content.textureId);
        }
        content.textureId = null;
      }
      const svgId = this.createSvgEntry(svg, name);
      content.svgId = svgId;
      this.ensureSvgRaster(svgId);
      this.syncAllLayerRenders();
      this.refreshLayerStacking();
      this.render();
      this.onPixelsChanged();
      this.onLayersChanged?.();
      return { contentId: content.id, svgId };
    }
    const svgId = this.createSvgEntry(svg, name);
    const createdId = this.nextContentId();
    this.contents.set(createdId, {
      id: createdId,
      name: `C${this.contentCounter - 1}`,
      textureId: null,
      textId: null,
      svgId,
      model3dId: null,
      flyCam: null,
      tilemapId: null,
      transform: { ...IDENTITY_LAYER_TRANSFORM },
    });
    this.cells.set(key, createdId);
    this.ensureSvgRaster(svgId);
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return { contentId: createdId, svgId };
  }

  /**
   * Store a decoded raster image as a new paintable texture content in the
   * cell. Follows the SVG/model convention: an existing empty content (or
   * one holding only a blank texture, dropped when unshared) is reused,
   * anything else refuses with null so existing work is never destroyed.
   */
  ensureImageContent(
    layerId: string,
    frame: number,
    width: number,
    height: number,
    buffer: Uint8ClampedArray,
    name?: string,
  ): { contentId: string; textureId: string } | null {
    if (this.denyEditsLocked()) {
      return null;
    }
    if (this.findLayer(layerId) === null) {
      return null;
    }
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.frameCount) {
      return null;
    }
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
      return null;
    }
    if (buffer.length !== width * height * 4) {
      return null;
    }
    const key = animationCellKey(layerId, frame);
    const contentId = this.cells.get(key);
    const content = contentId === undefined ? undefined : this.contents.get(contentId);
    if (content !== undefined) {
      if (
        content.textId !== null ||
        content.svgId !== null ||
        content.model3dId !== null ||
        content.tilemapId !== null
      ) {
        return null;
      }
      if (content.textureId !== null) {
        if (!this.isTextureBlank(content.textureId)) {
          return null;
        }
        let shared = false;
        for (const other of this.contents.values()) {
          if (other !== content && other.textureId === content.textureId) {
            shared = true;
            break;
          }
        }
        if (!shared) {
          this.textures.delete(content.textureId);
        }
        content.textureId = null;
      }
      const textureId = this.nextTextureId();
      this.textures.set(textureId, {
        id: textureId,
        name: this.nextTextureName(),
        width,
        height,
        buffer: new Uint8ClampedArray(buffer),
      });
      content.textureId = textureId;
      if (name !== undefined && name !== "") {
        content.name = name;
      }
      this.syncAllLayerRenders();
      this.refreshLayerStacking();
      this.render();
      this.onPixelsChanged();
      this.onLayersChanged?.();
      return { contentId: content.id, textureId };
    }
    const textureId = this.nextTextureId();
    this.textures.set(textureId, {
      id: textureId,
      name: this.nextTextureName(),
      width,
      height,
      buffer: new Uint8ClampedArray(buffer),
    });
    const createdId = this.nextContentId();
    this.contents.set(createdId, {
      id: createdId,
      name: name ?? `C${this.contentCounter - 1}`,
      textureId,
      textId: null,
      svgId: null,
      model3dId: null,
      flyCam: null,
      tilemapId: null,
      transform: { ...IDENTITY_LAYER_TRANSFORM },
    });
    this.cells.set(key, createdId);
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return { contentId: createdId, textureId };
  }

  /**
   * Kick off the asynchronous raster decode for a vector entry (no-op when
   * cached or already in flight). Refreshes the canvas when it arrives.
   */
  ensureSvgRaster(svgId: string): void {
    const entry = this.svgs.get(svgId);
    if (entry === undefined || this.svgRasters.has(svgId) || this.svgPending.has(svgId)) {
      return;
    }
    this.svgPending.add(svgId);
    void this.decodeSvgRaster(svgId, entry.svg).finally(() => {
      this.svgPending.delete(svgId);
    });
  }

  private async decodeSvgRaster(svgId: string, svg: string): Promise<void> {
    // NOTE: <img> decoding (not createImageBitmap, which rejects SVG in
    // headless Chromium) with an object URL; external resources never load.
    let url = "";
    try {
      const dims = parseSvgDimensions(svg) ?? {
        width: GNUMARUS_SVG_DEFAULT_SIZE,
        height: GNUMARUS_SVG_DEFAULT_SIZE,
      };
      const width = Math.min(GNUMARUS_SVG_MAX_DIMENSION, Math.max(1, dims.width));
      const height = Math.min(GNUMARUS_SVG_MAX_DIMENSION, Math.max(1, dims.height));
      const sized = withSvgSize(svg, width, height);
      url = URL.createObjectURL(new Blob([sized], { type: "image/svg+xml" }));
      const image = new Image();
      await new Promise<void>((resolve, reject) => {
        image.onload = (): void => resolve();
        image.onerror = (): void => reject(new Error("undecodable"));
        image.src = url;
      });
      const naturalWidth = Math.max(1, image.naturalWidth || width);
      const naturalHeight = Math.max(1, image.naturalHeight || height);
      const canvas = document.createElement("canvas");
      canvas.width = naturalWidth;
      canvas.height = naturalHeight;
      const context = canvas.getContext("2d");
      if (context === null) {
        return;
      }
      context.drawImage(image, 0, 0);
      const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
      this.svgRasters.set(svgId, {
        buffer: new Uint8ClampedArray(imageData.data),
        width: canvas.width,
        height: canvas.height,
        svg,
      });
      this.syncAllLayerRenders();
      this.refreshLayerStacking();
      this.render();
      this.onPixelsChanged();
      this.onLayersChanged?.();
    } catch {
      // Undecodable SVGs keep their source (openable/savable) but render nothing.
    } finally {
      if (url !== "") {
        URL.revokeObjectURL(url);
      }
    }
  }

  /**
   * Rasterize a vector entry from the cache. Returns null when the async
   * decode has not finished yet (callers should kick ensureSvgRaster).
   */
  rasterizeSvg(svgId: string): { buffer: Uint8ClampedArray; width: number; height: number } | null {
    const entry = this.svgs.get(svgId);
    if (entry === undefined) {
      return null;
    }
    const cached = this.svgRasters.get(svgId);
    if (cached !== undefined && cached.svg === entry.svg) {
      return { buffer: cached.buffer, width: cached.width, height: cached.height };
    }
    return null;
  }

  /** Raster (or intrinsic) size of a vector entry in layout pixels. */
  svgRasterSize(svgId: string): { width: number; height: number } | null {
    const raster = this.rasterizeSvg(svgId);
    if (raster !== null) {
      return { width: raster.width, height: raster.height };
    }
    const entry = this.svgs.get(svgId);
    if (entry === undefined) {
      return null;
    }
    return parseSvgDimensions(entry.svg);
  }

  /** Fixed raster edge for 3D model renders (models carry no intrinsic size). */
  private modelRasterEdge(): number {
    return 512;
  }

  private nextModelId(): string {
    return `model${this.modelCounter++}`;
  }

  private nextModelName(): string {
    return `M${this.modelNameCounter++}`;
  }

  /** All 3D model entries (for pickers), sorted by name. */
  getModel3dEntries(): Array<{ id: string; name: string; ext: string }> {
    return [...this.models3d.values()]
      .map((entry) => ({ id: entry.id, name: entry.name, ext: entry.ext }))
      .sort((left, right) => left.name.localeCompare(right.name));
  }

  /**
   * Resolve a cell for a 3D model import: reuse the cell's empty content
   * (a blank texture is detached, dropped when unshared), or create a
   * fresh model content. Decodes first so failures import nothing (callers
   * show the error toast); non-empty cells are refused outright.
   */
  async ensureModel3dContent(
    layerId: string,
    frame: number,
    name: string,
    ext: string,
    bytes: Uint8Array,
  ): Promise<{ contentId: string; modelId: string } | null> {
    if (this.denyEditsLocked()) {
      return null;
    }
    if (this.findLayer(layerId) === null) {
      return null;
    }
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.frameCount) {
      return null;
    }
    const key = animationCellKey(layerId, frame);
    const contentId = this.cells.get(key);
    const content = contentId === undefined ? undefined : this.contents.get(contentId);
    if (content !== undefined) {
      if (content.textId !== null || content.svgId !== null || content.model3dId !== null) {
        return null;
      }
      if (content.textureId !== null) {
        if (!this.isTextureBlank(content.textureId)) {
          return null;
        }
        let shared = false;
        for (const other of this.contents.values()) {
          if (other !== content && other.textureId === content.textureId) {
            shared = true;
            break;
          }
        }
        if (!shared) {
          this.textures.delete(content.textureId);
        }
        content.textureId = null;
      }
    }
    const view = { ...GNUMARUS_MODEL3D_DEFAULT_VIEW };
    const lighting = this.modelLighting;
    const raster = await this.decodeModel3d(ext, bytes, view, null, lighting);
    if (raster === null) {
      return null;
    }
    const modelId = this.nextModelId();
    this.models3d.set(modelId, {
      id: modelId,
      name: name === "" ? this.nextModelName() : name,
      ext,
      bytes: bytes.slice(),
      view,
      lighting,
    });
    this.modelRasters.set(modelId, { ...raster, key: this.modelRasterKey(modelId, view) });
    if (content !== undefined) {
      content.model3dId = modelId;
      this.syncAllLayerRenders();
      this.refreshLayerStacking();
      this.render();
      this.onPixelsChanged();
      this.onLayersChanged?.();
      return { contentId: content.id, modelId };
    }
    const createdId = this.nextContentId();
    this.contents.set(createdId, {
      id: createdId,
      name: `C${this.contentCounter - 1}`,
      textureId: null,
      textId: null,
      svgId: null,
      tilemapId: null,
      model3dId: modelId,
      flyCam: null,
      transform: { ...IDENTITY_LAYER_TRANSFORM },
    });
    this.cells.set(key, createdId);
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return { contentId: createdId, modelId };
  }

  /**
   * Kick off the asynchronous 3D decode for a model entry (no-op when the
   * cached raster matches the effective view or a decode is in flight).
   * Refreshes the canvas when the raster arrives.
   */
  ensureModelRaster(modelId: string): void {
    const entry = this.models3d.get(modelId);
    if (entry === undefined || this.modelPending.has(modelId)) {
      return;
    }
    const view = this.effectiveModelView(modelId);
    if (view === null) {
      return;
    }
    const key = this.modelRasterKey(modelId, view);
    const cached = this.modelRasters.get(modelId);
    if (cached !== undefined && cached.key === key) {
      return;
    }
    this.modelPending.add(modelId);
    const eye = this.flyCameraEye(modelId);
    const lighting = this.models3d.get(modelId)?.lighting ?? DEFAULT_STORAGE_SETTINGS.modelLighting;
    void this.decodeModel3d(entry.ext, entry.bytes, view, eye, lighting)
      .then((raster) => {
        if (raster !== null && this.effectiveModelViewKey(modelId) === key) {
          this.modelRasters.set(modelId, { ...raster, key });
          this.syncAllLayerRenders();
          this.refreshLayerStacking();
          this.render();
          this.onPixelsChanged();
          this.onLayersChanged?.();
        }
      })
      .finally(() => {
        this.modelPending.delete(modelId);
        // A drag may have moved the view while the decode was in flight;
        // kick off a follow-up render so the final angle is not skipped.
        if (this.effectiveModelViewKey(modelId) !== key) {
          this.ensureModelRaster(modelId);
        }
      });
  }

  /** Effective orbit view: the pending gesture view wins over the stored one. */
  private effectiveModelView(modelId: string): GnumarusModel3dView | null {
    if (this.modelOrbit !== null && this.modelOrbit.modelId === modelId) {
      return { ...this.modelOrbit.view };
    }
    const entry = this.models3d.get(modelId);
    return entry === undefined ? null : { ...entry.view };
  }

  /** Cache key for a model raster: orbit view, per-model lighting and fly pose. */
  private modelRasterKey(modelId: string, view: GnumarusModel3dView): string {
    const lighting = this.models3d.get(modelId)?.lighting ?? DEFAULT_STORAGE_SETTINGS.modelLighting;
    return modelViewKey(view, lighting) + this.flyRasterKey(modelId);
  }

  /** Cache key of the current effective view (or null when missing). */
  private effectiveModelViewKey(modelId: string): string | null {
    const view = this.effectiveModelView(modelId);
    return view === null ? null : this.modelRasterKey(modelId, view);
  }

  /**
   * Rasterize a 3D model entry from the cache (effective view). Returns null
   * when no matching raster is cached yet (callers kick ensureModelRaster).
   */
  rasterizeModel3d(modelId: string): { buffer: Uint8ClampedArray; width: number; height: number } | null {
    const view = this.effectiveModelView(modelId);
    if (view === null) {
      return null;
    }
    const cached = this.modelRasters.get(modelId);
    if (cached === undefined || cached.key !== this.modelRasterKey(modelId, view)) {
      return null;
    }
    return { buffer: cached.buffer, width: cached.width, height: cached.height };
  }


/** Layout-space size of a 3D model raster (fixed edge; ready or not). */
  model3dRasterSize(modelId: string): { width: number; height: number } | null {
    const raster = this.rasterizeModel3d(modelId);
    if (raster !== null) {
      return { width: raster.width, height: raster.height };
    }
    if (!this.models3d.has(modelId)) {
      return null;
    }
    const edge = this.modelRasterEdge();
    return { width: edge, height: edge };
  }

  /** Stored (committed) orbit view of a model entry, or null. */
  getModelView(modelId: string): GnumarusModel3dView | null {
    const entry = this.models3d.get(modelId);
    return entry === undefined ? null : { ...entry.view };
  }

  /** Live orbit view for the options bar: pending gesture wins, else the stored view. */
  getModelViewForActiveCell(): GnumarusModel3dView | null {
    const layer = this.activeLayer();
    if (layer === null) {
      return null;
    }
    const modelId = this.getCellModel3dId(layer.id, this.currentFrame);
    if (modelId === null) {
      return null;
    }
    if (this.modelOrbit !== null && this.modelOrbit.modelId === modelId) {
      return { ...this.modelOrbit.view };
    }
    return this.getModelView(modelId);
  }

  /**
   * Apply a per-pixel color mapping to the active cell texture (adjustments,
   * invert). Honors channel locks like paint; empty cells are refused.
   * One undoable history entry on change.
   */
  adjustCurrentCellPixels(
    transform: (r: number, g: number, b: number, a: number) => [number, number, number, number],
  ): "adjusted" | "unchanged" | "empty" {
    if (this.denyEditsLocked()) {
      return "unchanged";
    }
    const layer = this.activeLayer();
    if (layer === null) {
      return "empty";
    }
    if (this.isCellContentEmpty(layer.id, this.currentFrame)) {
      return "empty";
    }
    if (this.denyPaintOnDerived()) {
      return "empty";
    }
    const ensured = this.ensureCellContent(layer.id, this.currentFrame);
    if (ensured === null) {
      return "empty";
    }
    const tex = ensured.texture;
    const base = tex.buffer.slice();
    for (let i = 0; i < tex.buffer.length; i += 4) {
      const out = transform(
        tex.buffer[i] as number,
        tex.buffer[i + 1] as number,
        tex.buffer[i + 2] as number,
        tex.buffer[i + 3] as number,
      );
      tex.buffer[i] = out[0];
      tex.buffer[i + 1] = out[1];
      tex.buffer[i + 2] = out[2];
      tex.buffer[i + 3] = out[3];
    }
    // Re-apply channel locks (the mapping runs unlocked like Delete's clear).
    const locked = layer.lockedChannels;
    if (locked.r || locked.g || locked.b || locked.a) {
      for (let i = 0; i < tex.buffer.length; i += 4) {
        if (locked.r) {
          tex.buffer[i] = base[i] as number;
        }
        if (locked.g) {
          tex.buffer[i + 1] = base[i + 1] as number;
        }
        if (locked.b) {
          tex.buffer[i + 2] = base[i + 2] as number;
        }
        if (locked.a) {
          tex.buffer[i + 3] = base[i + 3] as number;
        }
      }
    }
    const diff = computeImageDiff(base, tex.buffer, tex.width, tex.height);
    if (diff === null) {
      this.syncAllLayerRenders();
      this.refreshLayerStacking();
      this.render();
      this.updatePreviews();
      this.emitStats();
      return "unchanged";
    }
    this.history.push({ type: "stroke", layerId: tex.id, diff });
    this.syncAllLayerRenders();
    this.markTextureViewsDirty(tex.id);
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    this.updatePreviews();
    return "adjusted";
  }

  /** Live brightness/contrast dialog session: dialog-open snapshot plus rebase point. */
  private bcSession: GnumarusAdjustSession | null = null;

  /** Live hue/saturation dialog session: dialog-open snapshot plus rebase point. */
  private hsSession: GnumarusAdjustSession | null = null;
  /** Generic image-filter dialog session (same snapshot/commit semantics). */
  private filterSession: GnumarusAdjustSession | null = null;
  /** Filter id owning `filterSession` (previews are id-checked). */
  private filterSessionId: string | null = null;

  /**
   * Begin a live adjust session for the brightness/contrast dialog.
   * When a floating selection is active on the current cell, the session
   * targets the floating content only; otherwise it targets the whole
   * cell texture. False when there is nothing to adjust.
   */
  startBrightnessContrast(): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    return this.beginAdjustSession("bc");
  }

  /**
   * Begin a live adjust session shared by both adjust dialogs: snapshot
   * the target pixels so slider previews can re-apply from a stable base.
   * A floating selection on the current cell wins over the cell texture.
   */
  private beginAdjustSession(into: "bc" | "hs"): boolean {
    const floating = this.floating;
    if (floating !== null && floating.active && this.floatingHomeVisible()) {
      if (!this.materializeFloatingCut()) {
        return false;
      }
      if (
        floating.buffer.length !== floating.width * floating.height * 4 ||
        floating.mask.length !== floating.width * floating.height
      ) {
        return false;
      }
      const session: GnumarusAdjustSession = {
        floating: true,
        textureId: null,
        original: floating.buffer.slice(),
        base: floating.buffer.slice(),
        locked: { r: false, g: false, b: false, a: false },
      };
      if (into === "bc") {
        this.bcSession = session;
      } else {
        this.hsSession = session;
      }
      return true;
    }
    const layer = this.activeLayer();
    if (layer === null) {
      return false;
    }
    if (this.isCellContentEmpty(layer.id, this.currentFrame)) {
      return false;
    }
    if (this.denyPaintOnDerived()) {
      return false;
    }
    const ensured = this.ensureCellContent(layer.id, this.currentFrame);
    if (ensured === null) {
      return false;
    }
    const tex = ensured.texture;
    const session: GnumarusAdjustSession = {
      floating: false,
      textureId: tex.id,
      original: tex.buffer.slice(),
      base: tex.buffer.slice(),
      locked: { ...layer.lockedChannels },
    };
    if (into === "bc") {
      this.bcSession = session;
    } else {
      this.hsSession = session;
    }
    return true;
  }

  /**
   * Resolve a session to its live pixel buffer, or null when the target
   * is gone or was resized/replaced mid-dialog (e.g. a padded floating
   * selection). Sessions snapshot their pixels, never live references.
   */
  private resolveAdjustTarget(session: GnumarusAdjustSession): GnumarusAdjustTarget | null {
    if (!session.floating) {
      const tex = session.textureId === null ? undefined : this.textures.get(session.textureId);
      if (tex === undefined || tex.buffer.length !== session.base.length) {
        return null;
      }
      return { buffer: tex.buffer, width: tex.width, height: tex.height, mask: null, textureId: tex.id };
    }
    const floating = this.floating;
    if (
      floating === null ||
      !floating.active ||
      floating.buffer.length !== session.base.length ||
      floating.buffer.length !== floating.width * floating.height * 4 ||
      floating.mask.length !== floating.width * floating.height
    ) {
      return null;
    }
    return {
      buffer: floating.buffer,
      width: floating.width,
      height: floating.height,
      mask: floating.mask,
      textureId: null,
    };
  }

  /** Re-render a session target after its pixels changed (no history). */
  private refreshAdjustTarget(target: GnumarusAdjustTarget): void {
    if (target.textureId !== null) {
      this.markTextureViewsDirty(target.textureId);
      this.render();
      this.updatePreviews();
      this.emitStats();
      return;
    }
    this.uploadFloatingAdjustTarget(target);
    this.syncFloatingPlane();
    this.render();
    this.updatePreviews();
    this.emitStats();
  }

  /**
   * Re-apply brightness/contrast levels over the session rebase point and
   * show the result on canvas (preview, no history entry). Out-of-range
   * levels are clamped. False when no session is active.
   */
  previewBrightnessContrast(brightness: number, contrast: number): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const session = this.bcSession;
    if (session === null) {
      return false;
    }
    const target = this.resolveAdjustTarget(session);
    if (target === null) {
      return false;
    }
    const levels = clampAdjustLevels({ brightness, contrast });
    this.applyAdjustLevels(target.buffer, session.base, session.base, levels, session.locked, target.mask);
    this.refreshAdjustTarget(target);
    return true;
  }

  /**
   * Map every pixel of `dst` from `src` through brightness/contrast levels,
   * then restore locked channels from `ref` (same masking as Delete's
   * clear and `adjustCurrentCellPixels`). A non-null selection mask limits
   * the mapping (and the lock restore) to masked pixels.
   */
  private applyAdjustLevels(
    dst: Uint8ClampedArray,
    src: Uint8ClampedArray,
    ref: Uint8ClampedArray,
    levels: GnumarusAdjustLevels,
    locked: GnumarusChannelLock,
    mask: Uint8Array | null = null,
  ): void {
    if (mask !== null) {
      dst.set(src);
    }
    for (let i = 0, at = 0; i < dst.length; i += 4, at += 1) {
      if (mask !== null && (mask[at] ?? 0) === 0) {
        continue;
      }
      const out = adjustPixel(
        src[i] as number,
        src[i + 1] as number,
        src[i + 2] as number,
        src[i + 3] as number,
        levels,
      );
      dst[i] = out[0];
      dst[i + 1] = out[1];
      dst[i + 2] = out[2];
      dst[i + 3] = out[3];
    }
    if (locked.r || locked.g || locked.b || locked.a) {
      for (let i = 0, at = 0; i < dst.length; i += 4, at += 1) {
        if (mask !== null && (mask[at] ?? 0) === 0) {
          continue;
        }
        if (locked.r) {
          dst[i] = ref[i] as number;
        }
        if (locked.g) {
          dst[i + 1] = ref[i + 1] as number;
        }
        if (locked.b) {
          dst[i + 2] = ref[i + 2] as number;
        }
        if (locked.a) {
          dst[i + 3] = ref[i + 3] as number;
        }
      }
    }
  }

  /**
   * Rebase the session: the current pixels become the new preview base
   * (Apply keeps the visible change and resets the sliders to a no-op).
   * No history entry; OK commits the whole session at once.
   */
  rebaseBrightnessContrast(): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const session = this.bcSession;
    if (session === null) {
      return false;
    }
    const target = this.resolveAdjustTarget(session);
    if (target === null) {
      return false;
    }
    session.base = target.buffer.slice();
    return true;
  }

  /**
   * Commit the session: cell targets get one undoable history entry from
   * the dialog-open snapshot to the current pixels; floating targets stay
   * floating (the eventual merge bakes one undo entry, like feather/grow).
   * Clears the session.
   */
  commitBrightnessContrast(): "adjusted" | "unchanged" | "empty" {
    if (this.denyEditsLocked()) {
      return "unchanged";
    }
    const session = this.bcSession;
    this.bcSession = null;
    if (session === null) {
      return "empty";
    }
    return this.commitAdjustSession(session);
  }

  /**
   * Revert to the dialog-open snapshot and clear the session (Cancel or
   * dialog dismiss). No history entry. False when no session is active.
   */
  cancelBrightnessContrast(): boolean {
    const session = this.bcSession;
    this.bcSession = null;
    if (session === null) {
      return false;
    }
    return this.cancelAdjustSession(session);
  }

  /**
   * Commit a resolved session: diff the dialog-open snapshot against the
   * current pixels. Cell textures push one undoable history entry;
   * floating selections stay floating (merge bakes the undo entry).
   */
  private commitAdjustSession(session: GnumarusAdjustSession): "adjusted" | "unchanged" | "empty" {
    const target = this.resolveAdjustTarget(session);
    if (target === null) {
      return "empty";
    }
    const diff = computeImageDiff(session.original, target.buffer, target.width, target.height);
    if (diff === null) {
      if (target.textureId !== null) {
        this.syncAllLayerRenders();
        this.refreshLayerStacking();
      } else {
        this.uploadFloatingAdjustTarget(target);
        this.syncFloatingPlane();
      }
      this.render();
      this.updatePreviews();
      this.emitStats();
      return "unchanged";
    }
    if (target.textureId === null) {
      this.uploadFloatingAdjustTarget(target);
      this.syncFloatingPlane();
      this.render();
      this.updatePreviews();
      this.emitStats();
      return "adjusted";
    }
    this.history.push({ type: "stroke", layerId: target.textureId, diff });
    this.syncAllLayerRenders();
    this.markTextureViewsDirty(target.textureId);
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    this.updatePreviews();
    return "adjusted";
  }

  /**
   * Revert a resolved session to its dialog-open snapshot (no history).
   * False when the target is gone.
   */
  private cancelAdjustSession(session: GnumarusAdjustSession): boolean {
    const target = this.resolveAdjustTarget(session);
    if (target === null) {
      return false;
    }
    target.buffer.set(session.original);
    if (target.textureId !== null) {
      this.syncAllLayerRenders();
      this.markTextureViewsDirty(target.textureId);
      this.refreshLayerStacking();
    } else {
      this.uploadFloatingAdjustTarget(target);
      this.syncFloatingPlane();
    }
    this.render();
    this.updatePreviews();
    this.emitStats();
    return true;
  }

  /**
   * Start a generic image-filter session: snapshots the current cell (or
   * the floating selection's masked content, like adjust dialogs) so
   * previews can re-apply from a stable base. False for unknown filters
   * or when there is nothing to filter.
   */
  startFilter(id: string): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (getFilterDef(id) === undefined) {
      return false;
    }
    const floating = this.floating;
    if (floating !== null && floating.active && this.floatingHomeVisible()) {
      if (!this.materializeFloatingCut()) {
        return false;
      }
      if (
        floating.buffer.length !== floating.width * floating.height * 4 ||
        floating.mask.length !== floating.width * floating.height
      ) {
        return false;
      }
      this.filterSession = {
        floating: true,
        textureId: null,
        original: floating.buffer.slice(),
        base: floating.buffer.slice(),
        locked: { r: false, g: false, b: false, a: false },
      };
      this.filterSessionId = id;
      return true;
    }
    const layer = this.activeLayer();
    if (layer === null) {
      return false;
    }
    if (this.isCellContentEmpty(layer.id, this.currentFrame)) {
      return false;
    }
    if (this.denyPaintOnDerived()) {
      return false;
    }
    const ensured = this.ensureCellContent(layer.id, this.currentFrame);
    if (ensured === null) {
      return false;
    }
    const tex = ensured.texture;
    this.filterSession = {
      floating: false,
      textureId: tex.id,
      original: tex.buffer.slice(),
      base: tex.buffer.slice(),
      locked: { ...layer.lockedChannels },
    };
    this.filterSessionId = id;
    return true;
  }

  /** Id of the active filter session, or null. */
  getFilterSessionId(): string | null {
    return this.filterSession === null ? null : this.filterSessionId;
  }

  /**
   * Preview a filter run: kernel over the session base, masked like an
   * adjust preview, no history. False without a matching session/target.
   */
  previewFilter(id: string, values: GnumarusFilterValues): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const session = this.filterSession;
    if (session === null || this.filterSessionId !== id) {
      return false;
    }
    const target = this.resolveAdjustTarget(session);
    if (target === null) {
      return false;
    }
    const out = runFilterKernel(id, session.base, target.width, target.height, values);
    if (out === null) {
      return false;
    }
    this.applyFilterResult(target.buffer, session.base, out, session.locked, target.mask);
    this.refreshAdjustTarget(target);
    return true;
  }

  /** Copy the kernel output over the base honoring mask and channel locks. */
  private applyFilterResult(
    dst: Uint8ClampedArray,
    base: Uint8ClampedArray,
    filtered: Uint8ClampedArray,
    locked: GnumarusChannelLock,
    mask: Uint8Array | null,
  ): void {
    if (mask !== null) {
      dst.set(base);
    }
    for (let i = 0, at = 0; i < dst.length; i += 4, at += 1) {
      if (mask !== null && (mask[at] ?? 0) === 0) {
        continue;
      }
      dst[i] = filtered[i] ?? 0;
      dst[i + 1] = filtered[i + 1] ?? 0;
      dst[i + 2] = filtered[i + 2] ?? 0;
      dst[i + 3] = filtered[i + 3] ?? 0;
    }
    if (locked.r || locked.g || locked.b || locked.a) {
      for (let i = 0, at = 0; i < dst.length; i += 4, at += 1) {
        if (mask !== null && (mask[at] ?? 0) === 0) {
          continue;
        }
        if (locked.r) {
          dst[i] = base[i] ?? 0;
        }
        if (locked.g) {
          dst[i + 1] = base[i + 1] ?? 0;
        }
        if (locked.b) {
          dst[i + 2] = base[i + 2] ?? 0;
        }
        if (locked.a) {
          dst[i + 3] = base[i + 3] ?? 0;
        }
      }
    }
  }

  /** Rebase the filter session: current pixels become the new preview base. */
  rebaseFilter(): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const session = this.filterSession;
    if (session === null) {
      return false;
    }
    const target = this.resolveAdjustTarget(session);
    if (target === null) {
      return false;
    }
    session.preApply = session.base.slice();
    session.base = target.buffer.slice();
    return true;
  }

  /**
   * Commit the filter session: one undoable history entry for cell targets;
   * floating targets stay floating (merge bakes the undo entry).
   */
  commitFilter(): "adjusted" | "unchanged" | "empty" {
    if (this.denyEditsLocked()) {
      return "unchanged";
    }
    const session = this.filterSession;
    this.filterSession = null;
    this.filterSessionId = null;
    if (session === null) {
      return "empty";
    }
    return this.commitAdjustSession(session);
  }

  /**
   * Revert and clear the filter session: back to the dialog-open pixels
   * when never applied, otherwise back to the pre-last-Apply pixels.
   */
  cancelFilter(): boolean {
    const session = this.filterSession;
    this.filterSession = null;
    this.filterSessionId = null;
    if (session === null) {
      return false;
    }
    if (session.preApply !== undefined && session.preApply !== null) {
      session.original = session.preApply;
    }
    return this.cancelAdjustSession(session);
  }

  /**
   * Rebase a resolved session: the current pixels become the new preview
   * base (Apply). False when the target is gone.
   */
  private rebaseAdjustSession(session: GnumarusAdjustSession): boolean {
    const target = this.resolveAdjustTarget(session);
    if (target === null) {
      return false;
    }
    session.base = target.buffer.slice();
    return true;
  }

  /**
   * Upload floating adjust pixels to the floating plane (recreating it
   * when the buffer object was replaced mid-session).
   */
  private uploadFloatingAdjustTarget(target: GnumarusAdjustTarget): void {
    if (
      this.floatingTexture !== null &&
      this.floatingPlaneFor === this.floating &&
      this.floating !== null &&
      (this.floatingTexture.image as unknown as { data?: unknown }).data === target.buffer
    ) {
      this.floatingTexture.needsUpdate = true;
      return;
    }
    this.disposeFloatingPlane();
  }

  /**
   * Begin a live hue/saturation session. When a floating selection is
   * active on the current cell the session targets the floating content
   * only; otherwise it targets the whole cell texture.
   */
  startHslAdjust(): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    return this.beginAdjustSession("hs");
  }

  /**
   * Re-apply hue/saturation/lightness/alpha offsets over the session
   * rebase point and show the result on canvas (preview, no history
   * entry). Out-of-range levels are clamped. False when no session.
   */
  previewHslAdjust(
    hue: number,
    saturation: number,
    lightness: number,
    alpha: number,
    model: GnumarusHslAdjustModel,
    mode: GnumarusHslAdjustMode,
  ): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const session = this.hsSession;
    if (session === null) {
      return false;
    }
    const target = this.resolveAdjustTarget(session);
    if (target === null) {
      return false;
    }
    const levels = clampHslAdjustLevels({ hue, saturation, lightness, alpha });
    const dst = target.buffer;
    const src = session.base;
    const mask = target.mask;
    if (mask !== null) {
      dst.set(src);
    }
    for (let i = 0, at = 0; i < dst.length; i += 4, at += 1) {
      if (mask !== null && (mask[at] ?? 0) === 0) {
        continue;
      }
      const out = adjustPixelHsl(
        src[i] as number,
        src[i + 1] as number,
        src[i + 2] as number,
        src[i + 3] as number,
        levels,
        model,
        mode,
      );
      dst[i] = out[0];
      dst[i + 1] = out[1];
      dst[i + 2] = out[2];
      dst[i + 3] = out[3];
    }
    const locked = session.locked;
    if (locked.r || locked.g || locked.b || locked.a) {
      for (let i = 0, at = 0; i < dst.length; i += 4, at += 1) {
        if (mask !== null && (mask[at] ?? 0) === 0) {
          continue;
        }
        if (locked.r) {
          dst[i] = src[i] as number;
        }
        if (locked.g) {
          dst[i + 1] = src[i + 1] as number;
        }
        if (locked.b) {
          dst[i + 2] = src[i + 2] as number;
        }
        if (locked.a) {
          dst[i + 3] = src[i + 3] as number;
        }
      }
    }
    this.refreshAdjustTarget(target);
    return true;
  }

  /**
   * Rebase the session: the current pixels become the new preview base
   * (Apply keeps the visible change and resets the sliders to a no-op).
   * No history entry; OK commits the whole session at once.
   */
  rebaseHslAdjust(): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const session = this.hsSession;
    return session !== null && this.rebaseAdjustSession(session);
  }

  /**
   * Commit the session: cell textures get one undoable history entry;
   * floating selections stay floating (the merge bakes the undo entry).
   * Clears the session.
   */
  commitHslAdjust(): "adjusted" | "unchanged" | "empty" {
    if (this.denyEditsLocked()) {
      return "unchanged";
    }
    const session = this.hsSession;
    this.hsSession = null;
    if (session === null) {
      return "empty";
    }
    return this.commitAdjustSession(session);
  }

  /**
   * Revert to the dialog-open snapshot and clear the session (Cancel or
   * dialog dismiss). No history entry. False when no session is active.
   */
  cancelHslAdjust(): boolean {
    const session = this.hsSession;
    this.hsSession = null;
    if (session === null) {
      return false;
    }
    return this.cancelAdjustSession(session);
  }

  /** True while an orbit gesture has uncommitted changes. */
  hasUncommittedModelView(): boolean {
    return this.modelOrbit !== null;
  }

  /**
   * Begin (or continue) an orbit gesture on the active cell's model.
   * Returns false when the active cell shows no 3D model.
   */
  startModelOrbit(): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const layer = this.activeLayer();
    if (layer === null) {
      return false;
    }
    const modelId = this.getCellModel3dId(layer.id, this.currentFrame);
    if (modelId === null) {
      return false;
    }
    this.syncModelLighting(modelId);
    if (this.modelOrbit === null || this.modelOrbit.modelId !== modelId) {
      const stored = this.getModelView(modelId);
      if (stored === null) {
        return false;
      }
      this.modelOrbit = { modelId, view: stored };
    }
    return true;
  }

  /** Orbit the pending view by screen pixels (drag right orbits left, drag down tilts up). */
  orbitModel(dx: number, dy: number): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (this.modelOrbit === null) {
      if (!this.startModelOrbit()) {
        return false;
      }
    }
    const orbit = this.modelOrbit;
    if (orbit === null) {
      return false;
    }
    orbit.view.azimuth = normalizeModelAzimuth(orbit.view.azimuth - dx * 0.4);
    orbit.view.elevation = Math.min(89, Math.max(-89, orbit.view.elevation + dy * 0.4));
    this.ensureModelRaster(orbit.modelId);
    this.updatePreviews();
    this.onLayersChanged?.();
    return true;
  }

  /** Dolly the pending view (factor > 1 moves away). */
  zoomModelOrbit(factor: number): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (this.modelOrbit === null) {
      if (!this.startModelOrbit()) {
        return false;
      }
    }
    const orbit = this.modelOrbit;
    if (orbit === null || !(factor > 0) || !Number.isFinite(factor)) {
      return false;
    }
    orbit.view.distance = Math.min(30, Math.max(1.2, orbit.view.distance * factor));
    this.ensureModelRaster(orbit.modelId);
    this.updatePreviews();
    this.onLayersChanged?.();
    return true;
  }

  /** Pan the pending view by screen pixels (grab-style). */
  panModelOrbit(dx: number, dy: number): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (this.modelOrbit === null) {
      if (!this.startModelOrbit()) {
        return false;
      }
    }
    const orbit = this.modelOrbit;
    if (orbit === null) {
      return false;
    }
    const worldPerPixel = (2 * orbit.view.distance * Math.tan(THREE.MathUtils.degToRad(MODEL_ORBIT_FOV_DEG) / 2)) / Math.max(1, this.modelRasterEdge());
    orbit.view.panX = Math.min(10, Math.max(-10, orbit.view.panX - dx * worldPerPixel));
    orbit.view.panY = Math.min(10, Math.max(-10, orbit.view.panY - dy * worldPerPixel));
    this.ensureModelRaster(orbit.modelId);
    this.updatePreviews();
    this.onLayersChanged?.();
    return true;
  }

  /** Reset the pending (or stored) view to the classic 3/4 angle. */
  resetModelView(): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (!this.startModelOrbit()) {
      return false;
    }
    const orbit = this.modelOrbit;
    if (orbit === null) {
      return false;
    }
    orbit.view = { ...GNUMARUS_MODEL3D_DEFAULT_VIEW };
    this.ensureModelRaster(orbit.modelId);
    this.updatePreviews();
    this.onLayersChanged?.();
    return true;
  }

  /** Active fly-camera pose (a copy), or null when not flying. */
  getFlycam(): { modelId: string; yawDeg: number; pitchDeg: number; x: number; y: number; z: number } | null {
    return this.flycam === null ? null : { ...this.flycam };
  }

  /** Default fly pose framing the model like the classic 3/4 view. */
  private defaultFlyPose(): GnumarusFlyPose {
    const direction = modelViewDirection(
      GNUMARUS_MODEL3D_DEFAULT_VIEW.azimuth,
      GNUMARUS_MODEL3D_DEFAULT_VIEW.elevation,
    );
    return flyPoseFromDirection(
      [direction.x, direction.y, direction.z],
      GNUMARUS_MODEL3D_DEFAULT_VIEW.distance,
      [0, 0, 0],
    );
  }

  /**
   * Enter fly-camera mode on the active cell's model, keeping the current
   * pose when already flying it. False when the active cell holds no model.
   */
  enterFlycam(): boolean {
    const layer = this.activeLayer();
    const modelId = layer === null ? null : this.getCellModel3dId(layer.id, this.currentFrame);
    if (modelId === null || !this.models3d.has(modelId)) {
      return false;
    }
    this.syncModelLighting(modelId);
    if (this.flycam === null || this.flycam.modelId !== modelId) {
      const contentId = layer === null ? undefined : this.cells.get(animationCellKey(layer.id, this.currentFrame));
      const saved = contentId === undefined ? undefined : this.contents.get(contentId)?.flyCam;
      if (saved !== undefined && saved !== null) {
        this.flycam = { modelId, yawDeg: saved.yawDeg, pitchDeg: saved.pitchDeg, x: saved.x, y: saved.y, z: saved.z };
      } else {
        const view = this.effectiveModelView(modelId) ?? { ...GNUMARUS_MODEL3D_DEFAULT_VIEW };
        const direction = modelViewDirection(view.azimuth, view.elevation);
        const pose = flyPoseFromDirection(
          [direction.x, direction.y, direction.z],
          view.distance,
          [view.panX, view.panY, 0],
        );
        this.flycam = { modelId, ...pose };
      }
      this.ensureModelRaster(modelId);
    }
    return true;
  }

  /** Leave fly-camera mode. The pose stays saved on the cell's content. */
  exitFlycam(): void {
    this.flycam = null;
    this.flyLookDrag = null;
    this.stopFlyHold();
  }

  /** Eye (position + look target) driving the rasterizer while flying. */
  private flyCameraEye(modelId: string): { position: [number, number, number]; target: [number, number, number] } | null {
    const fly = this.flycam;
    if (fly === null || fly.modelId !== modelId) {
      return null;
    }
    const forward = flyForward(fly.yawDeg, fly.pitchDeg);
    return {
      position: [fly.x, fly.y, fly.z],
      target: [fly.x + forward[0], fly.y + forward[1], fly.z + forward[2]],
    };
  }

  /** Cache key suffix pinning a model raster to the active fly pose. */
  private flyRasterKey(modelId: string): string {
    const fly = this.flycam;
    if (fly === null || fly.modelId !== modelId) {
      return "";
    }
    const rounded = (value: number): number => Math.round(value * 1000) / 1000;
    return `:fly:${rounded(fly.yawDeg)},${rounded(fly.pitchDeg)},${rounded(fly.x)},${rounded(fly.y)},${rounded(fly.z)}`;
  }

  /**
   * Stamp the current default shading onto a model touched by the model
   * transform or fly camera tools. Returns true when the stored lighting
   * changed (the raster cache key covers it, so the next ensure re-renders).
   */
  private syncModelLighting(modelId: string): boolean {
    const entry = this.models3d.get(modelId);
    if (entry === undefined || entry.lighting === this.modelLighting) {
      return false;
    }
    entry.lighting = this.modelLighting;
    this.onPixelsChanged?.();
    return true;
  }

  /** Persist the live fly pose onto the active cell's content. */
  private persistFlyPose(): void {
    const fly = this.flycam;
    if (fly === null) {
      return;
    }
    const layer = this.activeLayer();
    const contentId =
      layer === null ? undefined : this.cells.get(animationCellKey(layer.id, this.currentFrame));
    const content = contentId === undefined ? undefined : this.contents.get(contentId);
    if (content === undefined) {
      return;
    }
    content.flyCam = { yawDeg: fly.yawDeg, pitchDeg: fly.pitchDeg, x: fly.x, y: fly.y, z: fly.z };
    this.onPixelsChanged?.();
  }

  /** Fly the camera: forward/right/up steps in camera space. */
  flyMove(forwardAmount: number, rightAmount: number, upAmount: number): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const fly = this.flycam;
    if (fly === null || !this.models3d.has(fly.modelId)) {
      return false;
    }
    this.syncModelLighting(fly.modelId);
    if (forwardAmount === 0 && rightAmount === 0 && upAmount === 0) {
      return false;
    }
    const forward = flyForward(fly.yawDeg, fly.pitchDeg);
    const right = flyRight(forward);
    fly.x += (forward[0] * forwardAmount + right[0] * rightAmount) * FLY_MOVE_STEP;
    fly.y += (forward[1] * forwardAmount + upAmount) * FLY_MOVE_STEP;
    fly.z += (forward[2] * forwardAmount + right[2] * rightAmount) * FLY_MOVE_STEP;
    this.persistFlyPose();
    this.ensureModelRaster(fly.modelId);
    this.updatePreviews();
    this.onLayersChanged?.();
    return true;
  }

  /** Turn the camera from a mouse drag: right looks right, up looks up. */
  flyLook(dxPixels: number, dyPixels: number): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const fly = this.flycam;
    if (fly === null || !this.models3d.has(fly.modelId)) {
      return false;
    }
    this.syncModelLighting(fly.modelId);
    if (dxPixels === 0 && dyPixels === 0) {
      return false;
    }
    fly.yawDeg -= dxPixels * FLY_LOOK_DEG_PER_PX;
    fly.pitchDeg = Math.max(
      -FLY_MAX_PITCH_DEG,
      Math.min(FLY_MAX_PITCH_DEG, fly.pitchDeg + dyPixels * FLY_LOOK_DEG_PER_PX),
    );
    this.persistFlyPose();
    this.ensureModelRaster(fly.modelId);
    this.updatePreviews();
    this.onLayersChanged?.();
    return true;
  }

  /** Orbit left (+1) or right (-1) around a point ahead of the camera. */
  flyOrbit(direction: 1 | -1): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const fly = this.flycam;
    if (fly === null || !this.models3d.has(fly.modelId)) {
      return false;
    }
    this.syncModelLighting(fly.modelId);
    const moved = flyOrbitPose(
      { yawDeg: fly.yawDeg, pitchDeg: fly.pitchDeg, x: fly.x, y: fly.y, z: fly.z },
      direction,
    );
    fly.yawDeg = moved.yawDeg;
    fly.pitchDeg = moved.pitchDeg;
    fly.x = moved.x;
    fly.y = moved.y;
    fly.z = moved.z;
    this.persistFlyPose();
    this.ensureModelRaster(fly.modelId);
    this.updatePreviews();
    this.onLayersChanged?.();
    return true;
  }

  /** Turn the camera in place: positive yaw turns left, positive pitch looks down. */
  flyLookByDegrees(yawDeltaDeg: number, pitchDeltaDeg: number): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const fly = this.flycam;
    if (fly === null || !this.models3d.has(fly.modelId)) {
      return false;
    }
    this.syncModelLighting(fly.modelId);
    if (yawDeltaDeg === 0 && pitchDeltaDeg === 0) {
      return false;
    }
    const moved = flyLookByDegrees(
      { yawDeg: fly.yawDeg, pitchDeg: fly.pitchDeg, x: fly.x, y: fly.y, z: fly.z },
      yawDeltaDeg,
      pitchDeltaDeg,
    );
    fly.yawDeg = moved.yawDeg;
    fly.pitchDeg = moved.pitchDeg;
    this.persistFlyPose();
    this.ensureModelRaster(fly.modelId);
    this.updatePreviews();
    this.onLayersChanged?.();
    return true;
  }

  /** Reset the fly pose to the classic 3/4 framing for the active model. */
  flyResetView(): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const fly = this.flycam;
    if (fly === null || !this.models3d.has(fly.modelId)) {
      return false;
    }
    this.syncModelLighting(fly.modelId);
    const reset = this.defaultFlyPose();
    fly.yawDeg = reset.yawDeg;
    fly.pitchDeg = reset.pitchDeg;
    fly.x = reset.x;
    fly.y = reset.y;
    fly.z = reset.z;
    this.persistFlyPose();
    this.ensureModelRaster(fly.modelId);
    this.updatePreviews();
    this.onLayersChanged?.();
    return true;
  }

  /** Keyboard codes driving the fly camera while held (KeyJ/KeyL turn, KeyI/KeyK pitch). */
  private static readonly FLY_HELD_CODES = new Set([
    "KeyW",
    "KeyA",
    "KeyS",
    "KeyD",
    "KeyQ",
    "KeyE",
    "KeyZ",
    "KeyC",
    "KeyJ",
    "KeyL",
    "KeyI",
    "KeyK",
  ]);

  /**
   * Press a fly-camera key: applies one discrete step immediately (shared
   * with key repeat, which stays a no-op while held) and starts the
   * hold-to-move loop. False when not flying or for unknown codes.
   */
  flyPressKey(code: string): boolean {
    const fly = this.flycam;
    if (fly === null || !this.models3d.has(fly.modelId)) {
      return false;
    }
    if (!GnumarusCanvasEngine.FLY_HELD_CODES.has(code)) {
      return false;
    }
    if (this.flyHeld.has(code)) {
      return true;
    }
    this.flyHeld.add(code);
    this.applyFlyKeyStep(code);
    this.startFlyHoldLoop();
    return true;
  }

  /** Release a held fly-camera key, stopping the hold loop when none remain. */
  flyReleaseKey(code: string): void {
    if (!this.flyHeld.delete(code)) {
      return;
    }
    if (this.flyHeld.size === 0) {
      this.stopFlyHoldLoop();
    }
  }

  /** Stop hold-to-move and forget held keys (tool switch, load, blur, exit). */
  private stopFlyHold(): void {
    this.flyHeld.clear();
    this.stopFlyHoldLoop();
  }

  private stopFlyHoldLoop(): void {
    if (this.flyHoldRaf !== null) {
      cancelAnimationFrame(this.flyHoldRaf);
      this.flyHoldRaf = null;
    }
  }

  private startFlyHoldLoop(): void {
    if (this.flyHoldRaf !== null || this.flyHeld.size === 0 || this.disposed) {
      return;
    }
    this.flyHoldLastMs = performance.now();
    this.flyHoldRaf = requestAnimationFrame(this.flyHoldTick);
  }

  /** One discrete step for a freshly pressed fly key (mirrors the old keydown moves). */
  private applyFlyKeyStep(code: string): void {
    switch (code) {
      case "KeyW":
        this.flyMove(1, 0, 0);
        break;
      case "KeyS":
        this.flyMove(-1, 0, 0);
        break;
      case "KeyA":
        this.flyMove(0, -1, 0);
        break;
      case "KeyD":
        this.flyMove(0, 1, 0);
        break;
      case "KeyQ":
        this.flyMove(0, 0, -1);
        break;
      case "KeyE":
        this.flyMove(0, 0, 1);
        break;
      case "KeyZ":
        this.flyOrbit(1);
        break;
      case "KeyC":
        this.flyOrbit(-1);
        break;
      case "KeyJ":
        this.flyLookByDegrees(FLY_KEY_STEP_DEG, 0);
        break;
      case "KeyL":
        this.flyLookByDegrees(-FLY_KEY_STEP_DEG, 0);
        break;
      case "KeyI":
        this.flyLookByDegrees(0, -FLY_KEY_STEP_DEG);
        break;
      case "KeyK":
        this.flyLookByDegrees(0, FLY_KEY_STEP_DEG);
        break;
      default:
        break;
    }
  }

  /** Continuous hold-to-move frame: scales the same steps by elapsed time. */
  private readonly flyHoldTick = (nowMs: number): void => {
    this.flyHoldRaf = null;
    const fly = this.flycam;
    if (fly === null || !this.models3d.has(fly.modelId) || this.flyHeld.size === 0 || this.disposed) {
      this.flyHeld.clear();
      return;
    }
    this.syncModelLighting(fly.modelId);
    const dtSec = Math.min(0.1, Math.max(0, (nowMs - this.flyHoldLastMs) / 1000));
    this.flyHoldLastMs = nowMs;
    let forwardUnits = 0;
    let rightUnits = 0;
    let upUnits = 0;
    let orbitDeg = 0;
    let yawDeg = 0;
    let pitchDeg = 0;
    for (const code of this.flyHeld) {
      switch (code) {
        case "KeyW":
          forwardUnits += FLY_MOVE_SPEED_UNITS_PER_SEC * dtSec;
          break;
        case "KeyS":
          forwardUnits -= FLY_MOVE_SPEED_UNITS_PER_SEC * dtSec;
          break;
        case "KeyD":
          rightUnits += FLY_MOVE_SPEED_UNITS_PER_SEC * dtSec;
          break;
        case "KeyA":
          rightUnits -= FLY_MOVE_SPEED_UNITS_PER_SEC * dtSec;
          break;
        case "KeyE":
          upUnits += FLY_MOVE_SPEED_UNITS_PER_SEC * dtSec;
          break;
        case "KeyQ":
          upUnits -= FLY_MOVE_SPEED_UNITS_PER_SEC * dtSec;
          break;
        case "KeyZ":
          orbitDeg += FLY_TURN_SPEED_DEG_PER_SEC * dtSec;
          break;
        case "KeyC":
          orbitDeg -= FLY_TURN_SPEED_DEG_PER_SEC * dtSec;
          break;
        case "KeyJ":
          yawDeg += FLY_TURN_SPEED_DEG_PER_SEC * dtSec;
          break;
        case "KeyL":
          yawDeg -= FLY_TURN_SPEED_DEG_PER_SEC * dtSec;
          break;
        case "KeyI":
          pitchDeg -= FLY_PITCH_SPEED_DEG_PER_SEC * dtSec;
          break;
        case "KeyK":
          pitchDeg += FLY_PITCH_SPEED_DEG_PER_SEC * dtSec;
          break;
        default:
          break;
      }
    }
    let changed = false;
    if (orbitDeg !== 0) {
      const moved = flyOrbitByDegrees(
        { yawDeg: fly.yawDeg, pitchDeg: fly.pitchDeg, x: fly.x, y: fly.y, z: fly.z },
        orbitDeg,
      );
      fly.yawDeg = moved.yawDeg;
      fly.pitchDeg = moved.pitchDeg;
      fly.x = moved.x;
      fly.y = moved.y;
      fly.z = moved.z;
      changed = true;
    }
    if (yawDeg !== 0 || pitchDeg !== 0) {
      const moved = flyLookByDegrees(
        { yawDeg: fly.yawDeg, pitchDeg: fly.pitchDeg, x: fly.x, y: fly.y, z: fly.z },
        yawDeg,
        pitchDeg,
      );
      fly.yawDeg = moved.yawDeg;
      fly.pitchDeg = moved.pitchDeg;
      changed = true;
    }
    if (forwardUnits !== 0 || rightUnits !== 0 || upUnits !== 0) {
      const forward = flyForward(fly.yawDeg, fly.pitchDeg);
      const right = flyRight(forward);
      fly.x += forward[0] * forwardUnits + right[0] * rightUnits;
      fly.y += forward[1] * forwardUnits + upUnits;
      fly.z += forward[2] * forwardUnits + right[2] * rightUnits;
      changed = true;
    }
    if (changed) {
      this.persistFlyPose();
      this.ensureModelRaster(fly.modelId);
      this.updatePreviews();
      this.onLayersChanged?.();
    }
    this.flyHoldRaf = requestAnimationFrame(this.flyHoldTick);
  };

  /**
   * Commit the pending orbit view to the model entry (single undoable
   * history entry) and refresh. No-op without pending changes.
   */
  commitModelOrbit(): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const orbit = this.modelOrbit;
    if (orbit === null) {
      return false;
    }
    const entry = this.models3d.get(orbit.modelId);
    if (entry === undefined) {
      this.modelOrbit = null;
      return false;
    }
    const before = { ...entry.view };
    if (this.modelRasterKey(orbit.modelId, before) === this.modelRasterKey(orbit.modelId, orbit.view)) {
      this.modelOrbit = null;
      return false;
    }
    entry.view = { ...orbit.view };
    this.modelOrbit = null;
    this.ensureModelRaster(orbit.modelId);
    this.history.push({ type: "model3d-view", view: { modelId: orbit.modelId, before, after: { ...entry.view } } });
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return true;
  }

  /** Discard the pending orbit view and re-render the stored one. */
  cancelModelOrbit(): boolean {
    const orbit = this.modelOrbit;
    if (orbit === null) {
      return false;
    }
    this.modelOrbit = null;
    this.ensureModelRaster(orbit.modelId);
    this.updatePreviews();
    this.onLayersChanged?.();
    return true;
  }

  /** Undo/redo target: replace a model's stored view and re-render it. */
  private applyModelViewForHistory(modelId: string, view: GnumarusModel3dView): boolean {
    const entry = this.models3d.get(modelId);
    if (entry === undefined) {
      return false;
    }
    if (this.modelOrbit !== null && this.modelOrbit.modelId === modelId) {
      this.modelOrbit = null;
    }
    entry.view = { ...view };
    this.ensureModelRaster(modelId);
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    return true;
  }

  private nextTilemapId(): string {
    return `tilemap${this.tilemapCounter++}`;
  }

  private nextTilemapName(): string {
    return `TM${this.tilemapNameCounter++}`;
  }

  /** All tilemap entries (for debugging/inspection), sorted by name. */
  getTilemapEntries(): GnumarusTilemapEntry[] {
    return [...this.tilemaps.values()].sort((left, right) => left.name.localeCompare(right.name));
  }

  /** Tilemap id of a cell's content, or null (read-only: never creates anything). */
  getCellTilemapId(layerId: string, frame: number): string | null {
    const contentId = this.cells.get(animationCellKey(layerId, frame));
    if (contentId === undefined) {
      return null;
    }
    const content = this.contents.get(contentId);
    if (content === undefined || content.tilemapId === null) {
      return null;
    }
    return this.tilemaps.has(content.tilemapId) ? content.tilemapId : null;
  }

  /** Current tile-brush tool state for the options bar and preview. */
  getTileBrush(): {
    tilesetId: string | null;
    tx: number;
    ty: number;
    flipH: boolean;
    flipV: boolean;
    rot: GnumarusTileRotation;
    stageW: number;
    stageH: number;
  } {
    return { ...this.tileBrush };
  }

  /**
   * Effective tileset for the tile window/preview/placement: the active
   * tilemap cell's tileset wins, otherwise the tool-staged one.
   */
  getTileBrushTilesetId(): string | null {
    const layer = this.activeLayer();
    if (layer !== null) {
      const contentId = this.cells.get(animationCellKey(layer.id, this.currentFrame));
      const content = contentId === undefined ? undefined : this.contents.get(contentId);
      if (content?.tilemapId !== undefined && content?.tilemapId !== null) {
        const tilemap = this.tilemaps.get(content.tilemapId);
        if (tilemap !== undefined) {
          return tilemap.tilesetId;
        }
      }
    }
    return this.tileBrush.tilesetId;
  }

  /** Effective tile size: active tilemap's, else the staged tool default. */
  getTileBrushTileSize(): { w: number; h: number } {
    const layer = this.activeLayer();
    if (layer !== null) {
      const contentId = this.cells.get(animationCellKey(layer.id, this.currentFrame));
      const content = contentId === undefined ? undefined : this.contents.get(contentId);
      if (content?.tilemapId !== undefined && content?.tilemapId !== null) {
        const tilemap = this.tilemaps.get(content.tilemapId);
        if (tilemap !== undefined) {
          return { w: tilemap.tileWidth, h: tilemap.tileHeight };
        }
      }
    }
    return { w: this.tileBrush.stageW, h: this.tileBrush.stageH };
  }

  /** Point the tile brush at a tileset (resets tile + transform). */
  setTileBrushTileset(tilesetId: string | null): void {
    if (tilesetId !== null && !this.textures.has(tilesetId)) {
      return;
    }
    this.tileBrush.tilesetId = tilesetId;
    this.tileBrush.tx = 0;
    this.tileBrush.ty = 0;
    this.tileBrush.flipH = false;
    this.tileBrush.flipV = false;
    this.tileBrush.rot = 0;
    this.updatePreviews();
    this.onLayersChanged?.();
  }

  /** Point the tile brush at one tileset cell (resets transform). */
  setTileBrushTile(tx: number, ty: number): void {
    this.tileBrush.tx = Math.max(0, Math.floor(tx));
    this.tileBrush.ty = Math.max(0, Math.floor(ty));
    this.tileBrush.flipH = false;
    this.tileBrush.flipV = false;
    this.tileBrush.rot = 0;
    this.updatePreviews();
    this.onLayersChanged?.();
  }

  /** Rotate the preview tile 90 degrees clockwise (square tiles only). */
  rotateTileBrush(): boolean {
    const { w, h } = this.getTileBrushTileSize();
    if (w !== h) {
      this.onNotice?.("tile-rot-needs-square");
      return false;
    }
    const order: GnumarusTileRotation[] = [0, 90, 180, 270];
    this.tileBrush.rot = order[(order.indexOf(this.tileBrush.rot) + 1) % order.length] as GnumarusTileRotation;
    this.updatePreviews();
    return true;
  }

  /** Flip the preview tile horizontally or vertically. */
  flipTileBrush(axis: "h" | "v"): void {
    if (axis === "h") {
      this.tileBrush.flipH = !this.tileBrush.flipH;
    } else {
      this.tileBrush.flipV = !this.tileBrush.flipV;
    }
    this.updatePreviews();
  }

  /** Stage the tool tile size (applies to the active tilemap too, when any). */
  setTileBrushSize(w: number, h: number): void {
    if (this.denyEditsLocked()) {
      return;
    }
    const tw = Math.min(1024, Math.max(1, Math.floor(w)));
    const th = Math.min(1024, Math.max(1, Math.floor(h)));
    if (!Number.isFinite(tw) || !Number.isFinite(th)) {
      return;
    }
    this.tileBrush.stageW = tw;
    this.tileBrush.stageH = th;
    const layer = this.activeLayer();
    if (layer !== null) {
      const contentId = this.cells.get(animationCellKey(layer.id, this.currentFrame));
      const content = contentId === undefined ? undefined : this.contents.get(contentId);
      const tilemap = content?.tilemapId === undefined || content?.tilemapId === null ? undefined : this.tilemaps.get(content.tilemapId);
      if (tilemap !== undefined && (tilemap.tileWidth !== tw || tilemap.tileHeight !== th)) {
        tilemap.tileWidth = tw;
        tilemap.tileHeight = th;
        tilemap.revision += 1;
        this.tileRasters.delete(tilemap.id);
        this.syncAllLayerRenders();
        this.refreshLayerStacking();
        this.render();
        this.onPixelsChanged();
        this.onLayersChanged?.();
      }
    }
    this.updatePreviews();
  }

  /** Retarget a tilemap at another tileset (keeps placements, bumps revision). */
  setTilemapTileset(layerId: string, frame: number, tilesetId: string): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (this.denyEditIfLayerNotEditable(layerId)) {
      return false;
    }
    const contentId = this.cells.get(animationCellKey(layerId, frame));
    const content = contentId === undefined ? undefined : this.contents.get(contentId);
    const tilemap = content?.tilemapId === undefined || content?.tilemapId === null ? undefined : this.tilemaps.get(content.tilemapId);
    if (tilemap === undefined || !this.textures.has(tilesetId) || tilemap.tilesetId === tilesetId) {
      return false;
    }
    tilemap.tilesetId = tilesetId;
    tilemap.revision += 1;
    this.tileRasters.delete(tilemap.id);
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    return true;
  }

  /**
   * Project pixel under a client point (no layer needed, so tilemaps work
   * on empty cells). Null only for a missing or degenerate view.
   */
  private toProjectPixel(clientX: number, clientY: number): { x: number; y: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const project = screenToProject(
      clientX,
      clientY,
      { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      this.viewTransform(),
    );
    if (project === null) {
      return null;
    }
    return { x: Math.floor(project.x), y: Math.floor(project.y) };
  }

  /**
   * Grid cell under a client point for the given tile size. The viewport
   * project space is centered, so shift by half the project size to get a
   * top-left grid origin matching the layer-space raster. May be negative
   * or off-canvas. Null when unmappable.
   */
  tileGridAt(clientX: number, clientY: number, tw: number, th: number): { x: number; y: number } | null {
    const pixel = this.toProjectPixel(clientX, clientY);
    if (pixel === null || !(tw >= 1) || !(th >= 1)) {
      return null;
    }
    return {
      x: Math.floor((pixel.x + this.imageWidth / 2) / tw),
      y: Math.floor((pixel.y + this.imageHeight / 2) / th),
    };
  }

  /**
   * Create a tilemap content for an empty cell (textureless content reused,
   * blank textures detached like SVG imports). Returns null when the cell
   * already carries anything renderable.
   */
  private ensureTilemapForPlacement(layerId: string, frame: number, tilesetId: string, tw: number, th: number): GnumarusTilemapEntry | null {
    const key = animationCellKey(layerId, frame);
    const contentId = this.cells.get(key);
    const content = contentId === undefined ? undefined : this.contents.get(contentId);
    if (content !== undefined) {
      if (content.textureId !== null) {
        if (!this.isTextureBlank(content.textureId)) {
          return null;
        }
        let shared = false;
        for (const other of this.contents.values()) {
          if (other !== content && other.textureId === content.textureId) {
            shared = true;
            break;
          }
        }
        if (!shared) {
          this.textures.delete(content.textureId);
        }
        content.textureId = null;
      }
      if (content.textId !== null || content.svgId !== null || content.model3dId !== null || content.tilemapId !== null) {
        return null;
      }
      const tilemapId = this.nextTilemapId();
      this.tilemaps.set(tilemapId, {
        id: tilemapId,
        name: this.nextTilemapName(),
        tilesetId,
        tileWidth: tw,
        tileHeight: th,
        tiles: [],
        revision: 1,
      });
      content.tilemapId = tilemapId;
      const created = this.tilemaps.get(tilemapId);
      if (created === undefined) {
        return null;
      }
      return created;
    }
    const tilemapId = this.nextTilemapId();
    this.tilemaps.set(tilemapId, {
      id: tilemapId,
      name: this.nextTilemapName(),
      tilesetId,
      tileWidth: tw,
      tileHeight: th,
      tiles: [],
      revision: 1,
    });
    const createdId = this.nextContentId();
    this.contents.set(createdId, {
      id: createdId,
      name: `C${this.contentCounter - 1}`,
      textureId: null,
      textId: null,
      svgId: null,
      model3dId: null,
      flyCam: null,
      tilemapId,
      transform: { ...IDENTITY_LAYER_TRANSFORM },
    });
    this.cells.set(key, createdId);
    const created = this.tilemaps.get(tilemapId);
    if (created === undefined) {
      return null;
    }
    return created;
  }

  private cloneTileTiles(tiles: GnumarusTilePlacement[]): GnumarusTilePlacement[] {
    return tiles.map((tile) => ({ ...tile }));
  }

  /** Undo/redo target: replace a tilemap's placements and refresh. */
  private applyTilemapForHistory(tilemapId: string, tiles: GnumarusTilePlacement[]): boolean {
    const tilemap = this.tilemaps.get(tilemapId);
    if (tilemap === undefined) {
      return false;
    }
    tilemap.tiles = this.cloneTileTiles(tiles);
    tilemap.revision += 1;
    this.tileRasters.delete(tilemapId);
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    return true;
  }

  /**
   * Tile-brush click: left button places, right button erases. Returns a
   * status for the shell toast: placed / erased / no-tileset / occupied /
   * nothing.
   */
  /**
   * Stamp one tile grid cell: left button places the staged tile (requires
   * a tileset), right button erases. No history, no re-render; callers
   * batch stamps into one stroke. Returns true when the cell changed.
   */
  private stampTileCell(
    entry: GnumarusTilemapEntry,
    cell: { x: number; y: number },
    button: 0 | 2,
  ): boolean {
    const index = entry.tiles.findIndex((tile) => tile.x === cell.x && tile.y === cell.y);
    if (button === 2) {
      if (index < 0) {
        return false;
      }
      entry.tiles.splice(index, 1);
      return true;
    }
    if (this.tileBrush.tilesetId === null || !this.textures.has(this.tileBrush.tilesetId)) {
      return false;
    }
    const placement: GnumarusTilePlacement = {
      x: cell.x,
      y: cell.y,
      tx: this.tileBrush.tx,
      ty: this.tileBrush.ty,
      flipH: this.tileBrush.flipH,
      flipV: this.tileBrush.flipV,
      rot: entry.tileWidth === entry.tileHeight ? this.tileBrush.rot : 0,
    };
    if (index >= 0) {
      entry.tiles[index] = placement;
    } else {
      entry.tiles.push(placement);
    }
    return true;
  }

  /** Re-render after tile stamps (shared by stroke moves and commits). */
  private refreshTilemap(entry: GnumarusTilemapEntry): void {
    entry.revision += 1;
    this.tileRasters.delete(entry.id);
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.emitStats();
  }

  /** True when the tile brush can place (a loaded tileset is staged). */
  private tilePlaceArmed(): boolean {
    const staged = this.tileBrush.tilesetId;
    return staged !== null && this.textures.has(staged);
  }

  /**
   * Resolve the tilemap under the cursor for stamping: the active cell's
   * tilemap, or a fresh one on empty cells (left button only, armed
   * tileset required). Null when the cell holds other content or the
   * cursor maps to no tile ("occupied" vs "nothing" via the reason).
   */
  private resolveTilemapForStamp(
    clientX: number,
    clientY: number,
    button: 0 | 2,
  ): { entry: GnumarusTilemapEntry } | { reason: "occupied" | "nothing" | "no-tileset" } {
    const layer = this.activeLayer();
    if (layer === null) {
      return { reason: "nothing" };
    }
    const frame = this.currentFrame;
    const key = animationCellKey(layer.id, frame);
    const contentId = this.cells.get(key);
    const content = contentId === undefined ? undefined : this.contents.get(contentId);
    const existing =
      content?.tilemapId === undefined || content?.tilemapId === null
        ? undefined
        : this.tilemaps.get(content.tilemapId);
    if (content !== undefined && existing === undefined) {
      if (
        content.textureId !== null ||
        content.textId !== null ||
        content.svgId !== null ||
        content.model3dId !== null
      ) {
        return { reason: "occupied" };
      }
    }
    if (existing !== undefined) {
      if (this.tileGridAt(clientX, clientY, existing.tileWidth, existing.tileHeight) === null) {
        return { reason: "nothing" };
      }
      if (button === 0 && !this.tilePlaceArmed()) {
        return { reason: "no-tileset" };
      }
      return { entry: existing };
    }
    if (button === 2) {
      return { reason: "nothing" };
    }
    if (!this.tilePlaceArmed()) {
      return { reason: "no-tileset" };
    }
    const staged = this.tileBrush.tilesetId;
    if (staged === null) {
      return { reason: "no-tileset" };
    }
    const grid = this.tileGridAt(clientX, clientY, this.tileBrush.stageW, this.tileBrush.stageH);
    if (grid === null) {
      return { reason: "nothing" };
    }
    const created = this.ensureTilemapForPlacement(layer.id, frame, staged, this.tileBrush.stageW, this.tileBrush.stageH);
    if (created === null) {
      return { reason: "occupied" };
    }
    return { entry: created };
  }

  /**
   * Begin a tile-brush stroke: snapshots the tile list, stamps the first
   * cell, arms the drag. Returns the immediate outcome when no stroke
   * starts (feedback like the old single click); null when a stroke
   * began and the outcome is deferred to pointer-up.
   */
  private beginTileStroke(
    clientX: number,
    clientY: number,
    button: 0 | 2,
  ): "placed" | "erased" | "no-tileset" | "occupied" | "nothing" | null {
    const active = this.activeLayer();
    if (active !== null && this.denyEditIfLayerNotEditable(active.id)) {
      return null;
    }
    const resolved = this.resolveTilemapForStamp(clientX, clientY, button);
    if (!("entry" in resolved)) {
      return resolved.reason;
    }
    const entry = resolved.entry;
    const grid = this.tileGridAt(clientX, clientY, entry.tileWidth, entry.tileHeight);
    if (grid === null) {
      return "nothing";
    }
    const before = this.cloneTileTiles(entry.tiles);
    if (!this.stampTileCell(entry, grid, button)) {
      return "nothing";
    }
    this.refreshTilemap(entry);
    this.tileDrag = {
      tilemapId: entry.id,
      button,
      before,
      lastCell: { ...grid },
      painted: new Set([`${grid.x},${grid.y}`]),
    };
    return null;
  }

  /** Stamp every newly traversed slot along the drag (gap-free via walk). */
  private moveTileStroke(clientX: number, clientY: number): void {
    const drag = this.tileDrag;
    if (drag === null) {
      return;
    }
    const entry = this.tilemaps.get(drag.tilemapId);
    if (entry === undefined) {
      this.tileDrag = null;
      return;
    }
    const grid = this.tileGridAt(clientX, clientY, entry.tileWidth, entry.tileHeight);
    if (grid === null) {
      return;
    }
    if (grid.x === drag.lastCell.x && grid.y === drag.lastCell.y) {
      return;
    }
    let changed = false;
    for (const cell of tileLineCells(drag.lastCell.x, drag.lastCell.y, grid.x, grid.y)) {
      const stampKey = `${cell.x},${cell.y}`;
      if (drag.painted.has(stampKey)) {
        continue;
      }
      drag.painted.add(stampKey);
      if (this.stampTileCell(entry, cell, drag.button)) {
        changed = true;
      }
    }
    drag.lastCell = { ...grid };
    if (changed) {
      this.refreshTilemap(entry);
    }
  }

  /** Commit the active stroke as one undoable history entry. */
  private commitTileStroke(): void {
    const drag = this.tileDrag;
    if (drag === null) {
      return;
    }
    this.tileDrag = null;
    const entry = this.tilemaps.get(drag.tilemapId);
    if (entry === undefined) {
      return;
    }
    this.history.push({
      type: "tilemap",
      tilemap: { tilemapId: entry.id, before: drag.before, after: this.cloneTileTiles(entry.tiles) },
    });
    this.tileAnchor = { tilemapId: entry.id, x: drag.lastCell.x, y: drag.lastCell.y };
    this.onLayersChanged?.();
    this.emitStats();
    this.onTileBrushOutcome?.(drag.button === 2 ? "erased" : "placed");
    this.updatePreviews();
  }

  /** Cancel the active stroke, restoring the snapshot. True when one ran. */
  private cancelTileStroke(): boolean {
    const drag = this.tileDrag;
    if (drag === null) {
      return false;
    }
    this.tileDrag = null;
    const entry = this.tilemaps.get(drag.tilemapId);
    if (entry !== undefined) {
      entry.tiles = this.cloneTileTiles(drag.before);
      this.refreshTilemap(entry);
    }
    this.updatePreviews();
    return true;
  }

  /** Tile placements equal (for the line/rect no-op guard). */
  private sameTileTiles(a: GnumarusTilePlacement[], b: GnumarusTilePlacement[]): boolean {
    if (a.length !== b.length) {
      return false;
    }
    const keyOf = (tile: GnumarusTilePlacement): string =>
      `${tile.x},${tile.y},${tile.tx},${tile.ty},${tile.flipH ? 1 : 0},${tile.flipV ? 1 : 0},${tile.rot}`;
    const keys = new Set(a.map(keyOf));
    return b.every((tile) => keys.has(keyOf(tile)));
  }

  /**
   * Commit a Shift+click tile line (or Ctrl+Shift+click filled rectangle)
   * from the anchor to the clicked cell, as one undoable entry. Returns
   * false when there is no anchor (or it belongs to another tilemap), so
   * the caller falls back to a normal stroke; every other outcome —
   * including no-tileset/occupied feedback and no-op anchor updates — is
   * consumed here.
   */
  private commitTileLineRect(clientX: number, clientY: number, mode: "line" | "rect"): boolean {
    const anchor = this.tileAnchor;
    if (anchor === null) {
      return false;
    }
    const active = this.activeLayer();
    if (active !== null && this.denyEditIfLayerNotEditable(active.id)) {
      return false;
    }
    if (!this.tilePlaceArmed()) {
      return false;
    }
    const resolved = this.resolveTilemapForStamp(clientX, clientY, 0);
    if (!("entry" in resolved)) {
      return false;
    }
    const entry = resolved.entry;
    if (entry.id !== anchor.tilemapId) {
      return false;
    }
    const end = this.tileGridAt(clientX, clientY, entry.tileWidth, entry.tileHeight);
    if (end === null) {
      return false;
    }
    const cells =
      mode === "rect"
        ? tileRectCells(anchor.x, anchor.y, end.x, end.y)
        : tileLineCells(anchor.x, anchor.y, end.x, end.y);
    if (cells.length === 0) {
      return false;
    }
    const before = this.cloneTileTiles(entry.tiles);
    for (const cell of cells) {
      this.stampTileCell(entry, cell, 0);
    }
    this.refreshTilemap(entry);
    this.tileAnchor = { tilemapId: entry.id, x: end.x, y: end.y };
    if (!this.sameTileTiles(before, entry.tiles)) {
      this.history.push({
        type: "tilemap",
        tilemap: { tilemapId: entry.id, before, after: this.cloneTileTiles(entry.tiles) },
      });
      this.onLayersChanged?.();
      this.emitStats();
      this.onTileBrushOutcome?.("placed");
    }
    this.updatePreviews();
    return true;
  }

  /**
   * Rasterize a tilemap into a project-sized buffer: tiles sampled from
   * the tileset texture with wrap-around, per-tile flip/rotation. Cached
   * by content revision + pixel version. Null for missing tilesets.
   */
  rasterizeTilemap(tilemapId: string): { buffer: Uint8ClampedArray; width: number; height: number } | null {
    const tilemap = this.tilemaps.get(tilemapId);
    if (tilemap === undefined) {
      return null;
    }
    const texture = this.textures.get(tilemap.tilesetId);
    if (texture === undefined) {
      return null;
    }
    const key = `${tilemap.revision}:${this.pixelsVersion}:${texture.width}x${texture.height}`;
    const cached = this.tileRasters.get(tilemapId);
    if (cached !== undefined && cached.key === key) {
      return { buffer: cached.buffer, width: cached.width, height: cached.height };
    }
    const width = Math.max(1, this.imageWidth);
    const height = Math.max(1, this.imageHeight);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (context === null) {
      return null;
    }
    context.imageSmoothingEnabled = false;
    if (tilemap.tiles.length > 0) {
      const source = document.createElement("canvas");
      source.width = Math.max(1, texture.width);
      source.height = Math.max(1, texture.height);
      const sourceCtx = source.getContext("2d");
      if (sourceCtx === null) {
        return null;
      }
      sourceCtx.putImageData(new ImageData(new Uint8ClampedArray(texture.buffer), texture.width, texture.height), 0, 0);
      const tw = tilemap.tileWidth;
      const th = tilemap.tileHeight;
      const scratch = document.createElement("canvas");
      scratch.width = tw;
      scratch.height = th;
      const scratchCtx = scratch.getContext("2d");
      if (scratchCtx === null) {
        return null;
      }
      scratchCtx.imageSmoothingEnabled = false;
      for (const tile of tilemap.tiles) {
        scratchCtx.clearRect(0, 0, tw, th);
        for (const blit of wrappedTileBlits(tile.tx * tw, tile.ty * th, tw, th, texture.width, texture.height)) {
          scratchCtx.drawImage(source, blit.sx, blit.sy, blit.w, blit.h, blit.dx, blit.dy, blit.w, blit.h);
        }
        context.save();
        context.translate(tile.x * tw + tw / 2, tile.y * th + th / 2);
        if (tile.rot !== 0) {
          context.rotate((tile.rot * Math.PI) / 180);
        }
        context.scale(tile.flipH ? -1 : 1, tile.flipV ? -1 : 1);
        context.drawImage(scratch, -tw / 2, -th / 2);
        context.restore();
      }
    }
    const image = context.getImageData(0, 0, width, height);
    const raster = { buffer: new Uint8ClampedArray(image.data), width, height, key };
    this.tileRasters.set(tilemapId, raster);
    return { buffer: raster.buffer, width: raster.width, height: raster.height };
  }

  /** Layout-space size of a tilemap raster (always project-sized). */
  tilemapRasterSize(tilemapId: string): { width: number; height: number } | null {
    const raster = this.rasterizeTilemap(tilemapId);
    if (raster === null) {
      return null;
    }
    return { width: raster.width, height: raster.height };
  }

  /** Lazily created offscreen renderer for 3D model thumbnails. */
  private ensureModelRenderer(): THREE.WebGLRenderer | null {
    if (this.modelRenderer !== null) {
      return this.modelRenderer;
    }
    try {
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      const edge = this.modelRasterEdge();
      renderer.setSize(edge, edge, false);
      renderer.setClearColor(0x000000, 0);
      this.modelRenderer = renderer;
      return renderer;
    } catch {
      return null;
    }
  }

  /** Dispose geometries/materials/maps of a decoded model (keeps RAM conservative). */
  private disposeModelObject(object: THREE.Object3D): void {
    interface DisposableNode {
      geometry?: { dispose(): void };
      material?: { dispose(): void } | Array<{ dispose(): void }> | undefined;
      map?: { dispose(): void } | null;
      normalMap?: { dispose(): void } | null;
      roughnessMap?: { dispose(): void } | null;
      metalnessMap?: { dispose(): void } | null;
      emissiveMap?: { dispose(): void } | null;
    }
    object.traverse((node: THREE.Object3D) => {
      const mesh = node as unknown as DisposableNode;
      try {
        mesh.geometry?.dispose();
      } catch {
        // Best effort: never fail teardown.
      }
      const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material === undefined ? [] : [mesh.material];
      for (const material of materials) {
        try {
          const textured = material as unknown as DisposableNode;
          textured.map?.dispose();
          textured.normalMap?.dispose();
          textured.roughnessMap?.dispose();
          textured.metalnessMap?.dispose();
          textured.emissiveMap?.dispose();
          material.dispose();
        } catch {
          // Best effort: never fail teardown.
        }
      }
    });
  }

  /** Copy model bytes into a fresh ArrayBuffer for loader parsing. */
  private modelBytesToBuffer(bytes: Uint8Array): ArrayBuffer {
    return bytes.slice().buffer as ArrayBuffer;
  }

  /** Load a model file into a scene object via the matching three.js addon (lazy imports). */
  private async loadModel3dObject(ext: string, bytes: Uint8Array): Promise<THREE.Object3D | null> {
    try {
      const normalized = ext.toLowerCase();
      if (normalized === "glb" || normalized === "gltf" || normalized === "blend") {
        const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
        const loader = new GLTFLoader();
        let payload: ArrayBuffer | string;
        if (normalized === "blend") {
          // .blend is converted to an in-memory .glb (Blender Z-up -> Y-up,
          // packed textures, lights); the original bytes stay on disk.
          const { parseBlendFile } = await import("../project/GnumarusBlend");
          const { convertBlendDocument, encodeGlbScene } = await import("../project/GnumarusGltf");
          const doc = parseBlendFile(bytes);
          const glb = encodeGlbScene(convertBlendDocument(doc));
          payload = this.modelBytesToBuffer(glb);
        } else {
          payload =
            normalized === "glb" ? this.modelBytesToBuffer(bytes) : new TextDecoder().decode(bytes);
        }
        const gltf = await loader.parseAsync(payload, "");
        return gltf.scene ?? null;
      }
      if (normalized === "obj") {
        const { OBJLoader } = await import("three/addons/loaders/OBJLoader.js");
        return new OBJLoader().parse(new TextDecoder().decode(bytes));
      }
      if (normalized === "stl") {
        const { STLLoader } = await import("three/addons/loaders/STLLoader.js");
        const geometry = new STLLoader().parse(this.modelBytesToBuffer(bytes));
        return new THREE.Mesh(
          geometry,
          new THREE.MeshStandardMaterial({ color: 0xcfcfcf, roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide }),
        );
      }
      if (normalized === "ply") {
        const { PLYLoader } = await import("three/addons/loaders/PLYLoader.js");
        const geometry = new PLYLoader().parse(this.modelBytesToBuffer(bytes));
        return new THREE.Mesh(
          geometry,
          new THREE.MeshStandardMaterial({ color: 0xcfcfcf, roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide }),
        );
      }
      if (normalized === "fbx") {
        const { FBXLoader } = await import("three/addons/loaders/FBXLoader.js");
        return new FBXLoader().parse(this.modelBytesToBuffer(bytes), "");
      }
      if (normalized === "dae") {
        const { ColladaLoader } = await import("three/addons/loaders/ColladaLoader.js");
        const parsed = new ColladaLoader().parse(new TextDecoder().decode(bytes), "");
        return parsed.scene ?? null;
      }
      if (normalized === "3mf") {
        const { ThreeMFLoader } = await import("three/addons/loaders/3MFLoader.js");
        return new ThreeMFLoader().parse(this.modelBytesToBuffer(bytes));
      }
      if (normalized === "amf") {
        const { AMFLoader } = await import("three/addons/loaders/AMFLoader.js");
        return new AMFLoader().parse(this.modelBytesToBuffer(bytes));
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * Replace every mesh material with an unlit equivalent that draws the
   * texture and vertex colors directly, ignoring scene lights entirely.
   */
  private applyUnlitModelMaterials(object: THREE.Object3D): void {
    interface UnlitMeshNode {
      isMesh?: unknown;
      geometry?: { getAttribute(name: string): unknown } | undefined;
      material?: unknown;
    }
    interface SourceMaterial {
      map?: unknown;
      side?: unknown;
      dispose?: unknown;
    }
    object.traverse((node: THREE.Object3D) => {
      const mesh = node as unknown as UnlitMeshNode;
      if (mesh.isMesh !== true || mesh.geometry === undefined) {
        return;
      }
      const geometry = mesh.geometry;
      const convert = (material: unknown): THREE.MeshBasicMaterial => {
        const source = material as SourceMaterial | null;
        const options: { map?: unknown; transparent: boolean } =
          source?.map == null ? { transparent: true } : { map: source.map, transparent: true };
        const basic = new THREE.MeshBasicMaterial(
          options as unknown as { map?: THREE.DataTexture | undefined; transparent?: boolean },
        );
        const mutable = basic as unknown as { vertexColors?: boolean; side?: unknown; needsUpdate?: boolean };
        mutable.vertexColors = geometry.getAttribute("color") !== undefined;
        mutable.side = typeof source?.side === "number" ? source.side : THREE.DoubleSide;
        mutable.needsUpdate = true;
        if (typeof source?.dispose === "function") {
          try {
            (source as { dispose(): void }).dispose();
          } catch {
            // Best effort: never fail a raster.
          }
        }
        return basic;
      };
      const converted = Array.isArray(mesh.material) ? mesh.material.map(convert) : convert(mesh.material);
      (mesh as unknown as { material: unknown }).material = converted;
    });
  }

  /**
   * Decode model bytes to a raster via an offscreen three.js render:
   * normalized to a unit box, fitted perspective camera, default lights,
   * transparent background. Null when unloadable or degenerate.
   */
  private async decodeModel3d(
    ext: string,
    bytes: Uint8Array,
    view: GnumarusModel3dView,
    eye: { position: [number, number, number]; target: [number, number, number] } | null = null,
    lighting: GnumarusModelLighting = DEFAULT_STORAGE_SETTINGS.modelLighting,
  ): Promise<{ buffer: Uint8ClampedArray; width: number; height: number } | null> {
    const renderer = this.ensureModelRenderer();
    if (renderer === null || bytes.length === 0) {
      return null;
    }
    const edge = this.modelRasterEdge();
    let object: THREE.Object3D | null = null;
    try {
      object = await this.loadModel3dObject(ext, bytes);
      if (object === null) {
        return null;
      }
      const box = new THREE.Box3().setFromObject(object);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const dims = [size.x, size.y, size.z, center.x, center.y, center.z];
      if (!dims.every((value) => Number.isFinite(value))) {
        return null;
      }
      const maxDim = Math.max(size.x, size.y, size.z);
      if (!(maxDim > 0)) {
        return null;
      }
      const group = new THREE.Group();
      group.add(object);
      const normalized = 2 / maxDim;
      group.scale.setScalar(normalized);
      group.position.copy(center).multiplyScalar(-normalized);
      const scene = new THREE.Scene();
      if (lighting === "unlit") {
        this.applyUnlitModelMaterials(object);
      } else {
        let fileHasLights = false;
        object.traverse((node: THREE.Object3D) => {
          if ((node as unknown as { isLight?: unknown }).isLight === true) {
            fileHasLights = true;
          }
        });
        if (!fileHasLights) {
          scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.2));
          const key = new THREE.DirectionalLight(0xffffff, 1.5);
          key.position.set(2, 3, 4);
          scene.add(key);
        }
      }
      scene.add(group);
      const camera = new THREE.PerspectiveCamera(MODEL_ORBIT_FOV_DEG, 1, 0.01, 100);
      if (eye !== null) {
        camera.position.set(eye.position[0], eye.position[1], eye.position[2]);
        camera.lookAt(eye.target[0], eye.target[1], eye.target[2]);
      } else {
        const direction = modelViewDirection(view.azimuth, view.elevation);
        camera.position.copy(direction).multiplyScalar(Math.max(0.5, view.distance));
        camera.lookAt(view.panX, view.panY, 0);
      }
      renderer.clear();
      renderer.render(scene, camera);
      const canvas = document.createElement("canvas");
      canvas.width = edge;
      canvas.height = edge;
      const context = canvas.getContext("2d");
      if (context === null) {
        return null;
      }
      context.drawImage(renderer.domElement, 0, 0);
      const image = context.getImageData(0, 0, edge, edge);
      return { buffer: new Uint8ClampedArray(image.data), width: edge, height: edge };
    } catch {
      return null;
    } finally {
      if (object !== null) {
        this.disposeModelObject(object);
      }
    }
  }

  /**
   * Ensure the cell has content backed by a texture, creating both as needed.
   * Painting and transforming an empty cell materialize it so the canvas
   * stays directly editable on any frame.
   */
  /**
   * Ensure the cell has content, creating a textureless one as needed.
   * Unlike ensureCellContent this never materializes a texture, so it is
   * safe for text contents (non-destructive transforms apply to any kind).
   */
  private ensureCellContentOnly(layerId: string, frame: number): GnumarusCellContent | null {
    if (this.findLayer(layerId) === null) {
      return null;
    }
    const key = animationCellKey(layerId, frame);
    const contentId = this.cells.get(key);
    const content = contentId === undefined ? undefined : this.contents.get(contentId);
    if (content !== undefined) {
      return content;
    }
    const createdId = this.nextContentId();
    const created: GnumarusCellContent = {
      id: createdId,
      name: `C${this.contentCounter - 1}`,
      textureId: null,
      textId: null,
      svgId: null,
      tilemapId: null,
      model3dId: null,
      flyCam: null,
      transform: { ...IDENTITY_LAYER_TRANSFORM },
    };
    this.contents.set(createdId, created);
    this.cells.set(key, createdId);
    return created;
  }

  private ensureCellContent(layerId: string, frame: number): { content: GnumarusCellContent; texture: GnumarusTextureEntry } | null {
    if (this.findLayer(layerId) === null) {
      return null;
    }
    const key = animationCellKey(layerId, frame);
    let contentId = this.cells.get(key);
    let content = contentId === undefined ? undefined : this.contents.get(contentId);
    let createdContent = false;
    if (content === undefined) {
      const createdId = this.nextContentId();
      content = {
        id: createdId,
        name: `C${this.contentCounter - 1}`,
        textureId: null,
        textId: null,
        svgId: null,
        tilemapId: null,
        model3dId: null,
        flyCam: null,
        transform: { ...IDENTITY_LAYER_TRANSFORM },
      };
      this.contents.set(createdId, content);
      this.cells.set(key, createdId);
      contentId = createdId;
      createdContent = true;
    }
    if (content.textId !== null || content.svgId !== null || content.model3dId !== null || content.tilemapId !== null) {
      // Derived contents (text/vector/3D/tilemap) have no paintable texture;
      // callers needing only the content/transform must use ensureCellContentOnly.
      return null;
    }
    let texture = content.textureId === null ? null : (this.textures.get(content.textureId) ?? null);
    let createdTextureId: string | null = null;
    if (texture === null) {
      const textureId = this.nextTextureId();
      texture = {
        id: textureId,
        name: this.nextTextureName(),
        width: this.imageWidth,
        height: this.imageHeight,
        buffer: createPixelBuffer(this.imageWidth, this.imageHeight),
      };
      this.textures.set(textureId, texture);
      content.textureId = textureId;
      createdTextureId = textureId;
    }
    if (!this.applyingHistory && (createdContent || createdTextureId !== null)) {
      // Materialization is its own undo step below the edit that caused it:
      // recorded lazily so no-op edits (no history entry of their own) keep
      // a clean undo stack and never clear a pending redo.
      this.pendingContentCreation = {
        contentId: content.id,
        contentName: content.name,
        textureId: createdTextureId,
        textureName: createdTextureId === null ? null : texture.name,
        textureWidth: texture.width,
        textureHeight: texture.height,
        layerId,
        frame,
        createdContent,
      };
    }
    return { content, texture };
  }

  exportTextures(): GnumarusLayerPixels[] {
    return [...this.textures.values()].map((texture) => ({
      id: texture.id,
      width: texture.width,
      height: texture.height,
      buffer: texture.buffer,
    }));
  }

  exportAnimationProject(): GnumarusAnimationProjectData {
    return {
      layers: this.layers.map((layer) => ({
        id: layer.id,
        name: layer.name,
        visible: layer.visible,
        locked: layer.locked,
        opacity: layer.opacity,
        blend: layer.blend,
        lockedChannels: { ...layer.lockedChannels },
        parentId: layer.parentId,
        isMask: layer.isMask,
      })),
      textures: [...this.textures.values()].map((texture) => ({
        id: texture.id,
        name: texture.name,
        width: texture.width,
        height: texture.height,
        buffer: texture.buffer,
      })),
      texts: [...this.texts.values()].map((text) => ({
        id: text.id,
        name: text.name,
        document: { ...text.document },
      })),
      svgs: [...this.svgs.values()].map((vector) => ({
        id: vector.id,
        name: vector.name,
        svg: vector.svg,
      })),
      models3d: [...this.models3d.values()].map((model) => ({
        id: model.id,
        name: model.name,
        ext: model.ext,
        bytes: model.bytes,
        view: { ...model.view },
        lighting: model.lighting,
      })),
      tilemaps: [...this.tilemaps.values()].map((tilemap) => ({
        id: tilemap.id,
        name: tilemap.name,
        tilesetId: tilemap.tilesetId,
        tileWidth: tilemap.tileWidth,
        tileHeight: tilemap.tileHeight,
        tiles: this.cloneTileTiles(tilemap.tiles),
      })),
      contents: [...this.contents.values()].map((content) => ({
        id: content.id,
        name: content.name,
        textureId: content.textureId,
        textId: content.textId,
        svgId: content.svgId,
        model3dId: content.model3dId,
        tilemapId: content.tilemapId,
        flyCam: content.flyCam === null ? null : { ...content.flyCam },
        transform: { ...content.transform },
      })),
      cells: [...this.cells.entries()].map(([key, content]) => {
        const separator = key.lastIndexOf("\n");
        return { layer: key.slice(0, separator), frame: Number.parseInt(key.slice(separator + 1), 10), content };
      }),
      frames: this.frameCount,
      currentFrame: this.currentFrame,
      defaultFrameDuration: this.defaultFrameDuration,
      frameDurations: [...this.frameDurations.entries()].map(([frame, duration]) => ({ frame, duration })),
      frameNames: [...this.frameNames],
      namedAnimations: this.getNamedAnimations(),
      activeAnimation: this.activeAnimationName,
      activeLayer: this.activeLayerId,
      regions: [...this.regions.values()].map((region) => ({ ...region })),
      assistants: this.exportAssistants(),
    };
  }

  getLayers(): GnumarusLayerInfo[] {
    return this.layers.map((layer) => ({
      id: layer.id,
      name: layer.name,
      visible: layer.visible,
      locked: layer.locked,
      opacity: layer.opacity,
      blend: layer.blend,
      width: layer.width,
      height: layer.height,
      transform: { ...layer.transform },
      lockedChannels: { ...layer.lockedChannels },
      parentId: layer.parentId,
      isMask: layer.isMask,
    }));
  }

  getActiveLayerId(): string {
    return this.activeLayerId;
  }

  /** Layer name by id (null when the layer is gone); for history labels. */
  getLayerName(id: string): string | null {
    return this.findLayer(id)?.name ?? null;
  }

  /** Content name by id (null when the content is gone); for history labels. */
  getContentName(id: string): string | null {
    return this.contents.get(id)?.name ?? null;
  }

  /** Rich-text name by id (null when removed); for history labels. */
  getTextName(id: string): string | null {
    return this.texts.get(id)?.name ?? null;
  }

  /** Tilemap name by id (null when removed); for history labels. */
  getTilemapName(id: string): string | null {
    return this.tilemaps.get(id)?.name ?? null;
  }

  /** 3D model name by id (null when removed); for history labels. */
  getModel3dName(id: string): string | null {
    return this.models3d.get(id)?.name ?? null;
  }

  /**
   * Layer whose cell (current frame first) uses a content; topmost wins.
   * Null when no cell references it anymore.
   */
  layerNameForContent(contentId: string): string | null {
    for (let index = this.layers.length - 1; index >= 0; index -= 1) {
      const layer = this.layers[index];
      if (layer === undefined) {
        continue;
      }
      if (this.cells.get(animationCellKey(layer.id, this.currentFrame)) === contentId) {
        return layer.name;
      }
    }
    for (const [key, content] of this.cells) {
      if (content !== contentId) {
        continue;
      }
      const separator = key.lastIndexOf("\n");
      const layer = this.findLayer(key.slice(0, separator));
      if (layer !== null) {
        return layer.name;
      }
    }
    return null;
  }

  /**
   * Layer whose cell (current frame first) shows a texture; topmost wins.
   * Null when no cell references it anymore.
   */
  layerNameForTexture(textureId: string): string | null {
    let fallback: string | null = null;
    for (let index = this.layers.length - 1; index >= 0; index -= 1) {
      const layer = this.layers[index];
      if (layer === undefined) {
        continue;
      }
      const contentId = this.cells.get(animationCellKey(layer.id, this.currentFrame));
      if (contentId !== undefined && this.contents.get(contentId)?.textureId === textureId) {
        return layer.name;
      }
    }
    for (const [key, contentId] of this.cells) {
      if (this.contents.get(contentId)?.textureId !== textureId) {
        continue;
      }
      const separator = key.lastIndexOf("\n");
      const layer = this.findLayer(key.slice(0, separator));
      if (layer !== null && fallback === null) {
        fallback = layer.name;
      }
    }
    return fallback;
  }

  setActiveLayer(id: string): boolean {
    if (this.findLayer(id) === null) {
      return false;
    }
    this.activeLayerId = id;
    this.stabilizerPos = null;
    this.stabilizerTarget = null;
    this.stopFollowLoop();
    this.resetBrushPixelPerfect();
    this.growBox = null;
    this.growDrag = null;
    this.regionDraw = null;
    this.regionGesture = null;
    this.syncWrapTiles();
    this.syncSymmetryOverlay();
    this.updateGrid();
    this.updateAxisOverlay();
    this.render();
    this.updatePreviews();
    this.emitStats();
    return true;
  }

  addLayer(): string {
    if (this.denyEditsLocked()) {
      return "";
    }
    return this.insertLayerAt(this.layers.length, null);
  }

  /** Insert a new layer immediately above the active layer and select it. */
  insertLayerAboveActive(): string {
    if (this.denyEditsLocked()) {
      return "";
    }
    const active = this.findLayer(this.activeLayerId);
    if (active === null) {
      return this.insertLayerAt(this.layers.length, null);
    }
    return this.insertLayerAbove(active.id) ?? this.insertLayerAt(this.layers.length, null);
  }

  /** Insert a new layer immediately below the active layer and select it. */
  insertLayerBelowActive(): string {
    if (this.denyEditsLocked()) {
      return "";
    }
    const active = this.findLayer(this.activeLayerId);
    if (active === null) {
      return this.insertLayerAt(0, null);
    }
    return this.insertLayerBelow(active.id) ?? this.insertLayerAt(0, null);
  }

  /** Insert a new layer immediately above the given layer and select it. Null for unknown ids. */
  insertLayerAbove(id: string): string | null {
    if (this.denyEditsLocked()) {
      return null;
    }
    const order = this.layerOrderIds();
    const parents = this.layerParentMap();
    const range = layerBlockRange(order, parents, id);
    if (range === null) {
      return null;
    }
    return this.insertLayerAt(range.end + 1, parents.get(id) ?? null);
  }

  /** Insert a new layer immediately below the given layer and select it. Null for unknown ids. */
  insertLayerBelow(id: string): string | null {
    if (this.denyEditsLocked()) {
      return null;
    }
    const order = this.layerOrderIds();
    const parents = this.layerParentMap();
    const range = layerBlockRange(order, parents, id);
    if (range === null) {
      return null;
    }
    return this.insertLayerAt(range.start, parents.get(id) ?? null);
  }

  private layerOrderIds(): string[] {
    return this.layers.map((layer) => layer.id);
  }

  private layerParentMap(): Map<string, string | null> {
    return new Map(this.layers.map((layer) => [layer.id, layer.parentId] as const));
  }

  private applyLayerOrder(order: readonly string[]): void {
    const byId = new Map(this.layers.map((layer) => [layer.id, layer] as const));
    const next: GnumarusLayer[] = [];
    for (const id of order) {
      const layer = byId.get(id);
      if (layer !== undefined) {
        next.push(layer);
      }
    }
    for (const layer of this.layers) {
      if (!order.includes(layer.id)) {
        next.push(layer);
      }
    }
    this.layers = next;
  }

  /** Parent id of a layer (null for roots and unknown ids). */
  getLayerParentId(id: string): string | null {
    return this.findLayer(id)?.parentId ?? null;
  }

  /** Own flag plus every ancestor must be visible; unknown ids are hidden. */
  isLayerEffectivelyVisible(id: string): boolean {
    if (this.findLayer(id) === null) {
      return false;
    }
    return isEffectivelyVisible(id, this.layerParentMap(), (layerId) => this.findLayer(layerId)?.visible ?? true);
  }

  /** Recompute canvas planes for one block (used after visibility/parent changes). */
  private refreshBlockVisibility(ids: readonly string[]): void {
    for (const entry of ids) {
      const layer = this.findLayer(entry);
      if (layer === null) {
        continue;
      }
      // Masks never render on their own planes; they modulate the parent.
      layer.plane.visible =
        !layer.isMask && layer.renderTextureId !== null && this.isLayerEffectivelyVisible(layer.id);
    }
  }

  /** Mask layers directly under `parentId` (in storage order). */
  private directMasksOf(parentId: string): GnumarusLayer[] {
    return this.layers.filter((layer) => layer.isMask && layer.parentId === parentId);
  }

  /** Queue a combined-mask recompute for one parent before the next draw. */
  private queueMaskRefresh(parentId: string): void {
    this.maskRefreshQueued.add(parentId);
  }

  /** Queue recomputes for every parent that currently owns masks. */
  private queueAllMaskRefreshes(): void {
    for (const layer of this.layers) {
      if (!layer.isMask && this.directMasksOf(layer.id).length > 0) {
        this.maskRefreshQueued.add(layer.id);
      }
    }
  }

  /**
   * Recompute the combined mask texture of one parent in the parent's
   * texture space (so the shader can sample it with the parent UVs).
   * Invisible or empty masks are skipped (identity). Updates uUseMask.
   */
  private refreshMaskForParent(parentId: string): void {
    const parent = this.findLayer(parentId);
    if (parent === null || parent.isMask) {
      return;
    }
    const resolved = this.resolveFrame().get(parent.id);
    const contributions: GnumarusMaskContribution[] = [];
    if (resolved !== undefined && resolved.textureId !== null && resolved.buffer !== null) {
      for (const mask of this.directMasksOf(parentId)) {
        if (!this.isLayerEffectivelyVisible(mask.id)) {
          continue;
        }
        const cell = this.resolveFrame().get(mask.id);
        if (cell === undefined || cell.textureId === null || cell.buffer === null) {
          continue;
        }
        if (!Number.isInteger(cell.width) || !Number.isInteger(cell.height) || cell.width < 1 || cell.height < 1) {
          continue;
        }
        contributions.push({
          width: cell.width,
          height: cell.height,
          buffer: cell.buffer,
          transform: { ...cell.transform },
          opacity: mask.opacity,
        });
      }
    }
    const uniforms = parent.material.uniforms;
    const useMask = uniforms["uUseMask"] as { value: number } | undefined;
    const maskMap = uniforms["uMaskMap"] as { value: THREE.DataTexture } | undefined;
    if (contributions.length === 0 || resolved === undefined) {
      if (useMask !== undefined) {
        useMask.value = 0;
      }
      if (maskMap !== undefined) {
        maskMap.value = this.sharedWhiteMaskTexture();
      }
      return;
    }
    const combined = combineMasksForParent(parent.width, parent.height, parent.transform, contributions);
    if (combined === null) {
      if (useMask !== undefined) {
        useMask.value = 0;
      }
      if (maskMap !== undefined) {
        maskMap.value = this.sharedWhiteMaskTexture();
      }
      return;
    }
    const existing = parent.maskTexture;
    if (
      existing === null ||
      existing.image.width !== parent.width ||
      existing.image.height !== parent.height
    ) {
      existing?.dispose();
      const texture = new THREE.DataTexture(combined, parent.width, parent.height);
      texture.magFilter = THREE.NearestFilter;
      texture.minFilter = THREE.NearestFilter;
      texture.generateMipmaps = false;
      texture.flipY = true;
      texture.needsUpdate = true;
      parent.maskTexture = texture;
    } else {
      (existing.image.data as Uint8ClampedArray).set(combined);
      existing.needsUpdate = true;
    }
    // Always rebind: a previous empty pass may have pointed the uniform at
    // the shared white texture while keeping the real texture cached.
    if (maskMap !== undefined && parent.maskTexture !== null) {
      maskMap.value = parent.maskTexture;
    }
    if (useMask !== undefined) {
      useMask.value = 1;
    }
  }

  /** Flush every queued combined-mask recompute (called before drawing). */
  private flushMaskRefreshQueue(): void {
    if (this.maskRefreshQueued.size === 0) {
      return;
    }
    const queued = [...this.maskRefreshQueued];
    this.maskRefreshQueued.clear();
    for (const parentId of queued) {
      this.refreshMaskForParent(parentId);
    }
  }

  /** Repair parent links (unknown/self/cycles to roots) and restore contiguity. */
  private sanitizeLayerTree(): void {
    const order = this.layerOrderIds();
    const raw = new Map<string, unknown>();
    for (const layer of this.layers) {
      raw.set(layer.id, layer.parentId);
    }
    const parents = sanitizeLayerParents(order, raw);
    this.applyParentMap(parents);
    const isMask = new Map<string, boolean>(this.layers.map((layer) => [layer.id, layer.isMask]));
    sanitizeLayerMasks(order, parents, isMask);
    for (const layer of this.layers) {
      layer.isMask = isMask.get(layer.id) === true;
    }
    this.applyLayerOrder(rebuildLayerOrder(order, parents));
    this.queueAllMaskRefreshes();
  }

  /**
   * Drop `childId` onto `newParentId`, making it a child. Placement follows
   * the pre-move order: dragged from above the parent lands on top of the
   * children (directly below the parent), from below lands at the far end.
   * Rejects drops onto itself, its own descendants, or mask layers
   * (masks are leaves: nothing nests under them). No history entry.
   */
  reparentLayerAsChild(childId: string, newParentId: string): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const order = this.layerOrderIds();
    const parents = this.layerParentMap();
    if (!order.includes(childId) || !order.includes(newParentId)) {
      return false;
    }
    if (this.findLayer(newParentId)?.isMask === true) {
      return false;
    }
    const childIndex = order.indexOf(childId);
    const parentIndex = order.indexOf(newParentId);
    const placement: "top" | "bottom" = childIndex > parentIndex ? "top" : "bottom";
    const result = reparentLayer(order, parents, childId, newParentId, placement);
    if (result === null) {
      return false;
    }
    this.applyParentMap(result.parents);
    this.applyLayerOrder(result.order);
    this.refreshLayerStacking();
    this.refreshBlockVisibility(result.order);
    this.queueAllMaskRefreshes();
    this.render();
    this.onLayersChanged?.();
    this.emitStats();
    return true;
  }

  /** Result of converting a layer to/from a mask (for precise UI feedback). */
  setLayerMask(id: string, mask: boolean): "ok" | "unknown" | "already" | "needs-parent" | "has-children" | "parent-is-mask" {
    if (this.denyEditsLocked()) {
      return "unknown";
    }
    const layer = this.findLayer(id);
    if (layer === null) {
      return "unknown";
    }
    if ((layer.isMask === true) === mask) {
      return "already";
    }
    if (mask) {
      const parent = layer.parentId === null ? null : this.findLayer(layer.parentId);
      if (parent === null) {
        return "needs-parent";
      }
      if (parent.isMask) {
        return "parent-is-mask";
      }
      if (this.layers.some((entry) => entry.parentId === id)) {
        return "has-children";
      }
      layer.isMask = true;
    } else {
      layer.isMask = false;
    }
    this.queueAllMaskRefreshes();
    this.refreshBlockVisibility(this.layerOrderIds());
    this.refreshLayerStacking();
    this.render();
    this.onLayersChanged?.();
    this.emitStats();
    return "ok";
  }

  /**
   * Alt+Right: nest the layer into the sibling directly above it (display
   * order) as its last child. Masks keep their flag; mask targets reject.
   * No history entry.
   */
  indentLayerIntoAboveSibling(id: string): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const layer = this.findLayer(id);
    if (layer === null) {
      return false;
    }
    const order = this.layerOrderIds();
    const parents = this.layerParentMap();
    const result = indentLayerIntoAbove(order, parents, id, (target) => this.findLayer(target)?.isMask === true);
    if (result === null) {
      return false;
    }
    this.applyParentMap(result.parents);
    this.applyLayerOrder(result.order);
    this.refreshLayerStacking();
    this.refreshBlockVisibility(result.order);
    this.queueAllMaskRefreshes();
    this.render();
    this.onLayersChanged?.();
    this.emitStats();
    return true;
  }

  /**
   * Alt+Left: lift the layer out of its parent, becoming a sibling right
   * below the old parent's whole block. Masks lifted to root level become
   * normal layers (a root mask would have no target). No history entry.
   */
  outdentLayerBelowParent(id: string): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const layer = this.findLayer(id);
    if (layer === null) {
      return false;
    }
    const order = this.layerOrderIds();
    const parents = this.layerParentMap();
    const result = outdentLayer(order, parents, id);
    if (result === null) {
      return false;
    }
    if (layer.isMask && (result.parents.get(id) ?? null) === null) {
      layer.isMask = false;
    }
    this.applyParentMap(result.parents);
    this.applyLayerOrder(result.order);
    this.refreshLayerStacking();
    this.refreshBlockVisibility(result.order);
    this.queueAllMaskRefreshes();
    this.render();
    this.onLayersChanged?.();
    this.emitStats();
    return true;
  }

  /**
   * Promote a nested layer back to root, placed immediately above its old
   * parent. Masks become normal layers (a root mask would have no target).
   * Returns false for roots and unknown ids. No history entry.
   */
  makeRootLayer(id: string): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const order = this.layerOrderIds();
    const parents = this.layerParentMap();
    const result = makeRootLayer(order, parents, id);
    if (result === null) {
      return false;
    }
    const layer = this.findLayer(id);
    if (layer !== null) {
      layer.isMask = false;
    }
    this.applyParentMap(result.parents);
    this.applyLayerOrder(result.order);
    this.refreshLayerStacking();
    this.refreshBlockVisibility(result.order);
    this.queueAllMaskRefreshes();
    this.render();
    this.onLayersChanged?.();
    this.emitStats();
    return true;
  }

  private applyParentMap(parents: ReadonlyMap<string, string | null>): void {
    for (const layer of this.layers) {
      const next = parents.get(layer.id);
      if (next !== undefined) {
        layer.parentId = next;
      }
    }
  }

  private insertLayerAt(at: number, parentId: string | null): string {
    const id = `layer${this.layerCounter}`;
    const name = `L${this.layerCounter + 1}`;
    this.layerCounter += 1;
    const prevActiveLayerId = this.activeLayerId === id ? null : this.activeLayerId;
    const layer = this.createLayerInternal(
      id,
      name,
      true,
      1,
      createPixelBuffer(this.imageWidth, this.imageHeight),
      this.imageWidth,
      this.imageHeight,
      { ...IDENTITY_LAYER_TRANSFORM },
      undefined,
      "normal",
      parentId,
    );
    const clamped = Math.min(Math.max(0, Math.floor(at)), this.layers.length);
    this.layers.splice(clamped, 0, layer);
    // New layer cells start empty (like new frames): no content is created
    // and no texture is materialized until the user paints, resizes or picks
    // a content via the Select content menu.
    this.activeLayerId = id;
    this.history.push({
      type: "addLayer",
      addLayer: {
        id,
        name,
        visible: layer.visible,
        locked: layer.locked,
        opacity: layer.opacity,
        blend: layer.blend,
        width: layer.width,
        height: layer.height,
        lockedChannels: { ...layer.lockedChannels },
        parentId: layer.parentId,
        isMask: layer.isMask,
        stackIndex: clamped,
        prevActiveLayerId,
      },
    });
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return id;
  }

  removeLayer(id: string): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (this.layers.length <= 1) {
      return false;
    }
    if (!this.removeLayerFull(id)) {
      return false;
    }
    this.refreshLayerStacking();
    this.render();
    this.emitStats();
    return true;
  }

  /**
   * Remove several layers at once, never deleting the final remaining
   * layer. Unknown ids are skipped. Returns the number of removed layers.
   * Like single removal this is structural (no history entry).
   */
  removeLayers(ids: readonly string[]): number {
    if (this.denyEditsLocked()) {
      return -1;
    }
    const targets = [...new Set(ids)].filter((id) => this.layers.some((layer) => layer.id === id));
    if (targets.length === 0) {
      return 0;
    }
    let deleted = 0;
    for (const id of targets) {
      if (this.layers.length <= 1) {
        break;
      }
      if (this.removeLayerFull(id)) {
        deleted += 1;
      }
    }
    if (deleted > 0) {
      this.refreshLayerStacking();
      this.render();
      this.emitStats();
    }
    return deleted;
  }

  /** Fully remove a layer: entry, owned texture, cells; detach referencing contents. */
  private removeLayerFull(id: string): boolean {
    if (this.floating !== null && (this.floating.layerId === id || this.floating.textureId === id)) {
      this.dropFloating();
    }    if (!this.removeLayerSilent(id)) {
      return false;
    }
    for (const content of this.contents.values()) {
      if (content.textureId === id) {
        content.textureId = null;
      }
    }
    for (const key of [...this.cells.keys()]) {
      if (key.startsWith(`${id}\n`)) {
        this.cells.delete(key);
      }
    }
    this.syncAllLayerRenders();
    return true;
  }

  private removeLayerSilent(id: string): boolean {
    const index = this.layers.findIndex((layer) => layer.id === id);
    if (index < 0) {
      return false;
    }
    // Promote direct children to roots in place; their subtrees stay intact
    // and the remaining order already satisfies the nesting invariant.
    for (const layer of this.layers) {
      if (layer.parentId === id) {
        layer.parentId = null;
        // A mask without a target cannot work: promote as a normal layer.
        layer.isMask = false;
      }
    }
    const [removed] = this.layers.splice(index, 1);
    if (removed !== undefined) {
      this.scene.remove(removed.plane);
      removed.material.dispose();
      removed.texture.dispose();
      removed.maskTexture?.dispose();
    }
    this.textures.delete(id);
    if (this.activeLayerId === id) {
      const next = this.layers[Math.min(index, this.layers.length - 1)];
      if (next !== undefined) {
        this.activeLayerId = next.id;
      }
    }
    return true;
  }

  private insertLayerSnapshot(snapshot: GnumarusMergedLayerSnapshot): void {
    const buffer = new Uint8ClampedArray(snapshot.buffer);
    const layer = this.createLayerInternal(
      snapshot.id,
      snapshot.name,
      snapshot.visible,
      snapshot.opacity,
      buffer,
      snapshot.width,
      snapshot.height,
      { ...IDENTITY_LAYER_TRANSFORM },
      { ...snapshot.lockedChannels },
      snapshot.blend,
      snapshot.parentId ?? null,
      snapshot.isMask ?? false,
      snapshot.locked,
    );
    // Only layers snapshotted with a layer-id texture get one back; fresh
    // layers own none, and legacy contents still pointing at the layer id
    // keep resolving through a regenerated entry.
    if (snapshot.textureName !== null || snapshot.detachedContents.length > 0) {
      this.textures.set(snapshot.id, {
        id: snapshot.id,
        name: snapshot.textureName ?? this.nextTextureName(),
        width: snapshot.width,
        height: snapshot.height,
        buffer,
      });
    }
    layer.renderTextureId = snapshot.id;
    const at = Math.min(Math.max(0, snapshot.stackIndex), this.layers.length);
    this.layers.splice(at, 0, layer);
    for (const cell of snapshot.cells) {
      if (this.contents.has(cell.content)) {
        this.cells.set(animationCellKey(snapshot.id, cell.frame), cell.content);
      }
    }
    for (const contentId of snapshot.detachedContents) {
      const content = this.contents.get(contentId);
      if (content !== undefined) {
        content.textureId = snapshot.id;
      }
    }
    this.activeLayerId = snapshot.id;
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
  }

  /**
   * Undo/redo helper for layer creation: remove restores the pre-creation
   * state (dropping the layer), reinsert brings the blank layer back.
   * Removal is id-keyed so it always targets the created layer; redo
   * refuses when that id is already taken.
   */
  /** Undo/redo helper for cell materialization: remove or blank-recreate the content/texture. */
  private applyAddedContent(snapshot: GnumarusAddedContentSnapshot, remove: boolean): boolean {
    const key = animationCellKey(snapshot.layerId, snapshot.frame);
    if (remove) {
      if (this.findLayer(snapshot.layerId) === null) {
        return false;
      }
      if (snapshot.textureId !== null) {
        if (this.floating !== null && this.floating.textureId === snapshot.textureId) {
          this.dropFloating();
        }
        const content = this.contents.get(snapshot.contentId);
        if (content !== undefined && content.textureId === snapshot.textureId) {
          content.textureId = null;
        }
        this.textures.delete(snapshot.textureId);
      }
      if (snapshot.createdContent) {
        if (this.cells.get(key) === snapshot.contentId) {
          this.cells.delete(key);
        }
        let referenced = false;
        for (const other of this.cells.values()) {
          if (other === snapshot.contentId) {
            referenced = true;
            break;
          }
        }
        if (!referenced) {
          this.contents.delete(snapshot.contentId);
        }
      }
      this.syncAllLayerRenders();
      return true;
    }
    if (this.findLayer(snapshot.layerId) === null) {
      return false;
    }
    if (!Number.isInteger(snapshot.frame) || snapshot.frame < 0 || snapshot.frame >= this.frameCount) {
      return false;
    }
    if (snapshot.createdContent && this.contents.has(snapshot.contentId)) {
      return false;
    }
    if (snapshot.textureId !== null && this.textures.has(snapshot.textureId)) {
      return false;
    }
    const existing = this.cells.get(key);
    if (existing !== undefined && existing !== snapshot.contentId) {
      return false;
    }
    if (snapshot.createdContent) {
      this.contents.set(snapshot.contentId, {
        id: snapshot.contentId,
        name: snapshot.contentName,
        textureId: null,
        textId: null,
        svgId: null,
        model3dId: null,
        tilemapId: null,
        flyCam: null,
        transform: { ...IDENTITY_LAYER_TRANSFORM },
      });
    }
    const content = this.contents.get(snapshot.contentId);
    if (content === undefined) {
      return false;
    }
    if (snapshot.textureId !== null) {
      this.textures.set(snapshot.textureId, {
        id: snapshot.textureId,
        name: snapshot.textureName ?? snapshot.textureId,
        width: snapshot.textureWidth,
        height: snapshot.textureHeight,
        buffer: createPixelBuffer(snapshot.textureWidth, snapshot.textureHeight),
      });
      content.textureId = snapshot.textureId;
    }
    this.cells.set(key, snapshot.contentId);
    this.syncAllLayerRenders();
    return true;
  }

  private applyAddedLayer(snapshot: GnumarusAddedLayerSnapshot, remove: boolean): boolean {
    if (remove) {
      if (this.findLayer(snapshot.id) === null || this.layers.length <= 1) {
        return false;
      }
      if (!this.removeLayerFull(snapshot.id)) {
        return false;
      }
      if (snapshot.prevActiveLayerId !== null && this.findLayer(snapshot.prevActiveLayerId) !== null) {
        this.activeLayerId = snapshot.prevActiveLayerId;
      }
      this.refreshLayerStacking();
      this.render();
      return true;
    }
    if (this.findLayer(snapshot.id) !== null) {
      return false;
    }
    const layer = this.createLayerInternal(
      snapshot.id,
      snapshot.name,
      snapshot.visible,
      snapshot.opacity,
      createPixelBuffer(snapshot.width, snapshot.height),
      snapshot.width,
      snapshot.height,
      { ...IDENTITY_LAYER_TRANSFORM },
      { ...snapshot.lockedChannels },
      snapshot.blend,
      snapshot.parentId,
      snapshot.isMask,
      snapshot.locked,
    );
    const at = Math.min(Math.max(0, snapshot.stackIndex), this.layers.length);
    this.layers.splice(at, 0, layer);
    this.activeLayerId = snapshot.id;
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    return true;
  }

  /** True when no cell entry references the given frame. */
  private frameHasCells(frame: number): boolean {
    for (const key of this.cells.keys()) {
      const separator = key.lastIndexOf("\n");
      if (Number.parseInt(key.slice(separator + 1), 10) === frame) {
        return true;
      }
    }
    return false;
  }

  /**
   * Undo/redo helper for frame creation: remove drops the frame (cells
   * included, like manual deletion), reinsert restores the empty frame.
   * The stored frame count guards against untracked structural changes
   * (manual deletes); renames are tolerated on empty frames only.
   */
  private applyAddedFrame(snapshot: GnumarusAddedFrameSnapshot, remove: boolean): boolean {
    if (remove) {
      if (this.frameCount !== snapshot.frameCount) {
        return false;
      }
      if (snapshot.frame < 0 || snapshot.frame >= this.frameCount) {
        return false;
      }
      if (this.frameNames[snapshot.frame] !== snapshot.name && this.frameHasCells(snapshot.frame)) {
        return false;
      }
      if (!this.removeFrame(snapshot.frame)) {
        return false;
      }
      if (
        snapshot.prevFrame >= 0 &&
        snapshot.prevFrame < this.frameCount &&
        snapshot.prevFrame !== this.currentFrame
      ) {
        this.setCurrentFrame(snapshot.prevFrame);
      }
      return true;
    }
    if (this.frameCount !== snapshot.frameCount - 1) {
      return false;
    }
    if (snapshot.frame < 0 || snapshot.frame > this.frameCount) {
      return false;
    }
    this.cells = insertFrameCells(this.cells, snapshot.frame);
    this.frameDurations = insertFrameDurations(this.frameDurations, snapshot.frame);
    this.frameNames = insertFrameNames(this.frameNames, snapshot.frame, snapshot.name);
    this.namedAnimations = mapNamedAnimationFrames(this.namedAnimations, (frame) =>
      frame >= snapshot.frame ? frame + 1 : frame,
    );
    this.frameCount += 1;
    if (this.floating !== null && this.floating.frame >= snapshot.frame) {
      this.floating.frame += 1;
    }
    this.currentFrame = snapshot.frame;
    this.stabilizerPos = null;
    this.stabilizerTarget = null;
    this.stopFollowLoop();
    this.resetBrushPixelPerfect();
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.emitStats();
    this.updateSelectionOverlay();
    this.onLayersChanged?.();
    return true;
  }

  /**
   * Merge the layer into the one immediately below it, sampling the upper
   * cell's texture through its own size and transform and using its opacity.
   * Operates on the current frame's resolved pixels. When the below cell has
   * no usable texture, the upper cell's content (empty below cell) or its
   * texture (textureless below content) is linked into the lower cell
   * instead of compositing pixels.
   * The merged layer is removed only when all of its cells in every other
   * frame are empty or hold textureless contents; otherwise the layer is
   * kept, only the current cell's content is dissociated (the cell becomes
   * empty) and the other frames stay untouched. Either way the result is a
   * single undoable history entry.
   */
  mergeDown(id: string): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const index = this.layers.findIndex((layer) => layer.id === id);
    if (index <= 0) {
      return false;
    }
    const upper = this.layers[index];
    const lower = this.layers[index - 1];
    if (upper === undefined || lower === undefined) {
      return false;
    }
    // Merging reads the upper layer and writes the lower one: both sides
    // must be effectively visible.
    if (this.denyEditIfLayerNotEditable(upper.id) || this.denyEditIfLayerNotEditable(lower.id)) {
      return false;
    }
    // Masks modulate instead of compositing, and parents carrying masks would
    // orphan them: merging with masks involved is refused.
    if (upper.isMask || lower.isMask || this.directMasksOf(upper.id).length > 0) {
      return false;
    }
    const frame = this.currentFrame;
    const currentCellKey = animationCellKey(id, frame);
    const currentContentId = this.cells.get(currentCellKey) ?? null;
    const upperContent = currentContentId === null ? undefined : this.contents.get(currentContentId);
    const upperTextureId = upperContent?.textureId ?? null;
    const upperEntry = upperTextureId === null ? undefined : this.textures.get(upperTextureId);
    // The layer-id texture is legacy: layers created after the decoupling
    // own no textures entry, so the snapshot falls back to the layer itself.
    const ownedEntry = this.textures.get(id);
    if (
      currentContentId === null ||
      upperContent === undefined ||
      upperTextureId === null ||
      upperEntry === undefined
    ) {
      return false;
    }
    const lowerCellKey = animationCellKey(lower.id, frame);
    const lowerContentId = this.cells.get(lowerCellKey) ?? null;
    const lowerContent = lowerContentId === null ? undefined : this.contents.get(lowerContentId);
    const lowerTextureId = lowerContent?.textureId ?? null;
    if (
      this.floating !== null &&
      this.floating.active &&
      (this.floating.textureId === upperTextureId || this.floating.textureId === lowerTextureId)
    ) {
      this.commitFloating();
    }
    if (lowerTextureId === null) {
      return this.mergeDownRelink(index, id, lower.id, frame, currentCellKey, currentContentId, upperTextureId, lowerCellKey, lowerContent);
    }
    const lowerEntry = this.textures.get(lowerTextureId);
    if (lowerEntry === undefined) {
      return this.mergeDownRelink(index, id, lower.id, frame, currentCellKey, currentContentId, upperTextureId, lowerCellKey, lowerContent);
    }
    const base = lowerEntry.buffer.slice();
    for (let y = 0; y < lowerEntry.height; y += 1) {
      for (let x = 0; x < lowerEntry.width; x += 1) {
        const project = layerPixelCenterToProject(x, y, lowerEntry.width, lowerEntry.height, lower.transform);
        const sample = projectToLayerPixel(
          project.x,
          project.y,
          upperEntry.width,
          upperEntry.height,
          upper.transform,
        );
        if (sample === null) {
          continue;
        }
        compositePixelOver(
          lowerEntry.buffer,
          (y * lowerEntry.width + x) * 4,
          upperEntry.buffer,
          (sample.y * upperEntry.width + sample.x) * 4,
          upper.opacity,
          lower.lockedChannels,
        );
      }
    }
    const diff = computeImageDiff(base, lowerEntry.buffer, lowerEntry.width, lowerEntry.height);
    const lowerOwner = lowerTextureId;
    const keepLayer = this.mergeDownKeepsLayer(id);
    const snapshot: GnumarusMergedLayerSnapshot = {
      id: upper.id,
      name: upper.name,
      textureName: ownedEntry?.name ?? null,
      visible: upper.visible,
      locked: upper.locked,
      opacity: upper.opacity,
      width: ownedEntry?.width ?? upper.width,
      height: ownedEntry?.height ?? upper.height,
      transform: { ...upper.transform },
      lockedChannels: { ...upper.lockedChannels },
      blend: upper.blend,
      parentId: upper.parentId,
      isMask: upper.isMask,
      stackIndex: index,
      buffer: (ownedEntry?.buffer ?? upper.buffer).slice(),
      cells: [],
      detachedContents: [],
    };
    if (keepLayer) {
      this.cells.delete(currentCellKey);
      this.activeLayerId = lower.id;
      this.pushHistory({
        type: "merge",
        merge: {
          lowerLayerId: lowerOwner,
          lowerDiff: diff,
          upper: snapshot,
          removedLayer: false,
          dissociatedCell: { layer: id, frame: this.currentFrame, content: currentContentId },
          associatedCell: null,
          textureLink: null,
        },
      });
    } else {
      const collected = this.collectMergeSnapshotCells(id);
      snapshot.cells = collected.cells;
      snapshot.detachedContents = collected.detachedContents;
      this.removeLayerFull(id);
      this.activeLayerId = lower.id;
      this.pushHistory({
        type: "merge",
        merge: {
          lowerLayerId: lowerOwner,
          lowerDiff: diff,
          upper: snapshot,
          removedLayer: true,
          dissociatedCell: null,
          associatedCell: null,
          textureLink: null,
        },
      });
    }
    this.markTextureViewsDirty(lowerOwner);
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return true;
  }

  /** True when the layer must survive a merge because another frame holds textured content. */
  private mergeDownKeepsLayer(id: string): boolean {
    for (let frame = 0; frame < this.frameCount; frame += 1) {
      if (frame === this.currentFrame) {
        continue;
      }
      const otherContentId = this.cells.get(animationCellKey(id, frame));
      if (otherContentId === undefined) {
        continue;
      }
      const otherContent = this.contents.get(otherContentId);
      if (otherContent === undefined || otherContent.textureId === null) {
        continue;
      }
      if (!this.textures.has(otherContent.textureId)) {
        continue;
      }
      return true;
    }
    return false;
  }

  /** Upper cells plus owned-texture contents detached by a layer-removing merge (captured before removal). */
  private collectMergeSnapshotCells(id: string): {
    cells: Array<{ frame: number; content: string }>;
    detachedContents: string[];
  } {
    const cells: Array<{ frame: number; content: string }> = [];
    for (const [key, contentId] of this.cells) {
      if (key.startsWith(`${id}\n`)) {
        const separator = key.lastIndexOf("\n");
        cells.push({ frame: Number.parseInt(key.slice(separator + 1), 10), content: contentId });
      }
    }
    const detachedContents: string[] = [];
    for (const content of this.contents.values()) {
      if (content.textureId === id) {
        detachedContents.push(content.id);
      }
    }
    return { cells, detachedContents };
  }

  /**
   * Merge fallback used when the below cell has no usable texture at the
   * current frame: link the upper cell's content into the empty lower cell,
   * or link its texture into the textureless lower content, then dissociate
   * the upper cell. The upper layer is removed only when all its other
   * frames are empty or textureless (same rule as the composite path).
   */
  private mergeDownRelink(
    index: number,
    upperId: string,
    lowerId: string,
    frame: number,
    currentCellKey: string,
    currentContentId: string,
    upperTextureId: string,
    lowerCellKey: string,
    lowerContent: GnumarusCellContent | undefined,
  ): boolean {
    const upper = this.findLayer(upperId);
    const lower = this.findLayer(lowerId);
    if (upper === null || lower === null) {
      return false;
    }
    // The layer-id texture is legacy (see mergeDown); fall back to the layer.
    const ownedEntry = this.textures.get(upperId);
    const snapshot: GnumarusMergedLayerSnapshot = {
      id: upper.id,
      name: upper.name,
      textureName: ownedEntry?.name ?? null,
      visible: upper.visible,
      locked: upper.locked,
      opacity: upper.opacity,
      width: ownedEntry?.width ?? upper.width,
      height: ownedEntry?.height ?? upper.height,
      transform: { ...upper.transform },
      lockedChannels: { ...upper.lockedChannels },
      blend: upper.blend,
      parentId: upper.parentId,
      isMask: upper.isMask,
      stackIndex: index,
      buffer: (ownedEntry?.buffer ?? upper.buffer).slice(),
      cells: [],
      detachedContents: [],
    };
    let associatedCell: { layer: string; frame: number; content: string } | null = null;
    let textureLink: { contentId: string; before: string | null; after: string | null } | null = null;
    if (lowerContent === undefined) {
      this.cells.set(lowerCellKey, currentContentId);
      associatedCell = { layer: lowerId, frame, content: currentContentId };
    } else {
      const before = lowerContent.textureId;
      lowerContent.textureId = upperTextureId;
      textureLink = { contentId: lowerContent.id, before, after: upperTextureId };
    }
    if (this.mergeDownKeepsLayer(upperId)) {
      this.cells.delete(currentCellKey);
      this.activeLayerId = lowerId;
      this.pushHistory({
        type: "merge",
        merge: {
          lowerLayerId: lowerId,
          lowerDiff: null,
          upper: snapshot,
          removedLayer: false,
          dissociatedCell: { layer: upperId, frame, content: currentContentId },
          associatedCell,
          textureLink,
        },
      });
    } else {
      const collected = this.collectMergeSnapshotCells(upperId);
      snapshot.cells = collected.cells;
      snapshot.detachedContents = collected.detachedContents;
      this.removeLayerFull(upperId);
      this.activeLayerId = lowerId;
      this.pushHistory({
        type: "merge",
        merge: {
          lowerLayerId: lowerId,
          lowerDiff: null,
          upper: snapshot,
          removedLayer: true,
          dissociatedCell: null,
          associatedCell,
          textureLink,
        },
      });
    }
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return true;
  }

  /** Point a content at a texture (history undo/redo of a merge texture relink). */
  private setContentTextureForHistory(contentId: string, textureId: string | null): boolean {
    const content = this.contents.get(contentId);
    if (content === undefined) {
      return false;
    }
    if (textureId !== null && !this.textures.has(textureId)) {
      return false;
    }
    content.textureId = textureId;
    this.syncAllLayerRenders();
    return true;
  }

  /** Re-associate a cell content (history undo of a keep-layer merge). */
  private associateCellForHistory(layerId: string, frame: number, contentId: string): boolean {
    if (this.findLayer(layerId) === null || !this.contents.has(contentId)) {
      return false;
    }
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.frameCount) {
      return false;
    }
    this.cells.set(animationCellKey(layerId, frame), contentId);
    this.syncAllLayerRenders();
    return true;
  }

  /** Dissociate a cell content (history redo of a keep-layer merge). */
  private dissociateCellForHistory(layerId: string, frame: number): boolean {
    const key = animationCellKey(layerId, frame);
    if (!this.cells.has(key)) {
      return false;
    }
    this.cells.delete(key);
    this.syncAllLayerRenders();
    return true;
  }

  renameLayer(id: string, name: string): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const layer = this.findLayer(id);
    const trimmed = name.trim().slice(0, 64);
    if (layer === null || trimmed.length === 0) {
      return false;
    }
    layer.name = trimmed;
    this.emitStats();
    this.onLayersChanged?.();
    return true;
  }

  setLayerVisible(id: string, visible: boolean): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const layer = this.findLayer(id);
    if (layer === null) {
      return false;
    }
    layer.visible = visible;
    // Hiding a layer hides its whole subtree on canvas; showing restores
    // descendants whose own flags (and remaining ancestors) allow it.
    const affected: string[] = [];
    for (const entry of this.layers) {
      if (entry.id === id || this.isDescendantOf(entry.id, id)) {
        affected.push(entry.id);
      }
    }
    this.refreshBlockVisibility(affected);
    // Visibility toggles can change mask contributions (mask on/off, or an
    // ancestor hiding a mask): recompute every masked parent.
    this.queueAllMaskRefreshes();
    this.render();
    this.emitStats();
    return true;
  }

  /**
   * Toggle the layer edit lock (rendering untouched: locked layers keep
   * painting to the canvas, they just refuse content edits). Like the
   * visibility toggle this is administrative, hence undo-free.
   */
  setLayerLocked(id: string, locked: boolean): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const layer = this.findLayer(id);
    if (layer === null) {
      return false;
    }
    layer.locked = locked;
    this.emitStats();
    return true;
  }

  /** True when `descendant` is strictly below `ancestor` in the tree. */
  private isDescendantOf(descendant: string, ancestor: string): boolean {
    if (descendant === ancestor) {
      return false;
    }
    const seen = new Set<string>([descendant]);
    let current = this.findLayer(descendant)?.parentId ?? null;
    while (current !== null) {
      if (current === ancestor) {
        return true;
      }
      if (seen.has(current)) {
        return false;
      }
      seen.add(current);
      current = this.findLayer(current)?.parentId ?? null;
    }
    return false;
  }

  setLayerOpacity(id: string, opacity: number): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const layer = this.findLayer(id);
    if (layer === null) {
      return false;
    }
    const clamped = Math.min(1, Math.max(0, opacity));
    layer.opacity = clamped;
    layer.material.uniforms["uOpacity"]!.value = clamped;
    // Mask opacity scales the mask effect: refresh the masked parent.
    if (layer.isMask && layer.parentId !== null) {
      this.queueMaskRefresh(layer.parentId);
    } else if (this.directMasksOf(layer.id).length > 0) {
      this.queueMaskRefresh(layer.id);
    }
    this.render();
    return true;
  }

  /** Active blend mode of a layer (for the layers panel and tests). */
  getLayerBlendMode(id: string): GnumarusLayerBlendMode | null {
    const layer = this.findLayer(id);
    return layer === null ? null : layer.blend;
  }

  /** Set the compositing blend mode of a layer (undoable: no, like opacity). */
  setLayerBlendMode(id: string, blend: GnumarusLayerBlendMode): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const layer = this.findLayer(id);
    if (layer === null) {
      return false;
    }
    const parsed = parseLayerBlendMode(blend);
    if (parsed === layer.blend) {
      return false;
    }
    layer.blend = parsed;
    this.applyLayerBlending(layer);
    this.render();
    this.onLayersChanged?.();
    return true;
  }

  /** Map a layer blend mode onto its three.js material blending factors. */
  private applyLayerBlending(layer: GnumarusLayer): void {
    const material = layer.material;
    switch (layer.blend) {
      case "multiply":
        // out = S*D*As + D*(1-As) for opaque backdrops: exact for opaque and
        // transparent texels (transparent shows through via the discard above).
        material.blending = THREE.CustomBlending;
        material.blendSrc = THREE.DstColorFactor;
        material.blendDst = THREE.OneMinusSrcAlphaFactor;
        material.blendEquation = THREE.AddEquation;
        break;
      case "screen":
        material.blending = THREE.CustomBlending;
        material.blendSrc = THREE.OneFactor;
        material.blendDst = THREE.OneMinusSrcColorFactor;
        material.blendEquation = THREE.AddEquation;
        break;
      case "darken":
        material.blending = THREE.CustomBlending;
        material.blendSrc = THREE.OneFactor;
        material.blendDst = THREE.OneFactor;
        material.blendEquation = THREE.MinEquation;
        break;
      case "lighten":
        material.blending = THREE.CustomBlending;
        material.blendSrc = THREE.OneFactor;
        material.blendDst = THREE.OneFactor;
        material.blendEquation = THREE.MaxEquation;
        break;
      case "add":
        // out = S*As + D: exact for opaque backdrops at any source alpha.
        material.blending = THREE.CustomBlending;
        material.blendSrc = THREE.SrcAlphaFactor;
        material.blendDst = THREE.OneFactor;
        material.blendEquation = THREE.AddEquation;
        break;
      case "normal":
      default:
        material.blending = THREE.NormalBlending;
        break;
    }
    if (material.blending === THREE.CustomBlending) {
      // outA = Sa + Da*(1-Sa): plain source-over alpha for every mode.
      // outA = Sa + Da*(1-Sa): plain source-over alpha for every mode.
      material.blendSrcAlpha = THREE.OneFactor;
      material.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
      material.blendEquationAlpha = THREE.AddEquation;
    }
    material.needsUpdate = true;
  }

  setLayerLockedChannels(id: string, locked: GnumarusChannelLock): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const layer = this.findLayer(id);
    if (layer === null) {
      return false;
    }
    layer.lockedChannels = parseChannelLock(locked);
    this.emitStats();
    return true;
  }

  setLayerChannelLocked(id: string, channel: "r" | "g" | "b" | "a", locked: boolean): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const layer = this.findLayer(id);
    if (layer === null) {
      return false;
    }
    layer.lockedChannels[channel] = locked === true;
    this.emitStats();
    return true;
  }

  /**
   * Move a layer within its own level (roots or same-parent children),
   * carrying its whole descendant block. Returns false at the level edge.
   */
  moveLayer(id: string, direction: "up" | "down"): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const order = this.layerOrderIds();
    const parents = this.layerParentMap();
    const next = moveLayerBlock(order, parents, id, direction);
    if (next === null) {
      return false;
    }
    this.applyLayerOrder(next);
    this.refreshLayerStacking();
    this.render();
    this.emitStats();
    return true;
  }

  /** Move a layer up/down, wrapping around inside its own level. */
  moveLayerWrapping(id: string, direction: "up" | "down"): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (this.layers.length <= 1) {
      return false;
    }
    const order = this.layerOrderIds();
    const parents = this.layerParentMap();
    const next = moveLayerBlockWrapping(order, parents, id, direction);
    if (next === null) {
      return false;
    }
    this.applyLayerOrder(next);
    this.refreshLayerStacking();
    this.render();
    this.emitStats();
    return true;
  }

  exportLayers(): GnumarusLayerPixels[] {
    return this.layers.map((layer) => ({
      id: layer.id,
      width: layer.width,
      height: layer.height,
      // No render texture (empty cell): no pixels, so flattening skips it.
      buffer: layer.renderTextureId === null ? new Uint8ClampedArray(0) : layer.buffer,
    }));
  }

  setLayerTransform(id: string, transform: Partial<GnumarusLayerTransform>): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (this.denyEditIfLayerNotEditable(id)) {
      return false;
    }
    if (
      this.floating !== null &&
      this.floating.active &&
      this.floating.layerId === id &&
      this.floating.frame === this.currentFrame
    ) {
      this.commitFloating();
    }
    const ensured = this.ensureCellContentOnly(id, this.currentFrame);
    if (ensured === null) {
      return false;
    }
    const session = this.transformHistorySession;
    if (session !== null && session.layerId === id && session.frame === this.currentFrame) {
      // Inside a drag gesture: the session owns history (one entry on
      // pointerup). Capture the baseline once, then mutate without pushing.
      if (session.contentId === null) {
        session.contentId = ensured.id;
        session.before = { ...ensured.transform };
      } else if (session.contentId !== ensured.id) {
        // Content swapped mid-gesture (should not happen): fall back to a
        // discrete step so the session baseline stays coherent.
        const before = { ...ensured.transform };
        this.writePartialTransform(ensured.transform, transform, id);
        this.pushCellTransformHistory(ensured.id, before, ensured.transform);
        this.syncAllLayerRenders();
        this.layoutSceneTransforms();
        this.render();
        this.updatePreviews();
        this.onTransformChanged?.();
        return true;
      }
      this.writePartialTransform(ensured.transform, transform, id);
      this.syncAllLayerRenders();
      this.layoutSceneTransforms();
      this.render();
      this.updatePreviews();
      this.onTransformChanged?.();
      return true;
    }
    const before = { ...ensured.transform };
    this.writePartialTransform(ensured.transform, transform, id);
    this.pushCellTransformHistory(ensured.id, before, ensured.transform);
    this.syncAllLayerRenders();
    this.layoutSceneTransforms();
    this.render();
    this.updatePreviews();
    this.onTransformChanged?.();
    return true;
  }

  /** Clamp and write one partial transform onto a content transform in place. */
  private writePartialTransform(
    target: GnumarusLayerTransform,
    transform: Partial<GnumarusLayerTransform>,
    layerId: string,
  ): void {
    if (transform.x !== undefined) {
      target.x = transform.x;
    }
    if (transform.y !== undefined) {
      target.y = transform.y;
    }
    if (transform.rotation !== undefined) {
      target.rotation = normalizeRotation(transform.rotation);
    }
    if (transform.rotationX !== undefined) {
      const raw = Number.isFinite(transform.rotationX) ? (transform.rotationX as number) : 0;
      target.rotationX = normalizeRotation(raw);
    }
    if (transform.rotationY !== undefined) {
      const raw = Number.isFinite(transform.rotationY) ? (transform.rotationY as number) : 0;
      target.rotationY = normalizeRotation(raw);
    }
    if (transform.flipX !== undefined) {
      target.flipX = transform.flipX;
    }
    if (transform.flipY !== undefined) {
      target.flipY = transform.flipY;
    }
    if (transform.scaleX !== undefined || transform.scaleY !== undefined) {
      // Keep at least 1px (and at most GNUMARUS_MAX_LAYER_DIMENSION) of
      // effective dimension per axis; non-finite or non-positive scales
      // fall back to the minimum.
      const layer = this.findLayer(layerId);
      const width = layer === null ? 64 : Math.max(1, layer.width);
      const height = layer === null ? 64 : Math.max(1, layer.height);
      if (transform.scaleX !== undefined) {
        const raw = Number.isFinite(transform.scaleX) ? (transform.scaleX as number) : 0;
        target.scaleX = Math.min(
          GNUMARUS_MAX_LAYER_DIMENSION / width,
          Math.max(1 / width, raw),
        );
      }
      if (transform.scaleY !== undefined) {
        const raw = Number.isFinite(transform.scaleY) ? (transform.scaleY as number) : 0;
        target.scaleY = Math.min(
          GNUMARUS_MAX_LAYER_DIMENSION / height,
          Math.max(1 / height, raw),
        );
      }
    }
    if (transform.skewX !== undefined) {
      const raw = Number.isFinite(transform.skewX) ? (transform.skewX as number) : 0;
      target.skewX = Math.min(
        GNUMARUS_MAX_LAYER_SKEW,
        Math.max(-GNUMARUS_MAX_LAYER_SKEW, raw),
      );
    }
    if (transform.skewY !== undefined) {
      const raw = Number.isFinite(transform.skewY) ? (transform.skewY as number) : 0;
      target.skewY = Math.min(
        GNUMARUS_MAX_LAYER_SKEW,
        Math.max(-GNUMARUS_MAX_LAYER_SKEW, raw),
      );
    }
  }

  resetLayerTransform(id: string): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (this.denyEditIfLayerNotEditable(id)) {
      return false;
    }
    if (
      this.floating !== null &&
      this.floating.active &&
      this.floating.layerId === id &&
      this.floating.frame === this.currentFrame
    ) {
      this.commitFloating();
    }
    const ensured = this.ensureCellContentOnly(id, this.currentFrame);
    if (ensured === null) {
      return false;
    }
    const session = this.transformHistorySession;
    if (session !== null && session.layerId === id && session.frame === this.currentFrame) {
      if (session.contentId === null) {
        session.contentId = ensured.id;
        session.before = { ...ensured.transform };
      } else if (session.contentId !== ensured.id) {
        const before = { ...ensured.transform };
        ensured.transform = { ...IDENTITY_LAYER_TRANSFORM };
        this.pushCellTransformHistory(ensured.id, before, ensured.transform);
        this.syncAllLayerRenders();
        this.layoutSceneTransforms();
        this.render();
        this.updatePreviews();
        this.emitStats();
        this.onTransformChanged?.();
        return true;
      }
      ensured.transform = { ...IDENTITY_LAYER_TRANSFORM };
      this.syncAllLayerRenders();
      this.layoutSceneTransforms();
      this.render();
      this.updatePreviews();
      this.emitStats();
      this.onTransformChanged?.();
      return true;
    }
    const before = { ...ensured.transform };
    ensured.transform = { ...IDENTITY_LAYER_TRANSFORM };
    this.pushCellTransformHistory(ensured.id, before, ensured.transform);
    this.syncAllLayerRenders();
    this.layoutSceneTransforms();
    this.render();
    this.updatePreviews();
    this.emitStats();
    this.onTransformChanged?.();
    return true;
  }

  /** Replace a texture's pixels and refresh every layer view showing it. */
  private setTexturePixels(textureId: string, width: number, height: number, buffer: Uint8ClampedArray): boolean {
    const entry = this.textures.get(textureId);
    if (entry === undefined) {
      return false;
    }
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
      return false;
    }
    if (buffer.length !== width * height * 4) {
      return false;
    }
    entry.width = width;
    entry.height = height;
    entry.buffer = buffer;
    this.syncAllLayerRenders();
    return true;
  }

  private applyLayerResize(textureId: string, width: number, height: number, buffer: Uint8ClampedArray): boolean {
    const copy = new Uint8ClampedArray(buffer);
    if (!this.setTexturePixels(textureId, width, height, copy)) {
      return false;
    }
    return true;
  }

  /**
   * Resize a layer's own texture, preserving top-left pixels.
   * Larger dimensions expand right and down with transparent pixels.
   * Smaller dimensions crop excess right and below.
   * Returns false for unknown layers, invalid dimensions or no-op resizes.
   * Successful resizes are undoable.
   */
  resizeLayer(id: string, newWidth: number, newHeight: number): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const layer = this.findLayer(id);
    if (layer === null) {
      return false;
    }
    if (this.denyEditIfLayerNotEditable(id)) {
      return false;
    }
    if (!Number.isFinite(newWidth) || !Number.isFinite(newHeight)) {
      return false;
    }
    const clampedWidth = clampLayerDim(newWidth);
    const clampedHeight = clampLayerDim(newHeight);
    // Resize targets the layer's current cell texture, materializing an
    // empty cell on demand; derived contents have no paintable texture.
    const ensured = this.ensureCellContent(id, this.currentFrame);
    if (ensured === null) {
      return false;
    }
    const texture = ensured.texture;
    if (clampedWidth === texture.width && clampedHeight === texture.height) {
      return false;
    }
    this.commitFloatingIfHomeTexture(texture.id);
    const beforeWidth = texture.width;
    const beforeHeight = texture.height;
    const beforeBuffer = texture.buffer.slice();
    const nextBuffer = resizePixelBuffer(texture.buffer, texture.width, texture.height, clampedWidth, clampedHeight);
    const afterBuffer = nextBuffer.slice();
    if (!this.setTexturePixels(texture.id, clampedWidth, clampedHeight, nextBuffer)) {
      return false;
    }
    this.pushHistory({
      type: "resize",
      resize: {
        layerId: id,
        textureId: texture.id,
        beforeWidth,
        beforeHeight,
        beforeBuffer,
        afterWidth: clampedWidth,
        afterHeight: clampedHeight,
        afterBuffer,
      },
    });
    this.markTextureViewsDirty(texture.id);
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return true;
  }

  /**
   * Crop a texture to the smallest box containing every pixel with alpha
   * strictly greater than `threshold` (integer 0..254, clamped). Every cell
   * content referencing the texture has its transform shifted so the
   * remaining pixels keep the same apparent project position.
   * Returns false for missing textures, fully transparent textures and
   * already-tight textures (no history entry in those cases).
   * Successful crops are undoable.
   */
  fitTextureToSize(textureId: string, threshold: number): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const entry = this.textures.get(textureId);
    if (entry === undefined) {
      return false;
    }
    if (this.denyEditIfTextureNotEditable(textureId)) {
      return false;
    }
    this.commitFloatingIfHomeTexture(textureId);
    const limit = Number.isFinite(threshold) ? Math.min(254, Math.max(0, Math.floor(threshold))) : 0;
    const found = findAlphaBoundingBox(entry.buffer, entry.width, entry.height, limit);
    if (found === null) {
      return false;
    }
    // Textures never shrink below 1x1: a degenerate box keeps one row/column.
    const box = clampCropBoxToMin1(found);
    if (box.left === 0 && box.top === 0 && box.width === entry.width && box.height === entry.height) {
      return false;
    }
    return this.applyTextureCropBox(textureId, entry, box);
  }

  /**
   * Crop a cell texture to the region visible on the canvas through that
   * cell content transform. Returns "cropped" on success, "unchanged" when
   * the cell has no texture or the texture already lies fully inside the
   * canvas, and "outside" when the content sits fully outside the canvas
   * (cropping would destroy every pixel, so nothing happens).
   */
  /**
   * Crop a cell texture to an explicit image-space box (the crop tool path).
   * The box is intersected with the texture: empty intersections report
   * outside, full coverage reports unchanged, and textureless cells report
   * empty (nothing is materialized). Successful crops are single undoable
   * fit-history entries, like the canvas crop.
   */
  cropCellTextureToBox(
    layerId: string,
    frame: number,
    left: number,
    top: number,
    width: number,
    height: number,
  ): "cropped" | "unchanged" | "outside" | "empty" {
    if (this.denyEditsLocked()) {
      return "unchanged";
    }
    if (this.denyEditIfLayerNotEditable(layerId)) {
      return "unchanged";
    }
    if (this.isCellContentEmpty(layerId, frame)) {
      return "empty";
    }
    const contentId = this.cells.get(animationCellKey(layerId, frame));
    const content = contentId === undefined ? undefined : this.contents.get(contentId);
    const textureId = content?.textureId ?? null;
    const entry = textureId === null ? undefined : this.textures.get(textureId);
    if (entry === undefined || textureId === null || content === undefined) {
      return "empty";
    }
    this.commitFloatingIfHomeTexture(textureId);
    const boxLeft = Math.max(0, Math.floor(left));
    const boxTop = Math.max(0, Math.floor(top));
    const boxRight = Math.min(entry.width, Math.ceil(left + width));
    const boxBottom = Math.min(entry.height, Math.ceil(top + height));
    if (boxRight <= boxLeft || boxBottom <= boxTop) {
      return "outside";
    }
    if (boxLeft === 0 && boxTop === 0 && boxRight === entry.width && boxBottom === entry.height) {
      return "unchanged";
    }
    const box = { left: boxLeft, top: boxTop, width: boxRight - boxLeft, height: boxBottom - boxTop };
    return this.applyTextureCropBox(textureId, entry, box) ? "cropped" : "unchanged";
  }

  /**
   * Grow-or-crop a cell texture to an image-space box (the Grow or Crop
   * tool path). Unlike the crop tool the box is NOT clamped to the
   * texture: negative origins and overhangs pad with transparent pixels,
   * so the result always spans exactly the requested box. Empty cells
   * report empty, zero-overlap boxes report outside, oversized boxes
   * report outside, and identical bounds report unchanged (no history).
   * Successful commits are single undoable fit-history entries.
   */
  growCropCellTextureToBox(
    layerId: string,
    frame: number,
    left: number,
    top: number,
    width: number,
    height: number,
  ): "cropped" | "unchanged" | "outside" | "empty" {
    if (this.denyEditsLocked()) {
      return "unchanged";
    }
    if (this.denyEditIfLayerNotEditable(layerId)) {
      return "unchanged";
    }
    if (this.isCellContentEmpty(layerId, frame)) {
      return "empty";
    }
    const contentId = this.cells.get(animationCellKey(layerId, frame));
    const content = contentId === undefined ? undefined : this.contents.get(contentId);
    const textureId = content?.textureId ?? null;
    const entry = textureId === null ? undefined : this.textures.get(textureId);
    if (entry === undefined || textureId === null || content === undefined) {
      return "empty";
    }
    this.commitFloatingIfHomeTexture(textureId);
    const normalized = normalizeGrowBox(left, top, left + width, top + height);
    const boxLeft = normalized.left;
    const boxTop = normalized.top;
    const boxWidth = normalized.width;
    const boxHeight = normalized.height;
    if (boxWidth > GNUMARUS_MAX_TEXTURE_DIM || boxHeight > GNUMARUS_MAX_TEXTURE_DIM) {
      return "outside";
    }
    if (boxLeft === 0 && boxTop === 0 && boxWidth === entry.width && boxHeight === entry.height) {
      return "unchanged";
    }
    if (boxLeft + boxWidth <= 0 || boxTop + boxHeight <= 0 || boxLeft >= entry.width || boxTop >= entry.height) {
      return "outside";
    }
    const box = { left: boxLeft, top: boxTop, width: boxWidth, height: boxHeight };
    return this.applyTextureCropBox(textureId, entry, box) ? "cropped" : "unchanged";
  }

  /**
   * Commit the pending grow-or-crop box to the current cell texture, then
   * re-seat the box on the new texture so adjustment can continue.
   */
  commitGrowBox(): "cropped" | "unchanged" | "outside" | "empty" | "none" {
    if (this.denyEditsLocked()) {
      return "unchanged";
    }
    const box = this.growBox;
    const layer = this.activeLayer();
    if (box === null || layer === null) {
      return "none";
    }
    const left = Math.min(box.x0, box.x1);
    const top = Math.min(box.y0, box.y1);
    const outcome = this.growCropCellTextureToBox(
      layer.id,
      this.currentFrame,
      left,
      top,
      Math.abs(box.x1 - box.x0),
      Math.abs(box.y1 - box.y0),
    );
    if (outcome === "cropped") {
      const textureId = this.getCellTextureId(layer.id, this.currentFrame);
      const entry = textureId === null ? undefined : this.textures.get(textureId);
      if (entry !== undefined) {
        this.growBox = { x0: 0, y0: 0, x1: entry.width, y1: entry.height };
      } else {
        this.growBox = null;
      }
      this.growDrag = null;
    } else if (outcome === "empty") {
      this.growBox = null;
      this.growDrag = null;
    }
    const textureId = this.getCellTextureId(layer.id, this.currentFrame);
    const entry = textureId === null ? undefined : this.textures.get(textureId);
    this.onCropOutcome?.(outcome, entry?.width ?? 0, entry?.height ?? 0);
    return outcome;
  }

  /**
   * Auto-create the grow-or-crop box on the current cell texture, or clear
   * it when the cell has no texture to reshape.
   */
  private initGrowBox(): void {
    this.growBox = null;
    this.growDrag = null;
    const layer = this.activeLayer();
    if (layer === null) {
      return;
    }
    const textureId = this.getCellTextureId(layer.id, this.currentFrame);
    const entry = textureId === null ? undefined : this.textures.get(textureId);
    if (entry === undefined) {
      this.onCropOutcome?.("empty", 0, 0);
      return;
    }
    this.growBox = { x0: 0, y0: 0, x1: entry.width, y1: entry.height };
    this.updatePreviews();
  }

  /** Client-space hit test for the grow-box border (corners win ties). */
  private hitGrowBox(clientX: number, clientY: number): GnumarusGrowBoxHandle | null {
    const layer = this.activeLayer();
    const box = this.growBox;
    if (layer === null || box === null) {
      return null;
    }
    const rect = this.container.getBoundingClientRect();
    const toClient = (imageX: number, imageY: number): { x: number; y: number } => {
      const project = layerImageToProject(imageX, imageY, layer.width, layer.height, layer.transform);
      const client = projectToScreen(
        project.x,
        project.y,
        { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
        this.viewTransform(),
      );
      return { x: client.x - rect.left, y: client.y - rect.top };
    };
    const minX = Math.min(box.x0, box.x1);
    const minY = Math.min(box.y0, box.y1);
    const maxX = Math.max(box.x0, box.x1);
    const maxY = Math.max(box.y0, box.y1);
    return hitQuadHandles(
      toClient(minX, minY),
      toClient(maxX, minY),
      toClient(minX, maxY),
      toClient(maxX, maxY),
      clientX - rect.left,
      clientY - rect.top,
    );
  }

  /** Cursor for a grow-box border drag (matches the pending-resize set). */
  private growBoxCursor(id: GnumarusGrowBoxHandle): string {
    if (id === "nw" || id === "se") {
      return "nwse-resize";
    }
    if (id === "ne" || id === "sw") {
      return "nesw-resize";
    }
    return id === "n" || id === "s" ? "ns-resize" : "ew-resize";
  }

  /** Apply a grow-box border/edge drag at the given layer-image point (snapped to whole pixels). */
  private resizeGrowBox(edge: GnumarusGrowBoxHandle | "new", x: number, y: number): void {
    const box = this.growBox;
    if (box === null) {
      return;
    }
    if (edge === "new") {
      box.x1 = x;
      box.y1 = y;
    } else {
      if (edge === "n" || edge === "nw" || edge === "ne") {
        box.y0 = y;
      }
      if (edge === "s" || edge === "sw" || edge === "se") {
        box.y1 = y;
      }
      if (edge === "w" || edge === "nw" || edge === "sw") {
        box.x0 = x;
      }
      if (edge === "e" || edge === "ne" || edge === "se") {
        box.x1 = x;
      }
    }
    const snapped = snapCropBox(box.x0, box.y0, box.x1, box.y1);
    box.x0 = snapped.x0;
    box.y0 = snapped.y0;
    box.x1 = snapped.x1;
    box.y1 = snapped.y1;
  }

  /* ---------------------------------------------------------------- */
  /* Named frame regions (regions tool overlay + gestures).            */
  /* ---------------------------------------------------------------- */

  /** Client point in frame pixels (top-left origin), or null. */
  private frameImagePoint(clientX: number, clientY: number): { x: number; y: number } | null {
    const project = this.clientToProject(clientX, clientY);
    if (project === null) {
      return null;
    }
    return { x: project.x + this.imageWidth / 2, y: project.y + this.imageHeight / 2 };
  }

  /** Regions of the current frame, with their corners in project pixels. */
  private regionOverlayTargets(): Array<{ region: GnumarusRegion }> {
    const targets: Array<{ region: GnumarusRegion }> = [];
    for (const region of this.regions.values()) {
      if (region.frame === this.currentFrame) {
        targets.push({ region });
      }
    }
    return targets;
  }

  /** Frame pixel (top-left origin) to project pixels (centered origin). */
  private frameToProject(x: number, y: number): { x: number; y: number } {
    return { x: x - this.imageWidth / 2, y: y - this.imageHeight / 2 };
  }

  /** Screen corners of a region (container-relative). */
  private regionClientCorners(
    region: GnumarusRegion,
  ): { nw: { x: number; y: number }; ne: { x: number; y: number }; sw: { x: number; y: number }; se: { x: number; y: number } } {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const toClient = (frameX: number, frameY: number): { x: number; y: number } => {
      const project = this.frameToProject(frameX, frameY);
      const client = projectToScreen(
        project.x,
        project.y,
        { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
        this.viewTransform(),
      );
      return { x: client.x - rect.left, y: client.y - rect.top };
    };
    return {
      nw: toClient(region.x, region.y),
      ne: toClient(region.x + region.w, region.y),
      sw: toClient(region.x, region.y + region.h),
      se: toClient(region.x + region.w, region.y + region.h),
    };
  }

  /** Screen rect of a region (container-relative AABB). */
  private regionClientBox(
    region: GnumarusRegion,
  ): { minX: number; minY: number; maxX: number; maxY: number } {
    const corners = this.regionClientCorners(region);
    const xs = [corners.nw.x, corners.ne.x, corners.sw.x, corners.se.x];
    const ys = [corners.nw.y, corners.ne.y, corners.sw.y, corners.se.y];
    return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
  }

  /** Apply a region box without history (callers record one entry per gesture). */
  private applyRegionBoxSilent(id: string, box: { x: number; y: number; w: number; h: number }): boolean {
    const region = this.regions.get(id);
    if (region === undefined) {
      return false;
    }
    region.x = box.x;
    region.y = box.y;
    region.w = box.w;
    region.h = box.h;
    return true;
  }

  /** Hit-test the displayed regions (topmost first): edge, interior, or null. */
  private hitRegion(
    clientX: number,
    clientY: number,
  ): { id: string; edge: GnumarusGrowBoxHandle | "move" } | null {
    const view = this.renderer.domElement.getBoundingClientRect();
    const px = clientX - view.left;
    const py = clientY - view.top;
    const targets = this.regionOverlayTargets();
    for (let index = targets.length - 1; index >= 0; index -= 1) {
      const target = targets[index];
      if (target === undefined) {
        continue;
      }
      const corners = this.regionClientCorners(target.region);
      const edge = hitQuadHandles(corners.nw, corners.ne, corners.sw, corners.se, px, py);
      if (edge !== null) {
        return { id: target.region.id, edge };
      }
      const point = this.frameImagePoint(clientX, clientY);
      if (point === null) {
        continue;
      }
      const region = target.region;
      if (point.x >= region.x && point.x < region.x + region.w && point.y >= region.y && point.y < region.y + region.h) {
        return { id: region.id, edge: "move" };
      }
    }
    return null;
  }

  /** Cursor for a region resize edge (matches the grow-box cursors). */
  private regionEdgeCursor(edge: GnumarusGrowBoxHandle | "move"): string {
    if (edge === "move") {
      return "move";
    }
    if (edge === "nw" || edge === "se") {
      return "nwse-resize";
    }
    if (edge === "ne" || edge === "sw") {
      return "nesw-resize";
    }
    return edge === "n" || edge === "s" ? "ns-resize" : "ew-resize";
  }

  /** Advance an in-progress region draw/resize/move (snapped to pixels). */
  private moveRegionGesture(clientX: number, clientY: number): void {
    if (this.regionGesture !== null) {
      const gesture = this.regionGesture;
      const region = this.regions.get(gesture.id);
      if (region === undefined) {
        this.regionGesture = null;
        return;
      }
      const point = this.frameImagePoint(clientX, clientY);
      if (point === null) {
        return;
      }
      if (gesture.edge === "move") {
        const nx = Math.round(gesture.orig.x + (point.x - gesture.downX));
        const ny = Math.round(gesture.orig.y + (point.y - gesture.downY));
        const cx = Math.min(Math.max(0, nx), Math.max(0, this.imageWidth - gesture.orig.w));
        const cy = Math.min(Math.max(0, ny), Math.max(0, this.imageHeight - gesture.orig.h));
        this.applyRegionBoxSilent(gesture.id, { x: cx, y: cy, w: gesture.orig.w, h: gesture.orig.h });
      } else {
        const box = { x0: region.x, y0: region.y, x1: region.x + region.w, y1: region.y + region.h };
        if (gesture.edge === "n" || gesture.edge === "nw" || gesture.edge === "ne") {
          box.y0 = point.y;
        }
        if (gesture.edge === "s" || gesture.edge === "sw" || gesture.edge === "se") {
          box.y1 = point.y;
        }
        if (gesture.edge === "w" || gesture.edge === "nw" || gesture.edge === "sw") {
          box.x0 = point.x;
        }
        if (gesture.edge === "e" || gesture.edge === "ne" || gesture.edge === "se") {
          box.x1 = point.x;
        }
        const snapped = snapCropBox(box.x0, box.y0, box.x1, box.y1);
        const clamped = this.clampRegionBox(this.imageWidth, this.imageHeight, snapped.x0, snapped.y0, snapped.x1 - snapped.x0, snapped.y1 - snapped.y0);
        if (clamped !== null) {
          this.applyRegionBoxSilent(gesture.id, clamped);
        }
      }
      this.lastMouseClient = { x: clientX, y: clientY };
      this.updatePreviews();
      return;
    }
    if (this.regionDraw !== null) {
      const point = this.frameImagePoint(clientX, clientY);
      if (point === null) {
        return;
      }
      const snapped = snapCropBox(this.regionDraw.x0, this.regionDraw.y0, point.x, point.y);
      this.regionDraw.x0 = snapped.x0;
      this.regionDraw.y0 = snapped.y0;
      this.regionDraw.x1 = snapped.x1;
      this.regionDraw.y1 = snapped.y1;
      this.lastMouseClient = { x: clientX, y: clientY };
      this.updatePreviews();
    }
  }

  /** Sync the region overlay (rects + name editors) with the tool and data. */
  private syncRegionOverlay(): void {
    const active = this.tool === "regions";
    const locked = this.denyEditsLocked();
    this.regionOverlay.style.display = active ? "block" : "none";
    let rectIndex = 0;
    let cornerIndex = 0;
    const seen = new Set<string>();
    const drawQuad = (
      corners: { nw: { x: number; y: number }; ne: { x: number; y: number }; sw: { x: number; y: number }; se: { x: number; y: number } },
      dashed: boolean,
    ): void => {
      let rect = this.previewRegionRects[rectIndex];
      if (rect === undefined) {
        rect = document.createElementNS("http://www.w3.org/2000/svg", "polygon") as SVGPolygonElement;
        rect.setAttribute("data-testid", "region-rect");
        rect.setAttribute("fill", "none");
        rect.setAttribute("stroke", "#66ccff");
        rect.setAttribute("stroke-width", "1.5");
        rect.setAttribute("opacity", "0.95");
        rect.style.display = "none";
        rect.style.pointerEvents = "none";
        this.previewSvg.appendChild(rect);
        this.previewRegionRects.push(rect);
      }
      rect.setAttribute(
        "points",
        `${corners.nw.x},${corners.nw.y} ${corners.ne.x},${corners.ne.y} ${corners.se.x},${corners.se.y} ${corners.sw.x},${corners.sw.y}`,
      );
      rect.style.display = "block";
      rect.setAttribute("stroke-dasharray", dashed ? "6 4" : "none");
      rectIndex += 1;
      for (const corner of [corners.nw, corners.ne, corners.sw, corners.se]) {
        let dot = this.previewRegionCorners[cornerIndex];
        if (dot === undefined) {
          dot = document.createElementNS("http://www.w3.org/2000/svg", "circle") as SVGCircleElement;
          dot.setAttribute("data-testid", "region-corner");
          dot.setAttribute("r", "4");
          dot.setAttribute("fill", "#66ccff");
          dot.setAttribute("stroke", "#000000");
          dot.setAttribute("stroke-width", "1.5");
          dot.setAttribute("opacity", "0.95");
          dot.style.display = "none";
          dot.style.pointerEvents = "none";
          this.previewSvg.appendChild(dot);
          this.previewRegionCorners.push(dot);
        }
        dot.setAttribute("cx", String(corner.x));
        dot.setAttribute("cy", String(corner.y));
        dot.style.display = "block";
        cornerIndex += 1;
      }
    };
    if (active) {
      for (const { region } of this.regionOverlayTargets()) {
        const corners = this.regionClientCorners(region);
        const box = this.regionClientBox(region);
        drawQuad(corners, this.regionDraw === null && this.regionGesture === null);
        seen.add(region.id);
        this.syncRegionInput(region, box, locked);
      }
      // In-progress draw (not a committed region yet): same thin outline,
      // solid while the gesture is armed, like crop and grow-or-crop.
      if (this.regionDraw !== null) {
        const draft: GnumarusRegion = {
          id: "",
          name: "",
          frame: this.regionDraw.frame,
          x: Math.min(this.regionDraw.x0, this.regionDraw.x1),
          y: Math.min(this.regionDraw.y0, this.regionDraw.y1),
          w: Math.abs(this.regionDraw.x1 - this.regionDraw.x0),
          h: Math.abs(this.regionDraw.y1 - this.regionDraw.y0),
        };
        drawQuad(this.regionClientCorners(draft), false);
      }
    }
    for (let index = rectIndex; index < this.previewRegionRects.length; index += 1) {
      const rect = this.previewRegionRects[index];
      if (rect !== undefined) {
        rect.style.display = "none";
      }
    }
    for (let index = cornerIndex; index < this.previewRegionCorners.length; index += 1) {
      const dot = this.previewRegionCorners[index];
      if (dot !== undefined) {
        dot.style.display = "none";
      }
    }
    if (active && (rectIndex > 0 || this.regionDraw !== null)) {
      this.previewSvg.style.display = "block";
    }
    for (const [id, entry] of this.regionInputs) {
      if (!seen.has(id)) {
        entry.wrap.remove();
        this.regionInputs.delete(id);
      }
    }
  }

  /** Sync (or create) the floating name editor of one region. */
  private syncRegionInput(
    region: GnumarusRegion,
    box: { minX: number; minY: number; maxX: number; maxY: number },
    locked: boolean,
  ): void {
    let entry = this.regionInputs.get(region.id);
    if (entry === undefined) {
      const wrap = document.createElement("div");
      wrap.style.position = "absolute";
      wrap.style.display = "flex";
      wrap.style.gap = "2px";
      wrap.style.alignItems = "center";
      wrap.style.pointerEvents = "auto";
      const input = document.createElement("input");
      input.setAttribute("data-testid", "region-name-input");
      input.setAttribute("data-region", region.id);
      input.setAttribute("aria-label", "Region name");
      input.spellcheck = false;
      input.style.width = "104px";
      input.style.fontSize = "12px";
      input.style.color = "#e6e6e6";
      input.style.background = "#1e1e1e";
      input.style.border = "1px solid #66ccff";
      input.style.borderRadius = "3px";
      input.style.padding = "1px 4px";
      input.addEventListener("change", () => {
        this.commitRegionRename(region.id, input.value);
      });
      input.addEventListener("keydown", (event: KeyboardEvent) => {
        if (event.key === "Enter") {
          this.commitRegionRename(region.id, input.value);
          input.blur();
        } else if (event.key === "Escape") {
          const current = this.regions.get(region.id);
          input.value = current?.name ?? "";
          input.blur();
        }
        event.stopPropagation();
      });
      // Canvas gestures must not start from the editor.
      input.addEventListener("pointerdown", (event: PointerEvent) => {
        event.stopPropagation();
      });
      const del = document.createElement("button");
      del.setAttribute("data-testid", "region-delete");
      del.setAttribute("data-region", region.id);
      del.textContent = "×";
      del.title = "Delete region";
      del.style.cursor = "pointer";
      del.style.color = "#e6e6e6";
      del.style.background = "#1e1e1e";
      del.style.border = "1px solid #66ccff";
      del.style.borderRadius = "3px";
      del.style.padding = "0 5px";
      del.style.fontSize = "12px";
      del.style.lineHeight = "18px";
      del.addEventListener("click", () => {
        this.deleteRegion(region.id);
      });
      del.addEventListener("pointerdown", (event: PointerEvent) => {
        event.stopPropagation();
      });
      wrap.append(input, del);
      this.regionOverlay.appendChild(wrap);
      entry = { wrap, input, del };
      this.regionInputs.set(region.id, entry);
    }
    entry.wrap.style.left = `${Math.max(2, box.minX)}px`;
    entry.wrap.style.top = `${Math.max(2, box.minY - 26)}px`;
    entry.del.title = `Delete region ${region.name}`;
    entry.input.disabled = locked;
    entry.del.disabled = locked;
    // Never clobber the text being typed; update only when unfocused.
    // (matches(":focus") pierces shadow DOM; ownerDocument.activeElement
    // would only report the shell host.)
    if (!entry.input.matches(":focus") && entry.input.value !== region.name) {
      entry.input.value = region.name;
    }
  }

  /** Commit a name edit from a floating editor (empty/duplicates rejected). */
  private commitRegionRename(id: string, raw: string): void {
    const region = this.regions.get(id);
    if (region === undefined) {
      return;
    }
    const wanted = raw.trim();
    if (wanted === "") {
      this.onNotice?.("region-name-empty");
      const entry = this.regionInputs.get(id);
      if (entry !== undefined) {
        entry.input.value = region.name;
      }
      return;
    }
    if (wanted !== region.name && this.hasRegionName(wanted)) {
      this.onNotice?.("region-name-taken");
      const entry = this.regionInputs.get(id);
      if (entry !== undefined) {
        entry.input.value = region.name;
      }
      return;
    }
    this.renameRegion(id, wanted);
  }

  /** Focus the floating editor of a region (used after creating one). */
  focusRegionInput(id: string): void {
    const entry = this.regionInputs.get(id);
    if (entry === undefined) {
      return;
    }
    entry.input.focus();
    entry.input.select();
  }

  /* Painting assistants (canvas-space guides, frame-independent).        */
  /* ------------------------------------------------------------------- */

  /** Deep-copy snapshot of the assistant list (history + export). */
  private snapshotAssistants(): GnumarusAssistant[] {
    return [...this.assistants.values()].map((assistant) => ({
      ...assistant,
      handles: assistant.handles.map((handle) => ({ ...handle })),
      options: { ...assistant.options },
    }));
  }

  private pushAssistantHistory(before: GnumarusAssistant[]): void {
    this.pushHistory({
      type: "assistant",
      assistant: { before, after: this.snapshotAssistants() },
    });
  }

  /** Apply a full assistant list from undo/redo (unknown ids are dropped). */
  private applyAssistantsForHistory(snapshots: GnumarusAssistantSnapshot[]): boolean {
    this.assistants.clear();
    for (const snapshot of snapshots) {
      const parsed = parseAssistant({
        id: snapshot.id,
        name: snapshot.name,
        type: snapshot.type,
        visible: snapshot.visible,
        locked: snapshot.locked,
        snapping: snapshot.snapping,
        handles: snapshot.handles,
        options: snapshot.options,
      });
      if (parsed === null) {
        continue;
      }
      this.assistants.set(parsed.id, { ...parsed, handles: [...parsed.handles], options: { ...parsed.options } });
    }
    this.renumberAssistants();
    if (this.activeAssistantId !== null && !this.assistants.has(this.activeAssistantId)) {
      this.activeAssistantId = null;
    }
    this.assistantDraw = null;
    this.assistantGesture = null;
    this.syncAssistantsOverlay();
    this.updatePreviews();
    this.onLayersChanged?.();
    return true;
  }

  /** Keep the auto-name counter past every restored id (`a12` -> 13). */
  private renumberAssistants(): void {
    let next = 1;
    for (const id of this.assistants.keys()) {
      const match = /^a(\d+)$/.exec(id);
      if (match !== null) {
        next = Math.max(next, Number.parseInt(match[1] as string, 10) + 1);
      }
    }
    this.assistantCounter = next;
  }

  /** All assistants in creation order (deep copies). */
  getAssistants(): GnumarusAssistant[] {
    return this.snapshotAssistants();
  }

  /** Replace the assistant list without history (project open / new project). */
  loadAssistants(list: readonly GnumarusAssistant[]): void {
    this.assistants.clear();
    for (const entry of list) {
      const parsed = parseAssistant({
        id: entry.id,
        name: entry.name,
        type: entry.type,
        visible: entry.visible,
        locked: entry.locked,
        snapping: entry.snapping,
        handles: entry.handles,
        options: entry.options,
      });
      if (parsed === null) {
        continue;
      }
      this.assistants.set(parsed.id, { ...parsed, handles: [...parsed.handles], options: { ...parsed.options } });
    }
    this.renumberAssistants();
    this.activeAssistantId = null;
    this.assistantDraw = null;
    this.assistantGesture = null;
  }

  /** Exported assistant list for project save (deep copies). */
  exportAssistants(): GnumarusAssistant[] {
    return this.snapshotAssistants();
  }

  getAssistantType(): GnumarusAssistantType {
    return this.assistantType;
  }

  setAssistantType(type: GnumarusAssistantType): void {
    if (!isAssistantTypeImplemented(type)) {
      return;
    }
    this.assistantType = type;
  }

  getMagnetEnabled(): boolean {
    return this.magnetEnabled;
  }

  setMagnetEnabled(enabled: boolean): void {
    this.magnetEnabled = enabled;
  }

  getActiveAssistantId(): string | null {
    return this.activeAssistantId;
  }

  setActiveAssistantId(id: string | null): void {
    if (id !== null && !this.assistants.has(id)) {
      return;
    }
    this.activeAssistantId = id;
    this.syncAssistantsOverlay();
  }

  /** Create an assistant from a drag (project pixels); null when rejected. */
  createAssistant(type: GnumarusAssistantType, from: { x: number; y: number }, to: { x: number; y: number }): string | null {
    if (this.denyEditsLocked()) {
      return null;
    }
    const handles = defaultAssistantHandles(type, from, to);
    if (handles === null || handles.length === 0) {
      return null;
    }
    // Single-handle guides (vanishing point) create on click; the rest need a drag.
    if (handles.length > 1 && Math.hypot(to.x - from.x, to.y - from.y) < 1) {
      return null;
    }
    const id = `a${this.assistantCounter}`;
    this.assistantCounter += 1;
    const taken = new Set([...this.assistants.values()].map((entry) => entry.name));
    const before = this.snapshotAssistants();
    this.assistants.set(id, {
      id,
      name: nextAssistantName(taken),
      type,
      visible: true,
      locked: false,
      snapping: true,
      handles,
      options: {},
    });
    this.activeAssistantId = id;
    this.pushAssistantHistory(before);
    this.syncAssistantsOverlay();
    this.updatePreviews();
    this.onLayersChanged?.();
    return id;
  }

  /** Replace an assistant's handles (records one history entry). */
  setAssistantHandles(id: string, handles: GnumarusAssistantHandle[]): boolean {
    const assistant = this.assistants.get(id);
    if (assistant === undefined || assistant.locked) {
      return false;
    }
    if (this.denyEditsLocked()) {
      return false;
    }
    if (handles.length !== assistant.handles.length) {
      return false;
    }
    if (!handles.every((handle) => Number.isFinite(handle.x) && Number.isFinite(handle.y))) {
      return false;
    }
    const before = this.snapshotAssistants();
    assistant.handles = handles.map((handle) => ({ ...handle }));
    this.pushAssistantHistory(before);
    this.syncAssistantsOverlay();
    this.updatePreviews();
    this.onLayersChanged?.();
    return true;
  }

  /** Apply handles without history (gestures record one entry on release). */
  private applyAssistantHandlesSilent(id: string, handles: GnumarusAssistantHandle[]): boolean {
    const assistant = this.assistants.get(id);
    if (assistant === undefined || handles.length !== assistant.handles.length) {
      return false;
    }
    assistant.handles = handles.map((handle) => ({ ...handle }));
    return true;
  }

  private setAssistantFlag(id: string, flag: "visible" | "locked" | "snapping", value: boolean): boolean {
    const assistant = this.assistants.get(id);
    if (assistant === undefined) {
      return false;
    }
    if (this.denyEditsLocked()) {
      return false;
    }
    if (assistant[flag] === value) {
      return true;
    }
    const before = this.snapshotAssistants();
    assistant[flag] = value;
    this.pushAssistantHistory(before);
    this.syncAssistantsOverlay();
    this.updatePreviews();
    this.onLayersChanged?.();
    return true;
  }

  setAssistantVisible(id: string, visible: boolean): boolean {
    return this.setAssistantFlag(id, "visible", visible);
  }

  setAssistantLocked(id: string, locked: boolean): boolean {
    return this.setAssistantFlag(id, "locked", locked);
  }

  setAssistantSnapping(id: string, snapping: boolean): boolean {
    return this.setAssistantFlag(id, "snapping", snapping);
  }

  /** Delete an assistant (records history); locked assistants refuse. */
  deleteAssistant(id: string): boolean {
    const assistant = this.assistants.get(id);
    if (assistant === undefined || assistant.locked) {
      return false;
    }
    if (this.denyEditsLocked()) {
      return false;
    }
    const before = this.snapshotAssistants();
    this.assistants.delete(id);
    if (this.activeAssistantId === id) {
      this.activeAssistantId = null;
    }
    this.pushAssistantHistory(before);
    this.syncAssistantsOverlay();
    this.updatePreviews();
    this.onLayersChanged?.();
    return true;
  }

  /** Project point to container CSS pixels (the overlay's coordinate space). */
  private assistantToClient(point: { x: number; y: number }): { x: number; y: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const client = projectToScreen(
      point.x,
      point.y,
      { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      this.viewTransform(),
    );
    if (client === null) {
      return null;
    }
    return { x: client.x - rect.left, y: client.y - rect.top };
  }

  /** Project-space viewport box for clipping infinite guides. Null when unmappable. */
  private projectViewportBox(): { minX: number; minY: number; maxX: number; maxY: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    const box = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
    const corners = [
      screenToProject(rect.left, rect.top, box, this.viewTransform()),
      screenToProject(rect.left + rect.width, rect.top, box, this.viewTransform()),
      screenToProject(rect.left + rect.width, rect.top + rect.height, box, this.viewTransform()),
      screenToProject(rect.left, rect.top + rect.height, box, this.viewTransform()),
    ];
    const xs: number[] = [];
    const ys: number[] = [];
    for (const corner of corners) {
      if (corner === null) {
        return null;
      }
      xs.push(corner.x);
      ys.push(corner.y);
    }
    return {
      minX: Math.min(...xs),
      minY: Math.min(...ys),
      maxX: Math.max(...xs),
      maxY: Math.max(...ys),
    };
  }

  /** Screen polylines of one assistant's guides (container pixels, clipped to view). */
  private assistantScreenPolylines(assistant: GnumarusAssistant): Array<Array<{ x: number; y: number }>> | null {
    const polylines = assistantGuidePolylines(assistant.type, assistant.handles, assistant.options);
    if (polylines === null || polylines.length === 0) {
      return null;
    }
    const box = this.projectViewportBox();
    const out: Array<Array<{ x: number; y: number }>> = [];
    for (const polyline of polylines) {
      const runs = box === null ? [polyline] : clipPolylineToRect(polyline, box);
      for (const run of runs) {
        const screen: Array<{ x: number; y: number }> = [];
        let ok = true;
        for (const point of run) {
          const client = this.assistantToClient(point);
          if (client === null) {
            ok = false;
            break;
          }
          screen.push(client);
        }
        if (ok && screen.length > 1) {
          out.push(screen);
        }
      }
    }
    return out.length > 0 ? out : null;
  }

  /** Sync the assistant overlay (guides always; handles only with the assistants tool). */
  private syncAssistantsOverlay(): void {
    if (this.disposed) {
      return;
    }
    const showHandles = this.tool === "assistants";
    let guideIndex = 0;
    let handleIndex = 0;
    const drawGuide = (points: Array<{ x: number; y: number }>, selected: boolean): void => {
      let path = this.previewAssistantGuides[guideIndex];
      if (path === undefined) {
        path = document.createElementNS("http://www.w3.org/2000/svg", "path") as SVGPathElement;
        path.setAttribute("data-testid", "assistant-guide");
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", "#c678dd");
        path.setAttribute("stroke-width", "1.5");
        path.style.display = "none";
        path.style.pointerEvents = "none";
        this.previewSvg.appendChild(path);
        this.previewAssistantGuides.push(path);
      }
      path.setAttribute(
        "d",
        points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" "),
      );
      path.setAttribute("stroke", selected ? "#ff7bff" : "#c678dd");
      path.style.display = "block";
      guideIndex += 1;
    };
    const drawHandle = (point: { x: number; y: number }, locked: boolean): void => {
      let dot = this.previewAssistantHandles[handleIndex];
      if (dot === undefined) {
        dot = document.createElementNS("http://www.w3.org/2000/svg", "circle") as SVGCircleElement;
        dot.setAttribute("data-testid", "assistant-handle");
        dot.setAttribute("r", "5");
        dot.setAttribute("fill", "#ffffff");
        dot.setAttribute("stroke", "#c678dd");
        dot.setAttribute("stroke-width", "1.5");
        dot.style.display = "none";
        dot.style.pointerEvents = "none";
        this.previewSvg.appendChild(dot);
        this.previewAssistantHandles.push(dot);
      }
      dot.setAttribute("cx", String(point.x));
      dot.setAttribute("cy", String(point.y));
      dot.setAttribute("opacity", locked ? "0.45" : "1");
      dot.style.display = "block";
      handleIndex += 1;
    };
    let drawn = false;
    const ordered = [...this.assistants.values()];
    for (const assistant of ordered) {
      if (!assistant.visible) {
        continue;
      }
      const polylines = this.assistantScreenPolylines(assistant);
      if (polylines === null) {
        continue;
      }
      for (const polyline of polylines) {
        drawGuide(polyline, assistant.id === this.activeAssistantId);
      }
      drawn = true;
      if (showHandles) {
        for (const handle of assistant.handles) {
          const client = this.assistantToClient(handle);
          if (client !== null) {
            drawHandle(client, assistant.locked);
          }
        }
      }
    }
    // In-progress draw (not a committed assistant yet): dashed guides.
    if (this.assistantDraw !== null) {
      const draft = defaultAssistantHandles(this.assistantDraw.type, { x: this.assistantDraw.x0, y: this.assistantDraw.y0 }, { x: this.assistantDraw.x1, y: this.assistantDraw.y1 });
      if (draft !== null) {
        const draftPolylines = assistantGuidePolylines(this.assistantDraw.type, draft, {});
        if (draftPolylines !== null) {
          const box = this.projectViewportBox();
          for (const draftPolyline of draftPolylines) {
            const runs = box === null ? [draftPolyline] : clipPolylineToRect(draftPolyline, box);
            for (const run of runs) {
              const points: Array<{ x: number; y: number }> = [];
              for (const handle of run) {
                const client = this.assistantToClient(handle);
                if (client === null) {
                  break;
                }
                points.push(client);
              }
              if (points.length < 2) {
                continue;
              }
              let path = this.previewAssistantGuides[guideIndex];
              if (path === undefined) {
                path = document.createElementNS("http://www.w3.org/2000/svg", "path") as SVGPathElement;
                path.setAttribute("data-testid", "assistant-guide");
                path.setAttribute("fill", "none");
                path.setAttribute("stroke", "#c678dd");
                path.setAttribute("stroke-width", "1.5");
                path.style.display = "none";
                path.style.pointerEvents = "none";
                this.previewSvg.appendChild(path);
                this.previewAssistantGuides.push(path);
              }
              path.setAttribute(
                "d",
                points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" "),
              );
              path.setAttribute("stroke-dasharray", "6 4");
              path.style.display = "block";
              guideIndex += 1;
              drawn = true;
            }
          }
        }
      }
    }
    for (let index = guideIndex; index < this.previewAssistantGuides.length; index += 1) {
      const path = this.previewAssistantGuides[index];
      if (path !== undefined) {
        path.style.display = "none";
        path.removeAttribute("stroke-dasharray");
      }
    }
    for (let index = handleIndex; index < this.previewAssistantHandles.length; index += 1) {
      const dot = this.previewAssistantHandles[index];
      if (dot !== undefined) {
        dot.style.display = "none";
      }
    }
    if (drawn) {
      this.previewSvg.style.display = "block";
    }
  }

  /** Assistant overlay state in container CSS pixels, for tests and UI. */
  getAssistantsOverlayState(): Array<{
    id: string;
    name: string;
    type: string;
    visible: boolean;
    locked: boolean;
    selected: boolean;
    polylines: Array<Array<{ x: number; y: number }>>;
    handles: Array<{ x: number; y: number }>;
  }> {
    const out: Array<{
      id: string;
      name: string;
      type: string;
      visible: boolean;
      locked: boolean;
      selected: boolean;
      polylines: Array<Array<{ x: number; y: number }>>;
      handles: Array<{ x: number; y: number }>;
    }> = [];
    const showHandles = this.tool === "assistants";
    for (const assistant of this.assistants.values()) {
      if (!assistant.visible) {
        continue;
      }
      const polylines = this.assistantScreenPolylines(assistant);
      if (polylines === null) {
        continue;
      }
      const handles: Array<{ x: number; y: number }> = [];
      if (showHandles) {
        for (const handle of assistant.handles) {
          const client = this.assistantToClient(handle);
          if (client !== null) {
            handles.push(client);
          }
        }
      }
      out.push({
        id: assistant.id,
        name: assistant.name,
        type: assistant.type,
        visible: assistant.visible,
        locked: assistant.locked,
        selected: assistant.id === this.activeAssistantId,
        polylines,
        handles,
      });
    }
    return out;
  }

  /** Hit-test assistants topmost-first: unlocked handle, then guide, else null. */
  private hitAssistant(clientX: number, clientY: number): { id: string; handle: number | null } | null {
    const view = this.renderer.domElement.getBoundingClientRect();
    const px = clientX - view.left;
    const py = clientY - view.top;
    const ordered = [...this.assistants.values()];
    const radius = 10;
    for (let index = ordered.length - 1; index >= 0; index -= 1) {
      const assistant = ordered[index];
      if (assistant === undefined || !assistant.visible || assistant.locked) {
        continue;
      }
      for (let handleIndex = 0; handleIndex < assistant.handles.length; handleIndex += 1) {
        const handle = assistant.handles[handleIndex];
        if (handle === undefined) {
          continue;
        }
        const client = this.assistantToClient(handle);
        if (client !== null && Math.hypot(client.x - px, client.y - py) <= radius) {
          return { id: assistant.id, handle: handleIndex };
        }
      }
    }
    for (let index = ordered.length - 1; index >= 0; index -= 1) {
      const assistant = ordered[index];
      if (assistant === undefined || !assistant.visible || assistant.locked) {
        continue;
      }
      const guided = this.snapPointToAssistantList([assistant], { x: px, y: py }, true);
      if (guided !== null && Math.hypot(guided.x - px, guided.y - py) <= radius) {
        return { id: assistant.id, handle: null };
      }
    }
    return null;
  }

  /**
   * Per-assistant snap context: the shared stroke origin plus the pinned
   * vanishing point for two-point guides. The pin is chosen on the first
   * off-origin dab of the stroke (nearest VP wins) so painting never jumps
   * rails mid-stroke; cleared with the stroke origin on endStroke.
   */
  private snapContextFor(
    assistant: GnumarusAssistant,
    point: { x: number; y: number },
    base: GnumarusAssistantSnapContext,
  ): GnumarusAssistantSnapContext {
    if (assistant.type !== "two-point" || base.strokeBegin === undefined || assistant.handles.length !== 2) {
      return base;
    }
    const locked = this.assistantRayLock.get(assistant.id);
    if (locked !== undefined) {
      return { ...base, rayVp: { ...locked } };
    }
    const begin = base.strokeBegin;
    if (point.x === begin.x && point.y === begin.y) {
      return base;
    }
    const first = assistant.handles[0];
    const second = assistant.handles[1];
    if (first === undefined || second === undefined) {
      return base;
    }
    // Pin the rail the dab is already closest to (projection distance,
    // not VP distance — a far VP can own the nearest rail).
    const viaFirst = projectAssistantPoint(assistant.type, assistant.handles, assistant.options, point, {
      ...base,
      rayVp: { x: first.x, y: first.y },
    });
    const viaSecond = projectAssistantPoint(assistant.type, assistant.handles, assistant.options, point, {
      ...base,
      rayVp: { x: second.x, y: second.y },
    });
    if (viaFirst === null) {
      if (viaSecond === null) {
        return base;
      }
      this.assistantRayLock.set(assistant.id, { x: second.x, y: second.y });
      return { ...base, rayVp: { x: second.x, y: second.y } };
    }
    if (viaSecond === null) {
      this.assistantRayLock.set(assistant.id, { x: first.x, y: first.y });
      return { ...base, rayVp: { x: first.x, y: first.y } };
    }
    const d1 = Math.hypot(viaFirst.x - point.x, viaFirst.y - point.y);
    const d2 = Math.hypot(viaSecond.x - point.x, viaSecond.y - point.y);
    const winner = d1 <= d2 ? first : second;
    this.assistantRayLock.set(assistant.id, { x: winner.x, y: winner.y });
    return { ...base, rayVp: { x: winner.x, y: winner.y } };
  }

  /**
   * Snap a container-space point to the nearest guide of the given
   * assistants (screen-space threshold). Null when nothing is close enough.
   * When `screenSpace` is true the point is already in container pixels;
   * otherwise it is a project point. `strokeBegin` feeds direction-locked
   * guides (vanishing point).
   */
  private snapPointToAssistantList(
    list: readonly GnumarusAssistant[],
    point: { x: number; y: number },
    screenSpace: boolean,
    strokeBegin?: { x: number; y: number },
  ): { x: number; y: number } | null {
    const zoom = this.viewTransform().zoom;
    if (!(zoom > 0)) {
      return null;
    }
    const threshold = 12 / zoom;
    const base: GnumarusAssistantSnapContext = strokeBegin === undefined ? {} : { strokeBegin };
    let best: { x: number; y: number } | null = null;
    let bestDistance = threshold;
    for (const assistant of list) {
      if (!assistant.visible || !assistant.snapping || !isAssistantTypeImplemented(assistant.type)) {
        continue;
      }
      const guided = projectAssistantPoint(
        assistant.type,
        assistant.handles,
        assistant.options,
        point,
        this.snapContextFor(assistant, point, base),
      );
      if (guided === null) {
        continue;
      }
      const distance = Math.hypot(guided.x - point.x, guided.y - point.y);
      if (distance <= bestDistance) {
        bestDistance = distance;
        best = screenSpace ? this.assistantToClient(guided) : guided;
        if (best === null) {
          return null;
        }
      }
    }
    return best;
  }

  /** Snap a project-space point to visible snapping assistants (magnet). */
  snapProjectPoint(point: { x: number; y: number }, strokeBegin?: { x: number; y: number }): { x: number; y: number } {
    if (!this.magnetEnabled) {
      return point;
    }
    const guided = this.snapPointToAssistantList([...this.assistants.values()], point, false, strokeBegin);
    return guided ?? point;
  }

  /**
   * Snap a texture-space stroke point to visible snapping assistants.
   * Texture -> project (active layer transform) -> guide snap (12px
   * screen threshold) -> texture. Identity when the magnet is off, the
   * tool is not a paint tool (brush, line, curve, shading, blur, clone, recolor, jumble or shapes), or nothing is in range.
   */
  private snapPaintPoint(
    tex: { width: number; height: number },
    x: number,
    y: number,
  ): { x: number; y: number } {
    if (!this.magnetEnabled || (this.tool !== "brush" && this.tool !== "line" && this.tool !== "curve" && this.tool !== "shading" && this.tool !== "blur" && this.tool !== "clone" && this.tool !== "recolor" && this.tool !== "jumble" && this.tool !== "rectangle" && this.tool !== "ellipseShape" && this.tool !== "polygon")) {
      return { x, y };
    }
    const layer = this.activeLayer();
    if (
      layer === null ||
      layer.width < 1 ||
      layer.height < 1 ||
      tex.width !== layer.width ||
      tex.height !== layer.height
    ) {
      return { x, y };
    }
    const project = layerImageToProject(x + 0.5, y + 0.5, layer.width, layer.height, layer.transform);
    if (this.strokeBase !== null && this.strokeStartProject === null) {
      // Latch the stroke origin once per stroke for direction-locked guides.
      // Use the pixel center (like layerPixelCenterToProject) so the latched
      // ray lines up with guides planted at pixel centers via clientToProject.
      this.strokeStartProject = { ...project };
    }
    const guided = this.snapProjectPoint(project, this.strokeStartProject ?? undefined);
    if (guided.x === project.x && guided.y === project.y) {
      return { x, y };
    }
    const mapped = projectToLayerImageFloat(guided.x, guided.y, layer.width, layer.height, layer.transform);
    if (mapped === null) {
      return { x, y };
    }
    // Quantize like the input path (projectToLayerPixel floors) so the
    // integer-only stroke walkers receive valid endpoints.
    return { x: Math.floor(mapped.x), y: Math.floor(mapped.y) };
  }

  /** Advance an in-progress assistant draw/move (project pixels). */
  private moveAssistantGesture(clientX: number, clientY: number): void {
    if (this.assistantGesture !== null) {
      const gesture = this.assistantGesture;
      const project = this.clientToProject(clientX, clientY);
      if (project === null) {
        return;
      }
      const assistant = this.assistants.get(gesture.id);
      if (assistant === undefined) {
        this.assistantGesture = null;
        return;
      }
      if (gesture.handle === null) {
        const dx = project.x - gesture.downX;
        const dy = project.y - gesture.downY;
        const base = gesture.orig.handles;
        this.applyAssistantHandlesSilent(
          gesture.id,
          base.map((handle) => ({ x: handle.x + dx, y: handle.y + dy })),
        );
      } else {
        const handles = assistant.handles.map((handle) => ({ ...handle }));
        handles[gesture.handle] = { x: project.x, y: project.y };
        this.applyAssistantHandlesSilent(gesture.id, handles);
      }
      this.lastMouseClient = { x: clientX, y: clientY };
      this.syncAssistantsOverlay();
      this.updatePreviews();
      return;
    }
    if (this.assistantDraw !== null) {
      const project = this.clientToProject(clientX, clientY);
      if (project === null) {
        return;
      }
      this.assistantDraw.x1 = project.x;
      this.assistantDraw.y1 = project.y;
      this.lastMouseClient = { x: clientX, y: clientY };
      this.syncAssistantsOverlay();
      this.updatePreviews();
    }
  }

  cropCellTextureToCanvas(layerId: string, frame: number): "cropped" | "unchanged" | "outside" {
    if (this.denyEditsLocked()) {
      return "unchanged";
    }
    if (this.denyEditIfLayerNotEditable(layerId)) {
      return "unchanged";
    }
    const contentId = this.cells.get(animationCellKey(layerId, frame));
    const content = contentId === undefined ? undefined : this.contents.get(contentId);
    const textureId = content?.textureId ?? null;
    const entry = textureId === null ? undefined : this.textures.get(textureId);
    if (entry === undefined || textureId === null || content === undefined) {
      return "unchanged";
    }
    this.commitFloatingIfHomeTexture(textureId);
    const box = canvasVisibleTextureBox(
      this.imageWidth,
      this.imageHeight,
      entry.width,
      entry.height,
      content.transform,
    );
    if (box === null) {
      return "outside";
    }
    if (box.left === 0 && box.top === 0 && box.width === entry.width && box.height === entry.height) {
      return "unchanged";
    }
    return this.applyTextureCropBox(textureId, entry, box) ? "cropped" : "unchanged";
  }

  /**
   * Resize a cell texture so it covers the whole canvas area: crops excess
   * outside the canvas and pads transparent pixels where the canvas maps
   * outside the texture, through that cell content transform. Rendering is
   * pixel-identical (the transform is re-seated, pixels are only moved or
   * padded with zeros). Returns "resized" on success, "unchanged" when the
   * texture already covers the canvas exactly, and "outside" when the
   * content is fully outside, degenerate, or would exceed the texture cap.
   */
  resizeCellTextureToCanvas(layerId: string, frame: number): "resized" | "unchanged" | "outside" {
    if (this.denyEditsLocked()) {
      return "unchanged";
    }
    if (this.denyEditIfLayerNotEditable(layerId)) {
      return "unchanged";
    }
    const contentId = this.cells.get(animationCellKey(layerId, frame));
    const content = contentId === undefined ? undefined : this.contents.get(contentId);
    const textureId = content?.textureId ?? null;
    const entry = textureId === null ? undefined : this.textures.get(textureId);
    if (entry === undefined || textureId === null || content === undefined) {
      return "unchanged";
    }
    this.commitFloatingIfHomeTexture(textureId);
    const box = canvasResizeTextureBox(
      this.imageWidth,
      this.imageHeight,
      entry.width,
      entry.height,
      content.transform,
    );
    if (
      box === null ||
      box.width < 1 ||
      box.height < 1 ||
      box.width > GNUMARUS_MAX_TEXTURE_DIM ||
      box.height > GNUMARUS_MAX_TEXTURE_DIM
    ) {
      return "outside";
    }
    if (box.left === 0 && box.top === 0 && box.width === entry.width && box.height === entry.height) {
      return "unchanged";
    }
    return this.applyTextureCropBox(textureId, entry, box) ? "resized" : "unchanged";
  }

  /**
   * Expand a cell texture by `amount` pixels toward `direction`, filling the
   * new pixels with transparent black and re-seating the content transform
   * so the apparent position is unchanged. Undoable. Returns "expanded" on
   * success or "unchanged" when the cell has no texture (or is capped).
   */
  expandCellTexture(
    layerId: string,
    frame: number,
    direction: "up" | "down" | "left" | "right",
    amount: number,
  ): "expanded" | "unchanged" {
    if (this.denyEditsLocked()) {
      return "unchanged";
    }
    if (this.denyEditIfLayerNotEditable(layerId)) {
      return "unchanged";
    }
    const contentId = this.cells.get(animationCellKey(layerId, frame));
    const content = contentId === undefined ? undefined : this.contents.get(contentId);
    const textureId = content?.textureId ?? null;
    const entry = textureId === null ? undefined : this.textures.get(textureId);
    if (entry === undefined || textureId === null) {
      return "unchanged";
    }
    const step = Number.isFinite(amount) ? Math.min(1024, Math.max(1, Math.floor(amount))) : 16;
    const growth = Math.min(step, GNUMARUS_MAX_TEXTURE_DIM - (direction === "left" || direction === "right" ? entry.width : entry.height));
    if (growth < 1) {
      return "unchanged";
    }
    this.commitFloatingIfHomeTexture(textureId);
    const box: GnumarusCropBox =
      direction === "up"
        ? { left: 0, top: -growth, width: entry.width, height: entry.height + growth }
        : direction === "down"
          ? { left: 0, top: 0, width: entry.width, height: entry.height + growth }
          : direction === "left"
            ? { left: -growth, top: 0, width: entry.width + growth, height: entry.height }
            : { left: 0, top: 0, width: entry.width + growth, height: entry.height };
    return this.applyTextureCropBox(textureId, entry, box) ? "expanded" : "unchanged";
  }

  /**
   * Shared texture-crop body: snapshots the texture, copies the box pixels,
   * re-seats every sharing content transform so rendering is unchanged,
   * records an undoable history entry and refreshes the views.
   */
  private applyTextureCropBox(
    textureId: string,
    entry: { width: number; height: number; buffer: Uint8ClampedArray },
    box: GnumarusCropBox,
  ): boolean {
    const record = this.cropTextureToBox(textureId, entry, box);
    if (record === null) {
      return false;
    }
    this.pushHistory({
      type: "fit",
      fit: record,
    });
    this.markTextureViewsDirty(textureId);
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return true;
  }

  /**
   * Crop a texture to a box and re-seat every sharing content transform,
   * without recording history or refreshing the views. Returns the fit
   * record for the caller to batch, or null when the pixels cannot be set.
   */
  private cropTextureToBox(
    textureId: string,
    entry: { width: number; height: number; buffer: Uint8ClampedArray },
    box: GnumarusCropBox,
  ): GnumarusFitRecord | null {
    const beforeWidth = entry.width;
    const beforeHeight = entry.height;
    const beforeBuffer = entry.buffer.slice();
    // Starts transparent; source rows/columns outside the old texture (from
    // padding origins) stay zeroed in all channels.
    const afterBuffer = new Uint8ClampedArray(box.width * box.height * 4);
    for (let y = 0; y < box.height; y += 1) {
      const srcY = box.top + y;
      if (srcY < 0 || srcY >= beforeHeight) {
        continue;
      }
      const srcLeft = Math.max(0, box.left);
      const srcRight = Math.min(beforeWidth, box.left + box.width);
      if (srcRight <= srcLeft) {
        continue;
      }
      const src = (srcY * beforeWidth + srcLeft) * 4;
      afterBuffer.set(
        entry.buffer.subarray(src, src + (srcRight - srcLeft) * 4),
        (y * box.width + (srcLeft - box.left)) * 4,
      );
    }
    const transforms = [...this.contents.values()]
      .filter((content) => content.textureId === textureId)
      .map((content) => ({
        contentId: content.id,
        before: { ...content.transform },
        after: shiftTransformForCrop(content.transform, beforeWidth, beforeHeight, box),
      }));
    if (!this.setTexturePixels(textureId, box.width, box.height, afterBuffer)) {
      return null;
    }
    for (const record of transforms) {
      const content = this.contents.get(record.contentId);
      if (content !== undefined) {
        content.transform = { ...record.after };
      }
    }
    return {
      textureId,
      beforeWidth,
      beforeHeight,
      beforeBuffer,
      afterWidth: box.width,
      afterHeight: box.height,
      afterBuffer: afterBuffer.slice(),
      transforms,
    };
  }

  private refreshAfterBatchCrop(textureIds: Iterable<string>): void {
    for (const textureId of textureIds) {
      this.markTextureViewsDirty(textureId);
    }
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
  }

  /**
   * Crop every project texture to its alpha bounding box (same rule as
   * `fitTextureToSize`), recording a single undoable history entry for the
   * whole batch. Returns fitted/unchanged counts.
   */
  fitAllTexturesToSize(threshold: number): { fitted: number; unchanged: number } {
    if (this.denyEditsLocked()) {
      return { fitted: 0, unchanged: 0 };
    }
    const limit = Number.isFinite(threshold) ? Math.min(254, Math.max(0, Math.floor(threshold))) : 0;
    const records: GnumarusFitRecord[] = [];
    const touched = new Set<string>();
    let unchanged = 0;
    for (const [textureId, entry] of this.textures) {
      if (this.isTextureNotEditableFromEdits(textureId)) {
        unchanged += 1;
        continue;
      }
      this.commitFloatingIfHomeTexture(textureId);
      const found = findAlphaBoundingBox(entry.buffer, entry.width, entry.height, limit);
      if (found === null) {
        unchanged += 1;
        continue;
      }
      // Textures never shrink below 1x1: a degenerate box keeps one row/column.
      const box = clampCropBoxToMin1(found);
      if (box.left === 0 && box.top === 0 && box.width === entry.width && box.height === entry.height) {
        unchanged += 1;
        continue;
      }
      const record = this.cropTextureToBox(textureId, entry, box);
      if (record === null) {
        unchanged += 1;
        continue;
      }
      records.push(record);
      touched.add(textureId);
    }
    if (records.length === 0) {
      return { fitted: 0, unchanged };
    }
    this.pushHistory({ type: "fitBatch", fits: records });
    this.refreshAfterBatchCrop(touched);
    return { fitted: records.length, unchanged };
  }

  /**
   * Crop every cell content texture to its canvas-visible region (same rule
   * as `cropCellTextureToCanvas`). Contents are grouped by texture so a
   * shared texture is cropped once per distinct referencing geometry; each
   * box is recomputed from current state and every referencing transform
   * is re-seated, so rendering stays pixel-identical. Records a single
   * undoable history entry. Returns cropped/unchanged/outside counts.
   */
  cropAllCellsToCanvas(): { cropped: number; unchanged: number; outside: number } {
    if (this.denyEditsLocked()) {
      return { cropped: 0, unchanged: 0, outside: 0 };
    }
    const byTexture = new Map<string, string[]>();
    for (const content of this.contents.values()) {
      if (content.textureId === null) {
        continue;
      }
      const group = byTexture.get(content.textureId);
      if (group === undefined) {
        byTexture.set(content.textureId, [content.id]);
      } else {
        group.push(content.id);
      }
    }
    const records: GnumarusFitRecord[] = [];
    const touched = new Set<string>();
    let unchanged = 0;
    let outside = 0;
    for (const [textureId, contentIds] of byTexture) {
      if (this.isTextureNotEditableFromEdits(textureId)) {
        unchanged += contentIds.length;
        continue;
      }
      this.commitFloatingIfHomeTexture(textureId);
      for (const contentId of contentIds) {
        const content = this.contents.get(contentId);
        const entry = this.textures.get(textureId);
        if (content === undefined || entry === undefined) {
          unchanged += 1;
          continue;
        }
        const box = canvasVisibleTextureBox(
          this.imageWidth,
          this.imageHeight,
          entry.width,
          entry.height,
          content.transform,
        );
        if (box === null) {
          outside += 1;
          continue;
        }
        if (box.left === 0 && box.top === 0 && box.width === entry.width && box.height === entry.height) {
          unchanged += 1;
          continue;
        }
        const record = this.cropTextureToBox(textureId, entry, box);
        if (record === null) {
          unchanged += 1;
          continue;
        }
        records.push(record);
        touched.add(textureId);
      }
    }
    if (records.length === 0) {
      return { cropped: 0, unchanged, outside };
    }
    this.pushHistory({ type: "fitBatch", fits: records });
    this.refreshAfterBatchCrop(touched);
    return { cropped: records.length, unchanged, outside };
  }

  /**
   * Replace texture pixels with freshly decoded file buffers (reload-all
   * textures action). Same-size only: unknown ids and size mismatches are
   * skipped. Buffers identical to memory count as applied without a
   * history record; anything else records a single undoable history entry
   * for the whole batch. Returns applied/skipped counts.
   */
  reloadTexturePixels(entries: Array<{ textureId: string; buffer: Uint8ClampedArray }>): {
    applied: number;
    skipped: number;
  } {
    if (this.denyEditsLocked()) {
      return { applied: 0, skipped: entries.length };
    }
    const records: GnumarusReloadRecord[] = [];
    const touched = new Set<string>();
    let applied = 0;
    let skipped = 0;
    for (const { textureId, buffer } of entries) {
      const entry = this.textures.get(textureId);
      if (entry === undefined || buffer.length !== entry.width * entry.height * 4) {
        skipped += 1;
        continue;
      }
      this.commitFloatingIfHomeTexture(textureId);
      if (buffersEqual(entry.buffer, buffer)) {
        applied += 1;
        touched.add(textureId);
        continue;
      }
      const record: GnumarusReloadRecord = {
        textureId,
        width: entry.width,
        height: entry.height,
        beforeBuffer: new Uint8ClampedArray(entry.buffer),
        afterBuffer: new Uint8ClampedArray(buffer),
      };
      if (!this.setTexturePixels(textureId, entry.width, entry.height, new Uint8ClampedArray(buffer))) {
        skipped += 1;
        continue;
      }
      records.push(record);
      touched.add(textureId);
      applied += 1;
    }
    if (records.length > 0) {
      this.pushHistory({ type: "reloadBatch", reloads: records });
    }
    if (applied > 0) {
      this.refreshAfterBatchCrop(touched);
    }
    return { applied, skipped };
  }

  private applyFitToSize(
    textureId: string,
    width: number,
    height: number,
    buffer: Uint8ClampedArray,
    transforms: Array<{ contentId: string; transform: GnumarusLayerTransform }>,
  ): boolean {
    const copy = new Uint8ClampedArray(buffer);
    if (!this.setTexturePixels(textureId, width, height, copy)) {
      return false;
    }
    for (const item of transforms) {
      const content = this.contents.get(item.contentId);
      if (content !== undefined) {
        content.transform = { ...item.transform };
      }
    }
    // setTexturePixels re-syncs the layer renders above, but with the
    // pre-restore transforms; sync again now that they are restored.
    this.syncAllLayerRenders();
    return true;
  }

  loadProject(projectWidth: number, projectHeight: number, inputs: GnumarusProjectLayerInput[]): void {
    if (this.denyEditsLocked()) {
      return;
    }
    if (inputs.length === 0) {
      throw new Error("Project has no layers.");
    }
    for (const input of inputs) {
      if (!Number.isInteger(input.width) || !Number.isInteger(input.height) || input.width < 1 || input.height < 1) {
        throw new Error(`Layer has invalid dimensions: ${input.id}`);
      }
      if (input.buffer.length !== input.width * input.height * 4) {
        throw new Error(`Layer buffer size mismatch: ${input.id}`);
      }
    }
    this.imageWidth = Math.max(1, Math.floor(projectWidth));
    this.imageHeight = Math.max(1, Math.floor(projectHeight));
    this.clearAllLayers();
    let maxSuffix = 0;
    this.textureNameCounter = 1;
    for (const input of inputs) {
      const match = /^layer(\d+)$/.exec(input.id);
      if (match !== null && match[1] !== undefined) {
        maxSuffix = Math.max(maxSuffix, Number.parseInt(match[1], 10) + 1);
      }
      const copy = new Uint8ClampedArray(input.buffer);
      const layer = this.createLayerInternal(
        input.id,
        input.name,
        input.visible,
        input.opacity,
        copy,
        input.width,
        input.height,
        {
          ...input.transform,
          rotation: normalizeRotation(input.transform.rotation),
        },
        parseChannelLock(input.lockedChannels),
        parseLayerBlendMode((input as { blend?: unknown }).blend),
        typeof input.parentId === "string" ? input.parentId : null,
        input.isMask === true,
        input.locked === true,
      );
      this.layers.push(layer);
      this.textures.set(input.id, {
        id: input.id,
        name: this.nextTextureName(),
        width: input.width,
        height: input.height,
        buffer: copy,
      });
      layer.renderTextureId = input.id;
      const contentId = this.nextContentId();
      this.contents.set(contentId, {
        id: contentId,
        name: `C${this.contentCounter - 1}`,
        textureId: input.id,
        textId: null,
        svgId: null,
        tilemapId: null,
        model3dId: null,
        flyCam: null,
        transform: {
          ...input.transform,
          rotation: normalizeRotation(input.transform.rotation),
        },
      });
      this.cells.set(animationCellKey(input.id, 0), contentId);
    }
    this.sanitizeLayerTree();
    const top = this.layers[this.layers.length - 1];
    if (top !== undefined) {
      this.activeLayerId = top.id;
    }
    this.layerCounter = Math.max(maxSuffix, this.layers.length);
    this.frameCount = 1;
    this.currentFrame = 0;
    this.frameNames = [defaultFrameName(0)];
    this.frameNameCounter = 2;
    this.clearHistory();
    this.dropFloating();
    this.strokeBase = null;
    this.strokeLayerId = null;
    this.strokeStartProject = null;
    this.assistantRayLock.clear();
    this.stabilizerPos = null;
    this.stabilizerTarget = null;
    this.stopFollowLoop();
    this.resetBrushPixelPerfect();
    this.syncImageUniforms();
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.resetView();
    this.render();
    this.emitStats();
    this.onLayersChanged?.();
  }

  loadAnimationProject(
    projectWidth: number,
    projectHeight: number,
    data: {
      layers: Array<{
        id: string;
        name: string;
        visible: boolean;
        /** Edit lock; absent means unlocked. */
        locked?: boolean;
        opacity: number;
        blend?: GnumarusLayerBlendMode;
        lockedChannels: GnumarusChannelLock;
        parentId?: string | null;
        isMask?: boolean;
      }>;
      textures: GnumarusTexturePixels[];
      regions?: GnumarusRegion[];
      assistants?: GnumarusAssistant[];
      texts?: Array<{ id: string; name: string; document: GnumarusTextDocument }>;
      svgs?: Array<{ id: string; name: string; svg: string }>;
      models3d?: Array<{ id: string; name: string; ext: string; bytes: Uint8Array; view?: GnumarusModel3dView; lighting?: GnumarusModelLighting }>;
      tilemaps?: Array<{ id: string; name: string; tilesetId: string; tileWidth: number; tileHeight: number; tiles: GnumarusTilePlacement[] }>;
      contents: Array<{ id: string; name: string; textureId: string | null; textId?: string | null; svgId?: string | null; model3dId?: string | null; tilemapId?: string | null; flyCam?: unknown; transform: GnumarusLayerTransform }>;
      cells: Array<{ layer: string; frame: number; content: string }>;
      frames: number;
      currentFrame: number;
      defaultFrameDuration?: number;
      frameDurations?: Array<{ frame: number; duration: number }>;
      frameNames?: string[];
      namedAnimations?: GnumarusNamedAnimation[];
      activeAnimation?: string | null;
      activeLayer?: string | null;
    },
  ): void {
    if (this.denyEditsLocked()) {
      return;
    }
    if (data.layers.length === 0) {
      throw new Error("Project has no layers.");
    }
    this.growBox = null;
    this.growDrag = null;
    if (!Number.isInteger(data.frames) || data.frames < 1) {
      throw new Error("Project has an invalid frame count.");
    }
    const layerIds = new Set(data.layers.map((layer) => layer.id));
    for (const texture of data.textures) {
      if (texture.buffer.length !== texture.width * texture.height * 4) {
        throw new Error(`Texture buffer size mismatch: ${texture.id}`);
      }
    }
    const textureIds = new Set(data.textures.map((texture) => texture.id));
    const contentIds = new Set<string>();
    for (const content of data.contents) {
      contentIds.add(content.id);
      if (content.textureId !== null && !textureIds.has(content.textureId)) {
        throw new Error(`Content references a missing texture: ${content.id}`);
      }
    }
    for (const cell of data.cells) {
      if (!layerIds.has(cell.layer)) {
        throw new Error(`Cell references a missing layer: ${cell.layer}`);
      }
      if (!Number.isInteger(cell.frame) || cell.frame < 0 || cell.frame >= data.frames) {
        throw new Error("Cell references an invalid frame.");
      }
      if (!contentIds.has(cell.content)) {
        throw new Error("Cell references a missing content.");
      }
    }
    this.imageWidth = Math.max(1, Math.floor(projectWidth));
    this.imageHeight = Math.max(1, Math.floor(projectHeight));
    this.clearAllLayers();
    for (const layer of data.layers) {
      const placeholder = new Uint8ClampedArray(4);
      this.layers.push(
        this.createLayerInternal(
          layer.id,
          layer.name,
          layer.visible,
          layer.opacity,
          placeholder,
          1,
          1,
          { ...IDENTITY_LAYER_TRANSFORM },
          parseChannelLock(layer.lockedChannels),
          parseLayerBlendMode((layer as { blend?: unknown }).blend),
          typeof layer.parentId === "string" ? layer.parentId : null,
          (layer as { isMask?: unknown }).isMask === true,
          layer.locked === true,
        ),
      );
    }
    this.sanitizeLayerTree();
    for (const texture of data.textures) {
      this.textures.set(texture.id, {
        id: texture.id,
        name: texture.name,
        width: texture.width,
        height: texture.height,
        buffer: new Uint8ClampedArray(texture.buffer),
      });
    }
    this.texts.clear();
    this.textRasters.clear();
    this.svgs.clear();
    this.svgRasters.clear();
    this.svgPending.clear();
    this.models3d.clear();
    this.modelRasters.clear();
    this.modelPending.clear();
    const textIds = new Set<string>();
    for (const text of data.texts ?? []) {
      if (typeof text.id !== "string" || text.id === "" || typeof text.name !== "string" || text.name === "") {
        throw new Error("Project has an invalid text entry.");
      }
      if (textIds.has(text.id)) {
        throw new Error(`Project has a duplicate text id: ${text.id}.`);
      }
      if (typeof text.document?.html !== "string") {
        throw new Error(`Text ${text.id} has an invalid document.`);
      }
      textIds.add(text.id);
      this.texts.set(text.id, {
        id: text.id,
        name: text.name,
        document: { html: sanitizeTextHtml(text.document.html) },
      });
    }
    this.svgs.clear();
    this.svgRasters.clear();
    this.svgPending.clear();
    const svgIds = new Set<string>();
    for (const vector of data.svgs ?? []) {
      if (typeof vector.id !== "string" || vector.id === "" || typeof vector.name !== "string" || vector.name === "") {
        throw new Error("Project has an invalid vector graphic entry.");
      }
      if (svgIds.has(vector.id)) {
        throw new Error(`Project has a duplicate vector graphic id: ${vector.id}.`);
      }
      if (typeof vector.svg !== "string" || vector.svg.length === 0) {
        throw new Error(`Vector graphic ${vector.id} has an invalid document.`);
      }
      svgIds.add(vector.id);
      this.svgs.set(vector.id, { id: vector.id, name: vector.name, svg: vector.svg });
      this.ensureSvgRaster(vector.id);
    }
    this.models3d.clear();
    this.modelRasters.clear();
    this.modelPending.clear();
    const model3dIds = new Set<string>();
    for (const model of data.models3d ?? []) {
      if (typeof model.id !== "string" || model.id === "" || typeof model.name !== "string" || model.name === "") {
        throw new Error("Project has an invalid 3D model entry.");
      }
      if (model3dIds.has(model.id)) {
        throw new Error(`Project has a duplicate 3D model id: ${model.id}.`);
      }
      if (!(model.bytes instanceof Uint8Array) || model.bytes.length === 0 || typeof model.ext !== "string" || model.ext === "") {
        throw new Error(`3D model ${model.id} has invalid data.`);
      }
      model3dIds.add(model.id);
      this.models3d.set(model.id, {
        id: model.id,
        name: model.name,
        ext: model.ext,
        bytes: new Uint8Array(model.bytes),
        view: parseModel3dView((model as { view?: unknown }).view),
        lighting: parseModelLighting((model as { lighting?: unknown }).lighting),
      });
      this.ensureModelRaster(model.id);
    }
    this.tilemaps.clear();
    this.tileRasters.clear();
    const tilemapIds = new Set<string>();
    for (const tilemap of data.tilemaps ?? []) {
      if (typeof tilemap.id !== "string" || tilemap.id === "" || typeof tilemap.name !== "string" || tilemap.name === "") {
        throw new Error("Project has an invalid tilemap entry.");
      }
      if (tilemapIds.has(tilemap.id)) {
        throw new Error(`Project has a duplicate tilemap id: ${tilemap.id}.`);
      }
      if (typeof tilemap.tilesetId !== "string" || !textureIds.has(tilemap.tilesetId)) {
        throw new Error(`Tilemap ${tilemap.id} has an unknown tileset.`);
      }
      if (
        typeof tilemap.tileWidth !== "number" ||
        !Number.isInteger(tilemap.tileWidth) ||
        tilemap.tileWidth < 1 ||
        tilemap.tileWidth > 1024 ||
        typeof tilemap.tileHeight !== "number" ||
        !Number.isInteger(tilemap.tileHeight) ||
        tilemap.tileHeight < 1 ||
        tilemap.tileHeight > 1024
      ) {
        throw new Error(`Tilemap ${tilemap.id} has invalid tile dimensions.`);
      }
      if (!Array.isArray(tilemap.tiles)) {
        throw new Error(`Tilemap ${tilemap.id} has invalid tiles.`);
      }
      tilemapIds.add(tilemap.id);
      this.tilemaps.set(tilemap.id, {
        id: tilemap.id,
        name: tilemap.name,
        tilesetId: tilemap.tilesetId,
        tileWidth: tilemap.tileWidth,
        tileHeight: tilemap.tileHeight,
        tiles: tilemap.tiles.map((tile) => ({ ...tile })),
        revision: 1,
      });
    }
    for (const content of data.contents) {
      if (content.textId !== null && content.textId !== undefined && !textIds.has(content.textId)) {
        throw new Error(`Content references a missing text: ${content.id}`);
      }
      if (content.svgId !== null && content.svgId !== undefined && !svgIds.has(content.svgId)) {
        throw new Error(`Content references a missing vector graphic: ${content.id}`);
      }
      if (content.model3dId !== null && content.model3dId !== undefined && !model3dIds.has(content.model3dId)) {
        throw new Error(`Content references a missing 3D model: ${content.id}`);
      }
      if (content.tilemapId !== null && content.tilemapId !== undefined && !tilemapIds.has(content.tilemapId)) {
        throw new Error(`Content references a missing tilemap: ${content.id}`);
      }
      if ([content.textureId, content.textId, content.svgId, content.model3dId, content.tilemapId].filter((ref) => ref != null).length > 1) {
        throw new Error(`Content has more than one texture, text, vector graphic or 3D model: ${content.id}`);
      }
    }
    for (const content of data.contents) {
      this.contents.set(content.id, {
        id: content.id,
        name: content.name,
        textureId: content.textureId,
        textId: content.textId ?? null,
        svgId: content.svgId ?? null,
        model3dId: content.model3dId ?? null,
        tilemapId: content.tilemapId ?? null,
        flyCam: parseFlyCamPose(content.flyCam),
        transform: { ...content.transform, rotation: normalizeRotation(content.transform.rotation) },
      });
    }
    for (const cell of data.cells) {
      this.cells.set(animationCellKey(cell.layer, cell.frame), cell.content);
    }
    this.frameCount = data.frames;
    this.currentFrame = Math.min(Math.max(0, Math.floor(data.currentFrame)), data.frames - 1);
    this.defaultFrameDuration = clampFrameDurationSec(data.defaultFrameDuration ?? GNUMARUS_DEFAULT_FRAME_DURATION_SEC);
    this.frameNames = ensureFrameNames(data.frames, data.frameNames ?? []);
    this.frameNameCounter = data.frames + 1;
    for (const name of this.frameNames) {
      const match = /^F(\d+)$/.exec(name);
      if (match?.[1] !== undefined) {
        this.frameNameCounter = Math.max(this.frameNameCounter, Number.parseInt(match[1], 10) + 1);
      }
    }
    this.frameDurations = new Map<number, number>();
    for (const entry of data.frameDurations ?? []) {
      if (
        Number.isInteger(entry.frame) &&
        entry.frame >= 0 &&
        entry.frame < data.frames &&
        Number.isFinite(entry.duration)
      ) {
        this.frameDurations.set(entry.frame, clampFrameDurationSec(entry.duration));
      }
    }
    this.namedAnimations = [];
    this.activeAnimationName = null;
    this.regions.clear();
    this.regionCounter = 1;
    for (const animation of data.namedAnimations ?? []) {
      if (!this.addNamedAnimation(animation)) {
        throw new Error(`Invalid named animation: ${typeof animation.name === "string" ? animation.name : "?"}`);
      }
    }
    this.loadAssistants(data.assistants ?? []);
    for (const region of data.regions ?? []) {
      if (!this.addLoadedRegion(region)) {
        throw new Error(`Invalid region: ${typeof region.name === "string" ? region.name : "?"}`);
      }
    }
    if (data.activeAnimation !== undefined && data.activeAnimation !== null) {
      if (!this.setActiveAnimation(data.activeAnimation)) {
        throw new Error(`Unknown active animation: ${data.activeAnimation}`);
      }
    }
    let maxLayer = 0;
    let maxContent = 0;
    let maxTexture = 0;
    for (const layer of data.layers) {
      const match = /^layer(\d+)$/.exec(layer.id);
      if (match?.[1] !== undefined) {
        maxLayer = Math.max(maxLayer, Number.parseInt(match[1], 10) + 1);
      }
    }
    for (const content of data.contents) {
      const match = /^content(\d+)$/.exec(content.id);
      if (match?.[1] !== undefined) {
        maxContent = Math.max(maxContent, Number.parseInt(match[1], 10) + 1);
      }
    }
    for (const texture of data.textures) {
      const match = /^tex(\d+)$/.exec(texture.id);
      if (match?.[1] !== undefined) {
        maxTexture = Math.max(maxTexture, Number.parseInt(match[1], 10) + 1);
      }
    }
    let maxTextureName = 0;
    for (const texture of data.textures) {
      const match = /^(?:[Tt]|[Tt]exture )(\d+)$/.exec(texture.name);
      if (match?.[1] !== undefined) {
        maxTextureName = Math.max(maxTextureName, Number.parseInt(match[1], 10) + 1);
      }
    }
    let maxText = 0;
    let maxTextName = 0;
    for (const text of data.texts ?? []) {
      const idMatch = /^text(\d+)$/.exec(text.id);
      if (idMatch?.[1] !== undefined) {
        maxText = Math.max(maxText, Number.parseInt(idMatch[1], 10) + 1);
      }
      const nameMatch = /^T(\d+)$/.exec(text.name);
      if (nameMatch?.[1] !== undefined) {
        maxTextName = Math.max(maxTextName, Number.parseInt(nameMatch[1], 10) + 1);
      }
    }
    this.layerCounter = Math.max(maxLayer, data.layers.length);
    this.contentCounter = Math.max(maxContent, data.contents.length + 1, 1);
    this.textureCounter = Math.max(maxTexture, 1);
    this.textureNameCounter = Math.max(maxTextureName, data.textures.length + 1, 1);
    this.textCounter = Math.max(maxText, (data.texts ?? []).length + 1, 1);
    this.textNameCounter = Math.max(maxTextName, (data.texts ?? []).length + 1, 1);
    let maxSvg = 0;
    let maxSvgName = 0;
    for (const vector of data.svgs ?? []) {
      const idMatch = /^svg(\d+)$/.exec(vector.id);
      if (idMatch?.[1] !== undefined) {
        maxSvg = Math.max(maxSvg, Number.parseInt(idMatch[1], 10) + 1);
      }
      const nameMatch = /^V(\d+)$/.exec(vector.name);
      if (nameMatch?.[1] !== undefined) {
        maxSvgName = Math.max(maxSvgName, Number.parseInt(nameMatch[1], 10) + 1);
      }
    }
    this.svgCounter = Math.max(maxSvg, (data.svgs ?? []).length + 1, 1);
    this.svgNameCounter = Math.max(maxSvgName, (data.svgs ?? []).length + 1, 1);
    let maxModel = 0;
    let maxModelName = 0;
    for (const model of data.models3d ?? []) {
      const idMatch = /^model(\d+)$/.exec(model.id);
      if (idMatch?.[1] !== undefined) {
        maxModel = Math.max(maxModel, Number.parseInt(idMatch[1], 10) + 1);
      }
      const nameMatch = /^M(\d+)$/.exec(model.name);
      if (nameMatch?.[1] !== undefined) {
        maxModelName = Math.max(maxModelName, Number.parseInt(nameMatch[1], 10) + 1);
      }
    }
    this.modelCounter = Math.max(maxModel, (data.models3d ?? []).length + 1, 1);
    this.modelNameCounter = Math.max(maxModelName, (data.models3d ?? []).length + 1, 1);
    let maxTilemap = 0;
    let maxTilemapName = 0;
    for (const tilemap of data.tilemaps ?? []) {
      const idMatch = /^tilemap(\d+)$/.exec(tilemap.id);
      if (idMatch?.[1] !== undefined) {
        maxTilemap = Math.max(maxTilemap, Number.parseInt(idMatch[1], 10) + 1);
      }
      const nameMatch = /^TM(\d+)$/.exec(tilemap.name);
      if (nameMatch?.[1] !== undefined) {
        maxTilemapName = Math.max(maxTilemapName, Number.parseInt(nameMatch[1], 10) + 1);
      }
    }
    this.tilemapCounter = Math.max(maxTilemap, (data.tilemaps ?? []).length + 1, 1);
    this.tilemapNameCounter = Math.max(maxTilemapName, (data.tilemaps ?? []).length + 1, 1);
    const top = this.layers[this.layers.length - 1];
    const home = this.layers.find((layer) => layer.id === data.activeLayer) ?? top;
    if (home !== undefined) {
      this.activeLayerId = home.id;
    }
    this.clearHistory();
    this.dropFloating();
    this.strokeBase = null;
    this.strokeLayerId = null;
    this.strokeStartProject = null;
    this.assistantRayLock.clear();
    this.stabilizerPos = null;
    this.stabilizerTarget = null;
    this.stopFollowLoop();
    this.resetBrushPixelPerfect();
    this.resetSymmetryCenter();
    this.syncImageUniforms();
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.resetView();
    this.render();
    this.emitStats();
    this.onLayersChanged?.();
  }

  private syncImageUniforms(): void {
    const w = this.backgroundMaterial.uniforms["uImageW"];
    const h = this.backgroundMaterial.uniforms["uImageH"];
    if (w !== undefined) {
      w.value = this.imageWidth;
    }
    if (h !== undefined) {
      h.value = this.imageHeight;
    }
  }

  private clearAllLayers(): void {
    for (const layer of this.layers) {
      this.scene.remove(layer.plane);
      layer.material.dispose();
      layer.texture.dispose();
      layer.maskTexture?.dispose();
    }
    this.layers = [];
    this.textures.clear();
    this.contents.clear();
    this.cells.clear();
    this.onionFlatCache.clear();
    this.flycam = null;
    this.flyLookDrag = null;
    this.stopFlyHold();
    this.lineAnchor = null;
    this.resetCurveState();
    this.stabilizerPos = null;
    this.stabilizerTarget = null;
    this.stopFollowLoop();
    this.resetBrushPixelPerfect();
    this.disposeShapePreview();
    this.hidePreviews();
    this.frameDurations.clear();
    this.defaultFrameDuration = GNUMARUS_DEFAULT_FRAME_DURATION_SEC;
    this.frameNames = [defaultFrameName(0)];
    this.frameNameCounter = 2;
    this.namedAnimations = [];
    this.activeAnimationName = null;
    this.regions.clear();
    this.regionCounter = 1;
    this.loadAssistants([]);
  }

  newProject(width: number, height: number): void {
    if (this.denyEditsLocked()) {
      return;
    }
    this.growBox = null;
    this.growDrag = null;
    this.imageWidth = width;
    this.imageHeight = height;
    this.clearAllLayers();
    this.textureNameCounter = 1;
    const first = this.createLayerInternal("layer0", "L1", true, 1, createPixelBuffer(width, height), width, height, {
      ...IDENTITY_LAYER_TRANSFORM,
    });
    this.layers.push(first);
    this.activeLayerId = first.id;
    this.layerCounter = 1;
    this.contentCounter = 1;
    this.textureCounter = 1;
    this.textCounter = 1;
    this.textNameCounter = 1;
    this.texts.clear();
    this.textRasters.clear();
    this.svgCounter = 1;
    this.svgNameCounter = 1;
    this.svgs.clear();
    this.svgRasters.clear();
    this.svgPending.clear();
    this.modelCounter = 1;
    this.modelNameCounter = 1;
    this.models3d.clear();
    this.modelRasters.clear();
    this.modelPending.clear();
    this.modelRenderer?.dispose();
    this.modelRenderer = null;
    this.tilemapCounter = 1;
    this.tilemapNameCounter = 1;
    this.tilemaps.clear();
    this.tileRasters.clear();
    this.frameCount = 1;
    this.currentFrame = 0;
    this.frameNames = [defaultFrameName(0)];
    this.frameNameCounter = 2;
    this.clearHistory();
    this.dropFloating();
    this.strokeBase = null;
    this.strokeLayerId = null;
    this.strokeStartProject = null;
    this.assistantRayLock.clear();
    this.resetSymmetryCenter();
    this.syncImageUniforms();
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.resetView();
    this.render();
    this.emitStats();
    this.onLayersChanged?.();
  }

  setColor(hex: string): void {
    const parsed = parseHexColor(hex);
    if (parsed !== null) {
      this.color = parsed;
      this.updatePreviews();
    }
  }

  getBlendMode(): GnumarusBlendMode {
    return this.blendMode;
  }

  setBlendMode(mode: GnumarusBlendMode): boolean {
    const parsed = parseBlendMode(mode);
    if (parsed === this.blendMode) {
      return false;
    }
    this.blendMode = parsed;
    if (parsed !== "eraser") {
      this.blendBeforeEraser = parsed;
    }
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /** Toggle the eraser blend mode, remembering the previous non-eraser mode. */
  toggleEraserBlend(): GnumarusBlendMode {
    if (this.blendMode === "eraser") {
      this.blendMode = this.blendBeforeEraser;
    } else {
      this.blendBeforeEraser = this.blendMode;
      this.blendMode = "eraser";
    }
    this.emitStats();
    this.updatePreviews();
    return this.blendMode;
  }

  getAccumulate(): boolean {
    return this.accumulate;
  }

  setAccumulate(enabled: boolean): boolean {
    const next = enabled === true;
    if (next === this.accumulate) {
      return false;
    }
    this.accumulate = next;
    this.emitStats();
    return true;
  }

  getBrushSize(): number {
    return this.brushSize;
  }

  getBrushShape(): GnumarusBrushShape {
    return this.brushShape;
  }

  setBrushSize(size: number): boolean {
    const clamped = clampBrushSizeFloat(size, this.maxBrushSize);
    if (clamped === this.brushSize) {
      return false;
    }
    this.brushSize = clamped;
    if (this.brushSizeMin > clamped) {
      this.brushSizeMin = clamped;
    }
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getBrushSizeMin(): number {
    return this.brushSizeMin;
  }

  setBrushSizeMin(size: number): boolean {
    const clamped = Math.min(clampBrushSizeFloat(size, this.maxBrushSize), this.brushSize);
    if (clamped === this.brushSizeMin) {
      return false;
    }
    this.brushSizeMin = clamped;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /** Ceiling applied to brush/line/curve sizes (brush setting). */
  getMaxBrushSize(): number {
    return this.maxBrushSize;
  }

  /**
   * Set the brush size ceiling (1..2048), clamping the current sizes down
   * when they exceed it. True when anything changed.
   */
  setMaxBrushSize(size: number): boolean {
    const clamped = clampMaxBrushSize(size);
    let changed = false;
    if (clamped !== this.maxBrushSize) {
      this.maxBrushSize = clamped;
      changed = true;
    }
    if (this.setBrushSize(this.brushSize)) {
      changed = true;
    }
    return changed;
  }

  setBrushShape(shape: GnumarusBrushShape): boolean {
    const parsed = parseBrushShape(shape);
    if (parsed === this.brushShape) {
      return false;
    }
    this.brushShape = parsed;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /** Fixed dab rotation in degrees (-180..180); line and rotated square pixel stamps. */
  getBrushAngle(): number {
    return this.brushAngle;
  }

  setBrushAngle(degrees: number): boolean {
    const next = clampBrushAngle(degrees);
    if (next === this.brushAngle) {
      return false;
    }
    this.brushAngle = next;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getBrushSource(): GnumarusBrushSource {
    return this.brushSource;
  }

  setBrushSource(source: GnumarusBrushSource): boolean {
    const parsed = parseBrushSource(source);
    if (parsed === "selection" && this.selectionBrush === null) {
      return false;
    }
    if (parsed === this.brushSource) {
      return false;
    }
    this.brushSource = parsed;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getSelectionBrushMode(): GnumarusSelectionBrushMode {
    return this.selectionBrushMode;
  }

  setSelectionBrushMode(mode: GnumarusSelectionBrushMode): boolean {
    const parsed = parseSelectionBrushMode(mode);
    if (parsed === this.selectionBrushMode) {
      return false;
    }
    this.selectionBrushMode = parsed;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /** True when a captured selection brush is available to paint with. */
  hasSelectionBrush(): boolean {
    return this.selectionBrush !== null;
  }

  /** Capture bbox in pixels, or null when there is no selection brush. */
  getSelectionBrushSize(): { width: number; height: number } | null {
    const brush = this.selectionBrush;
    return brush === null ? null : { width: brush.width, height: brush.height };
  }

  /**
   * Capture the active floating selection as a paintable brush (straight
   * RGBA plus coverage mask plus home origin in layer pixels). Read-only:
   * no history entry. Selecting the capture as brush source acts like
   * picking up the selection as a stamp.
   */
  captureSelectionBrush(): boolean {
    const floating = this.floating;
    if (floating === null || !floating.active) {
      return false;
    }
    if (
      floating.width < 1 ||
      floating.height < 1 ||
      floating.buffer.length !== floating.width * floating.height * 4 ||
      floating.mask.length !== floating.width * floating.height
    ) {
      return false;
    }
    let buffer: Uint8ClampedArray;
    let originX: number;
    let originY: number;
    if (floating.pendingCut) {
      // Read the pixels straight from the intact home texture.
      const tex = this.textures.get(floating.textureId);
      if (tex === undefined) {
        return false;
      }
      const minX = Math.round(floating.cx - floating.width / 2);
      const minY = Math.round(floating.cy - floating.height / 2);
      if (minX < 0 || minY < 0 || minX + floating.width > tex.width || minY + floating.height > tex.height) {
        return false;
      }
      buffer = new Uint8ClampedArray(floating.width * floating.height * 4);
      for (let row = 0; row < floating.height; row += 1) {
        const from = (minY + row) * tex.width * 4 + minX * 4;
        buffer.set(tex.buffer.subarray(from, from + floating.width * 4), row * floating.width * 4);
      }
      originX = minX;
      originY = minY;
    } else {
      buffer = floating.buffer.slice();
      originX = Math.round(floating.cx - floating.width / 2);
      originY = Math.round(floating.cy - floating.height / 2);
    }
    this.selectionBrush = {
      buffer,
      mask: floating.mask.slice(),
      width: floating.width,
      height: floating.height,
    };
    this.selectionBrushOrigin = { x: originX, y: originY };
    this.brushSource = "selection";
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getBrushTipKind(): GnumarusBrushTipKind {
    return this.brushTipKind;
  }

  setBrushTipKind(kind: GnumarusBrushTipKind): boolean {
    const parsed = parseBrushTipKind(kind);
    if (parsed === this.brushTipKind) {
      return false;
    }
    this.brushTipKind = parsed;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getBrushHardness(): number {
    return this.brushHardness;
  }

  setBrushHardness(value: number): boolean {
    const clamped = clampBrushHardness(value);
    if (clamped === this.brushHardness) {
      return false;
    }
    this.brushHardness = clamped;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getBrushSpacing(): number {
    return this.brushSpacing;
  }

  setBrushSpacing(value: number): boolean {
    const clamped = clampBrushSpacing(value);
    if (clamped === this.brushSpacing) {
      return false;
    }
    this.brushSpacing = clamped;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getBrushFlow(): number {
    return this.brushFlow;
  }

  setBrushFlow(value: number): boolean {
    const clamped = clampBrushFlow(value);
    if (clamped === this.brushFlow) {
      return false;
    }
    this.brushFlow = clamped;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getPaintFuzzy(): number {
    return this.paintFuzzy;
  }

  setPaintFuzzy(value: number): boolean {
    const clamped = clampPaintFuzzy(value);
    if (clamped === this.paintFuzzy) {
      return false;
    }
    this.paintFuzzy = clamped;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getPaintGrainStrength(): number {
    return this.paintGrainStrength;
  }

  getPaintGrainScale(): number {
    return this.paintGrainScale;
  }

  setPaintGrain(strength: number, scale: number): boolean {
    const clampedStrength = clampPaintGrainStrength(strength);
    const clampedScale = clampPaintGrainScale(scale);
    if (clampedStrength === this.paintGrainStrength && clampedScale === this.paintGrainScale) {
      return false;
    }
    this.paintGrainStrength = clampedStrength;
    this.paintGrainScale = clampedScale;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getPaintSeed(): number {
    return this.paintSeed;
  }

  setPaintSeed(seed: number): void {
    this.paintSeed = Number.isFinite(seed) ? Math.floor(seed) : 1;
    this.emitStats();
    this.updatePreviews();
  }

  getPixelSprayDensity(): number {
    return this.pixelSprayDensity;
  }

  setPixelSprayDensity(value: number): boolean {
    const clamped = Number.isFinite(value) ? Math.min(1, Math.max(0.01, value)) : 1;
    if (clamped === this.pixelSprayDensity) {
      return false;
    }
    this.pixelSprayDensity = clamped;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getBrushDither(): boolean {
    return this.brushDither;
  }

  setBrushDither(enabled: boolean): boolean {
    const next = enabled === true;
    if (next === this.brushDither) {
      return false;
    }
    this.brushDither = next;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getBrushColorMode(): GnumarusBrushColorMode {
    return this.brushColorMode;
  }

  setBrushColorMode(mode: GnumarusBrushColorMode): boolean {
    const next: GnumarusBrushColorMode = mode === "palette" ? "palette" : "solid";
    if (next === this.brushColorMode) {
      return false;
    }
    this.brushColorMode = next;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getShadeDirection(): GnumarusShadeDirection {
    return this.shadeDirection;
  }

  setShadeDirection(direction: GnumarusShadeDirection): boolean {
    const next: GnumarusShadeDirection = direction === "backward" ? "backward" : "forward";
    if (next === this.shadeDirection) {
      return false;
    }
    this.shadeDirection = next;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getShadingPalette(): GnumarusRgba[] {
    return this.shadingPalette.map((entry) => ({ ...entry }));
  }

  setShadingPalette(colors: GnumarusRgba[]): void {
    const clampByte = (value: number): number =>
      Number.isFinite(value) ? Math.min(255, Math.max(0, Math.round(value))) : 0;
    this.shadingPalette = colors.slice(0, 256).map((entry) => ({
      r: clampByte(entry.r),
      g: clampByte(entry.g),
      b: clampByte(entry.b),
      a: clampByte(entry.a),
    }));
    this.emitStats();
    this.updatePreviews();
  }

  /**
   * Per-pixel write gate for pixel-art brushes, or undefined when the
   * brush paints solid (zero overhead on the default path). Spray skips a
   * deterministic subset of pixels, dither keeps pixels whose Bayer-4x4
   * threshold passes the effective alpha, and palette mode steps through
   * the shading palette in order for every painted pixel.
   */
  private pixelArtGate(color: GnumarusRgba): GnumarusPixelWriteGate | undefined {
    const spray = this.pixelSprayDensity < 1;
    const dither = this.brushDither;
    if (!spray && !dither) {
      return undefined;
    }
    const alpha01 = Math.min(1, Math.max(0, (color.a / 255) * this.brushFlow));
    const seed = this.paintSeed;
    const salt = this.strokeSalt;
    const density = this.pixelSprayDensity;
    return {
      allow: (x: number, y: number): boolean => {
        if (spray && !pixelSprayAllow(seed, salt, x, y, density)) {
          return false;
        }
        if (dither && !(bayerThreshold(x, y) < alpha01)) {
          return false;
        }
        return true;
      },
      colorFor: (_x: number, _y: number, base: GnumarusRgba): GnumarusRgba => base,
    };
  }

  /**
   * Per-pixel write gate clipping paint to the floating selection mask, or
   * undefined when no clipping applies (no active selection, selection
   * hidden off-home, or the target is not the home texture). The placement
   * inverse is precomputed once per gate so pixel loops stay cheap; the
   * default path keeps zero overhead. Wrap modes resolve to the written
   * pixel first so wrapped dabs clip against the visible selection.
   * Textures carry their registry id; id-less scratch targets (shape
   * previews) fall back to a home dims check (previews always target the
   * active cell, and floatingHomeVisible already pins it to home).
   */
  private selectionPaintGate(tex: { id?: string; width: number; height: number }): GnumarusPixelWriteGate | undefined {
    const floating = this.floating;
    if (floating === null || !floating.active || !this.floatingHomeVisible()) {
      return undefined;
    }
    if (tex.id !== undefined) {
      if (tex.id !== floating.textureId) {
        return undefined;
      }
    } else {
      const layer = this.activeLayer();
      if (layer === null || layer.width !== tex.width || layer.height !== tex.height) {
        return undefined;
      }
    }
    const test = selectionMaskTester(
      floating.mask,
      floating.width,
      floating.height,
      floating.maskFull,
      this.floatingPlacement(floating),
    );
    const wrap = this.wrapMode;
    if (wrap === "off") {
      return {
        allow: (x: number, y: number): boolean => test(x, y),
        colorFor: (_x: number, _y: number, base: GnumarusRgba): GnumarusRgba => base,
      };
    }
    return {
      allow: (x: number, y: number): boolean => {
        const wrapped = wrapLayerPixel(x, y, tex.width, tex.height, wrap);
        if (wrapped === null) {
          return false;
        }
        return test(wrapped.x, wrapped.y);
      },
      colorFor: (_x: number, _y: number, base: GnumarusRgba): GnumarusRgba => base,
    };
  }

  /** Combine two optional write gates (both must allow; first color wins). */
  private combinePaintGates(
    first: GnumarusPixelWriteGate | undefined,
    second: GnumarusPixelWriteGate | undefined,
  ): GnumarusPixelWriteGate | undefined {
    if (first === undefined) {
      return second;
    }
    if (second === undefined) {
      return first;
    }
    return {
      allow: (x: number, y: number): boolean => first.allow(x, y) && second.allow(x, y),
      colorFor: (x: number, y: number, base: GnumarusRgba): GnumarusRgba =>
        second.colorFor(x, y, first.colorFor(x, y, base)),
    };
  }

  getPressureSizeCurve(): GnumarusPressureCurve {
    return this.pressureSizeCurve;
  }

  setPressureSizeCurve(curve: GnumarusPressureCurve): boolean {
    const parsed = parsePressureCurve(curve);
    if (parsed === this.pressureSizeCurve) {
      return false;
    }
    this.pressureSizeCurve = parsed;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getPressureAlphaCurve(): GnumarusPressureCurve {
    return this.pressureAlphaCurve;
  }

  setPressureAlphaCurve(curve: GnumarusPressureCurve): boolean {
    const parsed = parsePressureCurve(curve);
    if (parsed === this.pressureAlphaCurve) {
      return false;
    }
    this.pressureAlphaCurve = parsed;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getPaintDualTip(): GnumarusPaintDualTip | null {
    if (this.paintDualTip === null) {
      return null;
    }
    return {
      tip: this.paintDualTip,
      scale: this.paintDualScale,
      strength: this.paintDualStrength,
    };
  }

  setPaintDualTip(tip: GnumarusPaintTipImage | null): boolean {
    this.paintDualTip = tip;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  setPaintDualTuning(scale: number, strength: number): boolean {
    const clampedScale = clampPaintDualScale(scale);
    const clampedStrength = clampPaintDualStrength(strength);
    if (clampedScale === this.paintDualScale && clampedStrength === this.paintDualStrength) {
      return false;
    }
    this.paintDualScale = clampedScale;
    this.paintDualStrength = clampedStrength;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getTiltSizeAmount(): number {
    return this.tiltSizeAmount;
  }

  setTiltSizeAmount(value: number): boolean {
    const clamped = clampPaintDynamicsAmount(value);
    if (clamped === this.tiltSizeAmount) {
      return false;
    }
    this.tiltSizeAmount = clamped;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getSpeedFadeAmount(): number {
    return this.speedFadeAmount;
  }

  setSpeedFadeAmount(value: number): boolean {
    const clamped = clampPaintDynamicsAmount(value);
    if (clamped === this.speedFadeAmount) {
      return false;
    }
    this.speedFadeAmount = clamped;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getTipAngleMode(): GnumarusTipAngleMode {
    return this.tipAngleMode;
  }
  setTipAngleMode(mode: GnumarusTipAngleMode): boolean {
    const parsed = parseTipAngleMode(mode);
    if (parsed === this.tipAngleMode) {
      return false;
    }
    this.tipAngleMode = parsed;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getSmudgeRate(): number {
    return this.smudgeRate;
  }

  getSmudgeWet(): number {
    return this.smudgeWet;
  }

  /** Smudge pickup is an accumulate-path effect; mask strokes ignore it. */
  setSmudge(rate: number, wet: number): boolean {
    const clampedRate = clampPaintSmudgeRate(rate);
    const clampedWet = clampPaintSmudgeWet(wet);
    if (clampedRate === this.smudgeRate && clampedWet === this.smudgeWet) {
      return false;
    }
    this.smudgeRate = clampedRate;
    this.smudgeWet = clampedWet;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getStrokeVelocity(): number {
    return this.velocityOverride ?? this.strokeVelocity;
  }
  /** Test hook: force the stroke velocity reading (null restores measurement). */
  setStrokeVelocityOverride(value: number | null): void {
    this.velocityOverride =
      value === null ? null : Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : null;
    if (this.velocityOverride !== null) {
      this.strokeVelocity = this.velocityOverride;
    }
    this.emitStats();
  }

  getSymmetryMode(): GnumarusSymmetryMode {
    return this.symmetryMode;
  }
  setSymmetryMode(mode: GnumarusSymmetryMode): boolean {
    const parsed = parseSymmetryMode(mode);
    if (parsed === this.symmetryMode) {
      return false;
    }
    this.symmetryMode = parsed;
    this.syncSymmetryOverlay();
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getSymmetryCenter(): { x: number; y: number } {
    return { ...this.symmetryCenter };
  }

  /** Reset the symmetry point to the active layer center. */
  resetSymmetryCenter(): void {
    const layer = this.activeLayer();
    if (layer === null || layer.width < 1 || layer.height < 1) {
      return;
    }
    this.symmetryCenter = { x: (layer.width - 1) / 2, y: (layer.height - 1) / 2 };
    this.syncSymmetryOverlay();
    this.emitStats();
  }

  /** Move the symmetry point, clamped to the active layer bounds. */
  setSymmetryCenter(x: number, y: number): boolean {
    const layer = this.activeLayer();
    if (layer === null || layer.width < 1 || layer.height < 1) {
      return false;
    }
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return false;
    }
    const clamped = {
      x: Math.min(layer.width - 1, Math.max(0, x)),
      y: Math.min(layer.height - 1, Math.max(0, y)),
    };
    if (clamped.x === this.symmetryCenter.x && clamped.y === this.symmetryCenter.y) {
      return false;
    }
    this.symmetryCenter = clamped;
    this.syncSymmetryOverlay();
    this.emitStats();
    return true;
  }

  /** Mirror a dab position across the active symmetry axes. */
  private mirrorDabPoint(x: number, y: number, mirrorX: boolean, mirrorY: boolean): { x: number; y: number } {
    return {
      x: mirrorX ? 2 * this.symmetryCenter.x - x : x,
      y: mirrorY ? 2 * this.symmetryCenter.y - y : y,
    };
  }

  getWrapMode(): GnumarusWrapMode {
    return this.wrapMode;
  }

  setWrapMode(mode: GnumarusWrapMode): boolean {
    const parsed = parseWrapMode(mode);
    if (parsed === this.wrapMode) {
      return false;
    }
    this.wrapMode = parsed;
    this.expandBackgroundForWrap();
    this.syncWrapTiles();
    this.render();
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /** Number of currently visible wrap ghost tiles (test hook). */
  getWrapTileCount(): number {
    let count = 0;
    for (const tile of this.wrapTiles) {
      if (tile.visible) {
        count += 1;
      }
    }
    return count;
  }

  /** Last background plane size in project pixels (test hook). */
  getBackgroundPlaneSize(): { width: number; height: number } {
    return { ...this.backgroundPlaneSize };
  }

  /**
   * Grow the background plane to cover the canvas plus every wrap ghost
   * tile, keeping the image-space checker aligned by snapping to whole
   * cells. Canvas-sized when wrap is off or nothing tileable is showing.
   */
  private expandBackgroundForWrap(): void {
    const layer = this.wrapMode === "off" ? null : this.activeLayer();
    const usable =
      layer !== null &&
      layer.visible &&
      layer.renderTextureId !== null &&
      layer.width >= 1 &&
      layer.height >= 1;
    if (!usable || layer === null) {
      this.writePlaneMatrix(
        this.backgroundPlane,
        this.imageWidth,
        this.imageHeight,
        IDENTITY_LAYER_TRANSFORM,
        -0.02,
      );
      this.backgroundPlaneSize = { width: this.imageWidth, height: this.imageHeight };
      return;
    }
    const union = backgroundUnionForWrap(
      this.imageWidth,
      this.imageHeight,
      layer.width,
      layer.height,
      layer.transform,
      this.wrapMode,
      this.checkerSizeX,
      this.checkerSizeY,
    );
    const uniforms = this.backgroundMaterial.uniforms;
    const uW = uniforms["uImageW"];
    const uH = uniforms["uImageH"];
    if (uW !== undefined) {
      uW.value = union.width;
    }
    if (uH !== undefined) {
      uH.value = union.height;
    }
    this.writePlaneMatrix(
      this.backgroundPlane,
      union.width,
      union.height,
      { ...IDENTITY_LAYER_TRANSFORM, x: union.centerX, y: union.centerY },
      -0.02,
    );
    this.backgroundPlaneSize = { width: union.width, height: union.height };
  }

  /**
   * Position ghost planes showing wrapped copies of the active layer.
   * Only the active layer tiles (painting happens there); ghosts share the
   * layer material/texture, so no extra VRAM is used.
   */
  private syncWrapTiles(): void {
    let anyVisible = false;
    for (const tile of this.wrapTiles) {
      if (tile.visible) {
        anyVisible = true;
        break;
      }
    }
    if (this.wrapMode === "off" && !anyVisible) {
      return;
    }
    const layer = this.activeLayer();
    const index = layer === null ? -1 : this.layers.indexOf(layer);
    const offsets = this.wrapMode === "off" ? [] : wrapTileOffsets(this.wrapMode);
    const active =
      layer !== null &&
      layer.visible &&
      layer.renderTextureId !== null &&
      layer.width >= 1 &&
      layer.height >= 1;
    for (let i = 0; i < this.wrapTiles.length; i += 1) {
      const tile = this.wrapTiles[i];
      if (tile === undefined) {
        continue;
      }
      const offset = offsets[i];
      if (offset === undefined || !active || layer === null) {
        tile.visible = false;
        continue;
      }
      const shift = wrapTileShift(layer.transform, offset.x, offset.y, layer.width, layer.height);
      this.writePlaneMatrix(
        tile,
        layer.width,
        layer.height,
        { ...layer.transform, x: layer.transform.x + shift.x, y: layer.transform.y + shift.y },
        index * 0.01,
      );
      tile.material = layer.material;
      tile.renderOrder = index;
      tile.visible = true;
    }
  }

  getAirbrushRate(): number {
    return this.airbrushRate;
  }

  setAirbrushRate(value: number): boolean {
    const clamped = clampAirbrushRate(value);
    if (clamped === this.airbrushRate) {
      return false;
    }
    this.airbrushRate = clamped;
    if (clamped <= 0) {
      this.stopAirbrush();
    } else if (this.drawing) {
      this.startAirbrush();
    }
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /** Queue one GPU texture upload for the next animation frame during strokes. */
  private scheduleStrokeRender(textureId: string): void {
    this.markTextureViewsDirty(textureId);
    if (this.strokeRenderScheduled || this.disposed) {
      return;
    }
    this.strokeRenderScheduled = true;
    requestAnimationFrame(() => {
      this.strokeRenderScheduled = false;
      if (this.disposed) {
        return;
      }
      this.render();
    });
  }

  /** Render immediately when a stroke ends so no queued upload is lost. */
  private flushStrokeRender(): void {
    if (this.strokeRenderScheduled) {
      this.strokeRenderScheduled = false;
      this.render();
    }
  }

  private startAirbrush(): void {
    if (this.airbrushTimer !== null || this.airbrushRate <= 0) {
      return;
    }
    this.airbrushCarry = 0;
    this.airbrushLastT = performance.now();
    this.airbrushTimer = window.setInterval(() => {
      this.airbrushTick();
    }, 50);
  }

  private stopAirbrush(): void {
    if (this.airbrushTimer !== null) {
      window.clearInterval(this.airbrushTimer);
      this.airbrushTimer = null;
    }
    this.airbrushCarry = 0;
    this.airbrushAt = null;
  }

  /** Timed dabs while the pointer is held: rate dabs/sec at the last point. */
  private airbrushTick(): void {
    if (this.airbrushTimer === null || !this.drawing || this.airbrushRate <= 0) {
      return;
    }
    const at = this.airbrushAt;
    const layer = this.activeLayer();
    const tex = this.strokeLayerId === null ? undefined : this.textures.get(this.strokeLayerId);
    if (at === null || layer === null || tex === undefined) {
      return;
    }
    const now = performance.now();
    const { count, carryOut } = airbrushDabsDue(now - this.airbrushLastT, this.airbrushRate, this.airbrushCarry);
    this.airbrushLastT = now;
    this.airbrushCarry = carryOut;
    const airbrushAngle = this.tipAngleMode === "direction" ? this.strokeDabAngle : 0;
    const airbrushGate = this.selectionPaintGate(tex);
    for (let i = 0; i < count; i += 1) {
      if (this.brushTipKind === "pixel") {
        if (this.isRetouchShade()) {
          this.stampShadePixelTip(tex, layer.lockedChannels, Math.round(at.x), Math.round(at.y), this.pressureBrushSize(), airbrushGate);
        } else if (this.isRetouchBlur()) {
          this.stampBlurPixelTip(tex, layer.lockedChannels, Math.round(at.x), Math.round(at.y), this.pressureBrushSize(), airbrushGate);
        } else if (this.isRetouchClone()) {
          this.stampClonePixelTip(tex, layer.lockedChannels, Math.round(at.x), Math.round(at.y), this.pressureBrushSize(), airbrushGate);
        } else if (this.isRetouchRecolor()) {
          this.stampRecolorPixelTip(tex, layer.lockedChannels, Math.round(at.x), Math.round(at.y), this.pressureBrushSize(), airbrushGate);
        } else if (this.isRetouchJumble()) {
          this.stampJumblePixelTip(tex, layer.lockedChannels, Math.round(at.x), Math.round(at.y), this.pressureBrushSize(), airbrushGate);
        } else if (this.tool === "brush" && this.brushSource === "selection" && this.selectionBrush !== null) {
          this.stampSelectionDab(tex, layer.lockedChannels, Math.round(at.x), Math.round(at.y), airbrushGate);
        } else {
          drawBrushStamp(
            tex.buffer, tex.width, tex.height, Math.round(at.x), Math.round(at.y),
            this.brushSize, this.brushShape, this.pressureBrushColor(), layer.lockedChannels, this.blendMode,
            this.wrapMode, this.maxBrushSize, airbrushGate, this.brushAngle,
          );
        }
        if (this.symmetryMode !== "off") {
          for (const mirror of mirrorSegmentEndsOnAxis(
            Math.round(at.x), Math.round(at.y), Math.round(at.x), Math.round(at.y),
            this.symmetryCenter.x, this.symmetryCenter.y, this.symmetryMode,
          )) {
            if (this.isRetouchShade()) {
              this.stampShadePixelTip(tex, layer.lockedChannels, mirror.x0, mirror.y0, this.pressureBrushSize(), airbrushGate);
            } else if (this.isRetouchBlur()) {
              this.stampBlurPixelTip(tex, layer.lockedChannels, mirror.x0, mirror.y0, this.pressureBrushSize(), airbrushGate);
            } else if (this.isRetouchClone()) {
              this.stampClonePixelTip(tex, layer.lockedChannels, mirror.x0, mirror.y0, this.pressureBrushSize(), airbrushGate);
            } else if (this.isRetouchRecolor()) {
              this.stampRecolorPixelTip(tex, layer.lockedChannels, mirror.x0, mirror.y0, this.pressureBrushSize(), airbrushGate);
            } else if (this.isRetouchJumble()) {
              this.stampJumblePixelTip(tex, layer.lockedChannels, mirror.x0, mirror.y0, this.pressureBrushSize(), airbrushGate);
            } else if (this.tool === "brush" && this.brushSource === "selection" && this.selectionBrush !== null) {
              this.stampSelectionDab(tex, layer.lockedChannels, mirror.x0, mirror.y0, airbrushGate);
            } else {
              drawBrushStamp(
                tex.buffer, tex.width, tex.height, mirror.x0, mirror.y0,
                this.brushSize, this.brushShape, this.pressureBrushColor(), layer.lockedChannels, this.blendMode,
                this.wrapMode, this.maxBrushSize, airbrushGate, this.brushAngle,
              );
            }
          }
        }
      } else {
        if (this.isRetouchShade()) {
          this.stampShadeDabAt(tex, layer.lockedChannels, at.x, at.y, airbrushAngle, undefined, airbrushGate);
        } else if (this.isRetouchBlur()) {
          this.stampBlurDabAt(tex, layer.lockedChannels, at.x, at.y, airbrushAngle, undefined, airbrushGate);
        } else if (this.isRetouchClone()) {
          this.stampCloneDabAt(tex, layer.lockedChannels, at.x, at.y, airbrushAngle, undefined, airbrushGate);
        } else if (this.isRetouchRecolor()) {
          this.stampRecolorDabAt(tex, layer.lockedChannels, at.x, at.y, airbrushAngle, undefined, airbrushGate);
        } else if (this.isRetouchJumble()) {
          this.stampJumbleDabAt(tex, layer.lockedChannels, at.x, at.y, airbrushAngle, undefined, airbrushGate);
        } else {
          this.stampPaintDabAt(tex, layer.lockedChannels, at.x, at.y, airbrushAngle, undefined, airbrushGate);
        }
        if (this.symmetryMode !== "off") {
          if (this.symmetryMode === "mirror-x" || this.symmetryMode === "both") {
            const mirrored = this.mirrorDabPoint(at.x, at.y, true, false);
            if (this.isRetouchShade()) {
              this.stampShadeDabAt(tex, layer.lockedChannels, mirrored.x, mirrored.y, Math.PI - airbrushAngle, undefined, airbrushGate);
            } else if (this.isRetouchBlur()) {
              this.stampBlurDabAt(tex, layer.lockedChannels, mirrored.x, mirrored.y, Math.PI - airbrushAngle, undefined, airbrushGate);
            } else if (this.isRetouchClone()) {
              this.stampCloneDabAt(tex, layer.lockedChannels, mirrored.x, mirrored.y, Math.PI - airbrushAngle, undefined, airbrushGate);
            } else if (this.isRetouchRecolor()) {
              this.stampRecolorDabAt(tex, layer.lockedChannels, mirrored.x, mirrored.y, Math.PI - airbrushAngle, undefined, airbrushGate);
            } else if (this.isRetouchJumble()) {
              this.stampJumbleDabAt(tex, layer.lockedChannels, mirrored.x, mirrored.y, Math.PI - airbrushAngle, undefined, airbrushGate);
            } else {
              this.stampPaintDabAt(tex, layer.lockedChannels, mirrored.x, mirrored.y, Math.PI - airbrushAngle, undefined, airbrushGate);
            }
          }
          if (this.symmetryMode === "mirror-y" || this.symmetryMode === "both") {
            const mirrored = this.mirrorDabPoint(at.x, at.y, false, true);
            if (this.isRetouchShade()) {
              this.stampShadeDabAt(tex, layer.lockedChannels, mirrored.x, mirrored.y, -airbrushAngle, undefined, airbrushGate);
            } else if (this.isRetouchBlur()) {
              this.stampBlurDabAt(tex, layer.lockedChannels, mirrored.x, mirrored.y, -airbrushAngle, undefined, airbrushGate);
            } else if (this.isRetouchClone()) {
              this.stampCloneDabAt(tex, layer.lockedChannels, mirrored.x, mirrored.y, -airbrushAngle, undefined, airbrushGate);
            } else if (this.isRetouchRecolor()) {
              this.stampRecolorDabAt(tex, layer.lockedChannels, mirrored.x, mirrored.y, -airbrushAngle, undefined, airbrushGate);
            } else if (this.isRetouchJumble()) {
              this.stampJumbleDabAt(tex, layer.lockedChannels, mirrored.x, mirrored.y, -airbrushAngle, undefined, airbrushGate);
            } else {
              this.stampPaintDabAt(tex, layer.lockedChannels, mirrored.x, mirrored.y, -airbrushAngle, undefined, airbrushGate);
            }
          }
          if (this.symmetryMode === "both") {
            const mirrored = this.mirrorDabPoint(at.x, at.y, true, true);
            if (this.isRetouchShade()) {
              this.stampShadeDabAt(tex, layer.lockedChannels, mirrored.x, mirrored.y, Math.PI + airbrushAngle, undefined, airbrushGate);
            } else if (this.isRetouchBlur()) {
              this.stampBlurDabAt(tex, layer.lockedChannels, mirrored.x, mirrored.y, Math.PI + airbrushAngle, undefined, airbrushGate);
            } else if (this.isRetouchClone()) {
              this.stampCloneDabAt(tex, layer.lockedChannels, mirrored.x, mirrored.y, Math.PI + airbrushAngle, undefined, airbrushGate);
            } else if (this.isRetouchRecolor()) {
              this.stampRecolorDabAt(tex, layer.lockedChannels, mirrored.x, mirrored.y, Math.PI + airbrushAngle, undefined, airbrushGate);
            } else if (this.isRetouchJumble()) {
              this.stampJumbleDabAt(tex, layer.lockedChannels, mirrored.x, mirrored.y, Math.PI + airbrushAngle, undefined, airbrushGate);
            } else {
              this.stampPaintDabAt(tex, layer.lockedChannels, mirrored.x, mirrored.y, Math.PI + airbrushAngle, undefined, airbrushGate);
            }
          }
        }
      }
    }
    if (count > 0) {
      this.scheduleStrokeRender(tex.id);
      this.onPixelsChanged();
    }
  }

  getPaintTipImage(): GnumarusPaintTipImage | null {
    return this.paintTipImage;
  }

  setPaintTipImage(tip: GnumarusPaintTipImage | null): boolean {
    this.paintTipImage = tip;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /** Reset per-stroke paint state (dab index + spacing carry) at stroke start. */
  private resetPaintStroke(): void {
    this.strokeDabCarry = 0;
    this.strokeDabIndex = 0;
    this.strokeAnchor = null;
    this.strokePaintStart = true;
    this.strokeTiltMag = 0;
    this.strokeVelocity = 0;
    this.strokeDabAngle = 0;
    this.strokeSalt += 1;
    this.strokeLastMovePos = null;
    this.strokeLastMoveT = 0;
  }

  /**
   * Update tilt magnitude and smoothed stroke velocity from a pointer event
   * (layer-image position plus the event clock). A test-hook velocity
   * override replaces the measured value while set.
   */
  private trackStrokeMotion(event: PointerEvent, floatPos: { x: number; y: number }): void {
    this.strokeTiltMag = this.pressureSensitivity
      ? normalizePointerTilt(event.tiltX ?? 0, event.tiltY ?? 0).magnitude
      : 0;
    if (this.velocityOverride !== null) {
      this.strokeVelocity = this.velocityOverride;
    } else if (this.strokeLastMovePos !== null) {
      const dt = event.timeStamp - this.strokeLastMoveT;
      if (dt > 0) {
        const dx = floatPos.x - this.strokeLastMovePos.x;
        const dy = floatPos.y - this.strokeLastMovePos.y;
        const inst = strokeSpeedNorm(Math.sqrt(dx * dx + dy * dy), dt);
        this.strokeVelocity = smoothStrokeVelocity(this.strokeVelocity, inst, dt);
      }
    }
    this.strokeLastMoveT = event.timeStamp;
    this.strokeLastMovePos = { x: floatPos.x, y: floatPos.y };
  }

  setPressureResponse(response: GnumarusPressureResponse): boolean {
    const parsed = parsePressureResponse(response);
    if (parsed === this.pressureResponse) {
      return false;
    }
    this.pressureResponse = parsed;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getPressureSensitivity(): boolean {
    return this.pressureSensitivity;
  }

  /** Master switch for pen pressure and tilt; off pins strokes at full pressure. */
  setPressureSensitivity(enabled: boolean): boolean {
    const next = enabled === true;
    if (next === this.pressureSensitivity) {
      return false;
    }
    this.pressureSensitivity = next;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /**
   * Stroke pressure for one pointer event: the real pen pressure when the
   * sensitivity switch is on, always full (mouse behavior) when off.
   */
  private pointerStrokePressure(event: PointerEvent): number {
    if (!this.pressureSensitivity) {
      return 1;
    }
    return normalizePointerPressure(event.pointerType, event.pressure);
  }

  /** Brush size scaled by the current stroke pressure and tilt when enabled. */
  private pressureBrushSize(): number {
    const pressureGain =
      this.pressureResponse === "size" || this.pressureResponse === "size+opacity"
        ? evalPressureCurve(this.pressureSizeCurve, this.strokePressure)
        : 1;
    const ranged = pressureSizeInRange(this.pressureResponse, pressureGain, this.brushSizeMin, this.brushSize);
    return clampBrushSizeFloat(
      ranged * paintTiltSizeGain(this.strokeTiltMag, this.tiltSizeAmount),
      this.maxBrushSize,
    );
  }

  /** Brush color with alpha scaled by the current stroke pressure when enabled. */
  private pressureBrushColor(): GnumarusRgba {
    const active = this.pressureResponse === "opacity" || this.pressureResponse === "size+opacity";
    const gain = active ? evalPressureCurve(this.pressureAlphaCurve, this.strokePressure) : 1;
    return {
      ...this.color,
      a: Math.round(this.color.a * gain),
    };
  }

  /**
   * Palette shading applies to pixel-tip strokes: each masked pixel is read
   * from the stroke-start snapshot and stepped one palette entry. Soft and
   * image tips fall back to the solid foreground color.
   */
  private shadeModeActive(): boolean {
    return (
      this.brushColorMode === "palette" &&
      this.brushTipKind === "pixel" &&
      this.shadingPalette.length > 1
    );
  }

  getBrushAntialias(): boolean {
    return this.brushAntialias;
  }

  setBrushAntialias(enabled: boolean): boolean {
    const next = enabled === true;
    if (next === this.brushAntialias) {
      return false;
    }
    this.brushAntialias = next;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getBrushPixelPerfect(): boolean {
    return this.brushPixelPerfect;
  }

  setBrushPixelPerfect(enabled: boolean): boolean {
    const next = enabled === true;
    if (next === this.brushPixelPerfect) {
      return false;
    }
    this.brushPixelPerfect = next;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /** Pixel perfect only applies to pixel tips at exactly 1px without anti-aliasing and no wrap. */
  private brushPixelPerfectActive(): boolean {
    return (
      this.brushPixelPerfect &&
      this.brushTipKind === "pixel" &&
      this.brushSizeMin === 1 &&
      this.brushSize === 1 &&
      !this.brushAntialias &&
      this.wrapMode === "off"
    );
  }

  private resetBrushPixelPerfect(): void {
    this.brushPixelPerfectStroke.reset();
  }

  getStabilizerMode(): GnumarusStabilizerMode {
    return this.stabilizerMode;
  }

  getRopeLength(): number {
    return this.ropeLength;
  }

  getFollowStrength(): number {
    return this.followStrength;
  }

  /** Current paint focus in layer-image space, or null when stabilization is idle. */
  getStabilizerPos(): { x: number; y: number } | null {
    return this.stabilizerPos === null ? null : { x: this.stabilizerPos.x, y: this.stabilizerPos.y };
  }

  setStabilizerMode(mode: GnumarusStabilizerMode): boolean {
    const parsed = parseStabilizerMode(mode);
    if (parsed === this.stabilizerMode) {
      return false;
    }
    this.stabilizerMode = parsed;
    if (parsed === "none") {
      this.stabilizerPos = null;
      this.stabilizerTarget = null;
      this.stopFollowLoop();
    }
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  setRopeLength(length: number): boolean {
    const clamped = clampRopeLength(length);
    if (clamped === this.ropeLength) {
      return false;
    }
    this.ropeLength = clamped;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  setFollowStrength(strength: number): boolean {
    const clamped = clampFollowStrength(strength);
    if (clamped === this.followStrength) {
      return false;
    }
    this.followStrength = clamped;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  private isStabilizing(): boolean {
    return (this.tool === "brush" || this.tool === "shading" || this.tool === "blur" || this.tool === "clone" || this.tool === "recolor" || this.tool === "jumble") && this.stabilizerMode !== "none";
  }

  /** Retouch shading now paints with the brush engine (full brush options). */
  private isRetouchShade(): boolean {
    return this.tool === "shading";
  }

  /** Retouch blur now paints with the brush engine (full brush options). */
  private isRetouchBlur(): boolean {
    return this.tool === "blur";
  }

  /** Retouch clone now paints with the brush engine (full brush options). */
  private isRetouchClone(): boolean {
    return this.tool === "clone";
  }

  /** Retouch recolor now paints with the brush engine (full brush options). */
  private isRetouchRecolor(): boolean {
    return this.tool === "recolor";
  }

  /** Retouch jumble now paints with the brush engine (full brush options). */
  private isRetouchJumble(): boolean {
    return this.tool === "jumble";
  }

  private stabilizerStep(
    current: { x: number; y: number },
    target: { x: number; y: number },
  ): { x: number; y: number } {
    if (this.stabilizerMode === "rope") {
      return stabilizerRopeStep(current, target, this.ropeLength);
    }
    if (this.stabilizerMode === "follow") {
      return stabilizerFollowStep(current, target, this.followStrength);
    }
    return { x: target.x, y: target.y };
  }

  /** Follow mode converges between events via the catch-up loop. */
  private stabilizerNeedsLoop(): boolean {
    return this.stabilizerMode === "follow";
  }

  /** Pending line start in texture pixels, or null when no line is armed. */
  getLineAnchor(): { x: number; y: number } | null {
    return this.lineAnchor === null ? null : { x: this.lineAnchor.x, y: this.lineAnchor.y };
  }

  cancelLine(): boolean {
    if (this.lineAnchor === null) {
      return false;
    }
    this.lineAnchor = null;
    this.updatePreviews();
    return true;
  }

  getShapeWidth(): number {
    return this.shapeWidth;
  }

  setShapeWidth(size: number): boolean {
    const clamped = clampBrushSizeFloat(size);
    if (clamped === this.shapeWidth) {
      return false;
    }
    this.shapeWidth = clamped;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  isShapeFilled(): boolean {
    return this.shapeFilled;
  }

  setShapeFilled(filled: boolean): boolean {
    const next = filled === true;
    if (next === this.shapeFilled) {
      return false;
    }
    this.shapeFilled = next;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getShapeAntialias(): boolean {
    return this.shapeAntialias;
  }

  setShapeAntialias(enabled: boolean): boolean {
    const next = enabled === true;
    if (next === this.shapeAntialias) {
      return false;
    }
    this.shapeAntialias = next;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getGradientMode(): GnumarusGradientMode {
    return this.gradientMode;
  }

  setGradientMode(mode: GnumarusGradientMode): boolean {
    const next = mode === "radial" ? "radial" : "linear";
    if (next === this.gradientMode) {
      return false;
    }
    this.gradientMode = next;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getGradientDither(): boolean {
    return this.gradientDither;
  }

  getRetouchSize(): number {
    return this.retouchSize;
  }

  setRetouchSize(size: number): boolean {
    const clamped = clampBrushSizeFloat(size);
    if (clamped === this.retouchSize) {
      return false;
    }
    this.retouchSize = clamped;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getShadeMode(): GnumarusShadeMode {
    return this.shadeMode;
  }

  setShadeMode(mode: GnumarusShadeMode): boolean {
    const next = parseShadeMode(mode);
    if (next === this.shadeMode) {
      return false;
    }
    this.shadeMode = next;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getShadeAmount(): number {
    return this.shadeAmount;
  }

  setShadeAmount(amount: number): boolean {
    const clamped = Number.isFinite(amount) ? Math.min(1, Math.max(0, amount)) : this.shadeAmount;
    if (clamped === this.shadeAmount) {
      return false;
    }
    this.shadeAmount = clamped;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getBlurMode(): GnumarusBlurMode {
    return this.blurMode;
  }

  setBlurMode(mode: GnumarusBlurMode): boolean {
    const next = parseBlurMode(mode);
    if (next === this.blurMode) {
      return false;
    }
    this.blurMode = next;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  getRecolorTolerance(): number {
    return this.recolorTolerance;
  }

  setRecolorTolerance(tolerance: number): boolean {
    const clamped = Number.isFinite(tolerance) ? Math.min(100, Math.max(0, Math.round(tolerance))) : this.recolorTolerance;
    if (clamped === this.recolorTolerance) {
      return false;
    }
    this.recolorTolerance = clamped;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /** Clone source anchor for the clone tool (test/debug readout). */
  getCloneSource(): { layerId: string; x: number; y: number } | null {
    return this.cloneSource === null ? null : { ...this.cloneSource };
  }

  isOnionEnabled(): boolean {
    return this.onionEnabled;
  }

  setOnionEnabled(enabled: boolean): void {
    const next = enabled === true;
    if (next === this.onionEnabled) {
      return;
    }
    this.onionEnabled = next;
    if (!next) {
      // Free the cached flats while the feature is off.
      this.onionFlatCache.clear();
    }
    this.refreshOnionSkins();
    this.render();
    this.onLayersChanged?.();
  }

  getOnionPast(): number {
    return this.onionPast;
  }

  getOnionFuture(): number {
    return this.onionFuture;
  }

  isOnionTint(): boolean {
    return this.onionTint;
  }

  setOnionCounts(past: number, future: number): void {
    const nextPast = Number.isFinite(past) ? Math.min(8, Math.max(0, Math.floor(past))) : this.onionPast;
    const nextFuture = Number.isFinite(future) ? Math.min(8, Math.max(0, Math.floor(future))) : this.onionFuture;
    if (nextPast === this.onionPast && nextFuture === this.onionFuture) {
      return;
    }
    this.onionPast = nextPast;
    this.onionFuture = nextFuture;
    this.refreshOnionSkins();
    this.render();
    this.onLayersChanged?.();
  }

  setOnionTint(tint: boolean): void {
    const next = tint !== false;
    if (next === this.onionTint) {
      return;
    }
    this.onionTint = next;
    this.refreshOnionSkins();
    this.render();
    this.onLayersChanged?.();
  }

  /** Onion flatten cache (LRU): raw neighbor flats keyed by frame + size + scale + content. */
  private onionFlatCache = new Map<string, { width: number; height: number; flat: Uint8ClampedArray }>();
  /** Max cached neighbor flats (0 disables the cache). */
  private onionCacheFrames = 10;
  /** Cached ghost resolution multiplier (0.1..1). */
  private onionResolutionScale = 1;

  /** Tune the onion flat cache (resolution multiplier 0.1..1, frame cap 0..1000). */
  setOnionCache(resolutionScale: number, cacheFrames: number): void {
    const scale = Number.isFinite(resolutionScale) && resolutionScale > 0 ? Math.min(1, resolutionScale) : 1;
    this.onionResolutionScale = Math.max(0.1, scale);
    this.onionCacheFrames = Number.isFinite(cacheFrames) ? Math.min(1000, Math.max(0, Math.floor(cacheFrames))) : 10;
    while (this.onionFlatCache.size > this.onionCacheFrames) {
      const oldest = this.onionFlatCache.keys().next();
      if (oldest.done) {
        break;
      }
      this.onionFlatCache.delete(oldest.value);
    }
    this.refreshOnionSkins();
    this.render();
  }

  /** Onion ghost visibility for tests and the matrix toggle. */
  onionGhostVisible(which: "past" | "future"): boolean {
    const plane = this.onionPlanes[which === "past" ? 0 : 1];
    return plane !== undefined && plane.mesh.visible;
  }

  /** Flatten composites performed by refreshOnionSkins (test hook for the empty-frame early-out). */
  private onionFlattenCount = 0;

  /** Test hook: how many neighbor flatten composites the onion rebuild ran. */
  getOnionFlattenCount(): number {
    return this.onionFlattenCount;
  }

  /**
   * True when any layer cell at `frame` holds content that could paint
   * (texture, text, vector, 3D or tilemap — all rasterize in the flatten).
   * Map lookups only, no allocation: keeps empty frame switches instant.
   */
  private frameMayHavePixels(frame: number): boolean {
    for (const layer of this.layers) {
      const contentId = this.cells.get(animationCellKey(layer.id, frame));
      if (contentId === undefined) {
        continue;
      }
      const content = this.contents.get(contentId);
      if (content === undefined) {
        continue;
      }
      if (
        content.textureId !== null ||
        content.textId !== null ||
        content.svgId !== null ||
        content.model3dId !== null ||
        content.tilemapId !== null
      ) {
        return true;
      }
    }
    return false;
  }

  /**
   * Flat-cache key for a neighbor frame: byte changes ride on
   * pixelsVersion (trusted by the raster caches already); structural and
   * content-assignment changes ride on the per-layer snapshot (order,
   * visibility, opacity, blend, exact transform, parent, mask flag and
   * every content id slot). Cheap string build, no pixel reads.
   */
  private onionFlatCacheKey(frame: number, width: number, height: number, scale: number): string {
    const parts: Array<string | number> = [frame, width, height, scale, this.pixelsVersion];
    for (const layer of this.layers) {
      const t = layer.transform;
      let content = "";
      const contentId = this.cells.get(animationCellKey(layer.id, frame));
      if (contentId !== undefined) {
        const entry = this.contents.get(contentId);
        if (entry !== undefined) {
          content = `${entry.textureId ?? ""}|${entry.textId ?? ""}|${entry.svgId ?? ""}|${entry.model3dId ?? ""}|${entry.tilemapId ?? ""}`;
        }
      }
      parts.push(
        layer.id,
        layer.visible ? 1 : 0,
        layer.opacity,
        layer.blend,
        layer.parentId ?? "",
        layer.isMask ? 1 : 0,
        t.x,
        t.y,
        t.rotation,
        t.flipX ? 1 : 0,
        t.flipY ? 1 : 0,
        t.scaleX,
        t.scaleY,
        t.skewX,
        t.skewY,
        t.rotationX,
        t.rotationY,
        content,
      );
    }
    return parts.join(";");
  }

  /**
   * Raw flattened neighbor frame, served from the LRU flat-cache when the
   * key matches (counts only real composites for the test hook). Cached
   * flats are downscaled to the ghost resolution.
   */
  private onionCachedFlat(
    frame: number,
    width: number,
    height: number,
    inputs: GnumarusFlattenLayerInput[],
  ): { flat: Uint8ClampedArray; width: number; height: number } {
    const scale = this.clampedOnionScale();
    const cacheWidth = Math.max(1, Math.floor(width * scale));
    const cacheHeight = Math.max(1, Math.floor(height * scale));
    if (this.onionCacheFrames >= 1) {
      const key = this.onionFlatCacheKey(frame, width, height, scale);
      const hit = this.onionFlatCache.get(key);
      if (hit !== undefined && hit.width === cacheWidth && hit.height === cacheHeight) {
        this.onionFlatCache.delete(key);
        this.onionFlatCache.set(key, hit);
        return hit;
      }
    }
    const full = compositeFinalImage(width, height, inputs);
    this.onionFlattenCount += 1;
    const scaled = downscalePixelBufferNearest(full, width, height, scale);
    const entry = {
      flat: scaled.buffer,
      width: scaled.width,
      height: scaled.height,
    };
    if (this.onionCacheFrames >= 1) {
      const storeKey = this.onionFlatCacheKey(frame, width, height, scale);
      while (this.onionFlatCache.size >= this.onionCacheFrames) {
        const oldest = this.onionFlatCache.keys().next();
        if (oldest.done) {
          break;
        }
        this.onionFlatCache.delete(oldest.value);
      }
      this.onionFlatCache.set(storeKey, entry);
    }
    return entry;
  }

  /** Ghost resolution multiplier, hardened to 0.1..1 even if set directly. */
  private clampedOnionScale(): number {
    const scale = this.onionResolutionScale;
    if (!Number.isFinite(scale) || scale <= 0) {
      return 1;
    }
    return Math.min(1, Math.max(0.1, scale));
  }

  /**
   * Rebuild the onion ghost textures from neighbor frames (past blue,
   * future red like Pixelorama; white when tinting is off). Each side bakes
   * up to N frames with 0.6/i alpha falloff, near frames first so farther
   * frames land on top. Hidden when disabled or friendless.
   */
  refreshOnionSkins(): void {
    const width = Math.max(1, Math.floor(this.imageWidth));
    const height = Math.max(1, Math.floor(this.imageHeight));
    const sides: Array<{ index: 0 | 1; direction: -1 | 1; rate: number; tint: { r: number; g: number; b: number } }> = [
      { index: 0, direction: -1, rate: this.onionPast, tint: this.onionTint ? { r: 0, g: 0, b: 1 } : { r: 1, g: 1, b: 1 } },
      { index: 1, direction: 1, rate: this.onionFuture, tint: this.onionTint ? { r: 1, g: 0, b: 0 } : { r: 1, g: 1, b: 1 } },
    ];
    for (const side of sides) {
      const slot = this.onionPlanes[side.index];
      if (slot === undefined) {
        continue;
      }
      if (!this.onionEnabled || side.rate < 1 || this.frameCount < 2) {
        slot.mesh.visible = false;
        continue;
      }
      // Empty neighbor frames cannot paint: skip the whole side before
      // allocating anything so frame switches stay instant on blank films.
      let anyContent = false;
      for (let i = 1; i <= side.rate; i += 1) {
        const neighbor = this.currentFrame + side.direction * i;
        if (neighbor < 0 || neighbor >= this.frameCount) {
          continue;
        }
        if (this.frameMayHavePixels(neighbor)) {
          anyContent = true;
          break;
        }
      }
      if (!anyContent) {
        slot.mesh.visible = false;
        continue;
      }
      // Ghosts render at the cache resolution and upscale on the plane.
      const cacheWidth = Math.max(1, Math.floor(width * this.clampedOnionScale()));
      const cacheHeight = Math.max(1, Math.floor(height * this.clampedOnionScale()));
      // Persistent per-side scratch: no per-switch allocation and no copy
      // into the live texture — the update path paints the backing array.
      let ghost = slot.scratch;
      if (ghost === null || ghost.length !== cacheWidth * cacheHeight * 4) {
        ghost = new Uint8ClampedArray(cacheWidth * cacheHeight * 4);
        slot.scratch = ghost;
      } else {
        ghost.fill(0);
      }
      let painted = false;
      for (let i = 1; i <= side.rate; i += 1) {
        const frame = this.currentFrame + side.direction * i;
        if (frame < 0 || frame >= this.frameCount) {
          continue;
        }
        if (!this.frameMayHavePixels(frame)) {
          continue;
        }
        const inputs = this.getFrameFlattenInputs(frame);
        if (inputs === null) {
          continue;
        }
        const cached = this.onionCachedFlat(frame, width, height, inputs);
        const flat = cached.flat;
        const alpha = 0.6 / i;
        for (let p = 0; p < cacheWidth * cacheHeight; p += 1) {
          const a = (flat[p * 4 + 3] as number) / 255;
          if (!(a > 0)) {
            continue;
          }
          const weight = a * alpha;
          const o = p * 4;
          const nr = Math.round((flat[o] as number) * side.tint.r);
          const ng = Math.round((flat[o + 1] as number) * side.tint.g);
          const nb = Math.round((flat[o + 2] as number) * side.tint.b);
          const prev = 1 - weight;
          ghost[o] = Math.round((ghost[o] as number) * prev + nr * weight);
          ghost[o + 1] = Math.round((ghost[o + 1] as number) * prev + ng * weight);
          ghost[o + 2] = Math.round((ghost[o + 2] as number) * prev + nb * weight);
          ghost[o + 3] = Math.round((ghost[o + 3] as number) * prev + 255 * weight);
          painted = true;
        }
      }
      if (!painted) {
        slot.mesh.visible = false;
        continue;
      }
      const current = slot.texture;
      if (current === null || current.image.width !== cacheWidth || current.image.height !== cacheHeight) {
        current?.dispose();
        const texture = new THREE.DataTexture(ghost, cacheWidth, cacheHeight);
        texture.magFilter = THREE.NearestFilter;
        texture.minFilter = THREE.NearestFilter;
        texture.generateMipmaps = false;
        texture.flipY = true;
        texture.needsUpdate = true;
        slot.texture = texture;
        const material = slot.mesh.material as THREE.ShaderMaterial;
        material.uniforms["uMap"]!.value = texture;
      } else if (current.image.data !== ghost) {
        // Backing array replaced out from under the texture: copy instead.
        (current.image.data as Uint8ClampedArray).set(ghost);
        current.needsUpdate = true;
      } else {
        // Painted straight into the live backing array: just re-upload.
        current.needsUpdate = true;
      }
      slot.mesh.renderOrder = 900 + side.index;
      slot.mesh.visible = true;
    }
    this.syncOnionPlanes();
  }

  /** Reposition the onion ghost planes for the current view transform. */
  private syncOnionPlanes(): void {
    const width = Math.max(1, Math.floor(this.imageWidth));
    const height = Math.max(1, Math.floor(this.imageHeight));
    for (const slot of this.onionPlanes) {
      this.writePlaneMatrix(slot.mesh, width, height, { ...IDENTITY_LAYER_TRANSFORM }, 0);
    }
  }

  /** Client bounding box of a visible onion ghost plane for tests. */
  getOnionGhostBox(which: "past" | "future"): { x: number; y: number; width: number; height: number } | null {
    const plane = this.onionPlanes[which === "past" ? 0 : 1];
    if (plane === undefined || !plane.mesh.visible) {
      return null;
    }
    const rect = this.container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    const e = plane.mesh.matrix.elements;
    const toClient = (u: number, v: number): { x: number; y: number } => {
      const worldX = (e[12] ?? 0) + u * (e[0] ?? 0) + v * (e[4] ?? 0);
      const worldY = (e[13] ?? 0) + u * (e[1] ?? 0) + v * (e[5] ?? 0);
      return { x: worldX + rect.width / 2, y: rect.height / 2 - worldY };
    };
    const corners = [toClient(0, 0), toClient(1, 0), toClient(0, 1), toClient(1, 1)];
    const xs = corners.map((corner) => corner.x);
    const ys = corners.map((corner) => corner.y);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    return {
      x: minX,
      y: minY,
      width: Math.max(...xs) - minX,
      height: Math.max(...ys) - minY,
    };
  }

  setGradientDither(enabled: boolean): boolean {
    const next = enabled === true;
    if (next === this.gradientDither) {
      return false;
    }
    this.gradientDither = next;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /** Live shape drag state (for the options bar and tests). */
  getShapeDrag(): { tool: string; x0: number; y0: number; x1: number; y1: number } | null {
    return this.shapeDrag === null ? null : { ...this.shapeDrag };
  }

  /** Live polygon vertices (for the options bar and tests). */
  getShapePolygon(): Array<{ x: number; y: number }> | null {
    return this.shapePolygon === null ? null : this.shapePolygon.map((point) => ({ ...point }));
  }

  /** Current curve phase for tests and UI. */
  getCurvePhase(): "idle" | "dragging" | "awaitC1" | "awaitC2" {
    return this.curvePhase;
  }

  cancelCurve(): boolean {
    if (this.curvePhase === "idle") {
      return false;
    }
    this.curvePhase = "idle";
    this.curveP0 = null;
    this.curveP3 = null;
    this.curveC1 = null;
    this.curveDragCurrent = null;
    this.updatePreviews();
    return true;
  }

  /** Map a client point to continuous layer image coordinates (unbounded, may be fractional). */
  private clientToLayerImageFloat(clientX: number, clientY: number): { x: number; y: number } | null {
    const layer = this.activeLayer();
    if (layer === null || layer.width < 1 || layer.height < 1) {
      return null;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    const project = screenToProject(
      clientX,
      clientY,
      { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      this.viewTransform(),
    );
    if (project === null) {
      return null;
    }
    const transform = layer.transform;
    const mapped = projectToLayerImageFloat(project.x, project.y, layer.width, layer.height, transform);
    if (mapped === null) {
      return null;
    }
    return { x: mapped.x, y: mapped.y };
  }

  private resetCurveState(): void {
    this.curvePhase = "idle";
    this.curveP0 = null;
    this.curveP3 = null;
    this.curveC1 = null;
    this.curveDragCurrent = null;
  }

  /**
   * Repaint a texture from a base snapshot plus a coverage mask in one
   * uniform pass (non-accumulating strokes). The mask holds union coverage,
   * so overlapping dab regions are applied exactly once.
   *
   * With `dirty`, only that bounding box is restored from the base and
   * repainted (idea from Krita's fixed-size dab device + dstDabRect): a
   * 512px dab repaints ~0.3M px instead of the full 2M of a 1920x1080
   * layer. Without it (wrap-around scatters pixels everywhere) the full
   * layer is repainted as before.
   */
  private repaintFromMask(
    tex: GnumarusPaintTarget,
    base: Uint8ClampedArray,
    mask: Uint8Array,
    locked: GnumarusChannelLock,
    color: GnumarusRgba,
    dirty?: GnumarusDabDirtyRect | null,
  ): void {
    if (dirty === undefined || dirty === null || this.wrapMode !== "off") {
      tex.buffer.set(base);
      applyCoverageMask(tex.buffer, mask, tex.width, tex.height, color, this.blendMode, locked);
      return;
    }
    const x0 = Math.max(0, dirty.left);
    const y0 = Math.max(0, dirty.top);
    const x1 = Math.min(tex.width - 1, dirty.right - 1);
    const y1 = Math.min(tex.height - 1, dirty.bottom - 1);
    if (x1 < x0 || y1 < y0) {
      return;
    }
    const rowBytes = (x1 - x0 + 1) * 4;
    for (let y = y0; y <= y1; y += 1) {
      const at = (y * tex.width + x0) * 4;
      tex.buffer.set(base.subarray(at, at + rowBytes), at);
    }
    applyCoverageMask(tex.buffer, mask, tex.width, tex.height, color, this.blendMode, locked, {
      left: x0,
      top: y0,
      width: x1 - x0 + 1,
      height: y1 - y0 + 1,
    });
  }

  /**
   * Repaint the dirty region from the stroke-start snapshot through the
   * palette remap (shading). Like repaintFromMask, the buffer is restored
   * from base first so repaints stay idempotent across segments and mirrors.
   */
  private repaintShadeFromMask(
    tex: GnumarusPaintTarget,
    base: Uint8ClampedArray,
    mask: Uint8Array,
    locked: GnumarusChannelLock,
    dirty?: GnumarusDabDirtyRect | null,
  ): void {
    if (dirty === undefined || dirty === null || this.wrapMode !== "off") {
      tex.buffer.set(base);
      applyShadeMask(tex.buffer, base, mask, tex.width, tex.height, this.shadingPalette, locked, this.blendMode, undefined, this.shadeDirection);
      return;
    }
    const x0 = Math.max(0, dirty.left);
    const y0 = Math.max(0, dirty.top);
    const x1 = Math.min(tex.width - 1, dirty.right - 1);
    const y1 = Math.min(tex.height - 1, dirty.bottom - 1);
    if (x1 < x0 || y1 < y0) {
      return;
    }
    const rowBytes = (x1 - x0 + 1) * 4;
    for (let y = y0; y <= y1; y += 1) {
      const at = (y * tex.width + x0) * 4;
      tex.buffer.set(base.subarray(at, at + rowBytes), at);
    }
    applyShadeMask(tex.buffer, base, mask, tex.width, tex.height, this.shadingPalette, locked, this.blendMode, {
      left: x0,
      top: y0,
      width: x1 - x0 + 1,
      height: y1 - y0 + 1,
    }, this.shadeDirection);
  }

  /** Merge one dab bbox into a dirty union (null starts the box). */
  /** Half-extent of one dab for dirty-rect tracking: a rotated square tip
   * reaches its diagonal, while line tips always fit the tip box. */
  private dabReach(size: number): number {
    const rounded = Math.round(size);
    if (this.brushShape !== "square" || this.brushAngle === 0) {
      return (this.brushAntialias ? size : rounded) / 2 + 1;
    }
    const radians = (Math.abs(this.brushAngle) * Math.PI) / 180;
    return Math.ceil(((rounded - 1) / 2) * (Math.abs(Math.cos(radians)) + Math.abs(Math.sin(radians)))) + 1;
  }

  private unionDabDirty(
    acc: GnumarusDabDirtyRect | null,
    centerX: number,
    centerY: number,
    radius: number,
  ): GnumarusDabDirtyRect {
    const reach = Math.ceil(radius) + 1;
    const box: GnumarusDabDirtyRect = {
      left: Math.floor(centerX - reach),
      top: Math.floor(centerY - reach),
      right: Math.ceil(centerX + reach) + 1,
      bottom: Math.ceil(centerY + reach) + 1,
    };
    if (acc === null) {
      return box;
    }
    return {
      left: Math.min(acc.left, box.left),
      top: Math.min(acc.top, box.top),
      right: Math.max(acc.right, box.right),
      bottom: Math.max(acc.bottom, box.bottom),
    };
  }

  /**
   * Stamp one paint-mode dab at an absolute position with the current stroke
   * dynamics (fuzzy jitter, flow, speed fade, grain, dual tip, rotation).
   * Shared by spaced segments and timed airbrush ticks.
   *
   * When `batch` is provided (non-accumulating segment batching), the mask
   * is stamped and the dab bbox merged into `batch.dirty` without repainting;
   * the caller repaints once for the whole segment.
   */
  private stampPaintDabAt(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x: number,
    y: number,
    angle: number,
    batch?: { dirty: GnumarusDabDirtyRect | null },
    gate: GnumarusPixelWriteGate | undefined = undefined,
  ): void {
    const size = this.pressureBrushSize();
    const color = this.pressureBrushColor();
    const tipAngle = this.tipAngleMode === "direction" ? angle : 0;
    const flowGain = paintSpeedFlowGain(this.strokeVelocity, this.speedFadeAmount);
    const jitter: GnumarusPaintDabJitter = {
      fuzzy: this.paintFuzzy,
      seed: this.paintSeed,
      dabIndex: this.strokeDabIndex,
      grainStrength: this.paintGrainStrength,
      grainScale: this.paintGrainScale,
      grainSeed: this.paintSeed,
    };
    const offset = paintDabFuzzyOffset(jitter, size);
    const dabSize = paintDabFuzzySize(jitter, size);
    const dabAlpha = this.brushFlow * paintDabFuzzyAlpha(jitter) * flowGain;
    if (!pixelSprayAllow(this.paintSeed, this.strokeSalt + this.strokeDabIndex, 0, 0, this.pixelSprayDensity)) {
      // Pixel-spray skips whole soft dabs (per-dab decision); the dab index
      // still advances so the pattern stays deterministic per stroke.
      this.strokeDabIndex += 1;
      return;
    }
    const dual: GnumarusPaintDualTip | null =
      this.paintDualTip === null
        ? null
        : { tip: this.paintDualTip, scale: this.paintDualScale, strength: this.paintDualStrength };
    const smudge: GnumarusPaintSmudge | null =
      this.smudgeRate > 0 ? { rate: this.smudgeRate, wet: this.smudgeWet } : null;
    if (!this.accumulate && this.strokeBase !== null && this.strokeMask !== null) {
      stampPaintDabCoverage(
        this.strokeMask, tex.width, tex.height, x + offset.x, y + offset.y, dabSize,
        this.brushTipKind, this.brushHardness, this.paintTipImage, dabAlpha, jitter, dual, tipAngle,
        this.wrapMode, gate,
      );
      if (batch !== undefined) {
        batch.dirty = this.unionDabDirty(batch.dirty, x + offset.x, y + offset.y, dabSize / 2);
      } else {
        const dirty = this.unionDabDirty(null, x + offset.x, y + offset.y, dabSize / 2);
        this.repaintFromMask(tex, this.strokeBase, this.strokeMask, locked, color, dirty);
      }
    } else {
      paintSoftDab(
        tex.buffer, tex.width, tex.height, x + offset.x, y + offset.y, dabSize,
        this.brushTipKind, this.brushHardness, this.paintTipImage, color, dabAlpha,
        locked, this.blendMode, jitter, dual, tipAngle, smudge, this.wrapMode, gate,
      );
    }
    this.strokeDabIndex += 1;
  }

  /**
   * Paint one paint-mode segment (`soft`/`image` tip kinds) with dab spacing.
   * Accumulating strokes stamp each dab onto the texture; non-accumulating
   * strokes build fractional coverage with max-union semantics and repaint
   * once at the stroke opacity ceiling (one repaint per segment over the
   * dirty union, not one full-layer repaint per dab). Pixel tips never reach here.
   */
  private paintPaintSegment(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): void {
    const size = this.pressureBrushSize();
    const firstSegment = this.strokePaintStart;
    const { positions, carryOut } = strokeDabPositions(
      x0, y0, x1, y1, size, this.brushSpacing, this.strokeDabCarry, this.strokePaintStart,
    );
    this.strokeDabCarry = carryOut;
    this.strokePaintStart = false;
    if (positions.length > 0) {
      const first = positions[0];
      const last = positions[positions.length - 1];
      if (first !== undefined && last !== undefined) {
        const dx = last.x - first.x;
        const dy = last.y - first.y;
        if (dx * dx + dy * dy > 1e-12) {
          const segAngle = Math.atan2(dy, dx);
          this.strokeDabAngle = firstSegment ? segAngle : blendDabAngle(this.strokeDabAngle, segAngle, 0.5);
        }
      }
    }
    const baseAngle = this.strokeDabAngle;
    const batching = !this.accumulate && this.strokeBase !== null && this.strokeMask !== null;
    const gate = this.selectionPaintGate(tex);
    const batch: { dirty: GnumarusDabDirtyRect | null } = { dirty: null };
    const stampOne = (px: number, py: number, angle: number): void => {
      if (batching) {
        this.stampPaintDabAt(tex, locked, px, py, angle, batch, gate);
      } else {
        this.stampPaintDabAt(tex, locked, px, py, angle, undefined, gate);
      }
    };
    for (const dab of positions) {
      stampOne(dab.x, dab.y, baseAngle);
      if (this.symmetryMode !== "off") {
        if (this.symmetryMode === "mirror-x" || this.symmetryMode === "both") {
          const mirrored = this.mirrorDabPoint(dab.x, dab.y, true, false);
          stampOne(mirrored.x, mirrored.y, Math.PI - baseAngle);
        }
        if (this.symmetryMode === "mirror-y" || this.symmetryMode === "both") {
          const mirrored = this.mirrorDabPoint(dab.x, dab.y, false, true);
          stampOne(mirrored.x, mirrored.y, -baseAngle);
        }
        if (this.symmetryMode === "both") {
          const mirrored = this.mirrorDabPoint(dab.x, dab.y, true, true);
          stampOne(mirrored.x, mirrored.y, Math.PI + baseAngle);
        }
      }
    }
    if (batching && batch.dirty !== null && this.strokeBase !== null && this.strokeMask !== null) {
      this.repaintFromMask(tex, this.strokeBase, this.strokeMask, locked, this.pressureBrushColor(), batch.dirty);
    }
  }

  /**
   * Stamp one selection-brush dab at integer layer coords: the whole
   * capture in `stamp` mode, or the tip footprint sampling the capture as
   * a pattern anchored at the copy point (`origin`) or the stroke start
   * (`destination`, latched on the first dab). Flow scales dab alpha.
   */
  private stampSelectionDab(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x: number,
    y: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    const brush = this.selectionBrush;
    if (brush === null) {
      return;
    }
    if (this.selectionBrushMode === "stamp") {
      drawImageStamp(tex.buffer, tex.width, tex.height, x, y, brush, this.brushFlow, locked, this.blendMode, this.wrapMode, gate);
      return;
    }
    const anchor =
      this.selectionBrushMode === "origin"
        ? this.selectionBrushOrigin
        : (this.strokeAnchor ?? { x: Math.round(x), y: Math.round(y) });
    drawImagePatternStamp(
      tex.buffer,
      tex.width,
      tex.height,
      x,
      y,
      this.pressureBrushSize(),
      this.brushShape,
      this.brushAngle,
      brush,
      anchor.x,
      anchor.y,
      this.brushFlow,
      locked,
      this.blendMode,
      this.wrapMode,
      gate,
      this.maxBrushSize,
    );
  }

  /**
   * Paint one integer selection-brush run `from -> to` (Bresenham walk,
   * like the aliased brush path). Latches the stroke-start dab for
   * `destination` patterns on first use.
   */
  private paintSelectionStroke(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    const from = this.snapPaintPoint(tex, x0, y0);
    const to = this.snapPaintPoint(tex, x1, y1);
    x0 = from.x;
    y0 = from.y;
    x1 = to.x;
    y1 = to.y;
    if (this.strokeAnchor === null) {
      this.strokeAnchor = { x: Math.round(x0), y: Math.round(y0) };
    }
    let x = Math.round(x0);
    let y = Math.round(y0);
    const endX = Math.round(x1);
    const endY = Math.round(y1);
    const dx = Math.abs(endX - x);
    const dy = Math.abs(endY - y);
    const sx = x < endX ? 1 : -1;
    const sy = y < endY ? 1 : -1;
    let err = dx - dy;
    for (;;) {
      this.stampSelectionDab(tex, locked, x, y, gate);
      if (x === endX && y === endY) {
        break;
      }
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x += sx;
      }
      if (e2 < dx) {
        err += dx;
        y += sy;
      }
    }
  }

  /**
   * Paint one integer brush run, mirrored across the symmetry axes when a
   * symmetry mode is active and pixel perfect is off (the per-stroke
   * pixel-perfect filter cannot be shared across mirrored runs).
   */
  private paintBrushLine(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): void {
    const from = this.snapPaintPoint(tex, x0, y0);
    const to = this.snapPaintPoint(tex, x1, y1);
    x0 = from.x;
    y0 = from.y;
    x1 = to.x;
    y1 = to.y;
    this.paintBrushLineSingle(tex, locked, x0, y0, x1, y1);
    if (this.symmetryMode === "off" || this.brushPixelPerfectActive()) {
      return;
    }
    for (const mirror of mirrorSegmentEndsOnAxis(
      x0, y0, x1, y1, this.symmetryCenter.x, this.symmetryCenter.y, this.symmetryMode,
    )) {
      this.paintBrushLineSingle(tex, locked, mirror.x0, mirror.y0, mirror.x1, mirror.y1);
    }
  }

  /**
   * Paint one integer brush run `from -> to` (endpoints already quantized).
   * With pixel perfect active (exactly 1px, no AA) each Bresenham candidate
   * passes through the per-stroke filter so the line stays 1px thick:
   * elbows are eaten retroactively (restored from the stroke base snapshot
   * or cleared from the union mask) while crossings/revisits always paint.
   * Otherwise uses the standard brush/accumulate paths.
   */
  private paintBrushLineSingle(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): void {
    const size = this.pressureBrushSize();
    const color = this.pressureBrushColor();
    const gate = this.combinePaintGates(this.pixelArtGate(color), this.selectionPaintGate(tex));
    // Dithered dabs keep full opacity: pressure already thins the pattern.
    const paint = ditherPaintColor(this.color, color, this.brushDither);
    if ((this.tool === "brush" || this.tool === "line" || this.tool === "curve") && this.brushSource === "selection" && this.selectionBrush !== null) {
      this.paintSelectionStroke(tex, locked, x0, y0, x1, y1, gate);
      return;
    }
    if (this.isRetouchShade()) {
      this.paintShadeBrushRun(tex, locked, x0, y0, x1, y1, gate);
      return;
    }
    if (this.isRetouchBlur()) {
      this.paintBlurBrushRun(tex, locked, x0, y0, x1, y1, gate);
      return;
    }
    if (this.isRetouchClone()) {
      this.paintCloneBrushRun(tex, locked, x0, y0, x1, y1, gate);
      return;
    }
    if (this.isRetouchRecolor()) {
      this.paintRecolorBrushRun(tex, locked, x0, y0, x1, y1, gate);
      return;
    }
    if (this.isRetouchJumble()) {
      this.paintJumbleBrushRun(tex, locked, x0, y0, x1, y1, gate);
      return;
    }
    const shade = this.shadeModeActive();
    // Shading always goes through the union mask (repainted from the
    // stroke-start snapshot), so both accumulate settings behave the same.
    const accumulating = this.accumulate && !shade;
    if (this.brushPixelPerfectActive()) {
      const stroke = this.brushPixelPerfectStroke;
      const base = this.strokeBase;
      const mask = this.strokeMask;
      if (!accumulating && base !== null && mask !== null) {
        walkBresenhamLinePixels(x0, y0, x1, y1, (x: number, y: number): void => {
          if (!stroke.add(x, y)) {
            return;
          }
          for (const removed of stroke.drainRemoved()) {
            if (removed.x >= 0 && removed.y >= 0 && removed.x < tex.width && removed.y < tex.height) {
              mask[removed.y * tex.width + removed.x] = 0;
            }
          }
          if (x < 0 || y < 0 || x >= tex.width || y >= tex.height) {
            return;
          }
          if (gate === undefined || gate.allow(x, y)) {
            mask[y * tex.width + x] = 255;
          }
        });
        const dirty: GnumarusDabDirtyRect = {
          left: Math.min(x0, x1) - 1,
          top: Math.min(y0, y1) - 1,
          right: Math.max(x0, x1) + 2,
          bottom: Math.max(y0, y1) + 2,
        };
        if (shade) {
          this.repaintShadeFromMask(tex, base, mask, locked, dirty);
        } else {
          this.repaintFromMask(tex, base, mask, locked, paint, dirty);
        }
        return;
      }
      if (accumulating && base !== null) {
        walkBresenhamLinePixels(x0, y0, x1, y1, (x: number, y: number): void => {
          if (!stroke.add(x, y)) {
            return;
          }
          for (const removed of stroke.drainRemoved()) {
            if (removed.x >= 0 && removed.y >= 0 && removed.x < tex.width && removed.y < tex.height) {
              const at = (removed.y * tex.width + removed.x) * 4;
              tex.buffer[at] = base[at]!;
              tex.buffer[at + 1] = base[at + 1]!;
              tex.buffer[at + 2] = base[at + 2]!;
              tex.buffer[at + 3] = base[at + 3]!;
            }
          }
          setPixel(tex.buffer, tex.width, tex.height, x, y, paint, locked, this.blendMode, undefined, gate);
        });
        return;
      }
    }
    if (this.brushTipKind !== "pixel") {
      this.paintPaintSegment(tex, locked, x0, y0, x1, y1);
      return;
    }
    if (shade && this.strokeBase !== null && this.strokeMask !== null) {
      stampSegmentCoverage(
        this.strokeMask,
        tex.width,
        tex.height,
        x0,
        y0,
        x1,
        y1,
        size,
        this.brushShape,
        this.brushAntialias,
        this.wrapMode,
        this.maxBrushSize,
        gate,
        this.brushAngle,
      );
      const reach = this.dabReach(size);
      const dirty: GnumarusDabDirtyRect = {
        left: Math.floor(Math.min(x0, x1) - reach),
        top: Math.floor(Math.min(y0, y1) - reach),
        right: Math.ceil(Math.max(x0, x1) + reach) + 1,
        bottom: Math.ceil(Math.max(y0, y1) + reach) + 1,
      };
      this.repaintShadeFromMask(tex, this.strokeBase, this.strokeMask, locked, dirty);
      return;
    }
    if (!accumulating && this.strokeBase !== null && this.strokeMask !== null) {
      stampSegmentCoverage(
        this.strokeMask,
        tex.width,
        tex.height,
        x0,
        y0,
        x1,
        y1,
        size,
        this.brushShape,
        this.brushAntialias,
        this.wrapMode,
        this.maxBrushSize,
        gate,
        this.brushAngle,
      );
      const reach = this.dabReach(size);
      const dirty: GnumarusDabDirtyRect = {
        left: Math.floor(Math.min(x0, x1) - reach),
        top: Math.floor(Math.min(y0, y1) - reach),
        right: Math.ceil(Math.max(x0, x1) + reach) + 1,
        bottom: Math.ceil(Math.max(y0, y1) + reach) + 1,
      };
      this.repaintFromMask(tex, this.strokeBase, this.strokeMask, locked, paint, dirty);
      return;
    }
    drawLineSegment(
      tex.buffer,
      tex.width,
      tex.height,
      x0,
      y0,
      x1,
      y1,
      size,
      this.brushShape,
      this.brushAntialias,
      paint,
      locked,
      this.blendMode,
      this.wrapMode,
      this.maxBrushSize,
      gate,
      this.brushAngle,
    );
  }

  /**
   * Push a history entry, keeping floating-selection bookkeeping coherent:
   * evictions shift the recorded cut depth, and a detached (undo-deactivated)
   * floating selection is discarded since its redo chain is gone.
   */
  private pushHistory(entry: GnumarusHistoryEntry): void {
    this.pixelsVersion += 1;
    // Stroke entries paint the active layer's cell: freeze its name now so
    // the history row keeps naming the layer even after later merges,
    // renames or deletions orphan the texture.
    if (entry.type === "stroke" && entry.layerName === undefined) {
      const active = this.activeLayer();
      if (active !== null) {
        entry.layerName = active.name;
      }
    }
    // A materialization with no edit of its own stays out of the stack, but
    // the next real entry carries it underneath so both steps stay undoable.
    const pending = this.pendingContentCreation;
    this.pendingContentCreation = null;
    let evicted = 0;
    if (pending !== null) {
      evicted += this.history.push({ type: "addContent", addContent: pending });
    }
    evicted += this.history.push(entry);
    // Fresh entries are fully in RAM; prune loader state for evicted ones.
    this.pruneHistoryLoaders();
    if (this.floating !== null) {
      this.floating.cutDepth = Math.max(0, this.floating.cutDepth - evicted);
    }
    if (this.floating !== null && !this.floating.active) {
      this.floating = null;
      this.syncFloatingPlane();
      this.updatePreviews();
    }
  }

  /**
   * Push a non-destructive cell transform, coalescing consecutive edits of
   * the same content into one undo step (one drag = one undo). No-op when
   * nothing changed (keeps the redo chain); otherwise mirrors pushHistory
   * bookkeeping (pending creation underneath, eviction shifts cutDepth).
   */
  private pushCellTransformHistory(
    contentId: string,
    before: GnumarusLayerTransform,
    after: GnumarusLayerTransform,
  ): void {
    if (this.applyingHistory) {
      return;
    }
    if (cellTransformsEqual(before, after)) {
      return;
    }
    this.pixelsVersion += 1;
    const pending = this.pendingContentCreation;
    this.pendingContentCreation = null;
    let evicted = 0;
    if (pending !== null) {
      evicted += this.history.push({ type: "addContent", addContent: pending });
    }
    const result = this.history.pushCellTransform(contentId, before, after);
    if (result === null) {
      // No-op after the pending flush above cannot happen (we checked
      // equality first), but restore the pending accounting just in case.
      return;
    }
    evicted += result;
    this.pruneHistoryLoaders();
    if (this.floating !== null) {
      this.floating.cutDepth = Math.max(0, this.floating.cutDepth - evicted);
    }
    if (this.floating !== null && !this.floating.active) {
      this.floating = null;
      this.syncFloatingPlane();
      this.updatePreviews();
    }
  }

  /** Apply one persisted cell transform (undo/redo); false when the content is gone. */
  private applyCellTransformForHistory(contentId: string, transform: GnumarusLayerTransform): boolean {
    const content = this.contents.get(contentId);
    if (content === undefined) {
      return false;
    }
    content.transform = { ...transform };
    this.syncAllLayerRenders();
    this.layoutSceneTransforms();
    this.render();
    this.updatePreviews();
    this.onTransformChanged?.();
    return true;
  }

  /** Start one transform history session (a drag ends as a single undo step). */
  private beginTransformHistorySession(): void {
    if (this.applyingHistory) {
      return;
    }
    const layer = this.activeLayer();
    if (layer === null) {
      return;
    }
    this.transformHistorySession = { layerId: layer.id, frame: this.currentFrame, contentId: null, before: null };
  }

  /** End the open transform session, pushing one entry when anything changed. */
  private endTransformHistorySession(): void {
    const session = this.transformHistorySession;
    this.transformHistorySession = null;
    if (session === null || this.applyingHistory) {
      return;
    }
    if (session.contentId === null || session.before === null) {
      return;
    }
    const content = this.contents.get(session.contentId);
    if (content === undefined) {
      return;
    }
    const after = { ...content.transform };
    if (cellTransformsEqual(session.before, after)) {
      return;
    }
    this.pushCellTransformHistory(session.contentId, session.before, after);
  }

  /** Placement snapshot of one floating selection (history before/after). */
  private static floatingPlacementOf(floating: GnumarusFloatingSelection): GnumarusFloatingPlacement {
    return {
      cx: floating.cx,
      cy: floating.cy,
      rotation: floating.rotation,
      scaleX: floating.scaleX,
      scaleY: floating.scaleY,
      skewX: floating.skewX,
      skewY: floating.skewY,
      rotationX: floating.rotationX,
      rotationY: floating.rotationY,
      flipX: floating.flipX,
      flipY: floating.flipY,
    };
  }

  /**
   * Pixel snapshot of the active floating selection for a commit entry.
   * Callers must capture before mutating the placement (the grow path
   * shifts the center into grown-texture coordinates). Null without an
   * active, already-cut floating selection.
   */
  private floatingCommitSnapshot(): GnumarusFloatingSnapshot | null {
    const floating = this.floating;
    if (floating === null || !floating.active || floating.pendingCut) {
      return null;
    }
    if (floating.width < 1 || floating.height < 1) {
      return null;
    }
    if (floating.buffer.length !== floating.width * floating.height * 4) {
      return null;
    }
    if (floating.mask.length !== floating.width * floating.height) {
      return null;
    }
    const layerName = this.getLayerName(floating.layerId) ?? this.activeLayer()?.name ?? undefined;
    return {
      layerId: floating.layerId,
      frame: floating.frame,
      textureId: floating.textureId,
      cutDepth: floating.cutDepth,
      ...(layerName !== undefined ? { layerName } : {}),
      placement: GnumarusCanvasEngine.floatingPlacementOf(floating),
      initial: { ...floating.initial },
      width: floating.width,
      height: floating.height,
      buffer: floating.buffer.slice(),
      mask: floating.mask.slice(),
    };
  }

  /**
   * Resurrect a committed floating selection (commit-undo). Best-effort:
   * false without the home texture or with corrupt dimensions, leaving
   * the already-restored pixels as the undo result.
   */
  private restoreFloatingFromHistory(snapshot: GnumarusFloatingSnapshot): boolean {
    if (snapshot.width < 1 || snapshot.height < 1) {
      return false;
    }
    if (snapshot.buffer.length !== snapshot.width * snapshot.height * 4) {
      return false;
    }
    if (snapshot.mask.length !== snapshot.width * snapshot.height) {
      return false;
    }
    const tex = this.textures.get(snapshot.textureId);
    if (tex === undefined) {
      return false;
    }
    if (this.getLayerName(snapshot.layerId) === null && this.activeLayer()?.id !== snapshot.layerId) {
      return false;
    }
    this.endFloatingTransformHistorySession();
    this.disposeFloatingPlane();
    const mask = snapshot.mask.slice();
    this.floating = {
      buffer: snapshot.buffer.slice(),
      width: snapshot.width,
      height: snapshot.height,
      mask,
      maskFull: countSelectionMask(mask) === snapshot.width * snapshot.height,
      cx: snapshot.placement.cx,
      cy: snapshot.placement.cy,
      rotation: snapshot.placement.rotation,
      scaleX: snapshot.placement.scaleX,
      scaleY: snapshot.placement.scaleY,
      skewX: snapshot.placement.skewX,
      skewY: snapshot.placement.skewY,
      rotationX: snapshot.placement.rotationX,
      rotationY: snapshot.placement.rotationY,
      flipX: snapshot.placement.flipX,
      flipY: snapshot.placement.flipY,
      initial: { ...snapshot.initial },
      layerId: snapshot.layerId,
      frame: snapshot.frame,
      textureId: snapshot.textureId,
      cutDepth: Math.max(0, Math.min(snapshot.cutDepth, this.history.undoDepth())),
      active: true,
      pendingCut: false,
      selectionKind: null,
    };
    this.syncFloatingPlane();
    this.updatePreviews();
    return true;
  }

  /**
   * Drop the committed floating selection again (commit-redo). Always
   * succeeds: a missing or foreign floating selection simply means there
   * is nothing to clear while the merged pixels still apply.
   */
  private clearFloatingForHistory(snapshot: GnumarusFloatingSnapshot): boolean {
    const floating = this.floating;
    if (
      floating !== null &&
      floating.active &&
      floating.layerId === snapshot.layerId &&
      floating.frame === snapshot.frame
    ) {
      this.endFloatingTransformHistorySession();
      this.floating = null;
      this.disposeFloatingPlane();
      this.syncFloatingPlane();
      this.updatePreviews();
    }
    return true;
  }

  /** Start one floating-transform history session (a drag ends as a single undo step). */
  private beginFloatingTransformHistorySession(): void {
    if (this.applyingHistory) {
      return;
    }
    const floating = this.floating;
    if (floating === null || !floating.active) {
      return;
    }
    this.floatingTransformHistorySession = {
      floating,
      before: GnumarusCanvasEngine.floatingPlacementOf(floating),
    };
  }

  /** End the open floating-transform session, pushing one entry when anything changed. */
  private endFloatingTransformHistorySession(): void {
    const session = this.floatingTransformHistorySession;
    this.floatingTransformHistorySession = null;
    if (session === null || this.applyingHistory) {
      return;
    }
    if (this.floating !== session.floating || !session.floating.active) {
      return;
    }
    const after = GnumarusCanvasEngine.floatingPlacementOf(session.floating);
    if (floatingPlacementsEqual(session.before, after)) {
      return;
    }
    this.pushFloatingTransformHistory(session.floating.layerId, session.floating.frame, session.before, after);
  }

  /**
   * Push a floating-transform history entry, keeping floating-selection
   * bookkeeping coherent like any other entry (pending creation
   * underneath, eviction shifts cutDepth, redo cleared).
   */
  private pushFloatingTransformHistory(
    layerId: string,
    frame: number,
    before: GnumarusFloatingPlacement,
    after: GnumarusFloatingPlacement,
  ): void {
    if (this.applyingHistory) {
      return;
    }
    if (floatingPlacementsEqual(before, after)) {
      return;
    }
    this.pixelsVersion += 1;
    const pending = this.pendingContentCreation;
    this.pendingContentCreation = null;
    let evicted = 0;
    if (pending !== null) {
      evicted += this.history.push({ type: "addContent", addContent: pending });
    }
    const layerName = this.getLayerName(layerId) ?? this.activeLayer()?.name ?? undefined;
    const result = this.history.pushFloatingTransform(layerId, frame, before, after, layerName);
    if (result === null) {
      return;
    }
    evicted += result;
    this.pruneHistoryLoaders();
    if (this.floating !== null) {
      this.floating.cutDepth = Math.max(0, this.floating.cutDepth - evicted);
    }
    if (this.floating !== null && !this.floating.active) {
      this.floating = null;
      this.syncFloatingPlane();
      this.updatePreviews();
    }
  }

  /** Apply one persisted floating transform (undo/redo); false without a matching active floating. */
  private applyFloatingTransformForHistory(
    layerId: string,
    frame: number,
    transform: GnumarusFloatingPlacement,
  ): boolean {
    const floating = this.floating;
    if (floating === null || !floating.active || floating.layerId !== layerId || floating.frame !== frame) {
      return false;
    }
    floating.cx = transform.cx;
    floating.cy = transform.cy;
    floating.rotation = transform.rotation;
    floating.scaleX = transform.scaleX;
    floating.scaleY = transform.scaleY;
    floating.skewX = transform.skewX;
    floating.skewY = transform.skewY;
    floating.rotationX = transform.rotationX;
    floating.rotationY = transform.rotationY;
    floating.flipX = transform.flipX;
    floating.flipY = transform.flipY;
    this.afterFloatingChange();
    return true;
  }

  /** Test hook: active floating placement, or null when no selection is active. */
  getFloatingPlacement(): GnumarusFloatingPlacement | null {
    const floating = this.floating;
    if (floating === null || !floating.active) {
      return null;
    }
    return GnumarusCanvasEngine.floatingPlacementOf(floating);
  }

  /** Whether a floating selection is currently active (committable, movable). */
  hasFloatingSelection(): boolean {
    return this.floating !== null && this.floating.active;
  }

  /** Copy memory for copy-selection / copy-merged (app-local, not the OS clipboard). */
  private clipboard: {
    buffer: Uint8ClampedArray;
    width: number;
    height: number;
    mask: Uint8Array;
    maskFull: boolean;
    originX: number;
    originY: number;
  } | null = null;

  /** Whether copy memory holds something pasteable. */
  hasClipboard(): boolean {
    const clip = this.clipboard;
    return clip !== null && clip.width > 0 && clip.height > 0;
  }

  /**
   * Copy-memory pixels flattened for the OS clipboard (mask applied, so
   * other programs receive the visible shape with transparency). A copy;
   * the caller owns the buffer. Null when memory is empty.
   */
  getClipboardImage(): { buffer: Uint8ClampedArray; width: number; height: number } | null {
    const clip = this.clipboard;
    if (clip === null || clip.width < 1 || clip.height < 1) {
      return null;
    }
    if (clip.buffer.length !== clip.width * clip.height * 4) {
      return null;
    }
    if (!clip.maskFull && clip.mask.length !== clip.width * clip.height) {
      return null;
    }
    const buffer = clip.buffer.slice();
    if (!clip.maskFull) {
      // Feathered/partial masks scale the alpha so other programs get the
      // same soft edge instead of a hard cut.
      for (let index = 0; index < clip.width * clip.height; index += 1) {
        const coverage = clip.mask[index] as number;
        if (coverage !== 255) {
          buffer[index * 4 + 3] = Math.round((buffer[index * 4 + 3] as number) * (coverage / 255));
        }
      }
    }
    return { buffer, width: clip.width, height: clip.height };
  }

  /**
   * Copy the active floating selection (pixels + mask + origin) into
   * memory for a later paste. Read-only: no history entry. False without
   * an active floating selection.
   */
  copyFloatingSelection(): boolean {
    const floating = this.floating;
    if (floating === null || !floating.active) {
      return false;
    }
    if (floating.pendingCut) {
      // Read the pixels straight from the intact home texture: copying
      // leaves the layer and the pending selection untouched.
      const tex = this.textures.get(floating.textureId);
      if (tex === undefined) {
        return false;
      }
      const minX = Math.round(floating.cx - floating.width / 2);
      const minY = Math.round(floating.cy - floating.height / 2);
      if (
        minX < 0 ||
        minY < 0 ||
        minX + floating.width > tex.width ||
        minY + floating.height > tex.height
      ) {
        return false;
      }
      const buffer = new Uint8ClampedArray(floating.width * floating.height * 4);
      for (let row = 0; row < floating.height; row += 1) {
        const from = ((minY + row) * tex.width + minX) * 4;
        buffer.set(tex.buffer.subarray(from, from + floating.width * 4), row * floating.width * 4);
      }
      this.clipboard = {
        buffer,
        width: floating.width,
        height: floating.height,
        mask: floating.mask.slice(),
        maskFull: floating.maskFull,
        originX: minX,
        originY: minY,
      };
      return true;
    }
    this.clipboard = {
      buffer: floating.buffer.slice(),
      width: floating.width,
      height: floating.height,
      mask: floating.mask.slice(),
      maskFull: floating.maskFull,
      originX: Math.round(floating.cx - floating.width / 2),
      originY: Math.round(floating.cy - floating.height / 2),
    };
    return true;
  }

  /**
   * Copy everything visible in the current selection at the current frame
   * into memory: all visible layers composited, cropped to the active
   * floating box (or the full canvas without one). Read-only. False when
   * the frame cannot be flattened or the region is empty.
   */
  copyMergedSelection(): boolean {
    const inputs = this.getFrameFlattenInputs(this.currentFrame);
    if (inputs === null) {
      return false;
    }
    let minX = 0;
    let minY = 0;
    let width = this.imageWidth;
    let height = this.imageHeight;
    const floating = this.floating;
    if (floating !== null && floating.active) {
      minX = Math.max(0, Math.floor(floating.cx - floating.width / 2));
      minY = Math.max(0, Math.floor(floating.cy - floating.height / 2));
      width = Math.min(this.imageWidth - minX, Math.ceil(floating.width));
      height = Math.min(this.imageHeight - minY, Math.ceil(floating.height));
    }
    if (width < 1 || height < 1) {
      return false;
    }
    const flat = compositeFinalImage(this.imageWidth, this.imageHeight, inputs);
    if (floating !== null && this.floatingHomeVisible()) {
      // The floating selection is visualized on top: merge it into the
      // composite with the same placement mapping as a real merge.
      this.mergeFloatingIntoTexture(
        { buffer: flat, width: this.imageWidth, height: this.imageHeight },
        floating,
        this.floatingPlacement(floating),
        minX,
        minY,
        minX + width,
        minY + height,
      );
    }
    const buffer = new Uint8ClampedArray(width * height * 4);
    for (let row = 0; row < height; row += 1) {
      const from = ((minY + row) * this.imageWidth + minX) * 4;
      buffer.set(flat.subarray(from, from + width * 4), row * width * 4);
    }
    this.clipboard = {
      buffer,
      width,
      height,
      mask: new Uint8Array(width * height).fill(255),
      maskFull: true,
      originX: minX,
      originY: minY,
    };
    return true;
  }

  /**
   * Cut the active floating selection into copy memory and discard it: the
   * layer keeps whatever pixels it currently has (the cut-out hole, or the
   * untouched layer for an uncommitted paste). Read-only on the layer, so no
   * history entry. False without an active floating selection.
   */
  cutFloatingSelection(): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const floating = this.floating;
    if (floating === null || !floating.active) {
      return false;
    }
    if (this.denyEditIfLayerNotEditable(floating.layerId)) {
      return false;
    }
    // Cutting needs the texture: materialize the pending hole first.
    if (!this.materializeFloatingCut()) {
      return false;
    }
    if (!this.copyFloatingSelection()) {
      return false;
    }
    this.dropFloating();
    this.render();
    return true;
  }

  /**
   * Paste copy memory as a floating selection in the current cell, at the
   * stored origin (clipped to the layer). Commits any active floating
   * first; materializes the cell when empty. False with empty memory or
   * on cells without a paintable texture (text/vector/3D/tilemap). Merging
   * stays a separate undoable step.
   */
  pasteClipboard(): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const clip = this.clipboard;
    if (clip === null || clip.width < 1 || clip.height < 1) {
      return false;
    }
    const layer = this.activeLayer();
    if (layer === null) {
      return false;
    }
    if (this.denyEditIfLayerNotEditable(layer.id)) {
      return false;
    }
    const ensured = this.ensureCellContent(layer.id, this.currentFrame);
    if (ensured === null) {
      return false;
    }
    this.commitFloating();
    const tex = ensured.texture;
    const minX = Math.max(0, clip.originX);
    const minY = Math.max(0, clip.originY);
    const width = Math.max(0, Math.min(clip.width - (minX - clip.originX), tex.width - minX));
    const height = Math.max(0, Math.min(clip.height - (minY - clip.originY), tex.height - minY));
    if (width < 1 || height < 1) {
      return false;
    }
    const shiftX = minX - clip.originX;
    const shiftY = minY - clip.originY;
    const buffer = new Uint8ClampedArray(width * height * 4);
    const mask = new Uint8Array(width * height);
    for (let row = 0; row < height; row += 1) {
      const from = ((shiftY + row) * clip.width + shiftX) * 4;
      buffer.set(clip.buffer.subarray(from, from + width * 4), row * width * 4);
      const maskFrom = (shiftY + row) * clip.width + shiftX;
      mask.set(clip.mask.subarray(maskFrom, maskFrom + width), row * width);
    }
    this.floating = {
      buffer,
      width,
      height,
      mask,
      maskFull: countSelectionMask(mask) === width * height,
      cx: minX + width / 2,
      cy: minY + height / 2,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      skewX: 0,
      skewY: 0,
      rotationX: 0,
      rotationY: 0,
      flipX: false,
      flipY: false,
      initial: {
        cx: minX + width / 2,
        cy: minY + height / 2,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        skewX: 0,
        skewY: 0,
        rotationX: 0,
        rotationY: 0,
        flipX: false,
        flipY: false,
      },
      layerId: layer.id,
      frame: this.currentFrame,
      textureId: tex.id,
      cutDepth: this.history.undoDepth(),
      active: true,
      pendingCut: false,
      selectionKind: null,
    };
    this.markTextureViewsDirty(tex.id);
    this.syncAllLayerRenders();
    this.syncFloatingPlane();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /**
   * Paste an external image (OS clipboard, Print Screen, other apps) as a
   * floating selection in the current cell, centered and clipped to the
   * layer texture. Full opaque mask; also installs the pasted pixels into
   * copy memory so repeats work through the internal path. False on
   * invalid pixels, locked/derived cells, or empty cells that cannot be
   * materialized. Merging stays a separate undoable step.
   */
  pasteExternalImage(buffer: Uint8ClampedArray, width: number, height: number): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (!(buffer instanceof Uint8ClampedArray)) {
      return false;
    }
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
      return false;
    }
    if (buffer.length !== width * height * 4) {
      return false;
    }
    const layer = this.activeLayer();
    if (layer === null) {
      return false;
    }
    if (this.denyEditIfLayerNotEditable(layer.id)) {
      return false;
    }
    const ensured = this.ensureCellContent(layer.id, this.currentFrame);
    if (ensured === null) {
      return false;
    }
    const tex = ensured.texture;
    const rect = clipCenteredPasteRect(width, height, tex.width, tex.height);
    if (rect === null) {
      return false;
    }
    this.commitFloating();
    const outBuffer = new Uint8ClampedArray(rect.width * rect.height * 4);
    for (let row = 0; row < rect.height; row += 1) {
      const from = ((rect.shiftY + row) * width + rect.shiftX) * 4;
      outBuffer.set(buffer.subarray(from, from + rect.width * 4), row * rect.width * 4);
    }
    const mask = new Uint8Array(rect.width * rect.height).fill(255);
    this.clipboard = {
      buffer: outBuffer.slice(),
      width: rect.width,
      height: rect.height,
      mask: mask.slice(),
      maskFull: true,
      originX: rect.minX,
      originY: rect.minY,
    };
    this.floating = {
      buffer: outBuffer,
      width: rect.width,
      height: rect.height,
      mask,
      maskFull: true,
      cx: rect.minX + rect.width / 2,
      cy: rect.minY + rect.height / 2,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      skewX: 0,
      skewY: 0,
      rotationX: 0,
      rotationY: 0,
      flipX: false,
      flipY: false,
      initial: {
        cx: rect.minX + rect.width / 2,
        cy: rect.minY + rect.height / 2,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        skewX: 0,
        skewY: 0,
        rotationX: 0,
        rotationY: 0,
        flipX: false,
        flipY: false,
      },
      layerId: layer.id,
      frame: this.currentFrame,
      textureId: tex.id,
      cutDepth: this.history.undoDepth(),
      active: true,
      pendingCut: false,
      selectionKind: null,
    };
    this.markTextureViewsDirty(tex.id);
    this.syncAllLayerRenders();
    this.syncFloatingPlane();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    this.updatePreviews();
    return true;
  }
  private floatingPlacement(floating: GnumarusFloatingSelection): GnumarusSelectionPlacement {
    return {
      cx: floating.cx,
      cy: floating.cy,
      rotation: floating.rotation,
      scaleX: floating.scaleX,
      scaleY: floating.scaleY,
      skewX: floating.skewX,
      skewY: floating.skewY,
      rotationX: floating.rotationX,
      rotationY: floating.rotationY,
      flipX: floating.flipX,
      flipY: floating.flipY,
      width: floating.width,
      height: floating.height,
    };
  }

  /** Floating selection bbox in home texture pixels, or null when inactive. */
  getFloatingRect(): { x: number; y: number; width: number; height: number } | null {
    const floating = this.floating;
    if (floating === null || !floating.active) {
      return null;
    }
    const box = selectionCornerBox(this.floatingPlacement(floating));
    const x = Math.floor(box.minX);
    const y = Math.floor(box.minY);
    return { x, y, width: Math.ceil(box.maxX) - x, height: Math.ceil(box.maxY) - y };
  }

  /**
   * Floating selection content for tests: layer-space box plus the number
   * of selected (masked) pixels. Null when no selection is active.
   */
  getFloatingSelection(): { x: number; y: number; width: number; height: number; selected: number } | null {
    const floating = this.floating;
    if (floating === null || !floating.active) {
      return null;
    }
    return {
      x: Math.floor(floating.cx - floating.width / 2),
      y: Math.floor(floating.cy - floating.height / 2),
      width: floating.width,
      height: floating.height,
      selected: countSelectionMask(floating.mask),
    };
  }

  /** Floating transform params, or null when no selection is active. */
  getFloatingTransform(): {
    cx: number;
    cy: number;
    rotation: number;
    scaleX: number;
    scaleY: number;
    skewX: number;
    skewY: number;
    rotationX: number;
    rotationY: number;
    flipX: boolean;
    flipY: boolean;
    width: number;
    height: number;
  } | null {
    const floating = this.floating;
    if (floating === null || !floating.active) {
      return null;
    }
    return {
      cx: floating.cx,
      cy: floating.cy,
      rotation: floating.rotation,
      scaleX: floating.scaleX,
      scaleY: floating.scaleY,
      skewX: floating.skewX,
      skewY: floating.skewY,
      rotationX: floating.rotationX,
      rotationY: floating.rotationY,
      flipX: floating.flipX,
      flipY: floating.flipY,
      width: floating.width,
      height: floating.height,
    };
  }

  /**
   * Reset only the rotations (spin + tilts) of the floating selection,
   * keeping position, scale, skew and mirrors. Used by the center handle
   * of the destructive 3D rotation tool.
   */
  resetFloatingRotations(): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const floating = this.floating;
    if (floating === null || !floating.active) {
      return false;
    }
    const before = GnumarusCanvasEngine.floatingPlacementOf(floating);
    floating.rotation = 0;
    floating.rotationX = 0;
    floating.rotationY = 0;
    this.pushFloatingTransformHistory(floating.layerId, floating.frame, before, GnumarusCanvasEngine.floatingPlacementOf(floating));
    this.syncFloatingPlane();
    this.render();
    this.updatePreviews();
    return true;
  }

  /**
   * Reset the floating transform to the as-cut snapshot (position included).
   * One undoable history step (no-op when already at the snapshot).
   */
  resetFloatingTransform(): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const floating = this.floating;
    if (floating === null || !floating.active) {
      return false;
    }
    const before = GnumarusCanvasEngine.floatingPlacementOf(floating);
    floating.cx = floating.initial.cx;
    floating.cy = floating.initial.cy;
    floating.rotation = floating.initial.rotation;
    floating.scaleX = floating.initial.scaleX;
    floating.scaleY = floating.initial.scaleY;
    floating.skewX = floating.initial.skewX;
    floating.skewY = floating.initial.skewY;
    floating.flipX = floating.initial.flipX;
    floating.flipY = floating.initial.flipY;
    this.pushFloatingTransformHistory(floating.layerId, floating.frame, before, GnumarusCanvasEngine.floatingPlacementOf(floating));
    this.syncFloatingPlane();
    this.render();
    this.updatePreviews();
    return true;
  }

  /** Refresh plane, canvas and overlay after a floating placement change. */
  private afterFloatingChange(): void {
    this.syncFloatingPlane();
    this.render();
    this.updatePreviews();
  }

  /**
   * Coalesced pointer events for a move (idea from Krita's freehand
   * helper, which interpolates through every tablet sample instead of
   * just the last one): when the main thread blocks on a big dab, the
   * browser coalesces intermediate moves; painting only the endpoints
   * turns a fast "C" into a straight line. Walking every coalesced
   * sample preserves the curvature.
   */
  private brushCoalescedEvents(event: PointerEvent): PointerEvent[] {
    try {
      const get = event.getCoalescedEvents;
      if (typeof get !== "function") {
        return [event];
      }
      const list = get.call(event);
      if (list.length === 0) {
        return [event];
      }
      const last = list[list.length - 1];
      if (last !== undefined && (last.clientX !== event.clientX || last.clientY !== event.clientY)) {
        return [...list, event];
      }
      return list;
    } catch {
      return [event];
    }
  }

  /**
   * Map a client point to floating-local buffer coords (unbounded floats).
   * Null when no selection is active, home is hidden, or degenerate.
   */
  private clientToSelectionLocal(clientX: number, clientY: number): { x: number; y: number } | null {
    const floating = this.floating;
    if (floating === null || !floating.active || !this.floatingHomeVisible()) {
      return null;
    }
    const cursor = this.clientToLayerImageFloat(clientX, clientY);
    if (cursor === null) {
      return null;
    }
    return inverseSelectionPoint(this.floatingPlacement(floating), cursor.x, cursor.y);
  }

  /** Screen-space anchor layout in container-local pixels, or null. */
  private selectionHandleLayout(): Array<{
    id: GnumarusSelectionHandleId;
    kind: "resize" | "rotate" | "skew" | "flip" | "center";
    x: number;
    y: number;
    angle: number;
  }> | null {
    const floating = this.floating;
    if (floating === null || !floating.active || !this.floatingHomeVisible()) {
      return null;
    }
    const layer = this.activeLayer();
    if (layer === null) {
      return null;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    const placement = this.floatingPlacement(floating);
    const local: GnumarusRect = { left: 0, top: 0, width: rect.width, height: rect.height };
    const view = this.viewTransform();
    const toLocal = (bufferX: number, bufferY: number): { x: number; y: number } => {
      const home = forwardSelectionPoint(placement, bufferX, bufferY);
      const project = layerImageToProject(home.x, home.y, layer.width, layer.height, layer.transform);
      const client = projectToScreen(project.x, project.y, local, view);
      return { x: client.x, y: client.y };
    };
    const halfW = floating.width / 2;
    const halfH = floating.height / 2;
    const center = toLocal(halfW, halfH);
    const corners: Array<{ id: GnumarusSelectionHandleId; bx: number; by: number }> = [
      { id: "resize-nw", bx: 0, by: 0 },
      { id: "resize-ne", bx: floating.width, by: 0 },
      { id: "resize-se", bx: floating.width, by: floating.height },
      { id: "resize-sw", bx: 0, by: floating.height },
    ];
    const edges: Array<{ id: GnumarusSelectionHandleId; bx: number; by: number }> = [
      { id: "resize-n", bx: halfW, by: 0 },
      { id: "resize-s", bx: halfW, by: floating.height },
      { id: "resize-e", bx: floating.width, by: halfH },
      { id: "resize-w", bx: 0, by: halfH },
    ];
    return this.placeBoxHandles(
      center,
      corners.map((corner) => ({ id: corner.id, point: toLocal(corner.bx, corner.by) })),
      edges.map((edge) => ({ id: edge.id, point: toLocal(edge.bx, edge.by) })),
    );
  }

  /**
   * Build the shared anchor set (resize rects, offset rotate arcs, outer
   * skew arrows, center reset ring with its flip-arrow satellites) from
   * screen-space box corners, edge midpoints and center. Used identically
   * by the destructive selection and the non-destructive layer overlays.
   */
  private placeBoxHandles(
    center: { x: number; y: number },
    corners: Array<{ id: GnumarusSelectionHandleId; point: { x: number; y: number } }>,
    edges: Array<{ id: GnumarusSelectionHandleId; point: { x: number; y: number } }>,
  ): Array<{
    id: GnumarusSelectionHandleId;
    kind: "resize" | "rotate" | "skew" | "flip" | "center";
    x: number;
    y: number;
    angle: number;
  }> {
    const handles: Array<{
      id: GnumarusSelectionHandleId;
      kind: "resize" | "rotate" | "skew" | "flip" | "center";
      x: number;
      y: number;
      angle: number;
    }> = [];
    const outward = (point: { x: number; y: number }): { nx: number; ny: number } => {
      const dx = point.x - center.x;
      const dy = point.y - center.y;
      const length = Math.sqrt(dx * dx + dy * dy);
      if (length > 1e-6) {
        return { nx: dx / length, ny: dy / length };
      }
      return { nx: 0, ny: -1 };
    };
    for (const corner of corners) {
      handles.push({ id: corner.id, kind: "resize", x: corner.point.x, y: corner.point.y, angle: 0 });
      const { nx, ny } = outward(corner.point);
      handles.push({
        id: corner.id.replace("resize-", "rotate-") as GnumarusSelectionHandleId,
        kind: "rotate",
        x: corner.point.x + nx * 20,
        y: corner.point.y + ny * 20,
        angle: (Math.atan2(ny, nx) * 180) / Math.PI - 225,
      });
    }
    for (const edge of edges) {
      handles.push({ id: edge.id, kind: "resize", x: edge.point.x, y: edge.point.y, angle: 0 });
      const { nx, ny } = outward(edge.point);
      const vertical = edge.id === "resize-e" || edge.id === "resize-w";
      handles.push({
        id: edge.id.replace("resize-", "skew-") as GnumarusSelectionHandleId,
        kind: "skew",
        x: edge.point.x + nx * 34,
        y: edge.point.y + ny * 34,
        angle: vertical ? 90 : 0,
      });
    }
    handles.push({ id: "center", kind: "center", x: center.x, y: center.y, angle: 0 });
    // Flip anchors ring the center handle: flip-n/s above/below toggle the
    // horizontal mirror (flipX), flip-e/w left/right toggle flipY. Fixed
    // screen offset along the box axes so they track rotation.
    const flipSpots: Array<{ id: GnumarusSelectionHandleId; edgeId: GnumarusSelectionHandleId; vertical: boolean }> = [
      { id: "flip-n", edgeId: "resize-n", vertical: false },
      { id: "flip-s", edgeId: "resize-s", vertical: false },
      { id: "flip-e", edgeId: "resize-e", vertical: true },
      { id: "flip-w", edgeId: "resize-w", vertical: true },
    ];
    for (const spot of flipSpots) {
      const edge = handles.find((handle) => handle.id === spot.edgeId);
      if (edge === undefined) {
        continue;
      }
      const { nx, ny } = outward({ x: edge.x, y: edge.y });
      handles.push({
        id: spot.id,
        kind: "flip",
        x: center.x + nx * 26,
        y: center.y + ny * 26,
        angle: spot.vertical ? 90 : 0,
      });
    }
    return handles;
  }

  /** Hit-test selection anchors by priority (rotate, skew, flip, resize, center). */
  private selectionHitTest(
    clientX: number,
    clientY: number,
  ): { kind: "rotate" | "skew" | "flip" | "resize" | "center"; id: GnumarusSelectionHandleId } | null {
    const layout = this.selectionHandleLayout();
    if (layout === null) {
      return null;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const radiusSquared = 12 * 12;
    for (const kind of ["rotate", "skew", "flip", "resize", "center"] as const) {
      for (const handle of layout) {
        if (handle.kind !== kind) {
          continue;
        }
        const dx = handle.x - mx;
        const dy = handle.y - my;
        if (dx * dx + dy * dy <= radiusSquared) {
          return { kind, id: handle.id };
        }
      }
    }
    return null;
  }

  /** Test hook: anchor layout in container-local pixels (destructure only). */
  getSelectionHandles(): Array<{ id: string; x: number; y: number }> {
    if (this.tool === "transform3d" || this.tool === "destransform3d") {
      const frame = this.rot3DFrameFor(this.tool === "transform3d" ? "layer" : "floating");
      if (frame === null) {
        return [];
      }
      return [
        ...this.rot3DHandlePositions(frame).map((handle) => ({ id: handle.id, x: handle.x, y: handle.y })),
        { id: "center", x: frame.center.x, y: frame.center.y },
      ];
    }
    const layout =
      this.tool === "destransform"
        ? this.selectionHandleLayout()
        : this.tool === "transform"
          ? this.layerHandleLayout()
          : null;
    return (layout ?? []).map((handle) => ({ id: handle.id, x: handle.x, y: handle.y }));
  }

  /** Start a resize/rotate/skew/flip/center gesture from a hit anchor. */
  private beginSelectionGesture(
    hit: { kind: "rotate" | "skew" | "flip" | "resize" | "center"; id: GnumarusSelectionHandleId },
    event: PointerEvent,
  ): boolean {
    const floating = this.floating;
    if (floating === null || !floating.active) {
      return false;
    }
    if (!this.materializeFloatingCut()) {
      return false;
    }
    const cursor = this.clientToLayerImageFloat(event.clientX, event.clientY);
    if (cursor === null) {
      return false;
    }
    if (hit.kind === "center") {
      this.centerTap = {
        startClientX: event.clientX,
        startClientY: event.clientY,
        grabDX: cursor.x - floating.cx,
        grabDY: cursor.y - floating.cy,
      };
      return true;
    }
    if (hit.kind === "flip") {
      // Click toggles the mirror flag; a drag cancels the tap (no change).
      this.flipTap = {
        axis: hit.id === "flip-n" || hit.id === "flip-s" ? "x" : "y",
        startClientX: event.clientX,
        startClientY: event.clientY,
      };
      return true;
    }
    if (hit.kind === "rotate") {
      const layer = this.activeLayer();
      if (layer === null) {
        return false;
      }
      const rect = this.renderer.domElement.getBoundingClientRect();
      const project = layerImageToProject(floating.cx, floating.cy, layer.width, layer.height, layer.transform);
      const center = projectToScreen(
        project.x,
        project.y,
        { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
        this.viewTransform(),
      );
      this.rotateDrag = {
        startRotation: floating.rotation,
        grabAngle: Math.atan2(event.clientY - center.y, event.clientX - center.x),
        centerX: center.x,
        centerY: center.y,
      };
      this.beginFloatingTransformHistorySession();
      return true;
    }
    const placement = this.floatingPlacement(floating);
    const local = inverseSelectionPoint(placement, cursor.x, cursor.y);
    if (local === null) {
      return false;
    }
    if (hit.kind === "skew") {
      // Centered shear: the dragged edge follows the cursor along the edge
      // axis while the opposite edge mirrors it (center stays fixed).
      // Top/bottom shear horizontally (drag along the box X axis);
      // left/right shear vertically (drag along the box Y axis).
      // Dragging perpendicular to the edge projects to zero, so it does
      // nothing. Directions come from the on-screen box axes so the feel
      // stays uniform under rotation and scale.
      const axis = hit.id === "skew-n" || hit.id === "skew-s" ? "x" : "y";
      const layout = this.selectionHandleLayout();
      const first = axis === "x" ? "resize-n" : "resize-e";
      const second = axis === "x" ? "resize-s" : "resize-w";
      const firstPos = layout?.find((handle) => handle.id === first);
      const secondPos = layout?.find((handle) => handle.id === second);
      if (firstPos === undefined || secondPos === undefined) {
        return false;
      }
      // Screen extent the shear is measured in (height for x, width for y).
      const perpDX = secondPos.x - firstPos.x;
      const perpDY = secondPos.y - firstPos.y;
      const perpLength = Math.sqrt(perpDX * perpDX + perpDY * perpDY);
      if (!(perpLength > 1e-6)) {
        return false;
      }
      // Local shear direction on screen: +X for horizontal shear, +Y for
      // vertical shear (buffer coords are y-down, matching home pixels).
      const placement = this.floatingPlacement(floating);
      const originHome = forwardSelectionPoint(placement, floating.width / 2, floating.height / 2);
      const layer = this.activeLayer();
      if (layer === null) {
        return false;
      }
      const rect = this.renderer.domElement.getBoundingClientRect();
      const local: GnumarusRect = { left: 0, top: 0, width: rect.width, height: rect.height };
      const view = this.viewTransform();
      const projectHome = (hx: number, hy: number): { x: number; y: number } => {
        const project = layerImageToProject(hx, hy, layer.width, layer.height, layer.transform);
        return projectToScreen(project.x, project.y, local, view);
      };
      const centerScreen = projectHome(originHome.x, originHome.y);
      const plusHome =
        axis === "x"
          ? forwardSelectionPoint(placement, floating.width / 2 + 1, floating.height / 2)
          : forwardSelectionPoint(placement, floating.width / 2, floating.height / 2 + 1);
      const plusScreen = projectHome(plusHome.x, plusHome.y);
      const dirX = plusScreen.x - centerScreen.x;
      const dirY = plusScreen.y - centerScreen.y;
      const dirLength = Math.sqrt(dirX * dirX + dirY * dirY);
      if (!(dirLength > 1e-9)) {
        return false;
      }
      this.skewDrag = {
        axis,
        sign: hit.id === "skew-n" || hit.id === "skew-w" ? -1 : 1,
        startSkew: axis === "x" ? floating.skewX : floating.skewY,
        grabClientX: event.clientX,
        grabClientY: event.clientY,
        dirX: dirX / dirLength,
        dirY: dirY / dirLength,
        extent: perpLength,
      };
      this.beginFloatingTransformHistorySession();
      return true;
    }
    const opposite: Record<string, { bx: number; by: number; axis: "both" | "x" | "y" }> = {
      "resize-nw": { bx: floating.width, by: floating.height, axis: "both" },
      "resize-ne": { bx: 0, by: floating.height, axis: "both" },
      "resize-se": { bx: 0, by: 0, axis: "both" },
      "resize-sw": { bx: floating.width, by: 0, axis: "both" },
      "resize-n": { bx: floating.width / 2, by: floating.height, axis: "y" },
      "resize-s": { bx: floating.width / 2, by: 0, axis: "y" },
      "resize-e": { bx: 0, by: floating.height / 2, axis: "x" },
      "resize-w": { bx: floating.width, by: floating.height / 2, axis: "x" },
    };
    const info = opposite[hit.id];
    if (info === undefined) {
      return false;
    }
    const anchorHome = forwardSelectionPoint(placement, info.bx, info.by);
    this.resizeDrag = {
      anchorBufferX: info.bx,
      anchorBufferY: info.by,
      anchorHomeX: anchorHome.x,
      anchorHomeY: anchorHome.y,
      grabLocalX: local.x - floating.width / 2,
      grabLocalY: local.y - floating.height / 2,
      startScaleX: floating.scaleX,
      startScaleY: floating.scaleY,
      axis: info.axis,
      placement: { ...this.floatingPlacement(floating) },
    };
    this.beginFloatingTransformHistorySession();
    return true;
  }

  /** Advance an in-progress resize/rotate/skew gesture from the cursor. Alt locks resize to a uniform scale. */
  private updateTransformGesture(clientX: number, clientY: number, proportional: boolean): void {
    const floating = this.floating;
    if (floating === null || !floating.active || !this.floatingHomeVisible()) {
      this.resizeDrag = null;
      this.rotateDrag = null;
      this.skewDrag = null;
      return;
    }
    if (this.rotateDrag !== null) {
      const gesture = this.rotateDrag;
      const angle = Math.atan2(clientY - gesture.centerY, clientX - gesture.centerX);
      floating.rotation = normalizeRotation(gesture.startRotation + (angle - gesture.grabAngle));
      this.lastMouseClient = { x: clientX, y: clientY };
      this.afterFloatingChange();
      return;
    }
    if (this.skewDrag !== null) {
      // Centered shear: only the along-edge component matters; the center
      // stays fixed so the opposite edge mirrors the dragged one.
      const gesture = this.skewDrag;
      const s =
        ((clientX - gesture.grabClientX) * gesture.dirX + (clientY - gesture.grabClientY) * gesture.dirY) /
        gesture.extent;
      const skew = Math.min(
        GNUMARUS_MAX_SELECTION_SKEW,
        Math.max(-GNUMARUS_MAX_SELECTION_SKEW, gesture.startSkew + gesture.sign * s),
      );
      if (gesture.axis === "x") {
        floating.skewX = skew;
      } else {
        floating.skewY = skew;
      }
      this.lastMouseClient = { x: clientX, y: clientY };
      this.afterFloatingChange();
      return;
    }
    if (this.resizeDrag !== null) {
      const gesture = this.resizeDrag;
      const cursor = this.clientToLayerImageFloat(clientX, clientY);
      if (cursor === null) {
        return;
      }
      const local = inverseSelectionPoint(gesture.placement, cursor.x, cursor.y);
      if (local === null) {
        return;
      }
      const halfW = floating.width / 2;
      const halfH = floating.height / 2;
      const anchorCX = gesture.anchorBufferX - halfW;
      const anchorCY = gesture.anchorBufferY - halfH;
      let scaleX = gesture.startScaleX;
      let scaleY = gesture.startScaleY;
      if (gesture.axis !== "y") {
        const denomX = gesture.grabLocalX - anchorCX;
        if (Math.abs(denomX) > 1e-9) {
          scaleX = gesture.startScaleX * (local.x - halfW - anchorCX) / denomX;
        }
      }
      if (gesture.axis !== "x") {
        const denomY = gesture.grabLocalY - anchorCY;
        if (Math.abs(denomY) > 1e-9) {
          scaleY = gesture.startScaleY * (local.y - halfH - anchorCY) / denomY;
        }
      }
      if (proportional) {
        const coupled = proportionalResizeScale(
          scaleX,
          scaleY,
          gesture.startScaleX,
          gesture.startScaleY,
          gesture.axis !== "y",
          gesture.axis !== "x",
        );
        scaleX = coupled.scaleX;
        scaleY = coupled.scaleY;
      }
      scaleX = Math.min(
        GNUMARUS_MAX_LAYER_DIMENSION / floating.width,
        Math.max(1 / floating.width, scaleX),
      );
      scaleY = Math.min(
        GNUMARUS_MAX_LAYER_DIMENSION / floating.height,
        Math.max(1 / floating.height, scaleY),
      );
      floating.scaleX = scaleX;
      floating.scaleY = scaleY;
      const matrix = selectionLinearMatrix({ ...gesture.placement, scaleX, scaleY });
      floating.cx = gesture.anchorHomeX - (matrix.a * anchorCX + matrix.b * anchorCY);
      floating.cy = gesture.anchorHomeY - (matrix.c * anchorCX + matrix.d * anchorCY);
      this.lastMouseClient = { x: clientX, y: clientY };
      this.afterFloatingChange();
    }
  }

  /**
   * Screen-space anchor layout for the active layer box (non-destructive
   * cell transform), or null when there is no active layer. Same anchor
   * set and placement as the floating selection overlay.
   */
  private layerHandleLayout(): Array<{
    id: GnumarusSelectionHandleId;
    kind: "resize" | "rotate" | "skew" | "flip" | "center";
    x: number;
    y: number;
    angle: number;
  }> | null {
    const layer = this.activeLayer();
    if (layer === null || layer.width < 1 || layer.height < 1) {
      return null;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    const local: GnumarusRect = { left: 0, top: 0, width: rect.width, height: rect.height };
    const view = this.viewTransform();
    const toLocal = (imageX: number, imageY: number): { x: number; y: number } => {
      const project = layerImageToProject(imageX, imageY, layer.width, layer.height, layer.transform);
      const client = projectToScreen(project.x, project.y, local, view);
      return { x: client.x, y: client.y };
    };
    const halfW = layer.width / 2;
    const halfH = layer.height / 2;
    return this.placeBoxHandles(
      toLocal(halfW, halfH),
      [
        { id: "resize-nw", point: toLocal(0, 0) },
        { id: "resize-ne", point: toLocal(layer.width, 0) },
        { id: "resize-se", point: toLocal(layer.width, layer.height) },
        { id: "resize-sw", point: toLocal(0, layer.height) },
      ],
      [
        { id: "resize-n", point: toLocal(halfW, 0) },
        { id: "resize-s", point: toLocal(halfW, layer.height) },
        { id: "resize-e", point: toLocal(layer.width, halfH) },
        { id: "resize-w", point: toLocal(0, halfH) },
      ],
    );
  }

  /** Hit-test layer anchors by priority (rotate, skew, flip, resize, center). */
  private layerHitTest(
    clientX: number,
    clientY: number,
  ): { kind: "rotate" | "skew" | "flip" | "resize" | "center"; id: GnumarusSelectionHandleId } | null {
    const layout = this.layerHandleLayout();
    if (layout === null) {
      return null;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const radiusSquared = 12 * 12;
    for (const kind of ["rotate", "skew", "flip", "resize", "center"] as const) {
      for (const handle of layout) {
        if (handle.kind !== kind) {
          continue;
        }
        const dx = handle.x - mx;
        const dy = handle.y - my;
        if (dx * dx + dy * dy <= radiusSquared) {
          return { kind, id: handle.id };
        }
      }
    }
    return null;
  }

  /** Map a client point to project pixels (stable under layer transforms). */
  private clientToProject(clientX: number, clientY: number): { x: number; y: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    return screenToProject(
      clientX,
      clientY,
      { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      this.viewTransform(),
    );
  }

  /** Start a non-destructive layer gesture from a hit anchor. */
  private beginLayerGesture(
    hit: { kind: "rotate" | "skew" | "flip" | "resize" | "center"; id: GnumarusSelectionHandleId },
    event: PointerEvent,
  ): boolean {
    const layer = this.activeLayer();
    if (layer === null || layer.width < 1 || layer.height < 1) {
      return false;
    }
    if (hit.kind === "center") {
      this.layerCenterTap = { layerId: layer.id, startClientX: event.clientX, startClientY: event.clientY };
      return true;
    }
    if (hit.kind === "flip") {
      this.layerFlipTap = {
        layerId: layer.id,
        axis: hit.id === "flip-n" || hit.id === "flip-s" ? "x" : "y",
        startClientX: event.clientX,
        startClientY: event.clientY,
      };
      return true;
    }
    if (hit.kind === "rotate") {
      const rect = this.renderer.domElement.getBoundingClientRect();
      const center = projectToScreen(
        layer.transform.x,
        layer.transform.y,
        { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
        this.viewTransform(),
      );
      this.layerRotateDrag = {
        layerId: layer.id,
        startRotation: layer.transform.rotation,
        grabAngle: Math.atan2(event.clientY - center.y, event.clientX - center.x),
        centerX: center.x,
        centerY: center.y,
      };
      this.beginTransformHistorySession();
      return true;
    }
    const snapshot = { ...layer.transform };
    const project = this.clientToProject(event.clientX, event.clientY);
    if (project === null) {
      return false;
    }
    const cursor = projectToLayerImageFloat(project.x, project.y, layer.width, layer.height, snapshot);
    if (cursor === null) {
      return false;
    }
    if (hit.kind === "skew") {
      // Centered shear like the floating selection: dragged edge follows
      // along the edge axis, opposite edge mirrors, center stays fixed.
      const axis = hit.id === "skew-n" || hit.id === "skew-s" ? "x" : "y";
      const layout = this.layerHandleLayout();
      const first = axis === "x" ? "resize-n" : "resize-e";
      const second = axis === "x" ? "resize-s" : "resize-w";
      const firstPos = layout?.find((handle) => handle.id === first);
      const secondPos = layout?.find((handle) => handle.id === second);
      if (firstPos === undefined || secondPos === undefined) {
        return false;
      }
      const perpDX = secondPos.x - firstPos.x;
      const perpDY = secondPos.y - firstPos.y;
      const perpLength = Math.sqrt(perpDX * perpDX + perpDY * perpDY);
      if (!(perpLength > 1e-6)) {
        return false;
      }
      const rect = this.renderer.domElement.getBoundingClientRect();
      const local: GnumarusRect = { left: 0, top: 0, width: rect.width, height: rect.height };
      const view = this.viewTransform();
      const projectImage = (ix: number, iy: number): { x: number; y: number } => {
        const projected = layerImageToProject(ix, iy, layer.width, layer.height, snapshot);
        return projectToScreen(projected.x, projected.y, local, view);
      };
      const halfW = layer.width / 2;
      const halfH = layer.height / 2;
      const centerScreen = projectImage(halfW, halfH);
      const plusScreen =
        axis === "x" ? projectImage(halfW + 1, halfH) : projectImage(halfW, halfH + 1);
      const dirX = plusScreen.x - centerScreen.x;
      const dirY = plusScreen.y - centerScreen.y;
      const dirLength = Math.sqrt(dirX * dirX + dirY * dirY);
      if (!(dirLength > 1e-9)) {
        return false;
      }
      this.layerSkewDrag = {
        layerId: layer.id,
        axis,
        sign: hit.id === "skew-n" || hit.id === "skew-w" ? -1 : 1,
        startSkew: axis === "x" ? snapshot.skewX : snapshot.skewY,
        grabClientX: event.clientX,
        grabClientY: event.clientY,
        dirX: dirX / dirLength,
        dirY: dirY / dirLength,
        extent: perpLength,
        snapshot,
      };
      this.beginTransformHistorySession();
      return true;
    }
    const opposite: Record<string, { ix: number; iy: number; axis: "both" | "x" | "y" }> = {
      "resize-nw": { ix: layer.width, iy: layer.height, axis: "both" },
      "resize-ne": { ix: 0, iy: layer.height, axis: "both" },
      "resize-se": { ix: 0, iy: 0, axis: "both" },
      "resize-sw": { ix: layer.width, iy: 0, axis: "both" },
      "resize-n": { ix: layer.width / 2, iy: layer.height, axis: "y" },
      "resize-s": { ix: layer.width / 2, iy: 0, axis: "y" },
      "resize-e": { ix: 0, iy: layer.height / 2, axis: "x" },
      "resize-w": { ix: layer.width, iy: layer.height / 2, axis: "x" },
    };
    const info = opposite[hit.id];
    if (info === undefined) {
      return false;
    }
    const anchorProject = layerImageToProject(info.ix, info.iy, layer.width, layer.height, snapshot);
    this.layerResizeDrag = {
      layerId: layer.id,
      anchorImgX: info.ix,
      anchorImgY: info.iy,
      anchorProjectX: anchorProject.x,
      anchorProjectY: anchorProject.y,
      grabLocalX: cursor.x - layer.width / 2,
      grabLocalY: cursor.y - layer.height / 2,
      startScaleX: snapshot.scaleX,
      startScaleY: snapshot.scaleY,
      axis: info.axis,
      snapshot,
    };
    this.beginTransformHistorySession();
    return true;
  }

  /** Advance an in-progress non-destructive layer gesture from the cursor. Alt locks resize to a uniform scale. */
  private updateLayerGesture(clientX: number, clientY: number, proportional: boolean): void {
    const layer = this.activeLayer();
    if (this.layerRotateDrag !== null) {
      const gesture = this.layerRotateDrag;
      if (layer === null || layer.id !== gesture.layerId) {
        this.layerRotateDrag = null;
        return;
      }
      const angle = Math.atan2(clientY - gesture.centerY, clientX - gesture.centerX);
      this.setLayerTransform(layer.id, { rotation: gesture.startRotation + (angle - gesture.grabAngle) });
      this.lastMouseClient = { x: clientX, y: clientY };
      return;
    }
    if (this.layerSkewDrag !== null) {
      const gesture = this.layerSkewDrag;
      if (layer === null || layer.id !== gesture.layerId) {
        this.layerSkewDrag = null;
        return;
      }
      const s =
        ((clientX - gesture.grabClientX) * gesture.dirX + (clientY - gesture.grabClientY) * gesture.dirY) /
        gesture.extent;
      const skew = Math.min(
        GNUMARUS_MAX_LAYER_SKEW,
        Math.max(-GNUMARUS_MAX_LAYER_SKEW, gesture.startSkew + gesture.sign * s),
      );
      this.setLayerTransform(layer.id, gesture.axis === "x" ? { skewX: skew } : { skewY: skew });
      this.lastMouseClient = { x: clientX, y: clientY };
      return;
    }
    if (this.layerResizeDrag !== null) {
      const gesture = this.layerResizeDrag;
      if (layer === null || layer.id !== gesture.layerId) {
        this.layerResizeDrag = null;
        return;
      }
      const project = this.clientToProject(clientX, clientY);
      if (project === null) {
        return;
      }
      const cursor = projectToLayerImageFloat(project.x, project.y, layer.width, layer.height, gesture.snapshot);
      if (cursor === null) {
        return;
      }
      const halfW = layer.width / 2;
      const halfH = layer.height / 2;
      const anchorCX = gesture.anchorImgX - halfW;
      const anchorCY = gesture.anchorImgY - halfH;
      let scaleX = gesture.startScaleX;
      let scaleY = gesture.startScaleY;
      if (gesture.axis !== "y") {
        const denomX = gesture.grabLocalX - anchorCX;
        if (Math.abs(denomX) > 1e-9) {
          scaleX = (gesture.startScaleX * (cursor.x - halfW - anchorCX)) / denomX;
        }
      }
      if (gesture.axis !== "x") {
        const denomY = gesture.grabLocalY - anchorCY;
        if (Math.abs(denomY) > 1e-9) {
          scaleY = (gesture.startScaleY * (cursor.y - halfH - anchorCY)) / denomY;
        }
      }
      if (proportional) {
        const coupled = proportionalResizeScale(
          scaleX,
          scaleY,
          gesture.startScaleX,
          gesture.startScaleY,
          gesture.axis !== "y",
          gesture.axis !== "x",
        );
        scaleX = coupled.scaleX;
        scaleY = coupled.scaleY;
      }
      scaleX = Math.min(
        GNUMARUS_MAX_LAYER_DIMENSION / layer.width,
        Math.max(1 / layer.width, scaleX),
      );
      scaleY = Math.min(
        GNUMARUS_MAX_LAYER_DIMENSION / layer.height,
        Math.max(1 / layer.height, scaleY),
      );
      const matrix = layerLinearMatrix({ ...gesture.snapshot, scaleX, scaleY });
      this.setLayerTransform(layer.id, {
        scaleX,
        scaleY,
        x: gesture.anchorProjectX - (matrix.a * anchorCX + matrix.b * anchorCY),
        y: gesture.anchorProjectY - (matrix.c * anchorCX + matrix.d * anchorCY),
      });
      this.lastMouseClient = { x: clientX, y: clientY };
    }
  }

  /** Screen-space 3D gizmo frame (rings, axes, handles) for one tool target. */
  private rot3DFrameFor(
    target: "layer" | "floating",
  ): {
    target: "layer" | "floating";
    layerId: string;
    center: { x: number; y: number };
    radiusPx: number;
    sphereR: number;
    toScreen: (ox: number, oy: number, oz: number) => { x: number; y: number; front: boolean };
    rings: Record<"x" | "y" | "z", Array<{ x: number; y: number; front: boolean }>>;
  } | null {
    const layer = this.activeLayer();
    if (layer === null || layer.width < 1 || layer.height < 1) {
      return null;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    // Rotation + gizmo center/radius per target (rigid sphere: scale, skew
    // and flips do not distort the rings).
    let rot: [[number, number, number], [number, number, number], [number, number, number]];
    let homeCX: number;
    let homeCY: number;
    let sphereR: number;
    let layerId: string;
    if (target === "floating") {
      const floating = this.floating;
      if (floating === null || !floating.active || !this.floatingHomeVisible()) {
        return null;
      }
      rot = selectionRotate3(this.floatingPlacement(floating));
      homeCX = floating.cx;
      homeCY = floating.cy;
      sphereR = Math.max(floating.width, floating.height) / 2;
      layerId = floating.layerId;
    } else {
      rot = layerRotate3(layer.transform);
      homeCX = layer.width / 2;
      homeCY = layer.height / 2;
      // Layer gizmo rotates about the project center offset.
      sphereR = Math.max(layer.width, layer.height) / 2;
      layerId = layer.id;
    }
    if (!(sphereR > 0)) {
      return null;
    }
    const local: GnumarusRect = { left: 0, top: 0, width: rect.width, height: rect.height };
    const view = this.viewTransform();
    const toScreen = (ox: number, oy: number, oz: number): { x: number; y: number; front: boolean } => {
      // Rotate the rigid offset, then map through the home layer placement.
      const rx = rot[0][0] * ox + rot[0][1] * oy + rot[0][2] * oz;
      const ry = rot[1][0] * ox + rot[1][1] * oy + rot[1][2] * oz;
      const rz = rot[2][0] * ox + rot[2][1] * oy + rot[2][2] * oz;
      let projectX: number;
      let projectY: number;
      if (target === "floating") {
        const projected = layerImageToProject(homeCX + rx, homeCY + ry, layer.width, layer.height, layer.transform);
        projectX = projected.x;
        projectY = projected.y;
      } else {
        projectX = layer.transform.x + rx;
        projectY = layer.transform.y + ry;
      }
      const client = projectToScreen(projectX, projectY, local, view);
      // `local` is zero-based, so the client point is already container-local.
      // On-plane (z = 0) counts as front so resting rings render solid.
      return { x: client.x, y: client.y, front: rz >= 0 };
    };
    const origin = toScreen(0, 0, 0);
    const radiusPx = Math.max(24, sphereR * this.zoom);
    const samples = 120;
    const rings = {
      x: new Array<{ x: number; y: number; front: boolean }>(),
      y: new Array<{ x: number; y: number; front: boolean }>(),
      z: new Array<{ x: number; y: number; front: boolean }>(),
    };
    for (const axis of ["x", "y", "z"] as const) {
      for (let i = 0; i < samples; i += 1) {
        const [ox, oy, oz] = rot3DRingPoint(axis, (i / samples) * Math.PI * 2, sphereR);
        rings[axis].push(toScreen(ox, oy, oz));
      }
    }
    return { target, layerId, center: { x: origin.x, y: origin.y }, radiusPx, sphereR, toScreen, rings };
  }

  /** Axis-handle screen positions on the 3D rings (front, 45 degrees). */
  private rot3DHandlePositions(frame: {
    sphereR: number;
    toScreen: (ox: number, oy: number, oz: number) => { x: number; y: number; front: boolean };
  }): Array<{ id: GnumarusSelectionHandleId; x: number; y: number }> {
    const handles: Array<{ id: GnumarusSelectionHandleId; x: number; y: number }> = [];
    const ids: Array<{ id: GnumarusSelectionHandleId; axis: "x" | "y" | "z" }> = [
      { id: "rot3d-x", axis: "x" },
      { id: "rot3d-y", axis: "y" },
      { id: "rot3d-z", axis: "z" },
    ];
    for (const entry of ids) {
      const [ox, oy, oz] = rot3DRingPoint(entry.axis, Math.PI / 4, frame.sphereR);
      const point = frame.toScreen(ox, oy, oz);
      handles.push({ id: entry.id, x: point.x, y: point.y });
    }
    return handles;
  }

  /**
   * Hit-test the 3D gizmo: axis handles, center reset, ring proximity,
   * then the sphere body for trackball. Null when the tool has no frame.
   */
  private rot3DHitTest(
    clientX: number,
    clientY: number,
  ): { kind: "axis" | "center" | "body"; id: GnumarusSelectionHandleId; axis: "x" | "y" | "z"; phi: number } | null {
    const target = this.tool === "transform3d" ? "layer" : this.tool === "destransform3d" ? "floating" : null;
    if (target === null) {
      return null;
    }
    const frame = this.rot3DFrameFor(target);
    if (frame === null) {
      return null;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const radiusSquared = 12 * 12;
    for (const handle of this.rot3DHandlePositions(frame)) {
      const dx = handle.x - mx;
      const dy = handle.y - my;
      if (dx * dx + dy * dy <= radiusSquared) {
        const axis = handle.id.slice(-1) as "x" | "y" | "z";
        return { kind: "axis", id: handle.id, axis, phi: Math.PI / 4 };
      }
    }
    const cdx = frame.center.x - mx;
    const cdy = frame.center.y - my;
    if (cdx * cdx + cdy * cdy <= radiusSquared) {
      return { kind: "center", id: "center", axis: "z", phi: 0 };
    }
    // Ring proximity starts a single-axis drag about that ring's axis.
    const ringThresholdSquared = 10 * 10;
    for (const axis of ["x", "y", "z"] as const) {
      const points = frame.rings[axis];
      let best = Number.POSITIVE_INFINITY;
      let bestPhi = 0;
      for (let i = 0; i < points.length; i += 1) {
        const point = points[i];
        if (point === undefined) {
          continue;
        }
        const dx = point.x - mx;
        const dy = point.y - my;
        const squared = dx * dx + dy * dy;
        if (squared < best) {
          best = squared;
          bestPhi = (i / points.length) * Math.PI * 2;
        }
      }
      if (best <= ringThresholdSquared) {
        return { kind: "axis", id: `rot3d-${axis}` as GnumarusSelectionHandleId, axis, phi: bestPhi };
      }
    }
    const bdx = frame.center.x - mx;
    const bdy = frame.center.y - my;
    if (bdx * bdx + bdy * bdy <= frame.radiusPx * frame.radiusPx) {
      return { kind: "body", id: "center", axis: "z", phi: 0 };
    }
    return null;
  }

  /** Current tool-managed rotation angle for a 3D gesture target. */
  private rot3DStartAngle(target: "layer" | "floating", layerId: string, axis: "x" | "y" | "z"): number | null {
    if (target === "layer") {
      const layer = this.activeLayer();
      if (layer === null || layer.id !== layerId) {
        return null;
      }
      return axis === "x" ? layer.transform.rotationX : axis === "y" ? layer.transform.rotationY : layer.transform.rotation;
    }
    const floating = this.floating;
    if (floating === null || !floating.active || floating.layerId !== layerId) {
      return null;
    }
    return axis === "x" ? floating.rotationX : axis === "y" ? floating.rotationY : floating.rotation;
  }

  /** Apply one tool-managed rotation angle (ephemeral; commit captures it). */
  private applyRot3DAngle(target: "layer" | "floating", layerId: string, axis: "x" | "y" | "z", angle: number): boolean {
    if (target === "layer") {
      const layer = this.activeLayer();
      if (layer === null || layer.id !== layerId) {
        return false;
      }
      if (axis === "x") {
        this.setLayerTransform(layerId, { rotationX: angle });
      } else if (axis === "y") {
        this.setLayerTransform(layerId, { rotationY: angle });
      } else {
        this.setLayerTransform(layerId, { rotation: angle });
      }
      return true;
    }
    const floating = this.floating;
    if (floating === null || !floating.active || floating.layerId !== layerId || !this.floatingHomeVisible()) {
      return false;
    }
    if (axis === "x") {
      floating.rotationX = normalizeRotation(angle);
    } else if (axis === "y") {
      floating.rotationY = normalizeRotation(angle);
    } else {
      floating.rotation = normalizeRotation(angle);
    }
    this.afterFloatingChange();
    return true;
  }

  /** Start a 3D gizmo gesture from a hit test. */
  private beginRot3DGesture(
    hit: { kind: "axis" | "center" | "body"; id: GnumarusSelectionHandleId; axis: "x" | "y" | "z"; phi: number },
    event: PointerEvent,
  ): boolean {
    const target = this.tool === "transform3d" ? "layer" : this.tool === "destransform3d" ? "floating" : null;
    if (target === null) {
      return false;
    }
    const frame = this.rot3DFrameFor(target);
    if (frame === null) {
      return false;
    }
    if (hit.kind === "center") {
      this.rot3dCenterTap = {
        target,
        layerId: frame.layerId,
        startClientX: event.clientX,
        startClientY: event.clientY,
        radiusPx: frame.radiusPx,
      };
      return true;
    }
    if (hit.kind === "axis") {
      const startAngle = this.rot3DStartAngle(target, frame.layerId, hit.axis);
      if (startAngle === null) {
        return false;
      }
      this.axisDrag = {
        target,
        layerId: frame.layerId,
        axis: hit.axis,
        startAngle,
        startPhi: hit.phi,
        phi: hit.phi,
        lastClientX: event.clientX,
        lastClientY: event.clientY,
        sphereR: frame.sphereR,
        project: frame.toScreen,
      };
      if (target === "layer") {
        this.beginTransformHistorySession();
      }
      if (target === "floating") {
        this.beginFloatingTransformHistorySession();
      }
      return true;
    }
    const startX = this.rot3DStartAngle(target, frame.layerId, "x");
    const startY = this.rot3DStartAngle(target, frame.layerId, "y");
    if (startX === null || startY === null) {
      return false;
    }
    this.trackballDrag = {
      target,
      layerId: frame.layerId,
      startRotationX: startX,
      startRotationY: startY,
      grabClientX: event.clientX,
      grabClientY: event.clientY,
      radiusPx: frame.radiusPx,
    };
    if (target === "layer") {
      this.beginTransformHistorySession();
    }
    if (target === "floating") {
      this.beginFloatingTransformHistorySession();
    }
    return true;
  }

  /** Advance an in-progress 3D gizmo gesture from the cursor. */
  private updateRot3DGesture(clientX: number, clientY: number): void {
    if (this.trackballDrag !== null) {
      const gesture = this.trackballDrag;
      // Screen-space trackball: right drags turn the front face right, so
      // the left edge comes toward the viewer (negative RY); down drags
      // tip the top toward the viewer (positive RX); angle = drag / radius.
      const okX = this.applyRot3DAngle(
        gesture.target,
        gesture.layerId,
        "x",
        gesture.startRotationX + (clientY - gesture.grabClientY) / gesture.radiusPx,
      );
      const okY = this.applyRot3DAngle(
        gesture.target,
        gesture.layerId,
        "y",
        gesture.startRotationY - (clientX - gesture.grabClientX) / gesture.radiusPx,
      );
      if (!okX || !okY) {
        this.trackballDrag = null;
        return;
      }
      this.lastMouseClient = { x: clientX, y: clientY };
      return;
    }
    if (this.axisDrag !== null) {
      const gesture = this.axisDrag;
      // Tangent projection along the ring: the dragged ring point follows
      // the cursor around its own axis; incremental in the live tangent.
      const epsilon = 0.01;
      const ahead = gesture.project(...rot3DRingPoint(gesture.axis, gesture.phi + epsilon, gesture.sphereR));
      const behind = gesture.project(...rot3DRingPoint(gesture.axis, gesture.phi - epsilon, gesture.sphereR));
      const tx = (ahead.x - behind.x) / (2 * epsilon);
      const ty = (ahead.y - behind.y) / (2 * epsilon);
      const denom = tx * tx + ty * ty;
      if (!(denom > 1e-9)) {
        return;
      }
      const dx = clientX - gesture.lastClientX;
      const dy = clientY - gesture.lastClientY;
      gesture.phi += (dx * tx + dy * ty) / denom;
      gesture.lastClientX = clientX;
      gesture.lastClientY = clientY;
      if (
        !this.applyRot3DAngle(gesture.target, gesture.layerId, gesture.axis, gesture.startAngle + (gesture.phi - gesture.startPhi))
      ) {
        this.axisDrag = null;
      } else {
        this.lastMouseClient = { x: clientX, y: clientY };
      }
    }
  }

  /** Reset only the tool-managed rotations (spin + tilts), keeping the rest. */
  private resetRot3DAngles(target: "layer" | "floating", layerId: string): boolean {
    if (target === "layer") {
      const layer = this.activeLayer();
      if (layer === null || layer.id !== layerId) {
        return false;
      }
      this.setLayerTransform(layerId, { rotation: 0, rotationX: 0, rotationY: 0 });
      return true;
    }
    return this.resetFloatingRotations();
  }

  /** True when the floating selection belongs to the currently shown cell. */
  private floatingHomeVisible(): boolean {    const floating = this.floating;
    if (floating === null || !floating.active || floating.frame !== this.currentFrame) {
      return false;
    }
    const layer = this.activeLayer();
    return layer !== null && layer.id === floating.layerId && layer.renderTextureId === floating.textureId;
  }

  /** Merge the floating selection first when it lives in the given texture. */
  private commitFloatingIfHomeTexture(textureId: string): void {
    if (this.floating !== null && this.floating.active && this.floating.textureId === textureId) {
      this.commitFloating();
    }
  }

  /** Discard the floating selection without merging (content is lost). */
  private dropFloating(): void {
    if (this.floating === null && this.floatingPlane === null) {
      return;
    }
    this.floating = null;
    // Live adjust sessions target the floating content: dropping it ends them.
    this.bcSession = null;
    this.hsSession = null;
    this.clearTransformGestures();
    this.disposeFloatingPlane();
    this.updatePreviews();
  }

  /**
   * Merge the floating texture back into its home cell texture with an exact
   * copy paste (a destructive move relocates pixels losslessly), resampled
   * through the inverse placement with nearest sampling and a tie epsilon,
   * clipped to the texture. Undoable. Returns false when nothing was merged
   * (inactive, missing home, degenerate transform or empty coverage).
   */
  commitFloating(): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    // Flush any open transform gesture first so it stays its own undo step.
    this.endFloatingTransformHistorySession();
    const floating = this.floating;
    if (floating === null || !floating.active) {
      return false;
    }
    if (floating.pendingCut) {
      // Mask-only selection: nothing was cut, so there is nothing to merge.
      this.dropFloating();
      this.render();
      return false;
    }
    if (this.denyEditIfLayerNotEditable(floating.layerId)) {
      return false;
    }
    const tex = this.textures.get(floating.textureId);
    if (tex === undefined) {
      this.floating = null;
      // Live adjust sessions target the floating content: without a home
      // texture the floating selection is gone, so end them as well.
      this.bcSession = null;
      this.hsSession = null;
      this.clearTransformGestures();
      this.disposeFloatingPlane();
      this.updatePreviews();
      return false;
    }
    const placement = this.floatingPlacement(floating);
    if (isSelectionDegenerate(placement)) {
      return false;
    }
    // Snapshot before the grow shift (pre-grow coordinates restore cleanly).
    const commitSnapshot = this.floatingCommitSnapshot();
    const box = selectionCornerBox(placement);
    // Union of the home texture with the transformed content: the texture
    // grows (never shrinks) so nothing transformed is clipped. A 100x100
    // square rotated 45 degrees merges into a 142x142 texture (the
    // diagonal length, rounded up).
    const growBox = growTextureBoxForPlacement(tex.width, tex.height, box, GNUMARUS_MAX_TEXTURE_DIM);
    if (growBox === null) {
      // Fits as-is (or is too large to grow): legacy in-place clipped merge.
      return this.mergeFloatingInPlace(floating, tex, placement);
    }
    const left = growBox.left;
    const top = growBox.top;
    // Shift the placement into grown-texture coordinates, then expand the
    // home texture around the old pixels (transparent padding).
    floating.cx -= left;
    floating.cy -= top;
    const record = this.cropTextureToBox(floating.textureId, tex, growBox);
    if (record === null) {
      floating.cx += left;
      floating.cy += top;
      return false;
    }
    const grownPlacement = this.floatingPlacement(floating);
    const grownBox = selectionCornerBox(grownPlacement);
    const painted = this.mergeFloatingIntoTexture(
      tex,
      floating,
      grownPlacement,
      Math.max(0, Math.floor(grownBox.minX)),
      Math.max(0, Math.floor(grownBox.minY)),
      Math.min(tex.width, Math.ceil(grownBox.maxX)),
      Math.min(tex.height, Math.ceil(grownBox.maxY)),
    );
    if (!painted) {
      // Practically unreachable (non-empty mask over a non-degenerate
      // placement always hits): roll the expansion back without history.
      const rollback = new Uint8ClampedArray(record.beforeBuffer);
      if (this.setTexturePixels(floating.textureId, record.beforeWidth, record.beforeHeight, rollback)) {
        for (const entry of record.transforms) {
          const content = this.contents.get(entry.contentId);
          if (content !== undefined) {
            content.transform = { ...entry.before };
          }
        }
      }
      floating.cx += left;
      floating.cy += top;
      this.syncAllLayerRenders();
      return false;
    }
    record.afterBuffer = tex.buffer.slice();
    this.floating = null;
    // Live adjust sessions target the floating content: merging it bakes
    // the previewed pixels, so the sessions end here (no separate history).
    this.bcSession = null;
    this.hsSession = null;
    this.clearTransformGestures();
    this.disposeFloatingPlane();
    this.pushHistory({
      type: "fit",
      fit: record,
      ...(commitSnapshot === null ? {} : { floating: commitSnapshot }),
    });
    this.markTextureViewsDirty(tex.id);
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /**
   * Paint the floating content into a texture over an integer box (already
   * clipped to the texture), sampling through `placement` with nearest
   * sampling and a tie epsilon, masked by the selection mask. Returns true
   * when at least one masked pixel was visited.
   */
  private mergeFloatingIntoTexture(
    tex: GnumarusPaintTarget,
    floating: GnumarusFloatingSelection,
    placement: GnumarusSelectionPlacement,
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
  ): boolean {
    const epsilon = 1e-6;
    let painted = false;
    for (let dy = minY; dy < maxY; dy += 1) {
      for (let dx = minX; dx < maxX; dx += 1) {
        const local = inverseSelectionPoint(placement, dx + 0.5, dy + 0.5);
        if (local === null) {
          continue;
        }
        const sx = Math.floor(local.x + epsilon);
        const sy = Math.floor(local.y + epsilon);
        if (sx < 0 || sy < 0 || sx >= floating.width || sy >= floating.height) {
          continue;
        }
        const maskValue = floating.mask[sy * floating.width + sx] ?? 0;
        if (maskValue === 0) {
          continue;
        }
        painted = true;
        const source = (sy * floating.width + sx) * 4;
        // Straight-alpha source-over: fully transparent source pixels keep
        // the destination, partial ones blend by source alpha x coverage.
        blendPixelCoverage(
          tex.buffer,
          tex.width,
          tex.height,
          dx,
          dy,
          {
            r: floating.buffer[source] ?? 0,
            g: floating.buffer[source + 1] ?? 0,
            b: floating.buffer[source + 2] ?? 0,
            a: floating.buffer[source + 3] ?? 0,
          },
          maskValue / 255,
          undefined,
          "normal",
        );
      }
    }
    return painted;
  }

  /**
   * Legacy in-place merge: paints the floating content clipped to the
   * current texture bounds (used when nothing sticks out, or when the
   * grown texture would exceed the texture cap). Single undoable stroke
   * entry. Returns false when nothing was merged.
   */
  private mergeFloatingInPlace(
    floating: GnumarusFloatingSelection,
    tex: { id: string; buffer: Uint8ClampedArray; width: number; height: number },
    placement: GnumarusSelectionPlacement,
  ): boolean {
    const box = selectionCornerBox(placement);
    const minX = Math.max(0, Math.floor(box.minX));
    const minY = Math.max(0, Math.floor(box.minY));
    const maxX = Math.min(tex.width, Math.ceil(box.maxX));
    const maxY = Math.min(tex.height, Math.ceil(box.maxY));
    if (minX >= maxX || minY >= maxY) {
      return false;
    }
    const base = tex.buffer.slice();
    this.mergeFloatingIntoTexture(tex, floating, placement, minX, minY, maxX, maxY);
    const commitSnapshot = this.floatingCommitSnapshot();
    this.floating = null;
    // Live adjust sessions target the floating content: merging it bakes
    // the previewed pixels, so the sessions end here (no separate history).
    this.bcSession = null;
    this.hsSession = null;
    this.clearTransformGestures();
    this.disposeFloatingPlane();
    const diff = computeImageDiff(base, tex.buffer, tex.width, tex.height);
    if (diff === null) {
      this.syncAllLayerRenders();
      this.refreshLayerStacking();
      this.render();
      this.emitStats();
      this.updatePreviews();
      return false;
    }
    this.pushHistory({
      type: "stroke",
      layerId: tex.id,
      diff,
      ...(commitSnapshot === null ? {} : { floating: commitSnapshot }),
    });
    this.markTextureViewsDirty(tex.id);
    this.syncAllLayerRenders();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /**
   * Whether the floating selection is axis-aligned with its home texture
   * (mask ops need pixel-exact framing, so transformed floatings refuse).
   */
  private floatingHomeOrigin(): { x: number; y: number } | null {
    const floating = this.floating;
    if (floating === null || !floating.active) {
      return null;
    }
    const placement = this.floatingPlacement(floating);
    if (
      placement.rotation !== 0 ||
      placement.rotationX !== 0 ||
      placement.rotationY !== 0 ||
      placement.skewX !== 0 ||
      placement.skewY !== 0 ||
      placement.scaleX !== 1 ||
      placement.scaleY !== 1 ||
      placement.flipX ||
      placement.flipY
    ) {
      return null;
    }
    const box = selectionCornerBox(placement);
    return { x: Math.round(box.minX), y: Math.round(box.minY) };
  }

  /**
   * Expand the floating box symmetrically by `pad` pixels, sampling the new
   * rim from the home texture (transparent outside it). Keeps the placement
   * center fixed. Returns false for transformed floatings or missing data.
   */
  private padFloatingForRim(pad: number): boolean {
    const floating = this.floating;
    if (floating === null || !floating.active) {
      return false;
    }
    const tex = this.textures.get(floating.textureId);
    const origin = this.floatingHomeOrigin();
    if (tex === undefined || origin === null || pad < 1) {
      return false;
    }
    const left = origin.x - pad;
    const top = origin.y - pad;
    const nw = floating.width + pad * 2;
    const nh = floating.height + pad * 2;
    const padded = new Uint8ClampedArray(nw * nh * 4);
    const rim = new Uint8Array(nw * nh);
    for (let y = 0; y < nh; y += 1) {
      for (let x = 0; x < nw; x += 1) {
        const hx = left + x;
        const hy = top + y;
        const dest = (y * nw + x) * 4;
        const lx = x - pad;
        const ly = y - pad;
        if (lx >= 0 && ly >= 0 && lx < floating.width && ly < floating.height) {
          const source = (ly * floating.width + lx) * 4;
          padded[dest] = floating.buffer[source] as number;
          padded[dest + 1] = floating.buffer[source + 1] as number;
          padded[dest + 2] = floating.buffer[source + 2] as number;
          padded[dest + 3] = floating.buffer[source + 3] as number;
          rim[y * nw + x] = floating.mask[ly * floating.width + lx] as number;
        } else if (hx >= 0 && hy >= 0 && hx < tex.width && hy < tex.height) {
          const home = (hy * tex.width + hx) * 4;
          padded[dest] = tex.buffer[home] as number;
          padded[dest + 1] = tex.buffer[home + 1] as number;
          padded[dest + 2] = tex.buffer[home + 2] as number;
          padded[dest + 3] = tex.buffer[home + 3] as number;
        }
      }
    }
    floating.buffer = padded;
    floating.mask = rim;
    floating.width = nw;
    floating.height = nh;
    floating.cx = left + nw / 2;
    floating.cy = top + nh / 2;
    floating.initial.cx = floating.cx;
    floating.initial.cy = floating.cy;
    floating.maskFull = false;
    return true;
  }

  /**
   * Feather the floating mask with a true outside falloff (single undo on
   * merge). Refuses transformed floatings; radius 0 is a no-op.
   */
  featherFloatingSelection(radius: number): "ok" | "transformed" | "none" {
    if (this.denyEditsLocked()) {
      return "none";
    }
    const floating = this.floating;
    if (floating === null || !floating.active) {
      return "none";
    }
    // Feathering bakes content, so a pending selection cuts first.
    if (!this.materializeFloatingCut()) {
      return "none";
    }
    const r = Math.max(0, Math.floor(radius));
    if (r < 1) {
      return "ok";
    }
    if (!this.padFloatingForRim(r)) {
      return "transformed";
    }
    floating.mask = blurSelectionMask(floating.mask, floating.width, floating.height, r);
    floating.maskFull = false;
    floating.selectionKind = null;
    this.afterFloatingChange();
    this.updateSelectionOverlay();
    return "ok";
  }

  /**
   * Grow (dilate) or shrink (erode) the floating mask by whole pixels.
   * Growing pads the box and samples the rim from the home texture;
   * shrinking stays in place and drops an emptied selection. No undo until
   * the merge bakes the result. Transformed floatings refuse with a toast.
   */
  reshapeFloatingSelection(delta: number): "ok" | "transformed" | "none" {
    if (this.denyEditsLocked()) {
      return "none";
    }
    const floating = this.floating;
    if (floating === null || !floating.active) {
      return "none";
    }
    // Growing/shrinking bakes content, so a pending selection cuts first.
    if (!this.materializeFloatingCut()) {
      return "none";
    }
    const steps = Math.abs(Math.floor(delta));
    if (steps < 1) {
      return "ok";
    }
    if (delta > 0) {
      if (!this.padFloatingForRim(steps)) {
        return "transformed";
      }
      floating.mask = dilateSelectionMask(floating.mask, floating.width, floating.height, steps);
    } else {
      floating.mask = erodeSelectionMask(floating.mask, floating.width, floating.height, steps);
    }
    if (countSelectionMask(floating.mask) === 0) {
      this.floating = null;
      // Live adjust sessions target the floating content: shrinking it
      // away ends them as well.
      this.bcSession = null;
      this.hsSession = null;
      this.clearTransformGestures();
      this.disposeFloatingPlane();
      this.updatePreviews();
      this.updateSelectionOverlay();
      this.onLayersChanged?.();
      return "ok";
    }
    floating.maskFull = countSelectionMask(floating.mask) === floating.width * floating.height;
    floating.selectionKind = null;
    this.afterFloatingChange();
    this.updateSelectionOverlay();
    return "ok";
  }

  /**
   * Cut a cell-texture rect out into a floating selection (transparent hole,
   * locks ignored like Delete). Commits any active floating selection first.
   * Returns false for empty or invalid rects.
   */
  private cutRectToFloating(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    kind: "rect" | "ellipse" | null = null,
  ): boolean {
    const layer = this.activeLayer();
    if (layer === null) {
      return false;
    }
    const ensured = this.ensureCellContent(layer.id, this.currentFrame);
    if (ensured === null) {
      return false;
    }
    this.syncLayerRender(layer);
    this.refreshLayerStacking();
    const tex = ensured.texture;
    const minX = Math.max(0, Math.min(x0, x1));
    const minY = Math.max(0, Math.min(y0, y1));
    const maxX = Math.min(tex.width, Math.max(x0, x1) + 1);
    const maxY = Math.min(tex.height, Math.max(y0, y1) + 1);
    if (minX >= maxX || minY >= maxY) {
      return false;
    }
    const width = maxX - minX;
    const height = maxY - minY;
    return this.cutMaskToFloating(tex, minX, minY, width, height, new Uint8Array(width * height).fill(255), kind);
  }

  /**
   * Select masked pixels as a fresh pending floating selection
   * (layer-aligned, identity placement). The layer is left intact: the hole
   * is cut by `materializeFloatingCut` on the first texture-needing
   * operation. Commits any active floating selection first. Returns false
   * for degenerate boxes or an empty mask.
   */
  private cutMaskToFloating(
    tex: { id: string; buffer: Uint8ClampedArray; width: number; height: number },
    minX: number,
    minY: number,
    width: number,
    height: number,
    mask: Uint8Array,
    kind: "rect" | "ellipse" | null = null,
  ): boolean {
    const layer = this.activeLayer();
    if (layer === null || width < 1 || height < 1 || mask.length !== width * height) {
      return false;
    }
    // Selections are the start of a content-edit workflow: do not create
    // one on a layer that cannot be edited.
    if (this.denyEditIfLayerNotEditable(layer.id)) {
      return false;
    }
    if (minX < 0 || minY < 0 || minX + width > tex.width || minY + height > tex.height) {
      return false;
    }
    if (countSelectionMask(mask) === 0) {
      return false;
    }
    this.commitFloating();
    this.floating = {
      buffer: new Uint8ClampedArray(width * height * 4),
      width,
      height,
      mask: mask.slice(),
      maskFull: countSelectionMask(mask) === width * height,
      cx: minX + width / 2,
      cy: minY + height / 2,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      skewX: 0,
      skewY: 0,
      rotationX: 0,
      rotationY: 0,
      flipX: false,
      flipY: false,
      initial: {
        cx: minX + width / 2,
        cy: minY + height / 2,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        skewX: 0,
        skewY: 0,
        rotationX: 0,
        rotationY: 0,
        flipX: false,
        flipY: false,
      },
      layerId: layer.id,
      frame: this.currentFrame,
      textureId: tex.id,
      cutDepth: this.history.undoDepth(),
      active: true,
      pendingCut: true,
      selectionKind: kind,
    };
    this.syncFloatingPlane();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /**
   * Cut the pending selection's masked pixels out of its home texture into
   * the floating buffer (the deferred hole), pushing one history entry.
   * No-op when already materialized; false without a pending selection or
   * when the home texture/box is gone (the selection is dropped then).
   */
  private materializeFloatingCut(): boolean {
    const floating = this.floating;
    if (floating === null || !floating.active) {
      return false;
    }
    if (!floating.pendingCut) {
      return true;
    }
    if (this.denyEditIfLayerNotEditable(floating.layerId)) {
      return false;
    }
    const tex = this.textures.get(floating.textureId);
    if (tex === undefined) {
      this.dropFloating();
      return false;
    }
    const minX = Math.round(floating.cx - floating.width / 2);
    const minY = Math.round(floating.cy - floating.height / 2);
    const width = floating.width;
    const height = floating.height;
    if (minX < 0 || minY < 0 || minX + width > tex.width || minY + height > tex.height) {
      this.dropFloating();
      return false;
    }
    const mask = floating.mask;
    if (mask.length !== width * height || countSelectionMask(mask) === 0) {
      this.dropFloating();
      return false;
    }
    const base = tex.buffer.slice();
    const cut = new Uint8ClampedArray(width * height * 4);
    for (let row = 0; row < height; row += 1) {
      for (let col = 0; col < width; col += 1) {
        if ((mask[row * width + col] ?? 0) === 0) {
          continue;
        }
        const at = ((minY + row) * tex.width + minX + col) * 4;
        cut.set(tex.buffer.subarray(at, at + 4), (row * width + col) * 4);
        tex.buffer[at] = 0;
        tex.buffer[at + 1] = 0;
        tex.buffer[at + 2] = 0;
        tex.buffer[at + 3] = 0;
      }
    }
    const diff = computeImageDiff(base, tex.buffer, tex.width, tex.height);
    if (diff !== null) {
      this.pushHistory({ type: "stroke", layerId: tex.id, diff, cutSelection: true });
    }
    floating.buffer = cut;
    floating.pendingCut = false;
    floating.selectionKind = null;
    floating.cutDepth = this.history.undoDepth();
    this.markTextureViewsDirty(tex.id);
    this.syncAllLayerRenders();
    this.syncFloatingPlane();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /**
   * Combine a freshly dragged rect with the active floating selection at
   * the pixel level, keeping a single layer-aligned floating selection:
   * - union: selected = old pixels plus the new rect (cut out of the layer);
   * - intersect: selected = overlap only, the rest is restored to the layer
   *   (empty overlap clears the selection, i.e. merges everything back);
   * - subtract: the new rect is restored to the layer and removed from the
   *   selection (no overlap leaves everything untouched).
   * Nearest sampling matches the merge mapping, so untransformed floatings
   * combine bit-exactly. One history entry covers layer changes. Returns
   * false when there is nothing to combine with.
   */
  private combineRectWithFloating(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    mode: "union" | "intersect" | "subtract",
    kind: "rect" | "ellipse" | null = null,
  ): boolean {
    const layer = this.activeLayer();
    if (layer === null) {
      return false;
    }
    const ensured = this.ensureCellContent(layer.id, this.currentFrame);
    if (ensured === null) {
      return false;
    }
    this.syncLayerRender(layer);
    this.refreshLayerStacking();
    const tex = ensured.texture;
    const next = clampSelectionRect(normalizeSelectionRect(x0, y0, x1, y1), tex.width, tex.height);
    if (next === null) {
      if (mode === "intersect" && this.combinableFloating(tex) !== null) {
        this.commitFloating();
      }
      return true;
    }
    const width = next.maxX - next.minX;
    const height = next.maxY - next.minY;
    return this.combineMaskWithFloating(
      tex,
      next.minX,
      next.minY,
      width,
      height,
      new Uint8Array(width * height).fill(255),
      mode,
      kind,
    );
  }

  /**
   * Boolean-combine a new mask with a pending (mask-only) floating
   * selection: pure mask algebra, no layer pixels move and no history is
   * pushed. The box grows to fit unions; empty results clear the selection.
   */
  private combineMaskWithPending(
    floating: GnumarusFloatingSelection,
    tex: { id: string; buffer: Uint8ClampedArray; width: number; height: number },
    nx: number,
    ny: number,
    nw: number,
    nh: number,
    newMask: Uint8Array,
    mode: "union" | "intersect" | "subtract",
  ): boolean {
    if (nw < 1 || nh < 1 || newMask.length !== nw * nh || countSelectionMask(newMask) === 0) {
      if (mode === "intersect") {
        this.dropFloating();
        this.render();
      }
      return true;
    }
    const fx0 = Math.round(floating.cx - floating.width / 2);
    const fy0 = Math.round(floating.cy - floating.height / 2);
    const fx1 = fx0 + floating.width;
    const fy1 = fy0 + floating.height;
    let minX: number;
    let minY: number;
    let maxX: number;
    let maxY: number;
    if (mode === "union") {
      minX = Math.max(0, Math.min(fx0, nx));
      minY = Math.max(0, Math.min(fy0, ny));
      maxX = Math.min(tex.width, Math.max(fx1, nx + nw));
      maxY = Math.min(tex.height, Math.max(fy1, ny + nh));
    } else if (mode === "intersect") {
      minX = Math.max(fx0, nx);
      minY = Math.max(fy0, ny);
      maxX = Math.min(fx1, nx + nw);
      maxY = Math.min(fy1, ny + nh);
    } else {
      // Subtract keeps the original box and only clears the new rect.
      minX = Math.max(0, fx0);
      minY = Math.max(0, fy0);
      maxX = Math.min(tex.width, fx1);
      maxY = Math.min(tex.height, fy1);
    }
    if (minX >= maxX || minY >= maxY) {
      this.dropFloating();
      this.render();
      return true;
    }
    const width = maxX - minX;
    const height = maxY - minY;
    const mask = new Uint8Array(width * height);
    const oldAt = (x: number, y: number): number =>
      x >= fx0 && x < fx1 && y >= fy0 && y < fy1
        ? (floating.mask[(y - fy0) * floating.width + (x - fx0)] ?? 0)
        : 0;
    const newAt = (x: number, y: number): number =>
      x >= nx && x < nx + nw && y >= ny && y < ny + nh
        ? (newMask[(y - ny) * nw + (x - nx)] ?? 0)
        : 0;
    for (let y = minY; y < maxY; y += 1) {
      for (let x = minX; x < maxX; x += 1) {
        const kept =
          mode === "union"
            ? oldAt(x, y) !== 0 || newAt(x, y) !== 0
            : mode === "intersect"
              ? oldAt(x, y) !== 0 && newAt(x, y) !== 0
              : oldAt(x, y) !== 0 && newAt(x, y) === 0;
        if (kept) {
          mask[(y - minY) * width + (x - minX)] = 255;
        }
      }
    }
    if (countSelectionMask(mask) === 0) {
      this.dropFloating();
      this.render();
      return true;
    }
    floating.buffer = new Uint8ClampedArray(width * height * 4);
    floating.width = width;
    floating.height = height;
    floating.mask = mask;
    floating.maskFull = countSelectionMask(mask) === width * height;
    floating.cx = minX + width / 2;
    floating.cy = minY + height / 2;
    floating.rotation = 0;
    floating.scaleX = 1;
    floating.scaleY = 1;
    floating.skewX = 0;
    floating.skewY = 0;
    floating.rotationX = 0;
    floating.rotationY = 0;
    floating.flipX = false;
    floating.flipY = false;
    floating.initial = {
      cx: minX + width / 2,
      cy: minY + height / 2,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      skewX: 0,
      skewY: 0,
      rotationX: 0,
      rotationY: 0,
      flipX: false,
      flipY: false,
    };
    floating.selectionKind = null;
    this.syncFloatingPlane();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /** Floating selection eligible for boolean ops on the given texture, or null. */
  private combinableFloating(tex: { id: string }): GnumarusFloatingSelection | null {
    const layer = this.activeLayer();
    const floating = this.floating;
    if (layer === null || floating === null || !floating.active) {
      return null;
    }
    if (
      floating.layerId !== layer.id ||
      floating.frame !== this.currentFrame ||
      floating.textureId !== tex.id ||
      floating.buffer.length !== floating.width * floating.height * 4 ||
      floating.mask.length !== floating.width * floating.height
    ) {
      return null;
    }
    return floating;
  }

  /**
   * Combine a new selection mask (layer-space box) with the active floating
   * selection: same union/intersect/subtract semantics as
   * combineRectWithFloating, generalized beyond rectangles.
   */
  private combineMaskWithFloating(
    tex: { id: string; buffer: Uint8ClampedArray; width: number; height: number },
    nx: number,
    ny: number,
    nw: number,
    nh: number,
    newMask: Uint8Array,
    mode: "union" | "intersect" | "subtract",
    kind: "rect" | "ellipse" | null = null,
  ): boolean {
    const floating = this.combinableFloating(tex);
    if (floating === null) {
      // Combining with nothing yields the drawn shape itself, exactly like
      // the rectangular tool's cut fallback.
      return this.cutMaskToFloating(tex, nx, ny, nw, nh, newMask, kind);
    }
    if (floating.pendingCut) {
      // Mask-only boolean op: the layer is intact, so no pixels move.
      return this.combineMaskWithPending(floating, tex, nx, ny, nw, nh, newMask, mode);
    }
    if (nw < 1 || nh < 1 || newMask.length !== nw * nh || countSelectionMask(newMask) === 0) {
      if (mode === "intersect") {
        this.commitFloating();
      }
      return true;
    }
    const box: GnumarusSelectionRect = { minX: nx, minY: ny, maxX: nx + nw, maxY: ny + nh };
    const placement = this.floatingPlacement(floating);
    // Membership of a layer pixel in the old selection, nearest-mapped
    // exactly like the merge loop below.
    const epsilon = 1e-6;
    const inOld = (x: number, y: number): { sx: number; sy: number } | null => {
      const local = inverseSelectionPoint(placement, x + 0.5, y + 0.5);
      if (local === null) {
        return null;
      }
      const sx = Math.floor(local.x + epsilon);
      const sy = Math.floor(local.y + epsilon);
      if (sx < 0 || sy < 0 || sx >= floating.width || sy >= floating.height) {
        return null;
      }
      if ((floating.mask[sy * floating.width + sx] ?? 0) === 0) {
        return null;
      }
      return { sx, sy };
    };
    const inNew = (x: number, y: number): boolean =>
      x >= nx &&
      x < nx + nw &&
      y >= ny &&
      y < ny + nh &&
      (newMask[(y - ny) * nw + (x - nx)] ?? 0) !== 0;
    if (mode === "intersect") {
      const overlap = intersectSelectionRects(
        {
          minX: Math.max(0, Math.floor(selectionCornerBox(placement).minX)),
          minY: Math.max(0, Math.floor(selectionCornerBox(placement).minY)),
          maxX: Math.min(tex.width, Math.ceil(selectionCornerBox(placement).maxX)),
          maxY: Math.min(tex.height, Math.ceil(selectionCornerBox(placement).maxY)),
        },
        box,
      );
      if (overlap === null) {
        this.commitFloating();
        return true;
      }
      // Tighten to pixels that are actually selected, so rotated floatings
      // keep only their true overlap.
      let tight: GnumarusSelectionRect | null = null;
      for (let y = overlap.minY; y < overlap.maxY; y += 1) {
        for (let x = overlap.minX; x < overlap.maxX; x += 1) {
          if (inOld(x, y) !== null) {
            tight =
              tight === null
                ? { minX: x, minY: y, maxX: x + 1, maxY: y + 1 }
                : {
                    minX: Math.min(tight.minX, x),
                    minY: Math.min(tight.minY, y),
                    maxX: Math.max(tight.maxX, x + 1),
                    maxY: Math.max(tight.maxY, y + 1),
                  };
          }
        }
      }
      if (tight === null) {
        this.commitFloating();
        return true;
      }
      const base = tex.buffer.slice();
      const width = tight.maxX - tight.minX;
      const height = tight.maxY - tight.minY;
      const cut = new Uint8ClampedArray(width * height * 4);
      const mask = new Uint8Array(width * height).fill(255);
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const hit = inOld(tight.minX + x, tight.minY + y);
          if (hit === null) {
            mask[y * width + x] = 0;
            continue;
          }
          const source = (hit.sy * floating.width + hit.sx) * 4;
          cut.set(floating.buffer.subarray(source, source + 4), (y * width + x) * 4);
        }
      }
      // Restore the non-overlapping old pixels to the layer.
      for (let y = 0; y < floating.height; y += 1) {
        for (let x = 0; x < floating.width; x += 1) {
          if ((floating.mask[y * floating.width + x] ?? 0) === 0) {
            continue;
          }
          const home = forwardSelectionPoint(placement, x + 0.5, y + 0.5);
          const dx = Math.floor(home.x);
          const dy = Math.floor(home.y);
          if (dx < tight.minX || dx >= tight.maxX || dy < tight.minY || dy >= tight.maxY) {
            if (dx >= 0 && dy >= 0 && dx < tex.width && dy < tex.height) {
              const source = (y * floating.width + x) * 4;
              const dest = (dy * tex.width + dx) * 4;
              tex.buffer[dest] = floating.buffer[source]!;
              tex.buffer[dest + 1] = floating.buffer[source + 1]!;
              tex.buffer[dest + 2] = floating.buffer[source + 2]!;
              tex.buffer[dest + 3] = floating.buffer[source + 3]!;
            }
          }
        }
      }
      return this.replaceFloating(tex, base, cut, tight.minX, tight.minY, width, height, mask);
    }
    if (mode === "subtract") {
      // No selected pixel inside the new rect: nothing changes.
      let touches = false;
      for (let y = box.minY; y < box.maxY && !touches; y += 1) {
        for (let x = box.minX; x < box.maxX; x += 1) {
          if (inOld(x, y) !== null) {
            touches = true;
            break;
          }
        }
      }
      if (!touches) {
        return true;
      }
      const base = tex.buffer.slice();
      const oldBox = {
        minX: Math.max(0, Math.floor(selectionCornerBox(placement).minX)),
        minY: Math.max(0, Math.floor(selectionCornerBox(placement).minY)),
        maxX: Math.min(tex.width, Math.ceil(selectionCornerBox(placement).maxX)),
        maxY: Math.min(tex.height, Math.ceil(selectionCornerBox(placement).maxY)),
      };
      const width = Math.max(1, oldBox.maxX - oldBox.minX);
      const height = Math.max(1, oldBox.maxY - oldBox.minY);
      const cut = new Uint8ClampedArray(width * height * 4);
      const mask = new Uint8Array(width * height);
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const hit = inOld(oldBox.minX + x, oldBox.minY + y);
          if (hit === null || inNew(oldBox.minX + x, oldBox.minY + y)) {
            continue;
          }
          const source = (hit.sy * floating.width + hit.sx) * 4;
          cut.set(floating.buffer.subarray(source, source + 4), (y * width + x) * 4);
          mask[y * width + x] = 255;
        }
      }
      // Restore the subtracted pixels to the layer from the floating buffer.
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const gx = oldBox.minX + x;
          const gy = oldBox.minY + y;
          if (!inNew(gx, gy)) {
            continue;
          }
          const hit = inOld(gx, gy);
          if (hit === null) {
            continue;
          }
          const source = (hit.sy * floating.width + hit.sx) * 4;
          const dest = (gy * tex.width + gx) * 4;
          tex.buffer[dest] = floating.buffer[source]!;
          tex.buffer[dest + 1] = floating.buffer[source + 1]!;
          tex.buffer[dest + 2] = floating.buffer[source + 2]!;
          tex.buffer[dest + 3] = floating.buffer[source + 3]!;
        }
      }
      return this.replaceFloating(tex, base, cut, oldBox.minX, oldBox.minY, width, height, mask);
    }
    // Union: bounding box of both, old pixels plus the new rect cut out.
    const oldBox = {
      minX: Math.max(0, Math.floor(selectionCornerBox(placement).minX)),
      minY: Math.max(0, Math.floor(selectionCornerBox(placement).minY)),
      maxX: Math.min(tex.width, Math.ceil(selectionCornerBox(placement).maxX)),
      maxY: Math.min(tex.height, Math.ceil(selectionCornerBox(placement).maxY)),
    };
    const unionBox = isEmptySelectionRect(oldBox) ? box : unionSelectionBox(oldBox, box);
    const base = tex.buffer.slice();
    const width = Math.max(1, unionBox.maxX - unionBox.minX);
    const height = Math.max(1, unionBox.maxY - unionBox.minY);
    const cut = new Uint8ClampedArray(width * height * 4);
    const mask = new Uint8Array(width * height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const gx = unionBox.minX + x;
        const gy = unionBox.minY + y;
        const hit = inOld(gx, gy);
        if (hit !== null) {
          const source = (hit.sy * floating.width + hit.sx) * 4;
          cut.set(floating.buffer.subarray(source, source + 4), (y * width + x) * 4);
          mask[y * width + x] = 255;
        } else if (inNew(gx, gy)) {
          const source = (gy * tex.width + gx) * 4;
          cut.set(tex.buffer.subarray(source, source + 4), (y * width + x) * 4);
          mask[y * width + x] = 255;
          tex.buffer[source] = 0;
          tex.buffer[source + 1] = 0;
          tex.buffer[source + 2] = 0;
          tex.buffer[source + 3] = 0;
        }
      }
    }
    return this.replaceFloating(tex, base, cut, unionBox.minX, unionBox.minY, width, height, mask);
  }

  /**
   * Swap the active floating selection for a freshly assembled layer-aligned
   * one (identity placement at its box), pushing a single history entry for
   * the layer changes. Used by the boolean selection ops.
   */
  private replaceFloating(
    tex: { id: string; buffer: Uint8ClampedArray; width: number; height: number },
    base: Uint8ClampedArray,
    cut: Uint8ClampedArray,
    minX: number,
    minY: number,
    width: number,
    height: number,
    mask: Uint8Array,
  ): boolean {
    const layer = this.activeLayer();
    if (layer === null) {
      return false;
    }
    const diff = computeImageDiff(base, tex.buffer, tex.width, tex.height);
    if (diff !== null) {
      this.pushHistory({ type: "stroke", layerId: tex.id, diff, cutSelection: true });
    }
    this.floating = {
      buffer: cut,
      width,
      height,
      mask,
      maskFull: countSelectionMask(mask) === width * height,
      cx: minX + width / 2,
      cy: minY + height / 2,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      skewX: 0,
      skewY: 0,
      rotationX: 0,
      rotationY: 0,
      flipX: false,
      flipY: false,
      initial: {
        cx: minX + width / 2,
        cy: minY + height / 2,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        skewX: 0,
        skewY: 0,
        rotationX: 0,
        rotationY: 0,
        flipX: false,
        flipY: false,
      },
      layerId: layer.id,
      frame: this.currentFrame,
      textureId: tex.id,
      cutDepth: this.history.undoDepth(),
      active: true,
      pendingCut: false,
      selectionKind: null,
    };
    this.markTextureViewsDirty(tex.id);
    this.syncAllLayerRenders();
    this.syncFloatingPlane();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /** Cut the whole current-cell texture into a floating selection. */
  /**
   * Grab-everything gestures (double-click empty cell, transform-tool
   * fallback) always move pixels, so the whole-texture selection cuts
   * immediately instead of staying pending.
   */
  private cutAllToFloating(): boolean {
    const layer = this.activeLayer();
    if (layer === null || layer.width < 1 || layer.height < 1) {
      return false;
    }
    if (!this.cutRectToFloating(0, 0, layer.width - 1, layer.height - 1)) {
      return false;
    }
    return this.materializeFloatingCut();
  }

  /**
   * Keep floating activation in sync with undo/redo: popping the cut entry
   * deactivates (content kept aside); redoing it back reactivates.
   */
  private syncFloatingWithHistory(): void {
    const floating = this.floating;
    if (floating === null) {
      return;
    }
    const depth = this.history.undoDepth();
    if (floating.active && depth < floating.cutDepth) {
      floating.active = false;
    } else if (!floating.active && depth >= floating.cutDepth) {
      floating.active = true;
    }
    this.syncFloatingPlane();
    this.updatePreviews();
  }

  private disposeFloatingPlane(): void {
    if (this.floatingPlane !== null) {
      this.scene.remove(this.floatingPlane);
      this.floatingPlane = null;
    }
    if (this.floatingMaterial !== null) {
      this.floatingMaterial.dispose();
      this.floatingMaterial = null;
    }
    if (this.floatingTexture !== null) {
      this.floatingTexture.dispose();
      this.floatingTexture = null;
    }
    this.floatingPlaneFor = null;
  }

  /** Clear every in-progress selection gesture (move/resize/rotate/skew/tap). */
  private clearTransformGestures(): void {
    this.moveDrag = null;
    this.resizeDrag = null;
    this.rotateDrag = null;
    this.skewDrag = null;
    this.centerTap = null;
    this.flipTap = null;
    this.layerResizeDrag = null;
    this.layerRotateDrag = null;
    this.layerSkewDrag = null;
    this.layerCenterTap = null;
    this.layerFlipTap = null;
    this.trackballDrag = null;
    this.rot3dCenterTap = null;
    this.axisDrag = null;
  }

  /** Clear in-progress drags at stroke end, keeping a pending center tap. */
  private clearTransformDrags(): void {
    this.moveDrag = null;
    this.resizeDrag = null;
    this.rotateDrag = null;
    this.skewDrag = null;
    this.layerResizeDrag = null;
    this.layerRotateDrag = null;
    this.layerSkewDrag = null;
    this.trackballDrag = null;
    this.axisDrag = null;
  }

  /** (Re)create, position and show/hide the floating content plane. */
  private syncFloatingPlane(): void {
    const floating = this.floating;
    if (floating === null || !floating.active || !this.floatingHomeVisible()) {
      if (this.floatingPlane !== null) {
        this.floatingPlane.visible = false;
      }
      return;
    }
    // Rebuild when the floating changes identity OR swaps its pixel buffer
    // (materialize/resize/combine allocate a fresh array in place): the
    // texture would otherwise keep showing the previous bytes.
    if (
      this.floatingPlane === null ||
      this.floatingPlaneFor !== floating ||
      this.floatingTexture === null ||
      (this.floatingTexture.image as unknown as { data?: unknown }).data !== floating.buffer
    ) {
      this.disposeFloatingPlane();
      const texture = new THREE.DataTexture(floating.buffer, floating.width, floating.height);
      texture.magFilter = THREE.NearestFilter;
      texture.minFilter = THREE.NearestFilter;
      texture.generateMipmaps = false;
      texture.flipY = true;
      texture.needsUpdate = true;
      const material = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: texture },
          uOpacity: { value: 1 },
          uGrayscale: { value: this.grayscaleUniformValue() },
        },
        vertexShader: LAYER_VERTEX_SHADER,
        fragmentShader: LAYER_FRAGMENT_SHADER,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
      });
      const plane = new THREE.Mesh(this.sharedGeometry, material);
      plane.matrixAutoUpdate = false;
      this.scene.add(plane);
      this.floatingPlane = plane;
      this.floatingMaterial = material;
      this.floatingTexture = texture;
      this.floatingPlaneFor = floating;
    }
    const layer = this.activeLayer();
    if (layer === null) {
      this.floatingPlane.visible = false;
      return;
    }
    // Position the unit quad with the same normalized convention as
    // writePlaneMatrix (center-based basis with flipped V), mapping through
    // the floating placement instead of the identity map. Anything else
    // shifts the content by half its size and mirrors it vertically.
    const placement = this.floatingPlacement(floating);
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const local: GnumarusRect = { left: 0, top: 0, width: w, height: h };
    const view = this.viewTransform();
    const at = (lx: number, ly: number): { x: number; y: number } => {
      const home = forwardSelectionPoint(placement, (lx + 0.5) * floating.width, (0.5 - ly) * floating.height);
      const projected = layerImageToProject(home.x, home.y, layer.width, layer.height, layer.transform);
      return projectToScreen(projected.x, projected.y, local, view);
    };
    const o = at(0, 0);
    const ex = at(1, 0);
    const ey = at(0, 1);
    const elements = this.floatingPlane.matrix.elements;
    elements[0] = ex.x - o.x;
    elements[1] = -(ex.y - o.y);
    elements[2] = 0;
    elements[3] = 0;
    elements[4] = ey.x - o.x;
    elements[5] = -(ey.y - o.y);
    elements[6] = 0;
    elements[7] = 0;
    elements[8] = 0;
    elements[9] = 0;
    elements[10] = 1;
    elements[11] = 0;
    elements[12] = o.x - w / 2;
    elements[13] = h / 2 - o.y;
    elements[14] = this.layers.length * 0.01 + 0.01;
    elements[15] = 1;
    this.floatingPlane.matrixWorldNeedsUpdate = true;
    // Always composite above every layer plane: transparent passes sort by
    // renderOrder first, and the default 0 would sink the selection below
    // higher layers. Reassert every sync: layers come and go under it.
    this.floatingPlane.renderOrder = this.layers.length;
    this.floatingPlane.visible = true;
  }

  /**
   * Paint one stabilized brush segment `from -> to` in layer-image space.
   * Uses the same brush/AA/blend/accumulate paths as unstabilized strokes.
   */
  private paintStabilizedSegment(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    from: { x: number; y: number },
    to: { x: number; y: number },
  ): void {    // Quantize like toImagePixel for the aliased path so stabilized strokes
    // land on the same pixels as unstabilized ones (pixel x covers [x, x+1)).
    const qx0 = this.brushAntialias ? from.x : Math.floor(from.x);
    const qy0 = this.brushAntialias ? from.y : Math.floor(from.y);
    const qx1 = this.brushAntialias ? to.x : Math.floor(to.x);
    const qy1 = this.brushAntialias ? to.y : Math.floor(to.y);
    const size = this.pressureBrushSize();
    const color = this.pressureBrushColor();
    const gate = this.combinePaintGates(this.pixelArtGate(color), this.selectionPaintGate(tex));
    // Dithered dabs keep full opacity: pressure already thins the pattern.
    const paint = ditherPaintColor(this.color, color, this.brushDither);
    if (this.tool === "brush" && this.brushSource === "selection" && this.selectionBrush !== null) {
      this.paintSelectionStroke(tex, locked, qx0, qy0, qx1, qy1, gate);
      if (this.symmetryMode !== "off") {
        for (const mirror of mirrorSegmentEndsOnAxis(qx0, qy0, qx1, qy1, this.symmetryCenter.x, this.symmetryCenter.y, this.symmetryMode)) {
          this.paintSelectionStroke(tex, locked, mirror.x0, mirror.y0, mirror.x1, mirror.y1, gate);
        }
      }
      return;
    }
    if (this.isRetouchShade()) {
      if (this.brushPixelPerfectActive()) {
        this.paintBrushLine(tex, locked, qx0, qy0, qx1, qy1);
        return;
      }
      if (this.brushTipKind !== "pixel") {
        this.paintShadeSegment(tex, locked, from.x, from.y, to.x, to.y);
        return;
      }
      const shadeEnds = [
        { x0: qx0, y0: qy0, x1: qx1, y1: qy1 },
        ...(this.symmetryMode === "off"
          ? []
          : mirrorSegmentEndsOnAxis(qx0, qy0, qx1, qy1, this.symmetryCenter.x, this.symmetryCenter.y, this.symmetryMode)),
      ];
      if (!this.accumulate && this.strokeBase !== null && this.strokeMask !== null) {
        let dirty: GnumarusDabDirtyRect | null = null;
        const reach = this.dabReach(size);
        for (const end of shadeEnds) {
          stampSegmentCoverage(
            this.strokeMask,
            tex.width,
            tex.height,
            end.x0,
            end.y0,
            end.x1,
            end.y1,
            size,
            this.brushShape,
            this.brushAntialias,
            this.wrapMode,
            this.maxBrushSize,
            gate,
            this.brushAngle,
          );
          dirty = this.unionDabDirty(
            this.unionDabDirty(dirty, end.x0, end.y0, reach),
            end.x1,
            end.y1,
            reach,
          );
        }
        this.repaintRetouchShadeFromMask(tex, this.strokeBase, this.strokeMask, locked, dirty);
        return;
      }
      for (const end of shadeEnds) {
        if (this.brushAntialias && this.brushShape !== "line" && !(this.brushShape === "square" && this.brushAngle !== 0)) {
          this.drawShadeLineSegmentAA(tex, locked, end.x0, end.y0, end.x1, end.y1, size, gate);
        } else {
          this.drawShadeLineSegmentAliased(tex, locked, end.x0, end.y0, end.x1, end.y1, size, gate);
        }
      }
      return;
    }
    if (this.isRetouchBlur()) {
      if (this.brushPixelPerfectActive()) {
        this.paintBrushLine(tex, locked, qx0, qy0, qx1, qy1);
        return;
      }
      if (this.brushTipKind !== "pixel") {
        this.paintBlurSegment(tex, locked, from.x, from.y, to.x, to.y);
        return;
      }
      const blurEnds = [
        { x0: qx0, y0: qy0, x1: qx1, y1: qy1 },
        ...(this.symmetryMode === "off"
          ? []
          : mirrorSegmentEndsOnAxis(qx0, qy0, qx1, qy1, this.symmetryCenter.x, this.symmetryCenter.y, this.symmetryMode)),
      ];
      if (!this.accumulate && this.strokeBase !== null && this.strokeMask !== null) {
        let dirty: GnumarusDabDirtyRect | null = null;
        const reach = this.dabReach(size);
        for (const end of blurEnds) {
          stampSegmentCoverage(
            this.strokeMask,
            tex.width,
            tex.height,
            end.x0,
            end.y0,
            end.x1,
            end.y1,
            size,
            this.brushShape,
            this.brushAntialias,
            this.wrapMode,
            this.maxBrushSize,
            gate,
            this.brushAngle,
          );
          dirty = this.unionDabDirty(
            this.unionDabDirty(dirty, end.x0, end.y0, reach),
            end.x1,
            end.y1,
            reach,
          );
        }
        this.repaintBlurFromMask(tex, this.strokeBase, this.strokeMask, locked, dirty);
        return;
      }
      for (const end of blurEnds) {
        if (this.brushAntialias && this.brushShape !== "line" && !(this.brushShape === "square" && this.brushAngle !== 0)) {
          this.drawBlurLineSegmentAA(tex, locked, end.x0, end.y0, end.x1, end.y1, size, gate);
        } else {
          this.drawBlurLineSegmentAliased(tex, locked, end.x0, end.y0, end.x1, end.y1, size, gate);
        }
      }
      return;
    }
    if (this.isRetouchClone()) {
      if (this.brushPixelPerfectActive()) {
        this.paintBrushLine(tex, locked, qx0, qy0, qx1, qy1);
        return;
      }
      if (this.brushTipKind !== "pixel") {
        this.paintCloneSegment(tex, locked, from.x, from.y, to.x, to.y);
        return;
      }
      const cloneEnds = [
        { x0: qx0, y0: qy0, x1: qx1, y1: qy1 },
        ...(this.symmetryMode === "off"
          ? []
          : mirrorSegmentEndsOnAxis(qx0, qy0, qx1, qy1, this.symmetryCenter.x, this.symmetryCenter.y, this.symmetryMode)),
      ];
      for (const end of cloneEnds) {
        if (this.brushAntialias && this.brushShape !== "line" && !(this.brushShape === "square" && this.brushAngle !== 0)) {
          this.drawCloneLineSegmentAA(tex, locked, end.x0, end.y0, end.x1, end.y1, size, gate);
        } else {
          this.drawCloneLineSegmentAliased(tex, locked, end.x0, end.y0, end.x1, end.y1, size, gate);
        }
      }
      return;
    }
    if (this.isRetouchRecolor()) {
      if (this.brushPixelPerfectActive()) {
        this.paintBrushLine(tex, locked, qx0, qy0, qx1, qy1);
        return;
      }
      if (this.brushTipKind !== "pixel") {
        this.paintRecolorSegment(tex, locked, from.x, from.y, to.x, to.y);
        return;
      }
      const recolorEnds = [
        { x0: qx0, y0: qy0, x1: qx1, y1: qy1 },
        ...(this.symmetryMode === "off"
          ? []
          : mirrorSegmentEndsOnAxis(qx0, qy0, qx1, qy1, this.symmetryCenter.x, this.symmetryCenter.y, this.symmetryMode)),
      ];
      for (const end of recolorEnds) {
        if (this.brushAntialias && this.brushShape !== "line" && !(this.brushShape === "square" && this.brushAngle !== 0)) {
          this.drawRecolorLineSegmentAA(tex, locked, end.x0, end.y0, end.x1, end.y1, size, gate);
        } else {
          this.drawRecolorLineSegmentAliased(tex, locked, end.x0, end.y0, end.x1, end.y1, size, gate);
        }
      }
      return;
    }
    if (this.isRetouchJumble()) {
      if (this.brushPixelPerfectActive()) {
        this.paintBrushLine(tex, locked, qx0, qy0, qx1, qy1);
        return;
      }
      if (this.brushTipKind !== "pixel") {
        this.paintJumbleSegment(tex, locked, from.x, from.y, to.x, to.y);
        return;
      }
      const jumbleEnds = [
        { x0: qx0, y0: qy0, x1: qx1, y1: qy1 },
        ...(this.symmetryMode === "off"
          ? []
          : mirrorSegmentEndsOnAxis(qx0, qy0, qx1, qy1, this.symmetryCenter.x, this.symmetryCenter.y, this.symmetryMode)),
      ];
      for (const end of jumbleEnds) {
        if (this.brushAntialias && this.brushShape !== "line" && !(this.brushShape === "square" && this.brushAngle !== 0)) {
          this.drawJumbleLineSegmentAA(tex, locked, end.x0, end.y0, end.x1, end.y1, size, gate);
        } else {
          this.drawJumbleLineSegmentAliased(tex, locked, end.x0, end.y0, end.x1, end.y1, size, gate);
        }
      }
      return;
    }
    if (this.brushPixelPerfectActive()) {
      this.paintBrushLine(tex, locked, qx0, qy0, qx1, qy1);
      return;
    }
    if (this.brushTipKind !== "pixel") {
      this.paintPaintSegment(tex, locked, from.x, from.y, to.x, to.y);
      return;
    }
    const shade = this.shadeModeActive();
    if (shade && this.strokeBase !== null && this.strokeMask !== null) {
      const reach = this.dabReach(size);
      let dirty: GnumarusDabDirtyRect | null = null;
      const ends = [
        { x0: qx0, y0: qy0, x1: qx1, y1: qy1 },
        ...(this.symmetryMode === "off"
          ? []
          : mirrorSegmentEndsOnAxis(qx0, qy0, qx1, qy1, this.symmetryCenter.x, this.symmetryCenter.y, this.symmetryMode)),
      ];
      for (const end of ends) {
        stampSegmentCoverage(
          this.strokeMask,
          tex.width,
          tex.height,
          end.x0,
          end.y0,
          end.x1,
          end.y1,
          size,
          this.brushShape,
          this.brushAntialias,
          this.wrapMode,
          this.maxBrushSize,
          gate,
          this.brushAngle,
        );
        dirty = this.unionDabDirty(
          this.unionDabDirty(dirty, end.x0, end.y0, reach),
          end.x1,
          end.y1,
          reach,
        );
      }
      this.repaintShadeFromMask(tex, this.strokeBase, this.strokeMask, locked, dirty);
      return;
    }
    if (!this.accumulate && this.strokeBase !== null && this.strokeMask !== null) {
      const ends = [
        { x0: qx0, y0: qy0, x1: qx1, y1: qy1 },
        ...(this.symmetryMode === "off"
          ? []
          : mirrorSegmentEndsOnAxis(qx0, qy0, qx1, qy1, this.symmetryCenter.x, this.symmetryCenter.y, this.symmetryMode)),
      ];
      let dirty: GnumarusDabDirtyRect | null = null;
      const reach = this.dabReach(size);
      for (const end of ends) {
        stampSegmentCoverage(
          this.strokeMask,
          tex.width,
          tex.height,
          end.x0,
          end.y0,
          end.x1,
          end.y1,
          size,
          this.brushShape,
          this.brushAntialias,
          this.wrapMode,
          this.maxBrushSize,
          gate,
          this.brushAngle,
        );
        dirty = this.unionDabDirty(
          this.unionDabDirty(dirty, end.x0, end.y0, reach),
          end.x1,
          end.y1,
          reach,
        );
      }
      this.repaintFromMask(tex, this.strokeBase, this.strokeMask, locked, paint, dirty);
      return;
    }
    // The aliased rasterizer walks integer pixels with Bresenham and only
    // terminates on integer endpoints (see drawCubicBezier).
    // The smoothed path keeps floats.
    const lineEnds = [
      { x0: qx0, y0: qy0, x1: qx1, y1: qy1 },
      ...(this.symmetryMode === "off"
        ? []
        : mirrorSegmentEndsOnAxis(qx0, qy0, qx1, qy1, this.symmetryCenter.x, this.symmetryCenter.y, this.symmetryMode)),
    ];
    for (const end of lineEnds) {
      drawLineSegment(
        tex.buffer,
        tex.width,
        tex.height,
        end.x0,
        end.y0,
        end.x1,
        end.y1,
        size,
        this.brushShape,
        this.brushAntialias,
        paint,
        locked,
        this.blendMode,
        this.wrapMode,
        this.maxBrushSize,
        gate,
        this.brushAngle,
      );
    }
  }

  private stopFollowLoop(): void {
    if (this.followLoopId !== null) {
      cancelAnimationFrame(this.followLoopId);
      this.followLoopId = null;
    }
  }

  private ensureFollowLoop(): void {
    if (!this.stabilizerNeedsLoop() || this.followLoopId !== null || this.disposed) {
      return;
    }
    if (this.stabilizerPos === null || this.stabilizerTarget === null) {
      return;
    }
    if (stabilizerDistance(this.stabilizerPos, this.stabilizerTarget) < 1e-3) {
      return;
    }
    this.followLoopId = requestAnimationFrame(() => {
      this.followLoopId = null;
      this.followTick();
    });
  }

  /**
   * Catch-up tick for follow mode: the paint focus keeps chasing the last
   * cursor target even between pointer events, painting while the button
   * is held and updating only the preview while hovering.
   */
  private followTick(): void {
    if (this.disposed || !this.stabilizerNeedsLoop()) {
      return;
    }
    const pos = this.stabilizerPos;
    const target = this.stabilizerTarget;
    if (pos === null || target === null) {
      return;
    }
    if (stabilizerDistance(pos, target) < 1e-3) {
      this.updatePreviews();
      return;
    }
    const next = this.stabilizerStep(pos, target);
    this.stabilizerPos = next;
    if (this.drawing && this.strokeLayerId !== null) {
      const layer = this.activeLayer();
      const tex = this.textures.get(this.strokeLayerId);
      if (layer !== null && tex !== undefined) {
        this.paintStabilizedSegment(tex, layer.lockedChannels, pos, next);
        this.scheduleStrokeRender(tex.id);
        this.onPixelsChanged();
      }
    }
    this.updatePreviews();
    this.ensureFollowLoop();
  }

  /**
   * Map a layer-image point back to client coordinates for the stabilizer
   * overlay. Returns null when the layer or view is unavailable.
   */
  private stabilizerPosToClient(point: { x: number; y: number }): { x: number; y: number } | null {
    const layer = this.activeLayer();
    if (layer === null || layer.width < 1 || layer.height < 1) {
      return null;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    const project = layerImageToProject(point.x, point.y, layer.width, layer.height, layer.transform);
    return projectToScreen(
      project.x,
      project.y,
      { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      this.viewTransform(),
    );
  }

  /**
   * Set up per-stroke brush state for an atomic committed stroke (line and
   * curve commits): snapshot base, union mask when needed, fresh dab and
   * pixel-perfect state, and the stroke pressure for this commit.
   */
  private beginCommittedBrushStroke(tex: GnumarusTextureEntry, pressure: number): void {
    this.strokeBase = tex.buffer.slice();
    this.strokeLayerId = tex.id;
    if (!this.accumulate || this.shadeModeActive()) {
      this.strokeMask = new Uint8Array(tex.width * tex.height);
    }
    this.resetBrushPixelPerfect();
    this.resetPaintStroke();
    this.strokePressure = pressure;
  }

  /**
   * Finish an atomic committed stroke: push one history entry when pixels
   * changed and clear all stroke state (mirrors the pointerup endStroke).
   */
  private finishCommittedBrushStroke(tex: GnumarusTextureEntry): boolean {
    const base = this.strokeBase;
    let pushed = false;
    if (base !== null) {
      const diff = computeImageDiff(base, tex.buffer, tex.width, tex.height);
      if (diff !== null) {
        this.pushHistory({ type: "stroke", layerId: tex.id, diff });
        pushed = true;
      }
    }
    this.strokeBase = null;
    this.strokeLayerId = null;
    this.strokeMask = null;
    this.strokeStartProject = null;
    this.assistantRayLock.clear();
    return pushed;
  }

  /**
   * Paint a sampled path with the brush engine, sharing one stroke state
   * across segments (dab carry, pixel-perfect elbows, symmetry mirrors).
   * Callers set up the stroke with beginCommittedBrushStroke first.
   */
  private paintBrushStrokePath(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    points: Array<{ x: number; y: number }>,
  ): void {
    for (let index = 1; index < points.length; index += 1) {
      const from = points[index - 1];
      const to = points[index];
      if (from === undefined || to === undefined) {
        continue;
      }
      this.paintBrushLine(tex, locked, from.x, from.y, to.x, to.y);
    }
  }

  /**
   * Paint a committed-tool preview (line/curve rubber bands) with the
   * brush engine into a scratch texture. Saves and restores every piece
   * of stroke state the pipeline mutates, so hover previews never leak
   * into real strokes. Pressure reads full (like the on-canvas tip
   * preview, which always shows maximum size). Pass unionBase to repaint
   * the union mask from a pre-painted snapshot instead of transparency
   * (filled shapes paint their fill first, then the outline on top).
   */
  private paintPreviewBrushStroke(
    tex: GnumarusPaintTarget,
    zeros: Uint8ClampedArray,
    locked: GnumarusChannelLock,
    points: Array<{ x: number; y: number }>,
    unionBase: Uint8ClampedArray | null = null,
  ): void {
    const savedBase = this.strokeBase;
    const savedMask = this.strokeMask;
    const savedCarry = this.strokeDabCarry;
    const savedDabIndex = this.strokeDabIndex;
    const savedPaintStart = this.strokePaintStart;
    const savedDabAngle = this.strokeDabAngle;
    const savedAnchor = this.strokeAnchor;
    const savedTilt = this.strokeTiltMag;
    const savedVelocity = this.strokeVelocity;
    const savedPressure = this.strokePressure;
    const savedStartProject = this.strokeStartProject;
    const savedRayLock = new Map(this.assistantRayLock);
    this.resetBrushPixelPerfect();
    try {
      this.strokeBase = unionBase ?? zeros;
      this.strokeMask = new Uint8Array(tex.width * tex.height);
      this.strokeDabCarry = 0;
      this.strokeDabIndex = 0;
      this.strokePaintStart = true;
      this.strokeDabAngle = 0;
      this.strokeAnchor = null;
      this.strokeTiltMag = 0;
      this.strokeVelocity = 0;
      this.strokePressure = 1;
      this.paintBrushStrokePath(tex, locked, points);
    } finally {
      this.strokeBase = savedBase;
      this.strokeMask = savedMask;
      this.strokeDabCarry = savedCarry;
      this.strokeDabIndex = savedDabIndex;
      this.strokePaintStart = savedPaintStart;
      this.strokeDabAngle = savedDabAngle;
      this.strokeAnchor = savedAnchor;
      this.strokeTiltMag = savedTilt;
      this.strokeVelocity = savedVelocity;
      this.strokePressure = savedPressure;
      this.strokeStartProject = savedStartProject;
      this.assistantRayLock.clear();
      for (const [id, point] of savedRayLock) {
        this.assistantRayLock.set(id, point);
      }
      this.resetBrushPixelPerfect();
    }
  }

  /** Cache key for brush-driven tool previews (repaint when any input changes). */
  private brushStrokePreviewKey(): string {
    const tip = this.paintTipImage;
    const dual = this.paintDualTip;
    return JSON.stringify([
      this.color.r,
      this.color.g,
      this.color.b,
      this.color.a,
      this.brushSize,
      this.brushSizeMin,
      this.brushShape,
      this.brushAngle,
      this.brushTipKind,
      this.brushHardness,
      this.brushSpacing,
      this.brushFlow,
      this.brushAntialias,
      this.brushPixelPerfect,
      this.brushDither,
      this.blendMode,
      this.accumulate,
      this.symmetryMode,
      this.symmetryCenter.x,
      this.symmetryCenter.y,
      this.pressureResponse,
      this.wrapMode,
      this.paintFuzzy,
      this.paintGrainStrength,
      this.paintGrainScale,
      this.tipAngleMode,
      this.tiltSizeAmount,
      this.speedFadeAmount,
      this.paintDualScale,
      this.paintDualStrength,
      this.brushSource,
      this.selectionBrushMode,
      tip === null ? 0 : tip.width * 1000000 + tip.height * 1000 + (tip.alpha.length % 1000),
      dual === null ? 0 : dual.width * 1000000 + dual.height * 1000 + (dual.alpha.length % 1000),
    ]);
  }

  /**
   * Sample a cubic Bezier into a dense polyline for brush-dab painting.
   * Density follows the control-polygon length so dab spacing stays even.
   */
  private flattenCubicForBrush(
    p0: { x: number; y: number },
    c1: { x: number; y: number },
    c2: { x: number; y: number },
    p3: { x: number; y: number },
  ): Array<{ x: number; y: number }> {
    const length =
      Math.hypot(c1.x - p0.x, c1.y - p0.y) +
      Math.hypot(c2.x - c1.x, c2.y - c1.y) +
      Math.hypot(p3.x - c2.x, p3.y - c2.y);
    const steps = Math.min(4096, Math.max(8, Math.ceil(length)));
    const points: Array<{ x: number; y: number }> = [];
    for (let index = 0; index <= steps; index += 1) {
      const t = index / steps;
      const mt = 1 - t;
      points.push({
        x: mt * mt * mt * p0.x + 3 * mt * mt * t * c1.x + 3 * mt * t * t * c2.x + t * t * t * p3.x,
        y: mt * mt * mt * p0.y + 3 * mt * mt * t * c1.y + 3 * mt * t * t * c2.y + t * t * t * p3.y,
      });
    }
    return points;
  }

  /**
   * Draw the pending line through (x, y). When no anchor exists, arm it and
   * return 0 without drawing. Otherwise paints the segment with the active
   * brush preset and returns true when pixels changed.
   */
  commitLineTo(x: number, y: number, pressure: number, clientX: number, clientY: number): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const layer = this.activeLayer();
    if (layer === null) {
      return false;
    }
    if (this.denyEditIfLayerNotEditable(layer.id)) {
      return false;
    }
    const ensured = this.ensureCellContent(layer.id, this.currentFrame);
    if (ensured === null) {
      return false;
    }
    if (!Number.isInteger(x) || !Number.isInteger(y)) {
      return false;
    }
    if (this.wrapMode === "off" && (x < 0 || y < 0 || x >= ensured.texture.width || y >= ensured.texture.height)) {
      return false;
    }
    if (this.lineAnchor === null) {
      return false;
    }
    const tex = ensured.texture;
    const ax = this.lineAnchor.x;
    const ay = this.lineAnchor.y;
    this.beginCommittedBrushStroke(tex, pressure);
    this.paintBrushStrokePath(tex, layer.lockedChannels, [{ x: ax, y: ay }, { x, y }]);
    const painted = this.finishCommittedBrushStroke(tex);
    // Chained polyline: the end point arms the next segment. The anchor
    // keeps its screen position for the rubber preview.
    this.lineAnchor = { x, y, clientX, clientY };
    if (!painted) {
      this.syncAllLayerRenders();
      this.refreshLayerStacking();
      this.render();
      this.updatePreviews();
      this.emitStats();
      return false;
    }
    this.syncAllLayerRenders();
    this.markTextureViewsDirty(tex.id);
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /**
   * Snapshot the current shape-tool settings into one style record shared by
   * the live preview and the real commit, so both rasterize identically.
   */
  private shapeStyleFor(
    width: number,
    tip: GnumarusBrushShape,
    antialias: boolean,
    locked: GnumarusChannelLock,
    filled: boolean,
    gate: GnumarusPixelWriteGate | undefined = undefined,
  ): GnumarusShapeStyle {
    return {
      color: { ...this.color },
      locked,
      blend: this.blendMode,
      wrap: this.wrapMode,
      width,
      tip,
      antialias,
      filled,
      dither: this.gradientDither,
      radial: this.gradientMode === "radial",
      accumulate: this.accumulate,
      // Line/curve now paint with the brush engine, so the curve pixel
      // perfect toggle is gone; shapes never take the 1px path.
      pixelPerfect: false,
      gate,
    };
  }

  /**
   * Paint one undoable shape commit onto the active cell. The painter draws
   * into the live texture from a base snapshot; unchanged results still
   * resync without pushing history.
   */
  private commitShapePaint(paint: (tex: GnumarusPaintTarget) => void): boolean {
    const layer = this.activeLayer();
    if (layer === null) {
      return false;
    }
    if (this.denyEditIfLayerNotEditable(layer.id)) {
      return false;
    }
    const ensured = this.ensureCellContent(layer.id, this.currentFrame);
    if (ensured === null) {
      return false;
    }
    const tex = ensured.texture;
    const base = tex.buffer.slice();
    paint(tex);
    const diff = computeImageDiff(base, tex.buffer, tex.width, tex.height);
    if (diff === null) {
      this.syncAllLayerRenders();
      this.refreshLayerStacking();
      this.render();
      this.updatePreviews();
      this.emitStats();
      return false;
    }
    this.pushHistory({ type: "stroke", layerId: tex.id, diff });
    this.syncAllLayerRenders();
    this.markTextureViewsDirty(tex.id);
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /**
   * Flatten an axis-aligned ellipse into a dense closed polyline for
   * brush-dab painting. Approximates the ellipse with four cubic Beziers
   * (kappa) flattened by flattenCubicForBrush, so dab spacing matches the
   * curve tool. The last point repeats the first (closed loop).
   */
  private flattenEllipseForBrush(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
  ): Array<{ x: number; y: number }> {
    const kappa = 0.5522847498;
    const beziers: Array<[{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }, { x: number; y: number }]> = [
      [
        { x: cx + rx, y: cy },
        { x: cx + rx, y: cy + ry * kappa },
        { x: cx + rx * kappa, y: cy + ry },
        { x: cx, y: cy + ry },
      ],
      [
        { x: cx, y: cy + ry },
        { x: cx - rx * kappa, y: cy + ry },
        { x: cx - rx, y: cy + ry * kappa },
        { x: cx - rx, y: cy },
      ],
      [
        { x: cx - rx, y: cy },
        { x: cx - rx, y: cy - ry * kappa },
        { x: cx - rx * kappa, y: cy - ry },
        { x: cx, y: cy - ry },
      ],
      [
        { x: cx, y: cy - ry },
        { x: cx + rx * kappa, y: cy - ry },
        { x: cx + rx, y: cy - ry * kappa },
        { x: cx + rx, y: cy },
      ],
    ];
    const points: Array<{ x: number; y: number }> = [];
    for (const [p0, c1, c2, p3] of beziers) {
      const chord = this.flattenCubicForBrush(p0, c1, c2, p3);
      for (let index = 0; index < chord.length; index += 1) {
        const point = chord[index];
        if (point === undefined) {
          continue;
        }
        if (index === 0 && points.length > 0) {
          continue;
        }
        points.push({ x: point.x, y: point.y });
      }
    }
    return points;
  }

  /**
   * Commit one outline path with the active brush preset (like line/curve
   * commits): single undo entry, full pressure, symmetry mirrors included.
   * Callers pass the closed loop in layer pixels. With a fill painter, the
   * solid fill goes down first and the brush outline paints on top of it;
   * the union snapshot is rebased past the fill so non-accumulating
   * outlines preserve (never erase) the fresh fill, and the final diff
   * still covers both in one undo step.
   */
  private commitBrushOutlinePath(
    points: Array<{ x: number; y: number }>,
    paintFill: ((tex: GnumarusPaintTarget) => void) | null = null,
  ): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const layer = this.activeLayer();
    if (layer === null) {
      return false;
    }
    if (this.denyEditIfLayerNotEditable(layer.id)) {
      return false;
    }
    const ensured = this.ensureCellContent(layer.id, this.currentFrame);
    if (ensured === null) {
      return false;
    }
    const tex = ensured.texture;
    // Quantize like the curve commit (floored when not anti-aliased) so the
    // integer-only stroke walkers receive valid endpoints.
    const quantize = (value: number): number => (this.brushAntialias ? value : Math.floor(value));
    const path = points.map((point) => ({ x: quantize(point.x), y: quantize(point.y) }));
    const base = tex.buffer.slice();
    this.beginCommittedBrushStroke(tex, 1);
    if (paintFill !== null) {
      paintFill(tex);
      // Rebase the union snapshot on top of the fill: the outline union
      // repaints from here, so it adds the outline over the fill instead
      // of restoring the pre-fill pixels underneath it.
      this.strokeBase = tex.buffer.slice();
    }
    this.paintBrushStrokePath(tex, layer.lockedChannels, path);
    // Diff against the pre-fill snapshot so fill + outline undo together.
    const pushed = this.finishCommittedBrushStrokeAgainst(tex, base);
    if (!pushed) {
      this.syncAllLayerRenders();
      this.refreshLayerStacking();
      this.render();
      this.updatePreviews();
      this.emitStats();
      return false;
    }
    this.syncAllLayerRenders();
    this.markTextureViewsDirty(tex.id);
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /**
   * Finish an atomic committed stroke against an explicit base snapshot
   * (instead of the stroke-start snapshot): push one history entry when
   * pixels changed and clear all stroke state. Used when the stroke painted
   * atop a same-commit fill, so one undo removes both.
   */
  private finishCommittedBrushStrokeAgainst(tex: GnumarusTextureEntry, base: Uint8ClampedArray): boolean {
    let pushed = false;
    const diff = computeImageDiff(base, tex.buffer, tex.width, tex.height);
    if (diff !== null) {
      this.pushHistory({ type: "stroke", layerId: tex.id, diff });
      pushed = true;
    }
    this.strokeBase = null;
    this.strokeLayerId = null;
    this.strokeMask = null;
    this.strokeStartProject = null;
    this.assistantRayLock.clear();
    return pushed;
  }

  /** Commit a rectangle (outline or filled) from a drag box. */
  commitShapeRect(x0: number, y0: number, x1: number, y1: number): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const layer = this.activeLayer();
    if (layer === null) {
      return false;
    }
    const locked = layer.lockedChannels;
    const style = this.shapeStyleFor(this.shapeWidth, "square", this.shapeAntialias, locked, this.shapeFilled);
    if (this.shapeFilled) {
      // Solid fill first, brush outline on top: one undo entry for both.
      return this.commitBrushOutlinePath(
        [
          { x: x0, y: y0 },
          { x: x1, y: y0 },
          { x: x1, y: y1 },
          { x: x0, y: y1 },
          { x: x0, y: y0 },
        ],
        (tex) => {
          style.gate = this.selectionPaintGate(tex);
          paintRectFilled(tex, style, x0, y0, x1, y1);
        },
      );
    }
    // Outline paints with the active brush preset, like line/curve.
    return this.commitBrushOutlinePath([
      { x: x0, y: y0 },
      { x: x1, y: y0 },
      { x: x1, y: y1 },
      { x: x0, y: y1 },
      { x: x0, y: y0 },
    ]);
  }

  /** Commit an ellipse (outline or filled) from a drag box. */
  commitShapeEllipse(x0: number, y0: number, x1: number, y1: number): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const layer = this.activeLayer();
    if (layer === null) {
      return false;
    }
    const locked = layer.lockedChannels;
    const style = this.shapeStyleFor(this.shapeWidth, "square", this.shapeAntialias, locked, this.shapeFilled);
    if (this.shapeFilled) {
      // Solid fill first, brush outline on top: one undo entry for both.
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      return this.commitBrushOutlinePath(
        this.flattenEllipseForBrush(cx, cy, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2),
        (tex) => {
          style.gate = this.selectionPaintGate(tex);
          paintEllipseFilled(tex, style, x0, y0, x1, y1);
        },
      );
    }
    // Outline paints with the active brush preset, like line/curve.
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    return this.commitBrushOutlinePath(
      this.flattenEllipseForBrush(cx, cy, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2),
    );
  }

  /** Commit a polygon (closed outline, plus even-odd fill when enabled). */
  commitShapePolygon(points: Array<{ x: number; y: number }>): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const layer = this.activeLayer();
    if (layer === null || points.length < 2) {
      return false;
    }
    const locked = layer.lockedChannels;
    const style = this.shapeStyleFor(this.shapeWidth, "square", this.shapeAntialias, locked, this.shapeFilled);
    if (this.shapeFilled) {
      // Solid even-odd fill first, brush outline on top: one undo entry.
      // Note: fillShapeRows only (not paintPolygon, which would also stamp
      // the legacy outline over the fill).
      const first = points[0];
      if (first === undefined) {
        return false;
      }
      const frozen = points.map((point) => ({ x: point.x, y: point.y }));
      return this.commitBrushOutlinePath([...frozen, { x: first.x, y: first.y }], (tex) => {
        style.gate = this.selectionPaintGate(tex);
        fillShapeRows(tex, fillPolygonRows(frozen.map((point) => ({ x: Math.round(point.x), y: Math.round(point.y) }))), style);
      });
    }
    // Outline paints with the active brush preset, like line/curve.
    const first = points[0];
    if (first === undefined) {
      return false;
    }
    return this.commitBrushOutlinePath([...points, { x: first.x, y: first.y }]);
  }

  /** Commit a paint-to-transparent gradient over a drag axis. */
  commitGradient(ax: number, ay: number, bx: number, by: number): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const layer = this.activeLayer();
    if (layer === null) {
      return false;
    }
    const locked = layer.lockedChannels;
    const style = this.shapeStyleFor(this.shapeWidth, "square", this.shapeAntialias, locked, false);
    return this.commitShapePaint((tex) => {
      style.gate = this.selectionPaintGate(tex);
      paintGradient(tex, style, ax, ay, bx, by);
    });
  }

  /**
   * Pressure gain for retouch shading (opacity response only): foreground
   * alpha is ignored (shading preserves alpha), so only the pressure curve
   * scales the strength. Keeps backward compat (default full pressure = 1).
   */
  private shadePressureGain(): number {
    if (this.pressureResponse !== "opacity" && this.pressureResponse !== "size+opacity") {
      return 1;
    }
    return evalPressureCurve(this.pressureAlphaCurve, this.strokePressure);
  }

  /**
   * Repaint the dirty region from the stroke-start snapshot, applying the
   * shade blend per masked pixel (non-accumulating strokes). The mask holds
   * fractional coverage (tip falloff * flow * fuzzy * speed), so the shade
   * amount is scaled by mask/255 * pressure gain: single dabs match the
   * accumulate path, overlaps apply once (max-union).
   */
  private repaintRetouchShadeFromMask(
    tex: GnumarusPaintTarget,
    base: Uint8ClampedArray,
    mask: Uint8Array,
    locked: GnumarusChannelLock,
    dirty: GnumarusDabDirtyRect | null,
  ): void {
    const pressureGain = this.shadePressureGain();
    let x0 = 0;
    let y0 = 0;
    let x1 = tex.width - 1;
    let y1 = tex.height - 1;
    if (dirty !== null) {
      x0 = Math.max(0, dirty.left);
      y0 = Math.max(0, dirty.top);
      x1 = Math.min(tex.width - 1, dirty.right - 1);
      y1 = Math.min(tex.height - 1, dirty.bottom - 1);
      if (x1 < x0 || y1 < y0) {
        return;
      }
    }
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const at = y * tex.width + x;
        const baseAt = at * 4;
        tex.buffer[baseAt] = base[baseAt]!;
        tex.buffer[baseAt + 1] = base[baseAt + 1]!;
        tex.buffer[baseAt + 2] = base[baseAt + 2]!;
        tex.buffer[baseAt + 3] = base[baseAt + 3]!;
        const m = mask[at] ?? 0;
        if (m <= 0) {
          continue;
        }
        const effective = this.shadeAmount * (m / 255) * pressureGain;
        if (!(effective > 0)) {
          continue;
        }
        const current: GnumarusRgba = {
          r: base[baseAt]!,
          g: base[baseAt + 1]!,
          b: base[baseAt + 2]!,
          a: base[baseAt + 3]!,
        };
        const out = shadePixelColor(current, this.color, this.shadeMode, effective);
        setPixel(tex.buffer, tex.width, tex.height, x, y, out, locked, "copy", undefined, undefined);
      }
    }
  }

  /** Apply one shade step to a live pixel, honoring channel locks (alpha kept). */
  private applyShadeToLive(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x: number,
    y: number,
    effective: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    if (!(effective > 0)) {
      return;
    }
    if (gate !== undefined && !gate.allow(x, y)) {
      return;
    }
    let gx = x;
    let gy = y;
    if (this.wrapMode !== "off") {
      const wrapped = wrapLayerPixel(x, y, tex.width, tex.height, this.wrapMode);
      if (wrapped === null) {
        return;
      }
      gx = wrapped.x;
      gy = wrapped.y;
    } else if (x < 0 || y < 0 || x >= tex.width || y >= tex.height) {
      return;
    }
    const at = (gy * tex.width + gx) * 4;
    const current: GnumarusRgba = {
      r: tex.buffer[at]!,
      g: tex.buffer[at + 1]!,
      b: tex.buffer[at + 2]!,
      a: tex.buffer[at + 3]!,
    };
    const out = shadePixelColor(current, this.color, this.shadeMode, effective);
    if (locked === undefined) {
      tex.buffer[at] = out.r;
      tex.buffer[at + 1] = out.g;
      tex.buffer[at + 2] = out.b;
      return;
    }
    if (locked.r !== true) {
      tex.buffer[at] = out.r;
    }
    if (locked.g !== true) {
      tex.buffer[at + 1] = out.g;
    }
    if (locked.b !== true) {
      tex.buffer[at + 2] = out.b;
    }
  }

  /**
   * Direct soft/image dab for accumulating shading strokes: per-pixel tip
   * coverage (falloff, image mask, grain, dual, angle) times flow/fuzzy/speed
   * times pressure gain scales the shade amount (hue-space, so hue mode
   * interpolates hue rather than lerping RGB). Mirrors paintSoftDab.
   */
  private paintShadeSoftDab(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    centerX: number,
    centerY: number,
    diameter: number,
    alpha: number,
    jitter: GnumarusPaintDabJitter,
    dual: GnumarusPaintDualTip | null,
    tipAngle: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    if (!(diameter > 0) || !(alpha > 0)) {
      return;
    }
    if (this.brushTipKind === "pixel") {
      return;
    }
    if (this.brushTipKind === "image" && this.paintTipImage === null) {
      return;
    }
    const pressureGain = this.shadePressureGain();
    if (!(pressureGain > 0)) {
      return;
    }
    const tip = this.brushTipKind;
    const hardness = this.brushHardness;
    const tipImage = this.paintTipImage;
    const radius = diameter / 2;
    const radiusInv = radius > 1e-9 ? 1 / radius : 0;
    const reach = Math.ceil(radius) + 1;
    const minX = Math.floor(centerX - reach);
    const maxX = Math.ceil(centerX + reach);
    const minY = Math.floor(centerY - reach);
    const maxY = Math.ceil(centerY + reach);
    const useImage = tip === "image";
    const hasGrain = clampPaintGrainStrength(jitter.grainStrength) > 0;
    const hasDual = dual !== undefined && dual !== null;
    const hasAngle = Math.abs(tipAngle) > 1e-9;
    const cosA = hasAngle ? Math.cos(tipAngle) : 1;
    const sinA = hasAngle ? Math.sin(tipAngle) : 0;
    const hardClamped = Math.min(1, Math.max(0, hardness));
    const isHardDisk = !useImage && hardClamped >= 1 - 1e-9;
    const lut = useImage || isHardDisk ? null : softCoverageLut(hardness);
    const fringe = isHardDisk ? 0 : 0.5;
    const fallRadius = radius + fringe;
    const fallInv = fallRadius > 1e-9 ? 1 / fallRadius : 0;
    const dabGain = softDabGain(diameter);
    const dualScale = hasDual && dual !== null ? Math.min(4, Math.max(0.25, dual.scale)) : 1;
    const dualStrength = hasDual && dual !== null ? Math.min(1, Math.max(0, dual.strength)) : 0;
    const dualTip = hasDual && dual !== null ? dual.tip : null;
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const u = (x + 0.5 - centerX) * radiusInv;
        const v = (y + 0.5 - centerY) * radiusInv;
        const su = (x + 0.5 - centerX) * fallInv;
        const sv = (y + 0.5 - centerY) * fallInv;
        const sq = su * su + sv * sv;
        let coverage: number;
        if (sq < 1) {
          if (isHardDisk) {
            coverage = 1;
          } else if (lut !== null) {
            coverage = softLutCoverage(lut, Math.sqrt(sq));
          } else {
            coverage = softTipCoverage(su, sv, hardness);
          }
        } else {
          const rim = 1 + 0.25 * fallInv;
          if (Math.abs(su) >= rim || Math.abs(sv) >= rim) {
            continue;
          }
          coverage = softRimCoverage(su, sv, 0.25 * fallInv, hardness, lut);
        }
        coverage *= dabGain;
        if (!(coverage > 0)) {
          continue;
        }
        let lu = u;
        let lv = v;
        if (hasAngle) {
          lu = u * cosA + v * sinA;
          lv = v * cosA - u * sinA;
        }
        if (useImage && tipImage !== null) {
          coverage *= samplePaintTipAlpha(tipImage, lu, lv);
          if (!(coverage > 0)) {
            continue;
          }
        }
        if (hasGrain) {
          coverage *= paintGrainFactor(jitter, x, y);
          if (!(coverage > 0)) {
            continue;
          }
        }
        if (hasDual && dualTip !== null) {
          const sampled = samplePaintTipAlpha(dualTip, lu / dualScale, lv / dualScale);
          coverage *= 1 - dualStrength * (1 - sampled);
          if (!(coverage > 0)) {
            continue;
          }
        }
        const effective = this.shadeAmount * coverage * alpha * pressureGain;
        this.applyShadeToLive(tex, locked, x, y, effective, gate);
      }
    }
  }

  /**
   * Stamp one shading dab with brush dynamics (fuzzy jitter, flow, speed
   * fade, grain, dual, rotation). Non-accumulating strokes build the union
   * mask and repaint once per segment; accumulating strokes paint direct.
   */
  private stampShadeDabAt(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x: number,
    y: number,
    angle: number,
    batch?: { dirty: GnumarusDabDirtyRect | null },
    gate: GnumarusPixelWriteGate | undefined = undefined,
  ): void {
    const size = this.pressureBrushSize();
    const tipAngle = this.tipAngleMode === "direction" ? angle : 0;
    const flowGain = paintSpeedFlowGain(this.strokeVelocity, this.speedFadeAmount);
    const jitter: GnumarusPaintDabJitter = {
      fuzzy: this.paintFuzzy,
      seed: this.paintSeed,
      dabIndex: this.strokeDabIndex,
      grainStrength: this.paintGrainStrength,
      grainScale: this.paintGrainScale,
      grainSeed: this.paintSeed,
    };
    const offset = paintDabFuzzyOffset(jitter, size);
    const dabSize = paintDabFuzzySize(jitter, size);
    const dabAlpha = this.brushFlow * paintDabFuzzyAlpha(jitter) * flowGain;
    if (!pixelSprayAllow(this.paintSeed, this.strokeSalt + this.strokeDabIndex, 0, 0, this.pixelSprayDensity)) {
      this.strokeDabIndex += 1;
      return;
    }
    const dual: GnumarusPaintDualTip | null =
      this.paintDualTip === null
        ? null
        : { tip: this.paintDualTip, scale: this.paintDualScale, strength: this.paintDualStrength };
    if (!this.accumulate && this.strokeBase !== null && this.strokeMask !== null) {
      stampPaintDabCoverage(
        this.strokeMask, tex.width, tex.height, x + offset.x, y + offset.y, dabSize,
        this.brushTipKind, this.brushHardness, this.paintTipImage, dabAlpha, jitter, dual, tipAngle,
        this.wrapMode, gate,
      );
      if (batch !== undefined) {
        batch.dirty = this.unionDabDirty(batch.dirty, x + offset.x, y + offset.y, dabSize / 2);
      } else {
        const dirty = this.unionDabDirty(null, x + offset.x, y + offset.y, dabSize / 2);
        this.repaintRetouchShadeFromMask(tex, this.strokeBase, this.strokeMask, locked, dirty);
      }
    } else {
      this.paintShadeSoftDab(tex, locked, x + offset.x, y + offset.y, dabSize, dabAlpha, jitter, dual, tipAngle, gate);
    }
    this.strokeDabIndex += 1;
  }

  /**
   * Paint one shading segment with spaced dabs (soft/image tips). Mirrors
   * paintPaintSegment, including symmetry and batching.
   */
  private paintShadeSegment(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): void {
    const size = this.pressureBrushSize();
    const firstSegment = this.strokePaintStart;
    const { positions, carryOut } = strokeDabPositions(
      x0, y0, x1, y1, size, this.brushSpacing, this.strokeDabCarry, this.strokePaintStart,
    );
    this.strokeDabCarry = carryOut;
    this.strokePaintStart = false;
    if (positions.length > 0) {
      const first = positions[0];
      const last = positions[positions.length - 1];
      if (first !== undefined && last !== undefined) {
        const dx = last.x - first.x;
        const dy = last.y - first.y;
        if (dx * dx + dy * dy > 1e-12) {
          const segAngle = Math.atan2(dy, dx);
          this.strokeDabAngle = firstSegment ? segAngle : blendDabAngle(this.strokeDabAngle, segAngle, 0.5);
        }
      }
    }
    const baseAngle = this.strokeDabAngle;
    const batching = !this.accumulate && this.strokeBase !== null && this.strokeMask !== null;
    const gate = this.selectionPaintGate(tex);
    const batch: { dirty: GnumarusDabDirtyRect | null } = { dirty: null };
    const stampOne = (px: number, py: number, angle: number): void => {
      if (batching) {
        this.stampShadeDabAt(tex, locked, px, py, angle, batch, gate);
      } else {
        this.stampShadeDabAt(tex, locked, px, py, angle, undefined, gate);
      }
    };
    for (const dab of positions) {
      stampOne(dab.x, dab.y, baseAngle);
      if (this.symmetryMode !== "off") {
        if (this.symmetryMode === "mirror-x" || this.symmetryMode === "both") {
          const mirrored = this.mirrorDabPoint(dab.x, dab.y, true, false);
          stampOne(mirrored.x, mirrored.y, Math.PI - baseAngle);
        }
        if (this.symmetryMode === "mirror-y" || this.symmetryMode === "both") {
          const mirrored = this.mirrorDabPoint(dab.x, dab.y, false, true);
          stampOne(mirrored.x, mirrored.y, -baseAngle);
        }
        if (this.symmetryMode === "both") {
          const mirrored = this.mirrorDabPoint(dab.x, dab.y, true, true);
          stampOne(mirrored.x, mirrored.y, Math.PI + baseAngle);
        }
      }
    }
    if (batching && batch.dirty !== null && this.strokeBase !== null && this.strokeMask !== null) {
      this.repaintRetouchShadeFromMask(tex, this.strokeBase, this.strokeMask, locked, batch.dirty);
    }
  }

  /** Stamp one aliased pixel-tip footprint with shading (accumulate path). */
  private stampShadePixelTip(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    centerX: number,
    centerY: number,
    size: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    const pressureGain = this.shadePressureGain();
    if (!(pressureGain > 0)) {
      return;
    }
    const effective = this.shadeAmount * pressureGain;
    if (!(effective > 0)) {
      return;
    }
    const tip = Math.max(1, Math.round(size));
    const angle = clampBrushAngle(this.brushAngle);
    if (this.brushShape === "line" || (this.brushShape !== "circle" && angle !== 0)) {
      const cx = Math.round(centerX);
      const cy = Math.round(centerY);
      for (const [dx, dy] of rotatedStampOffsets(tip, this.brushShape, angle)) {
        this.applyShadeToLive(tex, locked, cx + dx, cy + dy, effective, gate);
      }
      return;
    }
    const anchor = Math.floor((tip - 1) / 2);
    const left = Math.round(centerX) - anchor;
    const top = Math.round(centerY) - anchor;
    if (this.brushShape === "square") {
      for (let dy = 0; dy < tip; dy += 1) {
        for (let dx = 0; dx < tip; dx += 1) {
          this.applyShadeToLive(tex, locked, left + dx, top + dy, effective, gate);
        }
      }
      return;
    }
    const centerG = (tip - 1) / 2;
    const thresholdG = Math.max(0, (tip * tip) / 4 - 0.5);
    for (let dy = 0; dy < tip; dy += 1) {
      for (let dx = 0; dx < tip; dx += 1) {
        const distSquared = (dx - centerG) * (dx - centerG) + (dy - centerG) * (dy - centerG);
        if (distSquared <= thresholdG + 1e-9) {
          this.applyShadeToLive(tex, locked, left + dx, top + dy, effective, gate);
        }
      }
    }
  }

  /**
   * Direct AA line for accumulating pixel-tip shading strokes. Mirrors the
   * AA branch of drawLineSegment, scaling the shade amount by per-pixel
   * coverage and pressure gain.
   */
  private drawShadeLineSegmentAA(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    size: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    const pressureGain = this.shadePressureGain();
    if (!(pressureGain > 0)) {
      return;
    }
    const half = size / 2;
    const pad = half + 1;
    const minX = this.wrapMode === "off" ? Math.max(0, Math.floor(Math.min(x0, x1) - pad)) : Math.floor(Math.min(x0, x1) - pad);
    const maxX = this.wrapMode === "off" ? Math.min(tex.width - 1, Math.ceil(Math.max(x0, x1) + pad)) : Math.ceil(Math.max(x0, x1) + pad);
    const minY = this.wrapMode === "off" ? Math.max(0, Math.floor(Math.min(y0, y1) - pad)) : Math.floor(Math.min(y0, y1) - pad);
    const maxY = this.wrapMode === "off" ? Math.min(tex.height - 1, Math.ceil(Math.max(y0, y1) + pad)) : Math.ceil(Math.max(y0, y1) + pad);
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const coverage = aaSegmentCoverageAt(x, y, x0, y0, x1, y1, half, this.brushShape);
        if (!(coverage > 0)) {
          continue;
        }
        const effective = this.shadeAmount * Math.min(1, Math.max(0, coverage)) * pressureGain;
        this.applyShadeToLive(tex, locked, x, y, effective, gate);
      }
    }
  }

  /**
   * Direct aliased line for accumulating pixel-tip shading strokes. Mirrors
   * drawBrushLine/drawPixelLine with shade stamps (tip footprint respected,
   * distance-spaced for large tips).
   */
  private drawShadeLineSegmentAliased(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    size: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    const tip = Math.max(1, Math.round(size));
    if (tip <= 1) {
      let x = x0;
      let y = y0;
      const dx = Math.abs(x1 - x0);
      const dy = Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1;
      const sy = y0 < y1 ? 1 : -1;
      let err = dx - dy;
      for (;;) {
        this.applyShadeToLive(tex, locked, x, y, this.shadeAmount * this.shadePressureGain(), gate);
        if (x === x1 && y === y1) {
          break;
        }
        const e2 = 2 * err;
        if (e2 > -dy) {
          err -= dy;
          x += sx;
        }
        if (e2 < dx) {
          err += dx;
          y += sy;
        }
      }
      return;
    }
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    let x = x0;
    let y = y0;
    const step = Math.max(1, Math.floor(tip * 0.15));
    let sinceStamp = step;
    for (;;) {
      if (sinceStamp >= step) {
        this.stampShadePixelTip(tex, locked, x, y, tip, gate);
        sinceStamp = 0;
      }
      if (x === x1 && y === y1) {
        break;
      }
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x += sx;
      }
      if (e2 < dx) {
        err += dx;
        y += sy;
      }
      sinceStamp += 1;
    }
  }

  /**
   * Paint one pixel-tip shading run (union vs accumulate). Union stamps the
   * brush footprint into the stroke mask and repaints once; accumulate
   * paints direct (AA-aware).
   */
  private paintShadeBrushLineSingle(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    const size = this.pressureBrushSize();
    if (!this.accumulate && this.strokeBase !== null && this.strokeMask !== null) {
      stampSegmentCoverage(
        this.strokeMask,
        tex.width,
        tex.height,
        x0,
        y0,
        x1,
        y1,
        size,
        this.brushShape,
        this.brushAntialias,
        this.wrapMode,
        this.maxBrushSize,
        gate,
        this.brushAngle,
      );
      const reach = this.dabReach(size);
      const dirty: GnumarusDabDirtyRect = {
        left: Math.floor(Math.min(x0, x1) - reach),
        top: Math.floor(Math.min(y0, y1) - reach),
        right: Math.ceil(Math.max(x0, x1) + reach) + 1,
        bottom: Math.ceil(Math.max(y0, y1) + reach) + 1,
      };
      this.repaintRetouchShadeFromMask(tex, this.strokeBase, this.strokeMask, locked, dirty);
      return;
    }
    if (this.brushAntialias && this.brushShape !== "line" && !(this.brushShape === "square" && this.brushAngle !== 0)) {
      this.drawShadeLineSegmentAA(tex, locked, x0, y0, x1, y1, size, gate);
      return;
    }
    this.drawShadeLineSegmentAliased(tex, locked, x0, y0, x1, y1, size, gate);
  }

  /**
   * Full brush run for retouch shading (called from the brush line path):
   * pixel-perfect filtering, soft/image spaced dabs, or pixel-tip lines.
   * Selection-brush captures are ignored (tip path), blend is ignored.
   */
  private paintShadeBrushRun(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    if (this.brushPixelPerfectActive()) {
      const stroke = this.brushPixelPerfectStroke;
      const base = this.strokeBase;
      const mask = this.strokeMask;
      if (!this.accumulate && base !== null && mask !== null) {
        walkBresenhamLinePixels(x0, y0, x1, y1, (x: number, y: number): void => {
          if (!stroke.add(x, y)) {
            return;
          }
          for (const removed of stroke.drainRemoved()) {
            if (removed.x >= 0 && removed.y >= 0 && removed.x < tex.width && removed.y < tex.height) {
              mask[removed.y * tex.width + removed.x] = 0;
            }
          }
          if (x < 0 || y < 0 || x >= tex.width || y >= tex.height) {
            return;
          }
          if (gate === undefined || gate.allow(x, y)) {
            mask[y * tex.width + x] = 255;
          }
        });
        const dirty: GnumarusDabDirtyRect = {
          left: Math.min(x0, x1) - 1,
          top: Math.min(y0, y1) - 1,
          right: Math.max(x0, x1) + 2,
          bottom: Math.max(y0, y1) + 2,
        };
        this.repaintRetouchShadeFromMask(tex, base, mask, locked, dirty);
        return;
      }
      if (this.accumulate && base !== null) {
        const pressureGain = this.shadePressureGain();
        walkBresenhamLinePixels(x0, y0, x1, y1, (x: number, y: number): void => {
          if (!stroke.add(x, y)) {
            return;
          }
          for (const removed of stroke.drainRemoved()) {
            if (removed.x >= 0 && removed.y >= 0 && removed.x < tex.width && removed.y < tex.height) {
              const at = (removed.y * tex.width + removed.x) * 4;
              tex.buffer[at] = base[at]!;
              tex.buffer[at + 1] = base[at + 1]!;
              tex.buffer[at + 2] = base[at + 2]!;
              tex.buffer[at + 3] = base[at + 3]!;
            }
          }
          this.applyShadeToLive(tex, locked, x, y, this.shadeAmount * pressureGain, gate);
        });
        return;
      }
    }
    if (this.brushTipKind !== "pixel") {
      this.paintShadeSegment(tex, locked, x0, y0, x1, y1);
      return;
    }
    this.paintShadeBrushLineSingle(tex, locked, x0, y0, x1, y1, gate);
  }

  /**
   * Pressure gain for retouch blur (opacity response only). Mirrors the
   * shading gain: foreground alpha is ignored, only the pressure curve
   * scales the per-dab blend factor.
   */
  private blurPressureGain(): number {
    if (this.pressureResponse !== "opacity" && this.pressureResponse !== "size+opacity") {
      return 1;
    }
    return evalPressureCurve(this.pressureAlphaCurve, this.strokePressure);
  }

  /** Read one pixel from a buffer (transparent black outside). */
  private readBlurPixel(
    buffer: Uint8ClampedArray,
    width: number,
    height: number,
    x: number,
    y: number,
  ): GnumarusRgba {
    if (x < 0 || y < 0 || x >= width || y >= height) {
      return { r: 0, g: 0, b: 0, a: 0 };
    }
    const i = (y * width + x) * 4;
    return {
      r: buffer[i] as number,
      g: buffer[i + 1] as number,
      b: buffer[i + 2] as number,
      a: buffer[i + 3] as number,
    };
  }

  /**
   * Repaint the dirty region from the stroke-start snapshot, applying the
   * blur/sharpen blend per masked pixel (non-accumulating strokes). Like
   * repaintRetouchShadeFromMask, the mask holds fractional coverage so soft
   * edges feather; the factor is mask/255 * pressure gain and the average is
   * always sampled from the base snapshot.
   */
  private repaintBlurFromMask(
    tex: GnumarusPaintTarget,
    base: Uint8ClampedArray,
    mask: Uint8Array,
    locked: GnumarusChannelLock,
    dirty: GnumarusDabDirtyRect | null,
  ): void {
    const pressureGain = this.blurPressureGain();
    let x0 = 0;
    let y0 = 0;
    let x1 = tex.width - 1;
    let y1 = tex.height - 1;
    if (dirty !== null) {
      x0 = Math.max(0, dirty.left);
      y0 = Math.max(0, dirty.top);
      x1 = Math.min(tex.width - 1, dirty.right - 1);
      y1 = Math.min(tex.height - 1, dirty.bottom - 1);
      if (x1 < x0 || y1 < y0) {
        return;
      }
    }
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const at = y * tex.width + x;
        const baseAt = at * 4;
        tex.buffer[baseAt] = base[baseAt]!;
        tex.buffer[baseAt + 1] = base[baseAt + 1]!;
        tex.buffer[baseAt + 2] = base[baseAt + 2]!;
        tex.buffer[baseAt + 3] = base[baseAt + 3]!;
        const m = mask[at] ?? 0;
        if (m <= 0) {
          continue;
        }
        const factor = (m / 255) * pressureGain;
        if (!(factor > 0)) {
          continue;
        }
        const current: GnumarusRgba = {
          r: base[baseAt]!,
          g: base[baseAt + 1]!,
          b: base[baseAt + 2]!,
          a: base[baseAt + 3]!,
        };
        const averaged = blurAverageColor(base, tex.width, tex.height, x, y, 1);
        if (averaged === null) {
          continue;
        }
        const out = blendBlurPixel(current, averaged, this.blurMode, factor);
        setPixel(tex.buffer, tex.width, tex.height, x, y, out, locked, "copy", undefined, undefined);
      }
    }
  }

  /** Apply one blur step to a live pixel, honoring channel locks. */
  private applyBlurToLive(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x: number,
    y: number,
    factor: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    if (!(factor > 0)) {
      return;
    }
    if (gate !== undefined && !gate.allow(x, y)) {
      return;
    }
    let gx = x;
    let gy = y;
    if (this.wrapMode !== "off") {
      const wrapped = wrapLayerPixel(x, y, tex.width, tex.height, this.wrapMode);
      if (wrapped === null) {
        return;
      }
      gx = wrapped.x;
      gy = wrapped.y;
    } else if (x < 0 || y < 0 || x >= tex.width || y >= tex.height) {
      return;
    }
    const current = this.readBlurPixel(tex.buffer, tex.width, tex.height, gx, gy);
    const averaged = blurAverageColor(tex.buffer, tex.width, tex.height, gx, gy, 1);
    if (averaged === null) {
      return;
    }
    const out = blendBlurPixel(current, averaged, this.blurMode, factor);
    setPixel(tex.buffer, tex.width, tex.height, gx, gy, out, locked, "copy", undefined, undefined);
  }

  /**
   * Direct soft/image dab for accumulating blur strokes: per-pixel tip
   * coverage (falloff, image mask, grain, dual, angle) times flow/fuzzy/speed
   * times pressure gain scales the blur blend factor. Mirrors paintShadeSoftDab.
   */
  private paintBlurSoftDab(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    centerX: number,
    centerY: number,
    diameter: number,
    alpha: number,
    jitter: GnumarusPaintDabJitter,
    dual: GnumarusPaintDualTip | null,
    tipAngle: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    if (!(diameter > 0) || !(alpha > 0)) {
      return;
    }
    if (this.brushTipKind === "pixel") {
      return;
    }
    if (this.brushTipKind === "image" && this.paintTipImage === null) {
      return;
    }
    const pressureGain = this.blurPressureGain();
    if (!(pressureGain > 0)) {
      return;
    }
    const tip = this.brushTipKind;
    const hardness = this.brushHardness;
    const tipImage = this.paintTipImage;
    const radius = diameter / 2;
    const radiusInv = radius > 1e-9 ? 1 / radius : 0;
    const reach = Math.ceil(radius) + 1;
    const minX = Math.floor(centerX - reach);
    const maxX = Math.ceil(centerX + reach);
    const minY = Math.floor(centerY - reach);
    const maxY = Math.ceil(centerY + reach);
    const useImage = tip === "image";
    const hasGrain = clampPaintGrainStrength(jitter.grainStrength) > 0;
    const hasDual = dual !== undefined && dual !== null;
    const hasAngle = Math.abs(tipAngle) > 1e-9;
    const cosA = hasAngle ? Math.cos(tipAngle) : 1;
    const sinA = hasAngle ? Math.sin(tipAngle) : 0;
    const hardClamped = Math.min(1, Math.max(0, hardness));
    const isHardDisk = !useImage && hardClamped >= 1 - 1e-9;
    const lut = useImage || isHardDisk ? null : softCoverageLut(hardness);
    const fringe = isHardDisk ? 0 : 0.5;
    const fallRadius = radius + fringe;
    const fallInv = fallRadius > 1e-9 ? 1 / fallRadius : 0;
    const dabGain = softDabGain(diameter);
    const dualScale = hasDual && dual !== null ? Math.min(4, Math.max(0.25, dual.scale)) : 1;
    const dualStrength = hasDual && dual !== null ? Math.min(1, Math.max(0, dual.strength)) : 0;
    const dualTip = hasDual && dual !== null ? dual.tip : null;
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const u = (x + 0.5 - centerX) * radiusInv;
        const v = (y + 0.5 - centerY) * radiusInv;
        const su = (x + 0.5 - centerX) * fallInv;
        const sv = (y + 0.5 - centerY) * fallInv;
        const sq = su * su + sv * sv;
        let coverage: number;
        if (sq < 1) {
          if (isHardDisk) {
            coverage = 1;
          } else if (lut !== null) {
            coverage = softLutCoverage(lut, Math.sqrt(sq));
          } else {
            coverage = softTipCoverage(su, sv, hardness);
          }
        } else {
          const rim = 1 + 0.25 * fallInv;
          if (Math.abs(su) >= rim || Math.abs(sv) >= rim) {
            continue;
          }
          coverage = softRimCoverage(su, sv, 0.25 * fallInv, hardness, lut);
        }
        coverage *= dabGain;
        if (!(coverage > 0)) {
          continue;
        }
        let lu = u;
        let lv = v;
        if (hasAngle) {
          lu = u * cosA + v * sinA;
          lv = v * cosA - u * sinA;
        }
        if (useImage && tipImage !== null) {
          coverage *= samplePaintTipAlpha(tipImage, lu, lv);
          if (!(coverage > 0)) {
            continue;
          }
        }
        if (hasGrain) {
          coverage *= paintGrainFactor(jitter, x, y);
          if (!(coverage > 0)) {
            continue;
          }
        }
        if (hasDual && dualTip !== null) {
          const sampled = samplePaintTipAlpha(dualTip, lu / dualScale, lv / dualScale);
          coverage *= 1 - dualStrength * (1 - sampled);
          if (!(coverage > 0)) {
            continue;
          }
        }
        const factor = Math.min(1, coverage * alpha * pressureGain);
        this.applyBlurToLive(tex, locked, x, y, factor, gate);
      }
    }
  }

  /**
   * Stamp one blur dab with brush dynamics (fuzzy jitter, flow, speed
   * fade, grain, dual, rotation). Non-accumulating strokes build the union
   * mask and repaint once per segment; accumulating strokes paint direct.
   */
  private stampBlurDabAt(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x: number,
    y: number,
    angle: number,
    batch?: { dirty: GnumarusDabDirtyRect | null },
    gate: GnumarusPixelWriteGate | undefined = undefined,
  ): void {
    const size = this.pressureBrushSize();
    const tipAngle = this.tipAngleMode === "direction" ? angle : 0;
    const flowGain = paintSpeedFlowGain(this.strokeVelocity, this.speedFadeAmount);
    const jitter: GnumarusPaintDabJitter = {
      fuzzy: this.paintFuzzy,
      seed: this.paintSeed,
      dabIndex: this.strokeDabIndex,
      grainStrength: this.paintGrainStrength,
      grainScale: this.paintGrainScale,
      grainSeed: this.paintSeed,
    };
    const offset = paintDabFuzzyOffset(jitter, size);
    const dabSize = paintDabFuzzySize(jitter, size);
    const dabAlpha = this.brushFlow * paintDabFuzzyAlpha(jitter) * flowGain;
    if (!pixelSprayAllow(this.paintSeed, this.strokeSalt + this.strokeDabIndex, 0, 0, this.pixelSprayDensity)) {
      this.strokeDabIndex += 1;
      return;
    }
    const dual: GnumarusPaintDualTip | null =
      this.paintDualTip === null
        ? null
        : { tip: this.paintDualTip, scale: this.paintDualScale, strength: this.paintDualStrength };
    if (!this.accumulate && this.strokeBase !== null && this.strokeMask !== null) {
      stampPaintDabCoverage(
        this.strokeMask, tex.width, tex.height, x + offset.x, y + offset.y, dabSize,
        this.brushTipKind, this.brushHardness, this.paintTipImage, dabAlpha, jitter, dual, tipAngle,
        this.wrapMode, gate,
      );
      if (batch !== undefined) {
        batch.dirty = this.unionDabDirty(batch.dirty, x + offset.x, y + offset.y, dabSize / 2);
      } else {
        const dirty = this.unionDabDirty(null, x + offset.x, y + offset.y, dabSize / 2);
        this.repaintBlurFromMask(tex, this.strokeBase, this.strokeMask, locked, dirty);
      }
    } else {
      this.paintBlurSoftDab(tex, locked, x + offset.x, y + offset.y, dabSize, dabAlpha, jitter, dual, tipAngle, gate);
    }
    this.strokeDabIndex += 1;
  }

  /**
   * Paint one blur segment with spaced dabs (soft/image tips). Mirrors
   * paintShadeSegment, including symmetry and batching.
   */
  private paintBlurSegment(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): void {
    const size = this.pressureBrushSize();
    const firstSegment = this.strokePaintStart;
    const { positions, carryOut } = strokeDabPositions(
      x0, y0, x1, y1, size, this.brushSpacing, this.strokeDabCarry, this.strokePaintStart,
    );
    this.strokeDabCarry = carryOut;
    this.strokePaintStart = false;
    if (positions.length > 0) {
      const first = positions[0];
      const last = positions[positions.length - 1];
      if (first !== undefined && last !== undefined) {
        const dx = last.x - first.x;
        const dy = last.y - first.y;
        if (dx * dx + dy * dy > 1e-12) {
          const segAngle = Math.atan2(dy, dx);
          this.strokeDabAngle = firstSegment ? segAngle : blendDabAngle(this.strokeDabAngle, segAngle, 0.5);
        }
      }
    }
    const baseAngle = this.strokeDabAngle;
    const batching = !this.accumulate && this.strokeBase !== null && this.strokeMask !== null;
    const gate = this.selectionPaintGate(tex);
    const batch: { dirty: GnumarusDabDirtyRect | null } = { dirty: null };
    const stampOne = (px: number, py: number, angle: number): void => {
      if (batching) {
        this.stampBlurDabAt(tex, locked, px, py, angle, batch, gate);
      } else {
        this.stampBlurDabAt(tex, locked, px, py, angle, undefined, gate);
      }
    };
    for (const dab of positions) {
      stampOne(dab.x, dab.y, baseAngle);
      if (this.symmetryMode !== "off") {
        if (this.symmetryMode === "mirror-x" || this.symmetryMode === "both") {
          const mirrored = this.mirrorDabPoint(dab.x, dab.y, true, false);
          stampOne(mirrored.x, mirrored.y, Math.PI - baseAngle);
        }
        if (this.symmetryMode === "mirror-y" || this.symmetryMode === "both") {
          const mirrored = this.mirrorDabPoint(dab.x, dab.y, false, true);
          stampOne(mirrored.x, mirrored.y, -baseAngle);
        }
        if (this.symmetryMode === "both") {
          const mirrored = this.mirrorDabPoint(dab.x, dab.y, true, true);
          stampOne(mirrored.x, mirrored.y, Math.PI + baseAngle);
        }
      }
    }
    if (batching && batch.dirty !== null && this.strokeBase !== null && this.strokeMask !== null) {
      this.repaintBlurFromMask(tex, this.strokeBase, this.strokeMask, locked, batch.dirty);
    }
  }

  /** Stamp one aliased pixel-tip footprint with blur (accumulate path). */
  private stampBlurPixelTip(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    centerX: number,
    centerY: number,
    size: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    const pressureGain = this.blurPressureGain();
    if (!(pressureGain > 0)) {
      return;
    }
    const factor = Math.min(1, pressureGain);
    if (!(factor > 0)) {
      return;
    }
    const tip = Math.max(1, Math.round(size));
    const angle = clampBrushAngle(this.brushAngle);
    if (this.brushShape === "line" || (this.brushShape !== "circle" && angle !== 0)) {
      const cx = Math.round(centerX);
      const cy = Math.round(centerY);
      for (const [dx, dy] of rotatedStampOffsets(tip, this.brushShape, angle)) {
        this.applyBlurToLive(tex, locked, cx + dx, cy + dy, factor, gate);
      }
      return;
    }
    const anchor = Math.floor((tip - 1) / 2);
    const left = Math.round(centerX) - anchor;
    const top = Math.round(centerY) - anchor;
    if (this.brushShape === "square") {
      for (let dy = 0; dy < tip; dy += 1) {
        for (let dx = 0; dx < tip; dx += 1) {
          this.applyBlurToLive(tex, locked, left + dx, top + dy, factor, gate);
        }
      }
      return;
    }
    const centerG = (tip - 1) / 2;
    const thresholdG = Math.max(0, (tip * tip) / 4 - 0.5);
    for (let dy = 0; dy < tip; dy += 1) {
      for (let dx = 0; dx < tip; dx += 1) {
        const distSquared = (dx - centerG) * (dx - centerG) + (dy - centerG) * (dy - centerG);
        if (distSquared <= thresholdG + 1e-9) {
          this.applyBlurToLive(tex, locked, left + dx, top + dy, factor, gate);
        }
      }
    }
  }

  /**
   * Direct AA line for accumulating pixel-tip blur strokes. Mirrors the
   * AA branch of drawLineSegment, scaling the blend factor by per-pixel
   * coverage and pressure gain.
   */
  private drawBlurLineSegmentAA(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    size: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    const pressureGain = this.blurPressureGain();
    if (!(pressureGain > 0)) {
      return;
    }
    const half = size / 2;
    const pad = half + 1;
    const minX = this.wrapMode === "off" ? Math.max(0, Math.floor(Math.min(x0, x1) - pad)) : Math.floor(Math.min(x0, x1) - pad);
    const maxX = this.wrapMode === "off" ? Math.min(tex.width - 1, Math.ceil(Math.max(x0, x1) + pad)) : Math.ceil(Math.max(x0, x1) + pad);
    const minY = this.wrapMode === "off" ? Math.max(0, Math.floor(Math.min(y0, y1) - pad)) : Math.floor(Math.min(y0, y1) - pad);
    const maxY = this.wrapMode === "off" ? Math.min(tex.height - 1, Math.ceil(Math.max(y0, y1) + pad)) : Math.ceil(Math.max(y0, y1) + pad);
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const coverage = aaSegmentCoverageAt(x, y, x0, y0, x1, y1, half, this.brushShape);
        if (!(coverage > 0)) {
          continue;
        }
        const factor = Math.min(1, Math.min(1, Math.max(0, coverage)) * pressureGain);
        this.applyBlurToLive(tex, locked, x, y, factor, gate);
      }
    }
  }

  /**
   * Direct aliased line for accumulating pixel-tip blur strokes. Mirrors
   * drawBrushLine/drawPixelLine with blur stamps (tip footprint respected,
   * distance-spaced for large tips).
   */
  private drawBlurLineSegmentAliased(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    size: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    const tip = Math.max(1, Math.round(size));
    if (tip <= 1) {
      let x = x0;
      let y = y0;
      const dx = Math.abs(x1 - x0);
      const dy = Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1;
      const sy = y0 < y1 ? 1 : -1;
      let err = dx - dy;
      for (;;) {
        this.applyBlurToLive(tex, locked, x, y, Math.min(1, this.blurPressureGain()), gate);
        if (x === x1 && y === y1) {
          break;
        }
        const e2 = 2 * err;
        if (e2 > -dy) {
          err -= dy;
          x += sx;
        }
        if (e2 < dx) {
          err += dx;
          y += sy;
        }
      }
      return;
    }
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    let x = x0;
    let y = y0;
    const step = Math.max(1, Math.floor(tip * 0.15));
    let sinceStamp = step;
    for (;;) {
      if (sinceStamp >= step) {
        this.stampBlurPixelTip(tex, locked, x, y, tip, gate);
        sinceStamp = 0;
      }
      if (x === x1 && y === y1) {
        break;
      }
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x += sx;
      }
      if (e2 < dx) {
        err += dx;
        y += sy;
      }
      sinceStamp += 1;
    }
  }

  /**
   * Paint one pixel-tip blur run (union vs accumulate). Union stamps the
   * brush footprint into the stroke mask and repaints once; accumulate
   * paints direct (AA-aware).
   */
  private paintBlurBrushLineSingle(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    const size = this.pressureBrushSize();
    if (!this.accumulate && this.strokeBase !== null && this.strokeMask !== null) {
      stampSegmentCoverage(
        this.strokeMask,
        tex.width,
        tex.height,
        x0,
        y0,
        x1,
        y1,
        size,
        this.brushShape,
        this.brushAntialias,
        this.wrapMode,
        this.maxBrushSize,
        gate,
        this.brushAngle,
      );
      const reach = this.dabReach(size);
      const dirty: GnumarusDabDirtyRect = {
        left: Math.floor(Math.min(x0, x1) - reach),
        top: Math.floor(Math.min(y0, y1) - reach),
        right: Math.ceil(Math.max(x0, x1) + reach) + 1,
        bottom: Math.ceil(Math.max(y0, y1) + reach) + 1,
      };
      this.repaintBlurFromMask(tex, this.strokeBase, this.strokeMask, locked, dirty);
      return;
    }
    if (this.brushAntialias && this.brushShape !== "line" && !(this.brushShape === "square" && this.brushAngle !== 0)) {
      this.drawBlurLineSegmentAA(tex, locked, x0, y0, x1, y1, size, gate);
      return;
    }
    this.drawBlurLineSegmentAliased(tex, locked, x0, y0, x1, y1, size, gate);
  }

  /**
   * Full brush run for retouch blur (called from the brush line path):
   * pixel-perfect filtering, soft/image spaced dabs, or pixel-tip lines.
   * Selection-brush captures are ignored (tip path), blend is ignored.
   */
  private paintBlurBrushRun(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    if (this.brushPixelPerfectActive()) {
      const stroke = this.brushPixelPerfectStroke;
      const base = this.strokeBase;
      const mask = this.strokeMask;
      if (!this.accumulate && base !== null && mask !== null) {
        walkBresenhamLinePixels(x0, y0, x1, y1, (x: number, y: number): void => {
          if (!stroke.add(x, y)) {
            return;
          }
          for (const removed of stroke.drainRemoved()) {
            if (removed.x >= 0 && removed.y >= 0 && removed.x < tex.width && removed.y < tex.height) {
              mask[removed.y * tex.width + removed.x] = 0;
            }
          }
          if (x < 0 || y < 0 || x >= tex.width || y >= tex.height) {
            return;
          }
          if (gate === undefined || gate.allow(x, y)) {
            mask[y * tex.width + x] = 255;
          }
        });
        const dirty: GnumarusDabDirtyRect = {
          left: Math.min(x0, x1) - 1,
          top: Math.min(y0, y1) - 1,
          right: Math.max(x0, x1) + 2,
          bottom: Math.max(y0, y1) + 2,
        };
        this.repaintBlurFromMask(tex, base, mask, locked, dirty);
        return;
      }
      if (this.accumulate && base !== null) {
        const pressureGain = this.blurPressureGain();
        walkBresenhamLinePixels(x0, y0, x1, y1, (x: number, y: number): void => {
          if (!stroke.add(x, y)) {
            return;
          }
          for (const removed of stroke.drainRemoved()) {
            if (removed.x >= 0 && removed.y >= 0 && removed.x < tex.width && removed.y < tex.height) {
              const at = (removed.y * tex.width + removed.x) * 4;
              tex.buffer[at] = base[at]!;
              tex.buffer[at + 1] = base[at + 1]!;
              tex.buffer[at + 2] = base[at + 2]!;
              tex.buffer[at + 3] = base[at + 3]!;
            }
          }
          this.applyBlurToLive(tex, locked, x, y, Math.min(1, pressureGain), gate);
        });
        return;
      }
    }
    if (this.brushTipKind !== "pixel") {
      this.paintBlurSegment(tex, locked, x0, y0, x1, y1);
      return;
    }
    this.paintBlurBrushLineSingle(tex, locked, x0, y0, x1, y1, gate);
  }

  /**
   * Pressure gain for retouch clone (opacity response only). Mirrors the
   * shading/blur gains: foreground alpha is ignored, only the pressure curve
   * scales the per-dab lerp factor so soft edges feather.
   */
  private clonePressureGain(): number {
    if (this.pressureResponse !== "opacity" && this.pressureResponse !== "size+opacity") {
      return 1;
    }
    return evalPressureCurve(this.pressureAlphaCurve, this.strokePressure);
  }

  /** Apply one clone stamp to a live pixel, lerping toward the base source. */
  private applyCloneToLive(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x: number,
    y: number,
    factor: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    if (!(factor > 0)) {
      return;
    }
    const source = this.cloneSource;
    const anchor = this.retouchStart;
    const base = this.strokeBase;
    if (source === null || anchor === null || base === null) {
      return;
    }
    if (gate !== undefined && !gate.allow(x, y)) {
      return;
    }
    const sx = source.x + (x - anchor.x);
    const sy = source.y + (y - anchor.y);
    let gx = x;
    let gy = y;
    let gsx = Math.round(sx);
    let gsy = Math.round(sy);
    if (this.wrapMode !== "off") {
      const wrappedDest = wrapLayerPixel(x, y, tex.width, tex.height, this.wrapMode);
      if (wrappedDest === null) {
        return;
      }
      gx = wrappedDest.x;
      gy = wrappedDest.y;
      const wrappedSource = wrapLayerPixel(gsx, gsy, tex.width, tex.height, this.wrapMode);
      if (wrappedSource === null) {
        return;
      }
      gsx = wrappedSource.x;
      gsy = wrappedSource.y;
    } else {
      if (x < 0 || y < 0 || x >= tex.width || y >= tex.height) {
        return;
      }
      gsx = Math.round(sx);
      gsy = Math.round(sy);
      if (gsx < 0 || gsy < 0 || gsx >= tex.width || gsy >= tex.height) {
        return;
      }
    }
    const clamped = Math.min(1, Math.max(0, factor));
    const sat = (gsy * tex.width + gsx) * 4;
    const sampled: GnumarusRgba = {
      r: base[sat] as number,
      g: base[sat + 1] as number,
      b: base[sat + 2] as number,
      a: base[sat + 3] as number,
    };
    const dat = (gy * tex.width + gx) * 4;
    const live: GnumarusRgba = {
      r: tex.buffer[dat] as number,
      g: tex.buffer[dat + 1] as number,
      b: tex.buffer[dat + 2] as number,
      a: tex.buffer[dat + 3] as number,
    };
    const mix = (from: number, to: number): number => Math.round(from + (to - from) * clamped);
    const out: GnumarusRgba = {
      r: mix(live.r, sampled.r),
      g: mix(live.g, sampled.g),
      b: mix(live.b, sampled.b),
      a: mix(live.a, sampled.a),
    };
    setPixel(tex.buffer, tex.width, tex.height, gx, gy, out, locked, "copy", undefined, undefined);
  }

  /**
   * Direct soft/image dab for clone strokes: per-pixel tip coverage
   * (falloff, image mask, grain, dual, angle) times flow/fuzzy/speed times
   * pressure gain scales the lerp toward the base source. Always samples the
   * stroke-start snapshot so strokes never smear themselves. Mirrors
   * paintBlurSoftDab.
   */
  private paintCloneSoftDab(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    centerX: number,
    centerY: number,
    diameter: number,
    alpha: number,
    jitter: GnumarusPaintDabJitter,
    dual: GnumarusPaintDualTip | null,
    tipAngle: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    if (!(diameter > 0) || !(alpha > 0)) {
      return;
    }
    if (this.brushTipKind === "pixel") {
      return;
    }
    if (this.brushTipKind === "image" && this.paintTipImage === null) {
      return;
    }
    if (this.cloneSource === null || this.retouchStart === null || this.strokeBase === null) {
      return;
    }
    const pressureGain = this.clonePressureGain();
    if (!(pressureGain > 0)) {
      return;
    }
    const tip = this.brushTipKind;
    const hardness = this.brushHardness;
    const tipImage = this.paintTipImage;
    const radius = diameter / 2;
    const radiusInv = radius > 1e-9 ? 1 / radius : 0;
    const reach = Math.ceil(radius) + 1;
    const minX = Math.floor(centerX - reach);
    const maxX = Math.ceil(centerX + reach);
    const minY = Math.floor(centerY - reach);
    const maxY = Math.ceil(centerY + reach);
    const useImage = tip === "image";
    const hasGrain = clampPaintGrainStrength(jitter.grainStrength) > 0;
    const hasDual = dual !== undefined && dual !== null;
    const hasAngle = Math.abs(tipAngle) > 1e-9;
    const cosA = hasAngle ? Math.cos(tipAngle) : 1;
    const sinA = hasAngle ? Math.sin(tipAngle) : 0;
    const hardClamped = Math.min(1, Math.max(0, hardness));
    const isHardDisk = !useImage && hardClamped >= 1 - 1e-9;
    const lut = useImage || isHardDisk ? null : softCoverageLut(hardness);
    const fringe = isHardDisk ? 0 : 0.5;
    const fallRadius = radius + fringe;
    const fallInv = fallRadius > 1e-9 ? 1 / fallRadius : 0;
    const dabGain = softDabGain(diameter);
    const dualScale = hasDual && dual !== null ? Math.min(4, Math.max(0.25, dual.scale)) : 1;
    const dualStrength = hasDual && dual !== null ? Math.min(1, Math.max(0, dual.strength)) : 0;
    const dualTip = hasDual && dual !== null ? dual.tip : null;
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const u = (x + 0.5 - centerX) * radiusInv;
        const v = (y + 0.5 - centerY) * radiusInv;
        const su = (x + 0.5 - centerX) * fallInv;
        const sv = (y + 0.5 - centerY) * fallInv;
        const sq = su * su + sv * sv;
        let coverage: number;
        if (sq < 1) {
          if (isHardDisk) {
            coverage = 1;
          } else if (lut !== null) {
            coverage = softLutCoverage(lut, Math.sqrt(sq));
          } else {
            coverage = softTipCoverage(su, sv, hardness);
          }
        } else {
          const rim = 1 + 0.25 * fallInv;
          if (Math.abs(su) >= rim || Math.abs(sv) >= rim) {
            continue;
          }
          coverage = softRimCoverage(su, sv, 0.25 * fallInv, hardness, lut);
        }
        coverage *= dabGain;
        if (!(coverage > 0)) {
          continue;
        }
        let lu = u;
        let lv = v;
        if (hasAngle) {
          lu = u * cosA + v * sinA;
          lv = v * cosA - u * sinA;
        }
        if (useImage && tipImage !== null) {
          coverage *= samplePaintTipAlpha(tipImage, lu, lv);
          if (!(coverage > 0)) {
            continue;
          }
        }
        if (hasGrain) {
          coverage *= paintGrainFactor(jitter, x, y);
          if (!(coverage > 0)) {
            continue;
          }
        }
        if (hasDual && dualTip !== null) {
          const sampled = samplePaintTipAlpha(dualTip, lu / dualScale, lv / dualScale);
          coverage *= 1 - dualStrength * (1 - sampled);
          if (!(coverage > 0)) {
            continue;
          }
        }
        const factor = Math.min(1, coverage * alpha * pressureGain);
        this.applyCloneToLive(tex, locked, x, y, factor, gate);
      }
    }
  }

  /**
   * Stamp one clone dab with brush dynamics. Clone always samples the
   * stroke-start snapshot (never smears), so both accumulate settings paint
   * direct; no union mask is built.
   */
  private stampCloneDabAt(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x: number,
    y: number,
    angle: number,
    batch?: { dirty: GnumarusDabDirtyRect | null },
    gate: GnumarusPixelWriteGate | undefined = undefined,
  ): void {
    void batch;
    const size = this.pressureBrushSize();
    const tipAngle = this.tipAngleMode === "direction" ? angle : 0;
    const flowGain = paintSpeedFlowGain(this.strokeVelocity, this.speedFadeAmount);
    const jitter: GnumarusPaintDabJitter = {
      fuzzy: this.paintFuzzy,
      seed: this.paintSeed,
      dabIndex: this.strokeDabIndex,
      grainStrength: this.paintGrainStrength,
      grainScale: this.paintGrainScale,
      grainSeed: this.paintSeed,
    };
    const offset = paintDabFuzzyOffset(jitter, size);
    const dabSize = paintDabFuzzySize(jitter, size);
    const dabAlpha = this.brushFlow * paintDabFuzzyAlpha(jitter) * flowGain;
    if (!pixelSprayAllow(this.paintSeed, this.strokeSalt + this.strokeDabIndex, 0, 0, this.pixelSprayDensity)) {
      this.strokeDabIndex += 1;
      return;
    }
    const dual: GnumarusPaintDualTip | null =
      this.paintDualTip === null
        ? null
        : { tip: this.paintDualTip, scale: this.paintDualScale, strength: this.paintDualStrength };
    this.paintCloneSoftDab(tex, locked, x + offset.x, y + offset.y, dabSize, dabAlpha, jitter, dual, tipAngle, gate);
    this.strokeDabIndex += 1;
  }

  /**
   * Paint one clone segment with spaced dabs (soft/image tips). Mirrors
   * paintBlurSegment, including symmetry. Always direct (no batching).
   */
  private paintCloneSegment(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): void {
    const size = this.pressureBrushSize();
    const firstSegment = this.strokePaintStart;
    const { positions, carryOut } = strokeDabPositions(
      x0, y0, x1, y1, size, this.brushSpacing, this.strokeDabCarry, this.strokePaintStart,
    );
    this.strokeDabCarry = carryOut;
    this.strokePaintStart = false;
    if (positions.length > 0) {
      const first = positions[0];
      const last = positions[positions.length - 1];
      if (first !== undefined && last !== undefined) {
        const dx = last.x - first.x;
        const dy = last.y - first.y;
        if (dx * dx + dy * dy > 1e-12) {
          const segAngle = Math.atan2(dy, dx);
          this.strokeDabAngle = firstSegment ? segAngle : blendDabAngle(this.strokeDabAngle, segAngle, 0.5);
        }
      }
    }
    const baseAngle = this.strokeDabAngle;
    const gate = this.selectionPaintGate(tex);
    const stampOne = (px: number, py: number, angle: number): void => {
      this.stampCloneDabAt(tex, locked, px, py, angle, undefined, gate);
    };
    for (const dab of positions) {
      stampOne(dab.x, dab.y, baseAngle);
      if (this.symmetryMode !== "off") {
        if (this.symmetryMode === "mirror-x" || this.symmetryMode === "both") {
          const mirrored = this.mirrorDabPoint(dab.x, dab.y, true, false);
          stampOne(mirrored.x, mirrored.y, Math.PI - baseAngle);
        }
        if (this.symmetryMode === "mirror-y" || this.symmetryMode === "both") {
          const mirrored = this.mirrorDabPoint(dab.x, dab.y, false, true);
          stampOne(mirrored.x, mirrored.y, -baseAngle);
        }
        if (this.symmetryMode === "both") {
          const mirrored = this.mirrorDabPoint(dab.x, dab.y, true, true);
          stampOne(mirrored.x, mirrored.y, Math.PI + baseAngle);
        }
      }
    }
  }

  /** Stamp one aliased pixel-tip footprint with clone (always direct). */
  private stampClonePixelTip(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    centerX: number,
    centerY: number,
    size: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    const pressureGain = this.clonePressureGain();
    if (!(pressureGain > 0)) {
      return;
    }
    const factor = Math.min(1, pressureGain);
    if (!(factor > 0)) {
      return;
    }
    const tip = Math.max(1, Math.round(size));
    const angle = clampBrushAngle(this.brushAngle);
    if (this.brushShape === "line" || (this.brushShape !== "circle" && angle !== 0)) {
      const cx = Math.round(centerX);
      const cy = Math.round(centerY);
      for (const [dx, dy] of rotatedStampOffsets(tip, this.brushShape, angle)) {
        this.applyCloneToLive(tex, locked, cx + dx, cy + dy, factor, gate);
      }
      return;
    }
    const anchor = Math.floor((tip - 1) / 2);
    const left = Math.round(centerX) - anchor;
    const top = Math.round(centerY) - anchor;
    if (this.brushShape === "square") {
      for (let dy = 0; dy < tip; dy += 1) {
        for (let dx = 0; dx < tip; dx += 1) {
          this.applyCloneToLive(tex, locked, left + dx, top + dy, factor, gate);
        }
      }
      return;
    }
    const centerG = (tip - 1) / 2;
    const thresholdG = Math.max(0, (tip * tip) / 4 - 0.5);
    for (let dy = 0; dy < tip; dy += 1) {
      for (let dx = 0; dx < tip; dx += 1) {
        const distSquared = (dx - centerG) * (dx - centerG) + (dy - centerG) * (dy - centerG);
        if (distSquared <= thresholdG + 1e-9) {
          this.applyCloneToLive(tex, locked, left + dx, top + dy, factor, gate);
        }
      }
    }
  }

  /**
   * Direct AA line for clone pixel-tip strokes. Mirrors the AA branch of
   * drawLineSegment, scaling the lerp factor by per-pixel coverage and
   * pressure gain. Always samples the stroke snapshot.
   */
  private drawCloneLineSegmentAA(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    size: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    const pressureGain = this.clonePressureGain();
    if (!(pressureGain > 0)) {
      return;
    }
    const half = size / 2;
    const pad = half + 1;
    const minX = this.wrapMode === "off" ? Math.max(0, Math.floor(Math.min(x0, x1) - pad)) : Math.floor(Math.min(x0, x1) - pad);
    const maxX = this.wrapMode === "off" ? Math.min(tex.width - 1, Math.ceil(Math.max(x0, x1) + pad)) : Math.ceil(Math.max(x0, x1) + pad);
    const minY = this.wrapMode === "off" ? Math.max(0, Math.floor(Math.min(y0, y1) - pad)) : Math.floor(Math.min(y0, y1) - pad);
    const maxY = this.wrapMode === "off" ? Math.min(tex.height - 1, Math.ceil(Math.max(y0, y1) + pad)) : Math.ceil(Math.max(y0, y1) + pad);
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const coverage = aaSegmentCoverageAt(x, y, x0, y0, x1, y1, half, this.brushShape);
        if (!(coverage > 0)) {
          continue;
        }
        const factor = Math.min(1, Math.min(1, Math.max(0, coverage)) * pressureGain);
        this.applyCloneToLive(tex, locked, x, y, factor, gate);
      }
    }
  }

  /**
   * Direct aliased line for clone pixel-tip strokes. Mirrors
   * drawBrushLine/drawPixelLine with clone stamps (tip footprint respected,
   * distance-spaced for large tips). Always samples the stroke snapshot.
   */
  private drawCloneLineSegmentAliased(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    size: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    const tip = Math.max(1, Math.round(size));
    if (tip <= 1) {
      let x = x0;
      let y = y0;
      const dx = Math.abs(x1 - x0);
      const dy = Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1;
      const sy = y0 < y1 ? 1 : -1;
      let err = dx - dy;
      for (;;) {
        this.applyCloneToLive(tex, locked, x, y, Math.min(1, this.clonePressureGain()), gate);
        if (x === x1 && y === y1) {
          break;
        }
        const e2 = 2 * err;
        if (e2 > -dy) {
          err -= dy;
          x += sx;
        }
        if (e2 < dx) {
          err += dx;
          y += sy;
        }
      }
      return;
    }
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    let x = x0;
    let y = y0;
    const step = Math.max(1, Math.floor(tip * 0.15));
    let sinceStamp = step;
    for (;;) {
      if (sinceStamp >= step) {
        this.stampClonePixelTip(tex, locked, x, y, tip, gate);
        sinceStamp = 0;
      }
      if (x === x1 && y === y1) {
        break;
      }
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x += sx;
      }
      if (e2 < dx) {
        err += dx;
        y += sy;
      }
      sinceStamp += 1;
    }
  }

  /**
   * Paint one pixel-tip clone run. Clone always samples the stroke snapshot
   * (never smears), so both accumulate settings paint direct.
   */
  private paintCloneBrushLineSingle(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    const size = this.pressureBrushSize();
    if (this.brushAntialias && this.brushShape !== "line" && !(this.brushShape === "square" && this.brushAngle !== 0)) {
      this.drawCloneLineSegmentAA(tex, locked, x0, y0, x1, y1, size, gate);
      return;
    }
    this.drawCloneLineSegmentAliased(tex, locked, x0, y0, x1, y1, size, gate);
  }

  /**
   * Full brush run for retouch clone (called from the brush line path):
   * pixel-perfect filtering, soft/image spaced dabs, or pixel-tip lines.
   * Selection-brush captures are ignored (tip path), blend is ignored, and
   * the stroke snapshot is always the sampling source (never smears).
   */
  private paintCloneBrushRun(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    if (this.brushPixelPerfectActive()) {
      const stroke = this.brushPixelPerfectStroke;
      if (this.strokeBase === null) {
        return;
      }
      {
        const pressureGain = this.clonePressureGain();
        walkBresenhamLinePixels(x0, y0, x1, y1, (x: number, y: number): void => {
          if (!stroke.add(x, y)) {
            return;
          }
          for (const removed of stroke.drainRemoved()) {
            if (removed.x >= 0 && removed.y >= 0 && removed.x < tex.width && removed.y < tex.height) {
              const at = (removed.y * tex.width + removed.x) * 4;
              const sb = this.strokeBase;
              if (sb !== null) {
                tex.buffer[at] = sb[at]!;
                tex.buffer[at + 1] = sb[at + 1]!;
                tex.buffer[at + 2] = sb[at + 2]!;
                tex.buffer[at + 3] = sb[at + 3]!;
              }
            }
          }
          this.applyCloneToLive(tex, locked, x, y, Math.min(1, pressureGain), gate);
        });
        return;
      }
    }
    if (this.brushTipKind !== "pixel") {
      this.paintCloneSegment(tex, locked, x0, y0, x1, y1);
      return;
    }
    this.paintCloneBrushLineSingle(tex, locked, x0, y0, x1, y1, gate);
  }

  /**
   * Pressure gain for retouch recolor (opacity response only). Mirrors the
   * shading/blur/clone gains: foreground alpha is scaled by the stroke
   * pressure curve, so soft edges feather.
   */
  private recolorPressureGain(): number {
    if (this.pressureResponse !== "opacity" && this.pressureResponse !== "size+opacity") {
      return 1;
    }
    return evalPressureCurve(this.pressureAlphaCurve, this.strokePressure);
  }

  /** Apply one recolor step to a live pixel, honoring channel locks (alpha kept). */
  private applyRecolorToLive(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x: number,
    y: number,
    factor: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    if (!(factor > 0)) {
      return;
    }
    if (gate !== undefined && !gate.allow(x, y)) {
      return;
    }
    let gx = x;
    let gy = y;
    if (this.wrapMode !== "off") {
      const wrapped = wrapLayerPixel(x, y, tex.width, tex.height, this.wrapMode);
      if (wrapped === null) {
        return;
      }
      gx = wrapped.x;
      gy = wrapped.y;
    } else if (x < 0 || y < 0 || x >= tex.width || y >= tex.height) {
      return;
    }
    const at = (gy * tex.width + gx) * 4;
    const current: GnumarusRgba = {
      r: tex.buffer[at] as number,
      g: tex.buffer[at + 1] as number,
      b: tex.buffer[at + 2] as number,
      a: tex.buffer[at + 3] as number,
    };
    const full = recolorTowardPaint(current, this.color, this.recolorTolerance / 100);
    if (full === null) {
      return;
    }
    const out = blendRecolorPixel(current, full, Math.min(1, factor));
    if (locked === undefined) {
      tex.buffer[at] = out.r;
      tex.buffer[at + 1] = out.g;
      tex.buffer[at + 2] = out.b;
      return;
    }
    if (locked.r !== true) {
      tex.buffer[at] = out.r;
    }
    if (locked.g !== true) {
      tex.buffer[at + 1] = out.g;
    }
    if (locked.b !== true) {
      tex.buffer[at + 2] = out.b;
    }
  }

  /**
   * Direct soft/image dab for recolor strokes: per-pixel tip coverage
   * (falloff, image mask, grain, dual, angle) times flow/fuzzy/speed times
   * pressure gain scales the lerp toward the recolored target. Pixels outside
   * the tolerance never paint. Mirrors paintCloneSoftDab.
   */
  private paintRecolorSoftDab(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    centerX: number,
    centerY: number,
    diameter: number,
    alpha: number,
    jitter: GnumarusPaintDabJitter,
    dual: GnumarusPaintDualTip | null,
    tipAngle: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    if (!(diameter > 0) || !(alpha > 0)) {
      return;
    }
    if (this.brushTipKind === "pixel") {
      return;
    }
    if (this.brushTipKind === "image" && this.paintTipImage === null) {
      return;
    }
    const pressureGain = this.recolorPressureGain();
    if (!(pressureGain > 0)) {
      return;
    }
    const tip = this.brushTipKind;
    const hardness = this.brushHardness;
    const tipImage = this.paintTipImage;
    const radius = diameter / 2;
    const radiusInv = radius > 1e-9 ? 1 / radius : 0;
    const reach = Math.ceil(radius) + 1;
    const minX = Math.floor(centerX - reach);
    const maxX = Math.ceil(centerX + reach);
    const minY = Math.floor(centerY - reach);
    const maxY = Math.ceil(centerY + reach);
    const useImage = tip === "image";
    const hasGrain = clampPaintGrainStrength(jitter.grainStrength) > 0;
    const hasDual = dual !== undefined && dual !== null;
    const hasAngle = Math.abs(tipAngle) > 1e-9;
    const cosA = hasAngle ? Math.cos(tipAngle) : 1;
    const sinA = hasAngle ? Math.sin(tipAngle) : 0;
    const hardClamped = Math.min(1, Math.max(0, hardness));
    const isHardDisk = !useImage && hardClamped >= 1 - 1e-9;
    const lut = useImage || isHardDisk ? null : softCoverageLut(hardness);
    const fringe = isHardDisk ? 0 : 0.5;
    const fallRadius = radius + fringe;
    const fallInv = fallRadius > 1e-9 ? 1 / fallRadius : 0;
    const dabGain = softDabGain(diameter);
    const dualScale = hasDual && dual !== null ? Math.min(4, Math.max(0.25, dual.scale)) : 1;
    const dualStrength = hasDual && dual !== null ? Math.min(1, Math.max(0, dual.strength)) : 0;
    const dualTip = hasDual && dual !== null ? dual.tip : null;
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const u = (x + 0.5 - centerX) * radiusInv;
        const v = (y + 0.5 - centerY) * radiusInv;
        const su = (x + 0.5 - centerX) * fallInv;
        const sv = (y + 0.5 - centerY) * fallInv;
        const sq = su * su + sv * sv;
        let coverage: number;
        if (sq < 1) {
          if (isHardDisk) {
            coverage = 1;
          } else if (lut !== null) {
            coverage = softLutCoverage(lut, Math.sqrt(sq));
          } else {
            coverage = softTipCoverage(su, sv, hardness);
          }
        } else {
          const rim = 1 + 0.25 * fallInv;
          if (Math.abs(su) >= rim || Math.abs(sv) >= rim) {
            continue;
          }
          coverage = softRimCoverage(su, sv, 0.25 * fallInv, hardness, lut);
        }
        coverage *= dabGain;
        if (!(coverage > 0)) {
          continue;
        }
        let lu = u;
        let lv = v;
        if (hasAngle) {
          lu = u * cosA + v * sinA;
          lv = v * cosA - u * sinA;
        }
        if (useImage && tipImage !== null) {
          coverage *= samplePaintTipAlpha(tipImage, lu, lv);
          if (!(coverage > 0)) {
            continue;
          }
        }
        if (hasGrain) {
          coverage *= paintGrainFactor(jitter, x, y);
          if (!(coverage > 0)) {
            continue;
          }
        }
        if (hasDual && dualTip !== null) {
          const sampled = samplePaintTipAlpha(dualTip, lu / dualScale, lv / dualScale);
          coverage *= 1 - dualStrength * (1 - sampled);
          if (!(coverage > 0)) {
            continue;
          }
        }
        const factor = Math.min(1, coverage * alpha * pressureGain);
        this.applyRecolorToLive(tex, locked, x, y, factor, gate);
      }
    }
  }

  /**
   * Stamp one recolor dab with brush dynamics. Recolor is idempotent
   * (repainting the target hue changes nothing), so both accumulate settings
   * paint direct; no union mask is built.
   */
  private stampRecolorDabAt(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x: number,
    y: number,
    angle: number,
    batch?: { dirty: GnumarusDabDirtyRect | null },
    gate: GnumarusPixelWriteGate | undefined = undefined,
  ): void {
    void batch;
    const size = this.pressureBrushSize();
    const tipAngle = this.tipAngleMode === "direction" ? angle : 0;
    const flowGain = paintSpeedFlowGain(this.strokeVelocity, this.speedFadeAmount);
    const jitter: GnumarusPaintDabJitter = {
      fuzzy: this.paintFuzzy,
      seed: this.paintSeed,
      dabIndex: this.strokeDabIndex,
      grainStrength: this.paintGrainStrength,
      grainScale: this.paintGrainScale,
      grainSeed: this.paintSeed,
    };
    const offset = paintDabFuzzyOffset(jitter, size);
    const dabSize = paintDabFuzzySize(jitter, size);
    const dabAlpha = this.brushFlow * paintDabFuzzyAlpha(jitter) * flowGain;
    if (!pixelSprayAllow(this.paintSeed, this.strokeSalt + this.strokeDabIndex, 0, 0, this.pixelSprayDensity)) {
      this.strokeDabIndex += 1;
      return;
    }
    const dual: GnumarusPaintDualTip | null =
      this.paintDualTip === null
        ? null
        : { tip: this.paintDualTip, scale: this.paintDualScale, strength: this.paintDualStrength };
    this.paintRecolorSoftDab(tex, locked, x + offset.x, y + offset.y, dabSize, dabAlpha, jitter, dual, tipAngle, gate);
    this.strokeDabIndex += 1;
  }

  /**
   * Paint one recolor segment with spaced dabs (soft/image tips). Mirrors
   * paintCloneSegment, including symmetry. Always direct (no batching).
   */
  private paintRecolorSegment(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): void {
    const size = this.pressureBrushSize();
    const firstSegment = this.strokePaintStart;
    const { positions, carryOut } = strokeDabPositions(
      x0, y0, x1, y1, size, this.brushSpacing, this.strokeDabCarry, this.strokePaintStart,
    );
    this.strokeDabCarry = carryOut;
    this.strokePaintStart = false;
    if (positions.length > 0) {
      const first = positions[0];
      const last = positions[positions.length - 1];
      if (first !== undefined && last !== undefined) {
        const dx = last.x - first.x;
        const dy = last.y - first.y;
        if (dx * dx + dy * dy > 1e-12) {
          const segAngle = Math.atan2(dy, dx);
          this.strokeDabAngle = firstSegment ? segAngle : blendDabAngle(this.strokeDabAngle, segAngle, 0.5);
        }
      }
    }
    const baseAngle = this.strokeDabAngle;
    const gate = this.selectionPaintGate(tex);
    const stampOne = (px: number, py: number, angle: number): void => {
      this.stampRecolorDabAt(tex, locked, px, py, angle, undefined, gate);
    };
    for (const dab of positions) {
      stampOne(dab.x, dab.y, baseAngle);
      if (this.symmetryMode !== "off") {
        if (this.symmetryMode === "mirror-x" || this.symmetryMode === "both") {
          const mirrored = this.mirrorDabPoint(dab.x, dab.y, true, false);
          stampOne(mirrored.x, mirrored.y, Math.PI - baseAngle);
        }
        if (this.symmetryMode === "mirror-y" || this.symmetryMode === "both") {
          const mirrored = this.mirrorDabPoint(dab.x, dab.y, false, true);
          stampOne(mirrored.x, mirrored.y, -baseAngle);
        }
        if (this.symmetryMode === "both") {
          const mirrored = this.mirrorDabPoint(dab.x, dab.y, true, true);
          stampOne(mirrored.x, mirrored.y, Math.PI + baseAngle);
        }
      }
    }
  }

  /** Stamp one aliased pixel-tip footprint with recolor (always direct). */
  private stampRecolorPixelTip(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    centerX: number,
    centerY: number,
    size: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    const pressureGain = this.recolorPressureGain();
    if (!(pressureGain > 0)) {
      return;
    }
    const factor = Math.min(1, pressureGain);
    if (!(factor > 0)) {
      return;
    }
    const tip = Math.max(1, Math.round(size));
    const angle = clampBrushAngle(this.brushAngle);
    if (this.brushShape === "line" || (this.brushShape !== "circle" && angle !== 0)) {
      const cx = Math.round(centerX);
      const cy = Math.round(centerY);
      for (const [dx, dy] of rotatedStampOffsets(tip, this.brushShape, angle)) {
        this.applyRecolorToLive(tex, locked, cx + dx, cy + dy, factor, gate);
      }
      return;
    }
    const anchor = Math.floor((tip - 1) / 2);
    const left = Math.round(centerX) - anchor;
    const top = Math.round(centerY) - anchor;
    if (this.brushShape === "square") {
      for (let dy = 0; dy < tip; dy += 1) {
        for (let dx = 0; dx < tip; dx += 1) {
          this.applyRecolorToLive(tex, locked, left + dx, top + dy, factor, gate);
        }
      }
      return;
    }
    const centerG = (tip - 1) / 2;
    const thresholdG = Math.max(0, (tip * tip) / 4 - 0.5);
    for (let dy = 0; dy < tip; dy += 1) {
      for (let dx = 0; dx < tip; dx += 1) {
        const distSquared = (dx - centerG) * (dx - centerG) + (dy - centerG) * (dy - centerG);
        if (distSquared <= thresholdG + 1e-9) {
          this.applyRecolorToLive(tex, locked, left + dx, top + dy, factor, gate);
        }
      }
    }
  }

  /**
   * Direct AA line for recolor pixel-tip strokes. Mirrors the AA branch of
   * drawLineSegment, scaling the lerp factor by per-pixel coverage and
   * pressure gain. Tolerance gating happens per pixel inside the apply.
   */
  private drawRecolorLineSegmentAA(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    size: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    const pressureGain = this.recolorPressureGain();
    if (!(pressureGain > 0)) {
      return;
    }
    const half = size / 2;
    const pad = half + 1;
    const minX = this.wrapMode === "off" ? Math.max(0, Math.floor(Math.min(x0, x1) - pad)) : Math.floor(Math.min(x0, x1) - pad);
    const maxX = this.wrapMode === "off" ? Math.min(tex.width - 1, Math.ceil(Math.max(x0, x1) + pad)) : Math.ceil(Math.max(x0, x1) + pad);
    const minY = this.wrapMode === "off" ? Math.max(0, Math.floor(Math.min(y0, y1) - pad)) : Math.floor(Math.min(y0, y1) - pad);
    const maxY = this.wrapMode === "off" ? Math.min(tex.height - 1, Math.ceil(Math.max(y0, y1) + pad)) : Math.ceil(Math.max(y0, y1) + pad);
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const coverage = aaSegmentCoverageAt(x, y, x0, y0, x1, y1, half, this.brushShape);
        if (!(coverage > 0)) {
          continue;
        }
        const factor = Math.min(1, Math.min(1, Math.max(0, coverage)) * pressureGain);
        this.applyRecolorToLive(tex, locked, x, y, factor, gate);
      }
    }
  }

  /**
   * Direct aliased line for recolor pixel-tip strokes. Mirrors
   * drawBrushLine/drawPixelLine with recolor stamps (tip footprint respected,
   * distance-spaced for large tips).
   */
  private drawRecolorLineSegmentAliased(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    size: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    const tip = Math.max(1, Math.round(size));
    if (tip <= 1) {
      let x = x0;
      let y = y0;
      const dx = Math.abs(x1 - x0);
      const dy = Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1;
      const sy = y0 < y1 ? 1 : -1;
      let err = dx - dy;
      for (;;) {
        this.applyRecolorToLive(tex, locked, x, y, Math.min(1, this.recolorPressureGain()), gate);
        if (x === x1 && y === y1) {
          break;
        }
        const e2 = 2 * err;
        if (e2 > -dy) {
          err -= dy;
          x += sx;
        }
        if (e2 < dx) {
          err += dx;
          y += sy;
        }
      }
      return;
    }
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    let x = x0;
    let y = y0;
    const step = Math.max(1, Math.floor(tip * 0.15));
    let sinceStamp = step;
    for (;;) {
      if (sinceStamp >= step) {
        this.stampRecolorPixelTip(tex, locked, x, y, tip, gate);
        sinceStamp = 0;
      }
      if (x === x1 && y === y1) {
        break;
      }
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x += sx;
      }
      if (e2 < dx) {
        err += dx;
        y += sy;
      }
      sinceStamp += 1;
    }
  }

  /**
   * Paint one pixel-tip recolor run. Recolor is idempotent (repainting the
   * target hue changes nothing), so both accumulate settings paint direct.
   */
  private paintRecolorBrushLineSingle(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    const size = this.pressureBrushSize();
    if (this.brushAntialias && this.brushShape !== "line" && !(this.brushShape === "square" && this.brushAngle !== 0)) {
      this.drawRecolorLineSegmentAA(tex, locked, x0, y0, x1, y1, size, gate);
      return;
    }
    this.drawRecolorLineSegmentAliased(tex, locked, x0, y0, x1, y1, size, gate);
  }

  /**
   * Full brush run for retouch recolor (called from the brush line path):
   * pixel-perfect filtering, soft/image spaced dabs, or pixel-tip lines.
   * Selection-brush captures are ignored (tip path), blend is ignored, and
   * out-of-tolerance pixels never paint.
   */
  private paintRecolorBrushRun(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    if (this.brushPixelPerfectActive()) {
      const stroke = this.brushPixelPerfectStroke;
      if (this.strokeBase === null) {
        return;
      }
      {
        const pressureGain = this.recolorPressureGain();
        walkBresenhamLinePixels(x0, y0, x1, y1, (x: number, y: number): void => {
          if (!stroke.add(x, y)) {
            return;
          }
          for (const removed of stroke.drainRemoved()) {
            if (removed.x >= 0 && removed.y >= 0 && removed.x < tex.width && removed.y < tex.height) {
              const at = (removed.y * tex.width + removed.x) * 4;
              const sb = this.strokeBase;
              if (sb !== null) {
                tex.buffer[at] = sb[at]!;
                tex.buffer[at + 1] = sb[at + 1]!;
                tex.buffer[at + 2] = sb[at + 2]!;
                tex.buffer[at + 3] = sb[at + 3]!;
              }
            }
          }
          this.applyRecolorToLive(tex, locked, x, y, Math.min(1, pressureGain), gate);
        });
        return;
      }
    }
    if (this.brushTipKind !== "pixel") {
      this.paintRecolorSegment(tex, locked, x0, y0, x1, y1);
      return;
    }
    this.paintRecolorBrushLineSingle(tex, locked, x0, y0, x1, y1, gate);
  }

  /**
   * Pressure gain for retouch jumble (opacity response only). Mirrors the
   * other retouch gains: foreground alpha is ignored, only the pressure
   * curve scales the per-pixel swap distance.
   */
  private jumblePressureGain(): number {
    if (this.pressureResponse !== "opacity" && this.pressureResponse !== "size+opacity") {
      return 1;
    }
    return evalPressureCurve(this.pressureAlphaCurve, this.strokePressure);
  }

  /** Apply one jumble swap to a live pixel, honoring channel locks and gates. */
  private applyJumbleToLive(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x: number,
    y: number,
    radius: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    if (!(radius > 0)) {
      return;
    }
    const offset = jumbleOffset(radius, Math.random(), Math.random());
    const sx = x + offset.dx;
    const sy = y + offset.dy;
    if (gate !== undefined && (!gate.allow(x, y) || !gate.allow(sx, sy))) {
      return;
    }
    let gx = x;
    let gy = y;
    let gsx = sx;
    let gsy = sy;
    if (this.wrapMode !== "off") {
      const wrappedDest = wrapLayerPixel(x, y, tex.width, tex.height, this.wrapMode);
      if (wrappedDest === null) {
        return;
      }
      gx = wrappedDest.x;
      gy = wrappedDest.y;
      const wrappedSource = wrapLayerPixel(sx, sy, tex.width, tex.height, this.wrapMode);
      if (wrappedSource === null) {
        return;
      }
      gsx = wrappedSource.x;
      gsy = wrappedSource.y;
    } else if (
      x < 0 || y < 0 || x >= tex.width || y >= tex.height ||
      sx < 0 || sy < 0 || sx >= tex.width || sy >= tex.height
    ) {
      return;
    }
    swapJumblePixels(tex.buffer, tex.width, tex.height, gx, gy, gsx, gsy, locked);
  }

  /**
   * Direct soft/image dab for jumble strokes: per-pixel tip coverage
   * (falloff, image mask, grain, dual, angle) times flow/fuzzy/speed times
   * pressure gain scales the swap distance, so soft edges shuffle less.
   * Mirrors paintCloneSoftDab.
   */
  private paintJumbleSoftDab(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    centerX: number,
    centerY: number,
    diameter: number,
    alpha: number,
    jitter: GnumarusPaintDabJitter,
    dual: GnumarusPaintDualTip | null,
    tipAngle: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    if (!(diameter > 0) || !(alpha > 0)) {
      return;
    }
    if (this.brushTipKind === "pixel") {
      return;
    }
    if (this.brushTipKind === "image" && this.paintTipImage === null) {
      return;
    }
    const pressureGain = this.jumblePressureGain();
    if (!(pressureGain > 0)) {
      return;
    }
    const tip = this.brushTipKind;
    const hardness = this.brushHardness;
    const tipImage = this.paintTipImage;
    const radius = diameter / 2;
    const radiusInv = radius > 1e-9 ? 1 / radius : 0;
    const reach = Math.ceil(radius) + 1;
    const minX = Math.floor(centerX - reach);
    const maxX = Math.ceil(centerX + reach);
    const minY = Math.floor(centerY - reach);
    const maxY = Math.ceil(centerY + reach);
    const useImage = tip === "image";
    const hasGrain = clampPaintGrainStrength(jitter.grainStrength) > 0;
    const hasDual = dual !== undefined && dual !== null;
    const hasAngle = Math.abs(tipAngle) > 1e-9;
    const cosA = hasAngle ? Math.cos(tipAngle) : 1;
    const sinA = hasAngle ? Math.sin(tipAngle) : 0;
    const hardClamped = Math.min(1, Math.max(0, hardness));
    const isHardDisk = !useImage && hardClamped >= 1 - 1e-9;
    const lut = useImage || isHardDisk ? null : softCoverageLut(hardness);
    const fringe = isHardDisk ? 0 : 0.5;
    const fallRadius = radius + fringe;
    const fallInv = fallRadius > 1e-9 ? 1 / fallRadius : 0;
    const dabGain = softDabGain(diameter);
    const dualScale = hasDual && dual !== null ? Math.min(4, Math.max(0.25, dual.scale)) : 1;
    const dualStrength = hasDual && dual !== null ? Math.min(1, Math.max(0, dual.strength)) : 0;
    const dualTip = hasDual && dual !== null ? dual.tip : null;
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const u = (x + 0.5 - centerX) * radiusInv;
        const v = (y + 0.5 - centerY) * radiusInv;
        const su = (x + 0.5 - centerX) * fallInv;
        const sv = (y + 0.5 - centerY) * fallInv;
        const sq = su * su + sv * sv;
        let coverage: number;
        if (sq < 1) {
          if (isHardDisk) {
            coverage = 1;
          } else if (lut !== null) {
            coverage = softLutCoverage(lut, Math.sqrt(sq));
          } else {
            coverage = softTipCoverage(su, sv, hardness);
          }
        } else {
          const rim = 1 + 0.25 * fallInv;
          if (Math.abs(su) >= rim || Math.abs(sv) >= rim) {
            continue;
          }
          coverage = softRimCoverage(su, sv, 0.25 * fallInv, hardness, lut);
        }
        coverage *= dabGain;
        if (!(coverage > 0)) {
          continue;
        }
        let lu = u;
        let lv = v;
        if (hasAngle) {
          lu = u * cosA + v * sinA;
          lv = v * cosA - u * sinA;
        }
        if (useImage && tipImage !== null) {
          coverage *= samplePaintTipAlpha(tipImage, lu, lv);
          if (!(coverage > 0)) {
            continue;
          }
        }
        if (hasGrain) {
          coverage *= paintGrainFactor(jitter, x, y);
          if (!(coverage > 0)) {
            continue;
          }
        }
        if (hasDual && dualTip !== null) {
          const sampled = samplePaintTipAlpha(dualTip, lu / dualScale, lv / dualScale);
          coverage *= 1 - dualStrength * (1 - sampled);
          if (!(coverage > 0)) {
            continue;
          }
        }
        const swapRadius = radius * Math.min(1, coverage * alpha * pressureGain);
        this.applyJumbleToLive(tex, locked, x, y, swapRadius, gate);
      }
    }
  }

  /**
   * Stamp one jumble dab with brush dynamics. Jumble shuffles live pixels,
   * so both accumulate settings paint direct; no union mask is built.
   */
  private stampJumbleDabAt(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x: number,
    y: number,
    angle: number,
    batch?: { dirty: GnumarusDabDirtyRect | null },
    gate: GnumarusPixelWriteGate | undefined = undefined,
  ): void {
    void batch;
    const size = this.pressureBrushSize();
    const tipAngle = this.tipAngleMode === "direction" ? angle : 0;
    const flowGain = paintSpeedFlowGain(this.strokeVelocity, this.speedFadeAmount);
    const jitter: GnumarusPaintDabJitter = {
      fuzzy: this.paintFuzzy,
      seed: this.paintSeed,
      dabIndex: this.strokeDabIndex,
      grainStrength: this.paintGrainStrength,
      grainScale: this.paintGrainScale,
      grainSeed: this.paintSeed,
    };
    const offset = paintDabFuzzyOffset(jitter, size);
    const dabSize = paintDabFuzzySize(jitter, size);
    const dabAlpha = this.brushFlow * paintDabFuzzyAlpha(jitter) * flowGain;
    if (!pixelSprayAllow(this.paintSeed, this.strokeSalt + this.strokeDabIndex, 0, 0, this.pixelSprayDensity)) {
      this.strokeDabIndex += 1;
      return;
    }
    const dual: GnumarusPaintDualTip | null =
      this.paintDualTip === null
        ? null
        : { tip: this.paintDualTip, scale: this.paintDualScale, strength: this.paintDualStrength };
    this.paintJumbleSoftDab(tex, locked, x + offset.x, y + offset.y, dabSize, dabAlpha, jitter, dual, tipAngle, gate);
    this.strokeDabIndex += 1;
  }

  /**
   * Paint one jumble segment with spaced dabs (soft/image tips). Mirrors
   * paintCloneSegment, including symmetry. Always direct (no batching).
   */
  private paintJumbleSegment(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): void {
    const size = this.pressureBrushSize();
    const firstSegment = this.strokePaintStart;
    const { positions, carryOut } = strokeDabPositions(
      x0, y0, x1, y1, size, this.brushSpacing, this.strokeDabCarry, this.strokePaintStart,
    );
    this.strokeDabCarry = carryOut;
    this.strokePaintStart = false;
    if (positions.length > 0) {
      const first = positions[0];
      const last = positions[positions.length - 1];
      if (first !== undefined && last !== undefined) {
        const dx = last.x - first.x;
        const dy = last.y - first.y;
        if (dx * dx + dy * dy > 1e-12) {
          const segAngle = Math.atan2(dy, dx);
          this.strokeDabAngle = firstSegment ? segAngle : blendDabAngle(this.strokeDabAngle, segAngle, 0.5);
        }
      }
    }
    const baseAngle = this.strokeDabAngle;
    const gate = this.selectionPaintGate(tex);
    const stampOne = (px: number, py: number, angle: number): void => {
      this.stampJumbleDabAt(tex, locked, px, py, angle, undefined, gate);
    };
    for (const dab of positions) {
      stampOne(dab.x, dab.y, baseAngle);
      if (this.symmetryMode !== "off") {
        if (this.symmetryMode === "mirror-x" || this.symmetryMode === "both") {
          const mirrored = this.mirrorDabPoint(dab.x, dab.y, true, false);
          stampOne(mirrored.x, mirrored.y, Math.PI - baseAngle);
        }
        if (this.symmetryMode === "mirror-y" || this.symmetryMode === "both") {
          const mirrored = this.mirrorDabPoint(dab.x, dab.y, false, true);
          stampOne(mirrored.x, mirrored.y, -baseAngle);
        }
        if (this.symmetryMode === "both") {
          const mirrored = this.mirrorDabPoint(dab.x, dab.y, true, true);
          stampOne(mirrored.x, mirrored.y, Math.PI + baseAngle);
        }
      }
    }
  }

  /** Stamp one aliased pixel-tip footprint with jumble (always direct). */
  private stampJumblePixelTip(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    centerX: number,
    centerY: number,
    size: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    const pressureGain = this.jumblePressureGain();
    if (!(pressureGain > 0)) {
      return;
    }
    const radius = Math.max(0, size / 2) * Math.min(1, pressureGain);
    if (!(radius > 0)) {
      return;
    }
    const tip = Math.max(1, Math.round(size));
    const angle = clampBrushAngle(this.brushAngle);
    if (this.brushShape === "line" || (this.brushShape !== "circle" && angle !== 0)) {
      const cx = Math.round(centerX);
      const cy = Math.round(centerY);
      for (const [dx, dy] of rotatedStampOffsets(tip, this.brushShape, angle)) {
        this.applyJumbleToLive(tex, locked, cx + dx, cy + dy, radius, gate);
      }
      return;
    }
    const anchor = Math.floor((tip - 1) / 2);
    const left = Math.round(centerX) - anchor;
    const top = Math.round(centerY) - anchor;
    if (this.brushShape === "square") {
      for (let dy = 0; dy < tip; dy += 1) {
        for (let dx = 0; dx < tip; dx += 1) {
          this.applyJumbleToLive(tex, locked, left + dx, top + dy, radius, gate);
        }
      }
      return;
    }
    const centerG = (tip - 1) / 2;
    const thresholdG = Math.max(0, (tip * tip) / 4 - 0.5);
    for (let dy = 0; dy < tip; dy += 1) {
      for (let dx = 0; dx < tip; dx += 1) {
        const distSquared = (dx - centerG) * (dx - centerG) + (dy - centerG) * (dy - centerG);
        if (distSquared <= thresholdG + 1e-9) {
          this.applyJumbleToLive(tex, locked, left + dx, top + dy, radius, gate);
        }
      }
    }
  }

  /**
   * Direct AA line for jumble pixel-tip strokes. Mirrors the AA branch of
   * drawLineSegment, scaling the swap distance by per-pixel coverage and
   * pressure gain.
   */
  private drawJumbleLineSegmentAA(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    size: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    const pressureGain = this.jumblePressureGain();
    if (!(pressureGain > 0)) {
      return;
    }
    const half = size / 2;
    const pad = half + 1;
    const minX = this.wrapMode === "off" ? Math.max(0, Math.floor(Math.min(x0, x1) - pad)) : Math.floor(Math.min(x0, x1) - pad);
    const maxX = this.wrapMode === "off" ? Math.min(tex.width - 1, Math.ceil(Math.max(x0, x1) + pad)) : Math.ceil(Math.max(x0, x1) + pad);
    const minY = this.wrapMode === "off" ? Math.max(0, Math.floor(Math.min(y0, y1) - pad)) : Math.floor(Math.min(y0, y1) - pad);
    const maxY = this.wrapMode === "off" ? Math.min(tex.height - 1, Math.ceil(Math.max(y0, y1) + pad)) : Math.ceil(Math.max(y0, y1) + pad);
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const coverage = aaSegmentCoverageAt(x, y, x0, y0, x1, y1, half, this.brushShape);
        if (!(coverage > 0)) {
          continue;
        }
        const radius = half * Math.min(1, Math.min(1, Math.max(0, coverage)) * pressureGain);
        this.applyJumbleToLive(tex, locked, x, y, radius, gate);
      }
    }
  }

  /**
   * Direct aliased line for jumble pixel-tip strokes. Mirrors
   * drawBrushLine/drawPixelLine with jumble stamps (tip footprint respected,
   * distance-spaced for large tips).
   */
  private drawJumbleLineSegmentAliased(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    size: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    const tip = Math.max(1, Math.round(size));
    if (tip <= 1) {
      let x = x0;
      let y = y0;
      const dx = Math.abs(x1 - x0);
      const dy = Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1;
      const sy = y0 < y1 ? 1 : -1;
      let err = dx - dy;
      for (;;) {
        this.applyJumbleToLive(tex, locked, x, y, Math.max(0, size / 2) * Math.min(1, this.jumblePressureGain()), gate);
        if (x === x1 && y === y1) {
          break;
        }
        const e2 = 2 * err;
        if (e2 > -dy) {
          err -= dy;
          x += sx;
        }
        if (e2 < dx) {
          err += dx;
          y += sy;
        }
      }
      return;
    }
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    let x = x0;
    let y = y0;
    const step = Math.max(1, Math.floor(tip * 0.15));
    let sinceStamp = step;
    for (;;) {
      if (sinceStamp >= step) {
        this.stampJumblePixelTip(tex, locked, x, y, tip, gate);
        sinceStamp = 0;
      }
      if (x === x1 && y === y1) {
        break;
      }
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x += sx;
      }
      if (e2 < dx) {
        err += dx;
        y += sy;
      }
      sinceStamp += 1;
    }
  }

  /**
   * Paint one pixel-tip jumble run. Jumble shuffles live pixels, so both
   * accumulate settings paint direct.
   */
  private paintJumbleBrushLineSingle(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    const size = this.pressureBrushSize();
    if (this.brushAntialias && this.brushShape !== "line" && !(this.brushShape === "square" && this.brushAngle !== 0)) {
      this.drawJumbleLineSegmentAA(tex, locked, x0, y0, x1, y1, size, gate);
      return;
    }
    this.drawJumbleLineSegmentAliased(tex, locked, x0, y0, x1, y1, size, gate);
  }

  /**
   * Full brush run for retouch jumble (called from the brush line path):
   * pixel-perfect filtering, soft/image spaced dabs, or pixel-tip lines.
   * Selection-brush captures are ignored (tip path), blend is ignored.
   */
  private paintJumbleBrushRun(
    tex: GnumarusPaintTarget,
    locked: GnumarusChannelLock,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    gate: GnumarusPixelWriteGate | undefined,
  ): void {
    if (this.brushPixelPerfectActive()) {
      const stroke = this.brushPixelPerfectStroke;
      if (this.strokeBase === null) {
        return;
      }
      {
        walkBresenhamLinePixels(x0, y0, x1, y1, (x: number, y: number): void => {
          if (!stroke.add(x, y)) {
            return;
          }
          for (const removed of stroke.drainRemoved()) {
            if (removed.x >= 0 && removed.y >= 0 && removed.x < tex.width && removed.y < tex.height) {
              const at = (removed.y * tex.width + removed.x) * 4;
              const sb = this.strokeBase;
              if (sb !== null) {
                tex.buffer[at] = sb[at]!;
                tex.buffer[at + 1] = sb[at + 1]!;
                tex.buffer[at + 2] = sb[at + 2]!;
                tex.buffer[at + 3] = sb[at + 3]!;
              }
            }
          }
          this.applyJumbleToLive(tex, locked, x, y, Math.max(0, this.pressureBrushSize() / 2) * Math.min(1, this.jumblePressureGain()), gate);
        });
        return;
      }
    }
    if (this.brushTipKind !== "pixel") {
      this.paintJumbleSegment(tex, locked, x0, y0, x1, y1);
      return;
    }
    this.paintJumbleBrushLineSingle(tex, locked, x0, y0, x1, y1, gate);
  }


  /**
   * Draw the armed cubic Bezier through (x, y) as the end control point.
   * Requires start/end plus the start control point; renders the curve,
   * destroys all auxiliaries and returns true when pixels changed.
   */
  commitCurveTo(c2x: number, c2y: number, pressure: number): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    if (this.curvePhase !== "awaitC2") {
      return false;
    }
    const p0 = this.curveP0;
    const p3 = this.curveP3;
    const c1 = this.curveC1;
    if (p0 === null || p3 === null || c1 === null) {
      return false;
    }
    if (!Number.isFinite(c2x) || !Number.isFinite(c2y)) {
      return false;
    }
    const layer = this.activeLayer();
    if (layer === null) {
      return false;
    }
    const ensured = this.ensureCellContent(layer.id, this.currentFrame);
    if (ensured === null) {
      return false;
    }
    if (this.denyEditIfLayerNotEditable(layer.id)) {
      return false;
    }
    const tex = ensured.texture;
    this.beginCommittedBrushStroke(tex, pressure);
    // Quantize like the brush input path (floored when not anti-aliased)
    // so the integer-only stroke walkers receive valid endpoints.
    const quantize = (value: number): number => (this.brushAntialias ? value : Math.floor(value));
    const samples = this.flattenCubicForBrush(
      { x: p0.x, y: p0.y },
      { x: c1.x, y: c1.y },
      { x: c2x, y: c2y },
      { x: p3.x, y: p3.y },
    );
    this.paintBrushStrokePath(
      tex,
      layer.lockedChannels,
      samples.map((point) => ({ x: quantize(point.x), y: quantize(point.y) })),
    );
    const painted = this.finishCommittedBrushStroke(tex);
    this.resetCurveState();
    if (!painted) {
      this.syncAllLayerRenders();
      this.refreshLayerStacking();
      this.render();
      this.updatePreviews();
      this.emitStats();
      return false;
    }
    this.syncAllLayerRenders();
    this.markTextureViewsDirty(tex.id);
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /** Position the stabilizer focus dot and rope line for the brush tool. */
  private updateStabilizerOverlay(): void {
    const mouse = this.lastMouseClient;
    if (!this.isStabilizing() || mouse === null || this.stabilizerPos === null) {
      this.previewStabilizer.style.display = "none";
      this.previewStabilizerLine.style.display = "none";
      return;
    }
    const focusClient = this.stabilizerPosToClient(this.stabilizerPos);
    if (focusClient === null) {
      this.previewStabilizer.style.display = "none";
      this.previewStabilizerLine.style.display = "none";
      return;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    const dotSize = 10;
    this.previewStabilizer.style.display = "block";
    this.previewStabilizer.style.left = `${focusClient.x - rect.left - dotSize / 2}px`;
    this.previewStabilizer.style.top = `${focusClient.y - rect.top - dotSize / 2}px`;
    // Rope line from the raw cursor to the paint focus; also useful for
    // follow mode as a lag indicator.
    this.previewSvg.style.display = "block";
    this.previewStabilizerLine.style.display = "block";
    this.previewStabilizerLine.setAttribute("x1", String(mouse.x - rect.left));
    this.previewStabilizerLine.setAttribute("y1", String(mouse.y - rect.top));
    this.previewStabilizerLine.setAttribute("x2", String(focusClient.x - rect.left));
    this.previewStabilizerLine.setAttribute("y2", String(focusClient.y - rect.top));
  }

  /** Cell-image rect currently shown as marching ants: rubber band or floating selection. */
  /**
   * Selection outline in home texture pixels: rubber band corners, or the
   * transformed floating quad. Null when nothing is shown.
   */
  private selectionOverlayQuad(): Array<{ x: number; y: number }> | null {
    if (this.rectDrag !== null) {
      const drag = this.rectDrag;
      const x0 = Math.min(drag.x0, drag.x1);
      const y0 = Math.min(drag.y0, drag.y1);
      const x1 = Math.max(drag.x0, drag.x1) + 1;
      const y1 = Math.max(drag.y0, drag.y1) + 1;
      return [
        { x: x0, y: y0 },
        { x: x1, y: y0 },
        { x: x1, y: y1 },
        { x: x0, y: y1 },
      ];
    }
    const floating = this.floating;
    if (floating !== null && floating.active && this.floatingHomeVisible()) {
      const placement = this.floatingPlacement(floating);
      const corners: Array<[number, number]> = [
        [0, 0],
        [floating.width, 0],
        [floating.width, floating.height],
        [0, floating.height],
      ];
      return corners.map(([x, y]) => forwardSelectionPoint(placement, x, y));
    }
    if (this.tool === "transform" || this.tool === "transform3d") {
      // Non-destructive overlay: the active layer box in its own image
      // pixels (the layer transform applies at draw time in toClient).
      const layer = this.activeLayer();
      if (layer === null || layer.width < 1 || layer.height < 1) {
        return null;
      }
      return [
        { x: 0, y: 0 },
        { x: layer.width, y: 0 },
        { x: layer.width, y: layer.height },
        { x: 0, y: layer.height },
      ];
    }
    return null;
  }

  /**
   * True masked boundary of the active floating selection in home texture
   * pixels, for the marching-ants path overlay. Null for plain rectangular
   * selections (the quad polygon covers those), rubber bands, layer boxes,
   * or hidden floatings.
   */
  private selectionOverlayBoundaryRuns(): Array<{ ax: number; ay: number; bx: number; by: number }> | null {
    const floating = this.floating;
    if (floating === null || !floating.active || !this.floatingHomeVisible() || floating.maskFull) {
      return null;
    }
    const placement = this.floatingPlacement(floating);
    const runs = selectionMaskBoundaryRuns(floating.mask, floating.width, floating.height);
    if (runs.length === 0) {
      return null;
    }
    return runs.map((run) => {
      const a = forwardSelectionPoint(placement, run.ax, run.ay);
      const b = forwardSelectionPoint(placement, run.bx, run.by);
      return { ax: a.x, ay: a.y, bx: b.x, by: b.y };
    });
  }

  /** Hide every selection anchor group. */
  private hideSelectionHandles(): void {
    for (const handle of this.selectionHandles) {
      handle.group.style.display = "none";
    }
  }

  /** Integer layer box of the pending selection, or null when inapplicable. */
  private pendingResizeBox(): { x0: number; y0: number; x1: number; y1: number } | null {
    const floating = this.floating;
    if (
      floating === null ||
      !floating.active ||
      !floating.pendingCut ||
      (floating.selectionKind !== "rect" && floating.selectionKind !== "ellipse")
    ) {
      return null;
    }
    const layer = this.activeLayer();
    if (layer === null || layer.width < 1 || layer.height < 1) {
      return null;
    }
    const x0 = Math.round(floating.cx - floating.width / 2);
    const y0 = Math.round(floating.cy - floating.height / 2);
    return { x0, y0, x1: x0 + floating.width, y1: y0 + floating.height };
  }

  /** Resize-handle positions in container pixels, or null when hidden. */
  private pendingResizeHandleLayout(): Array<{ id: GnumarusPendingResizeHandleId; x: number; y: number }> | null {
    const floating = this.floating;
    if (
      floating === null ||
      !floating.active ||
      !floating.pendingCut ||
      (floating.selectionKind !== "rect" && floating.selectionKind !== "ellipse") ||
      (this.tool !== "rectselect" && this.tool !== "ellipse") ||
      !this.floatingHomeVisible()
    ) {
      return null;
    }
    const layer = this.activeLayer();
    if (layer === null) {
      return null;
    }
    const rect = this.container.getBoundingClientRect();
    const toLocal = (imageX: number, imageY: number): { x: number; y: number } => {
      const project = layerImageToProject(imageX, imageY, layer.width, layer.height, layer.transform);
      const client = projectToScreen(
        project.x,
        project.y,
        { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
        this.viewTransform(),
      );
      return { x: client.x - rect.left, y: client.y - rect.top };
    };
    const box = this.pendingResizeBox();
    if (box === null) {
      return null;
    }
    const corners: Record<GnumarusPendingResizeHandleId, { x: number; y: number }> = {
      nw: toLocal(box.x0, box.y0),
      n: toLocal((box.x0 + box.x1) / 2, box.y0),
      ne: toLocal(box.x1, box.y0),
      e: toLocal(box.x1, (box.y0 + box.y1) / 2),
      se: toLocal(box.x1, box.y1),
      s: toLocal((box.x0 + box.x1) / 2, box.y1),
      sw: toLocal(box.x0, box.y1),
      w: toLocal(box.x0, (box.y0 + box.y1) / 2),
    };
    return (Object.keys(corners) as GnumarusPendingResizeHandleId[]).map((id) => ({ id, ...corners[id]! }));
  }



  /** Test hook: pending resize handle positions in container pixels. */
  getPendingResizeHandles(): Array<{ id: string; x: number; y: number }> {
    return (this.pendingResizeHandleLayout() ?? []).map((handle) => ({ ...handle }));
  }

  /** Nearest pending-resize handle within grab radius, or null. */
  /**
   * Continuous GIMP-style border hit test for a pending rect/ellipse: any
   * point near the box outline grabs it (corners win ties), so zooming to
   * an arbitrary border point still allows precise resizing. Null when no
   * resizable pending selection applies.
   */
  private hitPendingResizeHandle(clientX: number, clientY: number): GnumarusPendingResizeHandleId | null {
    const layout = this.pendingResizeHandleLayout();
    if (layout === null) {
      return null;
    }
    const rect = this.container.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const at: Record<string, { x: number; y: number }> = {};
    for (const handle of layout) {
      at[handle.id] = handle;
    }
    const nw = at["nw"];
    const ne = at["ne"];
    const sw = at["sw"];
    const se = at["se"];
    if (nw === undefined || ne === undefined || sw === undefined || se === undefined) {
      return null;
    }
    const cornerRadius = 14;
    const corners: Array<{ id: GnumarusPendingResizeHandleId; x: number; y: number }> = [
      { id: "nw", ...nw },
      { id: "ne", ...ne },
      { id: "sw", ...sw },
      { id: "se", ...se },
    ];
    for (const corner of corners) {
      const dx = corner.x - px;
      const dy = corner.y - py;
      if (dx * dx + dy * dy <= cornerRadius * cornerRadius) {
        return corner.id;
      }
    }
    // Distance from the point to each box side (container pixels).
    const band = 8;
    const top = Math.abs(py - nw.y);
    const bottom = Math.abs(py - sw.y);
    const left = Math.abs(px - nw.x);
    const right = Math.abs(px - ne.x);
    const withinX = px >= Math.min(nw.x, ne.x) - band && px <= Math.max(nw.x, ne.x) + band;
    const withinY = py >= Math.min(nw.y, sw.y) - band && py <= Math.max(nw.y, sw.y) + band;
    type Edge = { id: GnumarusPendingResizeHandleId; dist: number; near: boolean };
    const edges: Edge[] = [
      { id: "n", dist: top, near: withinX },
      { id: "s", dist: bottom, near: withinX },
      { id: "w", dist: left, near: withinY },
      { id: "e", dist: right, near: withinY },
    ];
    let best: GnumarusPendingResizeHandleId | null = null;
    let bestDist = band;
    for (const edge of edges) {
      if (edge.near && edge.dist <= bestDist) {
        bestDist = edge.dist;
        best = edge.id;
      }
    }
    return best;
  }

  /** Cursor for a pending-resize border hit (matches the drag it would start). */
  private pendingResizeCursor(id: GnumarusPendingResizeHandleId): string {
    switch (id) {
      case "nw":
      case "se":
        return "nwse-resize";
      case "ne":
      case "sw":
        return "nesw-resize";
      case "n":
      case "s":
        return "ns-resize";
      default:
        return "ew-resize";
    }
  }

  /** Begin a pending-resize drag on a box handle. */
  private beginPendingResizeDrag(event: PointerEvent, id: GnumarusPendingResizeHandleId): void {
    event.preventDefault();
    const box = this.pendingResizeBox();
    if (box === null) {
      return;
    }
    this.pendingResizeDrag = { id, x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1 };
    window.addEventListener("pointermove", this.updatePendingResizeDrag);
    window.addEventListener("pointerup", this.endPendingResizeDrag);
    window.addEventListener("pointercancel", this.endPendingResizeDrag);
  }

  private readonly updatePendingResizeDrag = (event: PointerEvent): void => {
    const drag = this.pendingResizeDrag;
    const floating = this.floating;
    const layer = this.activeLayer();
    if (drag === null || floating === null || !floating.active || !floating.pendingCut || layer === null) {
      return;
    }
    const cursor = this.clientToLayerImageFloat(event.clientX, event.clientY);
    if (cursor === null) {
      return;
    }
    // Handles sit on box boundaries (integer image coords), so snap the
    // cursor to the nearest pixel instead of biasing by half a pixel.
    const resized = resizeSelectionBox(
      { x0: drag.x0, y0: drag.y0, x1: drag.x1, y1: drag.y1 },
      drag.id,
      cursor.x,
      cursor.y,
      layer.width,
      layer.height,
    );
    if (resized === null) {
      return;
    }
    this.applyPendingResizeBox(floating, resized.x0, resized.y0, resized.x1, resized.y1);
  };

  private readonly endPendingResizeDrag = (): void => {
    window.removeEventListener("pointermove", this.updatePendingResizeDrag);
    window.removeEventListener("pointerup", this.endPendingResizeDrag);
    window.removeEventListener("pointercancel", this.endPendingResizeDrag);
    this.pendingResizeDrag = null;
  };

  /** Resize the pending selection box and rebuild its mask (mask-only). */
  private applyPendingResizeBox(
    floating: GnumarusFloatingSelection,
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
  ): void {
    const width = maxX - minX;
    const height = maxY - minY;
    if (width < 1 || height < 1 || floating.selectionKind === null) {
      return;
    }
    const mask =
      floating.selectionKind === "rect"
        ? new Uint8Array(width * height).fill(255)
        : ellipseSelectMask({ minX, minY, maxX, maxY });
    floating.buffer = new Uint8ClampedArray(width * height * 4);
    floating.width = width;
    floating.height = height;
    floating.mask = mask;
    floating.maskFull = countSelectionMask(mask) === width * height;
    floating.cx = minX + width / 2;
    floating.cy = minY + height / 2;
    floating.initial = {
      ...floating.initial,
      cx: floating.cx,
      cy: floating.cy,
    };
    this.syncFloatingPlane();
    this.updateSelectionOverlay();
    this.render();
    this.updatePreviews();
  }

  /** Hide the 3D gizmo rings and axis lines. */
  private hideRot3dGizmo(): void {
    for (const axis of ["x", "y", "z"] as const) {
      this.rot3dRings[axis].front.style.display = "none";
      this.rot3dRings[axis].back.style.display = "none";
      this.rot3dAxes[axis].style.display = "none";
    }
  }

  /** SVG path data for one ring side (front or back), breaking runs. */
  private rot3DRingPath(points: Array<{ x: number; y: number; front: boolean }>, front: boolean): string {
    let d = "";
    let pen = false;
    for (const point of points) {
      if (point.front !== front) {
        pen = false;
        continue;
      }
      d += `${pen ? "L" : "M"}${point.x.toFixed(1)},${point.y.toFixed(1)}`;
      pen = true;
    }
    return d;
  }

  /** Cap for per-cell rubber rects; larger previews collapse to one box. */
  private static readonly tileRubberCellBudget = 2048;
  /** Mask-ants area budget (px) for the ellipse drag preview; past it the smooth outline is used. */
  private static readonly ellipsePreviewMaskBudget = 2000000;

  /** Clear the tile line/rect rubber preview. */
  private hideTileRubber(): void {
    const rubber = this.previewTileRubber;
    if (rubber.style.display !== "none") {
      rubber.style.display = "none";
    }
    while (rubber.firstChild !== null) {
      rubber.removeChild(rubber.firstChild);
    }
  }

  /**
   * Rubber preview of the armed tile line/rectangle: while Shift (line) or
   * Ctrl+Shift (filled rect) is held with the tile brush over a cell, draw
   * one outline per covered slot from the anchor to the hovered cell.
   * Hidden for every other state; huge areas collapse to one box outline.
   */
  private syncTileRubber(): void {
    if (
      this.tool !== "tilebrush" ||
      this.tileDrag !== null ||
      this.disposed ||
      !this.tileModShift ||
      this.lastMouseClient === null
    ) {
      this.hideTileRubber();
      return;
    }
    const anchor = this.tileAnchor;
    const mouse = this.lastMouseClient;
    if (anchor === null) {
      this.hideTileRubber();
      return;
    }
    const entry = this.tilemaps.get(anchor.tilemapId);
    if (entry === undefined) {
      this.hideTileRubber();
      return;
    }
    const layer = this.activeLayer();
    if (layer === null) {
      this.hideTileRubber();
      return;
    }
    const key = animationCellKey(layer.id, this.currentFrame);
    const contentId = this.cells.get(key);
    const content = contentId === undefined ? undefined : this.contents.get(contentId);
    if (content?.tilemapId !== entry.id) {
      this.hideTileRubber();
      return;
    }
    const hover = this.tileGridAt(mouse.x, mouse.y, entry.tileWidth, entry.tileHeight);
    if (hover === null) {
      this.hideTileRubber();
      return;
    }
    const rectMode = this.tileModCtrl;
    const cells = rectMode
      ? tileRectCells(anchor.x, anchor.y, hover.x, hover.y)
      : tileLineCells(anchor.x, anchor.y, hover.x, hover.y);
    if (cells.length === 0) {
      this.hideTileRubber();
      return;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      this.hideTileRubber();
      return;
    }
    const toClient = (projectX: number, projectY: number): { x: number; y: number } => {
      const client = projectToScreen(
        projectX,
        projectY,
        { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
        this.viewTransform(),
      );
      return { x: client.x - rect.left, y: client.y - rect.top };
    };
    const drawBox = (gx0: number, gy0: number, gx1: number, gy1: number): void => {
      const a = toClient(gx0 * entry.tileWidth - this.imageWidth / 2, gy0 * entry.tileHeight - this.imageHeight / 2);
      const b = toClient((gx1 + 1) * entry.tileWidth - this.imageWidth / 2, (gy1 + 1) * entry.tileHeight - this.imageHeight / 2);
      const shape = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      shape.setAttribute("x", String(Math.min(a.x, b.x)));
      shape.setAttribute("y", String(Math.min(a.y, b.y)));
      shape.setAttribute("width", String(Math.max(0.5, Math.abs(b.x - a.x))));
      shape.setAttribute("height", String(Math.max(0.5, Math.abs(b.y - a.y))));
      shape.setAttribute("fill", "#ffffff");
      shape.setAttribute("fill-opacity", "0.12");
      shape.setAttribute("stroke", "#ffffff");
      shape.setAttribute("stroke-width", "1.5");
      shape.setAttribute("opacity", "0.9");
      this.previewTileRubber.appendChild(shape);
    };
    this.hideTileRubber();
    if (rectMode || cells.length > GnumarusCanvasEngine.tileRubberCellBudget) {
      // Rectangles (and huge lines) preview as one box outline.
      let minX = cells[0]?.x ?? 0;
      let minY = cells[0]?.y ?? 0;
      let maxX = minX;
      let maxY = minY;
      for (const cell of cells) {
        if (cell.x < minX) {
          minX = cell.x;
        }
        if (cell.y < minY) {
          minY = cell.y;
        }
        if (cell.x > maxX) {
          maxX = cell.x;
        }
        if (cell.y > maxY) {
          maxY = cell.y;
        }
      }
      drawBox(minX, minY, maxX, maxY);
    } else {
      for (const cell of cells) {
        drawBox(cell.x, cell.y, cell.x, cell.y);
      }
    }
    this.previewSvg.style.display = "block";
    this.previewTileRubber.style.display = "block";
  }

  /** Drag preview mask of the ellipse selection tool for tests. */
  getEllipsePreviewMask(): { minX: number; minY: number; width: number; height: number; mask: number[] } | null {
    if (this.tool !== "ellipse" || this.ellipseDrag === null) {
      return null;
    }
    const layer = this.activeLayer();
    if (layer === null) {
      return null;
    }
    const preview = previewEllipseSelection(
      this.ellipseDrag.x0,
      this.ellipseDrag.y0,
      this.ellipseDrag.x1,
      this.ellipseDrag.y1,
      layer.width,
      layer.height,
    );
    if (preview === null) {
      return null;
    }
    return {
      minX: preview.minX,
      minY: preview.minY,
      width: preview.width,
      height: preview.height,
      mask: Array.from(preview.mask),
    };
  }

  /** Mask of the active floating selection in layer pixels for tests. */
  getFloatingSelectionMask(): { x: number; y: number; width: number; height: number; mask: number[] } | null {
    const floating = this.floating;
    if (floating === null || !floating.active) {
      return null;
    }
    if (floating.mask.length !== floating.width * floating.height) {
      return null;
    }
    return {
      x: Math.round(floating.cx - floating.width / 2),
      y: Math.round(floating.cy - floating.height / 2),
      width: floating.width,
      height: floating.height,
      mask: Array.from(floating.mask),
    };
  }

  /** Position the marching-ants selection polygon over the active layer. */
  private updateSelectionOverlay(): void {
    const overlay = this.selectionOverlayQuad();
    const layer = this.activeLayer();
    if (overlay === null || layer === null || layer.width < 1 || layer.height < 1) {
      this.previewSelectWhite.style.display = "none";
      this.previewSelectBlack.style.display = "none";
      this.previewSelectMaskWhite.style.display = "none";
      this.previewSelectMaskBlack.style.display = "none";
      this.hideSelectionHandles();
      return;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      this.previewSelectWhite.style.display = "none";
      this.previewSelectBlack.style.display = "none";
      this.previewSelectMaskWhite.style.display = "none";
      this.previewSelectMaskBlack.style.display = "none";
      this.hideSelectionHandles();
      return;
    }
    const toClient = (imageX: number, imageY: number): string => {
      const project = layerImageToProject(imageX, imageY, layer.width, layer.height, layer.transform);
      const client = projectToScreen(
        project.x,
        project.y,
        { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
        this.viewTransform(),
      );
      return `${client.x - rect.left},${client.y - rect.top}`;
    };
    const points = overlay.map((point) => toClient(point.x, point.y)).join(" ");
    this.previewSvg.style.display = "block";
    // Non-rectangular floatings trace their true masked boundary; plain
    // rects keep the quad polygon. While dragging, the quad always shows
    // the rubber band (the drag block below adds the floating boundary).
    if (this.rectDrag === null) {
      const boundary = this.selectionOverlayBoundaryRuns();
      if (boundary !== null) {
        const d = boundary.map((seg) => `M${toClient(seg.ax, seg.ay)}L${toClient(seg.bx, seg.by)}`).join(" ");
        this.previewSelectMaskWhite.setAttribute("d", d);
        this.previewSelectMaskWhite.style.display = "block";
        this.previewSelectMaskBlack.setAttribute("d", d);
        this.previewSelectMaskBlack.style.display = "block";
        this.previewSelectWhite.style.display = "none";
        this.previewSelectBlack.style.display = "none";
        return;
      }
    }
    this.previewSelectMaskWhite.style.display = "none";
    this.previewSelectMaskBlack.style.display = "none";
    this.previewSelectWhite.setAttribute("points", points);
    this.previewSelectWhite.style.display = "block";
    this.previewSelectBlack.setAttribute("points", points);
    this.previewSelectBlack.style.display = "block";
    // During a rubber-band drag over an eligible floating selection, keep
    // showing the floating boundary too (mask paths even for plain rects,
    // since the quad polygons are busy with the rubber band).
    if (this.rectDrag !== null) {
      const floating = this.floating;
      if (
        floating !== null &&
        floating.active &&
        this.floatingHomeVisible() &&
        floating.buffer.length === floating.width * floating.height * 4 &&
        floating.mask.length === floating.width * floating.height
      ) {
        const placement = this.floatingPlacement(floating);
        const runs = selectionMaskBoundaryRuns(floating.mask, floating.width, floating.height);
        if (runs.length > 0) {
          const d = runs
            .map((run) => {
              const a = forwardSelectionPoint(placement, run.ax, run.ay);
              const b = forwardSelectionPoint(placement, run.bx, run.by);
              return `M${toClient(a.x, a.y)}L${toClient(b.x, b.y)}`;
            })
            .join(" ");
          this.previewSelectMaskWhite.setAttribute("d", d);
          this.previewSelectMaskWhite.style.display = "block";
          this.previewSelectMaskBlack.setAttribute("d", d);
          this.previewSelectMaskBlack.style.display = "block";
        }
      }
    }
    if (this.tool === "destransform" || this.tool === "transform") {
      const layout =
        this.tool === "destransform" ? this.selectionHandleLayout() : this.layerHandleLayout();
      const placed = new Set<string>();
      if (layout !== null) {
        for (const handle of layout) {
          const group = this.selectionHandles.find((entry) => entry.id === handle.id)?.group;
          if (group === undefined) {
            continue;
          }
          group.setAttribute("transform", `translate(${handle.x} ${handle.y}) rotate(${handle.angle})`);
          group.style.display = "block";
          placed.add(handle.id);
        }
      }
      for (const handle of this.selectionHandles) {
        if (!placed.has(handle.id)) {
          handle.group.style.display = "none";
        }
      }
      this.hideRot3dGizmo();
    } else if (this.tool === "transform3d" || this.tool === "destransform3d") {
      const frame = this.rot3DFrameFor(this.tool === "transform3d" ? "layer" : "floating");
      const placed = new Set<string>();
      if (frame !== null) {
        this.previewSvg.style.display = "block";
        for (const axis of ["x", "y", "z"] as const) {
          const ring = this.rot3dRings[axis];
          ring.front.setAttribute("d", this.rot3DRingPath(frame.rings[axis], true));
          ring.front.style.display = "block";
          ring.back.setAttribute("d", this.rot3DRingPath(frame.rings[axis], false));
          ring.back.style.display = "block";
          const line = this.rot3dAxes[axis];
          const [from, to] = rot3DAxisEnds(axis, frame.sphereR);
          const negative = frame.toScreen(...from);
          const positive = frame.toScreen(...to);
          line.setAttribute("x1", String(negative.x));
          line.setAttribute("y1", String(negative.y));
          line.setAttribute("x2", String(positive.x));
          line.setAttribute("y2", String(positive.y));
          line.style.display = "block";
        }
        const handles = [...this.rot3DHandlePositions(frame), { id: "center" as GnumarusSelectionHandleId, x: frame.center.x, y: frame.center.y }];
        for (const handle of handles) {
          const group = this.selectionHandles.find((entry) => entry.id === handle.id)?.group;
          if (group === undefined) {
            continue;
          }
          group.setAttribute("transform", `translate(${handle.x} ${handle.y})`);
          group.style.display = "block";
          placed.add(handle.id);
        }
      } else {
        this.hideRot3dGizmo();
      }
      for (const handle of this.selectionHandles) {
        if (!placed.has(handle.id)) {
          handle.group.style.display = "none";
        }
      }
    } else {
      this.hideSelectionHandles();
      this.hideRot3dGizmo();
    }
  }

  /** Hide the overlay svg unless another overlay (rope, selection) needs it. */
  private hidePreviewSvgIfIdle(): void {
    if (
      this.previewStabilizerLine.style.display !== "block" &&
      this.previewSelectWhite.style.display !== "block" &&
      this.previewSelectMaskWhite.style.display !== "block" &&
      this.previewTileRubber.style.display !== "block" &&
      this.previewGrowHandles.every((handle) => handle.style.display !== "block") &&
      this.previewRegionRects.every((rect) => rect.style.display !== "block") &&
      this.previewAssistantGuides.every((path) => path.style.display !== "block") &&
      this.previewAssistantHandles.every((dot) => dot.style.display !== "block")
    ) {
      this.previewSvg.style.display = "none";
    }
  }

  /** Refresh the brush tip and line/curve overlays for the last mouse position. */
  /**
   * Tile-brush cursor preview: baked image of the selected tile with its
   * transform, positioned over the grid cell under the cursor. Null when
   * the tool is inactive, the pointer left, or no tileset is selected.
   */
  private updateTilePreview(mouse: { x: number; y: number } | null): void {
    if (this.tool !== "tilebrush" || mouse === null) {
      this.tileTip.style.display = "none";
      return;
    }
    const tilesetId = this.getTileBrushTilesetId();
    const texture = tilesetId === null ? undefined : this.textures.get(tilesetId);
    if (tilesetId === null || texture === undefined) {
      this.tileTip.style.display = "none";
      return;
    }
    const { w: tw, h: th } = this.getTileBrushTileSize();
    const cell = this.tileGridAt(mouse.x, mouse.y, tw, th);
    if (cell === null) {
      this.tileTip.style.display = "none";
      return;
    }
    const { tx, ty, flipH, flipV, rot } = this.tileBrush;
    const key = `${tilesetId}:${tx},${ty}:${tw}x${th}:${flipH ? 1 : 0}${flipV ? 1 : 0}:${rot}`;
    if (this.tileTipKey !== key) {
      const url = this.bakeTilePreview(texture, tx, ty, tw, th, flipH, flipV, rot);
      if (url === null) {
        this.tileTip.style.display = "none";
        return;
      }
      this.tileTipImage.src = url;
      this.tileTipKey = key;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    const width = tw * this.zoom;
    const height = th * this.zoom;
    this.tileTip.style.display = "block";
    this.tileTip.style.left = `${mouse.x - rect.left - width / 2}px`;
    this.tileTip.style.top = `${mouse.y - rect.top - height / 2}px`;
    this.tileTip.style.width = `${Math.max(1, width)}px`;
    this.tileTip.style.height = `${Math.max(1, height)}px`;
  }

  /** Bake one transformed tile into a data URL for the cursor preview. */
  private bakeTilePreview(
    texture: { buffer: Uint8ClampedArray; width: number; height: number },
    tx: number,
    ty: number,
    tw: number,
    th: number,
    flipH: boolean,
    flipV: boolean,
    rot: GnumarusTileRotation,
  ): string | null {
    try {
      const source = document.createElement("canvas");
      source.width = Math.max(1, texture.width);
      source.height = Math.max(1, texture.height);
      const sourceCtx = source.getContext("2d");
      if (sourceCtx === null) {
        return null;
      }
      sourceCtx.putImageData(
        new ImageData(new Uint8ClampedArray(texture.buffer), texture.width, texture.height),
        0,
        0,
      );
      const tile = document.createElement("canvas");
      tile.width = Math.max(1, tw);
      tile.height = Math.max(1, th);
      const tileCtx = tile.getContext("2d");
      if (tileCtx === null) {
        return null;
      }
      tileCtx.imageSmoothingEnabled = false;
      for (const blit of wrappedTileBlits(tx * tw, ty * th, tw, th, texture.width, texture.height)) {
        tileCtx.drawImage(source, blit.sx, blit.sy, blit.w, blit.h, blit.dx, blit.dy, blit.w, blit.h);
      }
      const out = document.createElement("canvas");
      out.width = Math.max(1, tw);
      out.height = Math.max(1, th);
      const outCtx = out.getContext("2d");
      if (outCtx === null) {
        return null;
      }
      outCtx.imageSmoothingEnabled = false;
      outCtx.translate(tw / 2, th / 2);
      if (rot !== 0) {
        outCtx.rotate((rot * Math.PI) / 180);
      }
      outCtx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
      outCtx.drawImage(tile, -tw / 2, -th / 2);
      return out.toDataURL();
    } catch {
      return null;
    }
  }

  /**
   * Selection state signature for the shape preview cache key: any
   * selection change that could alter paint clipping busts the cached
   * raster (mask-content edits repaint on the next cursor move at the
   * latest, since cursor coords are part of the key).
   */
  private selectionPreviewKey(): string {
    const floating = this.floating;
    if (floating === null || !floating.active || !this.floatingHomeVisible()) {
      return "sel0";
    }
    return (
      `sel1:${floating.cutDepth}:${floating.cx},${floating.cy},${floating.rotation},` +
      `${floating.scaleX},${floating.scaleY},${floating.skewX},${floating.skewY},` +
      `${floating.flipX},${floating.flipY},${floating.width},${floating.height},${floating.maskFull}`
    );
  }

  /**
   * Texture dimensions for a shape preview without materializing anything:
   * the live cell texture when the cell already has one, else the size a
   * fresh texture would get. Never creates contents or textures.
   */
  private shapePreviewDims(layerId: string, frame: number): { width: number; height: number } {
    const key = animationCellKey(layerId, frame);
    const contentId = this.cells.get(key);
    const content = contentId === undefined ? undefined : this.contents.get(contentId);
    const stored = content?.textureId == null ? undefined : this.textures.get(content.textureId);
    if (stored !== undefined) {
      return { width: stored.width, height: stored.height };
    }
    return { width: this.imageWidth, height: this.imageHeight };
  }

  /** True when the active cell holds derived (non-paintable) content. */
  private isCellDerived(layerId: string, frame: number): boolean {
    return (
      this.getCellTextId(layerId, frame) !== null ||
      this.getCellSvgId(layerId, frame) !== null ||
      this.getCellModel3dId(layerId, frame) !== null ||
      this.getCellTilemapId(layerId, frame) !== null
    );
  }

  /** Raster preview visibility for tests. */
  isShapePreviewVisible(): boolean {
    return this.shapePreview !== null && this.shapePreview.mesh.visible;
  }

  /** Copy of the current preview scratch for tests (null when hidden). */
  getShapePreviewPixels(): { width: number; height: number; buffer: number[] } | null {
    const entry = this.shapePreview;
    if (entry === null || !entry.mesh.visible) {
      return null;
    }
    return { width: entry.width, height: entry.height, buffer: Array.from(entry.buffer) };
  }

  /** Hide the shape preview plane, if shown. */
  private hideShapePreview(): void {
    if (this.shapePreview !== null && this.shapePreview.mesh.visible) {
      this.shapePreview.mesh.visible = false;
      this.shapePreviewKey = null;
      this.render();
    } else {
      this.shapePreviewKey = null;
      if (this.shapePreview !== null) {
        this.shapePreview.mesh.visible = false;
      }
    }
  }

  private disposeShapePreview(): void {
    if (this.shapePreview !== null) {
      this.scene.remove(this.shapePreview.mesh);
      this.shapePreview.texture.dispose();
      this.shapePreview.material.dispose();
      this.shapePreview = null;
    }
    this.shapePreviewKey = null;
  }

  private ensureShapePreview(width: number, height: number): void {
    const existing = this.shapePreview;
    if (existing !== null && existing.width === width && existing.height === height) {
      return;
    }
    this.disposeShapePreview();
    const buffer = new Uint8ClampedArray(width * height * 4);
    const texture = new THREE.DataTexture(buffer, width, height);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    texture.flipY = true;
    texture.needsUpdate = true;
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: texture },
        uOpacity: { value: 1 },
        uGrayscale: { value: this.grayscaleUniformValue() },
      },
      vertexShader: LAYER_VERTEX_SHADER,
      fragmentShader: LAYER_FRAGMENT_SHADER,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.sharedGeometry, material);
    mesh.matrixAutoUpdate = false;
    mesh.visible = false;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.shapePreview = {
      width,
      height,
      buffer,
      zeros: new Uint8ClampedArray(width * height * 4),
      texture,
      material,
      mesh,
      blending: THREE.NormalBlending,
    };
  }

  /**
   * Rasterize the pending shape/line/curve/gradient gesture into the preview
   * scratch with the exact commit code path, so the overlay shows precisely
   * the pixels a commit would paint. Runs from updatePreviews (gesture and
   * mouse changes) and layoutSceneTransforms (view changes); repainting only
   * happens when the quantized gesture or the paint settings change.
   */
  private syncShapePreview(): void {
    if (this.disposed) {
      return;
    }
    const mouse = this.lastMouseClient;
    const layer = this.activeLayer();
    type PaintFn = (tex: GnumarusPaintTarget, zeros: Uint8ClampedArray) => void;
    let paint: PaintFn | null = null;
    let key = "";
    const quantize = (value: number): number => Math.round(value * 1000) / 1000;
    if (
      mouse !== null &&
      layer !== null &&
      (this.tool === "line" ||
        this.tool === "rectangle" ||
        this.tool === "ellipseShape" ||
        this.tool === "gradient" ||
        this.tool === "polygon" ||
        this.tool === "curve") &&
      !this.isCellDerived(layer.id, this.currentFrame)
    ) {
      const mapCursor = (): { x: number; y: number } | null =>
        this.wrapMode === "off" ? this.toImagePixel(mouse.x, mouse.y) : this.toPaintPixel(mouse.x, mouse.y);
      if (this.tool === "line" && this.lineAnchor !== null) {
        const pixel = mapCursor();
        if (pixel !== null) {
          const ax = this.lineAnchor.x;
          const ay = this.lineAnchor.y;
          const brushKey = this.brushStrokePreviewKey();
          key = `line|${ax}|${ay}|${pixel.x}|${pixel.y}|${brushKey}`;
          paint = (tex, zeros) => {
            this.paintPreviewBrushStroke(tex, zeros, layer.lockedChannels, [
              { x: ax, y: ay },
              { x: pixel.x, y: pixel.y },
            ]);
          };
        }
      } else if (
        (this.tool === "rectangle" || this.tool === "ellipseShape" || this.tool === "gradient") &&
        this.shapeDrag !== null
      ) {
        const drag = this.shapeDrag;
        const style = this.shapeStyleFor(this.shapeWidth, "square", this.shapeAntialias, layer.lockedChannels, this.shapeFilled);
        key =
          `${drag.tool}|${quantize(drag.x0)}|${quantize(drag.y0)}|${quantize(drag.x1)}|${quantize(drag.y1)}` +
          `|${this.shapeStyleKey(style)}`;
        if (drag.tool === "rectangle") {
          // Quantize like the commit path (floored when not anti-aliased).
          const brushQuantize = (value: number): number => (this.brushAntialias ? value : Math.floor(value));
          const loop = [
            { x: drag.x0, y: drag.y0 },
            { x: drag.x1, y: drag.y0 },
            { x: drag.x1, y: drag.y1 },
            { x: drag.x0, y: drag.y1 },
            { x: drag.x0, y: drag.y0 },
          ];
          const quantizedLoop = (): Array<{ x: number; y: number }> =>
            loop.map((point) => ({ x: brushQuantize(point.x), y: brushQuantize(point.y) }));
          if (this.shapeFilled) {
            // Solid fill first, brush outline on top: exactly like the commit.
            const brushKey = this.brushStrokePreviewKey();
            key =
              `rect-filled-brush|${quantize(drag.x0)}|${quantize(drag.y0)}|${quantize(drag.x1)}|${quantize(drag.y1)}` +
              `|${this.shapeStyleKey(style)}|${brushKey}`;
            paint = (tex, zeros) => {
              style.gate = this.selectionPaintGate(tex);
              paintRectFilled(tex, style, drag.x0, drag.y0, drag.x1, drag.y1);
              this.paintPreviewBrushStroke(tex, zeros, layer.lockedChannels, quantizedLoop(), tex.buffer.slice());
            };
          } else {
            // Outline previews with the brush engine, exactly like the commit.
            const brushKey = this.brushStrokePreviewKey();
            key =
              `rect-brush|${quantize(drag.x0)}|${quantize(drag.y0)}|${quantize(drag.x1)}|${quantize(drag.y1)}` +
              `|${brushKey}`;
            paint = (tex, zeros) => {
              this.paintPreviewBrushStroke(tex, zeros, layer.lockedChannels, quantizedLoop());
            };
          }
        } else if (drag.tool === "ellipseShape") {
          // Quantize like the commit path (floored when not anti-aliased).
          const brushQuantize = (value: number): number => (this.brushAntialias ? value : Math.floor(value));
          const loop = this.flattenEllipseForBrush(
            (drag.x0 + drag.x1) / 2,
            (drag.y0 + drag.y1) / 2,
            Math.abs(drag.x1 - drag.x0) / 2,
            Math.abs(drag.y1 - drag.y0) / 2,
          );
          const quantizedLoop = (): Array<{ x: number; y: number }> =>
            loop.map((point) => ({ x: brushQuantize(point.x), y: brushQuantize(point.y) }));
          if (this.shapeFilled) {
            // Solid fill first, brush outline on top: exactly like the commit.
            const brushKey = this.brushStrokePreviewKey();
            key =
              `ellipse-filled-brush|${quantize(drag.x0)}|${quantize(drag.y0)}|${quantize(drag.x1)}|${quantize(drag.y1)}` +
              `|${this.shapeStyleKey(style)}|${brushKey}`;
            paint = (tex, zeros) => {
              style.gate = this.selectionPaintGate(tex);
              paintEllipseFilled(tex, style, drag.x0, drag.y0, drag.x1, drag.y1);
              this.paintPreviewBrushStroke(tex, zeros, layer.lockedChannels, quantizedLoop(), tex.buffer.slice());
            };
          } else {
            // Outline previews with the brush engine, exactly like the commit.
            const brushKey = this.brushStrokePreviewKey();
            key =
              `ellipse-brush|${quantize(drag.x0)}|${quantize(drag.y0)}|${quantize(drag.x1)}|${quantize(drag.y1)}` +
              `|${brushKey}`;
            paint = (tex, zeros) => {
              this.paintPreviewBrushStroke(tex, zeros, layer.lockedChannels, quantizedLoop());
            };
          }
        } else {
          paint = (tex) => {
            style.gate = this.selectionPaintGate(tex);
            paintGradient(tex, style, drag.x0, drag.y0, drag.x1, drag.y1);
          };
        }
      } else if (this.tool === "polygon" && this.shapePolygon !== null && this.shapePolygon.length > 0) {
        const cursor = this.clientToLayerImageFloat(mouse.x, mouse.y);
        if (cursor !== null) {
          // Quantize like the commit path (floored when not anti-aliased).
          const brushQuantize = (value: number): number => (this.brushAntialias ? value : Math.floor(value));
          const first = this.shapePolygon[0];
          const loop = [...this.shapePolygon, { x: cursor.x, y: cursor.y }, ...(first === undefined ? [] : [{ x: first.x, y: first.y }])];
          const quantizedLoop = (): Array<{ x: number; y: number }> =>
            loop.map((point) => ({ x: brushQuantize(point.x), y: brushQuantize(point.y) }));
          if (this.shapeFilled) {
            // Solid fill first, brush outline on top: exactly like the commit.
            const points = [...this.shapePolygon, { x: cursor.x, y: cursor.y }];
            const style = this.shapeStyleFor(this.shapeWidth, "square", this.shapeAntialias, layer.lockedChannels, this.shapeFilled);
            const brushKey = this.brushStrokePreviewKey();
            key = `polygon-filled-brush|${loop.map((point) => `${quantize(point.x)},${quantize(point.y)}`).join(";")}|${this.shapeStyleKey(style)}|${brushKey}`;
            const frozen = points.map((point) => ({ x: point.x, y: point.y }));
            paint = (tex, zeros) => {
              style.gate = this.selectionPaintGate(tex);
              fillShapeRows(tex, fillPolygonRows(frozen.map((point) => ({ x: Math.round(point.x), y: Math.round(point.y) }))), style);
              this.paintPreviewBrushStroke(tex, zeros, layer.lockedChannels, quantizedLoop(), tex.buffer.slice());
            };
          } else {
            // Outline previews with the brush engine, exactly like the commit.
            const brushKey = this.brushStrokePreviewKey();
            key = `polygon-brush|${loop.map((point) => `${quantize(point.x)},${quantize(point.y)}`).join(";")}|${brushKey}`;
            paint = (tex, zeros) => {
              this.paintPreviewBrushStroke(tex, zeros, layer.lockedChannels, quantizedLoop());
            };
          }
        }
      } else if (this.tool === "curve") {
        const brushKey = this.brushStrokePreviewKey();
        // Quantize like the commit path (floored when not anti-aliased).
        const brushQuantize = (value: number): number => (this.brushAntialias ? value : Math.floor(value));
        const previewCurve = (points: Array<{ x: number; y: number }>): void => {
          paint = (tex, zeros) => {
            this.paintPreviewBrushStroke(
              tex,
              zeros,
              layer.lockedChannels,
              points.map((point) => ({ x: brushQuantize(point.x), y: brushQuantize(point.y) })),
            );
          };
        };
        if (this.curvePhase === "dragging" && this.curveP0 !== null) {
          const p0 = this.curveP0;
          // Before the first move event the drag cursor is unset: anchor the
          // rubber line on the start point, like the old overlay did.
          const current = this.curveDragCurrent ?? { x: p0.x, y: p0.y };
          key = `curve-drag|${p0.x}|${p0.y}|${current.x}|${current.y}|${brushKey}`;
          previewCurve([
            { x: p0.x, y: p0.y },
            { x: current.x, y: current.y },
          ]);
        } else if (this.curvePhase === "awaitC1" && this.curveP0 !== null && this.curveP3 !== null) {
          const control = this.clientToLayerImageFloat(mouse.x, mouse.y);
          if (control !== null) {
            const p0 = this.curveP0;
            const p3 = this.curveP3;
            key =
              `curve-c1|${p0.x}|${p0.y}|${quantize(control.x)}|${quantize(control.y)}|${p3.x}|${p3.y}` +
              `|${brushKey}`;
            const frozen = { x: control.x, y: control.y };
            previewCurve(
              this.flattenCubicForBrush(
                { x: p0.x, y: p0.y },
                { x: frozen.x, y: frozen.y },
                { x: p3.x, y: p3.y },
                { x: p3.x, y: p3.y },
              ),
            );
          }
        } else if (
          this.curvePhase === "awaitC2" &&
          this.curveP0 !== null &&
          this.curveP3 !== null &&
          this.curveC1 !== null
        ) {
          const control = this.clientToLayerImageFloat(mouse.x, mouse.y);
          if (control !== null) {
            const p0 = this.curveP0;
            const c1 = this.curveC1;
            const p3 = this.curveP3;
            key =
              `curve-c2|${p0.x}|${p0.y}|${c1.x}|${c1.y}|${quantize(control.x)}|${quantize(control.y)}|${p3.x}|${p3.y}` +
              `|${brushKey}`;
            const frozen = { x: control.x, y: control.y };
            previewCurve(
              this.flattenCubicForBrush(
                { x: p0.x, y: p0.y },
                { x: c1.x, y: c1.y },
                { x: frozen.x, y: frozen.y },
                { x: p3.x, y: p3.y },
              ),
            );
          }
        }
      }
    }
    if (paint === null || layer === null) {
      this.hideShapePreview();
      return;
    }
    const dims = this.shapePreviewDims(layer.id, this.currentFrame);
    key += `|${dims.width}x${dims.height}|${layer.id}|${this.currentFrame}|${this.selectionPreviewKey()}`;
    this.ensureShapePreview(dims.width, dims.height);
    const entry = this.shapePreview;
    if (entry === null) {
      return;
    }
    let changed = false;
    if (this.shapePreviewKey !== key) {
      this.shapePreviewKey = key;
      entry.buffer.fill(0);
      paint(entry, entry.zeros);
      entry.texture.needsUpdate = true;
      changed = true;
    }
    // Match the live layer compositing so translucent preview pixels blend
    // the same way the committed stroke would.
    const source = layer.material;
    if (
      entry.blending !== source.blending ||
      entry.material.blendSrc !== source.blendSrc ||
      entry.material.blendDst !== source.blendDst ||
      entry.material.blendEquation !== source.blendEquation ||
      entry.material.blendSrcAlpha !== source.blendSrcAlpha ||
      entry.material.blendDstAlpha !== source.blendDstAlpha ||
      entry.material.blendEquationAlpha !== source.blendEquationAlpha ||
      entry.material.uniforms["uOpacity"]!.value !== source.uniforms["uOpacity"]!.value
    ) {
      entry.blending = source.blending;
      entry.material.blending = source.blending;
      entry.material.blendSrc = source.blendSrc;
      entry.material.blendDst = source.blendDst;
      entry.material.blendEquation = source.blendEquation;
      entry.material.blendSrcAlpha = source.blendSrcAlpha;
      entry.material.blendDstAlpha = source.blendDstAlpha;
      entry.material.blendEquationAlpha = source.blendEquationAlpha;
      entry.material.uniforms["uOpacity"]!.value = source.uniforms["uOpacity"]!.value;
      entry.material.needsUpdate = true;
      changed = true;
    }
    const index = this.layers.findIndex((entryLayer) => entryLayer.id === layer.id);
    const stackIndex = index < 0 ? 0 : index;
    this.writePlaneMatrix(entry.mesh, entry.width, entry.height, layer.transform, stackIndex * 0.01 + 0.005);
    entry.mesh.renderOrder = stackIndex + 0.5;
    // Repositioning runs every sync (view changes move the plane); repaint
    // only happens on gesture or setting changes via the key above. Render
    // only when something visible changed — view callers render themselves.
    const becameVisible = !entry.mesh.visible;
    if (becameVisible) {
      entry.mesh.visible = true;
    }
    if (changed || becameVisible) {
      this.render();
    }
  }

  /** Stable key for the paint-relevant tool settings. */
  private shapeStyleKey(style: GnumarusShapeStyle): string {
    return JSON.stringify([
      style.color.r,
      style.color.g,
      style.color.b,
      style.color.a,
      style.locked,
      style.blend,
      style.wrap,
      style.width,
      style.tip,
      style.antialias,
      style.filled,
      style.dither,
      style.radial,
      style.accumulate,
      style.pixelPerfect,
    ]);
  }

  private updatePreviews(): void {
    if (this.disposed) {
      return;
    }
    const mouse = this.lastMouseClient;
    const showTip =
      (this.tool === "brush" || this.tool === "line" || this.tool === "curve" || this.tool === "shading" || this.tool === "blur" || this.tool === "clone" || this.tool === "recolor" || this.tool === "jumble" || this.tool === "rectangle" || this.tool === "ellipseShape" || this.tool === "polygon") && mouse !== null;
    if (!showTip || mouse === null) {
      this.previewTip.style.display = "none";
      this.eraserBadge.style.display = "none";
    } else {
      const rect = this.renderer.domElement.getBoundingClientRect();
      const tipSize = this.brushSize * this.zoom;
      const tipShape = this.brushShape;
      // A captured brush stamps its whole bbox: outline it instead of the
      // geometric tip (pattern modes keep the geometric preview below).
      const stampBox =
        (this.tool === "brush" || this.tool === "line" || this.tool === "curve" || this.tool === "shading" || this.tool === "blur" || this.tool === "clone" || this.tool === "recolor" || this.tool === "jumble" || this.tool === "rectangle" || this.tool === "ellipseShape" || this.tool === "polygon") &&
        this.brushSource === "selection" &&
        this.selectionBrushMode === "stamp"
          ? this.getSelectionBrushSize()
          : null;
      const size = Math.max(2, tipSize);
      this.previewTip.style.display = "block";
      if (stampBox !== null) {
        const stampW = Math.max(2, stampBox.width * this.zoom);
        const stampH = Math.max(2, stampBox.height * this.zoom);
        this.previewTip.style.width = `${stampW}px`;
        this.previewTip.style.height = `${stampH}px`;
        this.previewTip.style.left = `${mouse.x - rect.left - stampW / 2}px`;
        this.previewTip.style.top = `${mouse.y - rect.top - stampH / 2}px`;
        this.previewTip.style.borderRadius = "0";
        this.previewTip.style.transform = "";
      } else {
        this.previewTip.style.width = `${size}px`;
        this.previewTip.style.height = `${size}px`;
        this.previewTip.style.left = `${mouse.x - rect.left - size / 2}px`;
        this.previewTip.style.top = `${mouse.y - rect.top - size / 2}px`;
        this.previewTip.style.borderRadius = tipShape === "circle" ? "50%" : "0";
        // The line tip previews as a rotated bar (positive angles clockwise,
        // matching the stamp); a rotated square shows its own rotation.
        const paintTool = this.tool === "brush" || this.tool === "line" || this.tool === "curve" || this.tool === "shading" || this.tool === "blur" || this.tool === "clone" || this.tool === "recolor" || this.tool === "jumble" || this.tool === "rectangle" || this.tool === "ellipseShape" || this.tool === "polygon";
        if (paintTool && tipShape === "line") {
          this.previewTip.style.height = "2px";
          this.previewTip.style.top = `${mouse.y - rect.top - 1}px`;
          this.previewTip.style.transform = `rotate(${this.brushAngle}deg)`;
        } else if (paintTool && tipShape === "square" && this.brushAngle !== 0) {
          this.previewTip.style.transform = `rotate(${this.brushAngle}deg)`;
        } else {
          this.previewTip.style.transform = "";
        }
      }
    }
    this.eraserBadge.style.display = this.blendMode === "eraser" && this.tool !== "shading" && this.tool !== "blur" && this.tool !== "clone" && this.tool !== "recolor" && this.tool !== "jumble" ? "block" : "none";
    this.syncRegionOverlay();
    this.syncAssistantsOverlay();
    this.updateTilePreview(mouse);
    this.syncTileRubber();
    this.previewShapeRect.style.display = "none";
    this.cloneTip.style.display = "none";
    this.previewSelectEllipse.style.display = "none";
    this.previewLasso.style.display = "none";
    this.previewHandleA.style.display = "none";
    this.previewHandleB.style.display = "none";
    this.previewStabilizerLine.style.display = "none";
    this.previewSelectWhite.style.display = "none";
    this.previewSelectBlack.style.display = "none";
    this.previewSelectMaskWhite.style.display = "none";
    this.previewSelectMaskBlack.style.display = "none";
    this.hideSelectionHandles();
    this.hideRot3dGizmo();
    for (const marker of this.previewMarkers) {
      marker.style.display = "none";
    }
    for (const handle of this.previewGrowHandles) {
      handle.style.display = "none";
    }
    if (this.tool === "growcrop" && (this.growBox !== null || this.growDrag !== null)) {
      const layer = this.activeLayer();
      const box = this.growBox;
      if (layer !== null && box !== null) {
        const view = this.renderer.domElement.getBoundingClientRect();
        const toClient = (imageX: number, imageY: number): { x: number; y: number } => {
          const project = layerImageToProject(imageX, imageY, layer.width, layer.height, layer.transform);
          const client = projectToScreen(
            project.x,
            project.y,
            { left: view.left, top: view.top, width: view.width, height: view.height },
            this.viewTransform(),
          );
          return { x: client.x - view.left, y: client.y - view.top };
        };
        const minX = Math.min(box.x0, box.x1);
        const minY = Math.min(box.y0, box.y1);
        const maxX = Math.max(box.x0, box.x1);
        const maxY = Math.max(box.y0, box.y1);
        // Map all four image-space corners: under canvas/layer rotation
        // the box renders as a rotated quad, not an axis-aligned rect.
        const nw = toClient(minX, minY);
        const ne = toClient(maxX, minY);
        const sw = toClient(minX, maxY);
        const se = toClient(maxX, maxY);
        this.previewSvg.style.display = "block";
        this.previewShapeRect.style.display = "block";
        this.previewShapeRect.setAttribute(
          "points",
          `${nw.x},${nw.y} ${ne.x},${ne.y} ${se.x},${se.y} ${sw.x},${sw.y}`,
        );
        this.previewShapeRect.setAttribute("stroke", "#ffffff");
        this.previewShapeRect.setAttribute("stroke-width", "1.5");
        const corners = [nw, ne, sw, se];
        for (let index = 0; index < this.previewGrowHandles.length; index += 1) {
          const handle = this.previewGrowHandles[index];
          const corner = corners[index];
          if (handle === undefined || corner === undefined) {
            continue;
          }
          handle.setAttribute("cx", String(corner.x));
          handle.setAttribute("cy", String(corner.y));
          handle.style.display = "block";
        }
      }
    }
    this.updateStabilizerOverlay();
    this.updateSelectionOverlay();
    // Raster shape preview (hides itself when no shape/line/curve gesture is
    // armed, so Escape, tool switches and mouse-leave all clear it here).
    this.syncShapePreview();
    if (mouse === null) {
      // Keep the stabilizer dot hidden when the mouse leaves; the overlay
      // helper already hid it, but the svg may still be needed for nothing.
      this.hidePreviewSvgIfIdle();
      return;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    const rel = (clientX: number, clientY: number): { x: number; y: number } => ({
      x: clientX - rect.left,
      y: clientY - rect.top,
    });
    const placeMarker = (index: number, clientX: number, clientY: number): void => {
      const marker = this.previewMarkers[index];
      if (marker === undefined) {
        return;
      }
      const p = rel(clientX, clientY);
      marker.setAttribute("cx", String(p.x));
      marker.setAttribute("cy", String(p.y));
      marker.style.display = "block";
    };
    if (this.tool === "line" && this.lineAnchor !== null) {
      return;
    }
    if (this.tool === "crop" && this.cropDrag !== null) {
      const layer = this.activeLayer();
      if (layer !== null && this.cropDrag !== null) {
        const drag = this.cropDrag;
        const toClient = (imageX: number, imageY: number): { x: number; y: number } => {
          const project = layerImageToProject(imageX, imageY, layer.width, layer.height, layer.transform);
          const client = projectToScreen(
            project.x,
            project.y,
            { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
            this.viewTransform(),
          );
          return { x: client.x - rect.left, y: client.y - rect.top };
        };
        const a = toClient(drag.x0, drag.y0);
        const b = toClient(drag.x1, drag.y1);
        const c = toClient(drag.x0, drag.y1);
        const d = toClient(drag.x1, drag.y0);
        this.previewSvg.style.display = "block";
        this.previewShapeRect.style.display = "block";
        this.previewShapeRect.setAttribute("points", `${a.x},${a.y} ${d.x},${d.y} ${b.x},${b.y} ${c.x},${c.y}`);
        // Same thin white outline as the grow-or-crop box (not the brush-colored shape width).
        this.previewShapeRect.setAttribute("stroke", "#ffffff");
        this.previewShapeRect.setAttribute("stroke-width", "1.5");
        return;
      }
    }
    if (
      (this.tool === "rectangle" || this.tool === "ellipseShape" || this.tool === "gradient") &&
      this.shapeDrag !== null
    ) {
      return;
    }
    if (this.tool === "polygon" && this.shapePolygon !== null && this.shapePolygon.length > 0) {
      const layer = this.activeLayer();
      if (layer !== null) {
        const toClient = (imageX: number, imageY: number): { x: number; y: number } => {
          const project = layerImageToProject(imageX, imageY, layer.width, layer.height, layer.transform);
          const client = projectToScreen(
            project.x,
            project.y,
            { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
            this.viewTransform(),
          );
          return { x: client.x - rect.left, y: client.y - rect.top };
        };
        this.previewSvg.style.display = "block";
        const markers = this.previewMarkers;
        for (let i = 0; i < this.shapePolygon.length && i < markers.length; i += 1) {
          const vertex = this.shapePolygon[i];
          if (vertex === undefined) {
            continue;
          }
          const client = toClient(vertex.x, vertex.y);
          const marker = markers[i];
          if (marker === undefined) {
            continue;
          }
          marker.setAttribute("cx", String(client.x));
          marker.setAttribute("cy", String(client.y));
          marker.style.display = "block";
        }
        return;
      }
    }
    if (this.tool === "clone" && this.cloneSource !== null) {
      const sourceLayer = this.findLayer(this.cloneSource.layerId);
      if (sourceLayer !== null) {
        const project = layerImageToProject(
          this.cloneSource.x + 0.5,
          this.cloneSource.y + 0.5,
          sourceLayer.width,
          sourceLayer.height,
          sourceLayer.transform,
        );
        const client = projectToScreen(
          project.x,
          project.y,
          { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
          this.viewTransform(),
        );
        this.cloneTip.style.display = "block";
        this.cloneTip.style.left = `${client.x - rect.left}px`;
        this.cloneTip.style.top = `${client.y - rect.top}px`;
      }
    }
    if (this.tool === "ellipse" && this.ellipseDrag !== null) {
      const layer = this.activeLayer();
      if (layer !== null) {
        const drag = this.ellipseDrag;
        // Marching ants of the true commit mask (same helper as pointer-up),
        // so the drag preview shows exactly the pixels that get selected.
        // Huge drags fall back to the smooth outline past the area budget.
        const preview = previewEllipseSelection(
          drag.x0,
          drag.y0,
          drag.x1,
          drag.y1,
          layer.width,
          layer.height,
        );
        if (preview !== null && preview.width > 0 && preview.height > 0) {
          const toClient = (imageX: number, imageY: number): { x: number; y: number } => {
            const project = layerImageToProject(imageX, imageY, layer.width, layer.height, layer.transform);
            const client = projectToScreen(
              project.x,
              project.y,
              { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
              this.viewTransform(),
            );
            return { x: client.x - rect.left, y: client.y - rect.top };
          };
          const area = preview.width * preview.height;
          if (area <= GnumarusCanvasEngine.ellipsePreviewMaskBudget) {
            const runs = selectionMaskBoundaryRuns(preview.mask, preview.width, preview.height);
            if (runs.length > 0) {
              const toXY = (imageX: number, imageY: number): string => {
                const point = toClient(imageX, imageY);
                return `${point.x},${point.y}`;
              };
              const d = runs
                .map(
                  (run) =>
                    `M${toXY(preview.minX + run.ax, preview.minY + run.ay)}L${toXY(preview.minX + run.bx, preview.minY + run.by)}`,
                )
                .join(" ");
              this.previewSvg.style.display = "block";
              this.previewSelectMaskWhite.setAttribute("d", d);
              this.previewSelectMaskWhite.style.display = "block";
              this.previewSelectMaskBlack.setAttribute("d", d);
              this.previewSelectMaskBlack.style.display = "block";
              return;
            }
          } else {
            const x0 = Math.min(drag.x0, drag.x1);
            const y0 = Math.min(drag.y0, drag.y1);
            const x1 = Math.max(drag.x0, drag.x1) + 1;
            const y1 = Math.max(drag.y0, drag.y1) + 1;
            const center = toClient((x0 + x1) / 2, (y0 + y1) / 2);
            const edgeX = toClient(x1, (y0 + y1) / 2);
            const edgeY = toClient((x0 + x1) / 2, y1);
            const rx = Math.max(1, Math.hypot(edgeX.x - center.x, edgeX.y - center.y));
            const ry = Math.max(1, Math.hypot(edgeY.x - center.x, edgeY.y - center.y));
            const angle = (Math.atan2(edgeX.y - center.y, edgeX.x - center.x) * 180) / Math.PI;
            this.previewSvg.style.display = "block";
            this.previewSelectEllipse.style.display = "block";
            this.previewSelectEllipse.setAttribute("cx", String(center.x));
            this.previewSelectEllipse.setAttribute("cy", String(center.y));
            this.previewSelectEllipse.setAttribute("rx", String(rx));
            this.previewSelectEllipse.setAttribute("ry", String(ry));
            this.previewSelectEllipse.setAttribute("transform", `rotate(${angle} ${center.x} ${center.y})`);
            return;
          }
        }
      }
    }
    if (this.tool === "lasso" && this.lassoPath !== null && this.lassoPath.length > 1) {
      const layer = this.activeLayer();
      if (layer !== null) {
        const toClient = (imageX: number, imageY: number): string => {
          const project = layerImageToProject(imageX, imageY, layer.width, layer.height, layer.transform);
          const client = projectToScreen(
            project.x,
            project.y,
            { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
            this.viewTransform(),
          );
          return `${client.x - rect.left},${client.y - rect.top}`;
        };
        const d =
          "M" +
          this.lassoPath.map((point) => toClient(point.x, point.y)).join("L");
        this.previewSvg.style.display = "block";
        this.previewLasso.style.display = "block";
        this.previewLasso.setAttribute("d", d);
        return;
      }
    }
    if (this.tool === "polylasso" && this.polyLassoPath !== null && this.polyLassoPath.length > 0) {
      const layer = this.activeLayer();
      if (layer !== null) {
        const toClient = (imageX: number, imageY: number): string => {
          const project = layerImageToProject(imageX, imageY, layer.width, layer.height, layer.transform);
          const client = projectToScreen(
            project.x,
            project.y,
            { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
            this.viewTransform(),
          );
          return `${client.x - rect.left},${client.y - rect.top}`;
        };
        const vertices = this.polyLassoPath.map((point) => toClient(point.x, point.y));
        if (mouse !== null && this.polyLassoPath.length > 0) {
          const cursor = rel(mouse.x, mouse.y);
          vertices.push(`${cursor.x},${cursor.y}`);
        }
        this.previewSvg.style.display = "block";
        this.previewLasso.style.display = "block";
        this.previewLasso.setAttribute("d", `M${vertices.join("L")}`);
        return;
      }
    }
    if (this.tool !== "curve") {
      // Preserve the stabilizer rope and selection overlays for other tools.
      this.hidePreviewSvgIfIdle();
      return;
    }
    if (this.curvePhase === "dragging" && this.curveP0 !== null) {
      const current = this.curveDragCurrent;
      const endX = current === null ? mouse.x : current.clientX;
      const endY = current === null ? mouse.y : current.clientY;
      this.previewSvg.style.display = "block";
      placeMarker(0, this.curveP0.clientX, this.curveP0.clientY);
      placeMarker(3, endX, endY);
      return;
    }
    if (this.curvePhase === "awaitC1" && this.curveP0 !== null && this.curveP3 !== null) {
      this.previewSvg.style.display = "block";
      const p0 = rel(this.curveP0.clientX, this.curveP0.clientY);
      const p1 = rel(mouse.x, mouse.y);
      this.previewHandleA.style.display = "block";
      this.previewHandleA.setAttribute("x1", String(p0.x));
      this.previewHandleA.setAttribute("y1", String(p0.y));
      this.previewHandleA.setAttribute("x2", String(p1.x));
      this.previewHandleA.setAttribute("y2", String(p1.y));
      placeMarker(0, this.curveP0.clientX, this.curveP0.clientY);
      placeMarker(1, mouse.x, mouse.y);
      placeMarker(3, this.curveP3.clientX, this.curveP3.clientY);
      return;
    }
    if (
      this.curvePhase === "awaitC2" &&
      this.curveP0 !== null &&
      this.curveP3 !== null &&
      this.curveC1 !== null
    ) {
      this.previewSvg.style.display = "block";
      const p0 = rel(this.curveP0.clientX, this.curveP0.clientY);
      const p3 = rel(this.curveP3.clientX, this.curveP3.clientY);
      const p1 = rel(this.curveC1.clientX, this.curveC1.clientY);
      const p2 = rel(mouse.x, mouse.y);
      this.previewHandleA.style.display = "block";
      this.previewHandleA.setAttribute("x1", String(p0.x));
      this.previewHandleA.setAttribute("y1", String(p0.y));
      this.previewHandleA.setAttribute("x2", String(p1.x));
      this.previewHandleA.setAttribute("y2", String(p1.y));
      this.previewHandleB.style.display = "block";
      this.previewHandleB.setAttribute("x1", String(p3.x));
      this.previewHandleB.setAttribute("y1", String(p3.y));
      this.previewHandleB.setAttribute("x2", String(p2.x));
      this.previewHandleB.setAttribute("y2", String(p2.y));
      placeMarker(0, this.curveP0.clientX, this.curveP0.clientY);
      placeMarker(1, this.curveC1.clientX, this.curveC1.clientY);
      placeMarker(2, mouse.x, mouse.y);
      placeMarker(3, this.curveP3.clientX, this.curveP3.clientY);
      return;
    }
    this.hidePreviewSvgIfIdle();
  }

  private hidePreviews(): void {
    this.previewTip.style.display = "none";
    this.previewStabilizer.style.display = "none";
    this.hideShapePreview();
    this.previewSvg.style.display = "none";
    this.previewSelectEllipse.style.display = "none";
    this.previewLasso.style.display = "none";
    this.previewHandleA.style.display = "none";
    this.previewHandleB.style.display = "none";
    this.previewStabilizerLine.style.display = "none";
    this.previewSelectWhite.style.display = "none";
    this.previewSelectBlack.style.display = "none";
    this.previewSelectMaskWhite.style.display = "none";
    this.previewSelectMaskBlack.style.display = "none";
    this.hideTileRubber();
    this.hideSelectionHandles();
    this.hideRot3dGizmo();
    for (const marker of this.previewMarkers) {
      marker.style.display = "none";
    }
    for (const handle of this.previewGrowHandles) {
      handle.style.display = "none";
    }
  }

  clear(): void {
    if (this.denyEditsLocked()) {
      return;
    }
    const layer = this.activeLayer();
    if (layer === null) {
      return;
    }
    if (this.denyEditIfLayerNotEditable(layer.id)) {
      return;
    }
    const ensured = this.ensureCellContent(layer.id, this.currentFrame);
    if (ensured === null) {
      return;
    }
    const tex = ensured.texture;
    const base = tex.buffer.slice();
    clearPixelBuffer(tex.buffer, layer.lockedChannels);
    const diff = computeImageDiff(base, tex.buffer, tex.width, tex.height);
    if (diff !== null) {
      this.pushHistory({ type: "stroke", layerId: tex.id, diff });
    }
    this.syncAllLayerRenders();
    this.markTextureViewsDirty(tex.id);
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
  }

  /**
   * Reset the current cell texture to zeros in all RGBA channels, ignoring
   * channel locks. Does not materialize empty cells. Returns true when pixels
   * changed (undoable via the same region-diff history as strokes).
   */
  clearCurrentCellTexture(): boolean {
    if (this.denyEditsLocked()) {
      return false;
    }
    const layer = this.activeLayer();
    if (layer === null) {
      return false;
    }
    if (this.denyEditIfLayerNotEditable(layer.id)) {
      return false;
    }
    const contentId = this.getCellContentId(layer.id, this.currentFrame);
    if (contentId === null) {
      return false;
    }
    const content = this.contents.get(contentId);
    if (content === undefined || content.textureId === null) {
      return false;
    }
    const tex = this.textures.get(content.textureId);
    if (tex === undefined) {
      return false;
    }
    const base = tex.buffer.slice();
    tex.buffer.fill(0);
    const diff = computeImageDiff(base, tex.buffer, tex.width, tex.height);
    if (diff === null) {
      return false;
    }
    this.pushHistory({ type: "stroke", layerId: tex.id, diff });
    this.syncAllLayerRenders();
    this.markTextureViewsDirty(tex.id);
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return true;
  }

  /**
   * Fill the contiguous same-RGBA region at texture pixel (x, y) with the
   * current color, honoring the active layer channel locks. Materializes an
   * empty cell first. Returns the filled pixel count (0 = no-op).
   */
  bucketFillAt(x: number, y: number): number {
    if (this.denyEditsLocked()) {
      return 0;
    }
    const layer = this.activeLayer();
    if (layer === null) {
      return 0;
    }
    if (this.denyEditIfLayerNotEditable(layer.id)) {
      return 0;
    }
    const ensured = this.ensureCellContent(layer.id, this.currentFrame);
    if (ensured === null) {
      return 0;
    }
    const tex = ensured.texture;
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= tex.width || y >= tex.height) {
      return 0;
    }
    const base = tex.buffer.slice();
    const filled = floodFill(
      tex.buffer,
      tex.width,
      tex.height,
      x,
      y,
      this.color,
      layer.lockedChannels,
      this.blendMode,
      this.selectionPaintGate(tex),
      Math.ceil(this.fillGapSize / 2),
    );
    if (filled === 0) {
      return 0;
    }
    const diff = computeImageDiff(base, tex.buffer, tex.width, tex.height);
    if (diff === null) {
      return 0;
    }
    this.pushHistory({ type: "stroke", layerId: tex.id, diff });
    this.syncAllLayerRenders();
    this.markTextureViewsDirty(tex.id);
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return filled;
  }

  /** Fill at a client point (maps through view + layer transforms). */
  bucketFillAtClient(clientX: number, clientY: number): number {
    if (this.denyEditsLocked()) {
      return 0;
    }
    const layer = this.activeLayer();
    if (layer === null) {
      return 0;
    }
    const pixel = this.toPaintPixel(clientX, clientY);
    if (pixel === null) {
      return 0;
    }
    const seed = wrapLayerPixel(pixel.x, pixel.y, layer.width, layer.height, this.wrapMode);
    if (seed === null) {
      return 0;
    }
    return this.bucketFillAt(seed.x, seed.y);
  }

  /** Color similarity threshold 0..100 for the color selection tool. */
  setColorThreshold(value: number): boolean {
    const next = clampColorThreshold(value);
    if (next === this.colorThreshold) {
      return false;
    }
    this.colorThreshold = next;
    return true;
  }

  /** Whether color selection matches only the contiguous region. */
  setColorContiguous(value: boolean): boolean {
    if (value === this.colorContiguous) {
      return false;
    }
    this.colorContiguous = value;
    return true;
  }

  /** Boundary gap size (pixels) the bucket fill bridges instead of leaking through. */
  getFillGapSize(): number {
    return this.fillGapSize;
  }

  setFillGapSize(value: number): boolean {
    const next = clampFillGap(value);
    if (next === this.fillGapSize) {
      return false;
    }
    this.fillGapSize = next;
    this.emitStats();
    this.updatePreviews();
    return true;
  }

  /** Modifier combo for a selection release: plain replace by default. */
  private selectionReleaseMode(event: {
    shiftKey: boolean;
    ctrlKey: boolean;
    metaKey: boolean;
    altKey: boolean;
  }): "union" | "intersect" | "subtract" | null {
    if (!event.shiftKey) {
      return null;
    }
    if (event.ctrlKey || event.metaKey) {
      return "intersect";
    }
    if (event.altKey) {
      return "subtract";
    }
    return "union";
  }

  /**
   * Click-to-select by color: flood the contiguous region or match the whole
   * texture against the clicked pixel within the similarity threshold, then
   * cut or combine. Returns false when nothing was selected.
   */
  private pickColorSelection(event: PointerEvent): boolean {
    const layer = this.activeLayer();
    if (layer === null) {
      return false;
    }
    if (this.denyPaintOnDerived()) {
      return false;
    }
    const ensured = this.ensureCellContent(layer.id, this.currentFrame);
    if (ensured === null) {
      return false;
    }
    this.syncLayerRender(layer);
    this.refreshLayerStacking();
    const tex = ensured.texture;
    const pixel = this.toImagePixel(event.clientX, event.clientY);
    if (pixel === null) {
      return false;
    }
    const tolerance = colorSelectTolerance(this.colorThreshold);
    const full = this.colorContiguous
      ? floodSelectMask(tex.buffer, tex.width, tex.height, pixel.x, pixel.y, tolerance)
      : globalSelectMask(tex.buffer, tex.width, tex.height, pixel.x, pixel.y, tolerance);
    const box = selectionMaskBox(full, tex.width, tex.height);
    if (box === null) {
      return false;
    }
    const width = box.maxX - box.minX;
    const height = box.maxY - box.minY;
    const mask = new Uint8Array(width * height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        mask[y * width + x] = full[(box.minY + y) * tex.width + box.minX + x] ?? 0;
      }
    }
    this.lastMouseClient = { x: event.clientX, y: event.clientY };
    const mode = this.selectionReleaseMode(event);
    if (mode === null) {
      return this.cutMaskToFloating(tex, box.minX, box.minY, width, height, mask);
    }
    return this.combineMaskWithFloating(tex, box.minX, box.minY, width, height, mask, mode);
  }

  /**
   * Commit the polygonal lasso path: fill and cut (or combine with the
   * modifiers held at commit time). Returns false when there is nothing
   * to commit; always clears the pending path.
   */
  private commitPolyLasso(event: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean }): boolean {
    const path = this.polyLassoPath;
    this.polyLassoPath = null;
    if (path === null || path.length < 2) {
      this.updatePreviews();
      return false;
    }
    const layer = this.activeLayer();
    if (layer === null) {
      return false;
    }
    const ensured = this.ensureCellContent(layer.id, this.currentFrame);
    if (ensured === null) {
      return false;
    }
    this.syncLayerRender(layer);
    this.refreshLayerStacking();
    const tex = ensured.texture;
    const filled = polygonSelectMask(path, tex.width, tex.height);
    if (filled === null) {
      this.updatePreviews();
      return false;
    }
    const mode = this.selectionReleaseMode(event);
    if (mode === null) {
      return this.cutMaskToFloating(tex, filled.minX, filled.minY, filled.width, filled.height, filled.mask);
    }
    return this.combineMaskWithFloating(
      tex,
      filled.minX,
      filled.minY,
      filled.width,
      filled.height,
      filled.mask,
      mode,
    );
  }

  /** Minimum zoom fraction from settings (0.01..1, default 0.01). */
  setViewMinZoom(value: number): void {
    this.viewMinZoom = normalizeViewMinZoom(value);
    this.setZoom(this.zoom);
  }

  private clampViewZoom(zoom: number): number {
    if (Number.isNaN(zoom)) {
      return 1;
    }
    return Math.min(64, Math.max(this.viewMinZoom, zoom));
  }

  setZoom(zoom: number): void {
    this.zoom = this.clampViewZoom(zoom);
    this.layoutScene();
    this.render();
    this.updatePreviews();
    this.emitStats();
  }

  zoomBy(factor: number): void {
    this.setZoom(this.zoom * factor);
  }

  /** Pan the view by CSS pixels (used by the mobile two-finger gesture). */
  panBy(dx: number, dy: number): void {
    if (!Number.isFinite(dx) || !Number.isFinite(dy) || (dx === 0 && dy === 0)) {
      return;
    }
    this.panX += dx;
    this.panY += dy;
    this.layoutScene();
    this.render();
    this.updatePreviews();
    this.emitStats();
  }

  /**
   * Discard the in-progress paint stroke without committing: restores the
   * stroke-base buffer (e.g. the dot stamped on pointerdown) and clears all
   * stroke state, pushing no history entry. Used when a second finger lands
   * mid-stroke to start a pinch gesture instead. No-op when no paint stroke
   * is active (bucket/eyedropper commit synchronously on pointerdown and are
   * unaffected).
   */
  cancelStroke(): void {
    if (this.strokeBase !== null && this.strokeLayerId !== null) {
      const tex = this.textures.get(this.strokeLayerId);
      if (tex !== undefined && tex.buffer.length === this.strokeBase.length) {
        tex.buffer.set(this.strokeBase);
        this.scheduleStrokeRender(tex.id);
        this.onPixelsChanged();
      }
      this.strokeBase = null;
      this.strokeLayerId = null;
      this.strokeMask = null;
      this.strokeStartProject = null;
    this.assistantRayLock.clear();
    }
    this.drawing = false;
    this.panning = false;
    this.rotating = false;
    this.loupeZooming = false;
    this.transforming = false;
    this.transformRotating = false;
    this.lastPointerAngle = null;
    this.transformLastAngle = null;
    this.transformStart = null;
    this.loupeAnchor = null;
    this.lastPixel = null;
    this.sizeDrag = null;
    this.clearTransformDrags();
    this.resetBrushPixelPerfect();
    this.stopAirbrush();
    this.flushStrokeRender();
    if (this.stabilizerNeedsLoop()) {
      this.ensureFollowLoop();
    }
    this.updatePreviews();
  }

  /**
   * Move the renderer and all engine overlays into a new host element
   * (used when switching between the desktop and mobile shells, which own
   * separate canvas hosts but share one engine). Shell-owned children of
   * the old host are left in place.
   */
  reparentContainer(container: HTMLElement): void {
    if (container === this.container) {
      return;
    }
    this.container = container;
    container.appendChild(this.renderer.domElement);
    container.appendChild(this.previewTip);
    container.appendChild(this.tileTip);
    container.appendChild(this.cloneTip);
    container.appendChild(this.previewStabilizer);
    container.appendChild(this.previewSvg);
    container.appendChild(this.symmetrySvg);
    this.resizeObserver.disconnect();
    this.resizeObserver.observe(container);
    this.layoutScene();
    this.render();
    this.updatePreviews();
    this.emitStats();
  }

  /** Zoom keeping the image pixel under the client point stable. */
  zoomAtPoint(clientX: number, clientY: number, factor: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const cos = Math.cos(this.rotation);
    const sin = Math.sin(this.rotation);
    const dx = clientX - centerX - this.panX;
    const dy = clientY - centerY - this.panY;
    const vx = (cos * dx + sin * dy) / this.zoom;
    const vy = (-sin * dx + cos * dy) / this.zoom;
    const nextZoom = this.clampViewZoom(this.zoom * factor);
    this.zoom = nextZoom;
    this.panX = clientX - centerX - (cos * vx - sin * vy) * nextZoom;
    this.panY = clientY - centerY - (sin * vx + cos * vy) * nextZoom;
    this.layoutScene();
    this.render();
    this.updatePreviews();
    this.emitStats();
  }

  setRotation(radians: number): void {
    const next = normalizeRotation(radians);
    // Keep the pivot on the camera: orbit the pan by the applied delta so
    // the viewport-center content stays put (gestures already measure their
    // angle around the viewport center).
    let delta = next - this.rotation;
    if (delta > Math.PI) {
      delta -= Math.PI * 2;
    } else if (delta < -Math.PI) {
      delta += Math.PI * 2;
    }
    const orbited = orbitPanForRotation(this.panX, this.panY, delta);
    this.panX = orbited.panX;
    this.panY = orbited.panY;
    this.rotation = next;
    this.layoutScene();
    this.render();
    this.updatePreviews();
    this.emitStats();
  }

  getRotationStepDeg(): number {
    return this.rotationStepDeg;
  }

  setRotationStepDeg(degrees: number): boolean {
    const clamped = clampRotationStepDeg(degrees);
    if (clamped === this.rotationStepDeg) {
      return false;
    }
    this.rotationStepDeg = clamped;
    return true;
  }

  /** Rotate the canvas by degrees (clockwise-positive). */
  rotateByDegrees(degrees: number): void {
    if (!Number.isFinite(degrees) || degrees === 0) {
      return;
    }
    this.setRotation(this.rotation + (degrees * Math.PI) / 180);
  }

  /** Reset canvas rotation to zero, keeping zoom, pan and flips. */
  resetRotation(): void {
    this.setRotation(0);
  }

  /** Fit the rotated canvas bbox on screen: fit zoom plus centered pan. */
  zoomToFit(): void {
    const rect = this.container.getBoundingClientRect();
    const bounds = rotatedBounds(this.imageWidth, this.imageHeight, this.rotation);
    if (rect.width > 0 && rect.height > 0 && bounds.width > 0 && bounds.height > 0) {
      const fit = Math.min(rect.width / bounds.width, rect.height / bounds.height);
      this.zoom = this.clampViewZoom(fit >= 1 ? Math.floor(fit) : fit);
    } else {
      this.zoom = 8;
    }
    this.panX = 0;
    this.panY = 0;
    this.layoutScene();
    this.render();
    this.updatePreviews();
    this.emitStats();
  }

  setFlip(flipX: boolean, flipY: boolean): void {
    this.flipX = flipX;
    this.flipY = flipY;
    this.layoutScene();
    this.render();
    this.updatePreviews();
    this.emitStats();
  }

  /** Push configurable shortcuts from the shell (overrides + disabled conflicts). */
  setShortcuts(
    overrides: Record<string, GnumarusShortcutKeyboard>,
    conflicts: Set<string>,
  ): void {
    this.shortcutOverrides = { ...overrides };
    this.shortcutConflicts = new Set(conflicts);
  }

  private effectiveShortcuts(): Record<string, GnumarusShortcutEffective> {
    return resolveEffectiveShortcuts(this.shortcutOverrides);
  }

  private matchesShortcut(id: string, event: KeyboardEvent): boolean {
    if (this.shortcutConflicts.has(id)) {
      return false;
    }
    const entry = this.effectiveShortcuts()[id];
    if (entry === undefined) {
      return false;
    }
    if (shortcutMatchesEvent(event, this.spaceDown, entry.keyboard)) {
      return true;
    }
    if (!entry.isDefault) {
      return false;
    }
    return this.matchesLegacyAlias(id, event);
  }

  private matchesLegacyAlias(id: string, event: KeyboardEvent): boolean {
    const key = event.key.toLowerCase();
    const hasMod = event.ctrlKey || event.metaKey;
    switch (id) {
      case "tool-bucket":
        return !hasMod && !event.altKey && key === "f";
      case "edit-redo":
        return (event.ctrlKey || event.metaKey) && event.shiftKey && !event.altKey && key === "z";
      case "edit-confirm":
        return !hasMod && !event.altKey && !event.shiftKey && event.key === "Return";
      default:
        return false;
    }
  }

  /** Keyboard-part check for pointer/wheel gestures (fixed mouse part implied by the caller). */
  private gestureModifiersSatisfied(id: string, event: { ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean }): boolean {
    if (this.shortcutConflicts.has(id)) {
      return false;
    }
    const entry = this.effectiveShortcuts()[id];
    if (entry === undefined) {
      return false;
    }
    return shortcutModifiersSatisfied(
      { ctrl: event.ctrlKey, alt: event.altKey, shift: event.shiftKey, meta: event.metaKey, space: this.spaceDown },
      entry.keyboard,
      this.shortcutHeldKeys,
    );
  }

  setTool(tool: GnumarusCanvasTool): void {
    if (this.tool === "modeltransform" && tool !== "modeltransform") {
      this.commitModelOrbit();
      this.modelDrag = null;
    }
    if (tool !== "flycam") {
      this.flycam = null;
      this.flyLookDrag = null;
      this.stopFlyHold();
    }
    if (this.tempEyedropper && tool !== "eyedropper") {
      // Manual tool change cancels the Ctrl-held temporary eyedropper.
      this.tempEyedropper = false;
      this.toolBeforeEyedropper = null;
    }
    this.tool = tool;
    if (tool !== "line") {
      this.lineAnchor = null;
    }
    if (tool !== "curve") {
      this.resetCurveState();
    }
    if (tool !== "brush") {
      this.stabilizerPos = null;
      this.stabilizerTarget = null;
      this.stopFollowLoop();
    }
    this.sizeDrag = null;
    this.rectDrag = null;
    this.ellipseDrag = null;
    this.cancelTileStroke();
    this.tileAnchor = null;
    this.tileModShift = false;
    this.tileModCtrl = false;
    this.shapeDrag = null;
    this.shapePolygon = null;
    this.cropDrag = null;
    this.regionDraw = null;
    this.regionGesture = null;
    this.regionHoverCursor = "";
    this.assistantDraw = null;
    this.assistantGesture = null;
    if (tool !== "growcrop") {
      this.growBox = null;
      this.growDrag = null;
      this.growHoverCursor = "";
    } else {
      this.initGrowBox();
    }
    this.retouchStart = null;
    this.lassoPath = null;
    this.polyLassoPath = null;
    this.endTransformHistorySession();
    this.endFloatingTransformHistorySession();
    this.clearTransformGestures();
    this.resetBrushPixelPerfect();
    this.updatePreviews();
    this.onToolChanged?.(tool);
  }

  getViewState(): { zoom: number; rotation: number; flipX: boolean; flipY: boolean } {
    return { zoom: this.zoom, rotation: this.rotation, flipX: this.flipX, flipY: this.flipY };
  }

  /** Holding Ctrl temporarily switches to the eyedropper, stashing the tool. */
  beginTempEyedropper(): void {
    if (this.tempEyedropper || this.tool === "eyedropper") {
      return;
    }
    this.toolBeforeEyedropper = this.tool;
    this.tempEyedropper = true;
    this.setTool("eyedropper");
  }

  /** Releasing Ctrl restores the tool stashed by `beginTempEyedropper`. */
  endTempEyedropper(): void {
    if (!this.tempEyedropper) {
      return;
    }
    const previous = this.toolBeforeEyedropper;
    this.tempEyedropper = false;
    this.toolBeforeEyedropper = null;
    if (previous !== null) {
      this.setTool(previous);
    }
  }

  /**
   * Copy the composited canvas pixel under the client point into the paint
   * color: every visible layer blended exactly like the final render, so
   * the picked color is what the user sees on screen regardless of which
   * layer it comes from. No background is composited. Never paints,
   * records history or materializes empty cells. Returns false when the
   * point is outside the canvas.
   */
  pickColorAt(clientX: number, clientY: number): boolean {
    const project = this.clientToProject(clientX, clientY);
    if (project === null) {
      return false;
    }
    const pixel = projectToLayerPixel(project.x, project.y, this.imageWidth, this.imageHeight, {
      ...IDENTITY_LAYER_TRANSFORM,
    });
    if (pixel === null) {
      return false;
    }
    const inputs = this.getFrameFlattenInputs(this.currentFrame);
    if (inputs === null) {
      return false;
    }
    const sampled = compositeLayersAt(this.imageWidth, this.imageHeight, inputs, pixel.x, pixel.y);
    if (sampled === null) {
      return false;
    }
    this.onEyedropperPick?.(
      rgbaBytesToHex({ r: sampled.r, g: sampled.g, b: sampled.b, a: sampled.a }),
    );
    return true;
  }

  /** Test hook + history panel: undo stack size. */
  undoDepth(): number {
    return this.history.undoDepth();
  }

  /** Test hook + history panel: redo stack size. */
  redoDepth(): number {
    return this.history.redoDepth();
  }

  /** History panel: undo entries oldest-first (do not mutate). */
  undoEntries(): GnumarusHistoryEntry[] {
    return this.history.undoEntries();
  }

  /** History panel: redo entries in stack order (next redo is last). */
  redoEntries(): GnumarusHistoryEntry[] {
    return this.history.redoEntries();
  }

  /** Whether one history entry still needs lazy file loads. */
  isHistoryEntryPending(entry: GnumarusHistoryEntry): boolean {
    const pending = this.historyPendingLoads.get(entry);
    return pending !== undefined && pending.length > 0;
  }

  /** Drop all undo/redo state including lazy loaders (Clear button, new/load). */
  clearHistory(): void {
    this.transformHistorySession = null;
    this.floatingTransformHistorySession = null;
    this.history.clear();
    this.historyPendingLoads.clear();
    this.historyFileReader = null;
  }

  /** Entries for the project saver (oldest-first copies). */
  historyEntriesForSave(): { undo: GnumarusHistoryEntry[]; redo: GnumarusHistoryEntry[] } {
    return { undo: this.history.undoEntries(), redo: this.history.redoEntries() };
  }

  /** Install stacks restored from a project plus their lazy loaders. */
  setRestoredHistory(
    undo: GnumarusHistoryEntry[],
    redo: GnumarusHistoryEntry[],
    loads: Map<GnumarusHistoryEntry, GnumarusMaterializedLoad[]>,
    reader: ((path: string) => Promise<Uint8Array | null>) | null,
  ): void {
    this.transformHistorySession = null;
    this.floatingTransformHistorySession = null;
    this.history.replaceStacks(undo, redo);
    this.historyPendingLoads.clear();
    for (const [entry, entryLoads] of loads) {
      if (entryLoads.length > 0) {
        this.historyPendingLoads.set(entry, [...entryLoads]);
      }
    }
    // Drop loader state for entries trimmed by the runtime cap.
    const live = new Set<GnumarusHistoryEntry>([...this.history.undoEntries(), ...this.history.redoEntries()]);
    for (const entry of [...this.historyPendingLoads.keys()]) {
      if (!live.has(entry)) {
        this.historyPendingLoads.delete(entry);
      }
    }
    this.historyFileReader = reader;
  }

  /** Set (or clear) the lazy history file reader without touching stacks. */
  setHistoryFileReader(reader: ((path: string) => Promise<Uint8Array | null>) | null): void {
    this.historyFileReader = reader;
  }

  /** Load one restored entry's pixel payloads on first use; false = drop it. */
  private async ensureHistoryEntryLoaded(entry: GnumarusHistoryEntry): Promise<boolean> {
    const pending = this.historyPendingLoads.get(entry);
    if (pending === undefined || pending.length === 0) {
      this.historyPendingLoads.delete(entry);
      return true;
    }
    if (this.historyFileReader === null) {
      this.historyPendingLoads.delete(entry);
      return false;
    }
    try {
      for (const load of pending) {
        const bytes = await this.historyFileReader(load.path);
        if (bytes === null || bytes.length === 0) {
          this.historyPendingLoads.delete(entry);
          return false;
        }
        await load.assign(bytes);
      }
    } catch {
      this.historyPendingLoads.delete(entry);
      return false;
    }
    this.historyPendingLoads.delete(entry);
    return true;
  }

  private pruneHistoryLoaders(): void {
    if (this.historyPendingLoads.size === 0) {
      return;
    }
    const live = new Set<GnumarusHistoryEntry>([...this.history.undoEntries(), ...this.history.redoEntries()]);
    for (const entry of [...this.historyPendingLoads.keys()]) {
      if (!live.has(entry)) {
        this.historyPendingLoads.delete(entry);
      }
    }
  }

  async undo(): Promise<boolean> {
    if (this.denyEditsLocked()) {
      return false;
    }
    this.applyingHistory = true;
    let applied = false;
    try {
      applied = await this.history.undo(
        (layerId) => this.historyLayerFor(layerId),
        (snapshot) => this.insertLayerSnapshot(snapshot),
        (layerId, width, height, buffer) => this.applyLayerResize(layerId, width, height, buffer),
        (textureId, width, height, buffer, transforms) =>
          this.applyFitToSize(textureId, width, height, buffer, transforms),
        (layerId, frame, contentId) => this.associateCellForHistory(layerId, frame, contentId),
        (layerId, frame) => this.dissociateCellForHistory(layerId, frame),
        (contentId, textureId) => this.setContentTextureForHistory(contentId, textureId),
        (textId, document) => this.applyTextForHistory(textId, document),
        (tilemapId, tiles) => this.applyTilemapForHistory(tilemapId, tiles),
        (modelId, view) => this.applyModelViewForHistory(modelId, view),
        (snapshots) => this.applyRegionForHistory(snapshots),
        (snapshots) => this.applyAssistantsForHistory(snapshots),
        (snapshot, remove) => this.applyAddedLayer(snapshot, remove),
        (snapshot, remove) => this.applyAddedFrame(snapshot, remove),
        (snapshot, remove) => this.applyAddedContent(snapshot, remove),
        (entry) => this.ensureHistoryEntryLoaded(entry),
        (contentId, transform) => this.applyCellTransformForHistory(contentId, transform),
        (layerId, frame, transform) => this.applyFloatingTransformForHistory(layerId, frame, transform),
        (snapshot) => this.restoreFloatingFromHistory(snapshot),
      );
    } finally {
      this.applyingHistory = false;
    }
    if (!applied) {
      return false;
    }
    this.pixelsVersion += 1;
    this.syncFloatingWithHistory();
    this.markLayersDirty();
    this.queueAllMaskRefreshes();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return true;
  }

  async redo(): Promise<boolean> {
    if (this.denyEditsLocked()) {
      return false;
    }
    this.applyingHistory = true;
    let applied = false;
    try {
      applied = await this.history.redo(
        (layerId) => this.historyLayerFor(layerId),
        (layerId) => {
          this.removeLayerFull(layerId);
        },
        (layerId, width, height, buffer) => this.applyLayerResize(layerId, width, height, buffer),
        (textureId, width, height, buffer, transforms) =>
          this.applyFitToSize(textureId, width, height, buffer, transforms),
        (layerId, frame) => this.dissociateCellForHistory(layerId, frame),
        (layerId, frame, contentId) => this.associateCellForHistory(layerId, frame, contentId),
        (contentId, textureId) => this.setContentTextureForHistory(contentId, textureId),
        (textId, document) => this.applyTextForHistory(textId, document),
        (tilemapId, tiles) => this.applyTilemapForHistory(tilemapId, tiles),
        (modelId, view) => this.applyModelViewForHistory(modelId, view),
        (snapshots) => this.applyRegionForHistory(snapshots),
        (snapshots) => this.applyAssistantsForHistory(snapshots),
        (snapshot, remove) => this.applyAddedLayer(snapshot, remove),
        (snapshot, remove) => this.applyAddedFrame(snapshot, remove),
        (snapshot, remove) => this.applyAddedContent(snapshot, remove),
        (entry) => this.ensureHistoryEntryLoaded(entry),
        (contentId, transform) => this.applyCellTransformForHistory(contentId, transform),
        (layerId, frame, transform) => this.applyFloatingTransformForHistory(layerId, frame, transform),
        (snapshot) => this.clearFloatingForHistory(snapshot),
      );
    } finally {
      this.applyingHistory = false;
    }
    if (!applied) {
      return false;
    }
    this.pixelsVersion += 1;
    this.syncFloatingWithHistory();
    this.markLayersDirty();
    this.queueAllMaskRefreshes();
    this.refreshLayerStacking();
    this.render();
    this.onPixelsChanged();
    this.onLayersChanged?.();
    this.emitStats();
    return true;
  }

  private historyLayerFor(layerId: string): { buffer: Uint8ClampedArray; width: number } | null {
    return this.historyTextureFor(layerId);
  }

  private markLayersDirty(): void {
    for (const layer of this.layers) {
      layer.texture.needsUpdate = true;
    }
  }

  applyCheckerSettings(settings: GnumarusCheckerSettings): void {
    this.checkerMode = settings.mode;
    this.checkerSizeX = clampCheckerSize(settings.sizeX);
    this.checkerSizeY = clampCheckerSize(settings.sizeY);
    const colorA = parseHexColor(settings.colorA);
    const colorB = parseHexColor(settings.colorB);
    if (colorA !== null) {
      this.checkerColorA = settings.colorA;
      this.checkerColorAVec.set(colorA.r / 255, colorA.g / 255, colorA.b / 255);
    }
    if (colorB !== null) {
      this.checkerColorB = settings.colorB;
      this.checkerColorBVec.set(colorB.r / 255, colorB.g / 255, colorB.b / 255);
    }
    this.syncBackgroundModeUniform();
    this.backgroundMaterial.uniforms["uSizeX"]!.value = this.checkerSizeX;
    this.backgroundMaterial.uniforms["uSizeY"]!.value = this.checkerSizeY;
    this.render();
  }

  getCheckerSettings(): GnumarusCheckerSettings {
    return {
      mode: this.checkerMode,
      sizeX: this.checkerSizeX,
      sizeY: this.checkerSizeY,
      colorA: this.checkerColorA,
      colorB: this.checkerColorB,
    };
  }

  private syncBackgroundModeUniform(): void {
    this.backgroundMaterial.uniforms["uMode"]!.value =
      this.backgroundMode === "solid" ? 2 : this.checkerMode === "screen" ? 1 : 0;
  }

  getBackgroundSettings(): GnumarusBackgroundSettings {
    return { mode: this.backgroundMode, color: this.backgroundColor };
  }

  setBackgroundMode(mode: GnumarusBackgroundMode): void {
    this.backgroundMode = mode === "solid" ? "solid" : "checkerboard";
    this.syncBackgroundModeUniform();
    this.render();
  }

  setBackgroundColor(hex: string): void {
    const parsed = parseHexColor(hex);
    if (parsed === null) {
      return;
    }
    this.backgroundColor = hex;
    this.backgroundColorVec.set(parsed.r / 255, parsed.g / 255, parsed.b / 255);
    this.render();
  }

  applyBackgroundSettings(settings: GnumarusBackgroundSettings): void {
    this.backgroundMode = settings.mode === "solid" ? "solid" : "checkerboard";
    const parsed = parseHexColor(settings.color);
    if (parsed !== null) {
      this.backgroundColor = settings.color;
      this.backgroundColorVec.set(parsed.r / 255, parsed.g / 255, parsed.b / 255);
    }
    this.syncBackgroundModeUniform();
    this.render();
  }

  getGridMinZoom(): number {
    return this.gridMinZoom;
  }

  setGridMinZoom(value: number): void {
    this.gridMinZoom = clampGridMinZoom(value);
    this.updateGrid();
    this.render();
  }

  getGridOpacityPercent(): number {
    return this.gridOpacityPercent;
  }

  setGridOpacityPercent(value: number): void {
    this.gridOpacityPercent = clampGridOpacityPercent(value);
    this.updateGrid();
    this.render();
  }

  applyGridMinZoom(value: number): void {
    this.setGridMinZoom(value);
  }

  isPixelGridVisible(): boolean {
    return this.gridPlane.visible === true;
  }

  getGridPlaneMatrix(): number[] {
    return Array.from(this.gridPlane.matrix.elements);
  }

  getLayerPlaneMatrix(id: string): number[] | null {
    const layer = this.findLayer(id);
    if (layer === null) {
      return null;
    }
    return Array.from(layer.plane.matrix.elements);
  }

  /** Floating content plane matrix, or null when no plane exists. */
  getFloatingPlaneMatrix(): number[] | null {
    if (this.floatingPlane === null) {
      return null;
    }
    return Array.from(this.floatingPlane.matrix.elements);
  }

  getGridState(): {
    visible: boolean;
    minZoom: number;
    opacityPercent: number;
    layerId: string | null;
    width: number;
    height: number;
  } {
    const active = this.activeLayer();
    return {
      visible: this.gridPlane.visible === true,
      minZoom: this.gridMinZoom,
      opacityPercent: this.gridOpacityPercent,
      layerId: active === null ? null : active.id,
      width: active === null ? 0 : active.width,
      height: active === null ? 0 : active.height,
    };
  }

  private updateGrid(): void {
    if (this.disposed) {
      return;
    }
    const active = this.activeLayer();
    if (active === null) {
      this.gridPlane.visible = false;
      return;
    }
    const visible = shouldShowPixelGrid(this.zoom, this.gridMinZoom);
    this.gridMaterial.uniforms["uLayerW"]!.value = active.width;
    this.gridMaterial.uniforms["uLayerH"]!.value = active.height;
    this.gridMaterial.uniforms["uOpacity"]!.value = this.gridOpacityPercent / 100;
    this.gridPlane.visible = visible;
    if (visible) {
      this.writePlaneMatrix(this.gridPlane, active.width, active.height, active.transform, this.layers.length * 0.01 + 0.02);
    }
  }

  /**
   * Cell-image axis segments in container-local CSS pixels, or null when the
   * current cell has no drawable texture. X runs along the top edge, Y along
   * the left edge, both resolved through the cell transform. Right and bottom
   * carry the plain magenta border.
   */
  private axisOverlaySegments(): {
    x: { ax: number; ay: number; bx: number; by: number };
    y: { ax: number; ay: number; bx: number; by: number };
    right: { ax: number; ay: number; bx: number; by: number };
    bottom: { ax: number; ay: number; bx: number; by: number };
  } | null {
    const active = this.activeLayer();
    if (active === null || active.width < 1 || active.height < 1 || active.renderTextureId === null) {
      // Empty cells hide the axes (also covers missing layers/canvases).
      return null;
    }
    const rect = this.container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    const local: GnumarusRect = { left: 0, top: 0, width: rect.width, height: rect.height };
    const view = this.viewTransform();
    const toLocal = (imageX: number, imageY: number): { x: number; y: number } => {
      const project = layerImageToProject(imageX, imageY, active.width, active.height, active.transform);
      const client = projectToScreen(project.x, project.y, local, view);
      return { x: client.x, y: client.y };
    };
    const origin = toLocal(0, 0);
    const xEnd = toLocal(active.width, 0);
    const yEnd = toLocal(0, active.height);
    const far = toLocal(active.width, active.height);
    return {
      x: { ax: origin.x, ay: origin.y, bx: xEnd.x, by: xEnd.y },
      y: { ax: origin.x, ay: origin.y, bx: yEnd.x, by: yEnd.y },
      right: { ax: xEnd.x, ay: xEnd.y, bx: far.x, by: far.y },
      bottom: { ax: yEnd.x, ay: yEnd.y, bx: far.x, by: far.y },
    };
  }

  /** Write one axis segment plus its end arrowhead into a line geometry. */
  private writeAxisSegments(
    line: THREE.LineSegments,
    segment: { ax: number; ay: number; bx: number; by: number },
    width: number,
    height: number,
    z: number,
  ): void {
    const dx = segment.bx - segment.ax;
    const dy = segment.by - segment.ay;
    const length = Math.sqrt(dx * dx + dy * dy);
    let baseX = segment.bx;
    let baseY = segment.by;
    let wingX = 0;
    let wingY = 0;
    if (length > 1e-6) {
      const ux = dx / length;
      const uy = dy / length;
      const head = Math.min(9, length / 3);
      baseX = segment.bx - ux * head;
      baseY = segment.by - uy * head;
      wingX = -uy * head * 0.45;
      wingY = ux * head * 0.45;
    }
    const toScene = (x: number, y: number): [number, number] => [x - width / 2, height / 2 - y];
    const [sax, say] = toScene(segment.ax, segment.ay);
    const [sbx, sby] = toScene(segment.bx, segment.by);
    const [w1x, w1y] = toScene(baseX + wingX, baseY + wingY);
    const [w2x, w2y] = toScene(baseX - wingX, baseY - wingY);
    const attribute = line.geometry.getAttribute("position") as THREE.BufferAttribute;
    attribute.setXYZ(0, sax, say, z);
    attribute.setXYZ(1, sbx, sby, z);
    attribute.setXYZ(2, w1x, w1y, z);
    attribute.setXYZ(3, sbx, sby, z);
    attribute.setXYZ(4, w2x, w2y, z);
    attribute.setXYZ(5, sbx, sby, z);
    attribute.needsUpdate = true;
  }

  /** Write two plain segments (right + bottom border, no arrowheads). */
  private writeBorderSegments(
    line: THREE.LineSegments,
    right: { ax: number; ay: number; bx: number; by: number },
    bottom: { ax: number; ay: number; bx: number; by: number },
    width: number,
    height: number,
    z: number,
  ): void {
    const toScene = (x: number, y: number): [number, number] => [x - width / 2, height / 2 - y];
    const [rax, ray] = toScene(right.ax, right.ay);
    const [rbx, rby] = toScene(right.bx, right.by);
    const [bax, bay] = toScene(bottom.ax, bottom.ay);
    const [bbx, bby] = toScene(bottom.bx, bottom.by);
    const attribute = line.geometry.getAttribute("position") as THREE.BufferAttribute;
    attribute.setXYZ(0, rax, ray, z);
    attribute.setXYZ(1, rbx, rby, z);
    attribute.setXYZ(2, bax, bay, z);
    attribute.setXYZ(3, bbx, bby, z);
    attribute.setXYZ(4, bbx, bby, z);
    attribute.setXYZ(5, bbx, bby, z);
    attribute.needsUpdate = true;
  }

  /** Position the permanent canvas-limits outline (neutral rect, accent origin corner). */
  private updateCanvasBorder(): void {
    if (this.disposed) {
      return;
    }
    if (this.imageWidth < 1 || this.imageHeight < 1) {
      this.canvasBorderLine.visible = false;
      return;
    }
    const rect = this.container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      this.canvasBorderLine.visible = false;
      return;
    }
    const local: GnumarusRect = { left: 0, top: 0, width: rect.width, height: rect.height };
    const view = this.viewTransform();
    // Canvas-space corners (identity transform): the accent stays glued
    // to the top-left of the canvas under any zoom/pan/rotation/flip.
    const toLocal = (imageX: number, imageY: number): { x: number; y: number } => {
      const projected = layerImageToProject(imageX, imageY, this.imageWidth, this.imageHeight, IDENTITY_LAYER_TRANSFORM);
      return projectToScreen(projected.x, projected.y, local, view);
    };
    const tl = toLocal(0, 0);
    const tr = toLocal(this.imageWidth, 0);
    const br = toLocal(this.imageWidth, this.imageHeight);
    const bl = toLocal(0, this.imageHeight);
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    const z = this.layers.length * 0.01 + 0.03;
    const toScene = (point: { x: number; y: number }): [number, number] => [point.x - width / 2, height / 2 - point.y];
    const corners = [tl, tr, br, bl].map(toScene);
    const attribute = this.canvasBorderLine.geometry.getAttribute("position") as THREE.BufferAttribute;
    // Top (accent), left (accent), right (neutral), bottom (neutral).
    const segments: Array<[[number, number], [number, number]]> = [
      [corners[0] as [number, number], corners[1] as [number, number]],
      [corners[0] as [number, number], corners[3] as [number, number]],
      [corners[1] as [number, number], corners[2] as [number, number]],
      [corners[3] as [number, number], corners[2] as [number, number]],
    ];
    for (let i = 0; i < segments.length; i += 1) {
      const [a, b] = segments[i] as [[number, number], [number, number]];
      attribute.setXYZ(i * 2, a[0], a[1], z);
      attribute.setXYZ(i * 2 + 1, b[0], b[1], z);
    }
    attribute.needsUpdate = true;
    this.canvasBorderLine.visible = true;
  }

  /** Position the red X / green Y axis lines over the current cell texture. */
  private updateAxisOverlay(): void {
    if (this.disposed) {
      return;
    }
    const segments = this.axisOverlaySegments();
    if (segments === null) {
      this.axisXLine.visible = false;
      this.axisYLine.visible = false;
      this.borderLine.visible = false;
      return;
    }
    const rect = this.container.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    const z = this.layers.length * 0.01 + 0.03;
    this.writeAxisSegments(this.axisXLine, segments.x, width, height, z);
    this.writeAxisSegments(this.axisYLine, segments.y, width, height, z);
    this.writeBorderSegments(this.borderLine, segments.right, segments.bottom, width, height, z);
    this.axisXLine.visible = true;
    this.axisYLine.visible = true;
    this.borderLine.visible = true;
  }

  /** Axis overlay state in container-local CSS pixels, for tests and UI. */
  getAxisOverlayState(): {
    visible: boolean;
    xAxis: { ax: number; ay: number; bx: number; by: number };
    yAxis: { ax: number; ay: number; bx: number; by: number };
    rightBorder: { ax: number; ay: number; bx: number; by: number };
    bottomBorder: { ax: number; ay: number; bx: number; by: number };
    xColor: string;
    yColor: string;
    borderColor: string;
  } {
    const segments = this.axisOverlaySegments();
    const empty = { ax: 0, ay: 0, bx: 0, by: 0 };
    return {
      visible: segments !== null,
      xAxis: segments === null ? { ...empty } : { ...segments.x },
      yAxis: segments === null ? { ...empty } : { ...segments.y },
      rightBorder: segments === null ? { ...empty } : { ...segments.right },
      bottomBorder: segments === null ? { ...empty } : { ...segments.bottom },
      xColor: `#${this.axisXMaterial.color.getHexString()}`,
      yColor: `#${this.axisYMaterial.color.getHexString()}`,
      borderColor: `#${this.borderMaterial.color.getHexString()}`,
    };
  }

  /** Canvas-limits outline in container CSS pixels, for tests and UI. */
  getCanvasBorderState(): {
    visible: boolean;
    tl: { x: number; y: number };
    tr: { x: number; y: number };
    br: { x: number; y: number };
    bl: { x: number; y: number };
    accentColor: string;
    neutralColor: string;
  } {
    const rect = this.container.getBoundingClientRect();
    const empty = { x: 0, y: 0 };
    if (this.imageWidth < 1 || this.imageHeight < 1 || rect.width <= 0 || rect.height <= 0) {
      return {
        visible: false,
        tl: { ...empty },
        tr: { ...empty },
        br: { ...empty },
        bl: { ...empty },
        accentColor: `#${new THREE.Color(CANVAS_BORDER_ACCENT).getHexString()}`,
        neutralColor: `#${new THREE.Color(CANVAS_BORDER_NEUTRAL).getHexString()}`,
      };
    }
    const local: GnumarusRect = { left: 0, top: 0, width: rect.width, height: rect.height };
    const view = this.viewTransform();
    const toLocal = (imageX: number, imageY: number): { x: number; y: number } => {
      const projected = layerImageToProject(imageX, imageY, this.imageWidth, this.imageHeight, IDENTITY_LAYER_TRANSFORM);
      return projectToScreen(projected.x, projected.y, local, view);
    };
    return {
      visible: this.canvasBorderLine.visible,
      tl: toLocal(0, 0),
      tr: toLocal(this.imageWidth, 0),
      br: toLocal(this.imageWidth, this.imageHeight),
      bl: toLocal(0, this.imageHeight),
      accentColor: `#${new THREE.Color(CANVAS_BORDER_ACCENT).getHexString()}`,
      neutralColor: `#${new THREE.Color(CANVAS_BORDER_NEUTRAL).getHexString()}`,
    };
  }

  /** Symmetry overlay state in container CSS pixels, for tests and UI. */
  getSymmetryOverlayState(): {
    visible: boolean;
    vertical: { ax: number; ay: number; bx: number; by: number } | null;
    horizontal: { ax: number; ay: number; bx: number; by: number } | null;
  } {
    const segments = this.symmetryOverlaySegments();
    return {
      visible: segments !== null,
      vertical: segments === null ? null : segments.vertical,
      horizontal: segments === null ? null : segments.horizontal,
    };
  }

  /** Position the symmetry guides and their drag handles. */
  private syncSymmetryOverlay(): void {
    if (this.disposed) {
      return;
    }
    const segments = this.symmetryOverlaySegments();
    const visible = segments !== null;
    const rect = this.container.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    const lines = [this.symmetryLines[0], this.symmetryLines[1]];
    const guides = visible && segments !== null ? [segments.vertical, segments.horizontal] : [null, null];
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const guide = guides[i];
      if (line === undefined || guide === undefined || guide === null) {
        if (line !== undefined) {
          line.visible = false;
        }
        continue;
      }
      const toScene = (x: number, y: number): [number, number] => [x - width / 2, height / 2 - y];
      const [sax, say] = toScene(guide.ax, guide.ay);
      const [sbx, sby] = toScene(guide.bx, guide.by);
      const attribute = line.geometry.getAttribute("position") as THREE.BufferAttribute;
      attribute.setXYZ(0, sax, say, 0.04);
      attribute.setXYZ(1, sbx, sby, 0.04);
      attribute.needsUpdate = true;
      line.visible = true;
    }
    const active = visible && segments !== null ? segments.handles : [];
    for (const handle of this.symmetryHandles) {
      const found = active.find((entry) => entry.id === handle.id);
      if (found === undefined) {
        handle.circle.style.display = "none";
        continue;
      }
      handle.circle.setAttribute("transform", `translate(${found.x} ${found.y})`);
      handle.circle.style.display = "block";
    }
    if (visible || this.symmetryOverlayVisible) {
      this.render();
    }
    this.symmetryOverlayVisible = visible;
  }

  private beginSymmetryDrag(event: PointerEvent, id: GnumarusSymmetryHandleId): void {
    event.preventDefault();
    event.stopPropagation();
    if (event.shiftKey) {
      this.resetSymmetryCenter();
      return;
    }
    this.symmetryDrag = { id };
    const move = (moveEvent: PointerEvent): void => {
      this.updateSymmetryDrag(moveEvent);
    };
    const up = (): void => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      this.symmetryDrag = null;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  private updateSymmetryDrag(event: PointerEvent): void {
    const drag = this.symmetryDrag;
    if (drag === null) {
      return;
    }
    const layer = this.activeLayer();
    if (layer === null || layer.width < 1 || layer.height < 1) {
      return;
    }
    const floatPos = this.clientToLayerImageFloat(event.clientX, event.clientY);
    if (floatPos === null) {
      return;
    }
    const moveX = drag.id === "sym-center" || drag.id === "sym-x-min" || drag.id === "sym-x-max";
    const moveY = drag.id === "sym-center" || drag.id === "sym-y-min" || drag.id === "sym-y-max";
    // The stored axis lives in pixel-index space (paint mirrors at
    // `2*axis - v`) while the pointer reports corner coords, so shift by
    // half a pixel: the drawn guide (axis + 0.5) tracks the cursor.
    const next = {
      x: moveX ? floatPos.x - 0.5 : this.symmetryCenter.x,
      y: moveY ? floatPos.y - 0.5 : this.symmetryCenter.y,
    };
    this.setSymmetryCenter(next.x, next.y);
  }

  /**
   * Symmetry guides in container-local CSS pixels: the active mirror axes
   * clipped to the viewport, plus handle anchor points just outside the
   * project area (clamped into view). Null when symmetry is off, the layer
   * is missing/degenerate, or the transform is not invertible.
   */
  private symmetryOverlaySegments(): {
    vertical: { ax: number; ay: number; bx: number; by: number } | null;
    horizontal: { ax: number; ay: number; bx: number; by: number } | null;
    handles: Array<{ id: GnumarusSymmetryHandleId; x: number; y: number }>;
  } | null {
    const layer = this.activeLayer();
    if (
      layer === null ||
      layer.width < 1 ||
      layer.height < 1 ||
      this.symmetryMode === "off"
    ) {
      return null;
    }
    const rect = this.container.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    const local: GnumarusRect = { left: 0, top: 0, width, height };
    const view = this.viewTransform();
    // Project-space viewport bounds for clipping the infinite guides.
    const corners = [
      screenToProject(0, 0, local, view),
      screenToProject(width, 0, local, view),
      screenToProject(0, height, local, view),
      screenToProject(width, height, local, view),
    ];
    if (corners.some((corner) => corner === null)) {
      return null;
    }
    const proj = corners as Array<{ x: number; y: number }>;
    const minX = Math.min(...proj.map((p) => p.x));
    const maxX = Math.max(...proj.map((p) => p.x));
    const minY = Math.min(...proj.map((p) => p.y));
    const maxY = Math.max(...proj.map((p) => p.y));
    // Project-space project bounds for placing handles outside the canvas.
    const canvasMinX = -this.imageWidth / 2;
    const canvasMaxX = this.imageWidth / 2;
    const canvasMinY = -this.imageHeight / 2;
    const canvasMaxY = this.imageHeight / 2;
    const handles: Array<{ id: GnumarusSymmetryHandleId; x: number; y: number }> = [];
    const margin = 14;
    const toContainer = (projectX: number, projectY: number): { x: number; y: number } => {
      // `local` is zero-based, so the client point is already container-local.
      const client = projectToScreen(projectX, projectY, local, view);
      return { x: client.x, y: client.y };
    };
    const placeHandles = (
      idMin: GnumarusSymmetryHandleId,
      idMax: GnumarusSymmetryHandleId,
      throughX: number,
      throughY: number,
      dirX: number,
      dirY: number,
    ): { ax: number; ay: number; bx: number; by: number } | null => {
      const length = Math.sqrt(dirX * dirX + dirY * dirY);
      if (!(length > 1e-9)) {
        return null;
      }
      const ux = dirX / length;
      const uy = dirY / length;
      const clipped = clipSegmentToRect(
        throughX - ux * 1e6,
        throughY - uy * 1e6,
        throughX + ux * 1e6,
        throughY + uy * 1e6,
        minX,
        minY,
        maxX,
        maxY,
      );
      if (clipped === null) {
        return null;
      }
      const toLocal = (projectX: number, projectY: number): { x: number; y: number } =>
        toContainer(projectX, projectY);
      const a = toLocal(clipped.ax, clipped.ay);
      const b = toLocal(clipped.bx, clipped.by);
      // Handles sit on the exits of the project area, pushed outward.
      const exits = clipSegmentToRect(
        throughX - ux * 1e6,
        throughY - uy * 1e6,
        throughX + ux * 1e6,
        throughY + uy * 1e6,
        canvasMinX,
        canvasMinY,
        canvasMaxX,
        canvasMaxY,
      );
      const pushOut = 16;
      const place = (
        projectX: number,
        projectY: number,
        sign: number,
        id: GnumarusSymmetryHandleId,
      ): void => {
        const base = toLocal(projectX, projectY);
        const alongX = b.x - a.x;
        const alongY = b.y - a.y;
        const alongLength = Math.sqrt(alongX * alongX + alongY * alongY);
        let hx = base.x;
        let hy = base.y;
        if (alongLength > 1e-9) {
          hx = base.x + (alongX / alongLength) * sign * pushOut;
          hy = base.y + (alongY / alongLength) * sign * pushOut;
        }
        handles.push({
          id,
          x: Math.min(width - margin, Math.max(margin, hx)),
          y: Math.min(height - margin, Math.max(margin, hy)),
        });
      };
      if (exits !== null) {
        // Order exits along the viewport segment direction.
        const dotA =
          (exits.ax - clipped.ax) * (clipped.bx - clipped.ax) + (exits.ay - clipped.ay) * (clipped.by - clipped.ay);
        const dotB =
          (exits.bx - clipped.ax) * (clipped.bx - clipped.ax) + (exits.by - clipped.ay) * (clipped.by - clipped.ay);
        if (dotA <= dotB) {
          place(exits.ax, exits.ay, -1, idMin);
          place(exits.bx, exits.by, 1, idMax);
        } else {
          place(exits.ax, exits.ay, 1, idMin);
          place(exits.bx, exits.by, -1, idMax);
        }
      } else {
        // Axis misses the project entirely: pin both handles to the ends.
        place(clipped.ax, clipped.ay, -1, idMin);
        place(clipped.bx, clipped.by, 1, idMax);
      }
      return { ax: a.x, ay: a.y, bx: b.x, by: b.y };
    };
    let vertical: { ax: number; ay: number; bx: number; by: number } | null = null;
    let horizontal: { ax: number; ay: number; bx: number; by: number } | null = null;
    if (this.symmetryMode === "mirror-x" || this.symmetryMode === "both") {
      // The stored axis lives in pixel-index space (paint mirrors at
      // `2*axis - v`); geometry uses corner coords, so the guide sits at
      // axis + 0.5 — the true bisector of every mirrored pixel pair.
      const axisX = this.symmetryCenter.x + 0.5;
      const p0 = layerImageToProject(axisX, 0, layer.width, layer.height, layer.transform);
      const p1 = layerImageToProject(axisX, layer.height, layer.width, layer.height, layer.transform);
      vertical = placeHandles("sym-x-min", "sym-x-max", p0.x, p0.y, p1.x - p0.x, p1.y - p0.y);
    }
    if (this.symmetryMode === "mirror-y" || this.symmetryMode === "both") {
      const axisY = this.symmetryCenter.y + 0.5;
      const p0 = layerImageToProject(0, axisY, layer.width, layer.height, layer.transform);
      const p1 = layerImageToProject(layer.width, axisY, layer.width, layer.height, layer.transform);
      horizontal = placeHandles("sym-y-min", "sym-y-max", p0.x, p0.y, p1.x - p0.x, p1.y - p0.y);
    }
    if (vertical === null && horizontal === null) {
      return null;
    }
    if (vertical !== null && horizontal !== null) {
      // Four-way mode: a fifth, highly transparent handle at the guide
      // intersection drags both axes at once.
      const center = layerImageToProject(
        this.symmetryCenter.x + 0.5,
        this.symmetryCenter.y + 0.5,
        layer.width,
        layer.height,
        layer.transform,
      );
      const at = toContainer(center.x, center.y);
      handles.push({
        id: "sym-center",
        x: Math.min(width - margin, Math.max(margin, at.x)),
        y: Math.min(height - margin, Math.max(margin, at.y)),
      });
    }
    return { vertical, horizontal, handles };
  }

  resetView(): void {
    const rect = this.container.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const fit = Math.min(rect.width / this.imageWidth, rect.height / this.imageHeight);
      this.zoom = this.clampViewZoom(fit >= 1 ? Math.floor(fit) : fit);
    } else {
      this.zoom = 8;
    }
    this.panX = 0;
    this.panY = 0;
    this.rotation = 0;
    this.flipX = false;
    this.flipY = false;
    this.layoutScene();
    this.render();
    this.emitStats();
  }

  /** Reset zoom, pan, rotation and flips to the default view. */
  resetViewTransform(): void {
    this.resetView();
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.stopFollowLoop();
    this.stopFlyHoldLoop();
    this.disposeFloatingPlane();
    this.disposeShapePreview();
    this.scene.remove(this.axisXLine);
    this.axisXLine.geometry.dispose();
    this.axisXMaterial.dispose();
    this.scene.remove(this.axisYLine);
    this.axisYLine.geometry.dispose();
    this.axisYMaterial.dispose();
    this.scene.remove(this.borderLine);
    this.borderLine.geometry.dispose();
    this.borderMaterial.dispose();
    this.scene.remove(this.canvasBorderLine);
    this.canvasBorderLine.geometry.dispose();
    this.canvasBorderMaterial.dispose();
    for (const line of this.symmetryLines) {
      this.scene.remove(line);
      line.geometry.dispose();
      line.material.dispose();
    }
    this.symmetrySvg.remove();
    this.scene.remove(this.gridPlane);
    this.gridMaterial.dispose();
    this.resizeObserver.disconnect();
    this.lineAnchor = null;
    this.lastMouseClient = null;
    this.stabilizerPos = null;
    this.stabilizerTarget = null;
    this.previewTip.remove();
    this.previewStabilizer.remove();
    this.previewSvg.remove();
    for (const layer of this.layers) {
      this.scene.remove(layer.plane);
      layer.material.dispose();
      layer.texture.dispose();
    }
    this.layers = [];
    this.scene.remove(this.gridPlane);
    this.gridMaterial.dispose();
    this.scene.remove(this.backgroundPlane);
    this.backgroundMaterial.dispose();
    this.sharedGeometry.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private attachEvents(): void {
    const canvas = this.renderer.domElement;
    canvas.addEventListener("pointerdown", (event: PointerEvent) => {
      // The canvas is not focusable, so painting with the mouse never moves
      // focus away from the last touched panel control — and a focused
      // number/text input would then swallow the next Ctrl+Z (native field
      // undo instead of canvas undo). Starting canvas work means text entry
      // is done, so release form-control focus here. Focus inside shadow DOM
      // reports the host as document.activeElement, so pierce the canvas's
      // own root as well. Content-editable text (text-editor dialog) is
      // modal and unreachable behind the canvas, so it is left alone.
      const focusCandidates: Array<Element | null> = [document.activeElement];
      const canvasRoot = canvas.getRootNode();
      if (canvasRoot instanceof ShadowRoot) {
        focusCandidates.push(canvasRoot.activeElement);
      }
      for (const candidate of focusCandidates) {
        if (
          candidate instanceof HTMLInputElement ||
          candidate instanceof HTMLTextAreaElement ||
          candidate instanceof HTMLSelectElement ||
          candidate instanceof HTMLButtonElement
        ) {
          candidate.blur();
          break;
        }
      }
      if (this.tool === "flycam") {
        // Every mouse button/gesture belongs to the fly camera: left-drag
        // looks around, everything else is swallowed.
        if (this.denyEditsLocked()) {
          return;
        }
        if (event.button !== 0) {
          return;
        }
        const layer = this.activeLayer();
        if (layer === null || this.getCellModel3dId(layer.id, this.currentFrame) === null || !this.enterFlycam()) {
          this.onNotice?.("model3d-needs-cell");
          return;
        }
        this.flyLookDrag = { x: event.clientX, y: event.clientY };
        canvas.setPointerCapture(event.pointerId);
        return;
      }
      if (this.tool === "pan" && (event.button === 0 || event.button === 1 || event.button === 2)) {
        // The pan tool pans with any mouse button and ignores every
        // modifier (Ctrl/Alt/Shift/Super) and the space bar: it always wins
        // over paint/zoom/rotate gestures and the color-picker shortcut.
        event.preventDefault();
        this.panning = true;
        canvas.setPointerCapture(event.pointerId);
        return;
      }
      if (
        this.tool === "rotatecanvas" &&
        (event.button === 0 || event.button === 1 || event.button === 2) &&
        !(this.spaceDown && this.gestureModifiersSatisfied("view-pan", event))
      ) {
        // The rotate-canvas tool turns the canvas view with any mouse
        // button, like Shift+Space+left-drag, ignoring every modifier —
        // except the space bar: Space+drag pans like with every other tool.
        const angle = this.pointerAngle(event.clientX, event.clientY);
        if (angle === null) {
          return;
        }
        event.preventDefault();
        this.rotating = true;
        this.lastPointerAngle = angle;
        canvas.setPointerCapture(event.pointerId);
        return;
      }
      if (event.button === 1 && this.tool === "loupe" && !(this.spaceDown && this.gestureModifiersSatisfied("view-pan", event))) {
        // The loupe zooms with every mouse button; Space+drag pans like
        // with every other tool.
        event.preventDefault();
        this.loupeZooming = true;
        this.loupeAnchor = { x: event.clientX, y: event.clientY };
        canvas.setPointerCapture(event.pointerId);
        return;
      }
      if (event.button === 1 && this.tool === "transform") {
        event.preventDefault();
        if (this.denyEditsLocked()) {
          return;
        }
        if (this.gestureModifiersSatisfied("view-loupe-reset", event)) {
          // Alt+middle-click resets the transform (keyboard part configurable).
          const layer = this.activeLayer();
          if (layer !== null) {
            this.resetLayerTransform(layer.id);
          }
        } else {
          // Middle click with the non-destructive cell transform tool flips the active layer.
          const layer = this.activeLayer();
          if (layer !== null) {
            if (event.shiftKey) {
              this.setLayerTransform(layer.id, { flipY: !layer.transform.flipY });
            } else {
              this.setLayerTransform(layer.id, { flipX: !layer.transform.flipX });
            }
          }
        }
        return;
      }
      if (event.button === 0 && this.gestureModifiersSatisfied("view-loupe-zoom", event)) {
        // Ctrl+Space+left-drag zooms like the loupe (keyboard part configurable).
        this.loupeZooming = true;
        this.loupeAnchor = { x: event.clientX, y: event.clientY };
        canvas.setPointerCapture(event.pointerId);
        return;
      }
      if (event.button === 0 && this.gestureModifiersSatisfied("view-loupe-rotate", event)) {
        // Shift+Space+left-drag rotates like the loupe (keyboard part configurable).
        const angle = this.pointerAngle(event.clientX, event.clientY);
        if (angle === null) {
          return;
        }
        this.rotating = true;
        this.lastPointerAngle = angle;
        canvas.setPointerCapture(event.pointerId);
        return;
      }
      if (event.button === 1 || (this.spaceDown && this.gestureModifiersSatisfied("view-pan", event))) {
        this.panning = true;
        canvas.setPointerCapture(event.pointerId);
        return;
      }
      if (event.button === 2 && this.tool === "loupe" && !(this.spaceDown && this.gestureModifiersSatisfied("view-pan", event))) {
        // The loupe zooms with every mouse button; Space+drag pans like
        // with every other tool.
        this.loupeZooming = true;
        this.loupeAnchor = { x: event.clientX, y: event.clientY };
        canvas.setPointerCapture(event.pointerId);
        return;
      }
      // (The loupe used to rotate here; it now zooms with every button,
      // handled above. The view-loupe-rotate-drag shortcut id stays
      // registered so saved remaps keep loading.)
      if (event.button === 2 && this.tool === "transform") {
        if (this.denyEditsLocked()) {
          return;
        }
        const angle = this.layerPointerAngle(event.clientX, event.clientY);
        if (angle === null) {
          return;
        }
        this.transformRotating = true;
        this.transformLastAngle = angle;
        canvas.setPointerCapture(event.pointerId);
        this.beginTransformHistorySession();
        return;
      }
      if (event.button === 2 && this.tool === "polylasso") {
        // Right-click commits the polygon selection (needs 3+ points).
        if (this.denyEditsLocked()) {
          return;
        }
        this.commitPolyLasso(event);
        return;
      }
      const isRightButton = (event.button as number) === 2;
      if (event.button !== 0 && !(isRightButton && (this.tool === "tilebrush" || this.tool === "modeltransform"))) {
        if (
          isRightButton &&
          this.tool !== "polylasso" &&
          this.tool !== "polygon" &&
          this.tool !== "loupe" &&
          this.tool !== "transform"
        ) {
          // Right-click opens the paint color picker for every tool that
          // does not consume the right button itself.
          this.onOpenColorPicker?.(event.clientX, event.clientY);
        }
        return;
      }
      if (
        event.button === 0 &&
        (this.tool === "brush" || this.tool === "line" || this.tool === "curve" || this.tool === "shading" || this.tool === "blur" || this.tool === "clone" || this.tool === "recolor" || this.tool === "jumble" || this.tool === "rectangle" || this.tool === "ellipseShape" || this.tool === "polygon") &&
        this.gestureModifiersSatisfied("view-live-resize", event)
      ) {
        // Shift+Left-drag resizes the active paint tool's brush size from
        // horizontal movement only; no painting starts. (Pointer lock was
        // tried here but the canvas lives in shadow DOM: the lock lands on
        // the host element, starving canvas listeners and breaking pointer
        // capture. Absolute positioning stays.)
        // Line, curve, shading, blur, clone, recolor, jumble and shapes paint with the brush engine, so they resize the
        // brush size just like the brush tool.
        const startSize = this.brushSize;
        this.sizeDrag = { tool: this.tool, startClientX: event.clientX, startSize };
        canvas.setPointerCapture(event.pointerId);
        return;
      }
      // Playback edit lock: left-button canvas work mutates (paint, select,
      // transform, crop/grow, tile, model) except through the view tools
      // (loupe, pan, rotate-canvas) and the eyedropper. View gestures above
      // already returned, so anything reaching here would change the project.
      if (
        event.button === 0 &&
        this.denyEditsLocked() &&
        this.tool !== "loupe" &&
        this.tool !== "pan" &&
        this.tool !== "rotatecanvas" &&
        this.tool !== "eyedropper"
      ) {
        return;
      }
      if (this.tool === "transform") {
        // Anchors first (resize/rotate/skew/flip/reset); anywhere else
        // left-drag moves the active layer, as before.
        const layer = this.activeLayer();
        if (layer === null) {
          return;
        }
        if (this.denyEditIfLayerNotEditable(layer.id)) {
          return;
        }
        const hit = this.layerHitTest(event.clientX, event.clientY);
        if (hit !== null && this.beginLayerGesture(hit, event)) {
          this.lastMouseClient = { x: event.clientX, y: event.clientY };
          canvas.setPointerCapture(event.pointerId);
          this.updatePreviews();
          return;
        }
        this.transforming = true;
        this.transformStart = {
          clientX: event.clientX,
          clientY: event.clientY,
          x: layer.transform.x,
          y: layer.transform.y,
        };
        canvas.setPointerCapture(event.pointerId);
        this.beginTransformHistorySession();
        return;
      }
      if (this.tool === "transform3d" || this.tool === "destransform3d") {
        // Rotation-only gizmo tools. The destructive variant auto-selects
        // the whole current-cell texture when nothing is floating yet.
        if (this.tool === "destransform3d") {
          const floating = this.floating;
          if (floating === null || !floating.active) {
            const layer = this.activeLayer();
            if (layer === null) {
              return;
            }
            if (this.toImagePixel(event.clientX, event.clientY) === null) {
              return;
            }
            if (!this.cutAllToFloating()) {
              return;
            }
          }
        } else if (this.activeLayer() === null) {
          return;
        }
        const hit = this.rot3DHitTest(event.clientX, event.clientY);
        if (hit !== null && this.beginRot3DGesture(hit, event)) {
          this.lastMouseClient = { x: event.clientX, y: event.clientY };
          canvas.setPointerCapture(event.pointerId);
          this.updatePreviews();
        }
        // Clicks outside the gizmo are ignored so work is never baked.
        return;
      }
      if (this.tool === "loupe") {
        // Left-drag with the loupe tool zooms: up zooms in, down zooms out.
        this.loupeZooming = true;
        this.loupeAnchor = { x: event.clientX, y: event.clientY };
        canvas.setPointerCapture(event.pointerId);
        return;
      }
      if (this.tool === "bucket") {
        // Single click with the bucket tool fills the contiguous same-color region.
        const layer = this.activeLayer();
        if (layer === null) {
          return;
        }
        if (this.denyPaintOnDerived()) {
          return;
        }

        const ensured = this.ensureCellContent(layer.id, this.currentFrame);
        if (ensured === null) {
          return;
        }
        this.syncLayerRender(layer);
        this.refreshLayerStacking();
        const pixel = this.toImagePixel(event.clientX, event.clientY);
        if (pixel === null) {
          return;
        }
        this.bucketFillAt(pixel.x, pixel.y);
        return;
      }
      if (this.tool === "eyedropper") {
        // Single click copies the clicked pixel color into the paint color.
        this.pickColorAt(event.clientX, event.clientY);
        return;
      }
      if (this.tool === "rectselect") {
        // A plain grab on a pending-selection handle resizes the mask
        // instead of starting a new rectangle; modifiers always start a
        // new rectangle for boolean combines.
        if (!event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
          const resizeId = this.hitPendingResizeHandle(event.clientX, event.clientY);
          if (resizeId !== null) {
            this.beginPendingResizeDrag(event, resizeId);
            this.lastMouseClient = { x: event.clientX, y: event.clientY };
            canvas.setPointerCapture(event.pointerId);
            this.updatePreviews();
            return;
          }
        }
        // Drag marks a rectangle; releasing selects it as a floating texture.
        const layer = this.activeLayer();
        if (layer === null) {
          return;
        }
        if (this.denyPaintOnDerived()) {
          return;
        }
        // Float mapping (no rendered-texture requirement): selecting an
        // empty or textureless cell must work; the texture materializes
        // on release if needed. Drags may start outside the texture so
        // edges and corners stay easy to select; the commit clamps to the
        // valid area.
        const cursor = this.clientToLayerImageFloat(event.clientX, event.clientY);
        if (cursor === null) {
          return;
        }
        const pixel = { x: Math.floor(cursor.x), y: Math.floor(cursor.y) };
        this.rectDrag = { x0: pixel.x, y0: pixel.y, x1: pixel.x, y1: pixel.y };
        this.lastMouseClient = { x: event.clientX, y: event.clientY };
        canvas.setPointerCapture(event.pointerId);
        this.updatePreviews();
        return;
      }
      if (this.tool === "ellipse") {
        if (!event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
          const resizeId = this.hitPendingResizeHandle(event.clientX, event.clientY);
          if (resizeId !== null) {
            this.beginPendingResizeDrag(event, resizeId);
            this.lastMouseClient = { x: event.clientX, y: event.clientY };
            canvas.setPointerCapture(event.pointerId);
            this.updatePreviews();
            return;
          }
        }
        // Drag marks an ellipse; releasing selects it as a floating texture.
        const layer = this.activeLayer();
        if (layer === null) {
          return;
        }
        if (this.denyPaintOnDerived()) {
          return;
        }
        // Same float mapping as rectselect: empty/textureless cells select.
        const cursor = this.clientToLayerImageFloat(event.clientX, event.clientY);
        if (cursor === null) {
          return;
        }
        const pixel = { x: Math.floor(cursor.x), y: Math.floor(cursor.y) };
        if (pixel.x < 0 || pixel.y < 0 || pixel.x >= layer.width || pixel.y >= layer.height) {
          return;
        }
        this.ellipseDrag = { x0: pixel.x, y0: pixel.y, x1: pixel.x, y1: pixel.y };
        this.lastMouseClient = { x: event.clientX, y: event.clientY };
        canvas.setPointerCapture(event.pointerId);
        this.updatePreviews();
        return;
      }
      if (this.tool === "lasso") {
        // Freehand path; releasing closes and fills it as a floating texture.
        const layer = this.activeLayer();
        if (layer === null) {
          return;
        }
        if (this.denyPaintOnDerived()) {
          return;
        }
        const start = this.clientToLayerImageFloat(event.clientX, event.clientY);
        if (start === null) {
          return;
        }
        this.lassoPath = [{ x: start.x, y: start.y }];
        this.lastMouseClient = { x: event.clientX, y: event.clientY };
        canvas.setPointerCapture(event.pointerId);
        this.updatePreviews();
        return;
      }
      if (this.tool === "polylasso") {
        // Click appends polygon vertices; Enter/Right-click commits.
        if (event.button !== 0) {
          return;
        }
        const layer = this.activeLayer();
        if (layer === null) {
          return;
        }
        if (this.denyPaintOnDerived()) {
          return;
        }
        const point = this.clientToLayerImageFloat(event.clientX, event.clientY);
        if (point === null) {
          return;
        }
        const path = this.polyLassoPath ?? [];
        const last = path[path.length - 1];
        if (last === undefined || Math.abs(point.x - last.x) + Math.abs(point.y - last.y) > 1e-9) {
          path.push({ x: point.x, y: point.y });
        }
        this.polyLassoPath = path;
        this.lastMouseClient = { x: event.clientX, y: event.clientY };
        canvas.setPointerCapture(event.pointerId);
        this.updatePreviews();
        return;
      }
      if (this.tool === "colorselect") {
        // Click cuts similar colors (contiguous flood or global match).
        if (!this.pickColorSelection(event)) {
          this.lastMouseClient = { x: event.clientX, y: event.clientY };
          this.updatePreviews();
        }
        return;
      }
      if (this.tool === "text") {
        if (event.button !== 0) {
          return;
        }
        const layer = this.activeLayer();
        if (layer === null) {
          return;
        }
        if (this.denyEditIfLayerNotEditable(layer.id)) {
          return;
        }
        const created = this.ensureTextContent(layer.id, this.currentFrame);
        this.lastMouseClient = { x: event.clientX, y: event.clientY };
        if (created !== null) {
          this.onTextEditRequested?.({
            layerId: layer.id,
            frame: this.currentFrame,
            contentId: created.contentId,
            textId: created.textId,
          });
        }
        this.updatePreviews();
        return;
      }
      if (this.tool === "modeltransform") {
        // Left-drag orbits the model, right-drag pans it. Requires a 3D
        // model in the active cell; other buttons are ignored.
        if (this.denyEditsLocked()) {
          return;
        }
        if (event.button !== 0 && event.button !== 2) {
          return;
        }
        const layer = this.activeLayer();
        if (layer === null) {
          return;
        }
        if (this.denyEditIfLayerNotEditable(layer.id)) {
          return;
        }
        if (this.getCellModel3dId(layer.id, this.currentFrame) === null) {
          this.onNotice?.("model3d-needs-cell");
          return;
        }
        if (!this.startModelOrbit()) {
          this.onNotice?.("model3d-needs-cell");
          return;
        }
        this.modelDrag = { button: event.button === 2 ? 2 : 0, x: event.clientX, y: event.clientY };
        this.lastMouseClient = { x: event.clientX, y: event.clientY };
        canvas.setPointerCapture(event.pointerId);
        this.updatePreviews();
        return;
      }
      if (
        this.tool === "rectangle" ||
        this.tool === "ellipseShape" ||
        this.tool === "gradient"
      ) {
        // Drag defines the box (or gradient axis); release commits.
        if (event.button !== 0) {
          return;
        }
        const layer = this.activeLayer();
        if (layer === null) {
          return;
        }
        if (this.denyPaintOnDerived()) {
          return;
        }
        const start = this.clientToLayerImageFloat(event.clientX, event.clientY);
        if (start === null) {
          return;
        }
        this.shapeDrag = {
          tool: this.tool,
          x0: start.x,
          y0: start.y,
          x1: start.x,
          y1: start.y,
        };
        this.lastMouseClient = { x: event.clientX, y: event.clientY };
        canvas.setPointerCapture(event.pointerId);
        this.updatePreviews();
        return;
      }
      if (this.tool === "polygon") {
        // Left-click appends a vertex, right-click commits the closed shape.
        const layer = this.activeLayer();
        if (layer === null) {
          return;
        }
        if (this.denyPaintOnDerived()) {
          return;
        }
        const point = this.clientToLayerImageFloat(event.clientX, event.clientY);
        if (point === null) {
          return;
        }
        if ((event.button as number) === 2) {
          if (this.shapePolygon !== null && this.shapePolygon.length >= 2) {
            const finished = this.shapePolygon;
            this.shapePolygon = null;
            this.lastMouseClient = { x: event.clientX, y: event.clientY };
            this.commitShapePolygon(finished);
          }
          this.updatePreviews();
          return;
        }
        if (event.button !== 0) {
          return;
        }
        if (this.shapePolygon === null) {
          this.shapePolygon = [];
        }
        this.shapePolygon.push({ x: point.x, y: point.y });
        this.lastMouseClient = { x: event.clientX, y: event.clientY };
        canvas.setPointerCapture(event.pointerId);
        this.updatePreviews();
        return;
      }
      if (this.tool === "clone" && event.altKey) {
        // Alt+click sets the clone source (works from the brush freehand path).
        const layer = this.activeLayer();
        if (layer === null) {
          return;
        }
        if (this.denyPaintOnDerived()) {
          return;
        }
        const source = this.toImagePixel(event.clientX, event.clientY);
        if (source === null) {
          return;
        }
        this.cloneSource = { layerId: layer.id, x: source.x, y: source.y };
        this.lastMouseClient = { x: event.clientX, y: event.clientY };
        this.updatePreviews();
        this.onLayersChanged?.();
        return;
      }
      if (this.tool === "crop") {
        // Left-drag selects the crop box; release crops the cell texture.
        if (event.button !== 0) {
          return;
        }
        const layer = this.activeLayer();
        if (layer === null) {
          return;
        }
        if (this.denyPaintOnDerived()) {
          return;
        }
        const start = this.clientToLayerImageFloat(event.clientX, event.clientY);
        if (start === null) {
          return;
        }
        this.cropDrag = { x0: start.x, y0: start.y, x1: start.x, y1: start.y };
        this.lastMouseClient = { x: event.clientX, y: event.clientY };
        canvas.setPointerCapture(event.pointerId);
        this.updatePreviews();
        return;
      }
      if (this.tool === "growcrop") {
        // Drag borders to resize the box; draw anywhere else for a new box.
        if (event.button !== 0) {
          return;
        }
        const layer = this.activeLayer();
        if (layer === null) {
          return;
        }
        if (this.denyPaintOnDerived()) {
          return;
        }
        const start = this.clientToLayerImageFloat(event.clientX, event.clientY);
        if (start === null) {
          return;
        }
        const box = this.growBox;
        const edge = box === null ? null : this.hitGrowBox(event.clientX, event.clientY);
        if (edge !== null && box !== null) {
          this.growDrag = { edge, orig: { ...box } };
        } else {
          this.growDrag = {
            edge: "new",
            orig: box === null ? null : { ...box },
          };
          this.growBox = { x0: start.x, y0: start.y, x1: start.x, y1: start.y };
          this.growHoverCursor = "";
          canvas.style.cursor = "";
        }
        this.lastMouseClient = { x: event.clientX, y: event.clientY };
        canvas.setPointerCapture(event.pointerId);
        this.updatePreviews();
        return;
      }
      if (this.tool === "regions") {
        // Drag edges to resize a region, inside to move it, elsewhere to
        // draw a new region on the current frame.
        if (event.button !== 0) {
          return;
        }
        if (this.denyEditsLocked()) {
          this.onNotice?.("edits-locked");
          return;
        }
        const hit = this.hitRegion(event.clientX, event.clientY);
        if (hit !== null) {
          const region = this.regions.get(hit.id);
          if (region === undefined) {
            return;
          }
          const point = this.frameImagePoint(event.clientX, event.clientY);
          if (point === null) {
            return;
          }
          this.regionGesture = {
            id: hit.id,
            edge: hit.edge,
            orig: { ...region },
            downX: point.x,
            downY: point.y,
          };
        } else {
          const start = this.clientToProject(event.clientX, event.clientY);
          if (start === null) {
            return;
          }
          this.regionDraw = {
            frame: this.currentFrame,
            x0: start.x + this.imageWidth / 2,
            y0: start.y + this.imageHeight / 2,
            x1: start.x + this.imageWidth / 2,
            y1: start.y + this.imageHeight / 2,
          };
        }
        this.lastMouseClient = { x: event.clientX, y: event.clientY };
        canvas.setPointerCapture(event.pointerId);
        this.updatePreviews();
        return;
      }
      if (this.tool === "assistants") {
        // Drag a handle to move it, drag a guide to move the whole
        // assistant, elsewhere to draw a new one of the selected kind.
        if (event.button !== 0) {
          return;
        }
        if (this.denyEditsLocked()) {
          this.onNotice?.("edits-locked");
          return;
        }
        const hit = this.hitAssistant(event.clientX, event.clientY);
        if (hit !== null) {
          const assistant = this.assistants.get(hit.id);
          if (assistant === undefined) {
            return;
          }
          const project = this.clientToProject(event.clientX, event.clientY);
          if (project === null) {
            return;
          }
          this.activeAssistantId = hit.id;
          this.assistantGesture = {
            id: hit.id,
            handle: hit.handle,
            orig: {
              ...assistant,
              handles: assistant.handles.map((handle) => ({ ...handle })),
              options: { ...assistant.options },
            },
            beforeAll: this.snapshotAssistants(),
            downX: project.x,
            downY: project.y,
          };
        } else {
          const start = this.clientToProject(event.clientX, event.clientY);
          if (start === null) {
            return;
          }
          this.activeAssistantId = null;
          this.assistantDraw = { type: this.assistantType, x0: start.x, y0: start.y, x1: start.x, y1: start.y };
        }
        this.lastMouseClient = { x: event.clientX, y: event.clientY };
        canvas.setPointerCapture(event.pointerId);
        this.updatePreviews();
        return;
      }
      if (this.tool === "tilebrush") {
        // Left button paints (drag stamps every traversed slot), right
        // button erases. Shift+click replays the last stamped cell as a
        // tile line; Ctrl+Shift+click replays it as a filled rectangle.
        if (this.denyEditsLocked()) {
          return;
        }
        const pressed: 0 | 2 = (event.button as number) === 2 ? 2 : 0;
        if (pressed !== 0 && pressed !== 2) {
          return;
        }
        const layer = this.activeLayer();
        if (layer === null) {
          return;
        }
        this.lastMouseClient = { x: event.clientX, y: event.clientY };
        this.tileModShift = event.shiftKey;
        this.tileModCtrl = event.ctrlKey || event.metaKey;
        if (pressed === 0 && event.shiftKey) {
          const mode: "line" | "rect" = event.ctrlKey || event.metaKey ? "rect" : "line";
          if (this.commitTileLineRect(event.clientX, event.clientY, mode)) {
            return;
          }
        }
        const outcome = this.beginTileStroke(event.clientX, event.clientY, pressed);
        if (outcome !== null) {
          this.onTileBrushOutcome?.(outcome);
        } else {
          canvas.setPointerCapture(event.pointerId);
        }
        this.updatePreviews();
        return;
      }
      if (this.tool === "line") {
        // Chained polyline: the first click arms the start, every next
        // click paints the previous segment and arms a new one. Esc or
        // Return ends the chain (each segment already committed its own
        // undo entry, so ending never discards paint).
        const layer = this.activeLayer();
        if (layer === null) {
          return;
        }
        if (this.denyPaintOnDerived()) {
          return;
        }

        const ensured = this.ensureCellContent(layer.id, this.currentFrame);
        if (ensured === null) {
          return;
        }
        this.syncLayerRender(layer);
        this.refreshLayerStacking();
        const pixel = this.wrapMode === "off" ? this.toImagePixel(event.clientX, event.clientY) : this.toPaintPixel(event.clientX, event.clientY);
        if (pixel === null) {
          return;
        }
        if (this.lineAnchor === null) {
          this.lineAnchor = { x: pixel.x, y: pixel.y, clientX: event.clientX, clientY: event.clientY };
          this.lastMouseClient = { x: event.clientX, y: event.clientY };
          this.onLineArmed?.();
          this.updatePreviews();
          return;
        }
        this.commitLineTo(pixel.x, pixel.y, this.pointerStrokePressure(event), event.clientX, event.clientY);
        return;
      }
      if (this.tool === "curve") {
        const layer = this.activeLayer();
        if (layer === null) {
          return;
        }
        if (this.curvePhase === "awaitC2") {
          const control = this.clientToLayerImageFloat(event.clientX, event.clientY);
          if (control === null) {
            return;
          }
          this.lastMouseClient = { x: event.clientX, y: event.clientY };
          const ensured = this.ensureCellContent(layer.id, this.currentFrame);
          if (ensured === null) {
            return;
          }
          this.syncLayerRender(layer);
          this.refreshLayerStacking();
          this.commitCurveTo(control.x, control.y, this.pointerStrokePressure(event));
          return;
        }
        if (this.curvePhase === "awaitC1") {
          const control = this.clientToLayerImageFloat(event.clientX, event.clientY);
          if (control === null) {
            return;
          }
          this.curveC1 = { x: control.x, y: control.y, clientX: event.clientX, clientY: event.clientY };
          this.lastMouseClient = { x: event.clientX, y: event.clientY };
          this.curvePhase = "awaitC2";
          this.updatePreviews();
          return;
        }
        if (this.curvePhase === "idle") {
          if (this.denyPaintOnDerived()) {
            return;
          }
          const ensured = this.ensureCellContent(layer.id, this.currentFrame);
          if (ensured === null) {
            return;
          }
          this.syncLayerRender(layer);
          this.refreshLayerStacking();
          const pixel = this.wrapMode === "off" ? this.toImagePixel(event.clientX, event.clientY) : this.toPaintPixel(event.clientX, event.clientY);
          if (pixel === null) {
            return;
          }
          this.curveP0 = { x: pixel.x, y: pixel.y, clientX: event.clientX, clientY: event.clientY };
          this.curveDragCurrent = { x: pixel.x, y: pixel.y, clientX: event.clientX, clientY: event.clientY };
          this.curveP3 = null;
          this.curveC1 = null;
          this.curvePhase = "dragging";
          this.lastMouseClient = { x: event.clientX, y: event.clientY };
          canvas.setPointerCapture(event.pointerId);
          this.updatePreviews();
          return;
        }
        return;
      }
      if (this.tool === "destransform") {
        const floating = this.floating;
        if (floating !== null && floating.active) {
          // Anchors first, then the selection body for moves; clicks
          // anywhere else are ignored so work is never baked accidentally.
          if (this.floatingHomeVisible()) {
            const hit = this.selectionHitTest(event.clientX, event.clientY);
            if (hit !== null && this.beginSelectionGesture(hit, event)) {
              this.lastMouseClient = { x: event.clientX, y: event.clientY };
              canvas.setPointerCapture(event.pointerId);
              this.updatePreviews();
              return;
            }
            if (hit === null) {
              const local = this.clientToSelectionLocal(event.clientX, event.clientY);
              const cursor = this.clientToLayerImageFloat(event.clientX, event.clientY);
              if (
                local !== null &&
                cursor !== null &&
                local.x >= 0 &&
                local.x <= floating.width &&
                local.y >= 0 &&
                local.y <= floating.height
              ) {
                // Moving needs the pixels: cut the pending hole first.
                if (!this.materializeFloatingCut()) {
                  return;
                }
                this.moveDrag = { grabDX: cursor.x - floating.cx, grabDY: cursor.y - floating.cy };
                this.beginFloatingTransformHistorySession();
                this.lastMouseClient = { x: event.clientX, y: event.clientY };
                canvas.setPointerCapture(event.pointerId);
                this.updatePreviews();
              }
            }
          }
          return;
        }
        // Nothing selected: select the whole current-cell texture first,
        // exactly like a full-canvas rectangular selection, then move it.
        const layer = this.activeLayer();
        if (layer === null) {
          return;
        }
        if (this.denyPaintOnDerived()) {
          return;
        }
        const cursor = this.clientToLayerImageFloat(event.clientX, event.clientY);
        if (cursor === null) {
          return;
        }
        // In-bounds gate (what toImagePixel enforced): no accidental
        // activation outside the layer box; empty cells materialize below.
        if (cursor.x < 0 || cursor.y < 0 || cursor.x >= layer.width || cursor.y >= layer.height) {
          return;
        }
        if (!this.cutAllToFloating()) {
          return;
        }
        const current = this.floating;
        if (current === null) {
          return;
        }
        this.moveDrag = { grabDX: cursor.x - current.cx, grabDY: cursor.y - current.cy };
        this.beginFloatingTransformHistorySession();
        this.lastMouseClient = { x: event.clientX, y: event.clientY };
        canvas.setPointerCapture(event.pointerId);
        this.updatePreviews();
        return;
      }
      const layer = this.activeLayer();
      if (layer === null) {
        return;
      }
      if (this.denyPaintOnDerived()) {
        return;
      }
      const ensured = this.ensureCellContent(layer.id, this.currentFrame);
      if (ensured === null) {
        return;
      }
      this.syncLayerRender(layer);
      this.refreshLayerStacking();
      this.lastMouseClient = { x: event.clientX, y: event.clientY };
      if (this.isStabilizing()) {
        // The stabilizer works on unbounded float positions, so the stroke
        // can start outside the texture (painting resumes on entry).
        const floatPos = this.clientToLayerImageFloat(event.clientX, event.clientY);
        if (floatPos === null) {
          return;
        }
        const tex = ensured.texture;
        this.drawing = true;
        canvas.setPointerCapture(event.pointerId);
        this.lastPixel = null;
        this.stabilizerPos = { x: floatPos.x, y: floatPos.y };
        this.stabilizerTarget = { x: floatPos.x, y: floatPos.y };
        this.strokeBase = tex.buffer.slice();
        this.strokeLayerId = tex.id;
        if (!this.accumulate || this.shadeModeActive()) {
          this.strokeMask = new Uint8Array(tex.width * tex.height);
        }
        this.resetBrushPixelPerfect();
        this.resetPaintStroke();
        this.strokePressure = this.pointerStrokePressure(event);
        this.trackStrokeMotion(event, { x: this.stabilizerPos.x, y: this.stabilizerPos.y });
        this.airbrushAt = { x: this.stabilizerPos.x, y: this.stabilizerPos.y };
        this.startAirbrush();
        if (this.tool === "clone") {
          this.retouchStart = { x: this.stabilizerPos.x, y: this.stabilizerPos.y };
        }
        this.paintStabilizedSegment(tex, layer.lockedChannels, this.stabilizerPos, this.stabilizerPos);
        this.scheduleStrokeRender(tex.id);
        this.onPixelsChanged();
        this.onLayersChanged?.();
        this.emitStats();
        this.updatePreviews();
        return;
      }
      const pixel = this.toStrokePixel(event.clientX, event.clientY);
      if (pixel === null) {
        return;
      }
      const tex = ensured.texture;
      this.drawing = true;
      canvas.setPointerCapture(event.pointerId);
      this.lastPixel = pixel;
      this.strokeBase = tex.buffer.slice();
      this.strokeLayerId = tex.id;
      if (!this.accumulate || this.shadeModeActive()) {
        this.strokeMask = new Uint8Array(tex.width * tex.height);
      }
      this.resetBrushPixelPerfect();
      this.resetPaintStroke();
      this.strokePressure = this.pointerStrokePressure(event);
      this.trackStrokeMotion(event, { x: pixel.x, y: pixel.y });
      this.airbrushAt = { x: pixel.x, y: pixel.y };
      this.startAirbrush();
      if (this.tool === "clone") {
        this.retouchStart = { x: pixel.x, y: pixel.y };
      }
      this.paintBrushLine(tex, layer.lockedChannels, pixel.x, pixel.y, pixel.x, pixel.y);
      this.scheduleStrokeRender(tex.id);
      this.onPixelsChanged();
      this.onLayersChanged?.();
      this.emitStats();
    });
    canvas.addEventListener("pointermove", (event: PointerEvent) => {
      // Hover feedback for the pending-selection resize border: no buttons,
      // plain pointer, matching the drag the press would start.
      if (
        event.buttons === 0 &&
        !event.shiftKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        (this.tool === "rectselect" || this.tool === "ellipse")
      ) {
        const hovered = this.hitPendingResizeHandle(event.clientX, event.clientY);
        const cursor = hovered === null ? "" : this.pendingResizeCursor(hovered);
        if (cursor !== this.pendingHoverCursor) {
          this.pendingHoverCursor = cursor;
          canvas.style.cursor = cursor;
        }
      } else if (this.pendingHoverCursor !== "") {
        this.pendingHoverCursor = "";
        canvas.style.cursor = "";
      }
      if (
        event.buttons === 0 &&
        !event.shiftKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        this.tool === "growcrop" &&
        this.growDrag === null
      ) {
        const hovered = this.growBox === null ? null : this.hitGrowBox(event.clientX, event.clientY);
        const cursor = hovered === null ? "" : this.growBoxCursor(hovered);
        if (cursor !== this.growHoverCursor) {
          this.growHoverCursor = cursor;
          canvas.style.cursor = cursor;
        }
      } else if (this.growHoverCursor !== "") {
        this.growHoverCursor = "";
        canvas.style.cursor = "";
      }
      if (
        event.buttons === 0 &&
        !event.shiftKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        this.tool === "regions" &&
        this.regionDraw === null &&
        this.regionGesture === null
      ) {
        const hovered = this.hitRegion(event.clientX, event.clientY);
        const cursor = hovered === null ? "" : this.regionEdgeCursor(hovered.edge);
        if (cursor !== this.regionHoverCursor) {
          this.regionHoverCursor = cursor;
          canvas.style.cursor = cursor;
        }
      } else if (this.regionHoverCursor !== "") {
        this.regionHoverCursor = "";
        canvas.style.cursor = "";
      }
      const usePaintMapping =
        this.wrapMode !== "off" &&
        (this.tool === "brush" || this.tool === "line" || this.tool === "curve" || this.tool === "bucket" || this.tool === "shading" || this.tool === "blur" || this.tool === "clone" || this.tool === "recolor" || this.tool === "jumble");
      const pixel = usePaintMapping
        ? this.toPaintPixel(event.clientX, event.clientY)
        : this.toImagePixel(event.clientX, event.clientY);
      this.cursor = pixel;
      this.lastMouseClient = { x: event.clientX, y: event.clientY };
      this.tileModShift = event.shiftKey;
      this.tileModCtrl = event.ctrlKey || event.metaKey;
      if (this.tool === "curve" && this.curvePhase === "dragging" && pixel !== null) {
        this.curveDragCurrent = {
          x: pixel.x,
          y: pixel.y,
          clientX: event.clientX,
          clientY: event.clientY,
        };
      }
      this.updatePreviews();
      if (this.trackballDrag !== null || this.axisDrag !== null) {
        this.updateRot3DGesture(event.clientX, event.clientY);
        return;
      }
      if (this.rot3dCenterTap !== null) {
        const dx = event.clientX - this.rot3dCenterTap.startClientX;
        const dy = event.clientY - this.rot3dCenterTap.startClientY;
        if (dx * dx + dy * dy >= 16) {
          // Dragged: the tap becomes a trackball measured from the down
          // point, so the full drag distance applies.
          const tap = this.rot3dCenterTap;
          this.rot3dCenterTap = null;
          const startX = this.rot3DStartAngle(tap.target, tap.layerId, "x");
          const startY = this.rot3DStartAngle(tap.target, tap.layerId, "y");
          if (startX === null || startY === null) {
            return;
          }
          this.trackballDrag = {
            target: tap.target,
            layerId: tap.layerId,
            startRotationX: startX,
            startRotationY: startY,
            grabClientX: tap.startClientX,
            grabClientY: tap.startClientY,
            radiusPx: tap.radiusPx,
          };
          if (tap.target === "layer") {
            this.beginTransformHistorySession();
          }
          if (tap.target === "floating") {
            this.beginFloatingTransformHistorySession();
          }
          this.updateRot3DGesture(event.clientX, event.clientY);
        }
        return;
      }
      if (this.layerResizeDrag !== null || this.layerRotateDrag !== null || this.layerSkewDrag !== null) {
        this.updateLayerGesture(event.clientX, event.clientY, this.gestureModifiersSatisfied("view-transform-proportional", event));
        return;
      }
      if (this.layerCenterTap !== null) {
        const dx = event.clientX - this.layerCenterTap.startClientX;
        const dy = event.clientY - this.layerCenterTap.startClientY;
        if (dx * dx + dy * dy >= 16) {
          // Dragged: the tap becomes a move measured from the down point,
          // so the full drag distance applies (no threshold segment lost).
          const layer = this.activeLayer();
          if (layer === null || layer.id !== this.layerCenterTap.layerId) {
            this.layerCenterTap = null;
          } else {
            const downX = this.layerCenterTap.startClientX;
            const downY = this.layerCenterTap.startClientY;
            this.layerCenterTap = null;
            this.transforming = true;
            this.transformStart = {
              clientX: downX,
              clientY: downY,
              x: layer.transform.x,
              y: layer.transform.y,
            };
            this.beginTransformHistorySession();
          }
        } else {
          return;
        }
      }
      if (this.layerFlipTap !== null) {
        const dx = event.clientX - this.layerFlipTap.startClientX;
        const dy = event.clientY - this.layerFlipTap.startClientY;
        if (dx * dx + dy * dy >= 16) {
          // Dragged: a flip tap cancels (mirrors only toggle on click).
          this.layerFlipTap = null;
        } else {
          return;
        }
      }
      if (this.transformRotating) {
        const angle = this.layerPointerAngle(event.clientX, event.clientY);
        if (angle !== null && this.transformLastAngle !== null) {
          let delta = angle - this.transformLastAngle;
          if (delta > Math.PI) {
            delta -= Math.PI * 2;
          } else if (delta < -Math.PI) {
            delta += Math.PI * 2;
          }
          const layer = this.activeLayer();
          if (layer !== null) {
            this.setLayerTransform(layer.id, { rotation: layer.transform.rotation + delta });
            this.transformLastAngle = angle;
          }
        }
        return;
      }
      if (this.transforming && this.transformStart !== null) {
        const layer = this.activeLayer();
        if (layer === null) {
          return;
        }
        const cos = Math.cos(this.rotation);
        const sin = Math.sin(this.rotation);
        const dx = event.clientX - this.transformStart.clientX;
        const dy = event.clientY - this.transformStart.clientY;
        const vx = (cos * dx + sin * dy) / this.zoom;
        const vy = (-sin * dx + cos * dy) / this.zoom;
        this.setLayerTransform(layer.id, {
          x: this.transformStart.x + vx / (this.flipX ? -1 : 1),
          y: this.transformStart.y + vy / (this.flipY ? -1 : 1),
        });
        return;
      }
      if (this.rotating) {
        const angle = this.pointerAngle(event.clientX, event.clientY);
        if (angle !== null && this.lastPointerAngle !== null) {
          let delta = angle - this.lastPointerAngle;
          if (delta > Math.PI) {
            delta -= Math.PI * 2;
          } else if (delta < -Math.PI) {
            delta += Math.PI * 2;
          }
          this.setRotation(this.rotation + delta);
          this.lastPointerAngle = angle;
        }
        return;
      }
      if (this.loupeZooming && this.loupeAnchor !== null) {
        // Vertical movement only: up zooms in, down zooms out.
        const amount = -event.movementY;
        if (amount !== 0) {
          this.zoomAtPoint(this.loupeAnchor.x, this.loupeAnchor.y, 1 + amount * 0.004);
        }
        return;
      }
      if (this.panning) {
        this.panX += event.movementX;
        this.panY += event.movementY;
        this.layoutScene();
        this.render();
        this.emitStats();
        return;
      }
      if (this.tileDrag !== null) {
        this.moveTileStroke(event.clientX, event.clientY);
        this.lastMouseClient = { x: event.clientX, y: event.clientY };
        this.updatePreviews();
        return;
      }
      if (this.rectDrag !== null) {
        const target = this.clientToLayerImageFloat(event.clientX, event.clientY);
        if (target !== null) {
          // Alt locks the mark to a perfect square, live per move.
          const end = event.altKey
            ? constrainSquareDrag(this.rectDrag.x0, this.rectDrag.y0, Math.floor(target.x), Math.floor(target.y))
            : { x1: Math.floor(target.x), y1: Math.floor(target.y) };
          this.rectDrag.x1 = end.x1;
          this.rectDrag.y1 = end.y1;
          this.lastMouseClient = { x: event.clientX, y: event.clientY };
          this.updatePreviews();
        }
        return;
      }
      if (this.ellipseDrag !== null) {
        const target = this.clientToLayerImageFloat(event.clientX, event.clientY);
        if (target !== null) {
          // Alt locks the mark to a perfect circle, live per move.
          const end = event.altKey
            ? constrainSquareDrag(this.ellipseDrag.x0, this.ellipseDrag.y0, Math.floor(target.x), Math.floor(target.y))
            : { x1: Math.floor(target.x), y1: Math.floor(target.y) };
          this.ellipseDrag.x1 = end.x1;
          this.ellipseDrag.y1 = end.y1;
          this.lastMouseClient = { x: event.clientX, y: event.clientY };
          this.updatePreviews();
        }
        return;
      }
      if (this.lassoPath !== null) {
        const target = this.clientToLayerImageFloat(event.clientX, event.clientY);
        if (target !== null) {
          const last = this.lassoPath[this.lassoPath.length - 1];
          if (
            last === undefined ||
            Math.abs(target.x - last.x) + Math.abs(target.y - last.y) > 0.5
          ) {
            this.lassoPath.push({ x: target.x, y: target.y });
            this.lastMouseClient = { x: event.clientX, y: event.clientY };
            this.updatePreviews();
          }
        }
        return;
      }
      if (this.resizeDrag !== null || this.rotateDrag !== null || this.skewDrag !== null) {
        this.updateTransformGesture(event.clientX, event.clientY, this.gestureModifiersSatisfied("view-transform-proportional", event));
        return;
      }
      if (this.centerTap !== null) {
        const dx = event.clientX - this.centerTap.startClientX;
        const dy = event.clientY - this.centerTap.startClientY;
        if (dx * dx + dy * dy >= 16) {
          // Dragged: the tap becomes a move starting from the down point.
          this.moveDrag = { grabDX: this.centerTap.grabDX, grabDY: this.centerTap.grabDY };
          this.centerTap = null;
          this.beginFloatingTransformHistorySession();
        } else {
          return;
        }
      }
      if (this.flipTap !== null) {
        const dx = event.clientX - this.flipTap.startClientX;
        const dy = event.clientY - this.flipTap.startClientY;
        if (dx * dx + dy * dy >= 16) {
          // Dragged: a flip tap cancels (mirrors only toggle on click).
          this.flipTap = null;
        } else {
          return;
        }
      }
      if (this.moveDrag !== null) {
        const floating = this.floating;
        if (floating === null || !floating.active || !this.floatingHomeVisible()) {
          this.moveDrag = null;
        } else {
          const target = this.clientToLayerImageFloat(event.clientX, event.clientY);
          if (target !== null) {
            floating.cx = target.x - this.moveDrag.grabDX;
            floating.cy = target.y - this.moveDrag.grabDY;
            this.lastMouseClient = { x: event.clientX, y: event.clientY };
            this.syncFloatingPlane();
            this.render();
            this.updatePreviews();
          }
        }
        return;
      }
      if (this.modelDrag !== null) {
        const drag = this.modelDrag;
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        drag.x = event.clientX;
        drag.y = event.clientY;
        this.lastMouseClient = { x: event.clientX, y: event.clientY };
        if (drag.button === 2) {
          this.panModelOrbit(dx, dy);
        } else if (dx !== 0 || dy !== 0) {
          this.orbitModel(dx, dy);
        }
        return;
      }
      if (this.shapeDrag !== null) {
        const target = this.clientToLayerImageFloat(event.clientX, event.clientY);
        if (target !== null) {
          // Alt locks rectangle/ellipse to a perfect square/circle, live per move.
          const end =
            event.altKey && (this.shapeDrag.tool === "rectangle" || this.shapeDrag.tool === "ellipseShape")
              ? constrainSquareDrag(this.shapeDrag.x0, this.shapeDrag.y0, target.x, target.y)
              : { x1: target.x, y1: target.y };
          this.shapeDrag.x1 = end.x1;
          this.shapeDrag.y1 = end.y1;
          this.lastMouseClient = { x: event.clientX, y: event.clientY };
          this.updatePreviews();
        }
        return;
      }
      if (this.cropDrag !== null) {
        const target = this.clientToLayerImageFloat(event.clientX, event.clientY);
        if (target !== null) {
          // Snap the whole box outward so the preview and the commit agree.
          const snapped = snapCropBox(this.cropDrag.x0, this.cropDrag.y0, target.x, target.y);
          this.cropDrag.x1 = snapped.x1;
          this.cropDrag.y1 = snapped.y1;
          this.cropDrag.x0 = snapped.x0;
          this.cropDrag.y0 = snapped.y0;
          this.lastMouseClient = { x: event.clientX, y: event.clientY };
          this.updatePreviews();
        }
        return;
      }
      if (this.growDrag !== null && this.growBox !== null) {
        const target = this.clientToLayerImageFloat(event.clientX, event.clientY);
        if (target !== null) {
          this.resizeGrowBox(this.growDrag.edge, target.x, target.y);
          this.lastMouseClient = { x: event.clientX, y: event.clientY };
          this.updatePreviews();
        }
        return;
      }
      if (this.regionDraw !== null || this.regionGesture !== null) {
        this.moveRegionGesture(event.clientX, event.clientY);
        return;
      }
      if (this.assistantDraw !== null || this.assistantGesture !== null) {
        this.moveAssistantGesture(event.clientX, event.clientY);
        return;
      }
      if (this.flyLookDrag !== null) {
        const drag = this.flyLookDrag;
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        drag.x = event.clientX;
        drag.y = event.clientY;
        this.lastMouseClient = { x: event.clientX, y: event.clientY };
        if (dx !== 0 || dy !== 0) {
          this.flyLook(dx, dy);
        }
        return;
      }
      if (this.sizeDrag !== null) {
        // Horizontal movement only: right grows, left shrinks, vertical is ignored.
        const size = clampBrushSizeFloat(
          this.sizeDrag.startSize + (event.clientX - this.sizeDrag.startClientX) / GNUMARUS_SIZE_DRAG_PX_PER_UNIT,
          this.maxBrushSize,
        );
        if (this.setBrushSize(size)) {
          this.onToolSizeChanged?.("brush", size);
        }
        return;
      }
      if (this.tool === "brush" && this.stabilizerMode !== "none") {
        const subEvents = this.brushCoalescedEvents(event);
        let painted = false;
        for (const sub of subEvents) {
          const floatTarget = this.clientToLayerImageFloat(sub.clientX, sub.clientY);
          if (floatTarget === null) {
            continue;
          }
          if (this.stabilizerPos === null) {
            this.stabilizerPos = { x: floatTarget.x, y: floatTarget.y };
            this.stabilizerTarget = { x: floatTarget.x, y: floatTarget.y };
            this.updatePreviews();
          } else {
            this.stabilizerTarget = { x: floatTarget.x, y: floatTarget.y };
            const next = this.stabilizerStep(this.stabilizerPos, this.stabilizerTarget);
            if (stabilizerDistance(this.stabilizerPos, next) > 1e-9) {
              const prev = this.stabilizerPos;
              this.stabilizerPos = next;
              if (this.drawing && this.strokeLayerId !== null) {
                this.strokePressure = this.pointerStrokePressure(sub);
                this.trackStrokeMotion(sub, { x: next.x, y: next.y });
                this.airbrushAt = { x: next.x, y: next.y };
                const layer = this.activeLayer();
                const tex = this.strokeLayerId === null ? undefined : this.textures.get(this.strokeLayerId);
                if (layer !== null && tex !== undefined) {
                  this.paintStabilizedSegment(tex, layer.lockedChannels, prev, next);
                  painted = true;
                }
              }
              this.updatePreviews();
            } else {
              this.updatePreviews();
            }
          }
          if (this.stabilizerNeedsLoop()) {
            this.ensureFollowLoop();
          }
        }
        if (painted && this.strokeLayerId !== null) {
          const tex = this.textures.get(this.strokeLayerId);
          if (tex !== undefined) {
            this.scheduleStrokeRender(tex.id);
            this.onPixelsChanged();
          }
        }
        this.emitStats();
        return;
      }
      if (this.drawing && this.lastPixel !== null) {
        const layer = this.activeLayer();
        if (layer === null || this.strokeLayerId === null) {
          return;
        }
        const tex = this.textures.get(this.strokeLayerId);
        if (tex === undefined) {
          return;
        }
        let painted = false;
        for (const sub of this.brushCoalescedEvents(event)) {
          const subPixel = usePaintMapping
            ? this.toPaintPixel(sub.clientX, sub.clientY)
            : this.toImagePixel(sub.clientX, sub.clientY);
          if (subPixel === null) {
            continue;
          }
          this.strokePressure = this.pointerStrokePressure(sub);
          this.trackStrokeMotion(sub, { x: subPixel.x, y: subPixel.y });
          this.airbrushAt = { x: subPixel.x, y: subPixel.y };
          this.paintBrushLine(tex, layer.lockedChannels, this.lastPixel.x, this.lastPixel.y, subPixel.x, subPixel.y);
          this.lastPixel = subPixel;
          painted = true;
        }
        if (painted) {
          this.scheduleStrokeRender(tex.id);
          this.onPixelsChanged();
        }
      }
      this.emitStats();
    });
    const endStroke = (): void => {
      if (this.strokeBase !== null && this.strokeLayerId !== null) {
        const tex = this.textures.get(this.strokeLayerId);
        if (tex !== undefined) {
          const diff = computeImageDiff(this.strokeBase, tex.buffer, tex.width, tex.height);
          if (diff !== null) {
            this.pushHistory({ type: "stroke", layerId: tex.id, diff });
          }
        }
        this.strokeBase = null;
        this.strokeLayerId = null;
        this.strokeMask = null;
      }
      this.endTransformHistorySession();
      this.endFloatingTransformHistorySession();
      this.drawing = false;
      this.panning = false;
      this.rotating = false;
      this.loupeZooming = false;
      this.transforming = false;
      this.transformRotating = false;
      this.lastPointerAngle = null;
      this.transformLastAngle = null;
      this.transformStart = null;
      this.loupeAnchor = null;
      this.lastPixel = null;
      this.sizeDrag = null;
      this.retouchStart = null;
      this.clearTransformDrags();
      this.resetBrushPixelPerfect();
      this.stopAirbrush();
      this.flushStrokeRender();
      // Keep the stabilizer focus for hover preview; let follow/string converge.
      if (this.stabilizerNeedsLoop()) {
        this.ensureFollowLoop();
      }
      this.updatePreviews();
    };
    canvas.addEventListener("pointerup", endStroke);
    canvas.addEventListener("pointerup", (event: PointerEvent) => {
      if (this.tileDrag !== null && event.button === this.tileDrag.button) {
        this.commitTileStroke();
        return;
      }
      if (this.cropDrag !== null && event.button === 0) {
        const drag = this.cropDrag;
        this.cropDrag = null;
        this.updatePreviews();
        const layer = this.activeLayer();
        if (layer !== null) {
          const left = Math.min(drag.x0, drag.x1);
          const top = Math.min(drag.y0, drag.y1);
          const outcome = this.cropCellTextureToBox(
            layer.id,
            this.currentFrame,
            left,
            top,
            Math.abs(drag.x1 - drag.x0),
            Math.abs(drag.y1 - drag.y0),
          );
          const entry = this.textures.get(this.getCellTextureId(layer.id, this.currentFrame) ?? "");
          this.onCropOutcome?.(outcome, entry?.width ?? 0, entry?.height ?? 0);
        }
        return;
      }
      if (this.growDrag !== null && event.button === 0) {
        const drag = this.growDrag;
        this.growDrag = null;
        if (this.growBox !== null && drag.edge === "new") {
          // A plain click without a drag keeps the previous box (if any).
          const w = Math.abs(this.growBox.x1 - this.growBox.x0);
          const h = Math.abs(this.growBox.y1 - this.growBox.y0);
          if (Math.max(w, h) < 1 && drag.orig !== null) {
            this.growBox = drag.orig;
          } else if (Math.max(w, h) < 1) {
            this.growBox = null;
          }
        }
        this.updatePreviews();
        return;
      }
      if ((this.regionDraw !== null || this.regionGesture !== null) && event.button === 0) {
        const draw = this.regionDraw;
        const gesture = this.regionGesture;
        this.regionDraw = null;
        this.regionGesture = null;
        this.regionHoverCursor = "";
        canvas.style.cursor = "";
        if (draw !== null) {
          // A plain click without a drag creates nothing.
          const w = Math.abs(draw.x1 - draw.x0);
          const h = Math.abs(draw.y1 - draw.y0);
          if (Math.max(w, h) >= 1) {
            const created = this.createRegion(
              draw.frame,
              Math.min(draw.x0, draw.x1),
              Math.min(draw.y0, draw.y1),
              Math.abs(draw.x1 - draw.x0),
              Math.abs(draw.y1 - draw.y0),
            );
            if (created !== null) {
              this.updatePreviews();
              this.focusRegionInput(created.id);
            }
          }
        } else if (gesture !== null) {
          const region = this.regions.get(gesture.id);
          if (region !== undefined) {
            const before = { ...gesture.orig };
            const after = { ...region };
            if (before.x !== after.x || before.y !== after.y || before.w !== after.w || before.h !== after.h) {
              this.pushRegionHistory([{ id: gesture.id, before, after }]);
              this.onLayersChanged?.();
              this.onPixelsChanged?.();
            }
          }
        }
        this.updatePreviews();
        return;
      }
      if ((this.assistantDraw !== null || this.assistantGesture !== null) && event.button === 0) {
        const draw = this.assistantDraw;
        const gesture = this.assistantGesture;
        this.assistantDraw = null;
        this.assistantGesture = null;
        canvas.style.cursor = "";
        if (draw !== null) {
          // Single-handle guides create on click; the rest need a drag.
          const created = this.createAssistant(draw.type, { x: draw.x0, y: draw.y0 }, { x: draw.x1, y: draw.y1 });
          if (created === null) {
            this.activeAssistantId = null;
          }
          this.updatePreviews();
        } else if (gesture !== null) {
          const assistant = this.assistants.get(gesture.id);
          if (assistant !== undefined) {
            const beforeHandles = gesture.orig.handles;
            const afterHandles = assistant.handles;
            const changed =
              beforeHandles.length !== afterHandles.length ||
              beforeHandles.some((handle, index) => {
                const after = afterHandles[index];
                return after === undefined || after.x !== handle.x || after.y !== handle.y;
              });
            if (changed) {
              this.pushHistory({
                type: "assistant",
                assistant: { before: gesture.beforeAll, after: this.snapshotAssistants() },
              });
              this.onLayersChanged?.();
            }
          }
        }
        this.updatePreviews();
        return;
      }
      if (this.shapeDrag !== null && event.button === 0) {
        const drag = this.shapeDrag;
        this.shapeDrag = null;
        this.updatePreviews();
        if (drag.tool === "rectangle") {
          this.commitShapeRect(drag.x0, drag.y0, drag.x1, drag.y1);
        } else if (drag.tool === "ellipseShape") {
          this.commitShapeEllipse(drag.x0, drag.y0, drag.x1, drag.y1);
        } else {
          this.commitGradient(drag.x0, drag.y0, drag.x1, drag.y1);
        }
        return;
      }
      if (this.centerTap !== null) {
        this.centerTap = null;
        if (event.button === 0) {
          this.resetFloatingTransform();
        }
        return;
      }
      if (this.flipTap !== null) {
        const axis = this.flipTap.axis;
        this.flipTap = null;
        if (event.button === 0) {
          const floating = this.floating;
          if (floating !== null && floating.active) {
            const before = GnumarusCanvasEngine.floatingPlacementOf(floating);
            if (axis === "x") {
              floating.flipX = !floating.flipX;
            } else {
              floating.flipY = !floating.flipY;
            }
            this.pushFloatingTransformHistory(floating.layerId, floating.frame, before, GnumarusCanvasEngine.floatingPlacementOf(floating));
            this.afterFloatingChange();
          }
        }
        return;
      }
      if (this.modelDrag !== null) {
        this.modelDrag = null;
      }
      if (this.flyLookDrag !== null) {
        this.flyLookDrag = null;
      }
      if (this.layerCenterTap !== null) {
        const layerId = this.layerCenterTap.layerId;
        this.layerCenterTap = null;
        if (event.button === 0) {
          this.resetLayerTransform(layerId);
        }
        return;
      }
      if (this.layerFlipTap !== null) {
        const tap = this.layerFlipTap;
        this.layerFlipTap = null;
        if (event.button === 0) {
          const layer = this.findLayer(tap.layerId);
          if (layer !== null) {
            this.setLayerTransform(
              tap.layerId,
              tap.axis === "x" ? { flipX: !layer.transform.flipX } : { flipY: !layer.transform.flipY },
            );
          }
        }
        return;
      }
      if (this.rot3dCenterTap !== null) {
        const tap = this.rot3dCenterTap;
        this.rot3dCenterTap = null;
        if (event.button === 0) {
          this.resetRot3DAngles(tap.target, tap.layerId);
        }
        return;
      }
      if (this.rectDrag !== null && event.button === 0) {
        const drag = this.rectDrag;
        this.rectDrag = null;
        const mode = this.selectionReleaseMode(event);
        if (
          mode === null ||
          !this.combineRectWithFloating(drag.x0, drag.y0, drag.x1, drag.y1, mode, "rect")
        ) {
          this.cutRectToFloating(drag.x0, drag.y0, drag.x1, drag.y1, "rect");
        }
        return;
      }
      if (this.ellipseDrag !== null && event.button === 0) {
        const drag = this.ellipseDrag;
        this.ellipseDrag = null;
        const layer = this.activeLayer();
        if (layer === null) {
          return;
        }
        const ensured = this.ensureCellContent(layer.id, this.currentFrame);
        if (ensured === null) {
          return;
        }
        this.syncLayerRender(layer);
        this.refreshLayerStacking();
        const tex = ensured.texture;
        // Same helper as the drag preview: preview and commit are identical.
        const preview = previewEllipseSelection(drag.x0, drag.y0, drag.x1, drag.y1, tex.width, tex.height);
        if (preview === null) {
          return;
        }
        const box = {
          minX: preview.minX,
          minY: preview.minY,
          maxX: preview.minX + preview.width,
          maxY: preview.minY + preview.height,
        };
        const width = preview.width;
        const height = preview.height;
        const mask = preview.mask;
        const mode = this.selectionReleaseMode(event);
        if (mode === null) {
          const tight = selectionMaskBox(mask, width, height);
          if (tight === null) {
            return;
          }
          const tw = tight.maxX - tight.minX;
          const th = tight.maxY - tight.minY;
          const tightMask = new Uint8Array(tw * th);
          for (let y = 0; y < th; y += 1) {
            for (let x = 0; x < tw; x += 1) {
              tightMask[y * tw + x] = mask[(tight.minY + y) * width + tight.minX + x] ?? 0;
            }
          }
          this.cutMaskToFloating(tex, box.minX + tight.minX, box.minY + tight.minY, tw, th, tightMask, "ellipse");
        } else {
          this.combineMaskWithFloating(tex, box.minX, box.minY, width, height, mask, mode, "ellipse");
        }
        return;
      }
      if (this.lassoPath !== null && event.button === 0) {
        const path = this.lassoPath;
        this.lassoPath = null;
        this.hidePreviewSvgIfIdle();
        const layer = this.activeLayer();
        if (layer === null || path.length < 3) {
          return;
        }
        const ensured = this.ensureCellContent(layer.id, this.currentFrame);
        if (ensured === null) {
          return;
        }
        this.syncLayerRender(layer);
        this.refreshLayerStacking();
        const tex = ensured.texture;
        const filled = polygonSelectMask(path, tex.width, tex.height);
        if (filled === null) {
          return;
        }
        const mode = this.selectionReleaseMode(event);
        if (mode === null) {
          this.cutMaskToFloating(tex, filled.minX, filled.minY, filled.width, filled.height, filled.mask);
        } else {
          this.combineMaskWithFloating(
            tex,
            filled.minX,
            filled.minY,
            filled.width,
            filled.height,
            filled.mask,
            mode,
          );
        }
        return;
      }
      if (this.tool !== "curve" || this.curvePhase !== "dragging" || event.button !== 0) {
        return;
      }
      const pixel = this.wrapMode === "off" ? this.toImagePixel(event.clientX, event.clientY) : this.toPaintPixel(event.clientX, event.clientY);
      if (pixel !== null) {
        this.curveP3 = { x: pixel.x, y: pixel.y, clientX: event.clientX, clientY: event.clientY };
      } else if (this.curveDragCurrent !== null) {
        this.curveP3 = { ...this.curveDragCurrent };
      } else {
        return;
      }
      this.curvePhase = "awaitC1";
      this.curveDragCurrent = null;
      this.lastMouseClient = { x: event.clientX, y: event.clientY };
      this.updatePreviews();
    });
    canvas.addEventListener("pointercancel", endStroke);
    canvas.addEventListener("pointercancel", () => {
      this.centerTap = null;
      this.flipTap = null;
      this.flyLookDrag = null;
      this.layerCenterTap = null;
      this.layerFlipTap = null;
      this.rot3dCenterTap = null;
      this.cancelTileStroke();
      if (
        this.rectDrag !== null ||
        this.ellipseDrag !== null ||
        this.lassoPath !== null ||
        this.polyLassoPath !== null
      ) {
        this.rectDrag = null;
        this.ellipseDrag = null;
        this.lassoPath = null;
        this.polyLassoPath = null;
        this.updatePreviews();
      }
      if (this.tool === "curve" && this.curvePhase === "dragging") {
        this.resetCurveState();
        this.updatePreviews();
      }
    });
    canvas.addEventListener("pointerleave", () => {
      this.cursor = null;
      this.lastMouseClient = null;
      this.stabilizerPos = null;
      this.stabilizerTarget = null;
      this.stopFollowLoop();
      this.resetBrushPixelPerfect();
      this.hidePreviews();
      this.emitStats();
    });
    canvas.addEventListener(
      "wheel",
      (event: WheelEvent) => {
        event.preventDefault();
        if (this.tool === "flycam") {
          return;
        }
        if (this.gestureModifiersSatisfied("tool-brush-resize-wheel", event)) {
          const next = this.brushSize + (event.deltaY < 0 ? 1 : -1);
          if (this.setBrushSize(next)) {
            this.onToolSizeChanged?.("brush", this.brushSize);
          }
          return;
        }
        if (!this.gestureModifiersSatisfied("view-zoom-wheel", event)) {
          // Any other keyboard combination on the wheel does nothing.
          if (event.ctrlKey || event.altKey || event.shiftKey || event.metaKey || this.spaceDown) {
            return;
          }
        }
        if (this.tool === "modeltransform") {
          const layer = this.activeLayer();
          const modelId = layer === null ? null : this.getCellModel3dId(layer.id, this.currentFrame);
          if (modelId !== null && this.startModelOrbit()) {
            this.zoomModelOrbit(Math.exp(event.deltaY * 0.0015));
            return;
          }
        }
        this.zoomAtPoint(event.clientX, event.clientY, event.deltaY < 0 ? 1.25 : 0.8);
      },
      { passive: false },
    );
    canvas.addEventListener("contextmenu", (event: Event) => {
      event.preventDefault();
    });
    window.addEventListener("keydown", (event: KeyboardEvent) => {
      if (event.code === "Space") {
        this.spaceDown = true;
      }
      this.shortcutHeldKeys.add(event.key.length === 1 ? event.key.toLowerCase() : event.key);
      this.shortcutHeldKeys.add(event.code);
      // Keyboard events from inside shadow DOM retarget `target` to the host,
      // so inspect the composed path to reliably detect text fields.
      const inField = ((): boolean => {
        if (typeof event.composedPath === "function") {
          for (const node of event.composedPath()) {
            if (
              node instanceof HTMLInputElement ||
              node instanceof HTMLTextAreaElement ||
              node instanceof HTMLSelectElement
            ) {
              return true;
            }
            if (node instanceof HTMLElement && node.isContentEditable) {
              return true;
            }
          }
        }
        const target = event.target;
        return (
          target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement ||
          target instanceof HTMLSelectElement
        );
      })();
      // Narrow gate for undo/redo: only genuine text-editing targets keep
      // native undo. Sliders, dropdowns, checkboxes, buttons and color wells
      // have no text undo, so Ctrl+Z must reach the canvas while focused.
      // (The canvas is not focusable, so focus otherwise stays on the last
      // touched panel control even while painting with the mouse.)
      const inTextField = eventInTextField(event);
      if (event.key === "Shift" || event.key === "Control" || event.key === "Meta") {
        this.tileModShift = event.shiftKey;
        this.tileModCtrl = event.ctrlKey || event.metaKey;
        if (!event.repeat && this.tool === "tilebrush" && !inField) {
          this.updatePreviews();
        }
      }
      const modifierKey = event.key === "Control" || event.key === "Alt" || event.key === "Shift" || event.key === "Meta" || event.code === "Space" || event.key === " ";
      if (!event.repeat && !inField && modifierKey && this.gestureModifiersSatisfied("edit-temp-eyedropper", event)) {
        // The Ctrl selection modifiers belong to the selection tools;
        // summoning the eyedropper there would steal their drags. The
        // tile brush owns Ctrl+Shift for rectangles, and the fly camera
        // owns every unmodified key, so neither summons it either.
        if (
          this.tool !== "rectselect" &&
          this.tool !== "ellipse" &&
          this.tool !== "lasso" &&
          this.tool !== "polylasso" &&
          this.tool !== "colorselect" &&
          this.tool !== "tilebrush" &&
          this.tool !== "flycam" &&
          this.tool !== "pan" &&
          this.tool !== "rotatecanvas"
        ) {
          this.beginTempEyedropper();
        }
        return;
      }
      if (!event.ctrlKey && !event.altKey && !event.metaKey && !inField) {
        if (this.hasFloatingSelection() && (this.matchesShortcut("edit-merge-floating", event) || this.matchesShortcut("edit-confirm", event) || this.matchesShortcut("edit-cancel", event))) {
          if (this.denyEditsLocked()) {
            return;
          }
          this.commitFloating();
          return;
        }
        if (
          this.matchesShortcut("edit-confirm", event) &&
          this.tool === "polylasso" &&
          this.polyLassoPath !== null
        ) {
          if (this.denyEditsLocked()) {
            return;
          }
          this.commitPolyLasso(event);
          return;
        }
        if (
          this.matchesShortcut("edit-confirm", event) &&
          this.tool === "line" &&
          this.lineAnchor !== null
        ) {
          // End the chained polyline (painted segments already committed
          // their own undo entries, so ending never discards paint).
          this.lineAnchor = null;
          this.updatePreviews();
          return;
        }
        if (this.tool === "tilebrush") {
          // Tile-brush transform keys take precedence over the tool
          // shortcuts below (configurable, context-exclusive).
          if (this.matchesShortcut("tile-rotate", event)) {
            if (!this.rotateTileBrush()) {
              this.onNotice?.("tile-rot-needs-square");
            }
            return;
          }
          if (this.matchesShortcut("tile-fliph", event)) {
            this.flipTileBrush("h");
            return;
          }
          if (this.matchesShortcut("tile-flipv", event)) {
            this.flipTileBrush("v");
            return;
          }
        }
        if (this.tool === "modeltransform") {
          // R resets the orbit view; it takes precedence over the
          // rectselect tool shortcut below (configurable).
          if (this.matchesShortcut("model-reset-view", event)) {
            if (this.denyEditsLocked()) {
              return;
            }
            this.resetModelView();
            this.updatePreviews();
            this.onLayersChanged?.();
            return;
          }
        }
        if (this.matchesShortcut("tool-brush", event)) {
          this.setTool("brush");
          return;
        }
        if (this.matchesShortcut("tool-bucket", event)) {
          this.setTool("bucket");
          return;
        }
        if (this.matchesShortcut("tool-line", event)) {
          this.setTool("line");
          return;
        }
        if (this.matchesShortcut("tool-curve", event)) {
          this.setTool("curve");
          return;
        }
        if (this.matchesShortcut("tool-loupe", event)) {
          this.setTool("loupe");
          return;
        }
        if (this.matchesShortcut("tool-rectselect", event)) {
          this.setTool("rectselect");
          return;
        }
        if (this.matchesShortcut("tool-destransform", event)) {
          this.setTool("destransform");
          return;
        }
        if (this.matchesShortcut("tool-transform", event)) {
          this.setTool("transform");
          return;
        }
        if (this.matchesShortcut("tool-transform3d", event)) {
          this.setTool("transform3d");
          return;
        }
        if (this.matchesShortcut("tool-destransform3d", event)) {
          this.setTool("destransform3d");
          return;
        }
        if (this.matchesShortcut("tool-ellipse", event)) {
          this.setTool("ellipse");
          return;
        }
        if (this.matchesShortcut("tool-lasso", event)) {
          this.setTool("lasso");
          return;
        }
        if (this.matchesShortcut("tool-colorselect", event)) {
          this.setTool("colorselect");
          return;
        }
        if (this.matchesShortcut("tool-polylasso", event)) {
          this.setTool("polylasso");
          return;
        }
        if (this.matchesShortcut("tool-rectangle", event)) {
          this.setTool("rectangle");
          return;
        }
        if (this.matchesShortcut("tool-ellipseShape", event)) {
          this.setTool("ellipseShape");
          return;
        }
        if (this.matchesShortcut("tool-polygon", event)) {
          this.setTool("polygon");
          return;
        }
        if (this.matchesShortcut("tool-gradient", event)) {
          this.setTool("gradient");
          return;
        }
        if (this.matchesShortcut("tool-shading", event)) {
          this.setTool("shading");
          return;
        }
        if (this.matchesShortcut("tool-blur", event)) {
          this.setTool("blur");
          return;
        }
        if (this.matchesShortcut("tool-clone", event)) {
          this.setTool("clone");
          return;
        }
        if (this.matchesShortcut("tool-recolor", event)) {
          this.setTool("recolor");
          return;
        }
        // X swaps the paint colors (handled by the shell); the text tool
        // lives in the toolbar and the action palette, with no letter key.
        if (this.matchesShortcut("view-flip-h", event)) {
          this.setFlip(!this.flipX, this.flipY);
          return;
        }
        if (this.matchesShortcut("view-flip-v", event)) {
          this.setFlip(this.flipX, !this.flipY);
          return;
        }
        if (this.matchesShortcut("view-rotate-ccw", event)) {
          this.rotateByDegrees(-this.rotationStepDeg);
          return;
        }
        if (this.matchesShortcut("view-rotate-cw", event)) {
          this.rotateByDegrees(this.rotationStepDeg);
          return;
        }
        if (this.matchesShortcut("view-reset-rotation", event)) {
          this.resetRotation();
          return;
        }
        if (this.matchesShortcut("view-zoom-100", event)) {
          this.setZoom(1);
          return;
        }
        if (this.matchesShortcut("view-fit", event)) {
          this.zoomToFit();
          return;
        }
        if (this.matchesShortcut("edit-cancel", event) && this.tool === "line" && this.lineAnchor !== null) {
          this.lineAnchor = null;
          this.updatePreviews();
          return;
        }
        if (this.matchesShortcut("edit-cancel", event) && this.tool === "curve" && this.curvePhase !== "idle") {
          this.resetCurveState();
          this.updatePreviews();
          return;
        }
        if (this.matchesShortcut("edit-cancel", event) && this.tool === "modeltransform" && this.hasUncommittedModelView()) {
          this.cancelModelOrbit();
          this.updatePreviews();
          return;
        }
        if (
          this.matchesShortcut("edit-cancel", event) &&
          ((this.tool === "rectselect" && this.rectDrag !== null) ||
            (this.tool === "ellipse" && this.ellipseDrag !== null) ||
            (this.tool === "lasso" && this.lassoPath !== null) ||
            (this.tool === "polylasso" && this.polyLassoPath !== null))
        ) {
          this.rectDrag = null;
          this.ellipseDrag = null;
          this.lassoPath = null;
          this.polyLassoPath = null;
          this.updatePreviews();
          return;
        }
        if (
          this.matchesShortcut("edit-cancel", event) &&
          (((this.tool === "rectangle" || this.tool === "ellipseShape" || this.tool === "gradient") &&
            this.shapeDrag !== null) ||
            (this.tool === "polygon" && this.shapePolygon !== null))
        ) {
          this.shapeDrag = null;
          this.shapePolygon = null;
          this.updatePreviews();
          return;
        }
        if (this.matchesShortcut("edit-cancel", event) && this.tool === "crop" && this.cropDrag !== null) {
          this.cropDrag = null;
          this.updatePreviews();
          return;
        }
        if (this.matchesShortcut("edit-confirm", event) && !event.repeat && this.tool === "growcrop" && this.growBox !== null) {
          this.commitGrowBox();
          this.updatePreviews();
          return;
        }
        if (this.matchesShortcut("edit-cancel", event) && this.tool === "growcrop" && (this.growBox !== null || this.growDrag !== null)) {
          this.growBox = null;
          this.growDrag = null;
          this.growHoverCursor = "";
          this.updatePreviews();
          return;
        }
        if (
          this.matchesShortcut("edit-cancel", event) &&
          this.tool === "regions" &&
          (this.regionDraw !== null || this.regionGesture !== null)
        ) {
          if (this.regionGesture !== null) {
            // Restore the pre-drag box without history.
            this.applyRegionBoxSilent(this.regionGesture.id, {
              x: this.regionGesture.orig.x,
              y: this.regionGesture.orig.y,
              w: this.regionGesture.orig.w,
              h: this.regionGesture.orig.h,
            });
          }
          this.regionDraw = null;
          this.regionGesture = null;
          this.regionHoverCursor = "";
          this.updatePreviews();
          return;
        }
        if (
          this.matchesShortcut("edit-cancel", event) &&
          this.tool === "assistants" &&
          (this.assistantDraw !== null || this.assistantGesture !== null || this.activeAssistantId !== null)
        ) {
          if (this.assistantGesture !== null) {
            // Restore the pre-drag handles without history.
            const orig = this.assistantGesture.orig;
            this.applyAssistantHandlesSilent(
              this.assistantGesture.id,
              orig.handles.map((handle) => ({ ...handle })),
            );
          }
          this.assistantDraw = null;
          this.assistantGesture = null;
          this.activeAssistantId = null;
          this.updatePreviews();
          return;
        }
        if (
          this.matchesShortcut("edit-cancel", event) &&
          this.tool === "tilebrush" &&
          (this.tileDrag !== null || this.tileAnchor !== null)
        ) {
          this.cancelTileStroke();
          this.tileAnchor = null;
          this.updatePreviews();
          return;
        }
        if (
          this.matchesShortcut("edit-confirm", event) &&
          this.tool === "polygon" &&
          this.shapePolygon !== null &&
          this.shapePolygon.length >= 2
        ) {
          event.preventDefault();
          if (this.denyEditsLocked()) {
            return;
          }
          const finished = this.shapePolygon;
          this.shapePolygon = null;
          this.updatePreviews();
          this.commitShapePolygon(finished);
          return;
        }
        if (this.matchesShortcut("edit-confirm", event) && this.tool === "modeltransform" && this.hasUncommittedModelView()) {
          event.preventDefault();
          if (this.denyEditsLocked()) {
            return;
          }
          this.commitModelOrbit();
          this.updatePreviews();
          return;
        }
        if (this.tool === "assistants" && this.activeAssistantId !== null && this.matchesShortcut("edit-delete-cell", event)) {
          // Delete removes the selected assistant, not the cell texture.
          event.preventDefault();
          if (this.denyEditsLocked()) {
            return;
          }
          this.deleteAssistant(this.activeAssistantId);
          this.updatePreviews();
          return;
        }
        if (this.matchesShortcut("edit-delete-cell", event)) {
          event.preventDefault();
          if (this.denyEditsLocked()) {
            return;
          }
          if (this.denyPaintOnDerived()) {
            return;
          }
          this.clearCurrentCellTexture();
          return;
        }
      }
      if (!inTextField && this.matchesShortcut("edit-undo", event)) {
        event.preventDefault();
        if (this.denyEditsLocked()) {
          return;
        }
        void this.undo();
        return;
      }
      if (!inTextField && this.matchesShortcut("edit-redo", event)) {
        event.preventDefault();
        if (this.denyEditsLocked()) {
          return;
        }
        void this.redo();
        return;
      }
      if (!inField && this.matchesShortcut("view-zoom-in", event)) {
        event.preventDefault();
        this.zoomBy(1.25);
        return;
      }
      if (!inField && this.matchesShortcut("view-zoom-out", event)) {
        event.preventDefault();
        this.zoomBy(0.8);
        return;
      }
    });
    window.addEventListener("keyup", (event: KeyboardEvent) => {
      if (event.code === "Space") {
        this.spaceDown = false;
        this.panning = false;
      }
      this.shortcutHeldKeys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
      this.shortcutHeldKeys.delete(event.code);
      if (!this.gestureModifiersSatisfied("edit-temp-eyedropper", event)) {
        this.endTempEyedropper();
      }
      if (event.key === "Shift" || event.key === "Control" || event.key === "Meta") {
        this.tileModShift = event.shiftKey;
        this.tileModCtrl = event.ctrlKey || event.metaKey;
        if (this.tool === "tilebrush") {
          this.updatePreviews();
        }
      }
      this.flyReleaseKey(event.code);
    });
    window.addEventListener("blur", () => {
      this.stopFlyHold();
    });
  }

  private toImagePixel(clientX: number, clientY: number): { x: number; y: number } | null {
    const layer = this.activeLayer();
    if (layer === null) {
      return null;
    }
    if (layer.width < 1 || layer.height < 1 || layer.renderTextureId === null) {
      return null;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    return screenToLayerPixel(
      clientX,
      clientY,
      { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      layer.width,
      layer.height,
      this.viewTransform(),
      layer.transform,
    );
  }

  /**
   * Paint mapping: like toImagePixel but without the in-bounds rejection,
   * so strokes can start and continue outside the texture when wrap-around
   * is on (writers wrap each pixel; with wrap off callers still bounds
   * check via the returned coordinates). Null only for a missing or
   * degenerate layer/view.
   */
  private toPaintPixel(clientX: number, clientY: number): { x: number; y: number } | null {
    const layer = this.activeLayer();
    if (layer === null) {
      return null;
    }
    if (layer.width < 1 || layer.height < 1 || layer.renderTextureId === null) {
      return null;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    const project = screenToProject(
      clientX,
      clientY,
      { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      this.viewTransform(),
    );
    if (project === null) {
      return null;
    }
    const mapped = projectToLayerImageFloat(project.x, project.y, layer.width, layer.height, layer.transform);
    if (mapped === null) {
      return null;
    }
    return { x: Math.floor(mapped.x), y: Math.floor(mapped.y) };
  }

  /**
   * Stroke anchor mapping: the wrap-aware pointer pixel, but with wrap off
   * an out-of-bounds press still yields an anchor (floored float position)
   * so a stroke can start outside the texture and paint on entry. Writers
   * skip out-of-bounds pixels. Null only for a missing or degenerate
   * layer/view.
   */
  private toStrokePixel(clientX: number, clientY: number): { x: number; y: number } | null {
    const mapped =
      this.wrapMode === "off" ? this.toImagePixel(clientX, clientY) : this.toPaintPixel(clientX, clientY);
    if (mapped !== null || this.wrapMode !== "off") {
      return mapped;
    }
    const floatPos = this.clientToLayerImageFloat(clientX, clientY);
    if (floatPos === null) {
      return null;
    }
    return { x: Math.floor(floatPos.x), y: Math.floor(floatPos.y) };
  }

  /** Pointer angle around the viewport center (ignores canvas pan). Null at the center. */
  private pointerAngle(clientX: number, clientY: number): number | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) {
      return null;
    }
    return Math.atan2(dy, dx);
  }

  /** Pointer angle around the active layer's screen center. Null at the center. */
  private layerPointerAngle(clientX: number, clientY: number): number | null {
    const layer = this.activeLayer();
    if (layer === null) {
      return null;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    const center = projectToScreen(
      layer.transform.x,
      layer.transform.y,
      { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      this.viewTransform(),
    );
    const dx = clientX - center.x;
    const dy = clientY - center.y;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) {
      return null;
    }
    return Math.atan2(dy, dx);
  }

  private layout(): void {
    const rect = this.container.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.renderer.setPixelRatio(dpr);
    this.backgroundMaterial.uniforms["uPixelRatio"]!.value = dpr;
    this.renderer.setSize(width, height, false);
    this.layoutScene();
    this.render();
    this.updatePreviews();
  }

  private layoutScene(): void {
    const rect = this.container.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    this.camera.left = -width / 2;
    this.camera.right = width / 2;
    this.camera.top = height / 2;
    this.camera.bottom = -height / 2;
    this.camera.updateProjectionMatrix();
    this.layoutSceneTransforms();
  }

  private viewTransform(): GnumarusViewTransform {
    return {
      zoom: this.zoom,
      panX: this.panX,
      panY: this.panY,
      rotation: this.rotation,
      flipX: this.flipX,
      flipY: this.flipY,
    };
  }

  /**
   * Position a plane from its layer transform and the view transform by
   * evaluating the same pure mapping used for pointer math, so render and
   * picking always agree.
   */
  private writePlaneMatrix(
    mesh: THREE.Mesh,
    layerWidth: number,
    layerHeight: number,
    layer: GnumarusLayerTransform,
    z: number,
  ): void {
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const local: GnumarusRect = { left: 0, top: 0, width: w, height: h };
    const view = this.viewTransform();
    const at = (lx: number, ly: number): { x: number; y: number } => {
      const projected = layerImageToProject((lx + 0.5) * layerWidth, (0.5 - ly) * layerHeight, layerWidth, layerHeight, layer);
      return projectToScreen(projected.x, projected.y, local, view);
    };
    const o = at(0, 0);
    const ex = at(1, 0);
    const ey = at(0, 1);
    const e = mesh.matrix.elements;
    e[0] = ex.x - o.x;
    e[1] = -(ex.y - o.y);
    e[2] = 0;
    e[3] = 0;
    e[4] = ey.x - o.x;
    e[5] = -(ey.y - o.y);
    e[6] = 0;
    e[7] = 0;
    e[8] = 0;
    e[9] = 0;
    e[10] = 1;
    e[11] = 0;
    e[12] = o.x - w / 2;
    e[13] = h / 2 - o.y;
    e[14] = z;
    e[15] = 1;
    mesh.matrixWorldNeedsUpdate = true;
  }

  private layoutSceneTransforms(): void {
    for (let i = 0; i < this.layers.length; i += 1) {
      const layer = this.layers[i];
      if (layer === undefined) {
        continue;
      }
      this.writePlaneMatrix(layer.plane, layer.width, layer.height, layer.transform, i * 0.01);
    }
    this.expandBackgroundForWrap();
    this.syncWrapTiles();
    this.syncSymmetryOverlay();
    this.updateGrid();
    this.updateCanvasBorder();
    this.syncFloatingPlane();
    this.syncShapePreview();
    this.syncOnionPlanes();
    this.updateAxisOverlay();
  }

  private render(): void {
    if (this.disposed) {
      return;
    }
    this.flushMaskRefreshQueue();
    this.renderer.render(this.scene, this.camera);
  }

  private emitStats(): void {
    this.onStats({
      width: this.imageWidth,
      height: this.imageHeight,
      zoom: this.zoom,
      rotationDeg: Math.round((this.rotation * 180) / Math.PI),
      flipX: this.flipX,
      flipY: this.flipY,
      canUndo: this.history.canUndo(),
      canRedo: this.history.canRedo(),
      cursorX: this.cursor === null ? null : this.cursor.x,
      cursorY: this.cursor === null ? null : this.cursor.y,
    });
  }

  readPixel(x: number, y: number): GnumarusRgba | null {
    const layer = this.activeLayer();
    if (layer === null || layer.renderTextureId === null) {
      return null;
    }
    return getPixel(layer.buffer, layer.width, layer.height, x, y);
  }
}
