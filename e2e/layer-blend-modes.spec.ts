import { expect, test } from "@playwright/test";
import { loadBlankProject, paintCenter, previewRgba, setBrushColor } from "./e2e-helpers";

async function redUnderGreen(page: import("@playwright/test").Page): Promise<void> {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await page.getByRole("button", { name: "Bucket fill" }).click();
  await paintCenter(page);
  await page.keyboard.press("Insert");
  await setBrushColor(page, "#00ff00");
  await page.getByRole("button", { name: "Bucket fill" }).click();
  await paintCenter(page);
  await page.getByRole("button", { name: "Final preview" }).click();
  const preview = page.locator("gnumarus-shell canvas#previewCanvas");
  await expect(preview).toBeVisible();
  await expect.poll(async () => previewRgba(page, 32, 32), { timeout: 10000 }).toEqual([0, 255, 0, 255]);
}

async function viewportDelta(page: import("@playwright/test").Page, x: number, y: number, rgba: number[]): Promise<number | null> {
  const got = await page.evaluate(([px, py]: number[]) => {
    const root = window as unknown as { __gnumarus?: { engine?: { readViewportPixelAt(x: number, y: number): number[] | null } } };
    return root.__gnumarus?.engine?.readViewportPixelAt(px, py) ?? null;
  }, [x, y] as [number, number]);
  if (got === null) {
    return null;
  }
  return Math.max(...rgba.map((want, index) => Math.abs(want - (got[index] ?? 0))));
}

async function expectBlend(page: import("@playwright/test").Page, mode: string, rgba: number[], viewportRgba: number[] | null = rgba): Promise<void> {
  const blend = page.locator('gnumarus-shell [data-layer-id="layer1"] select[aria-label="Blend mode"]');
  await expect(blend).toBeVisible();
  await blend.selectOption(mode);
  await expect.poll(async () => previewRgba(page, 32, 32), { timeout: 10000 }).toEqual(rgba);
  if (viewportRgba !== null) {
    // The GPU composite path must match the CPU preview within rounding.
    await expect.poll(async () => viewportDelta(page, 32, 32, viewportRgba), { timeout: 10000 }).toBeLessThanOrEqual(2);
  }
}

test("layer difference blend subtracts channels absolutely @recent", async ({ page }) => {
  await redUnderGreen(page);
  await expectBlend(page, "difference", [255, 255, 0, 255]);
});

test("layer exclusion blend softens the difference @recent", async ({ page }) => {
  await redUnderGreen(page);
  await expectBlend(page, "exclusion", [255, 255, 0, 255]);
});

test("layer subtract blend removes the top channels @recent", async ({ page }) => {
  await redUnderGreen(page);
  await expectBlend(page, "subtract", [255, 0, 0, 255]);
});

test("layer divide blend clamps zero source channels to white like Krita @recent", async ({ page }) => {
  await redUnderGreen(page);
  // Bottom red / top green: R 255/0 -> white, G 0/255 -> black, B 0/0 -> black.
  await expectBlend(page, "divide", [255, 0, 0, 255]);
});

test("layer color-dodge blend bleaches toward white @recent", async ({ page }) => {
  await redUnderGreen(page);
  await expectBlend(page, "color-dodge", [255, 255, 0, 255]);
});

test("layer color-dodge divides backdrop by inverted source like Krita/CPU @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#808080");
  await page.getByRole("button", { name: "Bucket fill" }).click();
  await paintCenter(page);
  await page.keyboard.press("Insert");
  await setBrushColor(page, "#404040");
  await page.getByRole("button", { name: "Bucket fill" }).click();
  await paintCenter(page);
  await page.getByRole("button", { name: "Final preview" }).click();
  const preview = page.locator("gnumarus-shell canvas#previewCanvas");
  await expect(preview).toBeVisible();
  await expect.poll(async () => previewRgba(page, 32, 32), { timeout: 10000 }).toEqual([64, 64, 64, 255]);
  // 0x80 / (1 - 0x40/0xff) = 128 * 255 / 191 = 171 (old swapped shader gave ~129).
  await expectBlend(page, "color-dodge", [171, 171, 171, 255]);
});

test("layer darken respects partial backdrop alpha without hard alpha edges @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        engine?: {
          loadProject(
            width: number,
            height: number,
            inputs: Array<{
              id: string;
              name: string;
              visible: boolean;
              opacity: number;
              width: number;
              height: number;
              buffer: Uint8ClampedArray;
              transform: {
                x: number;
                y: number;
                rotation: number;
                flipX: boolean;
                flipY: boolean;
                scaleX: number;
                scaleY: number;
                skewX: number;
                skewY: number;
                rotationX: number;
                rotationY: number;
              };
              lockedChannels: { r: boolean; g: boolean; b: boolean; a: boolean };
            }>,
          ): void;
        };
      };
    };
    const w = 64;
    const h = 64;
    const solid = (r: number, g: number, b: number, a: number): Uint8ClampedArray => {
      const buffer = new Uint8ClampedArray(w * h * 4);
      for (let i = 0; i < w * h; i += 1) {
        buffer[i * 4] = r;
        buffer[i * 4 + 1] = g;
        buffer[i * 4 + 2] = b;
        buffer[i * 4 + 3] = a;
      }
      return buffer;
    };
    const transform = {
      x: 0, y: 0, rotation: 0, flipX: false, flipY: false, scaleX: 1, scaleY: 1,
      skewX: 0, skewY: 0, rotationX: 0, rotationY: 0,
    };
    const lockedChannels = { r: false, g: false, b: false, a: false };
    root.__gnumarus?.engine?.loadProject(w, h, [
      {
        id: "layer0",
        name: "Layer 1",
        visible: true,
        opacity: 1,
        width: w,
        height: h,
        buffer: solid(128, 128, 128, 128),
        transform,
        lockedChannels,
      },
      {
        id: "layer1",
        name: "Layer 2",
        visible: true,
        opacity: 1,
        width: w,
        height: h,
        buffer: solid(200, 200, 200, 255),
        transform,
        lockedChannels,
      },
    ]);
  });
  await page.getByRole("button", { name: "Final preview" }).click();
  const preview = page.locator("gnumarus-shell canvas#previewCanvas");
  await expect(preview).toBeVisible();
  await expect.poll(async () => previewRgba(page, 32, 32), { timeout: 10000 }).toEqual([200, 200, 200, 255]);
  // Darken picks the 128 backdrop over the 200 source; the partial-alpha
  // backdrop lets the raw source show through: 128*(128/255)+200*(127/255)=164.
  await expectBlend(page, "darken", [164, 164, 164, 255]);
});

test("layer color-burn blend darkens toward black @recent", async ({ page }) => {
  await redUnderGreen(page);
  await expectBlend(page, "color-burn", [0, 0, 0, 255]);
});

test("layer linear-burn blend shifts every channel down @recent", async ({ page }) => {
  await redUnderGreen(page);
  await expectBlend(page, "linear-burn", [0, 0, 0, 255]);
});

test("layer overlay blend multiplies darks and screens lights @recent", async ({ page }) => {
  await redUnderGreen(page);
  await expectBlend(page, "overlay", [255, 0, 0, 255]);
});

test("layer hard-light blend swaps overlay inputs @recent", async ({ page }) => {
  await redUnderGreen(page);
  await expectBlend(page, "hard-light", [0, 255, 0, 255]);
});

test("layer soft-light blend eases toward the backdrop @recent", async ({ page }) => {
  await redUnderGreen(page);
  await expectBlend(page, "soft-light", [255, 0, 0, 255]);
});

test("layer vivid-light blend burns or dodges hard @recent", async ({ page }) => {
  await redUnderGreen(page);
  await expectBlend(page, "vivid-light", [0, 255, 0, 255]);
});

test("layer linear-light blend shifts by the doubled source @recent", async ({ page }) => {
  await redUnderGreen(page);
  await expectBlend(page, "linear-light", [0, 255, 0, 255]);
});

test("layer pin-light blend swaps dark and light @recent", async ({ page }) => {
  await redUnderGreen(page);
  await expectBlend(page, "pin-light", [0, 255, 0, 255]);
});

test("layer hard-mix blend mixes color dodge and color burn like Krita @recent", async ({ page }) => {
  await redUnderGreen(page);
  // R backdrop 255 (> 50%) dodges with source 0 -> 255; G backdrop 0 burns -> 0; B burns 0/0 -> 0.
  await expectBlend(page, "hard-mix", [255, 0, 0, 255]);
});

test("layer hard-mix uses color dodge above 50% backdrop @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#808080");
  await page.getByRole("button", { name: "Bucket fill" }).click();
  await paintCenter(page);
  await page.keyboard.press("Insert");
  await setBrushColor(page, "#404040");
  await page.getByRole("button", { name: "Bucket fill" }).click();
  await paintCenter(page);
  await page.getByRole("button", { name: "Final preview" }).click();
  const preview = page.locator("gnumarus-shell canvas#previewCanvas");
  await expect(preview).toBeVisible();
  await expect.poll(async () => previewRgba(page, 32, 32), { timeout: 10000 }).toEqual([64, 64, 64, 255]);
  // Backdrop 128 > 127: Color Dodge 128 / (1 - 64/255) = 171.
  await expectBlend(page, "hard-mix", [171, 171, 171, 255]);
});

test("layer hard-mix uses color burn at or below 50% backdrop @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#646464");
  await page.getByRole("button", { name: "Bucket fill" }).click();
  await paintCenter(page);
  await page.keyboard.press("Insert");
  await setBrushColor(page, "#c8c8c8");
  await page.getByRole("button", { name: "Bucket fill" }).click();
  await paintCenter(page);
  await page.getByRole("button", { name: "Final preview" }).click();
  const preview = page.locator("gnumarus-shell canvas#previewCanvas");
  await expect(preview).toBeVisible();
  await expect.poll(async () => previewRgba(page, 32, 32), { timeout: 10000 }).toEqual([200, 200, 200, 255]);
  // Backdrop 100 <= 127: Color Burn 255 - round(155 * 255 / 200) = 57.
  await expectBlend(page, "hard-mix", [57, 57, 57, 255]);
});

test("layer darker-color blend keeps the dimmer pixel @recent", async ({ page }) => {
  await redUnderGreen(page);
  await expectBlend(page, "darker-color", [255, 0, 0, 255]);
});

test("layer lighter-color blend keeps the brighter pixel @recent", async ({ page }) => {
  await redUnderGreen(page);
  await expectBlend(page, "lighter-color", [0, 255, 0, 255]);
});

test("layer hue blend borrows the top hue @recent", async ({ page }) => {
  await redUnderGreen(page);
  await expectBlend(page, "hue", [0, 130, 0, 255]);
});

test("layer saturation blend borrows the top saturation @recent", async ({ page }) => {
  await redUnderGreen(page);
  await expectBlend(page, "saturation", [255, 0, 0, 255]);
});

test("layer color blend paints with the top hue @recent", async ({ page }) => {
  await redUnderGreen(page);
  await expectBlend(page, "color", [0, 130, 0, 255]);
});

test("layer luminosity blend keeps the top brightness @recent", async ({ page }) => {
  await redUnderGreen(page);
  await expectBlend(page, "luminosity", [255, 106, 106, 255]);
});

test("layer dissolve dithers against the effective alpha @recent", async ({ page }) => {
  await redUnderGreen(page);
  const row = page.locator('gnumarus-shell [data-layer-id="layer1"]');
  await row.locator("select[aria-label=\"Blend mode\"]").selectOption("dissolve");
  // Half opacity: a normal blend would mix to yellow, but dissolve either
  // keeps the green pixel (source-over at 50%) or drops it (backdrop red).
  // Position (32,32) hashes above 0.5, so it drops to red.
  await row.locator("input[type=range]").fill("50");
  await expect.poll(async () => previewRgba(page, 32, 32), { timeout: 10000 }).toEqual([255, 0, 0, 255]);
  // Viewport and preview dither on different grids, so either solid wins.
  await expect.poll(async () => {
    const green = await viewportDelta(page, 32, 32, [0, 255, 0, 255]);
    const red = await viewportDelta(page, 32, 32, [255, 0, 0, 255]);
    if (green === null || red === null) {
      return null;
    }
    return Math.min(green, red);
  }, { timeout: 10000 }).toBeLessThanOrEqual(2);
});
