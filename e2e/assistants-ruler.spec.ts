import { expect, test } from "@playwright/test";
import {
  dragRect,
  loadBlankProject,
  paintDot,
  readPixel,
  selectTool,
  stubProjectDirectory,
} from "./e2e-helpers";

type AssistantOverlayEntry = {
  id: string;
  name: string;
  type: string;
  polyline: Array<{ x: number; y: number }>;
  handles: Array<{ x: number; y: number }>;
};

async function overlayAssistants(page: import("@playwright/test").Page): Promise<AssistantOverlayEntry[]> {
  return page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { getAssistantsOverlayState(): AssistantOverlayEntry[] } } };
    return root.__gnumarus?.engine?.getAssistantsOverlayState() ?? [];
  });
}

async function engineAssistants(page: import("@playwright/test").Page): Promise<Array<{ id: string; name: string; type: string }>> {
  return page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getAssistants(): Array<{ id: string; name: string; type: string }> } };
    };
    return root.__gnumarus?.engine?.getAssistants() ?? [];
  });
}

async function runAction(page: import("@playwright/test").Page, id: string): Promise<boolean> {
  return page.evaluate((actionId: string) => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(id: string): boolean } } };
    return root.__gnumarus?.shell?.runAction(actionId) ?? false;
  }, id);
}

test("assistants tool draws a ruler snapped by later strokes @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  const bar = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await expect(bar).toBeVisible();
  // A horizontal ruler through the middle of the canvas.
  await dragRect(page, 12, 32, 52, 32);
  let assistants = await overlayAssistants(page);
  expect(assistants).toHaveLength(1);
  expect(assistants[0]?.type).toBe("ruler");
  expect(assistants[0]?.handles).toHaveLength(2);
  // A dot 1px below the line snaps onto it with the magnet on (fixed zoom
  // keeps the 12px screen snap threshold deterministic).
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setZoom(zoom: number): void } } };
    root.__gnumarus?.engine?.setZoom(8);
  });
  await runAction(page, "tool-brush");
  await paintDot(page, "#ff0000", 32, 33);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 32, 33)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("moving a ruler handle is undoable @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await selectTool(page, "Assistants");
  await dragRect(page, 12, 32, 52, 32);
  const before = await overlayAssistants(page);
  expect(before).toHaveLength(1);
  // Overlay positions are container-relative; the mouse needs viewport pixels.
  const canvasBox = await page.locator("gnumarus-shell canvas").boundingBox();
  if (canvasBox === null) {
    throw new Error("canvas has no bounding box");
  }
  const handle = before[0]?.handles[1];
  if (handle === undefined) {
    throw new Error("ruler has no second handle");
  }
  await page.mouse.move(canvasBox.x + handle.x, canvasBox.y + handle.y);
  await page.mouse.down();
  await page.mouse.move(canvasBox.x + handle.x + 40, canvasBox.y + handle.y + 40, { steps: 5 });
  await page.mouse.up();
  const moved = await overlayAssistants(page);
  expect(moved[0]?.handles[1]?.x).toBeGreaterThan((before[0]?.handles[1]?.x ?? 0) + 10);
  await page.keyboard.press("Control+z");
  const undone = await overlayAssistants(page);
  expect(undone[0]?.handles[1]).toEqual(before[0]?.handles[1]);
  await page.keyboard.press("Control+Shift+z");
  const redone = await overlayAssistants(page);
  expect(redone[0]?.handles[1]).toEqual(moved[0]?.handles[1]);
});

test("assistant magnet toggle disables snapping @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await dragRect(page, 12, 32, 52, 32);
  const magnet = page.locator('gnumarus-shell [data-testid="tool-options"] input#assistantMagnet');
  await expect(magnet).toBeChecked();
  await magnet.uncheck();
  await runAction(page, "tool-brush");
  await paintDot(page, "#ff0000", 32, 40);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(await readPixel(page, 32, 40)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});

test("assistants survive save and reopen @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await selectTool(page, "Assistants");
  await dragRect(page, 12, 32, 52, 32);
  expect(await engineAssistants(page)).toHaveLength(1);
  const project = await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  const saved = await project.writtenProject();
  expect(saved).not.toBeNull();
  const meta = JSON.parse(saved as string) as { assistants?: Array<Record<string, unknown>> };
  expect(meta.assistants).toHaveLength(1);
  expect(meta.assistants?.[0]).toMatchObject({ type: "ruler" });
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
  expect(await engineAssistants(page)).toHaveLength(1);
});

test("assistant delete button removes the guide @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await selectTool(page, "Assistants");
  await dragRect(page, 12, 32, 52, 32);
  expect(await engineAssistants(page)).toHaveLength(1);
  const bar = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await bar.getByRole("button", { name: /Delete assistant/ }).click();
  expect(await engineAssistants(page)).toHaveLength(0);
  expect(await overlayAssistants(page)).toHaveLength(0);
});
