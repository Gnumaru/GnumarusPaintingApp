import { expect, test } from "@playwright/test";
import {
  createDefaultText,
  dragRect,
  getFloatingSelection,
  layerScreenTarget,
  loadBlankProject,
  paintCenter,
  paintLayerRect,
  readFloatingPixel,
  readPixel,
  runPaletteAction,
  selectTool,
  selectionMaskDisplay,
  selectionOverlayDisplay,
  setBrushColor,
} from "./e2e-helpers";

async function getFloatingSelectionMask(
  page: import("@playwright/test").Page,
): Promise<{ x: number; y: number; width: number; height: number; mask: number[] } | null> {
  return page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          getFloatingSelectionMask(): {
            x: number;
            y: number;
            width: number;
            height: number;
            mask: number[];
          } | null;
        };
      };
    };
    return root.__gnumarus?.engine?.getFloatingSelectionMask() ?? null;
  });
}

test("Ctrl+Shift+I inverts the selection mask and toggles back @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await selectTool(page, "Rectangular selection");
  await dragRect(page, 10, 10, 19, 19);
  expect(await getFloatingSelection(page)).toEqual({ x: 10, y: 10, width: 10, height: 10, selected: 100 });
  await page.keyboard.press("Control+Shift+I");
  expect(await getFloatingSelection(page)).toEqual({ x: 0, y: 0, width: 64, height: 64, selected: 4096 - 100 });
  const mask = await getFloatingSelectionMask(page);
  expect(mask).toMatchObject({ x: 0, y: 0, width: 64, height: 64 });
  expect(mask?.mask[10 * 64 + 10]).toBe(0);
  expect(mask?.mask[9 * 64 + 10]).toBe(255);
  expect(mask?.mask[19 * 64 + 19]).toBe(0);
  expect(mask?.mask[20 * 64 + 10]).toBe(255);
  expect(await selectionMaskDisplay(page)).toBe("block");
  await expect(page.locator("gnumarus-shell")).toContainText("Selection inverted");
  // Inverting again restores the original tight rectangular selection.
  await page.keyboard.press("Control+Shift+I");
  expect(await getFloatingSelection(page)).toEqual({ x: 10, y: 10, width: 10, height: 10, selected: 100 });
});

test("invert selection run action from the palette leaves pixels intact @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 24, 24, 39, 39);
  await selectTool(page, "Rectangular selection");
  await dragRect(page, 10, 10, 19, 19);
  await runPaletteAction(page, "invert selection");
  expect(await getFloatingSelection(page)).toEqual({ x: 0, y: 0, width: 64, height: 64, selected: 4096 - 100 });
  // Mask-only inversion does not touch the layer pixels.
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await expect(page.locator("gnumarus-shell")).toContainText("Selection inverted");
});

test("Invert selection from Edit menu clears a full selection and empty selection selects all @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintCenter(page);
  await page.keyboard.press("Control+a");
  expect(await getFloatingSelection(page)).toEqual({ x: 0, y: 0, width: 64, height: 64, selected: 4096 });
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const item = page.getByRole("button", { name: "Invert selection", exact: true });
  await expect(item).toHaveAttribute("title", "Invert the current selection mask (Ctrl+Shift+I)");
  await item.click();
  expect(await getFloatingSelection(page)).toBeNull();
  expect(await selectionOverlayDisplay(page)).toBe("none");
  await expect(page.locator("gnumarus-shell")).toContainText("Selection inverted: no pixels selected");
  expect(await readPixel(page, 32, 32)).not.toBeNull();
  // With no selection left, inverting the empty mask selects the whole texture.
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Invert selection", exact: true }).click();
  expect(await getFloatingSelection(page)).toEqual({ x: 0, y: 0, width: 64, height: 64, selected: 4096 });
});

test("invert selection commits floating content before creating the inverse mask @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 30, 30, 34, 34);
  await selectTool(page, "Rectangular selection");
  await dragRect(page, 24, 24, 40, 40);
  expect(await getFloatingSelection(page)).toEqual({ x: 24, y: 24, width: 17, height: 17, selected: 289 });
  await selectTool(page, "Destructive selection transform");
  const from = await layerScreenTarget(page, 32, 32);
  const to = await layerScreenTarget(page, 42, 32);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  const moved = await getFloatingSelection(page);
  expect(moved).toEqual({ x: 34, y: 24, width: 17, height: 17, selected: 289 });
  const movedCenterX = 42;
  const movedCenterY = 32;
  // The moved cut block lives in the floating buffer (materialized content).
  expect(await readFloatingPixel(page, 8, 8)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await page.keyboard.press("Control+Shift+I");
  // Floating content was committed first: the red block is in the layer now.
  expect(await readPixel(page, movedCenterX, movedCenterY)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  // The replacement selection is mask-only (empty floating buffer).
  expect(await readFloatingPixel(page, 8, 8)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  // The new pending mask is the complement of the old moved mask.
  expect(await getFloatingSelection(page)).toEqual({
    x: 0,
    y: 0,
    width: 64,
    height: 64,
    selected: 4096 - 289,
  });
  const mask = await getFloatingSelectionMask(page);
  expect(mask?.mask[movedCenterY * 64 + movedCenterX]).toBe(0);
  expect(mask?.mask[(movedCenterY - 9) * 64 + movedCenterX]).toBe(255);
  await expect(page.locator("gnumarus-shell")).toContainText("Selection inverted");
});

test("invert selection after commit onto a grown texture keeps the mask aligned @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 24, 8, 32);
  await selectTool(page, "Rectangular selection");
  await dragRect(page, 0, 24, 8, 32);
  expect(await getFloatingSelection(page)).toEqual({ x: 0, y: 24, width: 9, height: 9, selected: 81 });
  await selectTool(page, "Destructive selection transform");
  const from = await layerScreenTarget(page, 4, 28);
  const to = await layerScreenTarget(page, -6, 28);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
  expect(await getFloatingSelection(page)).toEqual({ x: -10, y: 24, width: 9, height: 9, selected: 81 });
  await page.keyboard.press("Control+Shift+I");
  // Committing the floating content grows the texture 10px to the left;
  // the inverse mask covers the grown 74x64 texture and aligns to the
  // shifted old mask box (old -10..-2 becomes new 0..8).
  expect(await getFloatingSelection(page)).toEqual({
    x: 0,
    y: 0,
    width: 74,
    height: 64,
    selected: 74 * 64 - 81,
  });
  const mask = await getFloatingSelectionMask(page);
  expect(mask).toMatchObject({ x: 0, y: 0, width: 74, height: 64 });
  expect(mask?.mask[24 * 74 + 0]).toBe(0);
  expect(mask?.mask[32 * 74 + 8]).toBe(0);
  expect(mask?.mask[24 * 74 + 9]).toBe(255);
  expect(mask?.mask[23 * 74 + 0]).toBe(255);
  expect(mask?.mask[63 * 74 + 73]).toBe(255);
  expect(await readPixel(page, 4, 28)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});

test("invert selection on an atlas cell inverts over the atlas content box @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.locator('[data-testid="anim-cell"][data-matrix-layer="layer0"][data-matrix-frame="0"]').click({ button: "right" });
  await page.locator("gnumarus-shell .context-menu").getByRole("button", { name: "Convert to atlas" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Texture atlas created");
  await setBrushColor(page, "#ff0000");
  await selectTool(page, "Brush");
  await paintCenter(page);
  const box = await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          getCellAtlasId(layerId: string, frame: number): string | null;
          atlasContentBox(atlasId: string): { x0: number; y0: number; x1: number; y1: number } | null;
        };
      };
    };
    const engine = root.__gnumarus?.engine;
    const id = engine?.getCellAtlasId("layer0", 0) ?? null;
    return id === null || engine === undefined ? null : engine.atlasContentBox(id);
  });
  expect(box).not.toBeNull();
  const width = (box?.x1 ?? 0) - (box?.x0 ?? 0);
  const height = (box?.y1 ?? 0) - (box?.y0 ?? 0);
  await selectTool(page, "Rectangular selection");
  await dragRect(page, 10, 10, 19, 19);
  expect(await getFloatingSelection(page)).toEqual({ x: 10, y: 10, width: 10, height: 10, selected: 100 });
  await selectTool(page, "Destructive selection transform");
  const from = await layerScreenTarget(page, 14, 14);
  const to = await layerScreenTarget(page, 24, 14);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  expect(await getFloatingSelection(page)).toEqual({ x: 20, y: 10, width: 10, height: 10, selected: 100 });
  expect(await readFloatingPixel(page, 0, 0)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await page.keyboard.press("Control+Shift+I");
  // The materialized atlas selection is committed, then the inverse mask
  // spans the atlas content box with the moved 10x10 box left unselected.
  expect(await getFloatingSelection(page)).toEqual({
    x: box?.x0,
    y: box?.y0,
    width,
    height,
    selected: width * height - 100,
  });
  const mask = await getFloatingSelectionMask(page);
  const localX = 24 - (box?.x0 ?? 0);
  const localY = 14 - (box?.y0 ?? 0);
  expect(mask?.mask[localY * width + localX]).toBe(0);
  expect(mask?.mask[localY * width + localX + 10]).toBe(255);
  expect(await readFloatingPixel(page, 5, 5)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("invert selection fails with a toast on non-texture cells @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  // Cell without a texture yet.
  await page.keyboard.press("Control+Shift+I");
  await expect(page.locator('gnumarus-shell [data-testid="toast"]')).toContainText(
    "Invert selection can only be used on texture cells.",
  );
  expect(await getFloatingSelection(page)).toBeNull();
  // Text cell.
  await createDefaultText(page);
  await page.keyboard.press("Control+Shift+I");
  await expect(page.locator('gnumarus-shell [data-testid="toast"]')).toContainText(
    "Invert selection can only be used on texture cells.",
  );
  expect(await getFloatingSelection(page)).toBeNull();
});

test("Ctrl+Shift+I inside text fields is ignored @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("button", { name: "New Project", exact: true }).click();
  const dialog = page.locator("gnumarus-shell dialog#newDialog");
  await expect(dialog).toBeVisible();
  const width = dialog.locator("input#newWidth");
  await width.fill("111");
  await width.click();
  await page.keyboard.press("Control+Shift+I");
  await expect(width).toHaveValue("111");
  await expect(page.locator('gnumarus-shell [data-testid="toast"]')).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(await getFloatingSelection(page)).toBeNull();
});
