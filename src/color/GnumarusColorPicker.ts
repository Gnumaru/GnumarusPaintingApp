import { LitElement, css, html } from "lit";
import {
  blackSwitchModelValues,
  clampRgb01,
  colorHarmonyColors,
  defaultHslPalette,
  formatAxisValue,
  getColorModelDef,
  GNUMARUS_PALETTE_MAX_COLORS,
  hslRectangleHueLight,
  hslToRgb01,
  hslToRgbBytes,
  hsvToRgb01,
  hsvToRgbBytes,
  hsvDiscHueSat,
  hsvHueToRybWheelAngle,
  hsvRectangleHueSat,
  hsvSquareSv,
  hsvWheelHue,
  imagePixelsToPaletteEntries,
  reducePaletteMedianCut,
  sortPaletteEntries,
  svToTrianglePoint,
  svTriangleInCircle,
  type GnumarusColorHarmonyId,
  type GnumarusPaletteEntry,
  type GnumarusPaletteSortKey,
  type GnumarusSvTriangle,
  isColorHarmonyId,
  isColorModelId,
  modelAlphaFromValues,
  modelAxesToRgb01,
  modelAxisGradientCss,
  parseAxisInput,
  parseHexToRgbaBytes,
  rgb01ToHsl,
  rgb01ToHsv,
  rgb01ToModelAxes,
  rgb01ToRgbaBytes,
  rgbBytesToHsl,
  rgbBytesToHsv,
  rgbBytesToRgb01,
  rgbaBytesToHex,
  rybDiscHueSat,
  rybWheelToHsvHue,
  trianglePointToSv,
  GNUMARUS_COLOR_MODELS,
  type GnumarusColorModelDef,
  type GnumarusColorModelId,
  type GnumarusRgb01,
  type GnumarusRgbaBytes,
} from "./GnumarusColorModels";
import { tr, type GnumarusMessageKey } from "../i18n/GnumarusI18n";
import { installNumberInputHelpers } from "../settings/GnumarusNumberSlider";
import { pickImageFile } from "../project/GnumarusFileSystem";
import { decodeRasterImageBytes } from "../project/GnumarusRasterDecode";

/** Catalog key for each English color-model axis label. */
export const COLOR_AXIS_KEYS: Record<string, GnumarusMessageKey> = {
  Red: "color.red",
  Green: "color.green",
  Blue: "color.blue",
  Alpha: "color.alpha",
  Cyan: "color.cyan",
  Magenta: "color.magenta",
  Yellow: "color.yellow",
  Black: "color.black",
  Hue: "color.hue",
  Saturation: "color.saturation",
  Value: "color.value",
  Lightness: "color.lightness",
  Angle: "color.angle",
  Ratio: "color.ratio",
  Diagonal: "color.diagonal",
  "L*": "color.labL",
  "a*": "color.labA",
  "b*": "color.labB",
  "C*": "color.lchC",
  "H°": "color.lchH",
  L: "color.oklabL",
  a: "color.oklabA",
  b: "color.oklabB",
  C: "color.oklchC",
  Y: "color.ypbprY",
  Pb: "color.ypbprPb",
  Pr: "color.ypbprPr",
  Whiteness: "color.whiteness",
  Blackness: "color.blackness",
};

/** Translated axis label, falling back to the canonical English label. */
function colorAxisLabel(label: string): string {
  const key = COLOR_AXIS_KEYS[label];
  return key === undefined ? label : tr(key);
}

/** Side of the square SVG box holding the inscribed SV triangle. */
export const HSV_TRIANGLE_SIZE = 136;

/**
 * Flat-top equilateral SV triangle inscribed in the hue ring's inner
 * circle (136px box, center 68,68, radius 68): white top-left, pure hue
 * top-right, black apex at the bottom. All three vertices touch the
 * circle's inner edge.
 */
export const HSV_SV_TRIANGLE: GnumarusSvTriangle = svTriangleInCircle(68, 68, 68);

/** Conic-gradient stops for the RYB disc, sampled from the same hue remap used for pointer picks.
 * Includes both 0deg and 360deg so the wrap back to red is seamless. */
const RYB_DISC_GRADIENT_STOPS = Array.from({ length: 25 }, (_, index) => {
  const wheel = index * 15;
  const hex = rgbaBytesToHex(hsvToRgbBytes(rybWheelToHsvHue(wheel), 1, 1));
  return `${hex} ${wheel}deg`;
}).join(", ");

/** Below this component magnitude hue/saturation is treated as achromatic and tracked values are used. */
const COLOR_ACHROMATIC_EPSILON = 1e-9;

/** Top sampler formats: triangle+ring, RGB/RYB discs+value bar, HSV square+hue bar, HSL rectangle+saturation bar, or HSV rectangle+value bar. */
export type GnumarusColorSamplerId = "triangle" | "circle" | "rybCircle" | "square" | "rectangle" | "hsvRect";

const COLOR_SAMPLER_OPTIONS: Array<{ id: GnumarusColorSamplerId; labelKey: GnumarusMessageKey }> = [
  { id: "triangle", labelKey: "color.samplerHsvWheel" },
  { id: "circle", labelKey: "color.samplerHsvDisc" },
  { id: "rybCircle", labelKey: "color.samplerRybDisc" },
  { id: "square", labelKey: "color.samplerHsvSquare" },
  { id: "rectangle", labelKey: "color.samplerHslRect" },
  { id: "hsvRect", labelKey: "color.samplerHsvRect" },
];

const COLOR_HARMONY_OPTIONS: Array<{ id: GnumarusColorHarmonyId; labelKey: GnumarusMessageKey }> = [
  { id: "off", labelKey: "color.harmonyOff" },
  { id: "complementary", labelKey: "color.harmonyComplementary" },
  { id: "analogous", labelKey: "color.harmonyAnalogous" },
  { id: "triadic", labelKey: "color.harmonyTriadic" },
  { id: "splitComplementary", labelKey: "color.harmonySplitComplementary" },
  { id: "tetradic", labelKey: "color.harmonyTetradic" },
  { id: "square", labelKey: "color.harmonySquare" },
  { id: "monochromatic", labelKey: "color.harmonyMonochromatic" },
];

/** App-wide CSS zoom factor (UI zoom); 1 when unset or invalid. */
function readRootZoom(): number {
  if (typeof document === "undefined") {
    return 1;
  }
  const inline = Number.parseFloat(document.documentElement.style.zoom);
  if (Number.isFinite(inline) && inline > 0) {
    return inline;
  }
  const computed = Number.parseFloat(getComputedStyle(document.documentElement).zoom);
  return Number.isFinite(computed) && computed > 0 ? computed : 1;
}

/**
 * Custom color picker: sampler selector (triangle+hue wheel, RGB/RYB disc+value bar,
 * HSV square+hue bar, HSL rectangle+saturation bar, or HSV rectangle+value bar),
 * model selector, one draggable gradient bar plus an editable numeric input
 * per axis, and a hex field. No native `<input type="color">` is used anywhere.
 * Emits `gnumarus-color-change`
 * with `{ value: hex }` on every user edit (live) and
 * `gnumarus-color-commit` with `{ value: hex }` when a gesture ends
 * (pointerup, slider/text commit, discrete pick).
 */
export class GnumarusColorPicker extends LitElement {
  static styles = css`
    :host {
      display: inline-block;
      font-size: 13px;
      color: #e6e6e6;
      direction: ltr;
    }
    :host,
    :host * {
      unicode-bidi: plaintext;
    }
    .swatch {
      width: 36px;
      height: 28px;
      border: 1px solid #555;
      border-radius: 4px;
      padding: 0;
      cursor: pointer;
      background:
        linear-gradient(45deg, #808080 25%, transparent 25%, transparent 75%, #808080 75%),
        linear-gradient(45deg, #808080 25%, transparent 25%, transparent 75%, #808080 75%),
        #ffffff;
      background-size: 8px 8px;
      background-position:
        0 0,
        4px 4px;
      position: relative;
    }
    .swatch-inner {
      position: absolute;
      inset: 0;
      border-radius: 3px;
    }
    .popup {
      position: fixed;
      z-index: 45;
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 300px;
      max-width: min(360px, 92vw);
      /* Let the popup grow to fit its content, capped to the viewport minus
         an 8px visual margin on top and bottom. Content-box height excludes
         the 24px padding and 2px border, and the viewport unit is divided by
         the app's UI zoom so the cap is correct at any UI scale. */
      max-height: calc((100vh - 16px) / var(--gnumarus-app-zoom, 1) - 26px);
      max-height: calc((100dvh - 16px) / var(--gnumarus-app-zoom, 1) - 26px);
      overflow-y: auto;
      background: #2b2b2b;
      border: 1px solid #111;
      border-radius: 6px;
      padding: 12px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
    }
    .popup-header {
      display: grid;
      grid-template-columns: minmax(48px, 1fr) minmax(0, auto) minmax(48px, 1fr);
      align-items: center;
      column-gap: 4px;
      flex: 0 0 auto;
      min-height: 22px;
      cursor: move;
      user-select: none;
      touch-action: none;
    }
    .popup-header-side {
      display: flex;
      align-items: center;
      gap: 4px;
      min-width: 0;
    }
    .popup-header-left {
      justify-content: flex-start;
    }
    .popup-header-right {
      justify-content: flex-end;
    }
    .popup-title {
      min-width: 0;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      text-align: center;
      color: #9a9a9a;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.02em;
    }
    .popup-body {
      display: flex;
      gap: 12px;
      flex: 1 1 auto;
      min-width: 0;
      min-height: 0;
    }
    .model-row {
      display: flex;
      gap: 8px;
      align-items: center;
      margin-bottom: 8px;
    }
    .model-row select {
      flex: 1 1 auto;
      background: #1e1e1e;
      color: #e6e6e6;
      border: 1px solid #555;
      border-radius: 4px;
      padding: 4px 6px;
    }
    .axis-row {
      display: flex;
      gap: 8px;
      align-items: center;
      margin: 6px 0;
    }
    .axis-label {
      flex: 0 0 86px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .axis-bar {
      flex: 1 1 auto;
      height: 18px;
      border: 1px solid #555;
      border-radius: 4px;
      position: relative;
      cursor: ew-resize;
      touch-action: none;
      min-width: 80px;
    }
    .axis-bar:focus-visible {
      outline: 2px solid #0e639c;
      outline-offset: 1px;
    }
    .axis-thumb {
      position: absolute;
      top: -3px;
      bottom: -3px;
      width: 6px;
      margin-left: -3px;
      background: #ffffff;
      border: 1px solid #000000;
      border-radius: 2px;
      pointer-events: none;
    }
    .axis-input {
      flex: 0 0 64px;
      width: 64px;
      background: #1e1e1e;
      color: #e6e6e6;
      border: 1px solid #555;
      border-radius: 4px;
      padding: 4px 6px;
    }
    /* Native number spinners clash with the dark theme; the floating
       slider plus PageUp/PageDown cover stepping instead. */
    input[type="number"]::-webkit-outer-spin-button,
    input[type="number"]::-webkit-inner-spin-button {
      -webkit-appearance: none;
      margin: 0;
    }
    input[type="number"] {
      -moz-appearance: textfield;
      appearance: textfield;
    }
    input:focus-visible,
    select:focus-visible,
    button:focus-visible {
      outline: 1px solid #0e639c;
      outline-offset: 1px;
    }
    .axis-unit {
      flex: 0 0 20px;
      color: #9a9a9a;
      font-size: 11px;
    }
    .swatch-section-label {
      display: block;
      color: #9a9a9a;
      font-size: 11px;
      margin: 8px 0 4px;
    }
    .swatch-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      max-width: 264px;
    }
    .harmony-swatches {
      margin-bottom: 8px;
    }
    .palette-swatch {
      position: relative;
      width: 22px;
      height: 22px;
      border: 1px solid #555;
      border-radius: 3px;
      padding: 0;
      cursor: grab;
      touch-action: none;
    }
    .palette-swatch.drop-target {
      outline: 2px solid #0e639c;
      outline-offset: 1px;
    }
    .palette-swatch:hover {
      border-color: #0e639c;
    }
    .palette-toggle,
    .brush-toggle,
    .popup-close {
      flex: 0 0 auto;
      width: 22px;
      height: 22px;
      padding: 0;
      font-size: 12px;
      line-height: 1;
      background: transparent;
      color: #e6e6e6;
      border: 1px solid transparent;
      border-radius: 4px;
      cursor: pointer;
    }
    .popup-close {
      font-size: 15px;
    }
    .palette-toggle:hover,
    .brush-toggle:hover,
    .popup-close:hover {
      background: #3a3a3a;
    }
    .popup.palette-open {
      max-width: min(700px, 96vw);
    }
    .popup-main {
      min-width: 0;
      flex: 0 1 336px;
    }
    .popup.side-open.palette-open {
      max-width: min(970px, 96vw);
    }
    .palette-panel {
      width: 320px;
      max-width: 100%;
      min-width: 0;
      flex: 0 0 auto;
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-height: 0;
    }
    .palette-panel select {
      width: 100%;
      background: #1e1e1e;
      color: #e6e6e6;
      border: 1px solid #555;
      border-radius: 4px;
      padding: 4px 6px;
    }
    .palette-panel > button {
      background: #0e639c;
      color: #fff;
      border: none;
      border-radius: 4px;
      padding: 6px 12px;
      cursor: pointer;
    }
    .palette-panel > button:hover {
      background: #1177b3;
    }
    .palette-grid {
      display: grid;
      grid-template-columns: repeat(12, 1fr);
      gap: 4px;
      overflow-y: auto;
      min-height: 0;
    }
    .palette-grid .palette-swatch {
      width: 100%;
      height: auto;
      aspect-ratio: 1 / 1;
      box-sizing: border-box;
    }
    .popup.side-open {
      max-width: min(660px, 96vw);
    }
    .brush-side-panel {
      width: 250px;
      flex: 0 0 auto;
      overflow-y: auto;
      min-height: 0;
      box-sizing: border-box;
    }
    .palette-swatch .remove {
      position: absolute;
      top: -7px;
      right: -7px;
      z-index: 1;
      width: 14px;
      height: 14px;
      line-height: 12px;
      font-size: 10px;
      border-radius: 50%;
      border: 1px solid #555;
      background: #1e1e1e;
      color: #ccc;
      padding: 0;
      cursor: pointer;
    }
    .hex-row {
      display: flex;
      gap: 8px;
      align-items: center;
      margin-top: 10px;
    }
    .hex-row input {
      flex: 1 1 auto;
      min-width: 0;
      background: #1e1e1e;
      color: #e6e6e6;
      border: 1px solid #555;
      border-radius: 4px;
      padding: 4px 6px;
      font-family: monospace;
    }
    .hsv-wheel {
      position: relative;
      width: 200px;
      height: 200px;
      margin: 2px auto 10px;
      touch-action: none;
      user-select: none;
    }
    .hsv-ring {
      position: absolute;
      inset: 0;
      border-radius: 50%;
      background: conic-gradient(#ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000);
      cursor: pointer;
    }
    .hsv-ring:focus-visible {
      outline: 2px solid #0e639c;
      outline-offset: 2px;
    }
    .hsv-hole {
      position: absolute;
      left: 32px;
      top: 32px;
      width: 136px;
      height: 136px;
      border-radius: 50%;
      background: #2b2b2b;
      pointer-events: none;
    }
    .hsv-triangle {
      position: absolute;
      left: 32px;
      top: 32px;
      width: 136px;
      height: 136px;
      cursor: crosshair;
    }
    .hsv-triangle:focus-visible {
      outline: 2px solid #0e639c;
      outline-offset: 2px;
    }
    .hsv-disc-sampler,
    .hsv-square-sampler,
    .hsl-rect-sampler,
    .hsv-rect-sampler {
      position: relative;
      width: 200px;
      height: 200px;
      margin: 2px auto 10px;
      touch-action: none;
      user-select: none;
    }
    .hsv-disc {
      position: absolute;
      left: 0;
      top: 12px;
      width: 176px;
      height: 176px;
      border-radius: 50%;
      background:
        radial-gradient(circle closest-side, #ffffff 0%, rgba(255, 255, 255, 0) 100%),
        conic-gradient(#ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000);
      cursor: crosshair;
      touch-action: none;
    }
    .hsv-disc:focus-visible {
      outline: 2px solid #0e639c;
      outline-offset: 2px;
    }
    .hsv-disc-shade {
      position: absolute;
      inset: 0;
      border-radius: 50%;
      background: #000000;
      pointer-events: none;
    }
    .hsv-value-bar,
    .hsv-hue-bar,
    .hsl-sat-bar {
      position: absolute;
      left: 184px;
      top: 12px;
      width: 16px;
      height: 176px;
      box-sizing: border-box;
      border: 1px solid #555;
      border-radius: 4px;
      cursor: ns-resize;
      touch-action: none;
    }
    .hsv-value-bar:focus-visible,
    .hsv-hue-bar:focus-visible,
    .hsl-sat-bar:focus-visible {
      outline: 2px solid #0e639c;
      outline-offset: 1px;
    }
    .hsv-value-thumb,
    .hsv-hue-thumb,
    .hsl-sat-thumb {
      position: absolute;
      left: -3px;
      right: -3px;
      height: 6px;
      margin-top: -3px;
      box-sizing: border-box;
      background: #ffffff;
      border: 1px solid #000000;
      border-radius: 2px;
      pointer-events: none;
    }
    .hsv-square,
    .hsl-rect,
    .hsv-rect {
      position: absolute;
      left: 0;
      top: 12px;
      width: 176px;
      height: 176px;
      cursor: crosshair;
      touch-action: none;
    }
    .hsv-square:focus-visible,
    .hsl-rect:focus-visible,
    .hsv-rect:focus-visible {
      outline: 2px solid #0e639c;
      outline-offset: 2px;
    }
    .hsv-rect-value-bar {
      position: absolute;
      left: 184px;
      top: 12px;
      width: 16px;
      height: 176px;
      box-sizing: border-box;
      border: 1px solid #555;
      border-radius: 4px;
      cursor: ns-resize;
      touch-action: none;
    }
    .hsv-rect-value-bar:focus-visible {
      outline: 2px solid #0e639c;
      outline-offset: 1px;
    }
    .hsv-rect-value-thumb {
      position: absolute;
      left: -3px;
      right: -3px;
      height: 6px;
      margin-top: -3px;
      box-sizing: border-box;
      background: #ffffff;
      border: 1px solid #000000;
      border-radius: 2px;
      pointer-events: none;
    }
    .hsv-thumb {
      position: absolute;
      width: 12px;
      height: 12px;
      box-sizing: border-box;
      margin-left: -6px;
      margin-top: -6px;
      border-radius: 50%;
      background: transparent;
      border: 2px solid #ffffff;
      box-shadow: 0 0 0 1px #000000;
      pointer-events: none;
    }
    .harmony-marker {
      position: absolute;
      width: 8px;
      height: 8px;
      box-sizing: border-box;
      margin-left: -4px;
      margin-top: -4px;
      border: 1px solid #ffffff;
      box-shadow: 0 0 0 1px #000000;
      transform: rotate(45deg);
      pointer-events: none;
    }
  `;

  static properties = {
    value: { type: String },
    model: { type: String },
    sampler: { type: String },
    open: { type: Boolean },
    hideSwatch: { type: Boolean },
    switchOutOfBlack: { type: Boolean },
    switchOutOfBlackOnOpen: { type: Boolean },
    swatches: { attribute: false },
    recents: { attribute: false },
    hint: { type: String },
  };

  declare value: string;
  declare model: GnumarusColorModelId;
  declare sampler: GnumarusColorSamplerId;
  declare open: boolean;
  /** Hide the inline swatch toggle button (the popup still opens programmatically). */
  declare hideSwatch: boolean;
  /** Switch out of black to a vivid color when changing models on black. */
  declare switchOutOfBlack: boolean;
  /** Switch out of black to a vivid color when the picker is opened on pure black. */
  declare switchOutOfBlackOnOpen: boolean;
  /** Saved swatch palette (hex colors), owned by the host shell. */
  declare swatches: string[];
  /** Recently used colors (hex), owned by the host shell. */
  declare recents: string[];
  /** Optional tooltip shown on the color swatch instead of the default pick text. */
  declare hint: string;

  /** Rounded output color used for hex/CSS/events (and alpha). */
  private rgba: GnumarusRgbaBytes = { r: 0, g: 0, b: 0, a: 255 };
  /** Unquantized working sRGB channels (0..1) so edits do not feed rounded bytes back into hue/saturation. */
  private rgb01: GnumarusRgb01 = { r: 0, g: 0, b: 0 };
  private modelValues: number[] = [0, 0, 0];
  /** Tracked hue for the HSV triangle, kept across achromatic colors. */
  private hsvHue = 0;
  /** Tracked saturation, kept across black so the value bar restores it. */
  private hsvSat = 0;
  /** Tracked HSL saturation, kept across white/black/gray for the rectangle sampler. */
  private hslSat = 0;
  private popupPos: { left: number; top: number } | null = null;
  /** Active popup drag cleanup, or null when not dragging. */
  private popupDragCleanup: (() => void) | null = null;
  /** Color harmony scheme shown in the Harmony dropdown (off hides the harmony swatches). */
  private harmony: GnumarusColorHarmonyId = "off";
  /** Image palette panel open (arrow top-right of the popup). */
  private paletteOpen = false;
  /** Brush settings side panel open (arrow top-left of the popup). */
  private brushPanelOpen = true;
  /** Image palette entries (null = default procedural palette). */
  private paletteColors: GnumarusPaletteEntry[] | null = null;
  /** Image palette sort: criterion plus direction, or manual drag order (the default). */
  private paletteSort:
    | "hue-asc"
    | "hue-desc"
    | "saturation-asc"
    | "saturation-desc"
    | "brightness-asc"
    | "brightness-desc"
    | "lightness-asc"
    | "lightness-desc"
    | "custom" = "custom";
  /** Manual palette order from drag-and-drop (shown when sort is "custom"). */
  private customPaletteOrder: GnumarusPaletteEntry[] | null = null;
  /** Active palette drag (indices into the displayed list), or null. */
  private paletteDrag: { from: number; over: number; moved: boolean; startX: number; startY: number } | null = null;
  /** Suppress the click that follows a palette drag-and-drop. */
  private suppressPaletteClick = false;
  /** Keep the exact switched model axes across the render triggered by the model change. */
  private preserveSwitchedValues = false;
  /**
   * Raw text of the axis input the user is typing in. Live-applying every
   * keystroke re-renders the inputs with formatted values (e.g. "1" becomes
   * "1.0"), which fights multi-digit typing; the draft is restored after
   * each render until the edit commits (change/blur) or focus leaves.
   */
  private axisDraft: { axisKey: string; text: string } | null = null;

  constructor() {
    super();
    this.value = "#000000";
    this.model = "hsl";
    this.sampler = "triangle";
    this.harmony = "off";
    this.open = false;
    this.hideSwatch = false;
    this.switchOutOfBlack = true;
    this.switchOutOfBlackOnOpen = false;
    this.swatches = [];
    this.recents = [];
    this.hint = "";
    this.syncFromValue(this.value, "hsl");
  }

  private get def(): GnumarusColorModelDef {
    return getColorModelDef(this.model);
  }

  /** Set the working color from rounded bytes (external hex, swatch, palette, typed hex). */
  private setRgbBytes(color: GnumarusRgbaBytes, model: GnumarusColorModelId = this.model): void {
    this.rgba = { r: color.r, g: color.g, b: color.b, a: color.a };
    this.rgb01 = rgbBytesToRgb01(color);
    this.modelValues = rgb01ToModelAxes(this.rgb01, this.rgba.a, model);
  }

  private syncFromValue(hex: string, model: GnumarusColorModelId): void {
    const parsed = parseHexToRgbaBytes(hex);
    if (parsed === null) {
      return;
    }
    this.setRgbBytes(parsed, model);
    this.trackHsvHue();
  }

  protected willUpdate(changed: Map<string, unknown>): void {
    if (changed.has("model")) {
      if (!isColorModelId(this.model)) {
        this.model = "hsl";
      }
    }
    if (
      changed.has("sampler") &&
      this.sampler !== "triangle" &&
      this.sampler !== "circle" &&
      this.sampler !== "rybCircle" &&
      this.sampler !== "square" &&
      this.sampler !== "rectangle" &&
      this.sampler !== "hsvRect"
    ) {
      this.sampler = "triangle";
    }
    if (changed.has("value") || changed.has("model")) {
      const parsed = parseHexToRgbaBytes(this.value);
      if (parsed !== null) {
        const same =
          parsed.r === this.rgba.r && parsed.g === this.rgba.g && parsed.b === this.rgba.b && parsed.a === this.rgba.a;
        if (!same) {
          this.syncFromValue(this.value, this.model);
        } else if (changed.has("model") && !this.preserveSwitchedValues) {
          this.modelValues = rgb01ToModelAxes(this.rgb01, this.rgba.a, this.model);
        }
      }
    }
    if (changed.has("model")) {
      this.preserveSwitchedValues = false;
    }
  }

  private pickSwatch(hex: string): void {
    const parsed = parseHexToRgbaBytes(hex);
    if (parsed === null) {
      return;
    }
    this.setRgbBytes(parsed);
    this.trackHsvHue();
    this.emitChange();
    this.emitCommit();
  }

  private editSwatches(kind: "add" | "remove", hex?: string): void {
    this.dispatchEvent(
      new CustomEvent("gnumarus-swatches-edit", {
        detail: kind === "add" ? { kind } : { kind, hex },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private emitChange(): void {
    this.value = rgbaBytesToHex(this.rgba);
    this.dispatchEvent(
      new CustomEvent("gnumarus-color-change", {
        detail: { value: this.value },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Announce a finished color gesture (pointerup, committed input, discrete pick). */
  private emitCommit(): void {
    this.dispatchEvent(
      new CustomEvent("gnumarus-color-commit", {
        detail: { value: rgbaBytesToHex(this.rgba) },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private applyModelValues(values: number[]): void {
    const rgb = clampRgb01(modelAxesToRgb01(this.model, values));
    const alpha = modelAlphaFromValues(this.model, values, this.rgba.a);
    this.rgb01 = rgb;
    this.rgba = rgb01ToRgbaBytes(rgb, alpha);
    this.modelValues = [...values];
    this.trackHsvHue();
    this.emitChange();
    // Re-render even when the hex output did not change (e.g. editing hue
    // or saturation while value/lightness is zero), so thumbs and inputs
    // always reflect the edited model values.
    this.requestUpdate();
  }

  /** Keep the triangle hue across achromatic colors (where hue is undefined). */
  private trackHsvHue(): void {
    const hsv = rgb01ToHsv(this.rgb01.r, this.rgb01.g, this.rgb01.b);
    if (hsv.v > COLOR_ACHROMATIC_EPSILON) {
      this.hsvSat = hsv.s;
      if (hsv.s > COLOR_ACHROMATIC_EPSILON) {
        this.hsvHue = ((hsv.h % 360) + 360) % 360;
      }
    }
    this.trackHslSat();
  }

  /** Keep HSL saturation across white/black/gray where it is undefined. */
  private trackHslSat(): void {
    const hsl = rgb01ToHsl(this.rgb01.r, this.rgb01.g, this.rgb01.b);
    if (hsl.l > COLOR_ACHROMATIC_EPSILON && hsl.l < 1 - COLOR_ACHROMATIC_EPSILON) {
      this.hslSat = hsl.s;
    }
  }

  /** Apply an HSV edit, preserving alpha and syncing the selected model. */
  private applyHsv(h: number, s: number, v: number): void {
    const hue = ((h % 360) + 360) % 360;
    const sat = Math.min(1, Math.max(0, s));
    const val = Math.min(1, Math.max(0, v));
    this.hsvHue = hue;
    this.hsvSat = sat;
    const rgb = clampRgb01(hsvToRgb01(hue, sat, val));
    this.rgb01 = rgb;
    this.rgba = rgb01ToRgbaBytes(rgb, this.rgba.a);
    this.trackHslSat();
    this.modelValues = rgb01ToModelAxes(rgb, this.rgba.a, this.model);
    this.emitChange();
    this.requestUpdate();
  }

  /** Apply an HSL edit (rectangle/saturation bar), preserving alpha and syncing the model. */
  private applyHsl(h: number, s: number, l: number): void {
    const hue = ((h % 360) + 360) % 360;
    const sat = Math.min(1, Math.max(0, s));
    const light = Math.min(1, Math.max(0, l));
    this.hsvHue = hue;
    this.hslSat = sat;
    const rgb = clampRgb01(hslToRgb01(hue, sat, light));
    this.rgb01 = rgb;
    this.rgba = rgb01ToRgbaBytes(rgb, this.rgba.a);
    const hsv = rgb01ToHsv(rgb.r, rgb.g, rgb.b);
    if (hsv.v > COLOR_ACHROMATIC_EPSILON) {
      this.hsvSat = hsv.s;
    }
    this.modelValues = rgb01ToModelAxes(rgb, this.rgba.a, this.model);
    this.emitChange();
    this.requestUpdate();
  }

  private currentHsv(): { h: number; s: number; v: number } {
    const hsv = rgb01ToHsv(this.rgb01.r, this.rgb01.g, this.rgb01.b);
    return { h: this.hsvHue, s: hsv.s, v: hsv.v };
  }

  /** Circle/square sampler HSV: keeps saturation across black for bars and square. */
  private currentTrackedHsv(): { h: number; s: number; v: number } {
    const current = this.currentHsv();
    return {
      h: current.h,
      s: current.v > COLOR_ACHROMATIC_EPSILON ? current.s : this.hsvSat,
      v: current.v,
    };
  }

  /** Rectangle sampler HSL: keeps saturation across white/black/gray. */
  private currentHsl(): { h: number; s: number; l: number } {
    const hsl = rgb01ToHsl(this.rgb01.r, this.rgb01.g, this.rgb01.b);
    const s =
      hsl.l > COLOR_ACHROMATIC_EPSILON && hsl.l < 1 - COLOR_ACHROMATIC_EPSILON ? hsl.s : this.hslSat;
    return { h: this.hsvHue, s, l: hsl.l };
  }

  /** Current HSV without tracked achromatic fallbacks (for hue edits and pointer handlers). */
  private actualHsv(): { h: number; s: number; v: number } {
    return rgb01ToHsv(this.rgb01.r, this.rgb01.g, this.rgb01.b);
  }

  private onHsvRingPointerDown(event: PointerEvent): void {
    const ring = event.currentTarget as HTMLElement | null;
    if (ring === null) {
      return;
    }
    event.preventDefault();
    ring.setPointerCapture(event.pointerId);
    const apply = (clientX: number, clientY: number): void => {
      const rect = ring.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return;
      }
      const hue = hsvWheelHue(clientX - (rect.left + rect.width / 2), clientY - (rect.top + rect.height / 2));
      const current = this.actualHsv();
      this.applyHsv(hue, current.s, current.v);
    };
    apply(event.clientX, event.clientY);
    const move = (moveEvent: PointerEvent): void => {
      apply(moveEvent.clientX, moveEvent.clientY);
    };
    const up = (): void => {
      ring.removeEventListener("pointermove", move);
      ring.removeEventListener("pointerup", up);
      ring.removeEventListener("pointercancel", up);
      this.emitCommit();
    };
    ring.addEventListener("pointermove", move);
    ring.addEventListener("pointerup", up);
    ring.addEventListener("pointercancel", up);
  }

  private onHsvTrianglePointerDown(event: PointerEvent): void {
    const triangle = event.currentTarget as unknown as { getBoundingClientRect(): DOMRect } | null;
    if (triangle === null) {
      return;
    }
    event.preventDefault();
    (triangle as unknown as Element).setPointerCapture?.(event.pointerId);
    const apply = (clientX: number, clientY: number): void => {
      const rect = triangle.getBoundingClientRect();
      if (!(rect.width > 0) || !(rect.height > 0)) {
        return;
      }
      const localX = ((clientX - rect.left) / rect.width) * HSV_TRIANGLE_SIZE;
      const localY = ((clientY - rect.top) / rect.height) * HSV_TRIANGLE_SIZE;
      const { s, v } = trianglePointToSv(localX, localY, HSV_SV_TRIANGLE);
      this.applyHsv(this.hsvHue, s, v);
    };
    apply(event.clientX, event.clientY);
    const move = (moveEvent: PointerEvent): void => {
      apply(moveEvent.clientX, moveEvent.clientY);
    };
    const up = (): void => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      this.emitCommit();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  private onHsvDiscPointerDown(event: PointerEvent): void {
    const disc = event.currentTarget as HTMLElement | null;
    if (disc === null) {
      return;
    }
    event.preventDefault();
    disc.setPointerCapture?.(event.pointerId);
    const apply = (clientX: number, clientY: number): void => {
      const rect = disc.getBoundingClientRect();
      if (!(rect.width > 0) || !(rect.height > 0)) {
        return;
      }
      const dx = (clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      const dy = (clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
      const point = hsvDiscHueSat(dx, dy);
      const current = this.actualHsv();
      const hue = Math.hypot(dx, dy) < 1e-6 ? this.hsvHue : point.h;
      this.applyHsv(hue, point.s, current.v);
    };
    apply(event.clientX, event.clientY);
    const move = (moveEvent: PointerEvent): void => {
      apply(moveEvent.clientX, moveEvent.clientY);
    };
    const up = (): void => {
      disc.removeEventListener("pointermove", move);
      disc.removeEventListener("pointerup", up);
      disc.removeEventListener("pointercancel", up);
      this.emitCommit();
    };
    disc.addEventListener("pointermove", move);
    disc.addEventListener("pointerup", up);
    disc.addEventListener("pointercancel", up);
  }

  private onHsvDiscKeyDown(event: KeyboardEvent): void {
    const hueStep = event.shiftKey ? 10 : 1;
    const satStep = event.shiftKey ? 0.1 : 0.01;
    const current = this.currentTrackedHsv();
    let h = current.h;
    let sat = current.s;
    if (event.key === "ArrowLeft") {
      h -= hueStep;
    } else if (event.key === "ArrowRight") {
      h += hueStep;
    } else if (event.key === "ArrowUp") {
      sat += satStep;
    } else if (event.key === "ArrowDown") {
      sat -= satStep;
    } else {
      return;
    }
    event.preventDefault();
    this.applyHsv(h, sat, current.v);
    this.emitCommit();
  }

  private onRybDiscPointerDown(event: PointerEvent): void {
    const disc = event.currentTarget as HTMLElement | null;
    if (disc === null) {
      return;
    }
    event.preventDefault();
    disc.setPointerCapture?.(event.pointerId);
    const apply = (clientX: number, clientY: number): void => {
      const rect = disc.getBoundingClientRect();
      if (!(rect.width > 0) || !(rect.height > 0)) {
        return;
      }
      const dx = (clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      const dy = (clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
      const point = rybDiscHueSat(dx, dy);
      const current = this.actualHsv();
      const hue = Math.hypot(dx, dy) < 1e-6 ? this.hsvHue : point.h;
      this.applyHsv(hue, point.s, current.v);
    };
    apply(event.clientX, event.clientY);
    const move = (moveEvent: PointerEvent): void => {
      apply(moveEvent.clientX, moveEvent.clientY);
    };
    const up = (): void => {
      disc.removeEventListener("pointermove", move);
      disc.removeEventListener("pointerup", up);
      disc.removeEventListener("pointercancel", up);
      this.emitCommit();
    };
    disc.addEventListener("pointermove", move);
    disc.addEventListener("pointerup", up);
    disc.addEventListener("pointercancel", up);
  }

  private onHsvValuePointerDown(event: PointerEvent): void {
    const bar = event.currentTarget as HTMLElement | null;
    if (bar === null) {
      return;
    }
    event.preventDefault();
    bar.setPointerCapture?.(event.pointerId);
    const apply = (clientY: number): void => {
      const rect = bar.getBoundingClientRect();
      if (!(rect.height > 0)) {
        return;
      }
      const t = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
      const current = this.currentTrackedHsv();
      this.applyHsv(current.h, current.s, 1 - t);
    };
    apply(event.clientY);
    const move = (moveEvent: PointerEvent): void => {
      apply(moveEvent.clientY);
    };
    const up = (): void => {
      bar.removeEventListener("pointermove", move);
      bar.removeEventListener("pointerup", up);
      bar.removeEventListener("pointercancel", up);
      this.emitCommit();
    };
    bar.addEventListener("pointermove", move);
    bar.addEventListener("pointerup", up);
    bar.addEventListener("pointercancel", up);
  }

  private onHsvValueKeyDown(event: KeyboardEvent): void {
    const step = event.shiftKey ? 0.1 : 0.01;
    const current = this.currentTrackedHsv();
    let v = current.v;
    if (event.key === "ArrowUp" || event.key === "ArrowRight") {
      v += step;
    } else if (event.key === "ArrowDown" || event.key === "ArrowLeft") {
      v -= step;
    } else if (event.key === "Home") {
      v = 1;
    } else if (event.key === "End") {
      v = 0;
    } else {
      return;
    }
    event.preventDefault();
    this.applyHsv(current.h, current.s, v);
    this.emitCommit();
  }

  private onHsvSquarePointerDown(event: PointerEvent): void {
    const square = event.currentTarget as HTMLElement | null;
    if (square === null) {
      return;
    }
    event.preventDefault();
    square.setPointerCapture?.(event.pointerId);
    const apply = (clientX: number, clientY: number): void => {
      const rect = square.getBoundingClientRect();
      if (!(rect.width > 0) || !(rect.height > 0)) {
        return;
      }
      const point = hsvSquareSv((clientX - rect.left) / rect.width, (clientY - rect.top) / rect.height);
      this.applyHsv(this.hsvHue, point.s, point.v);
    };
    apply(event.clientX, event.clientY);
    const move = (moveEvent: PointerEvent): void => {
      apply(moveEvent.clientX, moveEvent.clientY);
    };
    const up = (): void => {
      square.removeEventListener("pointermove", move);
      square.removeEventListener("pointerup", up);
      square.removeEventListener("pointercancel", up);
      this.emitCommit();
    };
    square.addEventListener("pointermove", move);
    square.addEventListener("pointerup", up);
    square.addEventListener("pointercancel", up);
  }

  private onHsvSquareKeyDown(event: KeyboardEvent): void {
    const step = event.shiftKey ? 0.1 : 0.01;
    const current = this.currentTrackedHsv();
    let s = current.s;
    let v = current.v;
    if (event.key === "ArrowLeft") {
      s -= step;
    } else if (event.key === "ArrowRight") {
      s += step;
    } else if (event.key === "ArrowUp") {
      v += step;
    } else if (event.key === "ArrowDown") {
      v -= step;
    } else {
      return;
    }
    event.preventDefault();
    this.applyHsv(current.h, s, v);
    this.emitCommit();
  }

  private onHsvHueBarPointerDown(event: PointerEvent): void {
    const bar = event.currentTarget as HTMLElement | null;
    if (bar === null) {
      return;
    }
    event.preventDefault();
    bar.setPointerCapture?.(event.pointerId);
    const apply = (clientY: number): void => {
      const rect = bar.getBoundingClientRect();
      if (!(rect.height > 0)) {
        return;
      }
      const t = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
      const hue = t >= 1 ? 359.9 : t * 360;
      const current = this.currentTrackedHsv();
      this.applyHsv(hue, current.s, current.v);
    };
    apply(event.clientY);
    const move = (moveEvent: PointerEvent): void => {
      apply(moveEvent.clientY);
    };
    const up = (): void => {
      bar.removeEventListener("pointermove", move);
      bar.removeEventListener("pointerup", up);
      bar.removeEventListener("pointercancel", up);
      this.emitCommit();
    };
    bar.addEventListener("pointermove", move);
    bar.addEventListener("pointerup", up);
    bar.addEventListener("pointercancel", up);
  }

  private onHsvHueBarKeyDown(event: KeyboardEvent): void {
    const step = event.shiftKey ? 10 : 1;
    const current = this.currentTrackedHsv();
    let h = current.h;
    if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      h -= step;
    } else if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      h += step;
    } else if (event.key === "Home") {
      h = 0;
    } else if (event.key === "End") {
      h = 359.9;
    } else {
      return;
    }
    event.preventDefault();
    this.applyHsv(h, current.s, current.v);
    this.emitCommit();
  }

  private onHsvRectPointerDown(event: PointerEvent): void {
    const rect = event.currentTarget as HTMLElement | null;
    if (rect === null) {
      return;
    }
    event.preventDefault();
    rect.setPointerCapture?.(event.pointerId);
    const apply = (clientX: number, clientY: number): void => {
      const box = rect.getBoundingClientRect();
      if (!(box.width > 0) || !(box.height > 0)) {
        return;
      }
      const point = hsvRectangleHueSat((clientX - box.left) / box.width, (clientY - box.top) / box.height);
      const current = this.currentTrackedHsv();
      this.applyHsv(point.h, point.s, current.v);
    };
    apply(event.clientX, event.clientY);
    const move = (moveEvent: PointerEvent): void => {
      apply(moveEvent.clientX, moveEvent.clientY);
    };
    const up = (): void => {
      rect.removeEventListener("pointermove", move);
      rect.removeEventListener("pointerup", up);
      rect.removeEventListener("pointercancel", up);
      this.emitCommit();
    };
    rect.addEventListener("pointermove", move);
    rect.addEventListener("pointerup", up);
    rect.addEventListener("pointercancel", up);
  }

  private onHsvRectKeyDown(event: KeyboardEvent): void {
    const hueStep = event.shiftKey ? 10 : 1;
    const satStep = event.shiftKey ? 0.1 : 0.01;
    const current = this.currentTrackedHsv();
    let h = current.h;
    let sat = current.s;
    if (event.key === "ArrowLeft") {
      h -= hueStep;
    } else if (event.key === "ArrowRight") {
      h += hueStep;
    } else if (event.key === "ArrowUp") {
      sat += satStep;
    } else if (event.key === "ArrowDown") {
      sat -= satStep;
    } else {
      return;
    }
    event.preventDefault();
    this.applyHsv(h, sat, current.v);
    this.emitCommit();
  }

  private onHslRectPointerDown(event: PointerEvent): void {
    const rect = event.currentTarget as HTMLElement | null;
    if (rect === null) {
      return;
    }
    event.preventDefault();
    rect.setPointerCapture?.(event.pointerId);
    const apply = (clientX: number, clientY: number): void => {
      const box = rect.getBoundingClientRect();
      if (!(box.width > 0) || !(box.height > 0)) {
        return;
      }
      const point = hslRectangleHueLight((clientX - box.left) / box.width, (clientY - box.top) / box.height);
      const current = this.currentHsl();
      this.applyHsl(point.h, current.s, point.l);
    };
    apply(event.clientX, event.clientY);
    const move = (moveEvent: PointerEvent): void => {
      apply(moveEvent.clientX, moveEvent.clientY);
    };
    const up = (): void => {
      rect.removeEventListener("pointermove", move);
      rect.removeEventListener("pointerup", up);
      rect.removeEventListener("pointercancel", up);
      this.emitCommit();
    };
    rect.addEventListener("pointermove", move);
    rect.addEventListener("pointerup", up);
    rect.addEventListener("pointercancel", up);
  }

  private onHslRectKeyDown(event: KeyboardEvent): void {
    const hueStep = event.shiftKey ? 10 : 1;
    const lightStep = event.shiftKey ? 0.1 : 0.01;
    const current = this.currentHsl();
    let h = current.h;
    let l = current.l;
    if (event.key === "ArrowLeft") {
      h -= hueStep;
    } else if (event.key === "ArrowRight") {
      h += hueStep;
    } else if (event.key === "ArrowUp") {
      l += lightStep;
    } else if (event.key === "ArrowDown") {
      l -= lightStep;
    } else {
      return;
    }
    event.preventDefault();
    this.applyHsl(h, current.s, l);
    this.emitCommit();
  }

  private onHslSatPointerDown(event: PointerEvent): void {
    const bar = event.currentTarget as HTMLElement | null;
    if (bar === null) {
      return;
    }
    event.preventDefault();
    bar.setPointerCapture?.(event.pointerId);
    const apply = (clientY: number): void => {
      const box = bar.getBoundingClientRect();
      if (!(box.height > 0)) {
        return;
      }
      const t = Math.min(1, Math.max(0, (clientY - box.top) / box.height));
      const current = this.currentHsl();
      this.applyHsl(current.h, 1 - t, current.l);
    };
    apply(event.clientY);
    const move = (moveEvent: PointerEvent): void => {
      apply(moveEvent.clientY);
    };
    const up = (): void => {
      bar.removeEventListener("pointermove", move);
      bar.removeEventListener("pointerup", up);
      bar.removeEventListener("pointercancel", up);
      this.emitCommit();
    };
    bar.addEventListener("pointermove", move);
    bar.addEventListener("pointerup", up);
    bar.addEventListener("pointercancel", up);
  }

  private onHslSatKeyDown(event: KeyboardEvent): void {
    const step = event.shiftKey ? 0.1 : 0.01;
    const current = this.currentHsl();
    let s = current.s;
    if (event.key === "ArrowUp" || event.key === "ArrowRight") {
      s += step;
    } else if (event.key === "ArrowDown" || event.key === "ArrowLeft") {
      s -= step;
    } else if (event.key === "Home") {
      s = 1;
    } else if (event.key === "End") {
      s = 0;
    } else {
      return;
    }
    event.preventDefault();
    this.applyHsl(current.h, s, current.l);
    this.emitCommit();
  }

  private onHsvRingKeyDown(event: KeyboardEvent): void {
    let delta = 0;
    if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      delta = event.shiftKey ? -10 : -1;
    } else if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      delta = event.shiftKey ? 10 : 1;
    } else if (event.key === "Home") {
      const current = this.actualHsv();
      this.applyHsv(0, current.s, current.v);
      event.preventDefault();
      this.emitCommit();
      return;
    } else if (event.key === "End") {
      const currentEnd = this.actualHsv();
      this.applyHsv(359.9, currentEnd.s, currentEnd.v);
      event.preventDefault();
      this.emitCommit();
      return;
    } else {
      return;
    }
    event.preventDefault();
    const current = this.actualHsv();
    this.applyHsv(this.hsvHue + delta, current.s, current.v);
    this.emitCommit();
  }

  private onHsvTriangleKeyDown(event: KeyboardEvent): void {
    const step = event.shiftKey ? 0.1 : 0.01;
    const current = this.currentHsv();
    let s = current.s;
    let v = current.v;
    if (event.key === "ArrowLeft") {
      s -= step;
    } else if (event.key === "ArrowRight") {
      s += step;
    } else if (event.key === "ArrowUp") {
      v += step;
    } else if (event.key === "ArrowDown") {
      v -= step;
    } else {
      return;
    }
    event.preventDefault();
    this.applyHsv(current.h, s, v);
    this.emitCommit();
  }

  protected updated(changed: Map<string, unknown>): void {
    // Opening on black with a switchable model can apply the same
    // switch-out adjustment as changing models, behind its own opt-in
    // setting (default off so opening the picker leaves the color alone).
    if (changed.get("open") === false && this.open) {
      this.maybeSwitchOutOfBlackOnOpen();
    }
    this.restoreAxisDraft();
  }

  /**
   * Re-apply the in-progress axis text after a re-render: Lit's `.value`
   * binding would otherwise overwrite what the user just typed with the
   * formatted model value (typing "123" becomes "1.0" + "23"). Only the
   * focused input is restored; anything else is a genuine programmatic
   * change (bar drag, model switch) and keeps the formatted value.
   */
  private restoreAxisDraft(): void {
    const draft = this.axisDraft;
    if (draft === null) {
      return;
    }
    const root = this.shadowRoot;
    const input = root?.querySelector(`input.axis-input[data-axis="${draft.axisKey}"]`) as HTMLInputElement | null;
    if (input === null || root?.activeElement !== input) {
      this.axisDraft = null;
      return;
    }
    if (input.value !== draft.text) {
      input.value = draft.text;
    }
  }

  /** Apply the opening black switch-out for the current model, if applicable. */
  private maybeSwitchOutOfBlackOnOpen(): void {
    if (!this.switchOutOfBlackOnOpen) {
      return;
    }
    const switched = blackSwitchModelValues(this.model, this.rgba, this.hsvHue);
    if (switched !== null) {
      this.applyModelValues(switched);
    }
  }

  private onSamplerSelect(event: Event): void {
    const target = event.target as HTMLSelectElement | null;
    const next = target?.value;
    if (
      next === "triangle" ||
      next === "circle" ||
      next === "rybCircle" ||
      next === "square" ||
      next === "rectangle" ||
      next === "hsvRect"
    ) {
      this.sampler = next;
    }
  }

  private onHarmonySelect(event: Event): void {
    const target = event.target as HTMLSelectElement | null;
    const next = target?.value;
    if (isColorHarmonyId(next) && next !== this.harmony) {
      this.harmony = next;
      this.requestUpdate();
    }
  }

  private onModelSelect(event: Event): void {
    const target = event.target as HTMLSelectElement | null;
    const next = target?.value ?? "hsv";
    if (!isColorModelId(next) || next === this.model) {
      return;
    }
    this.model = next;
    if (this.switchOutOfBlack) {
      const switched = blackSwitchModelValues(next, this.rgba, this.hsvHue);
      if (switched !== null) {
        this.preserveSwitchedValues = true;
        this.applyModelValues(switched);
        return;
      }
    }
    this.modelValues = rgb01ToModelAxes(this.rgb01, this.rgba.a, next);
  }

  private onAxisInput(axisIndex: number, event: Event): void {
    const def = this.def;
    const axis = def.axes[axisIndex];
    if (axis === undefined) {
      return;
    }
    const target = event.target as HTMLInputElement | null;
    if (target === null) {
      return;
    }
    // Live feedback while typing: apply valid values, ignore the rest.
    // The raw text is kept as a draft so the re-render below does not
    // overwrite the keystroke with the formatted value (see updated()).
    const parsed = parseAxisInput(target.value, axis);
    if (parsed === null) {
      this.axisDraft = null;
      return;
    }
    this.axisDraft = { axisKey: axis.key, text: target.value };
    const next = [...this.modelValues];
    next[axisIndex] = parsed;
    this.applyModelValues(next);
  }

  private onAxisChange(axisIndex: number, event: Event): void {
    this.axisDraft = null;
    const def = this.def;
    const axis = def.axes[axisIndex];
    if (axis === undefined) {
      return;
    }
    const target = event.target as HTMLInputElement | null;
    if (target === null) {
      return;
    }
    // Commit on blur/Enter: snap invalid text back to the current value.
    // The formatted value is written directly because Lit skips the
    // `.value` binding when its expression did not change since the last
    // render (exactly the case after draft-preserving keystrokes).
    const parsed = parseAxisInput(target.value, axis);
    if (parsed === null) {
      target.value = formatAxisValue(this.modelValues[axisIndex] ?? axis.min, axis);
      return;
    }
    const next = [...this.modelValues];
    next[axisIndex] = parsed;
    this.applyModelValues(next);
    target.value = formatAxisValue(parsed, axis);
    this.emitCommit();
  }

  private valueFromPointer(axisIndex: number, clientX: number, bar: HTMLElement): number | null {
    const rect = bar.getBoundingClientRect();
    if (rect.width <= 0) {
      return null;
    }
    const t = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const axis = this.def.axes[axisIndex];
    if (axis === undefined) {
      return null;
    }
    const raw = axis.min + t * (axis.max - axis.min);
    if (axis.unit === "degrees") {
      return raw >= 360 ? 359.9 : raw;
    }
    if (axis.unit === "byte") {
      return Math.round(raw);
    }
    const factor = 10 ** axis.decimals;
    return Math.round(raw * factor) / factor;
  }

  private onBarPointerDown(axisIndex: number, event: PointerEvent): void {
    const bar = event.currentTarget as HTMLElement | null;
    if (bar === null) {
      return;
    }
    event.preventDefault();
    bar.setPointerCapture(event.pointerId);
    const start = (clientX: number): void => {
      const nextValue = this.valueFromPointer(axisIndex, clientX, bar);
      if (nextValue === null) {
        return;
      }
      const next = [...this.modelValues];
      next[axisIndex] = nextValue;
      this.applyModelValues(next);
    };
    start(event.clientX);
    const move = (moveEvent: PointerEvent): void => {
      start(moveEvent.clientX);
    };
    const up = (): void => {
      bar.removeEventListener("pointermove", move);
      bar.removeEventListener("pointerup", up);
      bar.removeEventListener("pointercancel", up);
      this.emitCommit();
    };
    bar.addEventListener("pointermove", move);
    bar.addEventListener("pointerup", up);
    bar.addEventListener("pointercancel", up);
  }

  private onBarKeyDown(axisIndex: number, event: KeyboardEvent): void {
    const axis = this.def.axes[axisIndex];
    if (axis === undefined) {
      return;
    }
    const step = axis.unit === "byte" || axis.unit === "degrees" ? 1 : 10 ** -axis.decimals;
    const big = event.shiftKey ? step * 10 : step;
    let delta = 0;
    if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      delta = -big;
    } else if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      delta = big;
    } else if (event.key === "Home") {
      const next = [...this.modelValues];
      next[axisIndex] = axis.min;
      this.applyModelValues(next);
      this.emitCommit();
      event.preventDefault();
      return;
    } else if (event.key === "End") {
      const next = [...this.modelValues];
      next[axisIndex] = axis.unit === "degrees" ? 359.9 : axis.max;
      this.applyModelValues(next);
      this.emitCommit();
      event.preventDefault();
      return;
    } else {
      return;
    }
    event.preventDefault();
    const current = this.modelValues[axisIndex] ?? axis.min;
    let nextValue = current + delta;
    if (axis.unit === "degrees") {
      nextValue = ((nextValue % 360) + 360) % 360;
      if (nextValue >= 360) {
        nextValue = 359.9;
      }
    } else if (axis.unit === "byte") {
      nextValue = Math.round(Math.min(axis.max, Math.max(axis.min, nextValue)));
    } else {
      nextValue = Math.round(Math.min(axis.max, Math.max(axis.min, nextValue)) * 10) / 10;
    }
    const next = [...this.modelValues];
    next[axisIndex] = nextValue;
    this.applyModelValues(next);
    this.emitCommit();
  }

  private onHexInput(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    if (target === null) {
      return;
    }
    const parsed = parseHexToRgbaBytes(target.value);
    if (parsed === null) {
      return;
    }
    this.setRgbBytes(parsed);
    this.trackHsvHue();
    this.emitChange();
  }

  private onHexChange(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    if (target === null) {
      return;
    }
    if (parseHexToRgbaBytes(target.value) === null) {
      target.value = rgbaBytesToHex(this.rgba);
    }
    this.emitCommit();
  }

  /** Whether the host provides side-panel content (paint brush settings). */
  private get hasSidePanel(): boolean {
    return this.querySelector('[slot="side-panel"]') !== null;
  }

  /** Open the popup at a viewport position (e.g. canvas right-click). */
  openAt(clientX: number, clientY: number): void {
    this.cancelPopupDrag();
    const zoom = readRootZoom();
    this.open = true;
    const sideOpen = this.hasSidePanel && this.brushPanelOpen;
    const reserve = sideOpen ? 660 : this.paletteOpen ? 556 : 380;
    this.popupPos = {
      left: Math.min(clientX + 8, Math.max(8, window.innerWidth - reserve)) / zoom,
      top: Math.min(clientY, Math.max(8, window.innerHeight - 420)) / zoom,
    };
    this.requestUpdate();
    void this.updateComplete.then(() => {
      if (!this.open || this.popupPos === null) {
        return;
      }
      const dialog = this.shadowRoot?.querySelector(".popup") as HTMLElement | null;
      if (dialog === null) {
        return;
      }
      const overflow = dialog.getBoundingClientRect().bottom - window.innerHeight + 8;
      if (overflow > 0) {
        const scale = readRootZoom();
        this.popupPos = {
          left: this.popupPos.left,
          top: Math.max(8 / scale, this.popupPos.top - overflow / scale),
        };
        this.requestUpdate();
      }
    });
    window.addEventListener("keydown", this.onDocumentKeyDown);
  }

  private toggleOpen(): void {
    this.open = !this.open;
    if (this.open) {
      this.cancelPopupDrag();
      const swatch = this.shadowRoot?.querySelector(".swatch") as HTMLElement | null;
      if (swatch !== null) {
        const rect = swatch.getBoundingClientRect();
        const zoom = readRootZoom();
        this.popupPos = {
          left: Math.min(rect.right + 8, Math.max(8, window.innerWidth - 380)) / zoom,
          top: Math.min(rect.top, Math.max(8, window.innerHeight - 420)) / zoom,
        };
      }
      // The content height varies (swatches/recents grow the popup), so
      // re-measure after render and pull the popup up when it would
      // otherwise spill below the viewport with no way to scroll to it.
      void this.updateComplete.then(() => {
        if (!this.open || this.popupPos === null) {
          return;
        }
        const dialog = this.shadowRoot?.querySelector(".popup") as HTMLElement | null;
        if (dialog === null) {
          return;
        }
        const overflow = dialog.getBoundingClientRect().bottom - window.innerHeight + 8;
        if (overflow > 0) {
          const scale = readRootZoom();
          this.popupPos = {
            left: this.popupPos.left,
            top: Math.max(8 / scale, this.popupPos.top - overflow / scale),
          };
          this.requestUpdate();
        }
      });
      window.addEventListener("keydown", this.onDocumentKeyDown);
    } else {
      this.closePopup();
    }
  }

  /** Close the popup (X button, Escape, or explicit swatch toggle). */
  closePopup(): void {
    this.cancelPopupDrag();
    this.open = false;
    this.popupPos = null;
    window.removeEventListener("keydown", this.onDocumentKeyDown);
  }

  /** Toggle the brush settings side panel. */
  private toggleBrushPanel(): void {
    this.brushPanelOpen = !this.brushPanelOpen;
    this.requestUpdate();
  }

  /** Toggle the image palette side panel. */
  private togglePalette(): void {
    this.paletteOpen = !this.paletteOpen;
    if (this.paletteOpen && this.popupPos !== null) {
      const maxLeft = Math.max(8, window.innerWidth - 556) / readRootZoom();
      this.popupPos = {
        left: Math.min(this.popupPos.left, maxLeft),
        top: this.popupPos.top,
      };
    }
    this.requestUpdate();
  }

  /** Stop any in-progress popup drag and remove its window listeners. */
  private cancelPopupDrag(): void {
    const cleanup = this.popupDragCleanup;
    this.popupDragCleanup = null;
    cleanup?.();
  }

  /**
   * Drag the popup from its header or any free (non-control) area, like
   * the text editor dialog and floating filter windows. Buttons, form
   * fields, sliders/samplers, side panels and swatch grids keep their own
   * pointer behavior.
   */
  private onPopupPointerDown(event: PointerEvent): void {
    if (event.button !== 0) {
      return;
    }
    const popup = event.currentTarget as HTMLElement | null;
    if (popup === null) {
      return;
    }
    const target = event.target;
    if (
      target instanceof Element &&
      target.closest(
        "button, input, select, textarea, label, a, [contenteditable], [role='slider'], .hsv-wheel, .hsv-disc-sampler, .hsv-square-sampler, .hsl-rect-sampler, .hsv-rect-sampler, .brush-side-panel, .palette-panel, .swatch-grid",
      ) !== null
    ) {
      return;
    }
    const startRect = popup.getBoundingClientRect();
    // Leave the scrollbar alone when the popup content overflows.
    if (popup.scrollHeight > popup.clientHeight && event.clientX > startRect.right - 16) {
      return;
    }
    event.preventDefault();
    this.cancelPopupDrag();
    const zoom = readRootZoom();
    const startX = event.clientX;
    const startY = event.clientY;
    const wrap = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max);
    popup.style.touchAction = "none";
    const onMove = (moveEvent: PointerEvent): void => {
      const nextVisualLeft = wrap(
        startRect.left + moveEvent.clientX - startX,
        8 - startRect.width,
        window.innerWidth - 40,
      );
      const nextVisualTop = wrap(
        startRect.top + moveEvent.clientY - startY,
        0,
        window.innerHeight - 40,
      );
      const nextLeft = nextVisualLeft / zoom;
      const nextTop = nextVisualTop / zoom;
      this.popupPos = { left: nextLeft, top: nextTop };
      popup.style.left = `${nextLeft}px`;
      popup.style.top = `${nextTop}px`;
    };
    const onUp = (): void => {
      this.cancelPopupDrag();
    };
    const cleanup = (): void => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      popup.style.touchAction = "";
    };
    this.popupDragCleanup = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  /** Palette entries to show: image palette or the default, sorted. */
  private paletteEntriesSorted(): GnumarusPaletteEntry[] {
    const source = this.paletteColors ?? defaultHslPalette();
    if (this.paletteSort === "custom") {
      return this.customPaletteOrder ?? [...source];
    }
    const [key, dir] = this.paletteSort.split("-") as [GnumarusPaletteSortKey, "asc" | "desc"];
    return sortPaletteEntries(source, key, dir === "desc");
  }

  /** Displayed palette hexes in order (brush shading follows this sequence). */
  getPaletteHexes(): string[] {
    return this.paletteEntriesSorted().map((entry) => entry.hex);
  }

  /** Announce a palette order/content change so brush shading can follow it. */
  private emitPaletteChange(): void {
    this.dispatchEvent(
      new CustomEvent("gnumarus-palette-change", {
        detail: { hexes: this.getPaletteHexes() },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /**
   * Deepest element at viewport coordinates, descending through open shadow
   * roots (document-level hit testing stops at custom-element hosts).
   */
  private paletteHitAt(clientX: number, clientY: number): Element | null {
    let scope: Document | ShadowRoot = document;
    let hit: Element | null = null;
    for (;;) {
      const found: Element | null = scope.elementFromPoint(clientX, clientY);
      if (found === null) {
        return hit;
      }
      hit = found;
      const nested: ShadowRoot | null | undefined = (found as unknown as { shadowRoot?: ShadowRoot | null })
        .shadowRoot;
      if (nested === undefined || nested === null) {
        return hit;
      }
      scope = nested;
    }
  }

  /** Begin a potential palette drag (reorder on release past the threshold). */
  private onPaletteSwatchPointerDown(event: PointerEvent, index: number): void {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }
    this.paletteDrag = { from: index, over: index, moved: false, startX: event.clientX, startY: event.clientY };
    window.addEventListener("pointermove", this.onPaletteDragMove);
    window.addEventListener("pointerup", this.onPaletteDragUp);
    window.addEventListener("pointercancel", this.onPaletteDragCancel);
  }

  private readonly onPaletteDragMove = (event: PointerEvent): void => {
    const drag = this.paletteDrag;
    if (drag === null) {
      return;
    }
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 5) {
        return;
      }
      drag.moved = true;
    }
    const swatch = this.paletteHitAt(event.clientX, event.clientY)?.closest("[data-palette-index]") ?? null;
    const raw = swatch?.getAttribute("data-palette-index") ?? null;
    const over = raw === null ? -1 : Number(raw);
    if (over !== drag.over) {
      drag.over = over;
      this.requestUpdate();
    }
  };

  private readonly onPaletteDragUp = (): void => {
    window.removeEventListener("pointermove", this.onPaletteDragMove);
    window.removeEventListener("pointerup", this.onPaletteDragUp);
    window.removeEventListener("pointercancel", this.onPaletteDragCancel);
    const drag = this.paletteDrag;
    this.paletteDrag = null;
    if (drag === null || !drag.moved) {
      return;
    }
    // A release (even a no-op one) is followed by a click: swallow it so a
    // drag never also picks a color.
    this.suppressPaletteClick = true;
    const displayed = this.paletteEntriesSorted();
    const to = drag.over;
    if (to < 0 || to >= displayed.length || to === drag.from) {
      this.requestUpdate();
      return;
    }
    const next = [...displayed];
    const [moved] = next.splice(drag.from, 1);
    if (moved === undefined) {
      this.requestUpdate();
      return;
    }
    next.splice(to, 0, moved);
    this.customPaletteOrder = next;
    this.paletteSort = "custom";
    this.requestUpdate();
    this.emitPaletteChange();
  };

  private readonly onPaletteDragCancel = (): void => {
    window.removeEventListener("pointermove", this.onPaletteDragMove);
    window.removeEventListener("pointerup", this.onPaletteDragUp);
    this.paletteDrag = null;
    this.requestUpdate();
  };

  /** Choose a palette color, unless the click closed a drag-and-drop. */
  private pickPaletteSwatch(hex: string): void {
    if (this.suppressPaletteClick) {
      this.suppressPaletteClick = false;
      return;
    }
    this.pickPaletteColor(hex);
  }

  /** Choose a palette color (discrete pick: live change plus commit). */
  private pickPaletteColor(hex: string): void {
    const parsed = parseHexToRgbaBytes(hex);
    if (parsed === null) {
      return;
    }
    this.setRgbBytes(parsed);
    this.trackHsvHue();
    this.emitChange();
    this.emitCommit();
  }

  /** Load a raster image as the panel palette (alpha dropped, median-cut past 256 colors). */
  private async openPaletteImage(): Promise<void> {
    let handle: Awaited<ReturnType<typeof pickImageFile>>;
    try {
      handle = await pickImageFile();
    } catch {
      return;
    }
    if (handle === null) {
      return;
    }
    try {
      const picked = await handle.getFile();
      const decoded = await decodeRasterImageBytes(new Uint8Array(await picked.arrayBuffer()));
      const entries = imagePixelsToPaletteEntries(decoded.buffer);
      this.paletteColors =
        entries.length > GNUMARUS_PALETTE_MAX_COLORS ? reducePaletteMedianCut(entries) : entries;
      this.customPaletteOrder = null;
      this.requestUpdate();
      this.emitPaletteChange();
    } catch {
      // Unreadable files leave the current palette alone.
    }
  }

  private readonly onDocumentKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      this.closePopup();
    }
  };

  connectedCallback(): void {
    super.connectedCallback();
    if (this.shadowRoot !== null) {
      installNumberInputHelpers(this.shadowRoot);
    }
  }

  disconnectedCallback(): void {
    this.cancelPopupDrag();
    window.removeEventListener("keydown", this.onDocumentKeyDown);
    super.disconnectedCallback();
  }

  render() {
    const def = this.def;
    const hex = rgbaBytesToHex(this.rgba);
    const swatchStyle = `background-color: ${hex};`;
    const harmonyEntries = this.harmony === "off" ? [] : colorHarmonyColors(this.rgba, this.harmony);
    const harmonyColors = harmonyEntries.map((entry) => rgbaBytesToHex(entry));
    const harmonyMarkerSampler =
      this.sampler === "circle" ||
      this.sampler === "rybCircle" ||
      this.sampler === "rectangle" ||
      this.sampler === "hsvRect";
    const harmonyMarkers = harmonyMarkerSampler
      ? harmonyEntries.slice(1).map((entry) => {
          let left = 0;
          let top = 0;
          if (this.sampler === "circle" || this.sampler === "rybCircle") {
            const colorHsv = rgbBytesToHsv(entry);
            const wheel = this.sampler === "rybCircle" ? hsvHueToRybWheelAngle(colorHsv.h) : colorHsv.h;
            const angle = (wheel * Math.PI) / 180;
            left = 50 + Math.sin(angle) * colorHsv.s * 50;
            top = 50 - Math.cos(angle) * colorHsv.s * 50;
          } else if (this.sampler === "rectangle") {
            const colorHsl = rgbBytesToHsl(entry);
            left = (colorHsl.h / 360) * 100;
            top = (1 - colorHsl.l) * 100;
          } else {
            const colorHsv = rgbBytesToHsv(entry);
            left = (colorHsv.h / 360) * 100;
            top = (1 - colorHsv.s) * 100;
          }
          return { hex: rgbaBytesToHex(entry), left, top };
        })
      : [];
    const harmonyMarkerNodes = () =>
      harmonyMarkers.map(
        (marker) => html`<div
          class="harmony-marker"
          data-testid="harmony-marker"
          data-hex=${marker.hex}
          aria-hidden="true"
          style="left: ${marker.left}%; top: ${marker.top}%; background-color: ${marker.hex};"
        ></div>`,
      );
    const hsv = this.sampler === "triangle" ? this.currentHsv() : this.currentTrackedHsv();
    const hsl = this.currentHsl();
    const hslSatZeroHex = rgbaBytesToHex(hslToRgbBytes(hsl.h, 0, hsl.l));
    const hslSatFullHex = rgbaBytesToHex(hslToRgbBytes(hsl.h, 1, hsl.l));
    const hueHex = rgbaBytesToHex(hsvToRgbBytes(hsv.h, 1, 1));
    const fullValueHex = rgbaBytesToHex(hsvToRgbBytes(hsv.h, hsv.s, 1));
    const hsvRectValueStops =
      this.sampler === "hsvRect"
        ? [0, 60, 120, 180, 240, 300, 360]
            .map((hue) => rgbaBytesToHex(hsvToRgbBytes(hue, 1, hsv.v)))
            .join(", ")
        : "";
    const hsvRectBottomHex =
      this.sampler === "hsvRect" ? rgbaBytesToHex(hsvToRgbBytes(hsv.h, 0, hsv.v)) : "";
    const ringAngle = (hsv.h * Math.PI) / 180;
    const rybAngle = (hsvHueToRybWheelAngle(hsv.h) * Math.PI) / 180;
    const ringThumbLeft = 100 + 81.5 * Math.sin(ringAngle);
    const ringThumbTop = 100 - 81.5 * Math.cos(ringAngle);
    const triPoint = svToTrianglePoint(hsv.s, hsv.v, HSV_SV_TRIANGLE);
    const triThumbLeft = 32 + triPoint.x;
    const triThumbTop = 32 + triPoint.y;
    return html`
      ${this.hideSwatch
        ? html``
        : html`
            <button
              class="swatch"
              aria-label=${tr("color.pick")}
              aria-haspopup="dialog"
              aria-expanded=${this.open ? "true" : "false"}
              title=${this.hint !== "" ? this.hint : tr("color.pickCurrent", { hex })}
              @click=${(): void => this.toggleOpen()}
            >
              <span class="swatch-inner" style=${swatchStyle}></span>
            </button>
          `}
      ${this.open
        ? html`
            <div
              class="popup${this.paletteOpen ? " palette-open" : ""}${this.hasSidePanel && this.brushPanelOpen ? " side-open" : ""}"
              role="dialog"
              aria-label=${tr("color.dialog")}
              style=${this.popupPos === null
                ? ""
                : `left: ${this.popupPos.left}px; top: ${this.popupPos.top}px;`}
              @pointerdown=${(event: PointerEvent): void => this.onPopupPointerDown(event)}
            >
              <div class="popup-header" data-testid="color-picker-header">
                <div class="popup-header-side popup-header-left">
                  ${this.hasSidePanel
                    ? html`<button
                    class="brush-toggle"
                    data-testid="brush-toggle"
                    aria-label=${tr("color.brushToggle")}
                    title=${tr("color.brushToggle")}
                    aria-expanded=${this.brushPanelOpen ? "true" : "false"}
                    @click=${(): void => this.toggleBrushPanel()}
                  >${this.brushPanelOpen ? "▼" : "◀"}</button>`
                    : html``}
                </div>
                <span class="popup-title" data-testid="color-picker-title">${tr("color.dialog")}</span>
                <div class="popup-header-side popup-header-right">
                  <button
                    class="popup-close"
                    data-testid="color-picker-close"
                    aria-label=${tr("color.close")}
                    title=${tr("color.close")}
                    @click=${(): void => this.closePopup()}
                  >×</button>
                  <button
                    class="palette-toggle"
                    data-testid="palette-toggle"
                    aria-label=${tr("color.paletteToggle")}
                    title=${tr("color.paletteToggle")}
                    aria-expanded=${this.paletteOpen ? "true" : "false"}
                    @click=${(): void => this.togglePalette()}
                  >${this.paletteOpen ? "▼" : "▶"}</button>
                </div>
              </div>
              <div class="popup-body">
              ${this.hasSidePanel && this.brushPanelOpen
                ? html`<div class="brush-side-panel">
                    <slot name="side-panel" @slotchange=${(): void => this.requestUpdate()}></slot>
                  </div>`
                : html``}
              <div class="popup-main">
              ${this.sampler === "rybCircle"
                ? html`
                    <div class="hsv-disc-sampler" data-testid="ryb-disc-sampler">
                      <div
                        class="hsv-disc"
                        data-testid="ryb-disc"
                        role="slider"
                        tabindex="0"
                        aria-label=${tr("color.hueSatDisc")}
                        aria-valuetext=${tr("color.hueSatValue", {
                          h: Math.round(hsv.h * 10) / 10,
                          s: Math.round(hsv.s * 1000) / 10,
                        })}
                        style="background: radial-gradient(circle closest-side, #ffffff 0%, rgba(255, 255, 255, 0) 100%), conic-gradient(${RYB_DISC_GRADIENT_STOPS});"
                        @pointerdown=${(event: PointerEvent): void => this.onRybDiscPointerDown(event)}
                        @keydown=${(event: KeyboardEvent): void => this.onHsvDiscKeyDown(event)}
                      >
                        <div class="hsv-disc-shade" style="opacity: ${1 - hsv.v};"></div>
                        ${harmonyMarkerNodes()}
                        <div
                          class="hsv-thumb"
                          data-testid="ryb-disc-thumb"
                          style="left: ${50 + Math.sin(rybAngle) * hsv.s * 50}%; top: ${50 - Math.cos(rybAngle) * hsv.s * 50}%;"
                        ></div>
                      </div>
                      <div
                        class="hsv-value-bar"
                        data-testid="ryb-value-bar"
                        role="slider"
                        tabindex="0"
                        aria-label=${tr("color.valueBar")}
                        aria-valuemin="0"
                        aria-valuemax="100"
                        aria-valuenow=${Math.round(hsv.v * 1000) / 10}
                        aria-valuetext=${tr("color.valuePercent", { v: Math.round(hsv.v * 1000) / 10 })}
                        style="background: linear-gradient(to top, #000000, ${fullValueHex});"
                        @pointerdown=${(event: PointerEvent): void => this.onHsvValuePointerDown(event)}
                        @keydown=${(event: KeyboardEvent): void => this.onHsvValueKeyDown(event)}
                      >
                        <div
                          class="hsv-value-thumb"
                          data-testid="ryb-value-thumb"
                          style="top: ${(1 - hsv.v) * 100}%;"
                        ></div>
                      </div>
                    </div>
                  `
                : this.sampler === "circle"
                ? html`
                    <div class="hsv-disc-sampler" data-testid="hsv-disc-sampler">
                      <div
                        class="hsv-disc"
                        data-testid="hsv-disc"
                        role="slider"
                        tabindex="0"
                        aria-label=${tr("color.hueSatDisc")}
                        aria-valuetext=${tr("color.hueSatValue", {
                          h: Math.round(hsv.h * 10) / 10,
                          s: Math.round(hsv.s * 1000) / 10,
                        })}
                        @pointerdown=${(event: PointerEvent): void => this.onHsvDiscPointerDown(event)}
                        @keydown=${(event: KeyboardEvent): void => this.onHsvDiscKeyDown(event)}
                      >
                        <div class="hsv-disc-shade" style="opacity: ${1 - hsv.v};"></div>
                        ${harmonyMarkerNodes()}
                        <div
                          class="hsv-thumb"
                          data-testid="hsv-disc-thumb"
                          style="left: ${50 + Math.sin(ringAngle) * hsv.s * 50}%; top: ${50 - Math.cos(ringAngle) * hsv.s * 50}%;"
                        ></div>
                      </div>
                      <div
                        class="hsv-value-bar"
                        data-testid="hsv-value-bar"
                        role="slider"
                        tabindex="0"
                        aria-label=${tr("color.valueBar")}
                        aria-valuemin="0"
                        aria-valuemax="100"
                        aria-valuenow=${Math.round(hsv.v * 1000) / 10}
                        aria-valuetext=${tr("color.valuePercent", { v: Math.round(hsv.v * 1000) / 10 })}
                        style="background: linear-gradient(to top, #000000, ${fullValueHex});"
                        @pointerdown=${(event: PointerEvent): void => this.onHsvValuePointerDown(event)}
                        @keydown=${(event: KeyboardEvent): void => this.onHsvValueKeyDown(event)}
                      >
                        <div
                          class="hsv-value-thumb"
                          data-testid="hsv-value-thumb"
                          style="top: ${(1 - hsv.v) * 100}%;"
                        ></div>
                      </div>
                    </div>
                  `
                : this.sampler === "square"
                  ? html`
                      <div class="hsv-square-sampler" data-testid="hsv-square-sampler">
                        <div
                          class="hsv-square"
                          data-testid="hsv-square"
                          role="slider"
                          tabindex="0"
                          aria-label=${tr("color.svSquare")}
                          aria-valuetext=${tr("color.svValue", {
                            s: Math.round(hsv.s * 1000) / 10,
                            v: Math.round(hsv.v * 1000) / 10,
                          })}
                          style="background: linear-gradient(to top, #000000, rgba(0, 0, 0, 0)), linear-gradient(to right, #ffffff, rgba(255, 255, 255, 0)), ${hueHex};"
                          @pointerdown=${(event: PointerEvent): void => this.onHsvSquarePointerDown(event)}
                          @keydown=${(event: KeyboardEvent): void => this.onHsvSquareKeyDown(event)}
                        >
                          <div
                            class="hsv-thumb"
                            data-testid="hsv-square-thumb"
                            style="left: ${hsv.s * 100}%; top: ${(1 - hsv.v) * 100}%;"
                          ></div>
                        </div>
                        <div
                          class="hsv-hue-bar"
                          data-testid="hsv-hue-bar"
                          role="slider"
                          tabindex="0"
                          aria-label=${tr("color.hueBar")}
                          aria-valuemin="0"
                          aria-valuemax="360"
                          aria-valuenow=${Math.round(hsv.h * 10) / 10}
                          style="background: linear-gradient(to bottom, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000);"
                          @pointerdown=${(event: PointerEvent): void => this.onHsvHueBarPointerDown(event)}
                          @keydown=${(event: KeyboardEvent): void => this.onHsvHueBarKeyDown(event)}
                        >
                          <div
                            class="hsv-hue-thumb"
                            data-testid="hsv-hue-thumb"
                            style="top: ${(hsv.h / 360) * 100}%;"
                          ></div>
                        </div>
                      </div>
                    `
                  : this.sampler === "rectangle"
                    ? html`
                        <div class="hsl-rect-sampler" data-testid="hsl-rect-sampler">
                          <div
                            class="hsl-rect"
                            data-testid="hsl-rect"
                            role="slider"
                            tabindex="0"
                            aria-label=${tr("color.hslRect")}
                            aria-valuetext=${tr("color.hueLightnessValue", {
                              h: Math.round(hsl.h * 10) / 10,
                              l: Math.round(hsl.l * 1000) / 10,
                            })}
                            style="background: linear-gradient(to bottom, #ffffff 0%, rgba(255, 255, 255, 0) 50%, rgba(0, 0, 0, 0) 50%, #000000 100%), linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000);"
                            @pointerdown=${(event: PointerEvent): void => this.onHslRectPointerDown(event)}
                            @keydown=${(event: KeyboardEvent): void => this.onHslRectKeyDown(event)}
                          >
                            ${harmonyMarkerNodes()}
                            <div
                              class="hsv-thumb"
                              data-testid="hsl-rect-thumb"
                              style="left: ${(hsl.h / 360) * 100}%; top: ${(1 - hsl.l) * 100}%;"
                            ></div>
                          </div>
                          <div
                            class="hsl-sat-bar"
                            data-testid="hsl-sat-bar"
                            role="slider"
                            tabindex="0"
                            aria-label=${tr("color.saturationBar")}
                            aria-valuemin="0"
                            aria-valuemax="100"
                            aria-valuenow=${Math.round(hsl.s * 1000) / 10}
                            aria-valuetext=${tr("color.saturationPercent", { s: Math.round(hsl.s * 1000) / 10 })}
                            style="background: linear-gradient(to top, ${hslSatZeroHex}, ${hslSatFullHex});"
                            @pointerdown=${(event: PointerEvent): void => this.onHslSatPointerDown(event)}
                            @keydown=${(event: KeyboardEvent): void => this.onHslSatKeyDown(event)}
                          >
                            <div
                              class="hsl-sat-thumb"
                              data-testid="hsl-sat-thumb"
                              style="top: ${(1 - hsl.s) * 100}%;"
                            ></div>
                          </div>
                        </div>
                      `
                    : this.sampler === "hsvRect"
                      ? html`
                          <div class="hsv-rect-sampler" data-testid="hsv-rect-sampler">
                            <div
                              class="hsv-rect"
                              data-testid="hsv-rect"
                              role="slider"
                              tabindex="0"
                              aria-label=${tr("color.hsvRect")}
                              aria-valuetext=${tr("color.hueSatValue", {
                                h: Math.round(hsv.h * 10) / 10,
                                s: Math.round(hsv.s * 1000) / 10,
                              })}
                              style="background: linear-gradient(to bottom, rgba(0, 0, 0, 0) 0%, ${hsvRectBottomHex} 100%), linear-gradient(to right, ${hsvRectValueStops});"
                              @pointerdown=${(event: PointerEvent): void => this.onHsvRectPointerDown(event)}
                              @keydown=${(event: KeyboardEvent): void => this.onHsvRectKeyDown(event)}
                            >
                              ${harmonyMarkerNodes()}
                              <div
                                class="hsv-thumb"
                                data-testid="hsv-rect-thumb"
                                style="left: ${(hsv.h / 360) * 100}%; top: ${(1 - hsv.s) * 100}%;"
                              ></div>
                            </div>
                            <div
                              class="hsv-rect-value-bar"
                              data-testid="hsv-rect-value-bar"
                              role="slider"
                              tabindex="0"
                              aria-label=${tr("color.valueBar")}
                              aria-valuemin="0"
                              aria-valuemax="100"
                              aria-valuenow=${Math.round(hsv.v * 1000) / 10}
                              aria-valuetext=${tr("color.valuePercent", { v: Math.round(hsv.v * 1000) / 10 })}
                              style="background: linear-gradient(to top, #000000, ${fullValueHex});"
                              @pointerdown=${(event: PointerEvent): void => this.onHsvValuePointerDown(event)}
                              @keydown=${(event: KeyboardEvent): void => this.onHsvValueKeyDown(event)}
                            >
                              <div
                                class="hsv-rect-value-thumb"
                                data-testid="hsv-rect-value-thumb"
                                style="top: ${(1 - hsv.v) * 100}%;"
                              ></div>
                            </div>
                          </div>
                        `
                      : html`
                    <div class="hsv-wheel" data-testid="hsv-wheel">
                <div
                  class="hsv-ring"
                  data-testid="hsv-ring"
                  role="slider"
                  tabindex="0"
                  aria-label=${tr("color.hueWheel")}
                  aria-valuemin="0"
                  aria-valuemax="360"
                  aria-valuenow=${Math.round(hsv.h * 10) / 10}
                  @pointerdown=${(event: PointerEvent): void => this.onHsvRingPointerDown(event)}
                  @keydown=${(event: KeyboardEvent): void => this.onHsvRingKeyDown(event)}
                ></div>
                <div class="hsv-hole"></div>
                <svg
                  class="hsv-triangle"
                  data-testid="hsv-triangle"
                  viewBox="0 0 136 136"
                  role="slider"
                  tabindex="0"
                  aria-label=${tr("color.svTriangle")}
                  aria-valuetext=${tr("color.svValue", {
                    s: Math.round(hsv.s * 1000) / 10,
                    v: Math.round(hsv.v * 1000) / 10,
                  })}
                  @pointerdown=${(event: PointerEvent): void => this.onHsvTrianglePointerDown(event)}
                  @keydown=${(event: KeyboardEvent): void => this.onHsvTriangleKeyDown(event)}
                >
                  <defs>
                    <linearGradient id="hsvWhite" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0" stop-color="#ffffff" />
                      <stop offset="1" stop-color="#ffffff" stop-opacity="0" />
                    </linearGradient>
                    <linearGradient id="hsvBlack" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stop-color="#000000" stop-opacity="0" />
                      <stop offset="1" stop-color="#000000" />
                    </linearGradient>
                  </defs>
                  <polygon points="9.11,34 126.89,34 68,136" fill=${hueHex} />
                  <polygon points="9.11,34 126.89,34 68,136" fill="url(#hsvWhite)" />
                  <polygon points="9.11,34 126.89,34 68,136" fill="url(#hsvBlack)" />
                </svg>
                <div
                  class="hsv-thumb"
                  data-testid="hsv-ring-thumb"
                  style="left: ${ringThumbLeft}px; top: ${ringThumbTop}px;"
                ></div>
                <div
                  class="hsv-thumb"
                  data-testid="hsv-tri-thumb"
                  style="left: ${triThumbLeft}px; top: ${triThumbTop}px;"
                ></div>
                    </div>
                  `}
              ${harmonyColors.length > 0
                ? html`
                    <div
                      class="swatch-grid harmony-swatches"
                      data-testid="harmony-swatches"
                      role="group"
                      aria-label=${tr("color.harmonyColors")}
                    >
                      ${harmonyColors.map(
                        (entry) => html`<button
                          class="palette-swatch"
                          data-testid="harmony-swatch"
                          data-hex=${entry}
                          title=${entry}
                          aria-label=${tr("color.applySwatch", { hex: entry })}
                          style="background-color: ${entry};"
                          @click=${(): void => this.pickSwatch(entry)}
                        ></button>`,
                      )}
                    </div>
                  `
                : html``}
              <div class="model-row">
                <label for="samplerSelect">${tr("color.sampler")}</label>
                <select
                  id="samplerSelect"
                  data-testid="sampler-select"
                  .value=${this.sampler}
                  @change=${(event: Event): void => this.onSamplerSelect(event)}
                >
                  ${COLOR_SAMPLER_OPTIONS.map(
                    (option) => html`<option value=${option.id} ?selected=${option.id === this.sampler}>${tr(option.labelKey)}</option>`,
                  )}
                </select>
              </div>
              <div class="model-row">
                <label for="harmonySelect">${tr("color.harmony")}</label>
                <select
                  id="harmonySelect"
                  data-testid="harmony-select"
                  .value=${this.harmony}
                  @change=${(event: Event): void => this.onHarmonySelect(event)}
                >
                  ${COLOR_HARMONY_OPTIONS.map(
                    (option) => html`<option value=${option.id} ?selected=${option.id === this.harmony}>${tr(option.labelKey)}</option>`,
                  )}
                </select>
              </div>
              <div class="model-row">
                <label for="modelSelect">${tr("color.model")}</label>
                <select
                  id="modelSelect"
                  .value=${this.model}
                  @change=${(event: Event): void => this.onModelSelect(event)}
                >
                  ${GNUMARUS_COLOR_MODELS.map(
                    (entry) => html`<option value=${entry.id} ?selected=${entry.id === this.model}>${entry.label}</option>`,
                  )}
                </select>
              </div>
              ${def.axes.map((axis, index) => {
                const current = this.modelValues[index] ?? axis.min;
                const precision = 10 ** axis.decimals;
                const percent = axis.max > axis.min ? ((current - axis.min) / (axis.max - axis.min)) * 100 : 0;
                const gradient = modelAxisGradientCss(this.model, index, this.modelValues);
                const unit = axis.unit === "percent" ? "%" : axis.unit === "degrees" ? "°" : "";
                return html`
                  <div class="axis-row">
                    <span class="axis-label">${colorAxisLabel(axis.label)}</span>
                    <div
                      class="axis-bar"
                      role="slider"
                      tabindex="0"
                      data-testid=${`axis-bar-${axis.key}`}
                      aria-label=${`${colorAxisLabel(axis.label)} (${axis.min}-${axis.max}${axis.unit === "percent" ? ` ${tr("color.unitPercent")}` : axis.unit === "degrees" ? ` ${tr("color.unitDegrees")}` : ""})`}
                      aria-valuemin=${axis.min}
                      aria-valuemax=${axis.max}
                      aria-valuenow=${Math.round(current * precision) / precision}
                      style="background: ${gradient};"
                      @pointerdown=${(event: PointerEvent): void => this.onBarPointerDown(index, event)}
                      @keydown=${(event: KeyboardEvent): void => this.onBarKeyDown(index, event)}
                    >
                      <div class="axis-thumb" style="left: ${percent}%;"></div>
                    </div>
                    <input
                      class="axis-input"
                      data-axis=${axis.key}
                      aria-label=${colorAxisLabel(axis.label)}
                      type="number"
                      min=${axis.min}
                      max=${axis.max}
                      step=${axis.unit === "byte" ? 1 : 10 ** -axis.decimals}
                      .value=${formatAxisValue(current, axis)}
                      @input=${(event: Event): void => this.onAxisInput(index, event)}
                      @change=${(event: Event): void => this.onAxisChange(index, event)}
                    />
                    <span class="axis-unit">${unit}</span>
                  </div>
                `;
              })}
              <div class="hex-row">
                <label for="hexInput">${tr("color.hex")}</label>
                <input
                  id="hexInput"
                  data-testid="hex-input"
                  .value=${hex}
                  spellcheck="false"
                  @input=${(event: Event): void => this.onHexInput(event)}
                  @change=${(event: Event): void => this.onHexChange(event)}
                />
              </div>
              <span class="swatch-section-label">${tr("color.swatches")}</span>
              <div class="swatch-grid" data-testid="swatch-grid">
                ${this.swatches.map(
                  (entry) => html`<button
                    class="palette-swatch"
                    data-testid="palette-swatch"
                    data-hex=${entry}
                    title=${entry}
                    aria-label=${tr("color.applySwatch", { hex: entry })}
                    style="background-color: ${entry};"
                    @click=${(event: Event): void => {
                      if ((event.target as HTMLElement | null)?.closest?.(".remove") != null) {
                        return;
                      }
                      this.pickSwatch(entry);
                    }}
                    ><span
                      class="remove"
                      data-testid="swatch-remove"
                      data-hex=${entry}
                      title=${tr("color.removeSwatch")}
                      aria-label=${tr("color.removeSwatch")}
                      @click=${(): void => {
                        this.editSwatches("remove", entry);
                      }}
                      >×</span
                    ></button
                  >`,
                )}
                <button
                  class="palette-swatch"
                  data-testid="swatch-add"
                  title=${tr("color.addSwatch")}
                  aria-label=${tr("color.addSwatch")}
                  style="background: transparent; border-style: dashed;"
                  @click=${(): void => this.editSwatches("add")}
                >
                  +
                </button>
              </div>
              ${this.recents.length > 0
                ? html`
                    <span class="swatch-section-label">${tr("color.recent")}</span>
                    <div class="swatch-grid" data-testid="recent-grid">
                      ${this.recents.map(
                        (entry) => html`<button
                          class="palette-swatch"
                          data-testid="recent-swatch"
                          data-hex=${entry}
                          title=${entry}
                          aria-label=${tr("color.applySwatch", { hex: entry })}
                          style="background-color: ${entry};"
                          @click=${(): void => this.pickSwatch(entry)}
                        ></button>`,
                      )}
                    </div>
                  `
                : html``}
              </div>
              ${this.paletteOpen
                ? html`
                    <div class="palette-panel" data-testid="palette-panel">
                      <span class="swatch-section-label">${tr("color.paletteTitle")}</span>
                      <select
                        data-testid="palette-sort"
                        .value=${this.paletteSort}
                        aria-label=${tr("color.paletteSort")}
                        @change=${(event: Event): void => {
                          const select = event.target as HTMLSelectElement | null;
                          const next = select?.value ?? "custom";
                          this.paletteSort =
                            next === "custom" ||
                            next === "hue-asc" ||
                            next === "hue-desc" ||
                            next === "saturation-asc" ||
                            next === "saturation-desc" ||
                            next === "brightness-asc" ||
                            next === "brightness-desc" ||
                            next === "lightness-asc" ||
                            next === "lightness-desc"
                              ? next
                              : "custom";
                          if (this.paletteSort === "custom" && this.customPaletteOrder === null) {
                            this.customPaletteOrder = [...(this.paletteColors ?? defaultHslPalette())];
                          }
                          this.requestUpdate();
                          this.emitPaletteChange();
                        }}
                      >
                        <option value="hue-asc">${tr("color.sortHueAsc")}</option>
                        <option value="hue-desc">${tr("color.sortHueDesc")}</option>
                        <option value="saturation-asc">${tr("color.sortSaturationAsc")}</option>
                        <option value="saturation-desc">${tr("color.sortSaturationDesc")}</option>
                        <option value="brightness-asc">${tr("color.sortBrightnessAsc")}</option>
                        <option value="brightness-desc">${tr("color.sortBrightnessDesc")}</option>
                        <option value="lightness-asc">${tr("color.sortLightnessAsc")}</option>
                        <option value="lightness-desc">${tr("color.sortLightnessDesc")}</option>
                        <option value="custom">${tr("color.sortCustom")}</option>
                      </select>
                      <button data-testid="palette-open" @click=${(): void => void this.openPaletteImage()}>
                        ${tr("color.paletteOpen")}
                      </button>
                      <div class="palette-grid" data-testid="palette-grid">
                        ${this.paletteEntriesSorted().map(
                          (entry, index) => html`<button
                            class="palette-swatch${this.paletteDrag !== null && this.paletteDrag.moved && this.paletteDrag.over === index ? " drop-target" : ""}"
                            data-testid="palette-swatch"
                            data-hex=${entry.hex}
                            data-palette-index=${index}
                            title=${entry.hex}
                            aria-label=${tr("color.applySwatch", { hex: entry.hex })}
                            style="background-color: ${entry.hex};"
                            @pointerdown=${(event: PointerEvent): void => this.onPaletteSwatchPointerDown(event, index)}
                            @click=${(): void => this.pickPaletteSwatch(entry.hex)}
                          ></button>`,
                        )}
                      </div>
                    </div>
                  `
                : html``}
              </div>
            </div>
          `
        : html``}
    `;
  }
}

customElements.define("gnumarus-color-picker", GnumarusColorPicker);
