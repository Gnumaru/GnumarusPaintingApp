import { expect, test } from "@playwright/test";
import { getGrid, loadBlankProject } from "./e2e-helpers";

async function openBackgroundWindow(page: import("@playwright/test").Page): Promise<import("@playwright/test").Locator> {
  await page.locator('gnumarus-shell [data-testid="background-button"]').click();
  const bgWindow = page.locator('gnumarus-shell [data-testid="background-window"]');
  await expect(bgWindow).toBeVisible();
  return bgWindow;
}

test("background button opens a draggable window and closes it @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const bgWindow = await openBackgroundWindow(page);
  await expect(bgWindow).toContainText("Background");
  // Opens already tall/wide enough for its rows: no scrollbar needed.
  const overflow = await bgWindow.evaluate((element) => ({
    scrollHeight: (element as HTMLElement).scrollHeight,
    clientHeight: (element as HTMLElement).clientHeight,
    scrollWidth: (element as HTMLElement).scrollWidth,
    clientWidth: (element as HTMLElement).clientWidth,
  }));
  expect(overflow.scrollHeight).toBeLessThanOrEqual(overflow.clientHeight);
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);
  const box = await bgWindow.boundingBox();
  expect(box).not.toBeNull();
  const header = bgWindow.locator(".preview-header");
  const headerBox = await header.boundingBox();
  if (headerBox === null) {
    throw new Error("background window header has no bounding box");
  }
  await page.mouse.move(headerBox.x + headerBox.width / 2, headerBox.y + headerBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(headerBox.x + headerBox.width / 2 + 60, headerBox.y + headerBox.height / 2 + 40, { steps: 5 });
  await page.mouse.up();
  const moved = await bgWindow.boundingBox();
  expect(moved?.x).toBeGreaterThan((box?.x ?? 0) + 30);
  // A user resize survives dragging: re-renders only touch the outer
  // positioning anchor, never the inner window dimensions.
  await bgWindow.evaluate((element) => {
    (element as HTMLElement).style.width = "420px";
    (element as HTMLElement).style.height = "360px";
  });
  const resized = await bgWindow.boundingBox();
  expect(resized?.width).toBeCloseTo(422, -1);
  const headerBox2 = await header.boundingBox();
  if (headerBox2 === null) {
    throw new Error("background window header lost its bounding box");
  }
  await page.mouse.move(headerBox2.x + headerBox2.width / 2, headerBox2.y + headerBox2.height / 2);
  await page.mouse.down();
  await page.mouse.move(headerBox2.x + headerBox2.width / 2 + 40, headerBox2.y + headerBox2.height / 2 + 30, { steps: 5 });
  await page.mouse.up();
  const kept = await bgWindow.boundingBox();
  expect(kept?.width).toBeCloseTo(422, -1);
  expect(kept?.height).toBeCloseTo(362, -1);
  await bgWindow.getByRole("button", { name: "Close", exact: true }).click();
  await expect(bgWindow).toBeHidden();
});

test("background window edits match Edit > Settings @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const bgWindow = await openBackgroundWindow(page);
  // Background mode flips both dialogs (shared state).
  await bgWindow.locator("select#backgroundModeBg").selectOption("solid");
  await expect(page.locator('gnumarus-shell dialog#settingsDialog select#backgroundMode')).toHaveValue("solid");
  await bgWindow.locator("select#backgroundModeBg").selectOption("paper");
  await expect(page.locator('gnumarus-shell dialog#settingsDialog select#backgroundMode')).toHaveValue("paper");
  await bgWindow.locator("select#backgroundPaperBg").selectOption("b");
  await expect(page.locator('gnumarus-shell dialog#settingsDialog select#backgroundPaper')).toHaveValue("b");
  await bgWindow.locator("select#backgroundModeBg").selectOption("checkerboard");
  // Checker width applies live to the engine.
  await bgWindow.locator("input#checkerSizeXBg").fill("32");
  await expect(page.locator("gnumarus-shell")).toContainText("32");
  // Grid rows drive the same engine state as the settings dialog.
  await bgWindow.locator("input#gridOpacityBg").fill("50");
  expect((await getGrid(page)).opacityPercent).toBe(50);
  await bgWindow.locator("input#gridMinZoomBg").fill("400");
  expect((await getGrid(page)).minZoom).toBeCloseTo(4, 5);
  const persisted = await page.evaluate(() => window.localStorage.getItem("gnumarus.settings.grid.v1"));
  expect(persisted).toContain("50");
  // Solid color picker writes through the shared hook.
  await bgWindow.locator("select#backgroundModeBg").selectOption("solid");
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setBackgroundColor(hex: string): void } } };
    root.__gnumarus?.shell?.setBackgroundColor("#112233");
  });
  await expect(page.locator("gnumarus-shell")).toContainText("#112233");
});

test("out of canvas color picker lives before background mode and persists @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const bgWindow = await openBackgroundWindow(page);
  const picker = bgWindow.locator("gnumarus-color-picker#outOfCanvasColorBg");
  await expect(picker).toBeVisible();
  await expect(picker).toHaveJSProperty("value", "#333333");
  const settingsPicker = page.locator(
    'gnumarus-shell dialog#settingsDialog gnumarus-color-picker#outOfCanvasColor',
  );
  await expect(settingsPicker).toHaveCount(1);
  await expect(settingsPicker).toHaveJSProperty("value", "#333333");
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setOutOfCanvasColor(hex: string): void } } };
    root.__gnumarus?.shell?.setOutOfCanvasColor("#112233");
  });
  await expect(picker).toHaveJSProperty("value", "#112233");
  const persisted = await page.evaluate(() => window.localStorage.getItem("gnumarus.settings.background.v1"));
  expect(persisted).toContain("#112233");
  const engineColor = await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { getOutOfCanvasColor(): string } } };
    return root.__gnumarus?.engine?.getOutOfCanvasColor() ?? null;
  });
  expect(engineColor).toBe("#112233");
  const hostColor = await page.evaluate(() => {
    const host = document.querySelector("gnumarus-shell")?.shadowRoot?.querySelector("#canvasHost") as HTMLElement | null;
    return host === null ? null : getComputedStyle(host).backgroundColor;
  });
  expect(hostColor).toBe("rgb(17, 34, 51)");
  await bgWindow.locator('button[aria-label="Reset out of canvas color to default"]').click();
  await expect(picker).toHaveJSProperty("value", "#333333");
});
