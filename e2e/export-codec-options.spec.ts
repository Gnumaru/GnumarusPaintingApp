import { expect, test, type Page } from "@playwright/test";
import { loadBlankProject, stubProjectDirectory, stubSaveFilePicker } from "./e2e-helpers";

async function openExport(page: Page): Promise<import("@playwright/test").Locator> {
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.locator("gnumarus-shell .menubar .dropdown").getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

async function createAtlas(page: Page): Promise<void> {
  const cell = page.locator(
    'gnumarus-shell [data-testid="anim-cell"][data-matrix-layer="layer0"][data-matrix-frame="0"]',
  );
  await cell.click({ button: "right" });
  await page.locator("gnumarus-shell .context-menu").getByRole("button", { name: "Convert to atlas" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Texture atlas created");
}

test("export dialog shows codec options only for WebP, JXL and AVIF @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await createAtlas(page);
  const dialog = await openExport(page);

  // Frame tab.
  await expect(dialog.locator("#exportWebpMethod")).toHaveCount(0);
  await dialog.locator("#exportFormat").selectOption("image/webp");
  await expect(dialog.locator("#exportWebpMethod")).toBeVisible();
  await expect(dialog.locator("#exportWebpMethod")).toHaveValue("4");
  await expect(dialog.locator("#exportWebpEffortLevel")).toHaveValue("6");
  await expect(dialog.locator("#exportWebpNearLossless")).toHaveValue("100");
  await expect(dialog.locator("#exportJxlEffort")).toHaveCount(0);
  await expect(dialog.locator("#exportAvifSpeed")).toHaveCount(0);
  await dialog.locator("#exportFormat").selectOption("image/jxl");
  await expect(dialog.locator("#exportJxlEffort")).toBeVisible();
  await expect(dialog.locator("#exportJxlEffort")).toHaveValue("7");
  await expect(dialog.locator("#exportWebpMethod")).toHaveCount(0);
  await expect(dialog.locator("#exportAvifSpeed")).toHaveCount(0);
  await dialog.locator("#exportFormat").selectOption("image/avif");
  await expect(dialog.locator("#exportAvifSpeed")).toBeVisible();
  await expect(dialog.locator("#exportAvifSpeed")).toHaveValue("6");
  await expect(dialog.locator("#exportWebpMethod")).toHaveCount(0);
  await expect(dialog.locator("#exportJxlEffort")).toHaveCount(0);
  await dialog.locator("#exportFormat").selectOption("image/png");
  await expect(dialog.locator("#exportWebpMethod")).toHaveCount(0);
  await expect(dialog.locator("#exportJxlEffort")).toHaveCount(0);
  await expect(dialog.locator("#exportAvifSpeed")).toHaveCount(0);

  // Animation tab.
  await dialog.locator('[data-testid="export-tab-animation"]').click();
  await dialog.locator("#exportAnimatedFormat").selectOption("gif");
  await expect(dialog.locator("#exportAnimatedWebpMethod")).toHaveCount(0);
  await dialog.locator("#exportAnimatedFormat").selectOption("webp");
  await expect(dialog.locator("#exportAnimatedWebpMethod")).toBeVisible();
  await expect(dialog.locator("#exportAnimatedWebpMethod")).toHaveValue("4");
  await expect(dialog.locator("#exportAnimatedWebpEffortLevel")).toHaveValue("6");
  await expect(dialog.locator("#exportAnimatedWebpNearLossless")).toHaveValue("100");
  await expect(dialog.locator("#exportAnimatedJxlEffort")).toHaveCount(0);
  await expect(dialog.locator("#exportAnimatedAvifSpeed")).toHaveCount(0);
  await dialog.locator("#exportAnimatedFormat").selectOption("jxl");
  await expect(dialog.locator("#exportAnimatedJxlEffort")).toBeVisible();
  await expect(dialog.locator("#exportAnimatedJxlEffort")).toHaveValue("7");
  await expect(dialog.locator("#exportAnimatedWebpMethod")).toHaveCount(0);
  await dialog.locator("#exportAnimatedFormat").selectOption("avif");
  await expect(dialog.locator("#exportAnimatedAvifSpeed")).toBeVisible();
  await expect(dialog.locator("#exportAnimatedAvifSpeed")).toHaveValue("6");
  await expect(dialog.locator("#exportAnimatedJxlEffort")).toHaveCount(0);

  // Sheet tab.
  await dialog.locator('[data-testid="export-tab-sheet"]').click();
  await dialog.locator("#exportSheetFormat").selectOption("image/webp");
  await expect(dialog.locator("#exportSheetWebpMethod")).toBeVisible();
  await expect(dialog.locator("#exportSheetWebpMethod")).toHaveValue("4");
  await expect(dialog.locator("#exportSheetWebpEffortLevel")).toHaveValue("6");
  await expect(dialog.locator("#exportSheetWebpNearLossless")).toHaveValue("100");
  await expect(dialog.locator("#exportSheetJxlEffort")).toHaveCount(0);
  await expect(dialog.locator("#exportSheetAvifSpeed")).toHaveCount(0);
  await dialog.locator("#exportSheetFormat").selectOption("image/jxl");
  await expect(dialog.locator("#exportSheetJxlEffort")).toBeVisible();
  await expect(dialog.locator("#exportSheetJxlEffort")).toHaveValue("7");
  await expect(dialog.locator("#exportSheetWebpMethod")).toHaveCount(0);
  await dialog.locator("#exportSheetFormat").selectOption("image/avif");
  await expect(dialog.locator("#exportSheetAvifSpeed")).toBeVisible();
  await expect(dialog.locator("#exportSheetAvifSpeed")).toHaveValue("6");
  await expect(dialog.locator("#exportSheetJxlEffort")).toHaveCount(0);

  // Atlas tab (WebP and AVIF only; JXL is not an atlas export format).
  await dialog.locator('[data-testid="export-tab-atlas"]').click();
  await dialog.locator("#exportAtlasFormat").selectOption("image/webp");
  await expect(dialog.locator("#exportAtlasWebpMethod")).toBeVisible();
  await expect(dialog.locator("#exportAtlasWebpMethod")).toHaveValue("4");
  await expect(dialog.locator("#exportAtlasWebpEffortLevel")).toHaveValue("6");
  await expect(dialog.locator("#exportAtlasWebpNearLossless")).toHaveValue("100");
  await expect(dialog.locator("#exportAtlasAvifSpeed")).toHaveCount(0);
  await dialog.locator("#exportAtlasFormat").selectOption("image/avif");
  await expect(dialog.locator("#exportAtlasAvifSpeed")).toBeVisible();
  await expect(dialog.locator("#exportAtlasAvifSpeed")).toHaveValue("6");
  await expect(dialog.locator("#exportAtlasWebpMethod")).toHaveCount(0);
});

test("export codec options persist per tab and reach the encoder @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await createAtlas(page);
  await stubSaveFilePicker(page);
  let dialog = await openExport(page);

  // Frame tab: custom WebP options + capture the codec values passed to
  // the still encoder.
  await dialog.locator("#exportFormat").selectOption("image/webp");
  await dialog.locator("#exportWebpMethod").fill("2");
  await dialog.locator("#exportWebpEffortLevel").fill("8");
  await dialog.locator("#exportWebpNearLossless").fill("40");
  await dialog.locator("#exportFormat").selectOption("image/jxl");
  await dialog.locator("#exportJxlEffort").fill("4");
  await dialog.locator("#exportFormat").selectOption("image/avif");
  await dialog.locator("#exportAvifSpeed").fill("1");
  await dialog.locator("#exportFormat").selectOption("image/webp");
  await page.evaluate(() => {
    const shell = (
      window as unknown as {
        __gnumarus?: {
          shell?: {
            encodeExportStill: (
              ...args: unknown[]
            ) => Promise<Blob | null>;
          };
        };
      }
    ).__gnumarus?.shell;
    if (shell === undefined) {
      throw new Error("shell unavailable");
    }
    const original = shell.encodeExportStill.bind(shell);
    const state: { codec: unknown } = { codec: null };
    (window as unknown as { __exportCodecCapture?: { codec: unknown } }).__exportCodecCapture = state;
    shell.encodeExportStill = async (...args: unknown[]): Promise<Blob | null> => {
      state.codec = args[6];
      return original(...args);
    };
  });
  await dialog.locator("#exportOk").click();
  await expect(page.locator("gnumarus-shell .statusbar")).toContainText("Exported");
  const captured = await page.evaluate(
    () => (window as unknown as { __exportCodecCapture?: { codec: unknown } }).__exportCodecCapture?.codec,
  );
  expect(captured).toEqual({
    webpMethod: 2,
    webpEffortLevel: 8,
    webpNearLossless: 40,
    jxlEffort: 4,
    avifSpeed: 1,
  });

  // Animated tab custom values.
  dialog = await openExport(page);
  await dialog.locator('[data-testid="export-tab-animation"]').click();
  await dialog.locator("#exportAnimatedFormat").selectOption("webp");
  await dialog.locator("#exportAnimatedWebpMethod").fill("3");
  await dialog.locator("#exportAnimatedWebpEffortLevel").fill("9");
  await dialog.locator("#exportAnimatedWebpNearLossless").fill("25");
  await dialog.locator("#exportAnimatedFormat").selectOption("jxl");
  await dialog.locator("#exportAnimatedJxlEffort").fill("5");
  await dialog.locator("#exportAnimatedFormat").selectOption("avif");
  await dialog.locator("#exportAnimatedAvifSpeed").fill("2");
  await dialog.locator("#exportAnimatedFormat").selectOption("webp");

  // Sheet tab custom values.
  await dialog.locator('[data-testid="export-tab-sheet"]').click();
  await dialog.locator("#exportSheetFormat").selectOption("image/webp");
  await dialog.locator("#exportSheetWebpMethod").fill("5");
  await dialog.locator("#exportSheetWebpEffortLevel").fill("7");
  await dialog.locator("#exportSheetWebpNearLossless").fill("30");
  await dialog.locator("#exportSheetFormat").selectOption("image/jxl");
  await dialog.locator("#exportSheetJxlEffort").fill("6");
  await dialog.locator("#exportSheetFormat").selectOption("image/avif");
  await dialog.locator("#exportSheetAvifSpeed").fill("3");
  await dialog.locator("#exportSheetFormat").selectOption("image/webp");

  // Atlas tab custom values.
  await dialog.locator('[data-testid="export-tab-atlas"]').click();
  await dialog.locator("#exportAtlasFormat").selectOption("image/webp");
  await dialog.locator("#exportAtlasWebpMethod").fill("1");
  await dialog.locator("#exportAtlasWebpEffortLevel").fill("4");
  await dialog.locator("#exportAtlasWebpNearLossless").fill("20");
  await dialog.locator("#exportAtlasFormat").selectOption("image/avif");
  await dialog.locator("#exportAtlasAvifSpeed").fill("7");
  await dialog.locator("#exportAtlasFormat").selectOption("image/webp");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();

  // Save the project snapshot and verify every codec field persisted.
  const project = await stubProjectDirectory(page, "CodecProject");
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to CodecProject");
  const saved = await project.writtenProject();
  expect(saved).toContain('"webpMethod": 2');
  expect(saved).toContain('"webpEffortLevel": 8');
  expect(saved).toContain('"webpNearLossless": 40');
  expect(saved).toContain('"jxlEffort": 4');
  expect(saved).toContain('"avifSpeed": 1');
  expect(saved).toContain('"animatedWebpMethod": 3');
  expect(saved).toContain('"animatedJxlEffort": 5');
  expect(saved).toContain('"sheetWebpNearLossless": 30');
  expect(saved).toContain('"sheetJxlEffort": 6');
  expect(saved).toContain('"atlasWebpEffortLevel": 4');
  expect(saved).toContain('"atlasAvifSpeed": 7');

  // Reopen the project: all tab values and formats restored.
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened CodecProject");
  dialog = await openExport(page);
  await dialog.locator('[data-testid="export-tab-frame"]').click();
  await expect(dialog.locator("#exportFormat")).toHaveValue("image/webp");
  await expect(dialog.locator("#exportWebpMethod")).toHaveValue("2");
  await expect(dialog.locator("#exportWebpEffortLevel")).toHaveValue("8");
  await expect(dialog.locator("#exportWebpNearLossless")).toHaveValue("40");
  await dialog.locator("#exportFormat").selectOption("image/jxl");
  await expect(dialog.locator("#exportJxlEffort")).toHaveValue("4");
  await dialog.locator("#exportFormat").selectOption("image/avif");
  await expect(dialog.locator("#exportAvifSpeed")).toHaveValue("1");
  await dialog.locator('[data-testid="export-tab-animation"]').click();
  await expect(dialog.locator("#exportAnimatedFormat")).toHaveValue("webp");
  await expect(dialog.locator("#exportAnimatedWebpMethod")).toHaveValue("3");
  await expect(dialog.locator("#exportAnimatedWebpEffortLevel")).toHaveValue("9");
  await expect(dialog.locator("#exportAnimatedWebpNearLossless")).toHaveValue("25");
  await dialog.locator("#exportAnimatedFormat").selectOption("jxl");
  await expect(dialog.locator("#exportAnimatedJxlEffort")).toHaveValue("5");
  await dialog.locator("#exportAnimatedFormat").selectOption("avif");
  await expect(dialog.locator("#exportAnimatedAvifSpeed")).toHaveValue("2");
  await dialog.locator('[data-testid="export-tab-sheet"]').click();
  await expect(dialog.locator("#exportSheetFormat")).toHaveValue("image/webp");
  await expect(dialog.locator("#exportSheetWebpMethod")).toHaveValue("5");
  await expect(dialog.locator("#exportSheetWebpEffortLevel")).toHaveValue("7");
  await expect(dialog.locator("#exportSheetWebpNearLossless")).toHaveValue("30");
  await dialog.locator("#exportSheetFormat").selectOption("image/jxl");
  await expect(dialog.locator("#exportSheetJxlEffort")).toHaveValue("6");
  await dialog.locator("#exportSheetFormat").selectOption("image/avif");
  await expect(dialog.locator("#exportSheetAvifSpeed")).toHaveValue("3");
  await dialog.locator('[data-testid="export-tab-atlas"]').click();
  await expect(dialog.locator("#exportAtlasFormat")).toHaveValue("image/webp");
  await expect(dialog.locator("#exportAtlasWebpMethod")).toHaveValue("1");
  await expect(dialog.locator("#exportAtlasWebpEffortLevel")).toHaveValue("4");
  await expect(dialog.locator("#exportAtlasWebpNearLossless")).toHaveValue("20");
  await dialog.locator("#exportAtlasFormat").selectOption("image/avif");
  await expect(dialog.locator("#exportAtlasAvifSpeed")).toHaveValue("7");
});
