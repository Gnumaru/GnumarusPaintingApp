import { expect, test, type Page } from "@playwright/test";
import {
  canvasScreenPixel,
  exportedFile,
  layerScreenTarget,
  loadBlankProject,
  stubSaveFilePicker,
} from "./e2e-helpers";

interface PaperTextureData {
  width: number;
  height: number;
  pixels: number[];
}

async function readPaperTexture(page: Page, id: "a" | "b"): Promise<PaperTextureData> {
  return page.evaluate(async (textureId: string) => {
    const moduleUrl = "/src/background/GnumarusPaperTextureLoader.ts";
    const loader = (await import(/* @vite-ignore */ moduleUrl)) as {
      loadGnumarusPaperTextures(): Promise<Record<string, { width: number; height: number; buffer: Uint8ClampedArray }>>;
    };
    const textures = await loader.loadGnumarusPaperTextures();
    const texture = textures[textureId];
    if (texture === undefined) {
      throw new Error("paper texture missing");
    }
    return { width: texture.width, height: texture.height, pixels: Array.from(texture.buffer) };
  }, id);
}

function paperPixel(texture: PaperTextureData, x: number, y: number): { r: number; g: number; b: number; a: number } {
  const tx = ((x % texture.width) + texture.width) % texture.width;
  const ty = ((y % texture.height) + texture.height) % texture.height;
  const index = (ty * texture.width + tx) * 4;
  return {
    r: texture.pixels[index] ?? 0,
    g: texture.pixels[index + 1] ?? 0,
    b: texture.pixels[index + 2] ?? 0,
    a: texture.pixels[index + 3] ?? 0,
  };
}

async function openSettings(page: Page): Promise<import("@playwright/test").Locator> {
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const dialog = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

async function waitForPaperTexture(page: Page, id: "a" | "b"): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate((textureId: string) => {
        const engine = (
          window as unknown as {
            __gnumarus?: {
              engine?: {
                hasPaperTexture(id: string): boolean;
                getBackgroundSettings(): { mode: string; paperTexture: string };
              };
            };
          }
        ).__gnumarus?.engine;
        return (
          engine?.hasPaperTexture(textureId) === true &&
          engine.getBackgroundSettings().mode === "paper" &&
          engine.getBackgroundSettings().paperTexture === textureId
        );
      }, id),
      { timeout: 15000 },
    )
    .toBe(true);
}

test("paper texture background tiles across the canvas and final preview @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const dialog = await openSettings(page);
  await dialog.locator("select#backgroundMode").selectOption("paper");
  await expect(dialog.locator("select#backgroundPaper")).toBeVisible();
  await expect(dialog.locator("select#backgroundPaper")).toHaveValue("a");
  await dialog.locator("select#backgroundPaper").selectOption("b");
  await expect(page.locator("gnumarus-shell .statusbar")).toContainText("paper texture");
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await waitForPaperTexture(page, "b");
  const paper = await readPaperTexture(page, "b");
  expect(paper.width).toBe(128);
  expect(paper.height).toBe(128);
  // Hash the canvas display: GPU sampling should show the same repeating
  // tile as the texture bytes at multiple project pixels (including tile
  // boundary wrap at x/y >= 128? project is 64px, so test corners/wrap math
  // through non-repeating local positions and top-left orientation).
  await page.evaluate(() => {
    const engine = (window as unknown as { __gnumarus?: { engine?: { setZoom(z: number): void } } }).__gnumarus
      ?.engine;
    engine?.setZoom(4);
  });
  const samples: Array<[number, number]> = [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
    [17, 9],
    [63, 63],
  ];
  for (const [x, y] of samples) {
    const expected = paperPixel(paper, x, y);
    const target = await layerScreenTarget(page, x, y);
    await expect
      .poll(
        async () => {
          const actual = await canvasScreenPixel(page, target.x, target.y);
          return Math.max(
            Math.abs(actual.r - expected.r),
            Math.abs(actual.g - expected.g),
            Math.abs(actual.b - expected.b),
          );
        },
        { timeout: 10000 },
      )
      .toBeLessThanOrEqual(2);
  }
  // Final preview uses the same tiled paper background.
  await page.getByRole("button", { name: "Final preview" }).click();
  const preview = page.locator('gnumarus-shell [data-testid="final-preview"]');
  await expect(preview).toBeVisible();
  const previewPixel = (x: number, y: number): Promise<number[] | null> =>
    page.evaluate(([px, py]: number[]) => {
      const root = document.querySelector("gnumarus-shell")?.shadowRoot ?? null;
      const canvas = root?.getElementById("previewCanvas") as HTMLCanvasElement | null;
      const ctx = canvas?.getContext("2d") ?? null;
      if (ctx === null) {
        return null;
      }
      const data = ctx.getImageData(px, py, 1, 1).data;
      return [data[0], data[1], data[2], data[3]];
    }, [x, y]);
  for (const [x, y] of samples) {
    const expected = paperPixel(paper, x, y);
    await expect
      .poll(() => previewPixel(x, y), { timeout: 10000 })
      .toEqual([expected.r, expected.g, expected.b, expected.a]);
  }
  await preview.getByRole("button", { name: "Close preview" }).click();
  await expect(preview).toBeHidden();
});

test("paper background can be exported and preview uses the chosen paper texture @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await stubSaveFilePicker(page);
  const dialog = await (async () => {
    await page.getByRole("button", { name: "File", exact: true }).click();
    await page.locator("gnumarus-shell .menubar .dropdown").getByRole("button", { name: "Export" }).click();
    const opened = page.locator("gnumarus-shell dialog#exportDialog");
    await expect(opened).toBeVisible();
    return opened;
  })();
  await dialog.locator("#exportBackgroundFrame").check();
  await dialog.locator("#exportBackgroundTypeFrame").selectOption("paper");
  await expect(dialog.locator("#exportPaperTextureFrame")).toBeVisible();
  await dialog.locator("#exportPaperTextureFrame").selectOption("b");
  await dialog.locator("#exportOk").click();
  await expect(page.locator("gnumarus-shell .statusbar")).toContainText("Exported");
  const paperB = await readPaperTexture(page, "b");
  const exported = await exportedFile(page);
  expect(exported?.width).toBe(64);
  expect(exported?.height).toBe(64);
  const corner = paperPixel(paperB, 0, 0);
  const center = paperPixel(paperB, 32, 32);
  expect(exported?.corner).toEqual([corner.r, corner.g, corner.b, 255]);
  expect(exported?.center).toEqual([center.r, center.g, center.b, 255]);

  // The same paper choice is used by "Same as project" when the project
  // background is paper (export JPEG, which has no alpha channel).
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const settings = page.locator("gnumarus-shell dialog#settingsDialog");
  await settings.locator("select#backgroundMode").selectOption("paper");
  await settings.locator("select#backgroundPaper").selectOption("a");
  await settings.getByRole("button", { name: "Close", exact: true }).click();
  await waitForPaperTexture(page, "a");
  const paperA = await readPaperTexture(page, "a");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.locator("gnumarus-shell .menubar .dropdown").getByRole("button", { name: "Export" }).click();
  const second = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(second).toBeVisible();
  await second.locator("#exportFormat").selectOption("image/jpeg");
  await second.locator("#exportBackgroundFrame").check();
  await second.locator("#exportBackgroundTypeFrame").selectOption("project");
  await second.locator("#exportOk").click();
  await expect(page.locator("gnumarus-shell .statusbar")).toContainText("Exported");
  const jpeg = await exportedFile(page);
  expect(jpeg?.type).toBe("image/jpeg");
  const aCorner = paperPixel(paperA, 0, 0);
  // JPEG is lossy; allow tiny codec noise around the paper color.
  const expectedJpeg = [aCorner.r, aCorner.g, aCorner.b, 255];
  expect(jpeg?.corner.every((value, index) => Math.abs((value ?? 0) - (expectedJpeg[index] ?? 0)) <= 4)).toBe(true);
  expect(paperA.pixels).not.toEqual(paperB.pixels);
});
