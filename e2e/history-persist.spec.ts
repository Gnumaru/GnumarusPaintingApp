import { expect, test } from "@playwright/test";
import { loadBlankProject, paintCenter, readPixel, stubProjectDirectory } from "./e2e-helpers";

async function openSettings(page: import("@playwright/test").Page) {
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  return page.locator("gnumarus-shell dialog#settingsDialog");
}

test("history settings default off and toggle persists @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const dialog = await openSettings(page);
  await expect(dialog.locator("input#saveHistoryWithProject")).not.toBeChecked();
  await expect(dialog.locator("input#maxHistorySteps")).toHaveValue("200");
  await expect(dialog.locator("input#maxHistoryTextureMB")).toHaveValue("10");
  await dialog.locator("input#saveHistoryWithProject").check();
  await dialog.locator("input#maxHistorySteps").fill("25");
  await dialog.locator("input#maxHistoryTextureMB").fill("5");
  const persisted = await page.evaluate(() => window.localStorage.getItem("gnumarus.settings.history.v1"));
  const parsed = JSON.parse(persisted as string) as { saveHistory: boolean; maxSteps: number; maxTextureMB: number };
  expect(parsed).toEqual({ saveHistory: true, maxSteps: 25, maxTextureMB: 5 });
  await dialog.getByRole("button", { name: "Close" }).click();
});

test("undo history saves and lazy-loads after reopen @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  // Enable persistence via test hooks (same path as the settings dialog).
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        shell?: {
          setSaveHistoryWithProject(enabled: boolean): void;
          setMaxHistorySteps(steps: number): void;
          setMaxHistoryTextureMB(mb: number): void;
        };
      };
    };
    root.__gnumarus?.shell?.setSaveHistoryWithProject(true);
    root.__gnumarus?.shell?.setMaxHistorySteps(200);
    root.__gnumarus?.shell?.setMaxHistoryTextureMB(10);
  });
  await paintCenter(page);
  const before = await readPixel(page, 32, 32);
  expect(before).not.toBeNull();
  const project = await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  const saved = await project.writtenProject();
  expect(saved).not.toBeNull();
  const meta = JSON.parse(saved as string) as { history?: { undo: unknown[]; redo: unknown[] } };
  expect(meta.history?.undo.length).toBeGreaterThan(0);
  const blobs = await project.writtenBlobs();
  const historyKeys = Object.keys(blobs).filter((key) => key.startsWith("history/"));
  expect(historyKeys.length).toBeGreaterThan(0);
  for (const key of historyKeys) {
    expect(key.endsWith(".jxl")).toBe(true);
  }
  // New blank project clears the live stacks.
  await loadBlankProject(page, 64);
  expect(await readPixel(page, 32, 32)).toBeNull();
  // Reopen restores the stacks lazily: undo still works without eager loads.
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
  expect(await readPixel(page, 32, 32)).not.toBeNull();
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("undo");
  });
  // One undo removes the stroke but keeps the materialized (transparent) cell;
  // a second undo removes the cell creation and reads back null.
  await expect
    .poll(
      async () => {
        const pixel = await readPixel(page, 32, 32);
        if (pixel === null) {
          return "null";
        }
        return `a${pixel.a}`;
      },
      { timeout: 5000 },
    )
    .toBe("a0");
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("undo");
  });
  await expect.poll(() => readPixel(page, 32, 32), { timeout: 5000 }).toBeNull();
});

test("history off saves no manifest and clear button empties stacks @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { shell?: { setSaveHistoryWithProject(enabled: boolean): void } };
    };
    root.__gnumarus?.shell?.setSaveHistoryWithProject(false);
  });
  await paintCenter(page);
  const project = await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  const saved = await project.writtenProject();
  const meta = JSON.parse(saved as string) as { history?: unknown };
  expect(meta.history).toBeUndefined();
  // Clear button drops the live stacks.
  await page.getByRole("button", { name: "View", exact: true }).click();
  await page.getByRole("button", { name: "Undo history", exact: true }).click();
  const window = page.locator('gnumarus-shell [data-testid="history-window"]');
  await expect(window).toBeVisible();
  await expect(window.locator('[data-testid="history-clear"]')).toBeEnabled();
  await window.locator('[data-testid="history-clear"]').click();
  await expect(window.locator('[data-testid="history-clear"]')).toBeDisabled();
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("undo");
  });
  await expect(page.locator("gnumarus-shell")).toContainText("Nothing to undo");
});
