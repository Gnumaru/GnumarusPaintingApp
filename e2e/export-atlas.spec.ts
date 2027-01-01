import { expect, test } from "@playwright/test";
import { layerScreenTarget, loadBlankProject, selectTool, setBrushColor } from "./e2e-helpers";

interface AtlasExportFile {
  type: string;
  bytes: number[];
}

interface AtlasExportTestState {
  pickCalls: number;
  dirCalls: Array<{ name: string; create: boolean }>;
  files: Record<string, AtlasExportFile>;
}

async function stubAtlasExportDirectory(
  page: import("@playwright/test").Page,
): Promise<{ state: () => Promise<AtlasExportTestState> }> {
  await page.evaluate(() => {
    const root = window as unknown as {
      showDirectoryPicker?: (options?: { mode?: string }) => Promise<unknown>;
      __gnumarusAtlasExportTest?: AtlasExportTestState;
    };
    const state: AtlasExportTestState = { pickCalls: 0, dirCalls: [], files: {} };
    root.__gnumarusAtlasExportTest = state;
    root.showDirectoryPicker = async () => {
      state.pickCalls += 1;
      const makeChild = (dirName: string): Record<string, unknown> => ({
        name: dirName,
        kind: "directory",
        removeEntry: async (): Promise<void> => {},
        getDirectoryHandle: async (): Promise<never> => {
          throw new Error("no nested directories in atlas export test");
        },
        getFileHandle: async (fileName: string, options?: { create?: boolean }) => {
          const path = `${dirName}/${fileName}`;
          if (state.files[path] === undefined && options?.create !== true) {
            throw new DOMException("File not found", "NotFoundError");
          }
          return {
            getFile: async (): Promise<Blob> => {
              const found = state.files[path];
              if (found === undefined) {
                throw new DOMException("File not found", "NotFoundError");
              }
              return new Blob([new Uint8Array(found.bytes)], { type: found.type });
            },
            createWritable: async () => ({
              write: async (data: string | Blob): Promise<void> => {
                const bytes =
                  data instanceof Blob
                    ? new Uint8Array(await data.arrayBuffer())
                    : new TextEncoder().encode(String(data));
                const existing = state.files[path];
                const merged = new Uint8Array((existing?.bytes.length ?? 0) + bytes.length);
                if (existing !== undefined) {
                  merged.set(existing.bytes, 0);
                }
                merged.set(bytes, existing?.bytes.length ?? 0);
                state.files[path] = {
                  type: data instanceof Blob ? data.type : "text/plain",
                  bytes: Array.from(merged),
                };
              },
              close: async (): Promise<void> => {},
            }),
          };
        },
      });
      return {
        name: "PickedParent",
        kind: "directory",
        removeEntry: async (): Promise<void> => {},
        getFileHandle: async (): Promise<never> => {
          throw new Error("no direct files in atlas export test");
        },
        getDirectoryHandle: async (name: string, options?: { create?: boolean }): Promise<unknown> => {
          state.dirCalls.push({ name, create: options?.create === true });
          return makeChild(name);
        },
      };
    };
  });
  return {
    state: (): Promise<AtlasExportTestState> =>
      page.evaluate(() => {
        const state = (
          window as unknown as { __gnumarusAtlasExportTest?: AtlasExportTestState }
        ).__gnumarusAtlasExportTest;
        if (state === undefined) {
          return { pickCalls: 0, dirCalls: [], files: {} };
        }
        return {
          pickCalls: state.pickCalls,
          dirCalls: state.dirCalls.map((call) => ({ ...call })),
          files: Object.fromEntries(
            Object.entries(state.files).map(([name, file]) => [
              name,
              { type: file.type, bytes: [...file.bytes] },
            ]),
          ),
        };
      }),
  };
}

async function openAtlasExportTab(
  page: import("@playwright/test").Page,
): Promise<import("@playwright/test").Locator> {
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.locator("gnumarus-shell .menubar .dropdown").getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="export-tab-atlas"]').click();
  return dialog;
}

async function paintAt(
  page: import("@playwright/test").Page,
  x: number,
  y: number,
  color: string,
): Promise<void> {
  await setBrushColor(page, color);
  const target = await layerScreenTarget(page, x, y);
  await page.mouse.click(target.x, target.y);
}

async function setupAtlas(
  page: import("@playwright/test").Page,
  options: { threeTiles?: boolean; secondAtlas?: boolean } = {},
): Promise<void> {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.locator('[data-testid="anim-cell"][data-matrix-layer="layer0"][data-matrix-frame="0"]').click({
    button: "right",
  });
  await page.locator("gnumarus-shell .context-menu").getByRole("button", { name: "Convert to atlas" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Texture atlas created");
  await selectTool(page, "Brush");
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { shell?: { setBrushSize(size: number): void }; engine?: { setZoom(z: number): void } };
    };
    root.__gnumarus?.shell?.setBrushSize(20);
    root.__gnumarus?.engine?.setZoom(0.5);
  });
  await paintAt(page, 32, 32, "#ff0000");
  if (options.threeTiles === true) {
    await paintAt(page, 600, 32, "#00ff00");
    await paintAt(page, -800, 32, "#0000ff");
  }
  if (options.secondAtlas === true) {
    const layerId = await page.evaluate(() => {
      const root = window as unknown as { __gnumarus?: { engine?: { addLayer(): string } } };
      return root.__gnumarus?.engine?.addLayer() ?? "";
    });
    expect(layerId).not.toBe("");
    const created = await page.evaluate((id: string) => {
      const root = window as unknown as {
        __gnumarus?: { engine?: { createAtlasContentForCell(layerId: string, frame: number): string | null } };
      };
      return root.__gnumarus?.engine?.createAtlasContentForCell(id, 0) ?? null;
    }, layerId);
    expect(created).not.toBeNull();
    await paintAt(page, 32, 32, "#ffff00");
  }
}

function asText(file: AtlasExportFile): string {
  return new TextDecoder().decode(new Uint8Array(file.bytes));
}

async function sampleImagePixel(
  page: import("@playwright/test").Page,
  bytes: number[],
  mime: string,
  x: number,
  y: number,
): Promise<{ width: number; height: number; pixel: number[] } | null> {
  return page.evaluate(
    async ([data, mimeType, px, py]: [number[], string, number, number]) => {
      try {
        const blob = new Blob([new Uint8Array(data)], { type: mimeType });
        const bitmap = await createImageBitmap(blob);
        const canvas = document.createElement("canvas");
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const context = canvas.getContext("2d");
        if (context === null) {
          bitmap.close();
          return null;
        }
        context.drawImage(bitmap, 0, 0);
        const pixel = Array.from(context.getImageData(px, py, 1, 1).data);
        const size = { width: bitmap.width, height: bitmap.height };
        bitmap.close();
        return { ...size, pixel };
      } catch {
        return null;
      }
    },
    [bytes, mime, x, y] as [number[], string, number, number],
  );
}

async function countScreenshotColors(
  page: import("@playwright/test").Page,
  clip: { x: number; y: number; width: number; height: number },
): Promise<number> {
  const png: number[] = Array.from(await page.screenshot({ clip }));
  return page.evaluate(async (data: number[]): Promise<number> => {
    const blob = new Blob([new Uint8Array(data)], { type: "image/png" });
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (context === null) {
      bitmap.close();
      return -1;
    }
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const colors = new Set<number>();
    for (let index = 0; index < pixels.length; index += 4) {
      colors.add(((pixels[index] ?? 0) << 16) | ((pixels[index + 1] ?? 0) << 8) | (pixels[index + 2] ?? 0));
    }
    return colors.size;
  }, png);
}

async function waitForToast(page: import("@playwright/test").Page, text: string): Promise<void> {
  await expect(page.locator("gnumarus-shell")).toContainText(text, { timeout: 30_000 });
}

test("Export atlas tab writes selected atlas tiles and atlas.html into a named subdirectory @recent", async ({ page }) => {
  await setupAtlas(page, { threeTiles: true, secondAtlas: true });
  const stub = await stubAtlasExportDirectory(page);
  const dialog = await openAtlasExportTab(page);
  const tab = dialog.locator('[data-testid="export-tab-atlas"]');
  await expect(tab).toHaveAttribute("title", /atlas/i);
  const atlasSelect = dialog.locator("#exportAtlas");
  await expect(atlasSelect.locator("option")).toHaveText(["AT1", "AT2"]);
  await expect(atlasSelect.locator("option:checked")).toHaveText("AT1");
  const formatSelect = dialog.locator("#exportAtlasFormat");
  await expect(formatSelect.locator("option")).toHaveText(["PNG", "WebP", "AVIF", "JPEG"]);
  await expect(formatSelect).toHaveValue("image/png");
  await expect(dialog.locator("#exportAtlasQuality")).toHaveCount(0);
  await expect(dialog.locator("#exportAtlasLossless")).toHaveCount(0);
  await formatSelect.selectOption("image/webp");
  await expect(dialog.locator("#exportAtlasLossless")).toBeVisible();
  await expect(dialog.locator("#exportAtlasLossless")).toBeChecked();
  await expect(dialog.locator("#exportAtlasQuality")).toHaveCount(0);
  await dialog.locator("#exportAtlasLossless").uncheck();
  await expect(dialog.locator("#exportAtlasQuality")).toBeVisible();
  await expect(dialog.locator("#exportAtlasQuality")).toHaveValue("92");
  await dialog.locator("#exportAtlasQuality").fill("33");
  await formatSelect.selectOption("image/avif");
  await expect(dialog.locator("#exportAtlasLossless")).toBeVisible();
  await expect(dialog.locator("#exportAtlasLossless")).not.toBeChecked();
  await expect(dialog.locator("#exportAtlasQuality")).toHaveValue("33");
  await dialog.locator("#exportAtlasLossless").check();
  await expect(dialog.locator("#exportAtlasQuality")).toHaveCount(0);
  await formatSelect.selectOption("image/jpeg");
  await expect(dialog.locator("#exportAtlasLossless")).toHaveCount(0);
  await expect(dialog.locator("#exportAtlasQuality")).toBeVisible();
  await formatSelect.selectOption("image/png");
  await expect(dialog.locator("#exportAtlasQuality")).toHaveCount(0);
  await dialog.locator("#exportAtlasOk").click();
  const nameDialog = page.locator('gnumarus-shell [data-testid="atlas-export-name-dialog"]');
  await expect(nameDialog).toBeVisible();
  const nameInput = nameDialog.locator('[data-testid="atlas-export-name-input"]');
  await expect(nameInput).toHaveValue("AT1");
  expect((await stub.state()).pickCalls).toBe(0);
  await nameInput.fill("pack-one");
  await nameDialog.locator('[data-testid="atlas-export-name-ok"]').click();
  await expect(nameDialog).toBeHidden();
  await expect(dialog).toBeHidden();
  await waitForToast(page, "Exported 4 files to pack-one");
  const state = await stub.state();
  expect(state.pickCalls).toBe(1);
  expect(state.dirCalls).toEqual([{ name: "pack-one", create: true }]);
  expect(Object.keys(state.files).sort()).toEqual([
    "pack-one/atlas.html",
    "pack-one/tile_-2_0.png",
    "pack-one/tile_0_0.png",
    "pack-one/tile_1_0.png",
  ]);
  for (const name of ["tile_-2_0.png", "tile_0_0.png", "tile_1_0.png"]) {
    const file = state.files[`pack-one/${name}`];
    expect(file?.type).toBe("image/png");
    expect(file?.bytes.slice(0, 8)).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  }
  expect(state.files["pack-one/atlas.html"]?.type).toBe("text/html");
  // AT1's pixels are exported, not the active AT2 atlas's yellow pixel.
  const blue = await sampleImagePixel(page, state.files["pack-one/tile_-2_0.png"]?.bytes ?? [], "image/png", 224, 32);
  expect(blue).toEqual({ width: 512, height: 512, pixel: [0, 0, 255, 255] });
  const red = await sampleImagePixel(page, state.files["pack-one/tile_0_0.png"]?.bytes ?? [], "image/png", 32, 32);
  expect(red).toEqual({ width: 512, height: 512, pixel: [255, 0, 0, 255] });
  const green = await sampleImagePixel(page, state.files["pack-one/tile_1_0.png"]?.bytes ?? [], "image/png", 88, 32);
  expect(green).toEqual({ width: 512, height: 512, pixel: [0, 255, 0, 255] });
  const html = asText(state.files["pack-one/atlas.html"] ?? { type: "", bytes: [] });
  expect(html).toContain("<title>AT1 — Atlas</title>");
  expect(html).toContain('src="tile_-2_0.png"');
  expect(html).toContain('src="tile_0_0.png"');
  expect(html).toContain('src="tile_1_0.png"');
  expect(html).toContain('style="left: -1024px; top: 0px; width: 512px; height: 512px"');
  expect(html).toContain('style="left: 0px; top: 0px; width: 512px; height: 512px"');
  expect(html).toContain('style="left: 512px; top: 0px; width: 512px; height: 512px"');
  expect(html).toContain('const bounds = {"minX":-1024,"minY":0,"maxX":1024,"maxY":512};');
});

test("Export atlas tab supports JPEG, WebP and AVIF textures with compression controls @recent", async ({ page }) => {
  await setupAtlas(page);
  const stub = await stubAtlasExportDirectory(page);
  const exports: Array<{ mime: string; folder: string; ext: string; lossless: boolean; quality: string }> = [
    { mime: "image/jpeg", folder: "jpeg-pack", ext: "jpg", lossless: false, quality: "70" },
    { mime: "image/webp", folder: "webp-pack", ext: "webp", lossless: false, quality: "40" },
    { mime: "image/avif", folder: "avif-pack", ext: "avif", lossless: false, quality: "50" },
  ];
  for (const entry of exports) {
    const dialog = await openAtlasExportTab(page);
    await dialog.locator("#exportAtlasFormat").selectOption(entry.mime);
    if (entry.mime === "image/jpeg") {
      await expect(dialog.locator("#exportAtlasLossless")).toHaveCount(0);
      await expect(dialog.locator("#exportAtlasQuality")).toBeVisible();
    } else {
      await expect(dialog.locator("#exportAtlasLossless")).toBeVisible();
      if (!entry.lossless) {
        await dialog.locator("#exportAtlasLossless").uncheck();
      }
      await expect(dialog.locator("#exportAtlasQuality")).toBeVisible();
      await dialog.locator("#exportAtlasQuality").fill(entry.quality);
    }
    await dialog.locator("#exportAtlasOk").click();
    const nameDialog = page.locator('gnumarus-shell [data-testid="atlas-export-name-dialog"]');
    await expect(nameDialog).toBeVisible();
    await nameDialog.locator('[data-testid="atlas-export-name-input"]').fill(entry.folder);
    await nameDialog.locator('[data-testid="atlas-export-name-ok"]').click();
    await expect(nameDialog).toBeHidden();
    await waitForToast(page, `Exported 2 files to ${entry.folder}`);
  }
  const state = await stub.state();
  expect(Object.keys(state.files).sort()).toEqual([
    "avif-pack/atlas.html",
    "avif-pack/tile_0_0.avif",
    "jpeg-pack/atlas.html",
    "jpeg-pack/tile_0_0.jpg",
    "webp-pack/atlas.html",
    "webp-pack/tile_0_0.webp",
  ]);
  const jpeg = state.files["jpeg-pack/tile_0_0.jpg"];
  expect(jpeg?.type).toBe("image/jpeg");
  expect(jpeg?.bytes.slice(0, 2)).toEqual([255, 216]);
  const jpegPixel = await sampleImagePixel(page, jpeg?.bytes ?? [], "image/jpeg", 32, 32);
  expect(jpegPixel?.width).toBe(512);
  expect(jpegPixel?.height).toBe(512);
  expect(jpegPixel?.pixel[0] ?? 0).toBeGreaterThan(180);
  expect(jpegPixel?.pixel[1] ?? 255).toBeLessThan(100);
  const webp = state.files["webp-pack/tile_0_0.webp"];
  expect(webp?.type).toBe("image/webp");
  expect(asText({ type: "image/webp", bytes: webp?.bytes.slice(0, 4) ?? [] })).toBe("RIFF");
  expect(asText({ type: "image/webp", bytes: webp?.bytes.slice(8, 12) ?? [] })).toBe("WEBP");
  const webpPixel = await sampleImagePixel(page, webp?.bytes ?? [], "image/webp", 32, 32);
  expect(webpPixel?.width).toBe(512);
  expect(webpPixel?.height).toBe(512);
  expect(webpPixel?.pixel[0] ?? 0).toBeGreaterThan(180);
  expect(webpPixel?.pixel[1] ?? 255).toBeLessThan(100);
  const webpCorner = await sampleImagePixel(page, webp?.bytes ?? [], "image/webp", 0, 0);
  expect(webpCorner?.pixel[3]).toBe(0);
  const avif = state.files["avif-pack/tile_0_0.avif"];
  expect(avif?.type).toBe("image/avif");
  expect(asText({ type: "image/avif", bytes: avif?.bytes.slice(4, 8) ?? [] })).toBe("ftyp");
  const avifPixel = await sampleImagePixel(page, avif?.bytes ?? [], "image/avif", 32, 32);
  expect(avifPixel?.width).toBe(512);
  expect(avifPixel?.height).toBe(512);
  expect(avifPixel?.pixel[0] ?? 0).toBeGreaterThan(150);
  expect(avifPixel?.pixel[1] ?? 255).toBeLessThan(120);
  // The name dialog remembers the last confirmed folder name and the tab
  // remembers format/compression across close and reopen.
  const reopened = await openAtlasExportTab(page);
  await expect(reopened.locator("#exportAtlasFormat")).toHaveValue("image/avif");
  await expect(reopened.locator("#exportAtlasLossless")).not.toBeChecked();
  await expect(reopened.locator("#exportAtlasQuality")).toHaveValue("50");
  await reopened.locator("#exportAtlasFormat").selectOption("image/png");
  await reopened.locator("#exportAtlasOk").click();
  const nameDialog = page.locator('gnumarus-shell [data-testid="atlas-export-name-dialog"]');
  await expect(nameDialog.locator('[data-testid="atlas-export-name-input"]')).toHaveValue("avif-pack");
  await nameDialog.locator('[data-testid="atlas-export-name-cancel"]').click();
  await expect(page.locator("gnumarus-shell dialog#exportDialog")).toBeHidden();
});

test("Export atlas HTML viewer supports wheel zoom, +/- keys (main and numpad) and left-drag pan @recent", async ({
  page,
}) => {
  await setupAtlas(page, { threeTiles: true });
  const stub = await stubAtlasExportDirectory(page);
  const dialog = await openAtlasExportTab(page);
  await dialog.locator("#exportAtlasOk").click();
  const nameDialog = page.locator('gnumarus-shell [data-testid="atlas-export-name-dialog"]');
  await expect(nameDialog).toBeVisible();
  await nameDialog.locator('[data-testid="atlas-export-name-input"]').fill("viewer-pack");
  await nameDialog.locator('[data-testid="atlas-export-name-ok"]').click();
  await waitForToast(page, "Exported 4 files to viewer-pack");
  const state = await stub.state();
  const html = asText(state.files["viewer-pack/atlas.html"] ?? { type: "", bytes: [] });
  const dataUrls: Record<string, string> = {};
  for (const [key, file] of Object.entries(state.files)) {
    if (!key.startsWith("viewer-pack/") || key === "viewer-pack/atlas.html") {
      continue;
    }
    const name = key.slice("viewer-pack/".length);
    let binary = "";
    for (let offset = 0; offset < file.bytes.length; offset += 0x4000) {
      binary += String.fromCharCode(...file.bytes.slice(offset, offset + 0x4000));
    }
    dataUrls[name] = `data:${file.type};base64,${btoa(binary)}`;
  }
  let viewerHtml = html;
  for (const [name, url] of Object.entries(dataUrls)) {
    viewerHtml = viewerHtml.split(`src="${name}"`).join(`src="${url}"`);
  }
  const viewer = await page.context().newPage();
  await viewer.setViewportSize({ width: 800, height: 600 });
  await viewer.setContent(viewerHtml, { waitUntil: "load" });
  await viewer.waitForSelector("img.tile");
  expect(await viewer.locator("img.tile").count()).toBe(3);
  const layout = await viewer.evaluate(() =>
    Array.from(document.querySelectorAll("img.tile")).map((node) => {
      const img = node as HTMLImageElement;
      return {
        src: img.getAttribute("src"),
        left: img.style.left,
        top: img.style.top,
        width: img.style.width,
        height: img.style.height,
        complete: img.complete,
        naturalWidth: img.naturalWidth,
      };
    }),
  );
  expect(layout.map((entry) => entry.src)).toEqual([
    dataUrls["tile_-2_0.png"],
    dataUrls["tile_0_0.png"],
    dataUrls["tile_1_0.png"],
  ]);
  expect(
    layout.map(({ left, top, width, height, complete, naturalWidth }) => ({
      left,
      top,
      width,
      height,
      complete,
      naturalWidth,
    })),
  ).toEqual([
    { left: "-1024px", top: "0px", width: "512px", height: "512px", complete: true, naturalWidth: 512 },
    { left: "0px", top: "0px", width: "512px", height: "512px", complete: true, naturalWidth: 512 },
    { left: "512px", top: "0px", width: "512px", height: "512px", complete: true, naturalWidth: 512 },
  ]);
  const transform = (): Promise<{ panX: number; panY: number; scale: number } | null> =>
    viewer.locator("#world").evaluate((element) => {
      const value = (element as HTMLElement).style.transform;
      const match = /translate\(([-0-9.e]+)px,\s*([-0-9.e]+)px\)\s*scale\(([-0-9.e]+)\)/.exec(value);
      if (match === null) {
        return null;
      }
      return { panX: Number(match[1]), panY: Number(match[2]), scale: Number(match[3]) };
    });
  const initial = await transform();
  expect(initial).not.toBeNull();
  expect(initial?.scale ?? 0).toBeGreaterThan(0);
  expect(html).toContain("AT1");
  // Mouse wheel zoom around the cursor.
  const initialScale = initial?.scale ?? 1;
  await viewer.mouse.move(400, 300);
  await viewer.mouse.wheel(0, -120);
  await expect.poll(async () => (await transform())?.scale ?? 0).toBeGreaterThan(initialScale);
  const wheelScale = (await transform())?.scale ?? 0;
  // Main keyboard + and -.
  await viewer.keyboard.press("Shift+Equal");
  await expect.poll(async () => (await transform())?.scale ?? 0).toBeGreaterThan(wheelScale);
  const plusScale = (await transform())?.scale ?? 0;
  await viewer.keyboard.press("-");
  await expect.poll(async () => (await transform())?.scale ?? 0).toBeLessThan(plusScale);
  const minusScale = (await transform())?.scale ?? 0;
  // Numpad + and -.
  await viewer.keyboard.press("NumpadAdd");
  await expect.poll(async () => (await transform())?.scale ?? 0).toBeGreaterThan(minusScale);
  const numpadPlusScale = (await transform())?.scale ?? 0;
  await viewer.keyboard.press("NumpadSubtract");
  await expect.poll(async () => (await transform())?.scale ?? 0).toBeLessThan(numpadPlusScale);
  // Left-button drag pans from on top of a tile too (images ignore pointers).
  const beforePan = await transform();
  await viewer.mouse.move(400, 300);
  await viewer.mouse.down({ button: "left" });
  await viewer.mouse.move(460, 350, { steps: 5 });
  await viewer.mouse.up({ button: "left" });
  const afterPan = await transform();
  expect((afterPan?.panX ?? 0) - (beforePan?.panX ?? 0)).toBeCloseTo(60, 1);
  expect((afterPan?.panY ?? 0) - (beforePan?.panY ?? 0)).toBeCloseTo(50, 1);
  expect(afterPan?.scale).toBeCloseTo(beforePan?.scale ?? 0, 6);
  // Hamburger button in the top-left opens the viewer-options panel.
  const menu = viewer.locator("#menu-toggle");
  const panel = viewer.locator("#options-panel");
  await expect(menu).toBeVisible();
  await expect(panel).toBeHidden();
  await expect(menu.locator("span")).toHaveCount(3);
  expect(
    await menu.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return rect.left >= 0 && rect.top >= 0 && rect.left < 40 && rect.top < 40;
    }),
  ).toBe(true);
  await menu.click();
  await expect(panel).toBeVisible();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await expect(panel).toContainText("Out of tile color");
  await expect(panel).toContainText("In-tile bg mode");
  await expect(panel).toContainText("In-tile bg color");
  await expect(panel).toContainText("Texture filtering");
  await expect(viewer.locator("#out-of-tile-color")).toHaveValue("#ffffff");
  await expect(viewer.locator("#in-tile-bg-mode")).toHaveValue("solid");
  await expect(viewer.locator("#in-tile-bg-color")).toHaveValue("#ffffff");
  await expect(viewer.locator("#texture-filtering")).toBeChecked();
  const viewerStyles = (): Promise<{
    viewportBg: string;
    tileBg: string;
    tileBgImage: string;
    imageRendering: string;
    tileColorDisabled: boolean;
  }> =>
    viewer.evaluate(() => {
      const viewport = document.getElementById("viewport") as HTMLElement;
      const tile = document.querySelector("img.tile") as HTMLImageElement;
      const tileColor = document.getElementById("in-tile-bg-color") as HTMLInputElement;
      const viewportStyle = getComputedStyle(viewport);
      const tileStyle = getComputedStyle(tile);
      return {
        viewportBg: viewportStyle.backgroundColor,
        tileBg: tileStyle.backgroundColor,
        tileBgImage: tileStyle.backgroundImage,
        imageRendering: tileStyle.imageRendering,
        tileColorDisabled: tileColor.disabled,
      };
    });
  expect(await viewerStyles()).toEqual({
    viewportBg: "rgb(255, 255, 255)",
    tileBg: "rgb(255, 255, 255)",
    tileBgImage: "none",
    imageRendering: "auto",
    tileColorDisabled: false,
  });
  const setColorInput = async (selector: string, value: string): Promise<void> => {
    await viewer.locator(selector).evaluate(
      (element, next: string) => {
        const input = element as HTMLInputElement;
        input.value = next;
        input.dispatchEvent(new Event("input", { bubbles: true }));
      },
      value,
    );
  };
  await setColorInput("#out-of-tile-color", "#123456");
  expect((await viewerStyles()).viewportBg).toBe("rgb(18, 52, 86)");
  await viewer.locator("#in-tile-bg-mode").selectOption("checkerboard");
  const checkerStyles = await viewerStyles();
  expect(checkerStyles.tileColorDisabled).toBe(true);
  expect(checkerStyles.tileBgImage).toContain("linear-gradient");
  expect(checkerStyles.tileBg).toBe("rgb(199, 199, 199)");
  await viewer.locator("#in-tile-bg-mode").selectOption("solid");
  await setColorInput("#in-tile-bg-color", "#ff00aa");
  const solidStyles = await viewerStyles();
  expect(solidStyles.tileColorDisabled).toBe(false);
  expect(solidStyles.tileBg).toBe("rgb(255, 0, 170)");
  expect(solidStyles.tileBgImage).toBe("none");
  // Filtering must change actual rendered pixels, not only computed CSS:
  // center the hard red brush dot of tile 0,0 at 8x zoom against its white
  // tile background; bilinear (checked by default) adds blended edge colors,
  // unchecking yields only solid colors, and rechecking restores the exact
  // bilinear output.
  await viewer.evaluate(() => {
    const world = document.getElementById("world") as HTMLElement;
    world.style.transform = "translate(144px, 44px) scale(8)";
  });
  const clip = { x: 300, y: 200, width: 200, height: 200 };
  const bilinearColors = await countScreenshotColors(viewer, clip);
  expect(bilinearColors).toBeGreaterThan(20);
  await viewer.locator("#texture-filtering").uncheck();
  expect((await viewerStyles()).imageRendering).toBe("pixelated");
  const nearestColors = await countScreenshotColors(viewer, clip);
  expect(nearestColors).toBeGreaterThan(0);
  expect(nearestColors).toBeLessThanOrEqual(8);
  expect(bilinearColors).toBeGreaterThan(nearestColors + 20);
  await viewer.locator("#texture-filtering").check();
  expect((await viewerStyles()).imageRendering).toBe("auto");
  const restoredBilinearColors = await countScreenshotColors(viewer, clip);
  expect(restoredBilinearColors).toBe(bilinearColors);
  await menu.click();
  await expect(panel).toBeHidden();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await viewer.close();
});

test("Ctrl+Alt+Shift+E repeats the last atlas export with the saved settings @recent", async ({ page }) => {
  await setupAtlas(page);
  const firstStub = await stubAtlasExportDirectory(page);
  let dialog = await openAtlasExportTab(page);
  await dialog.locator("#exportAtlasFormat").selectOption("image/webp");
  await dialog.locator("#exportAtlasLossless").uncheck();
  await dialog.locator("#exportAtlasQuality").fill("47");
  await dialog.locator("#exportAtlasOk").click();
  let nameDialog = page.locator('gnumarus-shell [data-testid="atlas-export-name-dialog"]');
  await expect(nameDialog).toBeVisible();
  await nameDialog.locator('[data-testid="atlas-export-name-input"]').fill("atlas-one");
  await nameDialog.locator('[data-testid="atlas-export-name-ok"]').click();
  await waitForToast(page, "Exported 2 files to atlas-one");
  const firstState = await firstStub.state();
  expect(firstState.files["atlas-one/tile_0_0.webp"]?.type).toBe("image/webp");

  // Change the dialog without exporting; repeat must use the saved settings.
  dialog = await openAtlasExportTab(page);
  await expect(dialog.locator("#exportAtlasFormat")).toHaveValue("image/webp");
  await dialog.locator("#exportAtlasFormat").selectOption("image/png");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  const secondStub = await stubAtlasExportDirectory(page);
  await page.keyboard.press("Control+Alt+Shift+E");
  nameDialog = page.locator('gnumarus-shell [data-testid="atlas-export-name-dialog"]');
  await expect(nameDialog).toBeVisible();
  await expect(nameDialog.locator('[data-testid="atlas-export-name-input"]')).toHaveValue("atlas-one");
  await nameDialog.locator('[data-testid="atlas-export-name-input"]').fill("atlas-two");
  await nameDialog.locator('[data-testid="atlas-export-name-ok"]').click();
  await waitForToast(page, "Exported 2 files to atlas-two");
  const state = await secondStub.state();
  expect(state.dirCalls).toContainEqual({ name: "atlas-two", create: true });
  expect(state.files["atlas-two/tile_0_0.webp"]?.type).toBe("image/webp");
  expect(state.files["atlas-two/atlas.html"]).toBeDefined();
});

test("atlas export shows the loading spinner until finished @recent", async ({ page }) => {
  await setupAtlas(page);
  await stubAtlasExportDirectory(page);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: Record<string, unknown> } };
    if (root.__gnumarus?.shell !== undefined) {
      root.__gnumarus.shell["projectLoadingMinMs"] = 3000;
    }
  });
  const dialog = await openAtlasExportTab(page);
  await dialog.locator("#exportAtlasOk").click();
  const nameDialog = page.locator('gnumarus-shell [data-testid="atlas-export-name-dialog"]');
  await expect(nameDialog).toBeVisible();
  await nameDialog.locator('[data-testid="atlas-export-name-ok"]').click();
  await expect(nameDialog).toBeHidden();
  const overlay = page.locator('[data-testid="project-loading-overlay"]');
  await expect(overlay).toBeVisible({ timeout: 3000 });
  await expect(overlay).toContainText("Exporting...");
  await page.waitForTimeout(400);
  await expect(overlay).toBeVisible();
  await expect(overlay).toBeHidden({ timeout: 15000 });
  await waitForToast(page, "Exported 2 files to AT1");
});

test("Export atlas tab explains when the project has no atlas @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const dialog = await openAtlasExportTab(page);
  await expect(dialog.locator('[data-testid="export-atlas-empty"]')).toBeVisible();
  await expect(dialog.locator('[data-testid="export-atlas-select"]')).toHaveCount(0);
  await expect(dialog.locator('[data-testid="export-atlas-ok"]')).toBeDisabled();
});
