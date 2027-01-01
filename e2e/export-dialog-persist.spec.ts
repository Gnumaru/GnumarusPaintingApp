import { expect, test } from "@playwright/test";
import {
  acceptSheetNameDialog,
  loadBlankProject,
  paintCenter,
  setEmptyCellHold,
  stubProjectDirectory,
} from "./e2e-helpers";

async function openExportTab(
  page: import("@playwright/test").Page,
  tab: "frame" | "animation" | "sheet" | "full",
): Promise<import("@playwright/test").Locator> {
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator(`[data-testid="export-tab-${tab}"]`).click();
  return dialog;
}

test("export dialog reopens on the same tab with the same values @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  let dialog = await openExportTab(page, "sheet");
  await dialog.locator("#exportSheetLayout").selectOption("packed");
  await dialog.locator("#exportSheetFormat").selectOption("image/webp");
  await dialog.locator("#exportSheetLossless").uncheck();
  await dialog.locator("#exportSheetQuality").fill("77");
  await dialog.locator("#exportSheetTrim").selectOption("individual");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  dialog = await openExportTab(page, "sheet");
  await expect(dialog.locator("#exportSheetLayout")).toHaveValue("packed");
  await expect(dialog.locator("#exportSheetQuality")).toHaveValue("77");
  await expect(dialog.locator("#exportSheetTrim")).toHaveValue("individual");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
});

test("sheet name dialog defaults to the last used stem @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setEmptyCellHold(page, false);
  await paintCenter(page);
  const project = await stubProjectDirectory(page, "SheetDir");
  let dialog = await openExportTab(page, "sheet");
  await dialog.locator("#exportSheetSource").selectOption("all");
  await dialog.locator("#exportSheetOk").click();
  await acceptSheetNameDialog(page, "persist-sheet");
  await expect(page.locator("gnumarus-shell")).toContainText("Exported 2 files to SheetDir");
  expect(Object.keys(await project.writtenBlobs()).sort()).toEqual(["persist-sheet.json", "persist-sheet.png"]);
  // Second export offers the same stem instead of resetting to the default.
  dialog = await openExportTab(page, "sheet");
  await dialog.locator("#exportSheetOk").click();
  const nameDialog = page.locator('gnumarus-shell [data-testid="sheet-name-dialog"]');
  await expect(nameDialog).toBeVisible();
  await expect(nameDialog.locator('[data-testid="sheet-name-input"]')).toHaveValue("persist-sheet");
  await nameDialog.locator('[data-testid="sheet-name-cancel"]').click();
});

test("export dialog settings survive a project save and reopen @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  // Pick non-default values across tabs, then save the project.
  let dialog = await openExportTab(page, "sheet");
  await dialog.locator("#exportSheetLayout").selectOption("packed");
  await dialog.locator("#exportSheetFormat").selectOption("image/webp");
  await dialog.locator("#exportSheetLossless").uncheck();
  await dialog.locator("#exportSheetQuality").fill("77");
  await dialog.locator("#exportSheetSource").selectOption("all");
  await dialog.locator("#exportBackgroundSheet").check();
  await dialog.locator("#exportBackgroundTypeSheet").selectOption("paper");
  await dialog.locator("#exportPaperTextureSheet").selectOption("b");
  await dialog.locator("#exportSheetOk").click();
  await acceptSheetNameDialog(page, "saved-sheet");
  const project = await stubProjectDirectory(page, "MockProject");
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  const saved = await project.writtenProject();
  expect(saved).toContain('"tab": "sheet"');
  expect(saved).toContain('"sheetLayout": "packed"');
  expect(saved).toContain('"sheetQuality": 77');
  expect(saved).toContain('"backgroundPaper": "b"');
  expect(saved).toContain('"sheetNameStem": "saved-sheet"');
  // Change everything, then reopen: the saved values come back.
  dialog = await openExportTab(page, "frame");
  await dialog.locator("#exportFrame").fill("1");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
  dialog = await openExportTab(page, "sheet");
  await expect(dialog.locator("#exportSheetLayout")).toHaveValue("packed");
  await expect(dialog.locator("#exportSheetQuality")).toHaveValue("77");
  await expect(dialog.locator("#exportSheetFormat")).toHaveValue("image/webp");
  await expect(dialog.locator("#exportBackgroundSheet")).toBeChecked();
  await expect(dialog.locator("#exportBackgroundTypeSheet")).toHaveValue("paper");
  await expect(dialog.locator("#exportPaperTextureSheet")).toHaveValue("b");
  await dialog.locator("#exportSheetOk").click();
  const nameDialog = page.locator('gnumarus-shell [data-testid="sheet-name-dialog"]');
  await expect(nameDialog.locator('[data-testid="sheet-name-input"]')).toHaveValue("saved-sheet");
  await nameDialog.locator('[data-testid="sheet-name-cancel"]').click();
});
