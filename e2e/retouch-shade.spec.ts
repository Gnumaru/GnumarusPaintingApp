import { expect, test } from "@playwright/test";
import {
  layerScreenTarget,
  loadBlankProject,
  paintLayerRect,
  readPixel,
  selectTool,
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

test("shading paints through the stroke engine and undoes in one step @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#808080", 0, 0, 63, 63);
  await selectTool(page, "Shading");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  // Shading now shares the brush options (preset/size/tip, no blend).
  await expect(box.locator("#brushPreset")).toBeVisible();
  await expect(box.locator("#brushSize")).toBeVisible();
  await expect(box.locator("#brushTipKind")).toBeVisible();
  await expect(box.locator("#blendMode")).toHaveCount(0);
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("8");
  // Accumulate is on by default: overlapping dabs compound within the stroke.
  await expect(box.getByRole("checkbox", { name: "Accumulate" })).toBeChecked();
  await backAndForth(page);
  const painted = await readPixel(page, 32, 32);
  expect(painted).not.toBeNull();
  // Gray 128 lightened twice at 0.2 must be well past a single application (153).
  expect(painted!.r).toBeGreaterThan(160);
  expect(painted!.r).toBe(painted!.g);
  expect(painted!.g).toBe(painted!.b);
  // One undo step removes the whole stroke.
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 128, g: 128, b: 128, a: 255 });
});

test("shading without accumulate applies once per stroke @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#808080", 0, 0, 63, 63);
  await selectTool(page, "Shading");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("8");
  await box.getByRole("checkbox", { name: "Accumulate" }).uncheck();
  await backAndForth(page);
  // Union mask + repaint from the snapshot: overlapping dabs in one stroke
  // apply exactly once (128 -> 128 + 127*0.2 = 153.4 -> 153).
  const painted = await readPixel(page, 32, 32);
  expect(painted).toEqual({ r: 153, g: 153, b: 153, a: 255 });
  // A second stroke compounds on the first (each stroke snapshots anew).
  await backAndForth(page);
  const twice = await readPixel(page, 32, 32);
  expect(twice!.r).toBeGreaterThan(153);
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 153, g: 153, b: 153, a: 255 });
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 128, g: 128, b: 128, a: 255 });
});

test("shading shares brush size and soft tip, ignoring blend @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#808080", 0, 0, 63, 63);
  await selectTool(page, "Shading");
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
  // Brush rows are present, blend is hidden (ignored for shading).
  // Default preset is Soft Round, so spacing controls are visible.
  await expect(box.locator("#brushPreset")).toBeVisible();
  await expect(box.locator("#brushSize")).toBeVisible();
  await expect(box.locator("#brushTipKind")).toBeVisible();
  await expect(box.locator("#brushSpacing")).toBeVisible();
  await expect(box.locator("#stabilizerMode")).toBeVisible();
  await expect(box.locator("#blendMode")).toHaveCount(0);
  await expect(box.locator("#shadeMode")).toBeVisible();
  await expect(box.locator("#shadeAmount")).toBeVisible();
  // Brush size drives the shading footprint: size 1 paints 1px, size 8 paints wide.
  await box.locator("#brushPreset").selectOption("Pixel Hard");
  await box.locator("#brushSize").fill("1");
  await box.locator("#shadeAmount").fill("100");
  const center = await layerScreenTarget(page, 32, 32);
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.up();
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
  expect(await readPixel(page, 40, 32)).toEqual({ r: 128, g: 128, b: 128, a: 255 });
  await page.keyboard.press("Control+z");
  await box.locator("#brushSize").fill("8");
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.up();
  expect(await readPixel(page, 35, 32)).not.toEqual({ r: 128, g: 128, b: 128, a: 255 });
  await page.keyboard.press("Control+z");
  // Soft tip still shades (feathered): center goes white with full amount.
  await box.locator("#brushPreset").selectOption("Soft Round");
  await box.locator("#brushSize").fill("16");
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.up();
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
  await page.keyboard.press("Control+z");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 128, g: 128, b: 128, a: 255 });
});
