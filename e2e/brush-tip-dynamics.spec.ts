import { expect, test } from "@playwright/test";
import { clickLayerPoint, loadBlankProject, paintCenter, paintedPixelCount, readPixel, setBrushColor, setPaintDynamics, setPaintTip } from "./e2e-helpers";

interface TipDynamics {
  scatter: number;
  bothAxes: boolean;
  count: number;
  countJitter: number;
  angleJitter: number;
  sizeJitter: number;
  sizeMin: number;
  hueJitter: number;
  satJitter: number;
  brightJitter: number;
}

async function setTipDynamics(page: import("@playwright/test").Page, values: TipDynamics): Promise<void> {
  await page.evaluate((v: TipDynamics) => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          setPaintScatter(amount: number): boolean;
          setPaintScatterBothAxes(enabled: boolean): boolean;
          setPaintCount(count: number): boolean;
          setPaintCountJitter(amount: number): boolean;
          setPaintAngleJitter(amount: number): boolean;
          setPaintSizeJitter(jitter: number, minimum: number): boolean;
          setPaintColorJitter(hue: number, saturation: number, brightness: number): boolean;
        };
      };
    };
    const engine = root.__gnumarus?.engine;
    engine?.setPaintScatter(v.scatter);
    engine?.setPaintScatterBothAxes(v.bothAxes);
    engine?.setPaintCount(v.count);
    engine?.setPaintCountJitter(v.countJitter);
    engine?.setPaintAngleJitter(v.angleJitter);
    engine?.setPaintSizeJitter(v.sizeJitter, v.sizeMin);
    engine?.setPaintColorJitter(v.hueJitter, v.satJitter, v.brightJitter);
  }, values);
}

async function textureHash(page: import("@playwright/test").Page): Promise<number> {
  return page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { exportTextures(): Array<{ buffer: Uint8ClampedArray }> } };
    };
    const buffer = root.__gnumarus?.engine?.exportTextures()[0]?.buffer;
    if (buffer === undefined) {
      return 0;
    }
    let hash = 0x811c9dc5;
    for (let index = 0; index < buffer.length; index += 1) {
      hash ^= buffer[index] ?? 0;
      hash = Math.imul(hash, 0x01000193);
    }
    return hash >>> 0;
  });
}

const ACTIVE: TipDynamics = {
  scatter: 1.5,
  bothAxes: false,
  count: 3,
  countJitter: 0.5,
  angleJitter: 0.5,
  sizeJitter: 0.5,
  sizeMin: 0.5,
  hueJitter: 0.5,
  satJitter: 0,
  brightJitter: 0,
};

test("scattered multi-dab strokes replay deterministically @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await setPaintTip(page, "soft", 16, 100, 15);
  await setTipDynamics(page, ACTIVE);
  await paintCenter(page);
  const first = await textureHash(page);
  expect(await paintedPixelCount(page)).toBeGreaterThan(0);
  await page.keyboard.press("Control+z");
  expect(await paintedPixelCount(page)).toBe(0);
  await paintCenter(page);
  expect(await textureHash(page)).toBe(first);
});

test("scatter and count spread paint beyond a single dab @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await setPaintTip(page, "soft", 16, 100, 15);
  await paintCenter(page);
  const single = await paintedPixelCount(page);
  expect(single).toBeGreaterThan(0);
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await setPaintTip(page, "soft", 16, 100, 15);
  await setTipDynamics(page, { ...ACTIVE, hueJitter: 0 });
  await paintCenter(page);
  expect(await paintedPixelCount(page)).toBeGreaterThan(single);
});

test("count builds up translucent dabs on the same spot @recent", async ({ page }) => {  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await setPaintTip(page, "soft", 16, 100, 15);
  await setPaintDynamics(page, 20, 0, 0, 8);
  // Stacking counted dabs is deliberate buildup: opt into Accumulate because
  // the default Soft Round is a wash preset.
  await page.locator("gnumarus-shell input#accumulate").check();
  await paintCenter(page);
  const single = await readPixel(page, 32, 32);
  expect(single).not.toBeNull();
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await setPaintTip(page, "soft", 16, 100, 15);
  await setPaintDynamics(page, 20, 0, 0, 8);
  await page.locator("gnumarus-shell input#accumulate").check();
  await setTipDynamics(page, { ...ACTIVE, scatter: 0, count: 6, countJitter: 0, hueJitter: 0 });
  await paintCenter(page);
  const stacked = await readPixel(page, 32, 32);
  expect(stacked).not.toBeNull();
  expect((stacked?.a ?? 0)).toBeGreaterThan((single?.a ?? 0));
});

test("pixel tips scatter and replay deterministically @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await setTipDynamics(page, { ...ACTIVE, hueJitter: 0, sizeJitter: 0 });
  await clickLayerPoint(page, 32, 32);
  const spread = await paintedPixelCount(page);
  expect(spread).toBeGreaterThan(1);
  const first = await textureHash(page);
  await page.keyboard.press("Control+z");
  expect(await paintedPixelCount(page)).toBe(0);
  await clickLayerPoint(page, 32, 32);
  expect(await textureHash(page)).toBe(first);
});

async function engineDynamics(page: import("@playwright/test").Page): Promise<Record<string, number | string | boolean>> {
  return page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          getPaintScatter(): number;
          getPaintCount(): number;
          getTipAngleMode(): string;
          getTipFixedAngle(): number;
          getPaintRoundness(): number;
          getPaintHueJitter(): number;
        };
      };
    };
    const engine = root.__gnumarus?.engine;
    return {
      scatter: engine?.getPaintScatter() ?? -1,
      count: engine?.getPaintCount() ?? -1,
      angleMode: engine?.getTipAngleMode() ?? "?",
      fixedAngle: engine?.getTipFixedAngle() ?? -1,
      roundness: engine?.getPaintRoundness() ?? -1,
      hue: engine?.getPaintHueJitter() ?? -1,
    };
  });
}

test("tool options edit scatter and spread paint @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await setPaintTip(page, "soft", 16, 100, 15);
  await paintCenter(page);
  const single = await paintedPixelCount(page);
  expect(single).toBeGreaterThan(0);
  const bar = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await bar.locator("input#paintScatter").fill("150");
  await bar.locator("input#paintCount").fill("4");
  expect((await engineDynamics(page)).scatter).toBe(1.5);
  expect((await engineDynamics(page)).count).toBe(4);
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await setPaintTip(page, "soft", 16, 100, 15);
  await paintCenter(page);
  expect(await paintedPixelCount(page)).toBeGreaterThan(single);
});

test("tool options edit rotation mode, fixed angle and color jitter @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const bar = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await bar.locator("select#tipAngleMode").selectOption("fixed");
  await bar.locator("input#tipFixedAngle").fill("45");
  await bar.locator("input#paintHueJitter").fill("50");
  const state = await engineDynamics(page);
  expect(state.angleMode).toBe("fixed");
  expect(state.fixedAngle).toBe(45);
  expect(state.hue).toBe(0.5);
});

test("reset restores identity dynamics in the inputs and the engine @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const bar = page.locator('gnumarus-shell [data-testid="tool-options"]');
  await bar.locator("input#paintScatter").fill("200");
  await bar.locator("input#paintCount").fill("6");
  await bar.locator("input#paintRoundness").fill("50");
  expect((await engineDynamics(page)).scatter).toBe(2);
  await bar.locator('[data-testid="brush-reset"]').click();
  const state = await engineDynamics(page);
  expect(state.scatter).toBe(0);
  expect(state.count).toBe(1);
  expect(state.roundness).toBe(1);
  await expect(bar.locator("input#paintScatter")).toHaveValue("0");
  await expect(bar.locator("input#paintCount")).toHaveValue("1");
  await expect(bar.locator("input#paintRoundness")).toHaveValue("100");
});
