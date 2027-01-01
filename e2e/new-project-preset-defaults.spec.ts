import { expect, test, type Page } from "@playwright/test";
import { selectTool } from "./e2e-helpers";

interface NewProjectState {
  brushPreset: string;
  tool: string;
  backgroundMode: string;
  backgroundColor: string;
  backgroundPaper: string;
  checkerMode: string;
}

async function readNewProjectState(page: Page): Promise<NewProjectState> {
  return page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        shell?: { brushPresetSelected(): string; tool: string };
        engine?: {
          getBackgroundSettings(): { mode: string; color: string; paperTexture: string };
          getCheckerSettings(): { mode: string };
        };
      };
    };
    const background = root.__gnumarus?.engine?.getBackgroundSettings();
    return {
      brushPreset: root.__gnumarus?.shell?.brushPresetSelected() ?? "",
      tool: root.__gnumarus?.shell?.tool ?? "",
      backgroundMode: background?.mode ?? "",
      backgroundColor: background?.color ?? "",
      backgroundPaper: background?.paperTexture ?? "",
      checkerMode: root.__gnumarus?.engine?.getCheckerSettings().mode ?? "",
    };
  });
}

async function createFromPreset(page: Page, name: string): Promise<void> {
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("button", { name: "New Project", exact: true }).click();
  const dialog = page.locator("gnumarus-shell dialog#newDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator("select#newPreset").selectOption(name);
  await expect(dialog.locator("select#newPreset")).toHaveValue(name);
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(dialog).toBeHidden();
}

test("pixel-art new-project presets select Pixel Hard (Pressure = Size), image-space checkerboard and the brush tool @recent", async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "gnumarus.settings.background.v1",
      JSON.stringify({ mode: "solid", color: "#123456", outOfCanvasColor: "#333333", paperTexture: "a" }),
    );
    window.localStorage.setItem(
      "gnumarus.settings.checker.v1",
      JSON.stringify({ mode: "screen", sizeX: 24, sizeY: 12, colorA: "#ff0000", colorB: "#00ff00" }),
    );
  });
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  for (const preset of ["pixel landscape", "pixel sprite small", "pixel sprite medium", "pixel sprite large"]) {
    await selectTool(page, "Eyedropper");
    expect((await readNewProjectState(page)).tool).toBe("eyedropper");
    await createFromPreset(page, preset);
    const state = await readNewProjectState(page);
    expect(state.tool).toBe("brush");
    expect(state.brushPreset).toBe("Pixel Hard (Pressure = Size)");
    expect(state.backgroundMode).toBe("checkerboard");
    expect(state.checkerMode).toBe("image");
  }
  const options = page.locator('gnumarus-shell [aria-label="Brush options"]');
  await expect(options.locator("select#brushPreset")).toHaveValue("Pixel Hard (Pressure = Size)");
});

test("digital painting new-project presets select Soft Round, white solid background and the brush tool @recent", async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "gnumarus.settings.background.v1",
      JSON.stringify({ mode: "checkerboard", color: "#808080", outOfCanvasColor: "#333333", paperTexture: "a" }),
    );
    window.localStorage.setItem(
      "gnumarus.settings.checker.v1",
      JSON.stringify({ mode: "screen", sizeX: 16, sizeY: 16, colorA: "#c7c7c7", colorB: "#949494" }),
    );
  });
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  for (const preset of ["digital painting lossless", "digital painting lossy"]) {
    await selectTool(page, "Eyedropper");
    await createFromPreset(page, preset);
    const state = await readNewProjectState(page);
    expect(state.tool).toBe("brush");
    expect(state.brushPreset).toBe("Soft Round");
    expect(state.backgroundMode).toBe("solid");
    expect(state.backgroundColor).toBe("#ffffff");
  }
  const options = page.locator('gnumarus-shell [aria-label="Brush options"]');
  await expect(options.locator("select#brushPreset")).toHaveValue("Soft Round");
});

test("notes and sketches new-project presets select Pencil, paper B background and the brush tool @recent", async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "gnumarus.settings.background.v1",
      JSON.stringify({ mode: "solid", color: "#123456", outOfCanvasColor: "#333333", paperTexture: "a" }),
    );
  });
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  for (const preset of ["Notes XLQ", "Sketches MQ", "Sketches HQ"]) {
    await selectTool(page, "Eyedropper");
    await createFromPreset(page, preset);
    const state = await readNewProjectState(page);
    expect(state.tool).toBe("brush");
    expect(state.brushPreset).toBe("Pencil");
    expect(state.backgroundMode).toBe("paper");
    expect(state.backgroundPaper).toBe("b");
    // The Pencil preset's bundled main and dual tips load for the new project.
    await expect
      .poll(() =>
        page.evaluate(() => {
          const root = window as unknown as {
            __gnumarus?: {
              engine?: {
                getPaintTipImage(): { width: number } | null;
                getPaintDualTip(): { tip: { width: number } } | null;
              };
            };
          };
          return {
            tip: root.__gnumarus?.engine?.getPaintTipImage()?.width ?? 0,
            dual: root.__gnumarus?.engine?.getPaintDualTip()?.tip.width ?? 0,
          };
        }),
      )
      .toEqual({ tip: 128, dual: 128 });
  }
  const options = page.locator('gnumarus-shell [aria-label="Brush options"]');
  await expect(options.locator("select#brushPreset")).toHaveValue("Pencil");
  const persisted = await page.evaluate(() => window.localStorage.getItem("gnumarus.settings.background.v1"));
  expect(persisted).toContain('"mode": "paper"');
  expect(persisted).toContain('"paperTexture": "b"');
});

test("custom new-project presets receive name-based brush and background defaults @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await selectTool(page, "Eyedropper");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("button", { name: "New Project", exact: true }).click();
  const dialog = page.locator("gnumarus-shell dialog#newDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator("select#newPreset").selectOption("");
  await dialog.locator("input#newWidth").fill("32");
  await dialog.locator("input#newHeight").fill("32");
  await dialog.getByRole("button", { name: "Save settings as preset" }).click();
  const nameDialog = page.locator('gnumarus-shell dialog[data-testid="new-file-preset-dialog"]');
  await expect(nameDialog).toBeVisible();
  await nameDialog.locator('[data-testid="new-file-preset-name"]').fill("pixel banner");
  await nameDialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(nameDialog).toBeHidden();
  await expect(dialog.locator("select#newPreset")).toHaveValue("pixel banner");
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(dialog).toBeHidden();
  const pixelState = await readNewProjectState(page);
  expect(pixelState.tool).toBe("brush");
  expect(pixelState.brushPreset).toBe("Pixel Hard (Pressure = Size)");
  expect(pixelState.backgroundMode).toBe("checkerboard");
  expect(pixelState.checkerMode).toBe("image");

  await selectTool(page, "Eyedropper");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("button", { name: "New Project", exact: true }).click();
  await expect(dialog).toBeVisible();
  await dialog.locator("select#newPreset").selectOption("");
  await dialog.locator("input#newWidth").fill("40");
  await dialog.locator("input#newHeight").fill("40");
  await dialog.getByRole("button", { name: "Save settings as preset" }).click();
  await expect(nameDialog).toBeVisible();
  await nameDialog.locator('[data-testid="new-file-preset-name"]').fill("digital painting banner");
  await nameDialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(nameDialog).toBeHidden();
  await expect(dialog.locator("select#newPreset")).toHaveValue("digital painting banner");
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(dialog).toBeHidden();
  const digitalState = await readNewProjectState(page);
  expect(digitalState.tool).toBe("brush");
  expect(digitalState.brushPreset).toBe("Soft Round");
  expect(digitalState.backgroundMode).toBe("solid");
  expect(digitalState.backgroundColor).toBe("#ffffff");
});
