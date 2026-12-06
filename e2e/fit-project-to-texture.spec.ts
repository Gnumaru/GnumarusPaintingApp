import { expect, test } from "@playwright/test";
import { loadBlankProject, paintLayerRect, readPixel, runPaletteAction } from "./e2e-helpers";

async function projectSize(page: import("@playwright/test").Page): Promise<{ width: number; height: number }> {
  return page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getProjectSize(): { width: number; height: number } } };
    };
    return root.__gnumarus?.engine?.getProjectSize() ?? { width: -1, height: -1 };
  });
}

async function runAction(page: import("@playwright/test").Page, id: string): Promise<boolean> {
  return page.evaluate((actionId: string) => {
    const root = window as unknown as { __gnumarus?: { shell?: { runAction(actionId: string): boolean } } };
    return root.__gnumarus?.shell?.runAction(actionId) ?? false;
  }, id);
}

async function currentTextureSize(page: import("@playwright/test").Page): Promise<{ width: number; height: number } | null> {
  return page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          getActiveLayerId(): string;
          getCurrentFrame(): number;
          getCellTextureId(layerId: string, frame: number): string | null;
          exportTextures(): Array<{ id: string; width: number; height: number }>;
        };
      };
    };
    const engine = root.__gnumarus?.engine;
    if (engine === undefined) {
      return null;
    }
    const textureId = engine.getCellTextureId(engine.getActiveLayerId(), engine.getCurrentFrame());
    if (textureId === null) {
      return null;
    }
    const found = engine.exportTextures().find((entry) => entry.id === textureId) ?? null;
    return found === null ? null : { width: found.width, height: found.height };
  });
}

test("fit project to current texture resizes canvas with undo @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  expect(await projectSize(page)).toEqual({ width: 64, height: 64 });
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  expect(await runAction(page, "expand-cell-right")).toBe(true);
  const tex = await currentTextureSize(page);
  expect(tex).not.toBeNull();
  expect(tex?.width).toBeGreaterThan(64);
  expect(tex?.height).toBe(64);
  // Palette path proves the action is discoverable by name.
  await runPaletteAction(page, "Fit Project to Current Texture");
  expect(await projectSize(page)).toEqual({ width: tex?.width ?? -1, height: 64 });
  // No texture pixel changed: painted red stays, padded columns stay clear.
  expect(await readPixel(page, 63, 0)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect((await readPixel(page, (tex?.width ?? 65) - 1, 0))?.a).toBe(0);
  await page.keyboard.press("Control+z");
  expect(await projectSize(page)).toEqual({ width: 64, height: 64 });
  await page.keyboard.press("Control+y");
  expect(await projectSize(page)).toEqual({ width: tex?.width ?? -1, height: 64 });
});

test("fit project to current texture is a no-op without a usable texture @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  // Materialized texture already matches the canvas: unchanged.
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  expect(await runAction(page, "fit-project-to-current-texture")).toBe(true);
  expect(await projectSize(page)).toEqual({ width: 64, height: 64 });
  // A fresh layer cell has no texture: outside, canvas untouched.
  expect(await runAction(page, "insert-layer-above")).toBe(true);
  expect(await runAction(page, "fit-project-to-current-texture")).toBe(true);
  expect(await projectSize(page)).toEqual({ width: 64, height: 64 });
});
