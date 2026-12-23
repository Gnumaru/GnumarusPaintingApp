import { expect, test, type Locator, type Page } from "@playwright/test";
import { loadBlankProject } from "./e2e-helpers";

test("brush size and min size fields show one decimal place @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.getByRole("button", { name: "Brush", exact: true }).click();
  const bar = page.locator('gnumarus-shell [data-testid="tool-options"]');
  const size = bar.locator("input#brushSize");
  const min = bar.locator("input#brushSizeMin");
  await size.fill("12.3456");
  await expect(size).toHaveValue("12.3");
  await min.fill("1.2345");
  await expect(min).toHaveValue("1.2");

  // Integers stay bare and other instances (color-picker side panel) follow.
  await size.fill("8");
  await min.fill("2");
  await expect(size).toHaveValue("8");
  await expect(min).toHaveValue("2");
  await size.fill("33.567");
  await expect(size).toHaveValue("33.6");
  const canvas = page.locator("gnumarus-shell canvas");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: "right" });
  const panel = page.locator("gnumarus-shell [data-testid='brush-side-panel']");
  await expect(panel).toBeVisible();
  await expect(panel.locator("input#brushSizePanel")).toHaveValue("33.6");
  await expect(panel.locator("input#brushSizeMinPanel")).toHaveValue("2");
  await page.keyboard.press("Escape");
});

async function openStorageDialog(page: Page): Promise<Locator> {
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  const dialog = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

async function storedStorage(page: Page): Promise<Record<string, unknown>> {
  return page.evaluate(() => {
    const raw = window.localStorage.getItem("gnumarus.settings.storage.v1");
    return raw === null ? {} : (JSON.parse(raw) as Record<string, unknown>);
  });
}

test("storage field reset buttons only reset their own field @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const dialog = await openStorageDialog(page);

  // User scenario: customize brush tip JXL quality + project texture format
  // and other texture fields, then reset only the brush JXL quality.
  await dialog.locator("select#storageFormat").selectOption("jxl");
  await dialog.locator("select#storageJxlMode").selectOption("lossy");
  await dialog.locator("input#storageQuality").fill("42");
  await dialog.locator("input#storageJxlEffort").fill("10");
  await dialog.locator("input#brushQuality").fill("70");
  await expect(dialog.locator("select#storageFormat")).toHaveValue("jxl");
  await expect(dialog.locator("input#brushQuality")).toHaveValue("70");

  await dialog.getByRole("button", { name: "Reset brush tip JXL quality to default" }).click();
  await expect(dialog.locator("input#brushQuality")).toHaveValue("95");
  await expect(dialog.locator("select#storageFormat")).toHaveValue("jxl");
  await expect(dialog.locator("select#storageJxlMode")).toHaveValue("lossy");
  await expect(dialog.locator("input#storageQuality")).toHaveValue("42");
  await expect(dialog.locator("input#storageJxlEffort")).toHaveValue("10");
  expect(await storedStorage(page)).toMatchObject({
    format: "jxl",
    lossless: false,
    quality: 42,
    jxlEffort: 10,
    brushQuality: 95,
  });

  // Resetting JXL effort leaves format/quality/brush quality alone.
  await dialog.getByRole("button", { name: "Reset JXL encoding effort to default" }).click();
  await expect(dialog.locator("input#storageJxlEffort")).toHaveValue("7");
  await expect(dialog.locator("input#storageQuality")).toHaveValue("42");
  await expect(dialog.locator("input#brushQuality")).toHaveValue("95");
  await expect(dialog.locator("select#storageFormat")).toHaveValue("jxl");

  // Resetting quality and then format leaves brush quality untouched.
  await dialog.getByRole("button", { name: "Reset project texture quality to default" }).click();
  await expect(dialog.locator("input#storageQuality")).toHaveValue("95");
  await dialog.locator("input#brushQuality").fill("70");
  await dialog.getByRole("button", { name: "Reset project texture format to default" }).click();
  await expect(dialog.locator("select#storageFormat")).toHaveValue("webp");
  await expect(dialog.locator("input#brushQuality")).toHaveValue("70");
  expect(await storedStorage(page)).toMatchObject({
    format: "webp",
    quality: 95,
    jxlEffort: 7,
    brushQuality: 70,
  });

  // PNG level reset is isolated too.
  await dialog.locator("select#storageFormat").selectOption("png");
  await dialog.locator("input#storagePngLevel").fill("2");
  await dialog.getByRole("button", { name: "Reset project texture PNG compression to default" }).click();
  await expect(dialog.locator("input#storagePngLevel")).toHaveValue("9");
  await expect(dialog.locator("input#brushQuality")).toHaveValue("70");

  // WebP fields reset one by one without touching each other or brush quality.
  await dialog.locator("select#storageFormat").selectOption("webp");
  await dialog.locator("input#storageWebpMethod").fill("1");
  await dialog.locator("input#storageWebpEffortLevel").fill("2");
  await dialog.locator("input#storageWebpNearLossless").fill("50");
  await dialog.getByRole("button", { name: "Reset WebP compression method to default" }).click();
  await expect(dialog.locator("input#storageWebpMethod")).toHaveValue("4");
  await expect(dialog.locator("input#storageWebpEffortLevel")).toHaveValue("2");
  await expect(dialog.locator("input#storageWebpNearLossless")).toHaveValue("50");
  await dialog.getByRole("button", { name: "Reset WebP effort level to default" }).click();
  await expect(dialog.locator("input#storageWebpEffortLevel")).toHaveValue("6");
  await expect(dialog.locator("input#storageWebpNearLossless")).toHaveValue("50");
  await dialog.getByRole("button", { name: "Reset WebP near lossless to default" }).click();
  await expect(dialog.locator("input#storageWebpNearLossless")).toHaveValue("100");
  await expect(dialog.locator("input#brushQuality")).toHaveValue("70");

  // AVIF speed reset is isolated too.
  await dialog.locator("select#storageFormat").selectOption("avif");
  await dialog.locator("input#storageAvifSpeed").fill("10");
  await dialog.getByRole("button", { name: "Reset AVIF encoding speed to default" }).click();
  await expect(dialog.locator("input#storageAvifSpeed")).toHaveValue("6");
  await expect(dialog.locator("input#brushQuality")).toHaveValue("70");
  expect(await storedStorage(page)).toMatchObject({
    format: "avif",
    avifSpeed: 6,
    webpMethod: 4,
    webpEffortLevel: 6,
    webpNearLossless: 100,
    brushQuality: 70,
  });
});
