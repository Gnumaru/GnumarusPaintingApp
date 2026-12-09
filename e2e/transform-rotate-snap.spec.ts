import { expect, test } from "@playwright/test";
import {
  getFloatingTransform,
  getLayers,
  getSelectionHandle,
  layerScreenTarget,
  loadBlankProject,
  paintCenter,
  selectTool,
  setBrushColor,
} from "./e2e-helpers";

const STEP_DEG = 15;
const DRAG_DEG = 40;
const SNAPPED_DEG = 45;

function deg(rotation: number): number {
  return (rotation * 180) / Math.PI;
}

function distToStepDeg(rotation: number): number {
  const steps = deg(rotation) / STEP_DEG;
  return Math.abs(steps - Math.round(steps)) * STEP_DEG;
}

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
  const start = await layerScreenTarget(page, 30, 30);
  const end = await layerScreenTarget(page, 34, 34);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 4 });
  await page.mouse.up();
}

async function undo(page: import("@playwright/test").Page): Promise<void> {
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("undo");
  });
}

/**
 * Drag a corner rotate handle by an exact screen-space angle around the
 * center handle, mirroring the engine's own grab math (atan2 of the
 * client offset). Returns the drop point for chaining.
 */
async function rotateHandleBy(
  page: import("@playwright/test").Page,
  deltaDeg: number,
  withCtrl: boolean,
  ctrlFirst: boolean,
): Promise<void> {
  const grab = await getSelectionHandle(page, "rotate-se");
  const center = await getSelectionHandle(page, "center");
  const grabAngle = Math.atan2(grab.y - center.y, grab.x - center.x);
  const targetAngle = grabAngle + (deltaDeg * Math.PI) / 180;
  const radius = Math.hypot(grab.x - center.x, grab.y - center.y);
  const drop = {
    x: center.x + Math.cos(targetAngle) * radius,
    y: center.y + Math.sin(targetAngle) * radius,
  };
  if (withCtrl && ctrlFirst) {
    await page.keyboard.down("Control");
  }
  await page.mouse.move(grab.x, grab.y);
  await page.mouse.down();
  if (withCtrl && !ctrlFirst) {
    await page.keyboard.down("Control");
  }
  await page.mouse.move(drop.x, drop.y, { steps: 8 });
  await page.mouse.up();
  if (withCtrl) {
    await page.keyboard.up("Control");
  }
}

test("destructive rotate drag is free without Ctrl and snaps with Ctrl @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await makeFloating5x5(page);
  await selectTool(page, "Destructive selection transform");

  await rotateHandleBy(page, DRAG_DEG, false, false);
  const free = (await getFloatingTransform(page))?.rotation ?? 0;
  expect(Math.abs(deg(free) - DRAG_DEG)).toBeLessThan(1);
  expect(distToStepDeg(free)).toBeGreaterThan(1);

  await undo(page);
  await rotateHandleBy(page, DRAG_DEG, true, false);
  const snapped = (await getFloatingTransform(page))?.rotation ?? 0;
  expect(Math.abs(deg(snapped) - SNAPPED_DEG)).toBeLessThan(0.5);
});

test("destructive rotate snaps when Ctrl is held before grabbing @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await makeFloating5x5(page);
  await selectTool(page, "Destructive selection transform");
  await rotateHandleBy(page, DRAG_DEG, true, true);
  const snapped = (await getFloatingTransform(page))?.rotation ?? 0;
  expect(Math.abs(deg(snapped) - SNAPPED_DEG)).toBeLessThan(0.5);
});

test("non-destructive rotate drag is free without Ctrl and snaps with Ctrl @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await selectTool(page, "Brush");
  await setBrushColor(page, "#ff0000");
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setBrushSize(size: number): void } } };
    root.__gnumarus?.shell?.setBrushSize(3);
  });
  await paintCenter(page);
  // Shrink the texture around the dot so the corner handles land on canvas.
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  const cell = matrix.locator('[data-testid="anim-cell"][data-matrix-layer="layer0"][data-matrix-frame="0"]');
  await cell.click({ button: "right" });
  await page.getByRole("button", { name: "Fit texture to size" }).click();
  const dialog = page.locator("gnumarus-shell dialog#fitTextureDialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "OK" }).click();
  await selectTool(page, "Non-destructive cell transform");
  const readRotation = async (): Promise<number> => {
    const state = await getLayers(page);
    return state.layers[0]?.transform.rotation ?? 0;
  };

  await rotateHandleBy(page, DRAG_DEG, false, false);
  const free = await readRotation();
  expect(Math.abs(deg(free) - DRAG_DEG)).toBeLessThan(1);
  expect(distToStepDeg(free)).toBeGreaterThan(1);

  await undo(page);
  expect(Math.abs(await readRotation())).toBeLessThan(0.001);
  await rotateHandleBy(page, DRAG_DEG, true, false);
  const snapped = await readRotation();
  expect(Math.abs(deg(snapped) - SNAPPED_DEG)).toBeLessThan(0.5);
});
