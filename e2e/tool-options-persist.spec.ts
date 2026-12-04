import { expect, test } from "@playwright/test";
import { loadBlankProject, paintCenter, selectTool, stubProjectDirectory } from "./e2e-helpers";

async function switchToBrush(page: import("@playwright/test").Page): Promise<void> {
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("tool-brush");
  });
}

test("fresh projects default to the Soft Round brush @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const options = page.locator('gnumarus-shell [aria-label="Brush options"]');
  await expect(options.locator("select#brushPreset")).toHaveValue("Soft Round");
  await expect(options.locator("input#brushSize")).toHaveValue("16");
  // Diverging then using File > New Project resets to the default preset.
  await options.locator("select#brushPreset").selectOption("Chalk");
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "New Project" }).click();
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("New canvas");
  await expect(options.locator("select#brushPreset")).toHaveValue("Soft Round");
  await expect(options.locator("input#brushSize")).toHaveValue("16");
});

test("tool options survive save and reopen @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const options = page.locator('gnumarus-shell [aria-label="Brush options"]');
  await options.locator("select#brushPreset").selectOption("Soft Round");
  await options.locator("input#brushSize").fill("24");
  await selectTool(page, "Line");
  const lineOptions = page.locator('gnumarus-shell [aria-label="Line options"]');
  // Line and curve paint with the brush engine: the line bar edits the
  // shared brush size.
  await lineOptions.locator("input#brushSize").fill("7");
  await switchToBrush(page);
  await paintCenter(page);
  const project = await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  const saved = await project.writtenProject();
  expect(saved).not.toBeNull();
  const meta = JSON.parse(saved as string) as { toolOptions?: Record<string, unknown> };
  expect(meta.toolOptions).toMatchObject({ brushPresetName: "Soft Round" });
  expect((meta.toolOptions as { brush: { brushSize: number } }).brush.brushSize).toBe(7);
  // Diverge the live session, then reopen: the saved snapshot must win.
  await options.locator("select#brushPreset").selectOption("Chalk");
  await options.locator("input#brushSize").fill("5");
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
  await switchToBrush(page);
  await expect(options.locator("select#brushPreset")).toHaveValue("Soft Round");
  await expect(options.locator("input#brushSize")).toHaveValue("7");
  await selectTool(page, "Line");
  await expect(page.locator('gnumarus-shell [aria-label="Line options"] input#brushSize')).toHaveValue("7");
});
