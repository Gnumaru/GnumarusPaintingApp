import { expect, test, type Page } from "@playwright/test";
import {
  addAnimation,
  addFrames,
  layerScreenTarget,
  loadBlankProject,
  paintLayerRect,
  selectTool,
  stubProjectDirectory,
} from "./e2e-helpers";

async function openExport(page: Page): Promise<import("@playwright/test").Locator> {
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export project", exact: true }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

async function drawRegion(page: Page, name: string): Promise<void> {
  await selectTool(page, "Regions");
  const a = await layerScreenTarget(page, 20, 20);
  const b = await layerScreenTarget(page, 50, 50);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  const input = page.locator('gnumarus-shell [data-testid="region-name-input"]').last();
  await expect(input).toBeVisible();
  await input.fill(name);
  await input.press("Enter");
  await expect(input).toHaveValue(name);
}

test("export dialog remembers every field and the active tab across close and reopen @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await addFrames(page, 2);
  await addAnimation(page, "walk,none,1,2");
  await addAnimation(page, "idle,none,3");
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  await drawRegion(page, "Head");

  let dialog = await openExport(page);
  // Frame tab + shared export background.
  await dialog.locator("#exportFrame").fill("2");
  await dialog.locator("#exportFormat").selectOption("image/webp");
  await dialog.locator("#exportLossless").uncheck();
  await dialog.locator("#exportQuality").fill("71");
  await dialog.locator("#exportBackgroundFrame").check();
  await dialog.locator("#exportBackgroundTypeFrame").selectOption("solid");
  await dialog.locator("#exportSolidColorFrame").fill("#112233");
  await dialog.locator("#exportBackgroundTypeFrame").selectOption("checkers");
  await dialog.locator("#exportCheckerWidthFrame").fill("9");
  await dialog.locator("#exportCheckerHeightFrame").fill("11");
  await dialog.locator("#exportCheckerColorAFrame").fill("#010203");
  await dialog.locator("#exportCheckerColorBFrame").fill("#040506");

  // Animation tab.
  await dialog.locator('[data-testid="export-tab-animation"]').click();
  await dialog.locator("#exportAnimation").selectOption("walk");
  await dialog.locator("#exportAnimatedFormat").selectOption("webp");
  await dialog.locator("#exportAnimatedLossless").uncheck();
  await dialog.locator("#exportAnimatedQuality").fill("63");

  // Sheet tab: every control.
  await dialog.locator('[data-testid="export-tab-sheet"]').click();
  await dialog.locator("#exportSheetSource").selectOption("both");
  await dialog.locator("#exportSheetAnimations").selectOption(["walk"]);
  await dialog.locator("#exportSheetRegions").selectOption([{ label: "Head" }]);
  await dialog.locator("#exportSheetFrames").fill("2");
  await dialog.locator("select#exportSheetLayout").selectOption("fixed-cols");
  await dialog.locator("#exportSheetCount").fill("4");
  await dialog.locator("#exportSheetFull").check();
  await dialog.locator("select#exportSheetTrim").selectOption("individual");
  await dialog.locator("#exportSheetRotation").uncheck();
  await dialog.locator("#exportSheetExtrude").check();
  await dialog.locator("#exportSheetBorder").check();
  await dialog.locator("#exportSheetPadding").check();
  await dialog.locator("#exportSheetInnerPadding").check();
  await dialog.locator("#exportSheetVisibleLayersOnly").uncheck();
  await dialog.locator("#exportSheetDebugCorners").check();
  await dialog.locator("#exportSheetAnimationPrefix").fill("pre_");
  await dialog.locator("#exportSheetAnimationSuffix").fill("_suf");
  await dialog.locator("#exportSheetFormat").selectOption("image/webp");
  await dialog.locator("#exportSheetLossless").uncheck();
  await dialog.locator("#exportSheetQuality").fill("68");
  await expect(dialog.locator("#exportSheetAnimationData")).toBeChecked();

  // Make the full-project tab active last.
  await dialog.locator('[data-testid="export-tab-full"]').click();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog).toBeHidden();

  dialog = await openExport(page);
  // Active tab remembered.
  await expect(dialog.locator("#exportFullProjectOk")).toBeVisible();

  // Frame tab and shared background remembered.
  await dialog.locator('[data-testid="export-tab-frame"]').click();
  await expect(dialog.locator("#exportFrame")).toHaveValue("2");
  await expect(dialog.locator("#exportFormat")).toHaveValue("image/webp");
  await expect(dialog.locator("#exportQuality")).toHaveValue("71");
  await expect(dialog.locator("#exportBackgroundFrame")).toBeChecked();
  await expect(dialog.locator("#exportBackgroundTypeFrame")).toHaveValue("checkers");
  await expect(dialog.locator("#exportCheckerWidthFrame")).toHaveValue("9");
  await expect(dialog.locator("#exportCheckerHeightFrame")).toHaveValue("11");
  await expect(dialog.locator("#exportCheckerColorAFrame")).toHaveValue("#010203");
  await expect(dialog.locator("#exportCheckerColorBFrame")).toHaveValue("#040506");

  // Animation tab remembered.
  await dialog.locator('[data-testid="export-tab-animation"]').click();
  await expect(dialog.locator("#exportAnimation")).toHaveValue("walk");
  await expect(dialog.locator("#exportAnimatedFormat")).toHaveValue("webp");
  await expect(dialog.locator("#exportAnimatedLossless")).not.toBeChecked();
  await expect(dialog.locator("#exportAnimatedQuality")).toHaveValue("63");

  // Sheet tab remembered, including every checkbox.
  await dialog.locator('[data-testid="export-tab-sheet"]').click();
  await expect(dialog.locator("#exportSheetSource")).toHaveValue("both");
  await expect(dialog.locator("#exportSheetAnimations")).toHaveValues(["walk"]);
  await expect(dialog.locator("#exportSheetRegions")).toHaveValues([/.+/]);
  await expect(dialog.locator("#exportSheetFrames")).toHaveValue("2");
  await expect(dialog.locator("select#exportSheetLayout")).toHaveValue("fixed-cols");
  await expect(dialog.locator("#exportSheetCount")).toHaveValue("4");
  await expect(dialog.locator("#exportSheetFull")).toBeChecked();
  await expect(dialog.locator("select#exportSheetTrim")).toHaveValue("individual");
  await expect(dialog.locator("#exportSheetRotation")).not.toBeChecked();
  await expect(dialog.locator("#exportSheetExtrude")).toBeChecked();
  await expect(dialog.locator("#exportSheetBorder")).toBeChecked();
  await expect(dialog.locator("#exportSheetPadding")).toBeChecked();
  await expect(dialog.locator("#exportSheetInnerPadding")).toBeChecked();
  await expect(dialog.locator("#exportSheetVisibleLayersOnly")).not.toBeChecked();
  await expect(dialog.locator("#exportSheetDebugCorners")).toBeChecked();
  await expect(dialog.locator("#exportSheetAnimationData")).toBeChecked();
  await expect(dialog.locator("#exportSheetAnimationPrefix")).toHaveValue("pre_");
  await expect(dialog.locator("#exportSheetAnimationSuffix")).toHaveValue("_suf");
  await expect(dialog.locator("#exportSheetFormat")).toHaveValue("image/webp");
  await expect(dialog.locator("#exportSheetQuality")).toHaveValue("68");
  await expect(dialog.locator("#exportBackgroundSheet")).toBeChecked();

  // The solid color chosen before switching to checkers is remembered too.
  await dialog.locator('[data-testid="export-tab-frame"]').click();
  await dialog.locator("#exportBackgroundTypeFrame").selectOption("solid");
  await expect(dialog.locator("#exportSolidColorFrame")).toHaveValue("#112233");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
});

test("export dialog keeps the All frames animation choice even with an active animation @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await addFrames(page, 1);
  await addAnimation(page, "walk,none,1,2");
  let dialog = await openExport(page);
  await dialog.locator('[data-testid="export-tab-animation"]').click();
  await expect(dialog.locator("#exportAnimation")).toHaveValue("walk");
  await dialog.locator("#exportAnimation").selectOption("");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  dialog = await openExport(page);
  await dialog.locator('[data-testid="export-tab-animation"]').click();
  await expect(dialog.locator("#exportAnimation")).toHaveValue("");
  // APNG (like video formats) must not be reset to GIF when reopening.
  await dialog.locator("#exportAnimatedFormat").selectOption("apng");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  dialog = await openExport(page);
  await dialog.locator('[data-testid="export-tab-animation"]').click();
  await expect(dialog.locator("#exportAnimatedFormat")).toHaveValue("apng");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
});

test("export atlas tab fields are remembered across close and reopen @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.locator('[data-testid="anim-cell"][data-matrix-layer="layer0"][data-matrix-frame="0"]').click({
    button: "right",
  });
  await page.locator("gnumarus-shell .context-menu").getByRole("button", { name: "Convert to atlas" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Texture atlas created");
  let dialog = await openExport(page);
  await dialog.locator('[data-testid="export-tab-atlas"]').click();
  await expect(dialog.locator("#exportAtlasFormat")).toBeVisible();
  await dialog.locator("#exportAtlasFormat").selectOption("image/webp");
  await dialog.locator("#exportAtlasLossless").uncheck();
  await dialog.locator("#exportAtlasQuality").fill("54");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  dialog = await openExport(page);
  await dialog.locator('[data-testid="export-tab-atlas"]').click();
  await expect(dialog.locator("#exportAtlasFormat")).toHaveValue("image/webp");
  await expect(dialog.locator("#exportAtlasLossless")).not.toBeChecked();
  await expect(dialog.locator("#exportAtlasQuality")).toHaveValue("54");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
});

test("a saved exportDialog snapshot survives the first dialog open after loading the project @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await addFrames(page, 1);
  const project = await stubProjectDirectory(page, "SnapshotProject");
  let dialog = await openExport(page);
  await dialog.locator("#exportFrame").fill("2");
  await dialog.locator("#exportBackgroundFrame").check();
  await dialog.locator("#exportBackgroundTypeFrame").selectOption("solid");
  await dialog.locator("#exportSolidColorFrame").fill("#123456");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to SnapshotProject");
  expect(await project.writtenProject()).toContain('"frame": 2');
  // Simulate a fresh shell (dialog never touched) opening that project.
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { shell?: { exportDialogTouched: boolean; exportFrame: number; exportSolidColor: string } };
    };
    if (root.__gnumarus?.shell !== undefined) {
      root.__gnumarus.shell.exportDialogTouched = false;
      root.__gnumarus.shell.exportFrame = 1;
      root.__gnumarus.shell.exportSolidColor = "#808080";
    }
  });
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened SnapshotProject");
  dialog = await openExport(page);
  await expect(dialog.locator("#exportFrame")).toHaveValue("2");
  await expect(dialog.locator("#exportBackgroundFrame")).toBeChecked();
  await expect(dialog.locator("#exportBackgroundTypeFrame")).toHaveValue("solid");
  await expect(dialog.locator("#exportSolidColorFrame")).toHaveValue("#123456");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
});
