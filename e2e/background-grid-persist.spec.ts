import { expect, test } from "@playwright/test";
import { loadBlankProject, stubProjectDirectory } from "./e2e-helpers";

interface CanvasSettingsSnapshot {
  background: { mode: string; color: string; outOfCanvasColor: string; paperTexture: string };
  checker: { mode: string; sizeX: number; sizeY: number; colorA: string; colorB: string };
  grid: { minZoom: number; opacityPercent: number };
}

const FAVORITE_SETTINGS: CanvasSettingsSnapshot = {
  background: { mode: "paper", color: "#ffffff", outOfCanvasColor: "#123456", paperTexture: "b" },
  checker: { mode: "screen", sizeX: 24, sizeY: 12, colorA: "#ff0000", colorB: "#00ff00" },
  grid: { minZoom: 4, opacityPercent: 55 },
};

const LOCAL_DEFAULTS: CanvasSettingsSnapshot = {
  background: { mode: "checkerboard", color: "#808080", outOfCanvasColor: "#333333", paperTexture: "a" },
  checker: { mode: "image", sizeX: 16, sizeY: 16, colorA: "#c7c7c7", colorB: "#949494" },
  grid: { minZoom: 10, opacityPercent: 100 },
};

const LEGACY_LOCAL_SETTINGS: CanvasSettingsSnapshot = {
  background: { mode: "solid", color: "#abcdef", outOfCanvasColor: "#654321", paperTexture: "a" },
  checker: { mode: "screen", sizeX: 20, sizeY: 8, colorA: "#112233", colorB: "#445566" },
  grid: { minZoom: 6, opacityPercent: 33 },
};

async function openSettings(
  page: import("@playwright/test").Page,
): Promise<import("@playwright/test").Locator> {
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  const dialog = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

async function applySettings(
  page: import("@playwright/test").Page,
  dialog: import("@playwright/test").Locator,
  settings: CanvasSettingsSnapshot,
): Promise<void> {
  // Checker rows are only visible in checkerboard mode, so set them first.
  if (await dialog.locator("select#backgroundMode").inputValue() !== "checkerboard") {
    await dialog.locator("select#backgroundMode").selectOption("checkerboard");
  }
  await dialog.locator("select#checkerMode").selectOption(settings.checker.mode);
  await dialog.locator("input#checkerSizeX").fill(String(settings.checker.sizeX));
  await dialog.locator("input#checkerSizeY").fill(String(settings.checker.sizeY));
  await page.evaluate(
    ({ colorA, colorB, bg, outOfCanvas }) => {
      const shell = (
        window as unknown as {
          __gnumarus?: {
            shell?: {
              setCheckerColorA(hex: string): void;
              setCheckerColorB(hex: string): void;
              setBackgroundColor(hex: string): void;
              setOutOfCanvasColor(hex: string): void;
            };
          };
        }
      ).__gnumarus?.shell;
      shell?.setCheckerColorA(colorA);
      shell?.setCheckerColorB(colorB);
      shell?.setBackgroundColor(bg);
      shell?.setOutOfCanvasColor(outOfCanvas);
    },
    {
      colorA: settings.checker.colorA,
      colorB: settings.checker.colorB,
      bg: settings.background.color,
      outOfCanvas: settings.background.outOfCanvasColor,
    },
  );
  await dialog.locator("select#backgroundMode").selectOption("paper");
  await dialog.locator("select#backgroundPaper").selectOption(settings.background.paperTexture);
  await dialog.locator("select#backgroundMode").selectOption(settings.background.mode);
  const gridPercent = Math.round(settings.grid.minZoom * 100);
  await dialog
    .locator("input#gridMinZoom")
    .fill(String(gridPercent));
  await dialog
    .locator("input#gridOpacity")
    .fill(String(settings.grid.opacityPercent));
}

async function readEngineSettings(
  page: import("@playwright/test").Page,
): Promise<CanvasSettingsSnapshot> {
  return page.evaluate(() => {
    const engine = (
      window as unknown as {
        __gnumarus?: {
          engine?: {
            getBackgroundSettings(): { mode: string; color: string; outOfCanvasColor: string; paperTexture: string };
            getCheckerSettings(): { mode: string; sizeX: number; sizeY: number; colorA: string; colorB: string };
            getGridMinZoom(): number;
            getGridOpacityPercent(): number;
          };
        };
      }
    ).__gnumarus?.engine;
    return {
      background: engine?.getBackgroundSettings() ?? {
        mode: "missing",
        color: "",
        outOfCanvasColor: "",
        paperTexture: "",
      },
      checker: engine?.getCheckerSettings() ?? {
        mode: "missing",
        sizeX: 0,
        sizeY: 0,
        colorA: "",
        colorB: "",
      },
      grid: {
        minZoom: engine?.getGridMinZoom() ?? -1,
        opacityPercent: engine?.getGridOpacityPercent() ?? -1,
      },
    };
  });
}

async function readShellSettings(
  page: import("@playwright/test").Page,
): Promise<CanvasSettingsSnapshot> {
  return page.evaluate(() => {
    const shell = (
      window as unknown as {
        __gnumarus?: {
          shell?: {
            backgroundMode: string;
            backgroundColor: string;
            outOfCanvasColor: string;
            backgroundPaper: string;
            checkerMode: string;
            checkerSizeX: number;
            checkerSizeY: number;
            checkerColorA: string;
            checkerColorB: string;
            gridMinZoom: number;
            gridOpacity: number;
          };
        };
      }
    ).__gnumarus?.shell;
    return {
      background: {
        mode: shell?.backgroundMode ?? "missing",
        color: shell?.backgroundColor ?? "",
        outOfCanvasColor: shell?.outOfCanvasColor ?? "",
        paperTexture: shell?.backgroundPaper ?? "",
      },
      checker: {
        mode: shell?.checkerMode ?? "missing",
        sizeX: shell?.checkerSizeX ?? 0,
        sizeY: shell?.checkerSizeY ?? 0,
        colorA: shell?.checkerColorA ?? "",
        colorB: shell?.checkerColorB ?? "",
      },
      grid: {
        minZoom: shell?.gridMinZoom ?? -1,
        opacityPercent: shell?.gridOpacity ?? -1,
      },
    };
  });
}

async function readStoredCanvasSettings(
  page: import("@playwright/test").Page,
): Promise<{
  background: string | null;
  checker: string | null;
  grid: string | null;
}> {
  return page.evaluate(() => ({
    background: window.localStorage.getItem("gnumarus.settings.background.v1"),
    checker: window.localStorage.getItem("gnumarus.settings.checker.v1"),
    grid: window.localStorage.getItem("gnumarus.settings.grid.v1"),
  }));
}

test("background, checkerboard and grid settings persist in the project across machines @recent", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);

  let dialog = await openSettings(page);
  await applySettings(page, dialog, FAVORITE_SETTINGS);
  await dialog.getByRole("button", { name: "Close" }).click();

  expect(await readEngineSettings(page)).toEqual(FAVORITE_SETTINGS);
  expect(await readShellSettings(page)).toEqual(FAVORITE_SETTINGS);

  const project = await stubProjectDirectory(page, "MockProject");
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");

  const saved = JSON.parse((await project.writtenProject()) ?? "{}") as {
    background?: unknown;
    checker?: unknown;
    grid?: unknown;
  };
  expect(saved.background).toEqual(FAVORITE_SETTINGS.background);
  expect(saved.checker).toEqual(FAVORITE_SETTINGS.checker);
  expect(saved.grid).toEqual(FAVORITE_SETTINGS.grid);

  // Simulate another computer: different local settings and empty storage.
  dialog = await openSettings(page);
  await applySettings(page, dialog, LOCAL_DEFAULTS);
  await dialog.getByRole("button", { name: "Close" }).click();
  expect(await readEngineSettings(page)).toEqual(LOCAL_DEFAULTS);
  await page.evaluate(() => window.localStorage.clear());
  expect(await readStoredCanvasSettings(page)).toEqual({ background: null, checker: null, grid: null });

  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");

  expect(await readEngineSettings(page)).toEqual(FAVORITE_SETTINGS);
  expect(await readShellSettings(page)).toEqual(FAVORITE_SETTINGS);

  const stored = await readStoredCanvasSettings(page);
  expect(JSON.parse(stored.background ?? "{}")).toEqual(FAVORITE_SETTINGS.background);
  expect(JSON.parse(stored.checker ?? "{}")).toEqual(FAVORITE_SETTINGS.checker);
  expect(JSON.parse(stored.grid ?? "{}")).toEqual(FAVORITE_SETTINGS.grid);

  dialog = await openSettings(page);
  await expect(dialog.locator("select#backgroundMode")).toHaveValue("paper");
  await expect(dialog.locator("select#backgroundPaper")).toHaveValue("b");
  await expect(dialog.locator("input#gridMinZoom")).toHaveValue("400");
  await expect(dialog.locator("input#gridOpacity")).toHaveValue("55");
  await dialog.getByRole("button", { name: "Close" }).click();
});

test("legacy projects without background or grid sections keep the current settings @recent", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.evaluate(() => {
    const shell = (
      window as unknown as {
        __gnumarus?: {
          shell?: { setProjectStorage(l: boolean, q: number, f: string, p: number, b: number, pf: string): void };
        };
      }
    ).__gnumarus?.shell;
    shell?.setProjectStorage(true, 95, "webp", 9, 95, "json");
  });
  const project = await stubProjectDirectory(page, "LegacyProject");
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to LegacyProject");

  const raw = JSON.parse((await project.writtenProject()) ?? "{}") as Record<string, unknown>;
  delete raw["background"];
  delete raw["checker"];
  delete raw["grid"];
  await project.seedFile("project.json", Array.from(new TextEncoder().encode(JSON.stringify(raw))));

  const dialog = await openSettings(page);
  await applySettings(page, dialog, LEGACY_LOCAL_SETTINGS);
  await dialog.getByRole("button", { name: "Close" }).click();
  expect(await readEngineSettings(page)).toEqual(LEGACY_LOCAL_SETTINGS);
  const storedBefore = await readStoredCanvasSettings(page);

  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened LegacyProject");

  expect(await readEngineSettings(page)).toEqual(LEGACY_LOCAL_SETTINGS);
  expect(await readShellSettings(page)).toEqual(LEGACY_LOCAL_SETTINGS);
  expect(await readStoredCanvasSettings(page)).toEqual(storedBefore);
});
