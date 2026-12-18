/**
 * Texture-atlas export helpers (pure, no DOM): format table, tile file
 * names, subdirectory sanitizing and the standalone HTML viewer generated
 * beside the exported tile images. The viewer positions every tile at its
 * atlas grid coordinate, supports wheel and +/− (main and numpad) zoom,
 * and left-button drag panning.
 */
import type { GnumarusStillFormat } from "./GnumarusImageExport";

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
  const title = `${options.name} — Atlas`;
  const images = tiles
    .map((tile) => {
      const left = tile.tx * tileSize;
      const top = tile.ty * tileSize;
      return `    <img class="tile" src="${escapeHtml(tile.fileName)}" alt="Tile ${tile.tx},${tile.ty}" draggable="false" data-tx="${tile.tx}" data-ty="${tile.ty}" style="left: ${left}px; top: ${top}px; width: ${tileSize}px; height: ${tileSize}px" />`;
    })
    .join("\n");
  const tilesMarkup = images === "" ? "" : `\n${images}\n`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<style>
  html, body {
    margin: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: #333333;
  }
  #viewport {
    position: fixed;
    inset: 0;
    overflow: hidden;
    cursor: grab;
    touch-action: none;
    background: #333333;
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
    will-change: transform;
  }
  .tile {
    position: absolute;
    display: block;
    image-rendering: pixelated;
    user-select: none;
    -webkit-user-drag: none;
    pointer-events: none;
    background-color: #c7c7c7;
    background-image:
      linear-gradient(45deg, #949494 25%, transparent 25%, transparent 75%, #949494 75%),
      linear-gradient(45deg, #949494 25%, transparent 25%, transparent 75%, #949494 75%);
    background-size: 32px 32px;
    background-position: 0 0, 16px 16px;
  }
</style>
</head>
<body>
<div id="viewport">
  <div id="world">${tilesMarkup}</div>
</div>
<script>
(() => {
  const viewport = document.getElementById("viewport");
  const world = document.getElementById("world");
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
  window.addEventListener("resize", fit);
  fit();
})();
</script>
</body>
</html>
`;
}
