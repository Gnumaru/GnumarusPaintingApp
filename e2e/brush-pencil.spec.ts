import { expect, test, type Page } from "@playwright/test";
import {
  blurActiveElement,
  canvasCenter,
  loadBlankProject,
  paintedPixelCount,
  penDot,
  stubPenPointerCapture,
} from "./e2e-helpers";

interface PencilPixel {
  x: number;
  y: number;
  a: number;
}

async function paintedPencilPixels(page: Page): Promise<PencilPixel[]> {
  return page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: { readPixel(x: number, y: number): { r: number; g: number; b: number; a: number } | null };
      };
    };
    const engine = root.__gnumarus?.engine;
    if (engine === undefined) {
      return [];
    }
    const out: Array<{ x: number; y: number; a: number }> = [];
    for (let y = 0; y < 64; y += 1) {
      for (let x = 0; x < 64; x += 1) {
        const pixel = engine.readPixel(x, y);
        if (pixel !== null && pixel.a > 0) {
          out.push({ x, y, a: pixel.a });
        }
      }
    }
    return out;
  });
}

async function waitForPencilTips(page: Page, requireDual = true): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate((wantDual: boolean) => {
          const root = window as unknown as {
            __gnumarus?: {
              engine?: {
                getPaintTipImage(): { width: number; height: number } | null;
                getPaintDualTip(): { tip: { width: number; height: number } } | null;
              };
              shell?: { paintTipName: string; paintDualName: string };
            };
          };
          const tip = root.__gnumarus?.engine?.getPaintTipImage() ?? null;
          const dual = root.__gnumarus?.engine?.getPaintDualTip() ?? null;
          return {
            tipWidth: tip?.width ?? 0,
            tipHeight: tip?.height ?? 0,
            tipName: root.__gnumarus?.shell?.paintTipName ?? "",
            dualWidth: dual?.tip.width ?? 0,
            dualHeight: dual?.tip.height ?? 0,
            dualName: root.__gnumarus?.shell?.paintDualName ?? "",
            dualReady: wantDual ? dual !== null : true,
          };
        }, requireDual),
      { timeout: 15000 },
    )
    .toEqual({
      tipWidth: 128,
      tipHeight: 128,
      tipName: "PencilTextureA128q100.jxl (128x128)",
      dualWidth: requireDual ? 128 : 0,
      dualHeight: requireDual ? 128 : 0,
      dualName: requireDual ? "CircleMask128.jxl (128x128)" : "",
      dualReady: true,
    });
}

test("Pencil preset applies bundled textures with fixed size and Krita-like pencil parameters @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const options = page.locator('gnumarus-shell [aria-label="Brush options"]');
  await expect(options.locator('select#brushPreset option[value="Pencil"]')).toHaveCount(1);
  await options.locator("select#brushPreset").selectOption("Pencil");
  await expect(page.locator("gnumarus-shell")).toContainText("Preset: Pencil");
  await expect(options.locator("input#brushSize")).toHaveValue("4");
  await expect(options.locator("input#brushSizeMin")).toHaveValue("4");
  await expect(options.locator("select#pressureResponse")).toHaveValue("opacity");
  await expect(options.locator("select#pressureAlphaCurve")).toHaveValue("soft");
  await expect(options.locator("select#brushTipKind")).toHaveValue("image");
  await expect(options.locator("input#brushSpacing")).toHaveValue("20");
  await expect(options.locator("input#brushFlow")).toHaveValue("40");
  await expect(options.locator("select#tipAngleMode")).toHaveValue("direction");
  await expect(options.locator("input#paintDualStrength")).toHaveValue("100");
  await expect(options.locator("input#paintDualScale")).toHaveValue("100");
  await waitForPencilTips(page);
  await expect(options).toContainText("PencilTextureA128q100.jxl (128x128)");
  await expect(options).toContainText("CircleMask128.jxl (128x128)");

  const textureInfo = await page.evaluate(async () => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          getPaintTipImage(): { width: number; height: number; alpha: Uint8Array } | null;
          getPaintDualTip(): {
            tip: { width: number; height: number; alpha: Uint8Array };
            scale: number;
            strength: number;
          } | null;
        };
        shell?: { exportBrushPresetJson(name: string): string | null };
      };
    };
    const moduleUrl = "/src/canvas/GnumarusBuiltInBrushTips.ts";
    const loader = (await import(/* @vite-ignore */ moduleUrl)) as {
      loadGnumarusBuiltInBrushTips(): Promise<
        Record<string, { width: number; height: number; alpha: Uint8Array }>
      >;
    };
    const tips = await loader.loadGnumarusBuiltInBrushTips();
    const tip = root.__gnumarus?.engine?.getPaintTipImage() ?? null;
    const dual = root.__gnumarus?.engine?.getPaintDualTip() ?? null;
    const sum = (values: Uint8Array): number => {
      let total = 0;
      for (let index = 0; index < values.length; index += 1) {
        total += values[index] ?? 0;
      }
      return total;
    };
    const tipAlpha = tip?.alpha ?? new Uint8Array();
    const dualAlpha = dual?.tip.alpha ?? new Uint8Array();
    const exported = root.__gnumarus?.shell?.exportBrushPresetJson("Pencil") ?? "";
    return {
      tipWidth: tip?.width ?? 0,
      tipHeight: tip?.height ?? 0,
      tipSum: sum(tipAlpha),
      loadedTipSum: sum(tips["pencil-texture"]?.alpha ?? new Uint8Array()),
      tipMin: tipAlpha.length === 0 ? 0 : Math.min(...Array.from(tipAlpha)),
      tipMax: tipAlpha.length === 0 ? 0 : Math.max(...Array.from(tipAlpha)),
      dualWidth: dual?.tip.width ?? 0,
      dualHeight: dual?.tip.height ?? 0,
      dualSum: sum(dualAlpha),
      loadedDualSum: sum(tips["circle-mask"]?.alpha ?? new Uint8Array()),
      dualCenter: dualAlpha[64 * 128 + 64] ?? 0,
      dualCorner: dualAlpha[0] ?? 0,
      dualScale: dual?.scale ?? 0,
      dualStrength: dual?.strength ?? 0,
      exportedHasTip: exported.includes('"brushTipTexture": "pencil-texture"'),
      exportedHasDual: exported.includes('"dualTipTexture": "circle-mask"'),
    };
  });
  expect(textureInfo.tipWidth).toBe(128);
  expect(textureInfo.tipHeight).toBe(128);
  expect(textureInfo.tipSum).toBeGreaterThan(0);
  expect(textureInfo.tipSum).toBe(textureInfo.loadedTipSum);
  expect(textureInfo.tipMin).toBeLessThan(textureInfo.tipMax);
  expect(textureInfo.dualWidth).toBe(128);
  expect(textureInfo.dualHeight).toBe(128);
  expect(textureInfo.dualSum).toBeGreaterThan(0);
  expect(textureInfo.dualSum).toBe(textureInfo.loadedDualSum);
  expect(textureInfo.dualCenter).toBe(255);
  expect(textureInfo.dualCorner).toBe(0);
  expect(textureInfo.dualScale).toBe(1);
  expect(textureInfo.dualStrength).toBe(1);
  expect(textureInfo.exportedHasTip).toBe(true);
  expect(textureInfo.exportedHasDual).toBe(true);
});

test("Pencil paints textured circular dabs with pressure opacity and reset restores bundled tips @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const options = page.locator('gnumarus-shell [aria-label="Brush options"]');
  await options.locator("select#brushPreset").selectOption("Pencil");
  await waitForPencilTips(page);
  await stubPenPointerCapture(page);
  const center = await canvasCenter(page);

  await penDot(page, center.x, center.y, 1);
  await expect.poll(() => paintedPencilPixels(page).then((pixels) => pixels.length)).toBeGreaterThan(0);
  const fullPressurePixels = await paintedPencilPixels(page);
  // The 4px square image tip is masked by the circular secondary texture,
  // so the dab spans at most a 4x4 footprint but leaves the corners empty.
  expect(fullPressurePixels.length).toBeLessThan(16);
  const xs = fullPressurePixels.map((pixel) => pixel.x);
  const ys = fullPressurePixels.map((pixel) => pixel.y);
  expect(Math.max(...xs) - Math.min(...xs)).toBeLessThanOrEqual(3);
  expect(Math.max(...ys) - Math.min(...ys)).toBeLessThanOrEqual(3);
  const fullMaxAlpha = Math.max(...fullPressurePixels.map((pixel) => pixel.a));
  expect(fullMaxAlpha).toBeGreaterThan(0);
  expect(fullMaxAlpha).toBeLessThan(255);

  await blurActiveElement(page);
  await page.keyboard.press("Control+z");
  await expect.poll(() => paintedPixelCount(page)).toBe(0);
  await penDot(page, center.x, center.y, 0.25);
  await expect.poll(() => paintedPencilPixels(page).then((pixels) => pixels.length)).toBeGreaterThan(0);
  const lowPressurePixels = await paintedPencilPixels(page);
  const lowMaxAlpha = Math.max(...lowPressurePixels.map((pixel) => pixel.a));
  expect(lowMaxAlpha).toBeGreaterThan(0);
  expect(lowMaxAlpha).toBeLessThan(fullMaxAlpha);

  // Switching away and back remembers the tweaked preset including its
  // bundled texture references; Reset restores the pencil definition.
  await options.locator("input#brushSize").fill("9");
  await expect(options.locator("input#brushSize")).toHaveValue("9");
  await options.locator("select#brushPreset").selectOption("Chalk");
  await expect(page.locator("gnumarus-shell")).toContainText("Preset: Chalk");
  await options.locator("select#brushPreset").selectOption("Pencil");
  await expect(options.locator("input#brushSize")).toHaveValue("9");
  await waitForPencilTips(page);
  await options.locator('[data-testid="brush-reset"]').click();
  await expect(page.locator("gnumarus-shell")).toContainText("Preset: Pencil");
  await expect(options.locator("input#brushSize")).toHaveValue("4");
  await expect(options.locator("input#brushSizeMin")).toHaveValue("4");
  await waitForPencilTips(page);
});
