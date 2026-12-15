import { expect, test } from "@playwright/test";
import {
  dragRect,
  getFloatingSelection,
  loadBlankProject,
  clickLayerPoint,
  paintDot,
  readFloatingPixel,
  readPixel,
  selectTool,
  setBrushColor,
} from "./e2e-helpers";

async function stubClipboardWrite(page: import("@playwright/test").Page): Promise<void> {
  await page.evaluate(() => {
    const store = window as unknown as { __clipWrites?: unknown[] };
    store.__clipWrites = [];
    const clipboard = navigator.clipboard as unknown as { write?: (items: unknown[]) => Promise<void> };
    clipboard.write = async (items: unknown[]): Promise<void> => {
      store.__clipWrites?.push(...items);
    };
  });
}

async function writtenImage(
  page: import("@playwright/test").Page,
): Promise<{ width: number; height: number; data: number[] } | null> {
  return page.evaluate(async () => {
    const store = window as unknown as { __clipWrites?: Array<{ getType?: (type: string) => Promise<Blob> }> };
    const item = store.__clipWrites?.[0];
    if (item === undefined || typeof item.getType !== "function") {
      return null;
    }
    const blob = await item.getType("image/png");
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (context === null) {
      bitmap.close();
      throw new Error("2d context unavailable");
    }
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    return { width: canvas.width, height: canvas.height, data: Array.from(pixels.data) };
  });
}

async function pollWrittenImage(
  page: import("@playwright/test").Page,
): Promise<{ width: number; height: number; data: number[] }> {
  let image: { width: number; height: number; data: number[] } | null = null;
  await expect
    .poll(async () => {
      image = await writtenImage(page);
      return image === null ? 0 : 1;
    }, { timeout: 10000 })
    .toBe(1);
  if (image === null) {
    throw new Error("no clipboard image was written");
  }
  return image;
}

function pixelAt(image: { width: number; height: number; data: number[] }, x: number, y: number): [number, number, number, number] {
  const base = (y * image.width + x) * 4;
  return [image.data[base] as number, image.data[base + 1] as number, image.data[base + 2] as number, image.data[base + 3] as number];
}

test("copy selection publishes a PNG to the OS clipboard @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await stubClipboardWrite(page);
  await setBrushColor(page, "#ff0000");
  await clickLayerPoint(page, 32, 32);
  await selectTool(page, "Rectangular selection");
  await dragRect(page, 28, 28, 36, 36);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("copy-selection");
  });
  const image = await pollWrittenImage(page);
  expect({ width: image.width, height: image.height }).toEqual({ width: 9, height: 9 });
  expect(pixelAt(image, 4, 4)).toEqual([255, 0, 0, 255]);
  expect(pixelAt(image, 0, 0)).toEqual([0, 0, 0, 0]);
});

test("copy merged publishes the full composite @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await stubClipboardWrite(page);
  await paintDot(page, "#ff0000", 32, 32);
  await page.keyboard.press("Control+Shift+ArrowUp");
  await paintDot(page, "#0000ff", 40, 32);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("copy-merged");
  });
  const image = await pollWrittenImage(page);
  expect({ width: image.width, height: image.height }).toEqual({ width: 64, height: 64 });
  expect(pixelAt(image, 32, 32)).toEqual([255, 0, 0, 255]);
  expect(pixelAt(image, 40, 32)).toEqual([0, 0, 255, 255]);
});

test("a denied OS write keeps the internal copy working @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await page.evaluate(() => {
    const clipboard = navigator.clipboard as unknown as { write?: (items: unknown[]) => Promise<void> };
    clipboard.write = async (): Promise<void> => {
      throw new DOMException("denied", "NotAllowedError");
    };
  });
  await setBrushColor(page, "#00ff00");
  await clickLayerPoint(page, 32, 32);
  await selectTool(page, "Rectangular selection");
  await dragRect(page, 28, 28, 36, 36);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("copy-selection");
  });
  await expect(page.locator("gnumarus-shell")).toContainText("Selection copied to memory");
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    root.__gnumarus?.shell?.runAction("paste");
  });
  await expect
    .poll(() => getFloatingSelection(page), { timeout: 10000 })
    .toEqual({ x: 28, y: 28, width: 9, height: 9, selected: 81 });
  expect(await readFloatingPixel(page, 4, 4)).toEqual({ r: 0, g: 255, b: 0, a: 255 });
  await page.keyboard.press("Enter");
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 255, b: 0, a: 255 });
});
