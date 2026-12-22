import { expect, test } from "@playwright/test";
import {
  dragRect,
  getFloatingSelection,
  getLayers,
  getMatrixFrame,
  loadBlankProject,
  paintCenter,
  paintLayerRect,
  selectTool,
  setBrushColor,
} from "./e2e-helpers";

async function activeLayerTransform(page: import("@playwright/test").Page): Promise<{
  x: number;
  y: number;
}> {
  const state = await getLayers(page);
  const active = state.layers.find((layer) => layer.id === state.active);
  if (active === undefined) {
    throw new Error("active layer is missing");
  }
  return { x: active.transform.x, y: active.transform.y };
}

test("arrow keys nudge a floating selection by 1px without switching layers or frames @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.getByRole("button", { name: "Add layer" }).click();
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.getByRole("button", { name: "Add frame", exact: true }).click();
  await selectTool(page, "Rectangular selection");
  await dragRect(page, 28, 28, 36, 36);
  const selection = { x: 28, y: 28, width: 9, height: 9, selected: 81 };
  expect(await getFloatingSelection(page)).toEqual(selection);
  const layersBefore = await getLayers(page);
  const frameBefore = await getMatrixFrame(page);

  await page.keyboard.press("ArrowRight");
  expect(await getFloatingSelection(page)).toEqual({ ...selection, x: 29 });
  await page.keyboard.press("ArrowDown");
  expect(await getFloatingSelection(page)).toEqual({ ...selection, x: 29, y: 29 });
  await page.keyboard.press("ArrowLeft");
  expect(await getFloatingSelection(page)).toEqual({ ...selection, y: 29 });
  await page.keyboard.press("ArrowUp");
  expect(await getFloatingSelection(page)).toEqual(selection);

  const layersAfter = await getLayers(page);
  expect(layersAfter.active).toBe(layersBefore.active);
  expect(layersAfter.layers.map((layer) => layer.id)).toEqual(layersBefore.layers.map((layer) => layer.id));
  expect(await getMatrixFrame(page)).toBe(frameBefore);

  await page.keyboard.press("Control+z");
  expect(await getFloatingSelection(page)).toEqual({ ...selection, y: 29 });
  await page.keyboard.press("Control+y");
  expect(await getFloatingSelection(page)).toEqual(selection);
});

test("arrow keys nudge a pasted floating selection and keep destructive selection transform selected @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await paintCenter(page);
  await selectTool(page, "Rectangular selection");
  await dragRect(page, 28, 28, 36, 36);
  await page.keyboard.press("Control+c");
  await page.keyboard.press("Escape");
  await selectTool(page, "Brush");
  await page.keyboard.press("Control+v");
  await expect
    .poll(async () => (await getFloatingSelection(page)) !== null, { timeout: 10000 })
    .toBe(true);
  const pasted = await getFloatingSelection(page);
  expect(pasted).not.toBeNull();
  const options = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await expect(options).toHaveAttribute("aria-label", "Destructive selection transform options");
  const layerBefore = await getLayers(page);
  const frameBefore = await getMatrixFrame(page);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  expect(await getFloatingSelection(page)).toMatchObject({
    x: (pasted?.x ?? 0) + 1,
    y: (pasted?.y ?? 0) + 1,
    width: pasted?.width,
    height: pasted?.height,
  });
  await expect(options).toHaveAttribute("aria-label", "Destructive selection transform options");
  expect((await getLayers(page)).active).toBe(layerBefore.active);
  expect(await getMatrixFrame(page)).toBe(frameBefore);
});

test("arrow keys still switch frames when the floating selection is hidden on another frame @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.getByRole("button", { name: "Add frame", exact: true }).click();
  await matrix.locator('[data-testid="anim-frame"][data-frame="0"]').click();
  expect(await getMatrixFrame(page)).toBe(0);
  await selectTool(page, "Rectangular selection");
  await dragRect(page, 28, 28, 36, 36);
  const selection = { x: 28, y: 28, width: 9, height: 9, selected: 81 };
  expect(await getFloatingSelection(page)).toEqual(selection);
  await matrix.locator('[data-testid="anim-frame"][data-frame="1"]').click();
  expect(await getMatrixFrame(page)).toBe(1);
  await page.keyboard.press("ArrowRight");
  expect(await getMatrixFrame(page)).toBe(0);
  expect(await getFloatingSelection(page)).toEqual(selection);
});

test("arrow keys nudge the non-destructive cell transform by 1px without switching layers or frames @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.getByRole("button", { name: "Add layer" }).click();
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.getByRole("button", { name: "Add frame", exact: true }).click();
  await paintLayerRect(page, "#ff0000", 20, 20, 30, 30);
  await selectTool(page, "Non-destructive cell transform");
  const start = await activeLayerTransform(page);
  expect(start.x).toBeCloseTo(0, 6);
  expect(start.y).toBeCloseTo(0, 6);
  const layersBefore = await getLayers(page);
  const frameBefore = await getMatrixFrame(page);

  await page.keyboard.press("ArrowRight");
  expect(await activeLayerTransform(page)).toMatchObject({ x: 1, y: 0 });
  await page.keyboard.press("ArrowDown");
  expect(await activeLayerTransform(page)).toMatchObject({ x: 1, y: 1 });
  await page.keyboard.press("ArrowLeft");
  expect(await activeLayerTransform(page)).toMatchObject({ x: 0, y: 1 });
  await page.keyboard.press("ArrowUp");
  expect(await activeLayerTransform(page)).toMatchObject({ x: 0, y: 0 });

  const layersAfter = await getLayers(page);
  expect(layersAfter.active).toBe(layersBefore.active);
  expect(layersAfter.layers.map((layer) => layer.id)).toEqual(layersBefore.layers.map((layer) => layer.id));
  expect(await getMatrixFrame(page)).toBe(frameBefore);

  await page.keyboard.press("Control+z");
  const undone = await activeLayerTransform(page);
  expect(undone.x).toBeCloseTo(0, 6);
  expect(undone.y).toBeCloseTo(1, 6);
  await page.keyboard.press("Control+y");
  const redone = await activeLayerTransform(page);
  expect(redone.x).toBeCloseTo(0, 6);
  expect(redone.y).toBeCloseTo(0, 6);
});
