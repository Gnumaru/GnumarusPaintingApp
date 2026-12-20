import { expect, test, type Page } from "@playwright/test";
import {
  acceptSheetNameDialog,
  addAnimation,
  addFrames,
  exportedFile,
  loadBlankProject,
  paintCenter,
  setBrushColor,
  stubProjectDirectory,
  stubSaveFilePicker,
} from "./e2e-helpers";

function exportDialog(page: Page) {
  return page.locator("gnumarus-shell dialog#exportDialog");
}

async function openExportWithShortcut(page: Page): Promise<import("@playwright/test").Locator> {
  await page.keyboard.press("Control+Shift+E");
  const dialog = exportDialog(page);
  await expect(dialog).toBeVisible();
  return dialog;
}

async function exportedMeta(page: Page): Promise<{ fileName: string | null; type: string; size: number }> {
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const root = window as unknown as { __gnumarusExportTest?: { blob: Blob | null } };
          return root.__gnumarusExportTest?.blob != null;
        }),
      { timeout: 15000 },
    )
    .toBe(true);
  return page.evaluate(() => {
    const root = window as unknown as {
      __gnumarusExportTest?: { fileName: string | null; blob: Blob | null };
    };
    return {
      fileName: root.__gnumarusExportTest?.fileName ?? null,
      type: root.__gnumarusExportTest?.blob?.type ?? "",
      size: root.__gnumarusExportTest?.blob?.size ?? 0,
    };
  });
}

test("Ctrl+Shift+E opens export and Ctrl+Alt+Shift+E repeats the last frame export with its saved parameters @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintCenter(page);
  await stubSaveFilePicker(page);

  await page.keyboard.press("Control+Alt+Shift+E");
  await expect(page.locator('gnumarus-shell [data-testid="toast"]')).toContainText(
    "No export to repeat yet",
  );
  await expect(exportDialog(page)).toBeHidden();

  let dialog = await openExportWithShortcut(page);
  await dialog.locator("#exportFormat").selectOption("image/jpeg");
  await dialog.locator("#exportQuality").fill("55");
  await dialog.locator("#exportBackgroundFrame").check();
  await dialog.locator("#exportBackgroundTypeFrame").selectOption("solid");
  await dialog.locator("#exportSolidColorFrame").fill("#00ff00");
  await dialog.locator("#exportOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  const first = await exportedFile(page);
  expect(first).toMatchObject({ fileName: "Untitled-frame-1.jpg", type: "image/jpeg" });
  expect(first?.corner[0] ?? 255).toBeLessThan(12);
  expect(first?.corner[1] ?? 0).toBeGreaterThan(243);
  expect(first?.corner[2] ?? 255).toBeLessThan(12);
  expect(first?.corner[3]).toBe(255);

  // Change the dialog without exporting, then repeat: the saved export wins
  // and the dialog keeps showing the user's edited values.
  dialog = await openExportWithShortcut(page);
  await dialog.locator("#exportFormat").selectOption("image/png");
  await dialog.locator("#exportBackgroundFrame").uncheck();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog).toBeHidden();
  await stubSaveFilePicker(page);
  await page.keyboard.press("Control+Alt+Shift+E");
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  const repeated = await exportedFile(page);
  expect(repeated).toMatchObject({ fileName: "Untitled-frame-1.jpg", type: "image/jpeg" });
  expect(repeated?.corner[0] ?? 255).toBeLessThan(12);
  expect(repeated?.corner[1] ?? 0).toBeGreaterThan(243);
  expect(repeated?.corner[2] ?? 255).toBeLessThan(12);
  expect(repeated?.corner[3]).toBe(255);

  dialog = await openExportWithShortcut(page);
  await expect(dialog.locator("#exportFormat")).toHaveValue("image/png");
  await expect(dialog.locator("#exportBackgroundFrame")).not.toBeChecked();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
});

test("repeat last export is a run action listed with its keyboard shortcut @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.keyboard.press("Control+K");
  const palette = page.locator("gnumarus-shell dialog#actionPaletteDialog");
  await expect(palette).toBeVisible();
  await expect(
    palette.locator('[data-testid="action-palette-item"][data-action-id="repeat-last-export"]'),
  ).toHaveText("Repeat last export");
  await page.keyboard.press("Escape");
  await expect(palette).toBeHidden();

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Edit shortcuts", exact: true }).click();
  const shortcuts = page.locator("gnumarus-shell dialog#shortcutsDialog");
  await expect(shortcuts).toBeVisible();
  await shortcuts.locator('[data-testid="shortcut-search"]').fill("Repeat last export");
  const repeatRow = shortcuts.locator(
    '[data-testid="shortcut-row"][data-shortcut-id="repeat-last-export"]',
  );
  await expect(repeatRow).toBeVisible();
  await expect(repeatRow.locator("kbd")).toContainText("ctrl");
  await expect(repeatRow.locator("kbd")).toContainText("alt");
  await expect(repeatRow.locator("kbd")).toContainText("shift");
  await expect(repeatRow.locator("kbd")).toContainText("E");
  await shortcuts.locator('[data-testid="shortcut-search"]').fill("Export project");
  const exportRow = shortcuts.locator('[data-testid="shortcut-row"][data-shortcut-id="file-export"]');
  await expect(exportRow).toBeVisible();
  await expect(exportRow.locator("kbd")).toContainText("ctrl");
  await expect(exportRow.locator("kbd")).toContainText("shift");
  await expect(exportRow.locator("kbd")).toContainText("E");
  await page.keyboard.press("Escape");
});

test("Ctrl+Alt+Shift+E repeats the last animation export with the saved animation and format @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await addFrames(page, 1);
  await addAnimation(page, "walk,none,1,2");
  await stubSaveFilePicker(page);
  let dialog = await openExportWithShortcut(page);
  await dialog.locator('[data-testid="export-tab-animation"]').click();
  await dialog.locator("#exportAnimation").selectOption("walk");
  await dialog.locator("#exportAnimatedFormat").selectOption("apng");
  await dialog.locator("#exportAnimatedOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  const first = await exportedMeta(page);
  expect(first).toMatchObject({ fileName: "Untitled-walk.png", type: "image/apng" });
  expect(first.size).toBeGreaterThan(0);

  dialog = await openExportWithShortcut(page);
  await expect(dialog.locator("#exportAnimatedFormat")).toHaveValue("apng");
  await dialog.locator("#exportAnimation").selectOption("");
  await dialog.locator("#exportAnimatedFormat").selectOption("gif");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await stubSaveFilePicker(page);
  await page.keyboard.press("Control+Alt+Shift+E");
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  const repeated = await exportedMeta(page);
  expect(repeated).toMatchObject({ fileName: "Untitled-walk.png", type: "image/apng" });
  expect(repeated.size).toBeGreaterThan(0);
});

test("Ctrl+Alt+Shift+E repeats the last spritesheet export with the same options and sidecar @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await addFrames(page, 2);
  await addAnimation(page, "walk,none,1,2");
  await setBrushColor(page, "#ff0000");
  await paintCenter(page);
  await stubProjectDirectory(page, "SheetDir");
  let dialog = await openExportWithShortcut(page);
  await dialog.locator('[data-testid="export-tab-sheet"]').click();
  await dialog.locator("#exportSheetSource").selectOption("both");
  await dialog.locator("#exportSheetAnimations").selectOption(["walk"]);
  await dialog.locator("#exportSheetFrames").fill("3");
  await dialog.locator("select#exportSheetLayout").selectOption("per-line");
  await dialog.locator("#exportSheetAnimationPrefix").fill("pre_");
  await dialog.locator("#exportSheetAnimationSuffix").fill("_suf");
  await dialog.locator("#exportSheetOk").click();
  await acceptSheetNameDialog(page, "sheet-one");
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");

  // Change the dialog without exporting; repeat must still use the saved sheet options.
  dialog = await openExportWithShortcut(page);
  await dialog.locator("#exportSheetSource").selectOption("all");
  await dialog.locator("select#exportSheetLayout").selectOption("line");
  await dialog.locator("#exportSheetAnimationPrefix").fill("changed_");
  await dialog.locator("#exportSheetAnimationSuffix").fill("");
  await dialog.locator("#exportSheetAnimationData").uncheck();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  const secondProject = await stubProjectDirectory(page, "SheetDir2");
  await page.keyboard.press("Control+Alt+Shift+E");
  const nameDialog = page.locator('gnumarus-shell [data-testid="sheet-name-dialog"]');
  await expect(nameDialog).toBeVisible();
  await expect(nameDialog.locator('[data-testid="sheet-name-input"]')).toHaveValue("sheet-one");
  await acceptSheetNameDialog(page, "sheet-two");
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");

  const files = await secondProject.writtenBlobs();
  expect(Object.keys(files).sort()).toEqual(["sheet-two.json", "sheet-two.png"]);
  const sidecar = JSON.parse(new TextDecoder().decode(new Uint8Array(files["sheet-two.json"] ?? []))) as {
    texture: { w: number; h: number };
    animations: Record<string, { frames: Array<{ frame: number; secs: number }> }>;
  };
  expect(sidecar.texture).toEqual({ w: 128, h: 128 });
  expect(Object.keys(sidecar.animations)).toEqual(["pre_walk_suf"]);
});

test("Ctrl+Alt+Shift+E repeats the last full-project export @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintCenter(page);
  await stubSaveFilePicker(page);
  let dialog = await openExportWithShortcut(page);
  await dialog.locator('[data-testid="export-tab-full"]').click();
  await dialog.locator("#exportFullProjectOk").click();
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  const first = await exportedMeta(page);
  expect(first).toMatchObject({ fileName: "Untitled.gpp", type: "application/zip" });
  expect(first.size).toBeGreaterThan(0);

  await stubSaveFilePicker(page);
  await page.keyboard.press("Control+Alt+Shift+E");
  await expect(page.locator("gnumarus-shell")).toContainText("Exported");
  const repeated = await exportedMeta(page);
  expect(repeated).toMatchObject({ fileName: "Untitled.gpp", type: "application/zip" });
  expect(repeated.size).toBeGreaterThan(0);
});
