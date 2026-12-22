/**
 * Texture-atlas export helpers (pure, no DOM): format table, tile file
 * names, subdirectory sanitizing and the standalone HTML viewer generated
 * beside the exported tile images. The viewer positions every tile at its
 * atlas grid coordinate, supports wheel and +/− (main and numpad) zoom,
 * and left-button drag panning.
 */
import type { GnumarusStillFormat } from "./GnumarusImageExport";
import { getActiveLocale, tr } from "../i18n/GnumarusI18n";

export const GNUMARUS_ATLAS_EXPORT_HTML_FILE = "atlas.html";

/** Formats offered for atlas tile textures, in display order. */
export const GNUMARUS_ATLAS_EXPORT_FORMATS: readonly GnumarusStillFormat[] = [
  { mime: "image/png", ext: "png", label: "PNG", alpha: true },
  { mime: "image/webp", ext: "webp", label: "WebP", alpha: true },
  { mime: "image/avif", ext: "avif", label: "AVIF", alpha: true },
  { mime: "image/jpeg", ext: "jpg", label: "JPEG", alpha: false },
];

export interface GnumarusAtlasExportHtmlTile {
  tx: number;
  ty: number;
  fileName: string;
}

/** File name for one tile texture inside the export directory. */
export function atlasTileExportFileName(tx: number, ty: number, ext: string): string {
  return `tile_${tx}_${ty}.${ext}`;
}

/**
 * Clean a user-typed subdirectory name (path separators and control
 * characters become `_`; empty/`.`/`..` fall back to the fallback).
 */
export function sanitizeAtlasExportFolderName(raw: string, fallback = "atlas"): string {
  const cleaned = raw
    .trim()
    .replace(/[\\/\u0000-\u001f\u007f]/g, "_");
  const fallbackClean = fallback.trim().replace(/[\\/\u0000-\u001f\u007f]/g, "_");
  const safeFallback = fallbackClean === "" || fallbackClean === "." || fallbackClean === ".." ? "atlas" : fallbackClean;
  if (cleaned === "" || cleaned === "." || cleaned === "..") {
    return safeFallback;
  }
  return cleaned;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Standalone HTML document displaying the exported tile images at their
 * atlas canvas positions (tile `(tx, ty)` at `(tx * tileSize, ty * tileSize)`).
 * Interactions: mouse-wheel zoom around the cursor, `+`/`-` (including
 * numpad) centered zoom and left-button drag panning.
 */
export function buildAtlasExportHtml(options: {
  name: string;
  tileSize: number;
  tiles: readonly GnumarusAtlasExportHtmlTile[];
}): string {
  const tileSize = Number.isFinite(options.tileSize) && options.tileSize > 0 ? Math.floor(options.tileSize) : 512;
  const tiles = options.tiles
    .filter(
      (tile) =>
        Number.isInteger(tile.tx) &&
        Number.isInteger(tile.ty) &&
        tile.fileName !== "",
    )
    .slice()
    .sort((left, right) => left.ty - right.ty || left.tx - right.tx);
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const tile of tiles) {
    minX = Math.min(minX, tile.tx * tileSize);
    minY = Math.min(minY, tile.ty * tileSize);
    maxX = Math.max(maxX, (tile.tx + 1) * tileSize);
    maxY = Math.max(maxY, (tile.ty + 1) * tileSize);
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY)) {
    minX = 0;
    minY = 0;
    maxX = tileSize;
    maxY = tileSize;
  }
  const boundsJson = JSON.stringify({ minX, minY, maxX, maxY });
  const title = tr("atlasViewer.title", { name: options.name });
  const lang = getActiveLocale();
  const images = tiles
    .map((tile) => {
      const left = tile.tx * tileSize;
      const top = tile.ty * tileSize;
      return `    <img class="tile" src="${escapeHtml(tile.fileName)}" alt="${escapeHtml(tr("atlasViewer.tileAlt", { x: tile.tx, y: tile.ty }))}" draggable="false" data-tx="${tile.tx}" data-ty="${tile.ty}" style="left: ${left}px; top: ${top}px; width: ${tileSize}px; height: ${tileSize}px" />`;
    })
    .join("\n");
  const tilesMarkup = images === "" ? "" : `\n${images}\n`;

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<style>
  :root {
    --out-of-tile-color: #ffffff;
    --tile-bg-color: #ffffff;
  }
  *, *::before, *::after {
    unicode-bidi: plaintext;
  }
  html, body {
    margin: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--out-of-tile-color);
    direction: ltr;
  }
  #viewport {
    position: fixed;
    inset: 0;
    overflow: hidden;
    cursor: grab;
    touch-action: none;
    background: var(--out-of-tile-color);
    user-select: none;
  }
  #viewport.dragging {
    cursor: grabbing;
  }
  #world {
    position: absolute;
    left: 0;
    top: 0;
    transform-origin: 0 0;
  }
  .tile {
    position: absolute;
    display: block;
    image-rendering: auto;
    user-select: none;
    -webkit-user-drag: none;
    pointer-events: none;
    background-color: var(--tile-bg-color);
    background-image: none;
  }
  body[data-tile-bg="checkerboard"] .tile {
    background-color: #c7c7c7;
    background-image:
      linear-gradient(45deg, #949494 25%, transparent 25%, transparent 75%, #949494 75%),
      linear-gradient(45deg, #949494 25%, transparent 25%, transparent 75%, #949494 75%);
    background-size: 32px 32px;
    background-position: 0 0, 16px 16px;
  }
  body[data-filter="bilinear"] .tile {
    image-rendering: auto;
  }
  body[data-filter="nearest"] .tile {
    image-rendering: -moz-crisp-edges;
    image-rendering: -webkit-optimize-contrast;
    image-rendering: crisp-edges;
    image-rendering: pixelated;
  }
  #menu-toggle {
    position: fixed;
    top: 12px;
    left: 12px;
    z-index: 22;
    width: 38px;
    height: 38px;
    padding: 0;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    border: 1px solid rgba(255, 255, 255, 0.25);
    border-radius: 8px;
    background: rgba(28, 28, 30, 0.88);
    cursor: pointer;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
  }
  #menu-toggle:hover {
    background: rgba(45, 45, 48, 0.95);
  }
  #menu-toggle span {
    display: block;
    width: 20px;
    height: 2px;
    border-radius: 1px;
    background: #ffffff;
  }
  #options-panel {
    position: fixed;
    top: 56px;
    left: 12px;
    z-index: 21;
    width: 230px;
    box-sizing: border-box;
    padding: 12px;
    border-radius: 8px;
    background: rgba(28, 28, 30, 0.96);
    color: #f2f2f2;
    box-shadow: 0 4px 18px rgba(0, 0, 0, 0.35);
    font: 13px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif;
    display: grid;
    gap: 10px;
  }
  #options-panel[hidden] {
    display: none;
  }
  #options-panel label {
    display: grid;
    gap: 4px;
    font-weight: 600;
  }
  #options-panel label.check-row {
    display: flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
  }
  #options-panel input[type="color"] {
    width: 100%;
    height: 30px;
    padding: 0;
    border: 1px solid #555555;
    border-radius: 4px;
    background: transparent;
    cursor: pointer;
  }
  #options-panel input[type="color"]:disabled {
    opacity: 0.4;
    cursor: default;
  }
  #options-panel select {
    width: 100%;
    box-sizing: border-box;
  }
</style>
</head>
<body data-tile-bg="solid" data-filter="bilinear">
<button
  id="menu-toggle"
  type="button"
  aria-label="${escapeHtml(tr("atlasViewer.options"))}"
  aria-controls="options-panel"
  aria-expanded="false"
  title="${escapeHtml(tr("atlasViewer.options"))}"
>
  <span></span>
  <span></span>
  <span></span>
</button>
<div id="options-panel" hidden>
  <label for="out-of-tile-color"
    >${tr("atlasViewer.outOfTileColor")}
    <input type="color" id="out-of-tile-color" value="#ffffff" />
  </label>
  <label for="in-tile-bg-mode"
    >${tr("atlasViewer.inTileBgMode")}
    <select id="in-tile-bg-mode">
      <option value="solid" selected>${tr("atlasViewer.solidColor")}</option>
      <option value="checkerboard">${tr("atlasViewer.checkerboard")}</option>
    </select>
  </label>
  <label for="in-tile-bg-color"
    >${tr("atlasViewer.inTileBgColor")}
    <input type="color" id="in-tile-bg-color" value="#ffffff" />
  </label>
  <label class="check-row" for="texture-filtering" title="${escapeHtml(tr("atlasViewer.textureFilteringHint"))}">
    <input type="checkbox" id="texture-filtering" checked />
    ${tr("atlasViewer.textureFiltering")}
  </label>
</div>
<div id="viewport">
  <div id="world">${tilesMarkup}</div>
</div>
<script>
(() => {
  const viewport = document.getElementById("viewport");
  const world = document.getElementById("world");
  const menuToggle = document.getElementById("menu-toggle");
  const optionsPanel = document.getElementById("options-panel");
  const outOfTileColor = document.getElementById("out-of-tile-color");
  const inTileBgMode = document.getElementById("in-tile-bg-mode");
  const inTileBgColor = document.getElementById("in-tile-bg-color");
  const textureFiltering = document.getElementById("texture-filtering");
  const tileImages = Array.from(document.querySelectorAll("img.tile"));
  const bounds = ${boundsJson};
  const MIN_SCALE = 0.01;
  const MAX_SCALE = 64;
  let scale = 1;
  let panX = 0;
  let panY = 0;
  let drag = null;
  const clampScale = (value) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, value));
  const apply = () => {
    world.style.transform = "translate(" + panX + "px, " + panY + "px) scale(" + scale + ")";
  };
  const fit = () => {
    const vw = viewport.clientWidth || window.innerWidth || 1;
    const vh = viewport.clientHeight || window.innerHeight || 1;
    const bw = Math.max(1, bounds.maxX - bounds.minX);
    const bh = Math.max(1, bounds.maxY - bounds.minY);
    const fitScale = Math.min(vw / bw, vh / bh) * 0.9;
    scale = clampScale(fitScale > 0 ? Math.min(1, fitScale) : 1);
    panX = (vw - bw * scale) / 2 - bounds.minX * scale;
    panY = (vh - bh * scale) / 2 - bounds.minY * scale;
    apply();
  };
  const zoomAt = (clientX, clientY, factor) => {
    if (!Number.isFinite(factor) || factor <= 0) {
      return;
    }
    const next = clampScale(scale * factor);
    if (!(next > 0) || next === scale) {
      return;
    }
    const rect = viewport.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const worldX = (x - panX) / scale;
    const worldY = (y - panY) / scale;
    scale = next;
    panX = x - worldX * scale;
    panY = y - worldY * scale;
    apply();
  };
  viewport.addEventListener("wheel", (event) => {
    event.preventDefault();
    const factor = Math.exp(-event.deltaY * 0.0015);
    zoomAt(event.clientX, event.clientY, factor);
  }, { passive: false });
  window.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const zoomIn =
      event.key === "+" ||
      event.key === "=" ||
      event.code === "Equal" ||
      event.code === "NumpadAdd";
    const zoomOut =
      event.key === "-" ||
      event.key === "_" ||
      event.code === "Minus" ||
      event.code === "NumpadSubtract";
    if (!zoomIn && !zoomOut) {
      return;
    }
    event.preventDefault();
    const rect = viewport.getBoundingClientRect();
    zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, zoomIn ? 1.25 : 0.8);
  });
  viewport.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) {
      return;
    }
    drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, panX, panY };
    viewport.setPointerCapture(event.pointerId);
    viewport.classList.add("dragging");
    event.preventDefault();
  });
  viewport.addEventListener("pointermove", (event) => {
    if (drag === null || event.pointerId !== drag.pointerId) {
      return;
    }
    panX = drag.panX + (event.clientX - drag.x);
    panY = drag.panY + (event.clientY - drag.y);
    apply();
  });
  const endDrag = (event) => {
    if (drag === null || event.pointerId !== drag.pointerId) {
      return;
    }
    drag = null;
    viewport.classList.remove("dragging");
    try {
      viewport.releasePointerCapture(event.pointerId);
    } catch (_error) {
      // Pointer capture may already be released.
    }
  };
  viewport.addEventListener("pointerup", endDrag);
  viewport.addEventListener("pointercancel", endDrag);
  menuToggle.addEventListener("click", () => {
    const open = optionsPanel.hidden;
    optionsPanel.hidden = !open;
    menuToggle.setAttribute("aria-expanded", open ? "true" : "false");
  });
  const applyOutOfTileColor = () => {
    document.body.style.setProperty("--out-of-tile-color", outOfTileColor.value);
  };
  const applyTileBgMode = () => {
    const mode = inTileBgMode.value === "checkerboard" ? "checkerboard" : "solid";
    document.body.dataset.tileBg = mode;
    inTileBgColor.disabled = mode === "checkerboard";
  };
  const applyTileBgColor = () => {
    document.body.style.setProperty("--tile-bg-color", inTileBgColor.value);
  };
  const applyTextureFiltering = () => {
    const bilinear = textureFiltering.checked === true;
    document.body.dataset.filter = bilinear ? "bilinear" : "nearest";
    for (const tile of tileImages) {
      tile.style.imageRendering = bilinear ? "auto" : "pixelated";
    }
  };
  outOfTileColor.addEventListener("input", applyOutOfTileColor);
  inTileBgMode.addEventListener("change", applyTileBgMode);
  inTileBgColor.addEventListener("input", applyTileBgColor);
  textureFiltering.addEventListener("change", applyTextureFiltering);
  applyOutOfTileColor();
  applyTileBgMode();
  applyTileBgColor();
  applyTextureFiltering();
  window.addEventListener("resize", fit);
  fit();
})();
</script>
</body>
</html>
`;
}
