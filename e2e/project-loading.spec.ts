import { expect, test } from "@playwright/test";
import { loadBlankProject, paintCenter, setBrushColor, stubProjectDirectory } from "./e2e-helpers";

async function saveMockProject(page: import("@playwright/test").Page): Promise<void> {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await page.getByRole("button", { name: "Bucket fill" }).click();
  await paintCenter(page);
  await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
}

async function setMinLoadingMs(page: import("@playwright/test").Page, ms: number): Promise<void> {
  await page.evaluate((value: number) => {
    const root = window as unknown as { __gnumarus?: { shell?: Record<string, unknown> } };
    const shell = root.__gnumarus?.shell;
    if (shell !== undefined) {
      shell["projectLoadingMinMs"] = value;
    }
  }, ms);
}

async function openMockProject(page: import("@playwright/test").Page): Promise<void> {
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project", exact: true }).click();
}

test("project loading overlay shows immediately and holds the minimum time @recent", async ({ page }) => {
  await saveMockProject(page);
  // Generous minimum so slow click dispatch/actionability under parallel
  // load cannot let the load finish before the mid-load check below runs.
  await setMinLoadingMs(page, 8000);
  await openMockProject(page);
  const overlay = page.locator('[data-testid="project-loading-overlay"]');
  // Visible right away, while the project still loads.
  await expect(overlay).toBeVisible({ timeout: 3000 });
  // The fast stubbed load finishes well before the forced minimum.
  await page.waitForTimeout(900);
  await expect(overlay).toBeVisible();
  // ...and it only goes away once loading (plus the minimum) is done.
  await expect(overlay).toBeHidden({ timeout: 12000 });
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
});

test("project loading overlay hides when the load finishes @recent", async ({ page }) => {
  await saveMockProject(page);
  await openMockProject(page);
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
  await expect(page.locator('[data-testid="project-loading-overlay"]')).toBeHidden();
});
