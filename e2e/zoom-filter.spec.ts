import { expect, test, type Page } from "@playwright/test";
import { layerScreenTarget, loadBlankProject, paintLayerRect, setBrushColor } from "./e2e-helpers";

interface CanvasColorStats {
  width: number;
  height: number;
  white: number;
  red: number;
  intermediate: number;
  darkRedHalo: number;
  intermediateWithFlatRedChannel: number;
}

async function canvasColorStats(
  page: Page,
  region: { x0: number; y0: number; x1: number; y1: number },
): Promise<CanvasColorStats> {
  const shot = Array.from(await page.locator("gnumarus-shell canvas").screenshot());
  return page.evaluate(async ([png, box]: [number[], { x0: number; y0: number; x1: number; y1: number }]) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(png)], { type: "image/png" }));
    const probe = document.createElement("canvas");
    probe.width = bitmap.width;
    probe.height = bitmap.height;
    const context = probe.getContext("2d");
    if (context === null) {
      throw new Error("2D canvas unavailable");
    }
    context.drawImage(bitmap, 0, 0);
    const target = document.querySelector("gnumarus-shell")?.shadowRoot?.querySelector("canvas") ?? null;
    const rect = target?.getBoundingClientRect();
    if (rect === undefined || rect.width <= 0 || rect.height <= 0) {
      throw new Error("canvas box is missing");
    }
    const scale = bitmap.width / rect.width;
    const sx0 = Math.max(0, Math.floor((box.x0 - rect.left) * scale));
    const sy0 = Math.max(0, Math.floor((box.y0 - rect.top) * scale));
    const sx1 = Math.min(bitmap.width, Math.ceil((box.x1 - rect.left) * scale));
    const sy1 = Math.min(bitmap.height, Math.ceil((box.y1 - rect.top) * scale));
    const data = context.getImageData(sx0, sy0, Math.max(0, sx1 - sx0), Math.max(0, sy1 - sy0)).data;
    let white = 0;
    let red = 0;
    let intermediate = 0;
    let darkRedHalo = 0;
    let intermediateWithFlatRedChannel = 0;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? 0;
      const b = data[i + 2] ?? 0;
      if (r === 255 && g === 255 && b === 255) {
        white += 1;
      } else if (r === 255 && g === 0 && b === 0) {
        red += 1;
      } else if (g > 4 && g < 251) {
        intermediate += 1;
        if (r < 250) {
          darkRedHalo += 1;
        } else {
          intermediateWithFlatRedChannel += 1;
        }
      }
    }
    return {
      width: bitmap.width,
      height: bitmap.height,
      white,
      red,
      intermediate,
      darkRedHalo,
      intermediateWithFlatRedChannel,
    };
  }, [shot, region] as [number[], { x0: number; y0: number; x1: number; y1: number }]);
}

async function redSquareRegion(page: Page): Promise<{ x0: number; y0: number; x1: number; y1: number }> {
  const topLeft = await layerScreenTarget(page, 20, 20);
  const bottomRight = await layerScreenTarget(page, 108, 108);
  return { x0: topLeft.x, y0: topLeft.y, x1: bottomRight.x, y1: bottomRight.y };
}

async function paintRedSquare(page: Page): Promise<void> {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 256);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          setBackgroundMode(mode: string): void;
          setBackgroundColor(hex: string): void;
        };
      };
    };
    root.__gnumarus?.engine?.setBackgroundMode("solid");
    root.__gnumarus?.engine?.setBackgroundColor("#ffffff");
  });
  await paintLayerRect(page, "#ff0000", 32, 32, 95, 95);
}

test("zoom below 100% filters red edges smoothly without straight-alpha halos @recent", async ({ page }) => {
  await paintRedSquare(page);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { zoomToFit(): void; setZoom(zoom: number): void } } };
    root.__gnumarus?.engine?.zoomToFit();
    root.__gnumarus?.engine?.setZoom(0.43);
  });
  const stats = await canvasColorStats(page, await redSquareRegion(page));
  expect(stats.red).toBeGreaterThan(0);
  expect(stats.white).toBeGreaterThan(0);
  // Bilinear minification creates smooth edge shades over the white backdrop.
  expect(stats.intermediate).toBeGreaterThan(20);
  // Premultiplied-alpha sampling keeps the red channel at 255 on every edge
  // shade; straight-alpha hardware filtering would darken it to ~191.
  expect(stats.darkRedHalo).toBe(0);
  expect(stats.intermediateWithFlatRedChannel).toBe(stats.intermediate);
});

test("zoom at 100% keeps crisp nearest-neighbor texels @recent", async ({ page }) => {
  await paintRedSquare(page);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setZoom(zoom: number): void } } };
    root.__gnumarus?.engine?.setZoom(1);
  });
  const stats = await canvasColorStats(page, await redSquareRegion(page));
  expect(stats.red).toBeGreaterThan(0);
  expect(stats.white).toBeGreaterThan(0);
  expect(stats.intermediate).toBe(0);
});

test("zoom at 21% averages sub-pixel line patterns instead of aliasing @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 256);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { setBackgroundMode(mode: string): void; setBackgroundColor(hex: string): void } };
    };
    root.__gnumarus?.engine?.setBackgroundMode("solid");
    root.__gnumarus?.engine?.setBackgroundColor("#ffffff");
  });
  await setBrushColor(page, "#ff0000");
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { setShapeFilled(filled: boolean): void; commitShapeRect(x0: number, y0: number, x1: number, y1: number): boolean } };
    };
    root.__gnumarus?.engine?.setShapeFilled(true);
    for (let x = 64; x < 128; x += 4) {
      root.__gnumarus?.engine?.commitShapeRect(x, 64, x, 128);
    }
  });
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { zoomToFit(): void; setZoom(zoom: number): void } };
    };
    root.__gnumarus?.engine?.zoomToFit();
    root.__gnumarus?.engine?.setZoom(0.21);
  });
  const topLeft = await layerScreenTarget(page, 72, 72);
  const bottomRight = await layerScreenTarget(page, 120, 120);
  const region = { x0: topLeft.x, y0: topLeft.y, x1: bottomRight.x, y1: bottomRight.y };
  const shot = Array.from(await page.locator("gnumarus-shell canvas").screenshot());
  const result = await page.evaluate(async ([png, box]: [number[], typeof region]) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(png)], { type: "image/png" }));
    const probe = document.createElement("canvas");
    probe.width = bitmap.width;
    probe.height = bitmap.height;
    const context = probe.getContext("2d");
    if (context === null) {
      throw new Error("2D canvas unavailable");
    }
    context.drawImage(bitmap, 0, 0);
    const target = document.querySelector("gnumarus-shell")?.shadowRoot?.querySelector("canvas") ?? null;
    const rect = target?.getBoundingClientRect();
    if (rect === undefined || rect.width <= 0 || rect.height <= 0) {
      throw new Error("canvas box is missing");
    }
    const scale = bitmap.width / rect.width;
    const sx0 = Math.max(0, Math.floor((box.x0 - rect.left) * scale));
    const sy0 = Math.max(0, Math.floor((box.y0 - rect.top) * scale));
    const sx1 = Math.min(bitmap.width, Math.ceil((box.x1 - rect.left) * scale));
    const sy1 = Math.min(bitmap.height, Math.ceil((box.y1 - rect.top) * scale));
    const data = context.getImageData(sx0, sy0, Math.max(0, sx1 - sx0), Math.max(0, sy1 - sy0)).data;
    let count = 0;
    let sum = 0;
    let sumSq = 0;
    let min = 255;
    let max = 0;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? 0;
      const b = data[i + 2] ?? 0;
      // Only look at red-on-white blend pixels (ignore checker/scene colors).
      if (r !== 255 || g !== b) {
        continue;
      }
      count += 1;
      sum += g;
      sumSq += g * g;
      if (g < min) min = g;
      if (g > max) max = g;
    }
    const mean = count > 0 ? sum / count : 0;
    const variance = count > 0 ? Math.max(0, sumSq / count - mean * mean) : 0;
    return { count, mean, stdDev: Math.sqrt(variance), min, max };
  }, [shot, region] as [number[], typeof region]);
  // 1-of-4 red coverage gives ~25% red, i.e. green ~191, averaged over the
  // 4.76-texel footprint with little moire.
  expect(result.count).toBeGreaterThan(20);
  expect(result.mean).toBeGreaterThan(175);
  expect(result.mean).toBeLessThan(207);
  expect(result.stdDev).toBeLessThan(18);
});
