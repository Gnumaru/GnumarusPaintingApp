import { expect, test } from "@playwright/test";
import {
  dragRect,
  getFloatingSelection,
  loadBlankProject,
  paintDot,
  readFloatingPixel,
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

async function pasteViaAction(page: import("@playwright/test").Page): Promise<void> {
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("paste");
  });
}

test("system clipboard image pastes centered as a floating selection @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await stubClipboardImage(page, 8, 8, "#ff0000");
  await page.keyboard.press("Control+v");
  await expect
    .poll(() => getFloatingSelection(page), { timeout: 10000 })
    .toEqual({ x: 28, y: 28, width: 8, height: 8, selected: 64 });
  await expect(page.locator('gnumarus-shell [data-testid="tool-options"]')).toHaveAttribute(
    "aria-label",
    "Destructive selection transform options",
  );
  expect(await readFloatingPixel(page, 4, 4)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await page.keyboard.press("Enter");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});

test("system image larger than the canvas clips to the center @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await stubClipboardImage(page, 128, 128, "#0000ff");
  await pasteViaAction(page);
  await expect
    .poll(() => getFloatingSelection(page), { timeout: 10000 })
    .toEqual({ x: 0, y: 0, width: 64, height: 64, selected: 4096 });
  await page.keyboard.press("Enter");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
});

test("paste event with an image file pastes without clipboard.read @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const canvas = document.createElement("canvas");
        canvas.width = 8;
        canvas.height = 8;
        const context = canvas.getContext("2d");
        if (context === null) {
          reject(new Error("2d context unavailable"));
          return;
        }
        context.fillStyle = "#00ff00";
        context.fillRect(0, 0, 8, 8);
        canvas.toBlob((blob) => {
          if (blob === null) {
            reject(new Error("toBlob returned null"));
            return;
          }
          const file = new File([blob], "shot.png", { type: "image/png" });
          const transfer = new DataTransfer();
          transfer.items.add(file);
          window.dispatchEvent(
            new ClipboardEvent("paste", { clipboardData: transfer, bubbles: true, cancelable: true }),
          );
          resolve();
        }, "image/png");
      }),
  );
  await expect
    .poll(() => getFloatingSelection(page), { timeout: 10000 })
    .toEqual({ x: 28, y: 28, width: 8, height: 8, selected: 64 });
  await expect(page.locator('gnumarus-shell [data-testid="tool-options"]')).toHaveAttribute(
    "aria-label",
    "Destructive selection transform options",
  );
  expect(await readFloatingPixel(page, 4, 4)).toEqual({ r: 0, g: 255, b: 0, a: 255 });
});

test("paste with empty system clipboard shows a blocked toast @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await stubClipboardEmpty(page);
  await pasteViaAction(page);
  await expect(page.locator("gnumarus-shell")).toContainText("Cannot paste here");
  expect(await getFloatingSelection(page)).toBeNull();
});

test("a second screenshot replaces the first one @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await stubClipboardImage(page, 8, 8, "#ff0000");
  await pasteViaAction(page);
  await expect
    .poll(() => readFloatingPixel(page, 4, 4), { timeout: 10000 })
    .toEqual({ r: 255, g: 0, b: 0, a: 255 });
  // A fresh screenshot supersedes copy memory, even on a new layer/frame.
  await stubClipboardImage(page, 8, 8, "#0000ff");
  await page.keyboard.press("Control+Shift+ArrowUp");
  await pasteViaAction(page);
  await expect
    .poll(() => readFloatingPixel(page, 4, 4), { timeout: 10000 })
    .toEqual({ r: 0, g: 0, b: 255, a: 255 });
  await expect
    .poll(() => getFloatingSelection(page), { timeout: 10000 })
    .toEqual({ x: 28, y: 28, width: 8, height: 8, selected: 64 });
});

test("an internal copy wins while the system image is unchanged @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await stubClipboardImage(page, 8, 8, "#ff0000");
  await pasteViaAction(page);
  await expect
    .poll(() => readFloatingPixel(page, 4, 4), { timeout: 10000 })
    .toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await page.keyboard.press("Enter");
  // Copy a different region internally; the unchanged OS image must not override it.
  await selectTool(page, "Brush");
  await setBrushColor(page, "#00ff00");
  await paintDot(page, "#00ff00", 10, 10);
  await selectTool(page, "Rectangular selection");
  await dragRect(page, 8, 8, 12, 12);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("copy-selection");
  });
  await pasteViaAction(page);
  await expect
    .poll(() => readFloatingPixel(page, 2, 2), { timeout: 10000 })
    .toEqual({ r: 0, g: 255, b: 0, a: 255 });
});
