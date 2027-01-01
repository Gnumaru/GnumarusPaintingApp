import { expect, test } from "@playwright/test";
import { loadBlankProject } from "./e2e-helpers";

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";

async function auditSettingRows(
  page: import("@playwright/test").Page,
  selector: string,
): Promise<string[]> {
  return page.evaluate((containerSelector: string) => {
    const shell = document.querySelector("gnumarus-shell");
    const root = (shell as unknown as { shadowRoot: ShadowRoot | null } | null)?.shadowRoot ?? null;
    if (root === null) {
      return ["missing shell shadow root"];
    }
    const container =
      containerSelector === "#settingsDialog"
        ? root.getElementById("settingsDialog")
        : root.querySelector(containerSelector);
    if (container === null) {
      return [`missing container ${containerSelector}`];
    }
    const missing: string[] = [];
    const rows = Array.from(container.querySelectorAll(".setting-row"));
    rows.forEach((row, index) => {
      const label = row.querySelector(":scope > label, :scope > span");
      const labelText = (label?.textContent ?? "").trim().replace(/\s+/g, " ");
      const name = labelText === "" ? `row ${index}` : `row ${index} "${labelText}"`;
      if (label === null) {
        missing.push(`${name}: missing label/span`);
      } else if ((label.getAttribute("title") ?? "").trim() === "") {
        missing.push(`${name}: label/span missing title`);
      }
      const controls = Array.from(row.querySelectorAll("input, select, gnumarus-color-picker"));
      if (controls.length === 0) {
        missing.push(`${name}: no form control`);
      }
      for (const control of controls) {
        const id = control.getAttribute("id") ?? control.localName;
        const title = (control.getAttribute("title") ?? "").trim();
        if (title === "") {
          missing.push(`${name}: field #${id} missing title`);
        }
        if (control.localName === "gnumarus-color-picker") {
          const swatch = control.shadowRoot?.querySelector("button.swatch") ?? null;
          const swatchTitle = (swatch?.getAttribute("title") ?? "").trim();
          if (swatchTitle === "") {
            missing.push(`${name}: picker #${id} swatch missing tooltip`);
          } else if (title !== "" && swatchTitle !== title) {
            missing.push(`${name}: picker #${id} swatch tooltip mismatch`);
          }
        }
      }
    });
    return missing;
  }, selector);
}

test("every Settings dialog row explains its setting on the label and field hover @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const dialog = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(dialog).toBeVisible();
  expect(await auditSettingRows(page, "#settingsDialog")).toEqual([]);
  // Shared tooltip examples on labels and fields.
  await expect(dialog.locator("#rotationStep")).toHaveAttribute(
    "title",
    "Degrees the canvas rotates per rotation shortcut or step (1 to 90 degrees).",
  );
  const rotationLabel = dialog.locator("#rotationStep").locator("xpath=ancestor::label[1]");
  await expect(rotationLabel).toHaveAttribute(
    "title",
    "Degrees the canvas rotates per rotation shortcut or step (1 to 90 degrees).",
  );
  await expect(dialog.locator("gnumarus-color-picker#outOfCanvasColor")).toHaveAttribute(
    "title",
    "Color painted outside the project bounds; it is only a canvas backdrop and never appears in exports.",
  );
  await expect(dialog.locator("gnumarus-color-picker#outOfCanvasColor button.swatch")).toHaveAttribute(
    "title",
    "Color painted outside the project bounds; it is only a canvas backdrop and never appears in exports.",
  );
  // Background mode reveals different rows in the same dialog; both branches need tooltips.
  await dialog.locator("select#backgroundMode").selectOption("solid");
  await expect(dialog.locator("gnumarus-color-picker#backgroundColor")).toBeVisible();
  expect(await auditSettingRows(page, "#settingsDialog")).toEqual([]);
  await dialog.locator("select#backgroundMode").selectOption("checkerboard");
  await expect(dialog.locator("select#checkerMode")).toBeVisible();
  expect(await auditSettingRows(page, "#settingsDialog")).toEqual([]);
  await dialog.locator("select#backgroundMode").selectOption("paper");
  await expect(dialog.locator("select#backgroundPaper")).toBeVisible();
  expect(await auditSettingRows(page, "#settingsDialog")).toEqual([]);
  // Every texture format reveals its own compression settings; audit each branch
  // (and both lossless/lossy modes where available).
  for (const format of ["jxl", "webp", "avif", "jpg", "png"]) {
    await dialog.locator("select#storageFormat").selectOption(format);
    await expect(dialog.locator("select#storageFormat")).toHaveValue(format);
    if (format === "jxl" || format === "webp" || format === "avif") {
      const mode = dialog.locator("select#storageJxlMode");
      await expect(mode).toBeVisible();
      await mode.selectOption("lossless");
      expect(await auditSettingRows(page, "#settingsDialog")).toEqual([]);
      await mode.selectOption("lossy");
      expect(await auditSettingRows(page, "#settingsDialog")).toEqual([]);
    } else {
      const expectedId = format === "png" ? "#storagePngLevel" : "#storageQuality";
      await expect(dialog.locator(expectedId)).toBeVisible();
      expect(await auditSettingRows(page, "#settingsDialog")).toEqual([]);
    }
  }
  await page.keyboard.press("Escape");
});

test("floating background window exposes the same setting tooltips @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [data-testid="background-button"]').click();
  const win = page.locator('gnumarus-shell [data-testid="background-window"]');
  await expect(win).toBeVisible();
  expect(await auditSettingRows(page, '[data-testid="background-window"]')).toEqual([]);
  await win.locator("select#backgroundModeBg").selectOption("solid");
  await expect(win.locator("gnumarus-color-picker#backgroundColorBg")).toBeVisible();
  expect(await auditSettingRows(page, '[data-testid="background-window"]')).toEqual([]);
  await win.locator("select#backgroundModeBg").selectOption("checkerboard");
  await expect(win.locator("select#checkerModeBg")).toBeVisible();
  expect(await auditSettingRows(page, '[data-testid="background-window"]')).toEqual([]);
  await win.getByRole("button", { name: "Close", exact: true }).click();
});

test.describe("mobile settings tooltips", () => {
  test.use({
    userAgent: IPHONE_UA,
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });

  test("mobile settings sheet rows carry label and field tooltips @recent", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector('gnumarus-shell [data-testid="mobile-shell"]');
    await page.locator('gnumarus-shell [data-testid="mobile-menu"]').click();
    await page.locator('gnumarus-shell [data-testid="mobile-settings-open"]').click();
    const sheet = page.locator('gnumarus-shell [data-testid="mobile-settings-sheet"]');
    await expect(sheet).toBeVisible();
    expect(await auditSettingRows(page, '[data-testid="mobile-settings-sheet"]')).toEqual([]);
    await sheet.locator("select#backgroundModeMobile").selectOption("solid");
    await expect(sheet.locator("gnumarus-color-picker#backgroundColorMobile")).toBeVisible();
    expect(await auditSettingRows(page, '[data-testid="mobile-settings-sheet"]')).toEqual([]);
  });
});
