import { expect, test } from "@playwright/test";
import {
  layerScreenTarget,
  loadBlankProject,
  paintLayerRect,
  readPixel,
  selectTool,
  setBrushColor,
} from "./e2e-helpers";

async function dotAt(page: import("@playwright/test").Page, lx: number, ly: number): Promise<void> {
  const c = await layerScreenTarget(page, lx, ly);
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.mouse.up();
}

async function regionSnapshot(page: import("@playwright/test").Page): Promise<unknown[]> {
  return page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { readPixel(x: number, y: number): unknown } } };
    const engine = root.__gnumarus?.engine;
    if (engine === undefined) {
      return [];
    }
    const out: unknown[] = [];
    for (let y = 28; y <= 36; y += 1) {
      for (let x = 28; x <= 36; x += 1) {
        out.push(engine.readPixel(x, y));
      }
    }
    return out;
  });
}

test("jumble displaces pixels through the brush engine @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ffffff", 0, 0, 63, 63);
  await setBrushColor(page, "#ff0000");
  const dot = await layerScreenTarget(page, 32, 32);
  await selectTool(page, "Brush");
  const brushBox = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await brushBox.locator("#brushPreset").selectOption("Pixel Hard");
  await brushBox.locator("#brushSize").fill("2");
  await page.mouse.move(dot.x, dot.y);
  await page.mouse.down();
  await page.mouse.up();
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await selectTool(page, "Jumble");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("8");
  const before = await regionSnapshot(page);
  await dotAt(page, 32, 32);
  const after = await regionSnapshot(page);
  expect(JSON.stringify(after)).not.toBe(JSON.stringify(before));
  // One undo step removes the whole stroke.
  await page.keyboard.press("Control+z");
  expect(JSON.stringify(await regionSnapshot(page))).toBe(JSON.stringify(before));
});

test("jumble second stroke shuffles again @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ffffff", 0, 0, 63, 63);
  await setBrushColor(page, "#ff0000");
  const dot = await layerScreenTarget(page, 32, 32);
  await selectTool(page, "Brush");
  const brushBox = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await brushBox.locator("#brushPreset").selectOption("Pixel Hard");
  await brushBox.locator("#brushSize").fill("2");
  await page.mouse.move(dot.x, dot.y);
  await page.mouse.down();
  await page.mouse.up();
  await selectTool(page, "Jumble");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("8");
  const before = await regionSnapshot(page);
  await dotAt(page, 32, 32);
  const once = await regionSnapshot(page);
  expect(JSON.stringify(once)).not.toBe(JSON.stringify(before));
  await dotAt(page, 32, 32);
  const twice = await regionSnapshot(page);
  expect(JSON.stringify(twice)).not.toBe(JSON.stringify(once));
  await page.keyboard.press("Control+z");
  expect(JSON.stringify(await regionSnapshot(page))).toBe(JSON.stringify(once));
  await page.keyboard.press("Control+z");
  expect(JSON.stringify(await regionSnapshot(page))).toBe(JSON.stringify(before));
});

test("jumble shares brush size and soft tip, ignoring blend and accumulate @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ffffff", 0, 0, 63, 63);
  await setBrushColor(page, "#ff0000");
  const dot = await layerScreenTarget(page, 32, 32);
  await selectTool(page, "Brush");
  const brushBox = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await brushBox.locator("#brushPreset").selectOption("Pixel Hard");
  await brushBox.locator("#brushSize").fill("2");
  await page.mouse.move(dot.x, dot.y);
  await page.mouse.down();
  await page.mouse.up();
  await selectTool(page, "Jumble");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  // Hint first, then brush rows; blend and accumulate hidden (ignored).
  await expect(box).toContainText("randomly");
  await expect(box.locator("#brushPreset")).toBeVisible();
  await expect(box.locator("#brushSize")).toBeVisible();
  await expect(box.locator("#brushTipKind")).toBeVisible();
  await expect(box.locator("#stabilizerMode")).toBeVisible();
  await expect(box.locator("#blendMode")).toHaveCount(0);
  await expect(box.getByRole("checkbox", { name: "Accumulate" })).toHaveCount(0);
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("16");
  const before = await regionSnapshot(page);
  await dotAt(page, 32, 32);
  // Footprint reaches the dot but never the far corner pixel.
  expect(JSON.stringify(await regionSnapshot(page))).not.toBe(JSON.stringify(before));
  expect(await readPixel(page, 8, 32)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
  await page.keyboard.press("Control+z");
  expect(JSON.stringify(await regionSnapshot(page))).toBe(JSON.stringify(before));
  // Soft tip still shuffles (feathered): the region changes.
  await box.locator("#brushPreset").selectOption("Soft Round");
  await box.locator("#brushSize").fill("16");
  await dotAt(page, 32, 32);
  expect(JSON.stringify(await regionSnapshot(page))).not.toBe(JSON.stringify(before));
  await page.keyboard.press("Control+z");
  expect(JSON.stringify(await regionSnapshot(page))).toBe(JSON.stringify(before));
});

test("jumble stroke follows the drag and undoes in one step @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#000000", 0, 0, 31, 63);
  await paintLayerRect(page, "#ffffff", 32, 0, 63, 63);
  await selectTool(page, "Jumble");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("8");
  const before = await regionSnapshot(page);
  const a = await layerScreenTarget(page, 24, 32);
  const b = await layerScreenTarget(page, 40, 32);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  expect(JSON.stringify(await regionSnapshot(page))).not.toBe(JSON.stringify(before));
  // One undo step removes the whole stroke.
  await page.keyboard.press("Control+z");
  expect(JSON.stringify(await regionSnapshot(page))).toBe(JSON.stringify(before));
});
