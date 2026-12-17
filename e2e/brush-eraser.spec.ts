import { expect, test } from "@playwright/test";
import { blurActiveElement, loadBlankProject } from "./e2e-helpers";

async function brushMetrics(page: import("@playwright/test").Page): Promise<{
  shellSize: number;
  shellMin: number;
  engineSize: number;
  engineMin: number;
  blend: string;
}> {
  return page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        shell?: { brushSize: number; brushSizeMin: number };
        engine?: { getBrushSize(): number; getBrushSizeMin(): number; getBlendMode(): string };
      };
    };
    return {
      shellSize: root.__gnumarus?.shell?.brushSize ?? -1,
      shellMin: root.__gnumarus?.shell?.brushSizeMin ?? -1,
      engineSize: root.__gnumarus?.engine?.getBrushSize() ?? -1,
      engineMin: root.__gnumarus?.engine?.getBrushSizeMin() ?? -1,
      blend: root.__gnumarus?.engine?.getBlendMode() ?? "missing",
    };
  });
}

async function statusTool(page: import("@playwright/test").Page): Promise<string | null> {
  return page.evaluate(() => {
    const bar = document.querySelector("gnumarus-shell")?.shadowRoot?.querySelector(".statusbar");
    return bar?.querySelector("span")?.textContent?.trim() ?? null;
  });
}

async function eraserBadgeDisplay(page: import("@playwright/test").Page): Promise<string | null> {
  return page.evaluate(() => {
    const badge = document
      .querySelector("gnumarus-shell")
      ?.shadowRoot?.querySelector('[data-testid="brush-eraser-badge"]') as HTMLElement | null;
    return badge?.style.display ?? null;
  });
}

test("status bar reads eraser while the brush uses eraser blend", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  expect(await statusTool(page)).toBe("brush");
  await page.keyboard.press("e");
  expect(await statusTool(page)).toBe("eraser");
  await page.keyboard.press("e");
  expect(await statusTool(page)).toBe("brush");
});

test("brush size and min size keep separate eraser and non-eraser memory @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const fillSize = async (size: string, min?: string): Promise<void> => {
    await page.locator("gnumarus-shell input#brushSize").fill(size);
    if (min !== undefined) {
      await page.locator("gnumarus-shell input#brushSizeMin").fill(min);
    }
    await blurActiveElement(page);
  };
  const metrics = (): Promise<{
    shellSize: number;
    shellMin: number;
    engineSize: number;
    engineMin: number;
    blend: string;
  }> => brushMetrics(page);

  await fillSize("10", "2");
  expect(await metrics()).toEqual({ shellSize: 10, shellMin: 2, engineSize: 10, engineMin: 2, blend: "normal" });

  await page.keyboard.press("e");
  await expect(page.locator("gnumarus-shell")).toContainText("Blend mode: Eraser");
  expect(await metrics()).toEqual({ shellSize: 1, shellMin: 1, engineSize: 1, engineMin: 1, blend: "eraser" });
  await fillSize("30", "5");
  expect(await metrics()).toEqual({ shellSize: 30, shellMin: 5, engineSize: 30, engineMin: 5, blend: "eraser" });

  await page.keyboard.press("e");
  await expect(page.locator("gnumarus-shell")).toContainText("Blend mode: Normal");
  expect(await metrics()).toEqual({ shellSize: 10, shellMin: 2, engineSize: 10, engineMin: 2, blend: "normal" });
  await expect(page.locator("gnumarus-shell input#brushSize")).toHaveValue("10");
  await expect(page.locator("gnumarus-shell input#brushSizeMin")).toHaveValue("2");

  // All non-eraser blend modes share one memory slot.
  await page.locator("gnumarus-shell select#blendMode").selectOption("copy");
  expect(await metrics()).toEqual({ shellSize: 10, shellMin: 2, engineSize: 10, engineMin: 2, blend: "copy" });
  await fillSize("20", "4");
  await page.keyboard.press("e");
  expect(await metrics()).toEqual({ shellSize: 30, shellMin: 5, engineSize: 30, engineMin: 5, blend: "eraser" });
  await page.keyboard.press("e");
  expect(await metrics()).toEqual({ shellSize: 20, shellMin: 4, engineSize: 20, engineMin: 4, blend: "copy" });
  await page.locator("gnumarus-shell select#blendMode").selectOption("normal");
  expect(await metrics()).toEqual({ shellSize: 20, shellMin: 4, engineSize: 20, engineMin: 4, blend: "normal" });

  // Applying an eraser preset updates the eraser slot without losing the
  // non-eraser slot; toggling E restores each side in turn.
  await page
    .locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset')
    .selectOption("Eraser Hard");
  expect(await metrics()).toEqual({ shellSize: 32, shellMin: 8, engineSize: 32, engineMin: 8, blend: "eraser" });
  await page.keyboard.press("e");
  expect(await metrics()).toEqual({ shellSize: 20, shellMin: 4, engineSize: 20, engineMin: 4, blend: "normal" });
  await page.keyboard.press("e");
  expect(await metrics()).toEqual({ shellSize: 32, shellMin: 8, engineSize: 32, engineMin: 8, blend: "eraser" });
});

test("eraser badge rides above the brush preview only in eraser blend", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const canvas = page.locator("gnumarus-shell canvas");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  expect(await eraserBadgeDisplay(page)).toBe("none");
  await page.keyboard.press("e");
  await page.mouse.move(box.x + box.width / 2 + 5, box.y + box.height / 2 + 5);
  expect(await eraserBadgeDisplay(page)).toBe("block");
  await page.keyboard.press("e");
  await page.mouse.move(box.x + box.width / 2 + 10, box.y + box.height / 2 + 10);
  expect(await eraserBadgeDisplay(page)).toBe("none");
});
