import { expect, test } from "@playwright/test";
import {
  dragRect,
  getFloatingSelection,
  getLayers,
  loadBlankProject,
  paintLayerRect,
  readPixel,
  selectTool,
  setBrushColor,
} from "./e2e-helpers";

async function stubClipboardImage(
  page: import("@playwright/test").Page,
  width: number,
  height: number,
  color: string,
): Promise<void> {
  await page.evaluate(
    ([w, h, fill]: [number, number, string]) =>
      new Promise<void>((resolve, reject) => {
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const context = canvas.getContext("2d");
        if (context === null) {
          reject(new Error("2d context unavailable"));
          return;
        }
        context.fillStyle = fill;
        context.fillRect(0, 0, w, h);
        canvas.toBlob((blob) => {
          if (blob === null) {
            reject(new Error("toBlob returned null"));
            return;
          }
          const item = new ClipboardItem({ "image/png": blob });
          const clipboard = navigator.clipboard as unknown as { read?: () => Promise<unknown[]> };
          clipboard.read = async (): Promise<unknown[]> => [item as unknown];
          resolve();
        }, "image/png");
      }),
    [width, height, color] as [number, number, string],
  );
}

async function stubClipboardEmpty(page: import("@playwright/test").Page): Promise<void> {
  await page.evaluate(() => {
    const clipboard = navigator.clipboard as unknown as { read?: () => Promise<unknown[]> };
    clipboard.read = async (): Promise<unknown[]> => [];
  });
}

function imageDialog(page: import("@playwright/test").Page): import("@playwright/test").Locator {
  return page.locator("gnumarus-shell dialog#imageDropDialog");
}

test("Ctrl+Shift+V opens the shared image options dialog without pasting directly @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  await stubClipboardImage(page, 8, 8, "#0000ff");
  await page.keyboard.press("Control+Shift+V");
  const dialog = imageDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("data-source", "paste");
  await expect(dialog).toContainText("Pasted image");
  await expect(dialog).toContainText('Choose what to do with the pasted image "Clipboard".');
  const labels = await dialog.locator("button").evaluateAll((buttons) =>
    buttons.map((button) => (button.textContent ?? "").trim().replace(/\s+/g, " ")),
  );
  expect(labels).toEqual([
    "Open image as new project",
    "Insert as floating selection content",
    "Replace current cell content",
    "Insert as new layer above current",
    "Insert as new layer below current",
    "Insert as new frame before current",
    "Insert as new frame after current",
    "Cancel",
  ]);
  // Unlike normal paste, nothing lands as a floating selection until an option is picked.
  expect(await getFloatingSelection(page)).toBeNull();
  await dialog.locator('[data-testid="image-drop-cancel"]').click();
  await expect(dialog).toBeHidden();
  expect(await getFloatingSelection(page)).toBeNull();
  expect(await readPixel(page, 0, 0)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});

test("Edit > Paste special opens the same dialog and its options apply @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  await stubClipboardImage(page, 10, 6, "#0000ff");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const pasteSpecial = page.getByRole("button", { name: "Paste special", exact: true });
  await expect(pasteSpecial).toHaveAttribute(
    "title",
    "Paste an image from the clipboard using the image options dialog (Ctrl+Shift+V)",
  );
  await pasteSpecial.click();
  const dialog = imageDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Choose what to do with the pasted image "Clipboard".');
  await dialog.locator('[data-testid="image-drop-layer-above"]').click();
  await expect(dialog).toBeHidden();
  await expect(page.locator("gnumarus-shell")).toContainText(
    'Image "Clipboard" inserted as a new layer above the current layer',
  );
  const layers = await getLayers(page);
  expect(layers.layers.map((layer) => layer.id)).toEqual(["layer0", "layer1"]);
  expect(layers.active).toBe("layer1");
  expect(layers.layers.find((layer) => layer.id === "layer1")).toMatchObject({ width: 10, height: 6 });
  expect(await readPixel(page, 0, 0)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
  // The same unchanged clipboard image still reopens the dialog (no direct paste).
  await page.keyboard.press("Control+Shift+V");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Pasted image");
  await dialog.locator('[data-testid="image-drop-cancel"]').click();
  await expect(dialog).toBeHidden();
});

test("paste special reports empty clipboard and falls back to internal copy memory @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await stubClipboardEmpty(page);
  await page.keyboard.press("Control+Shift+V");
  await expect(page.locator("gnumarus-shell")).toContainText("Cannot paste here");
  await expect(imageDialog(page)).toBeHidden();
  // Copy internally; with the async OS clipboard empty the copy memory feeds the dialog.
  await setBrushColor(page, "#00ff00");
  await paintLayerRect(page, "#00ff00", 24, 24, 39, 39);
  await selectTool(page, "Rectangular selection");
  await dragRect(page, 24, 24, 39, 39);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("copy-selection");
  });
  await page.keyboard.press("Control+Shift+V");
  const dialog = imageDialog(page);
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="image-drop-replace"]').click();
  await expect(dialog).toBeHidden();
  await expect(page.locator("gnumarus-shell")).toContainText('Image "Clipboard" replaced the current cell content');
  expect(await readPixel(page, 8, 8)).toEqual({ r: 0, g: 255, b: 0, a: 255 });
});
