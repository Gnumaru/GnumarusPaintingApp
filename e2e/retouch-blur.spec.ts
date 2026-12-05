import { expect, test } from "@playwright/test";
import {
  layerScreenTarget,
  loadBlankProject,
  paintLayerRect,
  readPixel,
  selectTool,
  setBrushColor,
} from "./e2e-helpers";

async function backAndForth(page: import("@playwright/test").Page): Promise<void> {
  const a = await layerScreenTarget(page, 16, 32);
  const b = await layerScreenTarget(page, 48, 32);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.move(a.x, a.y, { steps: 8 });
  await page.mouse.up();
}

async function paintEdge(page: import("@playwright/test").Page): Promise<void> {
  await paintLayerRect(page, "#000000", 0, 0, 31, 63);
  await paintLayerRect(page, "#ffffff", 32, 0, 63, 63);
}

test("blur paints through the stroke engine and undoes in one step @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintEdge(page);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
  await selectTool(page, "Blur");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await expect(box.locator("#brushPreset")).toBeVisible();
  await expect(box.locator("#brushSize")).toBeVisible();
  await expect(box.locator("#brushTipKind")).toBeVisible();
  await expect(box.locator("#blendMode")).toHaveCount(0);
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("8");
  await expect(box.getByRole("checkbox", { name: "Accumulate" })).toBeChecked();
  await backAndForth(page);
  const painted = await readPixel(page, 32, 32);
  expect(painted).not.toBeNull();
  // Black/white edge averaged: strictly between, still gray.
  expect(painted!.r).toBeGreaterThan(0);
  expect(painted!.r).toBeLessThan(255);
  expect(painted!.r).toBe(painted!.g);
  expect(painted!.g).toBe(painted!.b);
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
});

test("blur without accumulate applies once per stroke @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ffffff", 0, 0, 63, 63);
  await setBrushColor(page, "#000000");
  const dot = await layerScreenTarget(page, 32, 32);
  // Small hard dot so the 3x3 average reaches the white background.
  await selectTool(page, "Brush");
  const brushBox = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await brushBox.locator("#brushPreset").selectOption("Pixel Hard");
  await brushBox.locator("#brushSize").fill("2");
  await page.mouse.move(dot.x, dot.y);
  await page.mouse.down();
  await page.mouse.up();
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
  await selectTool(page, "Blur");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("8");
  await box.getByRole("checkbox", { name: "Accumulate" }).uncheck();
  await page.mouse.move(dot.x, dot.y);
  await page.mouse.down();
  await page.mouse.up();
  // Union mask + repaint from the snapshot: single blur lifts the center off black.
  const painted = await readPixel(page, 32, 32);
  expect(painted).not.toBeNull();
  expect(painted!.r).toBeGreaterThan(0);
  expect(painted!.r).toBe(painted!.g);
  expect(painted!.g).toBe(painted!.b);
  // A second stroke compounds on the first (each stroke snapshots anew).
  await page.mouse.move(dot.x, dot.y);
  await page.mouse.down();
  await page.mouse.up();
  const twice = await readPixel(page, 32, 32);
  expect(twice).not.toBeNull();
  expect(twice!.r).toBeGreaterThan(painted!.r);
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual(painted);
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
});

test("blur shares brush size and soft tip, ignoring blend @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ffffff", 0, 0, 63, 63);
  await setBrushColor(page, "#000000");
  const dot = await layerScreenTarget(page, 32, 32);
  // Paint one hard black dot with the brush tool (Pixel Hard size 1).
  await selectTool(page, "Brush");
  const brushBox = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await brushBox.locator("#brushPreset").selectOption("Pixel Hard");
  await brushBox.locator("#brushSize").fill("1");
  await page.mouse.move(dot.x, dot.y);
  await page.mouse.down();
  await page.mouse.up();
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
  await selectTool(page, "Blur");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  // Blur-exclusive option first, then brush rows; blend hidden.
  await expect(box.locator("#blurMode")).toBeVisible();
  await expect(box.locator("#brushPreset")).toBeVisible();
  await expect(box.locator("#brushSize")).toBeVisible();
  await expect(box.locator("#brushTipKind")).toBeVisible();
  await expect(box.locator("#stabilizerMode")).toBeVisible();
  await expect(box.locator("#blendMode")).toHaveCount(0);
  const order = await box.evaluate((el) => {
    const ids: string[] = [];
    el.querySelectorAll("select, input").forEach((node) => {
      const id = (node as HTMLElement).id;
      if (id === "blurMode" || id === "brushPreset" || id === "brushSize") {
        ids.push(id);
      }
    });
    return ids;
  });
  expect(order.indexOf("blurMode")).toBeLessThan(order.indexOf("brushPreset"));
  expect(order.indexOf("blurMode")).toBeLessThan(order.indexOf("brushSize"));
  // Size 1 touches only the center pixel: far neighbor stays white.
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("1");
  await page.mouse.move(dot.x, dot.y);
  await page.mouse.down();
  await page.mouse.up();
  expect(await readPixel(page, 40, 32)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
  await page.keyboard.press("Control+z");
  // Size 8 spreads the dot: neighbor 3px away picks up gray.
  await box.locator("#brushSize").fill("8");
  await page.mouse.move(dot.x, dot.y);
  await page.mouse.down();
  await page.mouse.up();
  const near = await readPixel(page, 35, 32);
  expect(near).not.toBeNull();
  expect(near!.r).toBeLessThan(255);
  expect(near!.r).toBe(near!.g);
  expect(near!.g).toBe(near!.b);
  await page.keyboard.press("Control+z");
  // Soft tip still blurs (feathered): center lifts off black.
  await box.locator("#brushPreset").selectOption("Soft Round");
  await box.locator("#brushSize").fill("16");
  await page.mouse.move(dot.x, dot.y);
  await page.mouse.down();
  await page.mouse.up();
  const soft = await readPixel(page, 32, 32);
  expect(soft).not.toBeNull();
  expect(soft!.r).toBeGreaterThan(0);
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
});

test("blur sharpen mode darkens a soft dot @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#808080", 0, 0, 63, 63);
  await setBrushColor(page, "#646464");
  const dot = await layerScreenTarget(page, 32, 32);
  await selectTool(page, "Brush");
  const brushBox = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await brushBox.locator("#brushPreset").selectOption("Pixel Hard");
  // Small dot so the 3x3 average reaches the background.
  await brushBox.locator("#brushSize").fill("2");
  await page.mouse.move(dot.x, dot.y);
  await page.mouse.down();
  await page.mouse.up();
  expect(await readPixel(page, 32, 32)).toEqual({ r: 100, g: 100, b: 100, a: 255 });
  await selectTool(page, "Blur");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("8");
  await box.locator("#blurMode").selectOption("sharpen");
  await page.mouse.move(dot.x, dot.y);
  await page.mouse.down();
  await page.mouse.up();
  const sharpened = await readPixel(page, 32, 32);
  expect(sharpened).not.toBeNull();
  expect(sharpened!.r).toBeLessThan(100);
  expect(sharpened!.r).toBe(sharpened!.g);
  expect(sharpened!.g).toBe(sharpened!.b);
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 100, g: 100, b: 100, a: 255 });
});
