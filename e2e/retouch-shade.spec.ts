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
  // Accumulate is on by default: overlapping dabs compound within the stroke.
  const box = page.locator('gnumarus-shell [data-testid="tool-options"]');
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
  await page.locator('gnumarus-shell [data-testid="tool-options"]').getByRole("checkbox", { name: "Accumulate" }).uncheck();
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
