import { expect, test } from "@playwright/test";
import { getLayers, getMatrix, loadBlankProject } from "./e2e-helpers";

async function openVisibilityAction(page: import("@playwright/test").Page): Promise<import("@playwright/test").Locator> {
  await page.keyboard.press("Control+K");
  const dialog = page.locator("gnumarus-shell dialog#actionPaletteDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="action-palette-input"]').fill("toggle current layer visibility");
  await expect(dialog.locator('[data-testid="action-palette-item"]')).toHaveText([
    "Toggle current layer visibility",
  ]);
  await expect(
    dialog.locator('[data-testid="action-palette-item"][data-action-id="toggle-layer-visibility"]'),
  ).toBeVisible();
  return dialog;
}

test("toggle current layer visibility run action flips only the active layer @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.getByRole("button", { name: "Add layer" }).click();
  let state = await getLayers(page);
  expect(state.layers.map((layer) => layer.id)).toEqual(["layer0", "layer1"]);
  expect(state.active).toBe("layer1");
  const activeName = state.layers.find((layer) => layer.id === "layer1")?.name ?? "";
  let dialog = await openVisibilityAction(page);
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  state = await getLayers(page);
  expect(state.layers.find((layer) => layer.id === "layer1")?.visible).toBe(false);
  expect(state.layers.find((layer) => layer.id === "layer0")?.visible).toBe(true);
  const row1 = page.locator('gnumarus-shell .layer-row[data-layer-id="layer1"]');
  await expect(row1.locator('input[type="checkbox"]')).not.toBeChecked();
  const eye1 = page.locator(
    'gnumarus-shell [data-testid="matrix-layer-visibility"][data-visibility-for="layer1"]',
  );
  await expect(eye1).toHaveAttribute("data-visibility-state", "closed");
  await expect(page.locator("gnumarus-shell")).toContainText(`Layer "${activeName}" hidden`);
  // Switch to the other layer and toggle from there: only the active one flips.
  await page.locator('gnumarus-shell .layer-row[data-layer-id="layer0"] .layer-name').click();
  expect((await getLayers(page)).active).toBe("layer0");
  dialog = await openVisibilityAction(page);
  await dialog.locator('[data-testid="action-palette-item"]').click();
  await expect(dialog).toBeHidden();
  state = await getLayers(page);
  expect(state.layers.find((layer) => layer.id === "layer0")?.visible).toBe(false);
  expect(state.layers.find((layer) => layer.id === "layer1")?.visible).toBe(false);
  // Toggle the first layer back on: panel checkbox, matrix eye and status follow.
  await page.locator('gnumarus-shell .layer-row[data-layer-id="layer1"] .layer-name').click();
  dialog = await openVisibilityAction(page);
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  state = await getLayers(page);
  expect(state.layers.find((layer) => layer.id === "layer1")?.visible).toBe(true);
  expect(state.layers.find((layer) => layer.id === "layer0")?.visible).toBe(false);
  await expect(row1.locator('input[type="checkbox"]')).toBeChecked();
  await expect(eye1).toHaveAttribute("data-visibility-state", "open");
  await expect(page.locator("gnumarus-shell")).toContainText(`Layer "${activeName}" shown`);
  const matrix = await getMatrix(page);
  expect(matrix.rows.find((row) => row.layerId === "layer0")).toMatchObject({
    visible: false,
    effectivelyVisible: false,
  });
});

test("Ctrl+Shift+L toggles the current layer visibility @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.getByRole("button", { name: "Add layer" }).click();
  let state = await getLayers(page);
  expect(state.active).toBe("layer1");
  const activeName = state.layers.find((layer) => layer.id === "layer1")?.name ?? "";
  const row1 = page.locator('gnumarus-shell .layer-row[data-layer-id="layer1"]');
  const row0 = page.locator('gnumarus-shell .layer-row[data-layer-id="layer0"]');
  await expect(row1.locator('input[type="checkbox"]')).toBeChecked();
  await page.keyboard.press("Control+Shift+L");
  state = await getLayers(page);
  expect(state.layers.find((layer) => layer.id === "layer1")?.visible).toBe(false);
  expect(state.layers.find((layer) => layer.id === "layer0")?.visible).toBe(true);
  await expect(row1.locator('input[type="checkbox"]')).not.toBeChecked();
  await expect(row0.locator('input[type="checkbox"]')).toBeChecked();
  await expect(page.locator("gnumarus-shell")).toContainText(`Layer "${activeName}" hidden`);
  await page.keyboard.press("Control+Shift+L");
  state = await getLayers(page);
  expect(state.layers.find((layer) => layer.id === "layer1")?.visible).toBe(true);
  await expect(row1.locator('input[type="checkbox"]')).toBeChecked();
  await expect(page.locator("gnumarus-shell")).toContainText(`Layer "${activeName}" shown`);
});
