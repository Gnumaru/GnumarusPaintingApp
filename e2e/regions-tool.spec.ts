import { expect, test } from "@playwright/test";
import { acceptSheetNameDialog, addFrames, layerScreenTarget, loadBlankProject, paintLayerRect, selectTool, stubProjectDirectory } from "./e2e-helpers";

async function openRegions(page: import("@playwright/test").Page): Promise<void> {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  await selectTool(page, "Regions");
}

test("regions tool draws a named box with editor @recent", async ({ page }) => {
  await openRegions(page);
  const overlay = page.locator('gnumarus-shell [data-testid="region-overlay"]');
  await expect(overlay).toBeVisible();
  await expect(page.locator('gnumarus-shell [data-testid="region-rect"]').first()).toBeHidden();
  const a = await layerScreenTarget(page, 10, 10);
  const b = await layerScreenTarget(page, 30, 30);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  // The box already shows while the button is still held, like crop.
  await expect(page.locator('gnumarus-shell [data-testid="region-rect"]').first()).toBeVisible();
  await page.mouse.up();
  await expect(page.locator('gnumarus-shell [data-testid="region-rect"]')).toHaveCount(1);
  const input = page.locator('gnumarus-shell [data-testid="region-name-input"]');
  await expect(input).toHaveCount(1);
  await expect(input).toHaveValue("Region 1");
  await expect(input).toBeFocused();
  await input.fill("Head");
  await input.press("Enter");
  await expect(input).toHaveValue("Head");
});

test("region names stay unique @recent", async ({ page }) => {
  await openRegions(page);
  const rectOf = (x0: number, y0: number, x1: number, y1: number): Promise<void> =>
    (async () => {
      const a = await layerScreenTarget(page, x0, y0);
      const b = await layerScreenTarget(page, x1, y1);
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      await page.mouse.move(b.x, b.y, { steps: 4 });
      await page.mouse.up();
    })();
  await rectOf(10, 10, 20, 20);
  await page.keyboard.press("Escape");
  await rectOf(30, 30, 40, 40);
  await page.keyboard.press("Escape");
  const inputs = page.locator('gnumarus-shell [data-testid="region-name-input"]');
  await expect(inputs).toHaveCount(2);
  // Second region tries to steal the first region's name: rejected with a toast.
  await inputs.nth(1).fill("Region 1");
  await inputs.nth(1).press("Enter");
  await expect(page.locator("gnumarus-shell")).toContainText("unique");
  await expect(inputs.nth(1)).toHaveValue("Region 2");
});

test("region create, rename and delete undo cleanly @recent", async ({ page }) => {
  await openRegions(page);
  const a = await layerScreenTarget(page, 9.5, 9.5);
  const b = await layerScreenTarget(page, 29.5, 29.5);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  const input = page.locator('gnumarus-shell [data-testid="region-name-input"]');
  await expect(input).toHaveValue("Region 1");
  await input.fill("Head");
  await input.press("Enter");
  // Undo twice: rename, then create.
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  await expect(page.locator('gnumarus-shell [data-testid="region-rect"]').first()).toBeHidden();
  await page.keyboard.press("Control+y");
  await page.keyboard.press("Control+y");
  await expect(page.locator('gnumarus-shell [data-testid="region-rect"]').first()).toBeVisible();
  await expect(page.locator('gnumarus-shell [data-testid="region-name-input"]')).toHaveValue("Head");
  await page.locator('gnumarus-shell [data-testid="region-delete"]').click();
  await expect(page.locator('gnumarus-shell [data-testid="region-rect"]').first()).toBeHidden();
  await page.keyboard.press("Control+z");
  await expect(page.locator('gnumarus-shell [data-testid="region-name-input"]')).toHaveValue("Head");
});

test("regions persist through save and reopen @recent", async ({ page }) => {
  await openRegions(page);
  const a = await layerScreenTarget(page, 9.5, 9.5);
  const b = await layerScreenTarget(page, 29.5, 29.5);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  const input = page.locator('gnumarus-shell [data-testid="region-name-input"]');
  await input.fill("Head");
  await input.press("Enter");
  const project = await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  const meta = await project.writtenProject();
  expect(meta).toContain('"Head"');
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
  await selectTool(page, "Regions");
  await expect(page.locator('gnumarus-shell [data-testid="region-rect"]')).toHaveCount(1);
  await expect(page.locator('gnumarus-shell [data-testid="region-name-input"]')).toHaveValue("Head");
});

test("regions capture the composited frame across layers @recent", async ({ page }) => {
  await openRegions(page);
  await page.getByRole("button", { name: "Add layer" }).click();
  // Blue square well inside the region: the filled rect carries the active
  // brush outline, so keep feathered edges clear of the sampled corners.
  await paintLayerRect(page, "#0000ff", 14, 14, 26, 26);
  await selectTool(page, "Regions");
  const a = await layerScreenTarget(page, 5, 5);
  const b = await layerScreenTarget(page, 40, 40);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  const input = page.locator('gnumarus-shell [data-testid="region-name-input"]');
  await input.fill("Head");
  await input.press("Enter");
  // The region composites both layers: red background with a blue square.
  const project = await stubProjectDirectory(page, "RegionCompositeDir");
  await page.getByRole("button", { name: "File" }).click();
  await page.locator('gnumarus-shell .menubar .dropdown').getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="export-tab-sheet"]').click();
  await dialog.locator("#exportSheetSource").selectOption("regions");
  await dialog.locator("#exportSheetRegions").selectOption([{ label: "Head" }]);
  await dialog.locator("#exportSheetOk").click();
  await acceptSheetNameDialog(page, "composite-sheet");
  await expect(page.locator("gnumarus-shell")).toContainText("Exported 2 files to RegionCompositeDir");
  const written = await project.writtenBlobs();
  const bytes = written["composite-sheet.png"] ?? [];
  const sampled = await page.evaluate(async ({ data }: { data: number[] }) => {
    const blob = new Blob([new Uint8Array(data)], { type: "image/png" });
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (context === null) {
      throw new Error("no 2d context");
    }
    context.drawImage(bitmap, 0, 0);
    const px = (x: number, y: number): number[] => Array.from(context.getImageData(x, y, 1, 1).data);
    bitmap.close();
    return { corner: px(0, 0), center: px(17, 17) };
  }, { data: bytes });
  expect(sampled.corner).toEqual([255, 0, 0, 255]);
  expect(sampled.center).toEqual([0, 0, 255, 255]);
});

test("regions stick to their frame across insert and drop with it on remove @recent", async ({ page }) => {
  await openRegions(page);
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  const drawRegion = async (): Promise<void> => {
    const a = await layerScreenTarget(page, 9.5, 9.5);
    const b = await layerScreenTarget(page, 29.5, 29.5);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 });
    await page.mouse.up();
    const input = page.locator('gnumarus-shell [data-testid="region-name-input"]');
    await input.fill("Head");
    await input.press("Enter");
  };
  await drawRegion();
  const rect = page.locator('gnumarus-shell [data-testid="region-rect"]');
  await expect(rect).toHaveCount(1);
  // A second frame starts without the region (per-frame scoping).
  await addFrames(page, 1);
  await matrix.locator('[data-testid="anim-frame"][data-frame="1"]').click();
  await expect(rect).toBeHidden();
  await matrix.locator('[data-testid="anim-frame"][data-frame="0"]').click();
  await expect(rect).toBeVisible();
  // Inserting a frame before shifts the region along.
  await matrix.locator('[data-testid="anim-frame"][data-frame="0"]').click({ button: "right" });
  await page.getByRole("button", { name: "Add frame before" }).click();
  await matrix.locator('[data-testid="anim-frame"][data-frame="0"]').click();
  await expect(rect).toBeHidden();
  await matrix.locator('[data-testid="anim-frame"][data-frame="1"]').click();
  await expect(rect).toBeVisible();
  // Removing the region's frame drops the region.
  await matrix.locator('[data-testid="anim-frame"][data-frame="1"]').click({ button: "right" });
  await page.getByRole("button", { name: "Remove frame" }).click();
  await matrix.locator('[data-testid="anim-frame"][data-frame="0"]').click();
  await expect(rect.first()).toBeHidden();
  await matrix.locator('[data-testid="anim-frame"][data-frame="1"]').click();
  await expect(rect.first()).toBeHidden();
  expect(
    await page.evaluate(() => {
      const root = window as unknown as { __gnumarus?: { engine?: { getAllRegions(): unknown[] } } };
      return root.__gnumarus?.engine?.getAllRegions() ?? null;
    }),
  ).toEqual([]);
});
