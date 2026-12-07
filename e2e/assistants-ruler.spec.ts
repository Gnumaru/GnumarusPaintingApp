import { expect, test } from "@playwright/test";
import {
  createEllipseAssistant,
  dragRect,
  loadBlankProject,
  paintDot,
  readPixel,
  selectTool,
  setAssistantSnapDistance,
  setBrushColor,
  stubProjectDirectory,
} from "./e2e-helpers";

type AssistantOverlayEntry = {
  id: string;
  name: string;
  type: string;
  polylines: Array<Array<{ x: number; y: number }>>;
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
  // A dot 1px below the line snaps onto it with the magnet on.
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

test("solo assistant takes over snapping from the rest @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await dragRect(page, 12, 20, 52, 20);
  await dragRect(page, 12, 40, 52, 40);
  // Tight magnet so the far assertions below isolate solo (not distance).
  await setAssistantSnapDistance(page, 12);
  const ids = await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { getAssistants(): Array<{ id: string; name: string }> } } };
    return (root.__gnumarus?.engine?.getAssistants() ?? []).map((entry) => entry.id);
  });
  expect(ids).toHaveLength(2);
  const soloOf = (soloId: string | null): Promise<Array<{ id: string; solo: boolean }>> =>
    page.evaluate((target: string | null) => {
      const root = window as unknown as { __gnumarus?: { engine?: { getAssistants(): Array<{ id: string; solo: boolean }> } } };
      void target;
      return (root.__gnumarus?.engine?.getAssistants() ?? []).map((entry) => ({ id: entry.id, solo: entry.solo }));
    }, soloId);
  // Baseline without solo: a dot 1px below the top ruler snaps onto it.
  await runAction(page, "tool-brush");
  await paintDot(page, "#ff0000", 20, 21);
  expect(await readPixel(page, 20, 20)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 20, 21)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  // Solo the bottom ruler via its ★ button (second assistant row).
  await selectTool(page, "Assistants");
  const rows = page.locator('gnumarus-shell [data-testid="assistant-row"]');
  await expect(rows).toHaveCount(2);
  await rows.nth(1).getByRole("button", { name: /Solo snap/ }).click();
  expect(await soloOf(null)).toEqual([
    { id: ids[0], solo: false },
    { id: ids[1], solo: true },
  ]);
  // The top ruler no longer snaps: the dot stays free 1px below it.
  await runAction(page, "tool-brush");
  await paintDot(page, "#00ff00", 32, 21);
  expect(await readPixel(page, 32, 21)).toEqual({ r: 0, g: 255, b: 0, a: 255 });
  expect(await readPixel(page, 32, 20)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  // The solo ruler still snaps.
  await paintDot(page, "#00ff00", 44, 41);
  expect(await readPixel(page, 44, 40)).toEqual({ r: 0, g: 255, b: 0, a: 255 });
  expect(await readPixel(page, 44, 41)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  // Solo is exclusive: soloing the top moves it (bottom releases).
  await selectTool(page, "Assistants");
  await rows.nth(0).getByRole("button", { name: /Solo snap/ }).click();
  expect(await soloOf(null)).toEqual([
    { id: ids[0], solo: true },
    { id: ids[1], solo: false },
  ]);
  // Releasing solo restores normal magnet behavior.
  await rows.nth(0).getByRole("button", { name: /Release solo/ }).click();
  expect(await soloOf(null)).toEqual([
    { id: ids[0], solo: false },
    { id: ids[1], solo: false },
  ]);
  await runAction(page, "tool-brush");
  await paintDot(page, "#0000ff", 50, 21);
  expect(await readPixel(page, 50, 20)).toEqual({ r: 0, g: 0, b: 255, a: 255 });
  expect(await readPixel(page, 50, 21)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("solo with snapping off snaps nowhere @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await dragRect(page, 12, 20, 52, 20);
  await dragRect(page, 12, 40, 52, 40);
  const rows = page.locator('gnumarus-shell [data-testid="assistant-row"]');
  await expect(rows).toHaveCount(2);
  // Solo the bottom ruler, then disable its own snapping (🧲 -> ⭕).
  await rows.nth(1).getByRole("button", { name: /Solo snap/ }).click();
  await rows.nth(1).getByRole("button", { name: /Disable snapping/ }).click();
  await runAction(page, "tool-brush");
  // Near the solo ruler: free (its own snap is off).
  await paintDot(page, "#ff0000", 32, 41);
  expect(await readPixel(page, 32, 41)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 32, 40)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  // Near the other ruler: also free (solo blocks it).
  await paintDot(page, "#ff0000", 40, 21);
  expect(await readPixel(page, 40, 21)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 40, 20)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("solo survives save and reopen @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await selectTool(page, "Assistants");
  await dragRect(page, 12, 20, 52, 20);
  await dragRect(page, 12, 40, 52, 40);
  const rows = page.locator('gnumarus-shell [data-testid="assistant-row"]');
  await rows.nth(1).getByRole("button", { name: /Solo snap/ }).click();
  const project = await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  const saved = await project.writtenProject();
  expect(saved).not.toBeNull();
  const meta = JSON.parse(saved as string) as { assistants?: Array<{ solo?: boolean }> };
  expect(meta.assistants?.map((entry) => entry.solo === true)).toEqual([false, true]);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
  const solos = await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { getAssistants(): Array<{ solo: boolean }> } } };
    return (root.__gnumarus?.engine?.getAssistants() ?? []).map((entry) => entry.solo);
  });
  expect(solos).toEqual([false, true]);
});

test("ruler traps strokes inside the segment tips @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await dragRect(page, 12, 32, 52, 32);
  // Tight magnet so the 8px overrun only snaps via the tip clamp.
  await setAssistantSnapDistance(page, 12);
  await runAction(page, "tool-brush");
  // Past the right tip along the axis: paint stays trapped at x=52.
  await setBrushColor(page, "#ff0000");
  await dragRect(page, 40, 32, 60, 32);
  expect(await readPixel(page, 52, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 60, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  // Past the left tip the other way: trapped at x=12.
  await dragRect(page, 24, 32, 4, 32);
  expect(await readPixel(page, 12, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 4, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("ruler keeps the magnet for perpendicular distance @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await dragRect(page, 12, 32, 52, 32);
  // Tight magnet for the distance premise below (threshold 1.5px at zoom 8).
  await setAssistantSnapDistance(page, 12);
  await runAction(page, "tool-brush");
  // 4px above the middle (inside the segment span): too far for the 12px
  // magnet at zoom 8 (1.5px), so the dot stays free.
  await paintDot(page, "#ff0000", 32, 36);
  expect(await readPixel(page, 32, 36)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("default snap distance reaches far guides and stays configurable @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await selectTool(page, "Assistants");
  await dragRect(page, 12, 32, 52, 32);
  // Default is 200px: 19px below the ruler still snaps (threshold 25px at zoom 8).
  await expect(page.locator('gnumarus-shell [data-testid="tool-options"] input#assistantSnapDistance')).toHaveValue("200");
  await runAction(page, "tool-brush");
  await paintDot(page, "#ff0000", 32, 51);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 32, 51)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  // Narrowing to 12px frees the same dot live (no reload needed).
  await setAssistantSnapDistance(page, 12);
  await runAction(page, "tool-brush");
  await paintDot(page, "#00ff00", 40, 51);
  expect(await readPixel(page, 40, 51)).toEqual({ r: 0, g: 255, b: 0, a: 255 });
  expect(await readPixel(page, 40, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("new assistants are named after their kind @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await selectTool(page, "Assistants");
  await page.locator('gnumarus-shell [data-testid="tool-options"] select#assistantKind').selectOption("ruler");
  await dragRect(page, 12, 20, 52, 20);
  await dragRect(page, 12, 40, 52, 40);
  await page.locator('gnumarus-shell [data-testid="tool-options"] select#assistantKind').selectOption("ellipse");
  await createEllipseAssistant(page, 12, 50, 28, 50, 20, 58);
  const names = await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { getAssistants(): Array<{ name: string }> } } };
    return (root.__gnumarus?.engine?.getAssistants() ?? []).map((entry) => entry.name);
  });
  expect(names).toEqual(["Ruler 1", "Ruler 2", "Ellipse 1"]);
});

test("assistant guide dropdown follows the requested order @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await selectTool(page, "Assistants");
  const values = await page.locator('gnumarus-shell [data-testid="tool-options"] select#assistantKind option').evaluateAll((options) =>
    options.map((option) => (option as HTMLOptionElement).value),
  );
  expect(values).toEqual([
    "spline",
    "ruler",
    "infinite-ruler",
    "parallel-ruler",
    "ellipse",
    "concentric-ellipse",
    "perspective-ellipse",
    "vanishing-point",
    "two-point",
    "perspective",
    "fisheye-point",
  ]);
});
