import { expect, test } from "@playwright/test";

async function openSettings(page: import("@playwright/test").Page): Promise<import("@playwright/test").Locator> {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  const dialog = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

test("settings fps and duration stay linked both ways @recent", async ({ page }) => {
  const dialog = await openSettings(page);
  const duration = dialog.locator('input#defaultFrameDuration');
  const fps = dialog.locator('input#defaultFps');
  await expect(duration).toHaveValue("0.25");
  await expect(fps).toHaveValue("4");
  // FPS drives duration as 1/fps.
  await fps.fill("8");
  await expect(duration).toHaveValue("0.125");
  // Duration drives fps as 1/duration, fractional rates included.
  await duration.fill("0.5");
  await expect(fps).toHaveValue("2");
  await duration.fill("0.3");
  await expect(fps).toHaveValue("3.333333");
  await fps.fill("2.5");
  await expect(duration).toHaveValue("0.4");
  await page.keyboard.press("Escape");
});

test("settings fps clamps, resets and ignores garbage @recent", async ({ page }) => {
  const dialog = await openSettings(page);
  const duration = dialog.locator('input#defaultFrameDuration');
  const fps = dialog.locator('input#defaultFps');
  const fpsReset = dialog.locator('.setting-row:has(input#defaultFps) .reset-btn');
  // Out of range commits clamp into 1..24.
  await fps.fill("25");
  await fps.blur();
  await expect(duration).toHaveValue("0.041666667");
  await expect(fps).toHaveValue("24");
  // Reset restores the persisted default on both rows.
  await expect(fpsReset).toBeVisible();
  await fpsReset.click();
  await expect(duration).toHaveValue("0.25");
  await expect(fps).toHaveValue("4");
  await expect(fpsReset).toBeHidden();
  // Invalid fps snaps back to the default instead of corrupting the duration.
  await fps.fill("0");
  await page.keyboard.press("Tab");
  await expect(fps).toHaveValue("4");
  await expect(duration).toHaveValue("0.25");
  // Clearing the field restores the linked value instead of applying.
  await fps.fill("");
  await page.keyboard.press("Tab");
  await expect(fps).toHaveValue("4");
  await expect(duration).toHaveValue("0.25");
  await page.keyboard.press("Escape");
});
