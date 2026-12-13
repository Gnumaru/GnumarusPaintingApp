import { expect, test } from "@playwright/test";
import { layerPixelToScreen, snapPanToPixelGrid } from "../src/canvas/GnumarusViewportMath";
import { getViewState, layerScreenTarget, loadBlankProject, selectTool, setBrushColor } from "./e2e-helpers";

/**
 * 100% zoom must render every opaque texel exactly: the view snaps to the
 * device grid at integer zooms, so the screen matches a CPU composite
 * whatever the zoom history was (fit-then-100 vs wheel-zoom-then-100).
 */
async function paintAsymmetric(page: import("@playwright/test").Page): Promise<void> {
  await selectTool(page, "Brush");
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await page.locator('gnumarus-shell [data-testid="tool-options"] input#brushSize').fill("1");
  await setBrushColor(page, "#ff0000");
  await page.getByRole("button", { name: "Bucket fill" }).click();
  const center = await layerScreenTarget(page, 32, 32);
  await page.mouse.click(center.x, center.y);
  await setBrushColor(page, "#000000");
  await selectTool(page, "Brush");
  for (const [lx, ly] of [[5, 7], [40, 10], [22, 51]] as Array<[number, number]>) {
    const dot = await layerScreenTarget(page, lx, ly);
    await page.mouse.click(dot.x, dot.y);
  }
}

async function viewPan(page: import("@playwright/test").Page): Promise<{ panX: number; panY: number }> {
  return page.evaluate(() => {
    const engine = (window as unknown as { __gnumarus?: { engine?: Record<string, unknown> } }).__gnumarus?.engine;
    return { panX: (engine?.["panX"] as number) ?? 0, panY: (engine?.["panY"] as number) ?? 0 };
  });
}

async function mismatchedTexels(page: import("@playwright/test").Page): Promise<string[]> {
  const canvas = page.locator("gnumarus-shell canvas");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  const shot = await page.screenshot({ clip: box });
  const state = await getViewState(page);
  const pan = await viewPan(page);
  const rect = { left: box.x, top: box.y, width: box.width, height: box.height };
  const dpr = await page.evaluate(() => Math.min(2, window.devicePixelRatio || 1));
  const snapped = snapPanToPixelGrid(pan.panX, pan.panY, rect, state.zoom, state.rotation, dpr, 64, 64);
  const view = { zoom: state.zoom, panX: snapped.panX, panY: snapped.panY, rotation: state.rotation, flipX: false, flipY: false };
  const identity = { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 };
  const pts: Array<{ sx: number; sy: number }> = [];
  for (let ly = 0; ly < 64; ly += 1) {
    for (let lx = 0; lx < 64; lx += 1) {
      const s = layerPixelToScreen(lx, ly, rect, 64, 64, view, identity);
      pts.push({ sx: Math.floor(s.x - box.x), sy: Math.floor(s.y - box.y) });
    }
  }
  const arg: { bytes: number[]; w: number; h: number; pts: Array<{ sx: number; sy: number }> } = {
    bytes: Array.from(shot),
    w: Math.floor(box.width),
    h: Math.floor(box.height),
    pts,
  };
  const result: { bad: string[] } = await page.evaluate(async ({ bytes, w, h, pts }) => {
    const blob = new Blob([new Uint8Array(bytes)], { type: "image/png" });
    const bmp = await createImageBitmap(blob);
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext("2d", { willReadFrequently: true });
    if (ctx === null) {
      return { bad: ["no-2d-context"] };
    }
    ctx.drawImage(bmp, 0, 0);
    bmp.close();
    const img = ctx.getImageData(0, 0, w, h);
    const root = window as unknown as { __gnumarus?: { engine?: { readPixel(x: number, y: number): { r: number; g: number; b: number; a: number } | null } } };
    const readPixel = root.__gnumarus?.engine?.readPixel;
    if (readPixel === undefined) {
      return { bad: ["no-engine"] };
    }
    const bad: string[] = [];
    for (let i = 0; i < pts.length; i += 1) {
      const lx = i % 64;
      const ly = Math.floor(i / 64);
      const expected = readPixel.call(root.__gnumarus?.engine, lx, ly);
      if (expected === null || expected.a !== 255) {
        continue;
      }
      const p = pts[i];
      if (p === undefined || p.sx < 0 || p.sy < 0 || p.sx >= w || p.sy >= h) {
        continue;
      }
      const j = (p.sy * w + p.sx) * 4;
      if (img.data[j] !== expected.r || img.data[j + 1] !== expected.g || img.data[j + 2] !== expected.b) {
        bad.push(`${lx},${ly}:${expected.r},${expected.g},${expected.b}->${img.data[j]},${img.data[j + 1]},${img.data[j + 2]}`);
      }
    }
    return { bad };
  }, arg);
  return result.bad;
}

test("100 percent zoom renders every texel exactly after fit @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintAsymmetric(page);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { zoomToFit(): void; setZoom(z: number): void } } };
    root.__gnumarus?.engine?.zoomToFit();
    root.__gnumarus?.engine?.setZoom(1);
  });
  expect(await mismatchedTexels(page)).toEqual([]);
});

test("100 percent zoom renders every texel exactly after wheel zoom @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintAsymmetric(page);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { zoomAtPoint(x: number, y: number, f: number): void; setZoom(z: number): void } } };
    const engine = root.__gnumarus?.engine;
    engine?.zoomAtPoint(400, 300, 1.37);
    engine?.zoomAtPoint(500, 350, 1.41);
    engine?.zoomAtPoint(300, 400, 0.73);
    engine?.setZoom(1);
  });
  expect(await mismatchedTexels(page)).toEqual([]);
});

/**
 * Odd canvas sizes (33x49) regressed the center-anchored snap: with an odd
 * width/height the project origin sits half a texel off the device grid, so
 * a center snap leaves every edge sampling texel boundaries and Nearest
 * eats/duplicates rows and columns. The edge-anchored snap fixes it.
 */
async function loadStripedOddProject(page: import("@playwright/test").Page): Promise<void> {
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          loadProject(
            width: number,
            height: number,
            inputs: Array<{
              id: string;
              name: string;
              visible: boolean;
              opacity: number;
              width: number;
              height: number;
              buffer: Uint8ClampedArray;
              transform: unknown;
              lockedChannels: { r: boolean; g: boolean; b: boolean; a: boolean };
            }>,
          ): void;
        };
      };
    };
    const w = 33;
    const h = 49;
    const buffer = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = (y * w + x) * 4;
        // Distinct-ish per texel so a duplicated/missing row or column
        // always changes the sampled color.
        buffer[i] = (x * 7 + 11) % 256;
        buffer[i + 1] = (y * 5 + 13) % 256;
        buffer[i + 2] = (x * 3 + y * 11 + 17) % 256;
        buffer[i + 3] = 255;
      }
    }
    root.__gnumarus?.engine?.loadProject(w, h, [
      {
        id: "layer0",
        name: "Layer 1",
        visible: true,
        opacity: 1,
        width: w,
        height: h,
        buffer,
        transform: {
          x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1,
          skewX: 0, skewY: 0, rotationX: 0, rotationY: 0,
        },
        lockedChannels: { r: false, g: false, b: false, a: false },
      },
    ]);
  });
}

async function mismatchedOddTexels(page: import("@playwright/test").Page): Promise<string[]> {
  const canvas = page.locator("gnumarus-shell canvas");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  const shot = await page.screenshot({ clip: box });
  const state = await getViewState(page);
  const pan = await viewPan(page);
  const rect = { left: box.x, top: box.y, width: box.width, height: box.height };
  const dpr = await page.evaluate(() => Math.min(2, window.devicePixelRatio || 1));
  const snapped = snapPanToPixelGrid(pan.panX, pan.panY, rect, state.zoom, state.rotation, dpr, 33, 49);
  const view = { zoom: state.zoom, panX: snapped.panX, panY: snapped.panY, rotation: state.rotation, flipX: false, flipY: false };
  const identity = { x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotationX: 0, rotationY: 0 };
  const pts: Array<{ sx: number; sy: number }> = [];
  for (let ly = 0; ly < 49; ly += 1) {
    for (let lx = 0; lx < 33; lx += 1) {
      const s = layerPixelToScreen(lx, ly, rect, 33, 49, view, identity);
      pts.push({ sx: Math.floor(s.x - box.x), sy: Math.floor(s.y - box.y) });
    }
  }
  const arg: { bytes: number[]; w: number; h: number; pts: Array<{ sx: number; sy: number }> } = {
    bytes: Array.from(shot),
    w: Math.floor(box.width),
    h: Math.floor(box.height),
    pts,
  };
  const result: { bad: string[] } = await page.evaluate(async ({ bytes, w, h, pts }) => {
    const blob = new Blob([new Uint8Array(bytes)], { type: "image/png" });
    const bmp = await createImageBitmap(blob);
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext("2d", { willReadFrequently: true });
    if (ctx === null) {
      return { bad: ["no-2d-context"] };
    }
    ctx.drawImage(bmp, 0, 0);
    bmp.close();
    const img = ctx.getImageData(0, 0, w, h);
    const root = window as unknown as { __gnumarus?: { engine?: { readPixel(x: number, y: number): { r: number; g: number; b: number; a: number } | null } } };
    const readPixel = root.__gnumarus?.engine?.readPixel;
    if (readPixel === undefined) {
      return { bad: ["no-engine"] };
    }
    const bad: string[] = [];
    for (let i = 0; i < pts.length; i += 1) {
      const lx = i % 33;
      const ly = Math.floor(i / 33);
      const expected = readPixel.call(root.__gnumarus?.engine, lx, ly);
      if (expected === null || expected.a !== 255) {
        continue;
      }
      const p = pts[i];
      if (p === undefined || p.sx < 0 || p.sy < 0 || p.sx >= w || p.sy >= h) {
        continue;
      }
      const j = (p.sy * w + p.sx) * 4;
      if (img.data[j] !== expected.r || img.data[j + 1] !== expected.g || img.data[j + 2] !== expected.b) {
        bad.push(`${lx},${ly}:${expected.r},${expected.g},${expected.b}->${img.data[j]},${img.data[j + 1]},${img.data[j + 2]}`);
      }
    }
    return { bad };
  }, arg);
  return result.bad;
}

test("100 percent zoom renders every texel exactly on odd canvas after fit @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadStripedOddProject(page);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { zoomToFit(): void; setZoom(z: number): void } } };
    root.__gnumarus?.engine?.zoomToFit();
    root.__gnumarus?.engine?.setZoom(1);
  });
  expect(await mismatchedOddTexels(page)).toEqual([]);
});

test("100 percent zoom renders every texel exactly on odd canvas after wheel zoom @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadStripedOddProject(page);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { zoomAtPoint(x: number, y: number, f: number): void; setZoom(z: number): void } } };
    const engine = root.__gnumarus?.engine;
    engine?.zoomAtPoint(400, 300, 1.37);
    engine?.zoomAtPoint(500, 350, 1.41);
    engine?.zoomAtPoint(300, 400, 0.73);
    engine?.setZoom(1);
  });
  expect(await mismatchedOddTexels(page)).toEqual([]);
});
