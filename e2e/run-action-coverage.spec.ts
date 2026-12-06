import { expect, test } from "@playwright/test";
import { getLayers, getMatrixFrame, loadBlankProject, paintLayerRect, runPaletteAction } from "./e2e-helpers";

async function runAction(page: import("@playwright/test").Page, id: string): Promise<boolean> {
  return page.evaluate((actionId: string) => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    return root.__gnumarus?.shell?.runAction(actionId) ?? false;
  }, id);
}

async function frameCount(page: import("@playwright/test").Page): Promise<number> {
  return page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { getFrameCount(): number } } };
    return root.__gnumarus?.engine?.getFrameCount() ?? -1;
  });
}

async function dismissDialogs(page: import("@playwright/test").Page): Promise<void> {
  await page.keyboard.press("Escape");
  for (const id of ["#layerRenameDialog", "#frameRenameDialog", "#frameDurationDialog", "#actionPaletteDialog"]) {
    await expect(page.locator(`gnumarus-shell ${id}`)).toBeHidden();
  }
  await expect(page.locator('gnumarus-shell [data-testid="history-window"]')).toHaveCount(0);
}

const NEW_ACTIONS = [
  "undo-history",
  "switch-to-desktop",
  "toggle-preview",
  "swap-colors",
  "toggle-eraser",
  "merge-down",
  "fit-project-to-current-texture",
  "insert-layer-above",
  "insert-layer-below",
  "delete-layer",
  "rename-layer",
  "move-layer-up",
  "move-layer-down",
  "select-layer-above",
  "select-layer-below",
  "nest-layer-out",
  "nest-layer-in",
  "expand-cell-up",
  "expand-cell-down",
  "expand-cell-left",
  "expand-cell-right",
  "reset-layer-transform",
  "insert-frame-before",
  "insert-frame-after",
  "delete-frame",
  "move-frame-left",
  "move-frame-right",
  "select-prev-frame",
  "select-next-frame",
  "rename-frame",
  "set-frame-duration",
  "switch-to-mobile",
];

test("every new run action is registered and runs @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  for (const id of NEW_ACTIONS) {
    expect(await runAction(page, id), `runAction("${id}")`).toBe(true);
    // Dialog/floating-window actions must clean up so the next action runs undisturbed.
    await dismissDialogs(page);
  }
  // switch-to-mobile ran last: come back to desktop for a clean state.
  await expect(page.locator('gnumarus-shell [data-testid="mobile-menu"]')).toBeVisible();
  expect(await runAction(page, "switch-to-desktop")).toBe(true);
  await expect(page.locator("gnumarus-shell .menubar")).toBeVisible();
});

test("layer run actions change the layer stack @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  expect((await getLayers(page)).layers.length).toBe(1);
  expect(await runAction(page, "insert-layer-above")).toBe(true);
  const after = await getLayers(page);
  expect(after.layers.length).toBe(2);
  const top = after.active;
  expect(await runAction(page, "select-layer-below")).toBe(true);
  expect((await getLayers(page)).active).not.toBe(top);
  expect(await runAction(page, "select-layer-above")).toBe(true);
  expect((await getLayers(page)).active).toBe(top);
  // Merging needs real cell content (empty cells refuse to merge).
  await paintLayerRect(page, "#ff0000", 24, 24, 39, 39);
  expect(await runAction(page, "merge-down")).toBe(true);
  expect((await getLayers(page)).layers.length).toBe(1);
});

test("frame run actions change the frame strip @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  expect(await frameCount(page)).toBe(1);
  expect(await runAction(page, "insert-frame-after")).toBe(true);
  expect(await frameCount(page)).toBe(2);
  const current = await getMatrixFrame(page);
  expect(await runAction(page, "select-prev-frame")).toBe(true);
  expect(await getMatrixFrame(page)).not.toBe(current);
  expect(await runAction(page, "delete-frame")).toBe(true);
  expect(await frameCount(page)).toBe(1);
});

test("merge-down runs through the real palette UI @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  expect(await runAction(page, "insert-layer-above")).toBe(true);
  expect((await getLayers(page)).layers.length).toBe(2);
  await paintLayerRect(page, "#ff0000", 24, 24, 39, 39);
  await runPaletteAction(page, "Merge Down");
  await expect.poll(() => getLayers(page).then((state) => state.layers.length)).toBe(1);
});
