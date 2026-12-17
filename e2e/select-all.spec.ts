import { expect, test } from "@playwright/test";
import {
  createDefaultText,
  getFloatingSelection,
  loadBlankProject,
  loadRedProject,
  paintLayerRect,
  readPixel,
  runPaletteAction,
  selectionOverlayDisplay,
} from "./e2e-helpers";

test("Ctrl+A selects the whole texture of the current cell @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 24, 24, 39, 39);
  await page.keyboard.press("Control+a");
  expect(await getFloatingSelection(page)).toEqual({ x: 0, y: 0, width: 64, height: 64, selected: 4096 });
  expect(await selectionOverlayDisplay(page)).toBe("block");
  // Mask-only selection leaves the layer pixels intact until materialized.
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await expect(page.locator("gnumarus-shell")).toContainText("Selected the whole texture");
});

test("Select all run action uses the current cell texture bounds @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadRedProject(page, 64, 10, 0, 0);
  await runPaletteAction(page, "select all");
  expect(await getFloatingSelection(page)).toEqual({ x: 0, y: 0, width: 10, height: 10, selected: 100 });
  expect(await readPixel(page, 5, 5)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});

test("select all fails with a toast on non-texture cells @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  // Empty cell.
  await page.keyboard.press("Control+a");
  await expect(page.locator('gnumarus-shell [data-testid="toast"]')).toContainText(
    "Select all is only available on texture cells.",
  );
  expect(await getFloatingSelection(page)).toBeNull();
  // Text cell.
  await createDefaultText(page);
  await page.keyboard.press("Control+a");
  await expect(page.locator('gnumarus-shell [data-testid="toast"]')).toContainText(
    "Select all is only available on texture cells.",
  );
  expect(await getFloatingSelection(page)).toBeNull();
});

test("Ctrl+A inside text fields keeps native select-all @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("button", { name: "New Project", exact: true }).click();
  const dialog = page.locator("gnumarus-shell dialog#newDialog");
  await expect(dialog).toBeVisible();
  const width = dialog.locator("input#newWidth");
  await width.fill("111");
  await width.click();
  await page.keyboard.press("Control+a");
  await page.keyboard.type("222");
  await expect(width).toHaveValue("222");
  await expect(page.locator("gnumarus-shell")).not.toContainText("only available on texture cells");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});
