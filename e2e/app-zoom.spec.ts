import { expect, test } from "@playwright/test";

const APP_ZOOM_KEY = "gnumarus.settings.appZoom.v1";
const HINT_EN = "Scale the entire interface from 50% to 500% (100% is normal).";
const HINT_PT = "Escala a interface inteira de 50% a 500% (100% é o normal).";

function cssZoom(page: import("@playwright/test").Page): Promise<string> {
  return page.evaluate(() => document.documentElement.style.zoom);
}

async function openSettings(page: import("@playwright/test").Page): Promise<import("@playwright/test").Locator> {
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  const dialog = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

test("app zoom setting defaults to 100, mirrors between editor bar and Settings, and drives CSS zoom @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  expect(await cssZoom(page)).toBe("1");

  const editorBar = page.locator('gnumarus-shell [data-testid="editor-options"]');
  const editorInput = editorBar.locator('[data-testid="editor-app-zoom"]');
  await expect(editorInput).toBeVisible();
  await expect(editorInput).toHaveAttribute("min", "50");
  await expect(editorInput).toHaveAttribute("max", "500");
  await expect(editorInput).toHaveAttribute("title", HINT_EN);
  await expect(editorInput).toHaveValue("100");

  let dialog = await openSettings(page);
  const settingsInput = dialog.locator('[data-testid="app-zoom"]');
  await expect(settingsInput).toHaveAttribute("min", "50");
  await expect(settingsInput).toHaveAttribute("max", "500");
  await expect(settingsInput).toHaveAttribute("title", HINT_EN);
  await expect(settingsInput).toHaveValue("100");
  await expect(settingsInput.locator("xpath=ancestor::label[1]")).toHaveAttribute("title", HINT_EN);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await editorInput.fill("120");
  expect(await cssZoom(page)).toBe("1.2");
  await expect(editorInput).toHaveValue("120");
  expect(await page.evaluate((key) => window.localStorage.getItem(key), APP_ZOOM_KEY)).toContain('"percent": 120');

  dialog = await openSettings(page);
  await expect(dialog.locator('[data-testid="app-zoom"]')).toHaveValue("120");
  await dialog.locator('[data-testid="app-zoom"]').fill("150");
  expect(await cssZoom(page)).toBe("1.5");
  expect(await page.evaluate((key) => window.localStorage.getItem(key), APP_ZOOM_KEY)).toContain('"percent": 150');
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(editorInput).toHaveValue("150");

  await page.reload();
  await page.waitForSelector("gnumarus-shell canvas");
  expect(await cssZoom(page)).toBe("1.5");
  await expect(editorInput).toHaveValue("150");
  await expect(page.locator("gnumarus-shell dialog#browserZoomDialog")).toBeHidden();
  dialog = await openSettings(page);
  await expect(dialog.locator('[data-testid="app-zoom"]')).toHaveValue("150");
});

test("app zoom setting clamps 50..500, resets to 100, and localizes its tooltip @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const editorInput = page.locator('gnumarus-shell [data-testid="editor-options"] [data-testid="editor-app-zoom"]');

  await editorInput.fill("20");
  expect(await cssZoom(page)).toBe("0.5");
  await expect(editorInput).toHaveValue("50");
  expect(await page.evaluate((key) => window.localStorage.getItem(key), APP_ZOOM_KEY)).toContain('"percent": 50');

  await editorInput.fill("900");
  expect(await cssZoom(page)).toBe("5");
  await expect(editorInput).toHaveValue("500");
  expect(await page.evaluate((key) => window.localStorage.getItem(key), APP_ZOOM_KEY)).toContain('"percent": 500');

  let dialog = await openSettings(page);
  const reset = dialog.getByRole("button", { name: "Reset zoom to default" });
  await expect(reset).toBeVisible();
  await reset.click();
  expect(await cssZoom(page)).toBe("1");
  await expect(dialog.locator('[data-testid="app-zoom"]')).toHaveValue("100");
  await expect(reset).toHaveCount(0);
  await dialog.locator("select#localeSelect").selectOption("pt-BR");
  await expect(dialog.locator('[data-testid="app-zoom"]')).toHaveAttribute("title", HINT_PT);
  await dialog.locator('[data-testid="app-zoom"]').fill("125");
  await expect(dialog.getByRole("button", { name: "Redefinir zoom para o padrão" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(editorInput).toHaveAttribute("title", HINT_PT);
  await expect(editorInput).toHaveValue("125");
});
