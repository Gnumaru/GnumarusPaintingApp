import { expect, test } from "@playwright/test";
import {
  getFloatingTransform,
  getSelectionHandle,
  getViewState,
  layerScreenTarget,
  loadBlankProject,
  paintCenter,
  selectTool,
  setBrushColor,
} from "./e2e-helpers";

async function makeFloating5x5(page: import("@playwright/test").Page): Promise<void> {
  await loadBlankProject(page, 64);
  await selectTool(page, "Brush");
  await setBrushColor(page, "#ff0000");
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setBrushSize(size: number): void } } };
    root.__gnumarus?.shell?.setBrushSize(3);
  });
  await paintCenter(page);
  await selectTool(page, "Rectangular selection");
  const start = await layerScreenTarget(page, 28, 28);
  const end = await layerScreenTarget(page, 40, 40);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 4 });
  await page.mouse.up();
}

async function dragBody(
  page: import("@playwright/test").Page,
  fromLayer: { x: number; y: number },
  toLayer: { x: number; y: number },
): Promise<void> {
  const grab = await layerScreenTarget(page, fromLayer.x, fromLayer.y);
  const drop = await layerScreenTarget(page, toLayer.x, toLayer.y);
  await page.mouse.move(grab.x, grab.y);
  await page.mouse.down();
  await page.mouse.move(drop.x, drop.y, { steps: 6 });
  await page.mouse.up();
}

test("untransformed selection drags snap to whole pixels @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await makeFloating5x5(page);
  await selectTool(page, "Destructive selection transform");
  const before = (await getFloatingTransform(page)) ?? { cx: 0, cy: 0 };
  await dragBody(page, { x: 31, y: 31 }, { x: 33.7, y: 33.2 });
  const after = await getFloatingTransform(page);
  expect(after).not.toBeNull();
  const dx = (after?.cx ?? 0) - before.cx;
  const dy = (after?.cy ?? 0) - before.cy;
  // Free placement would land on (2.7, 2.2); the snap keeps integer steps.
  expect(Math.abs(dx - Math.round(dx))).toBeLessThan(1e-6);
  expect(Math.abs(dy - Math.round(dy))).toBeLessThan(1e-6);
  expect(Math.abs(dx)).toBeGreaterThan(0);
  expect(Math.abs(dy)).toBeGreaterThan(0);
  expect(dx).toBeCloseTo(3, 6);
  expect(dy).toBeCloseTo(2, 6);
});

test("rotated selection drags keep fractional placement @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await makeFloating5x5(page);
  await selectTool(page, "Destructive selection transform");
  // Any rotation disables the snap (no Ctrl: free angle).
  const grab = await getSelectionHandle(page, "rotate-se");
  await page.mouse.move(grab.x, grab.y);
  await page.mouse.down();
  await page.mouse.move(grab.x + 13, grab.y + 7, { steps: 6 });
  await page.mouse.up();
  const rotated = (await getFloatingTransform(page))?.rotation ?? 0;
  expect(Math.abs(rotated)).toBeGreaterThan(0.02);
  // A sub-pixel nudge stays fractional instead of collapsing to zero.
  const state = await getViewState(page);
  const zoom = state.zoom > 0 ? state.zoom : 1;
  const before = await getFloatingTransform(page);
  const from = await layerScreenTarget(page, 31, 31);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 0.3 * zoom, from.y + 0.2 * zoom, { steps: 4 });
  await page.mouse.up();
  const after = (await getFloatingTransform(page)) ?? { cx: 0, cy: 0 };
  const dx = after.cx - (before?.cx ?? 0);
  const dy = after.cy - (before?.cy ?? 0);
  expect(dx).toBeCloseTo(0.3, 1);
  expect(dy).toBeCloseTo(0.2, 1);
  expect(Math.abs(dx - Math.round(dx))).toBeGreaterThan(0.01);
});
