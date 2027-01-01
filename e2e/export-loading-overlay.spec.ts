import { expect, test } from "@playwright/test";
import {
  acceptSheetNameDialog,
  addFrames,
  loadBlankProject,
  paintLayerRect,
  stubProjectDirectory,
  stubSaveFilePicker,
} from "./e2e-helpers";

async function setMinLoadingMs(page: import("@playwright/test").Page, ms: number): Promise<void> {
  await page.evaluate((value: number) => {
    const root = window as unknown as { __gnumarus?: { shell?: Record<string, unknown> } };
    if (root.__gnumarus?.shell !== undefined) {
      root.__gnumarus.shell["projectLoadingMinMs"] = value;
    }
  }, ms);
}

async function openExportDialog(page: import("@playwright/test").Page): Promise<import("@playwright/test").Locator> {
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.locator("gnumarus-shell .menubar .dropdown").getByRole("button", { name: "Export" }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

async function exportedBlob(page: import("@playwright/test").Page): Promise<{ fileName: string | null; type: string } | null> {
  return page.evaluate(() => {
    const root = window as unknown as {
      __gnumarusExportTest?: { fileName: string | null; blob: Blob | null };
    };
    const state = root.__gnumarusExportTest;
    if (state === undefined || state.blob === null) {
      return null;
    }
    return { fileName: state.fileName, type: state.blob.type };
  });
}

async function expectSpinnerDuringExport(page: import("@playwright/test").Page, timeoutMs = 15000): Promise<void> {
  const overlay = page.locator('[data-testid="project-loading-overlay"]');
  await expect(overlay).toBeVisible({ timeout: 3000 });
  await expect(overlay).toContainText("Exporting...");
  await page.waitForTimeout(350);
  await expect(overlay).toBeVisible();
  await expect(overlay).toBeHidden({ timeout: timeoutMs });
}

test("still frame export shows the spinner only after the save picker and hides when done @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.evaluate(() => {
    const root = window as unknown as {
      showSaveFilePicker?: (options?: { suggestedName?: string }) => Promise<unknown>;
      __gnumarusExportTest?: { fileName: string | null; blob: Blob | null };
      __gnumarusPickerGate?: { started: boolean; release: (() => void) | null };
    };
    const state: { fileName: string | null; blob: Blob | null } = { fileName: null, blob: null };
    root.__gnumarusExportTest = state;
    const gate: { started: boolean; release: (() => void) | null } = { started: false, release: null };
    root.__gnumarusPickerGate = gate;
    root.showSaveFilePicker = async (options?: { suggestedName?: string }) => {
      gate.started = true;
      await new Promise<void>((resolve) => {
        gate.release = resolve;
      });
      const name = options?.suggestedName ?? "export.bin";
      return {
        createWritable: async () => ({
          write: async (data: string | Blob): Promise<void> => {
            state.fileName = name;
            state.blob = data instanceof Blob ? data : new Blob([data]);
          },
          close: async (): Promise<void> => {},
        }),
      };
    };
  });
  await setMinLoadingMs(page, 4000);
  const dialog = await openExportDialog(page);
  await dialog.locator("#exportOk").click();
  await expect(dialog).toBeHidden();
  const overlay = page.locator('[data-testid="project-loading-overlay"]');
  // No export work starts until the destination picker resolves, so the
  // spinner stays hidden while the OS dialog is still pending.
  await expect.poll(() =>
    page.evaluate(() => {
      const state = (window as unknown as { __gnumarusPickerGate?: { started: boolean } }).__gnumarusPickerGate;
      return state?.started === true;
    }),
  ).toBe(true);
  await expect(overlay).toBeHidden();
  await page.evaluate(() => {
    const gate = (window as unknown as { __gnumarusPickerGate?: { release: (() => void) | null } }).__gnumarusPickerGate;
    gate?.release?.();
  });
  await expectSpinnerDuringExport(page);
  await expect(page.locator("gnumarus-shell .statusbar")).toContainText("Exported");
  const blob = await exportedBlob(page);
  expect(blob?.fileName).toBe("Untitled-frame-1.png");
  expect(blob?.type).toBe("image/png");
});

test("failed export hides the spinner and reports the error @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.evaluate(() => {
    const root = window as unknown as { showSaveFilePicker?: () => Promise<unknown> };
    root.showSaveFilePicker = async () => ({
      createWritable: async () => ({
        write: async (): Promise<void> => {
          throw new Error("disk full");
        },
        close: async (): Promise<void> => {},
      }),
    });
  });
  await setMinLoadingMs(page, 2000);
  const dialog = await openExportDialog(page);
  await dialog.locator("#exportOk").click();
  const overlay = page.locator('[data-testid="project-loading-overlay"]');
  await expect(overlay).toBeVisible({ timeout: 3000 });
  await expect(overlay).toContainText("Exporting...");
  await expect(overlay).toBeHidden({ timeout: 10000 });
  await expect(page.locator("gnumarus-shell .statusbar")).toContainText("Export failed: disk full");
});

test("GIF animation export shows the spinner until finished @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await addFrames(page, 1);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="1"]').click();
  await paintLayerRect(page, "#0000ff", 0, 0, 63, 63);
  await stubSaveFilePicker(page);
  await setMinLoadingMs(page, 4000);
  const dialog = await openExportDialog(page);
  await dialog.getByRole("tab", { name: "Export animation" }).click();
  await dialog.locator("select#exportAnimatedFormat").selectOption("gif");
  await dialog.locator("#exportAnimatedOk").click();
  await expectSpinnerDuringExport(page);
  await expect(page.locator("gnumarus-shell .statusbar")).toContainText("Exported");
  expect((await exportedBlob(page))?.type).toBe("image/gif");
});

test("video animation export shows the spinner until finished @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await addFrames(page, 1);
  await paintLayerRect(page, "#ff0000", 0, 0, 63, 63);
  await page.locator('gnumarus-shell [data-testid="anim-frame"][data-frame="1"]').click();
  await paintLayerRect(page, "#0000ff", 0, 0, 63, 63);
  await stubSaveFilePicker(page);
  await setMinLoadingMs(page, 4000);
  const dialog = await openExportDialog(page);
  await dialog.getByRole("tab", { name: "Export animation" }).click();
  await dialog.locator("select#exportAnimatedFormat").selectOption("webm-video");
  await dialog.locator("#exportAnimatedOk").click();
  await expectSpinnerDuringExport(page, 30000);
  await expect(page.locator("gnumarus-shell .statusbar")).toContainText("Exported");
  const blob = await exportedBlob(page);
  expect(blob?.fileName).toMatch(/\.webm$/);
  expect(blob?.type).toBe("video/webm");
});

test("spritesheet export shows the spinner until finished @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await stubSaveFilePicker(page);
  await setMinLoadingMs(page, 4000);
  const dialog = await openExportDialog(page);
  await dialog.locator('[data-testid="export-tab-sheet"]').click();
  await dialog.locator("select#exportSheetSource").selectOption("all");
  await dialog.getByRole("checkbox", { name: "Export animation data" }).uncheck();
  await dialog.locator("#exportSheetOk").click();
  await expectSpinnerDuringExport(page);
  await expect(page.locator("gnumarus-shell .statusbar")).toContainText("Exported");
  const blob = await exportedBlob(page);
  expect(blob?.fileName).toBe("Untitled-sheet.png");
  expect(blob?.type).toBe("image/png");
});

test("spritesheet with animation data shows the spinner before the name dialog and while saving @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await stubProjectDirectory(page, "SheetDir");
  await setMinLoadingMs(page, 3000);
  const dialog = await openExportDialog(page);
  await dialog.locator('[data-testid="export-tab-sheet"]').click();
  await dialog.locator("select#exportSheetSource").selectOption("all");
  await dialog.locator("#exportSheetOk").click();
  await expect(dialog).toBeHidden();
  const overlay = page.locator('[data-testid="project-loading-overlay"]');
  await expect(overlay).toBeVisible({ timeout: 3000 });
  await expect(overlay).toContainText("Exporting...");
  await expect(page.locator('gnumarus-shell [data-testid="sheet-name-dialog"]')).toBeHidden();
  await page.waitForTimeout(300);
  await expect(overlay).toBeVisible();
  await expect(page.locator('gnumarus-shell [data-testid="sheet-name-dialog"]')).toBeVisible({ timeout: 10000 });
  await expect(overlay).toBeHidden();
  await acceptSheetNameDialog(page, "my-sheet");
  await expect(overlay).toBeVisible({ timeout: 3000 });
  await expect(overlay).toContainText("Exporting...");
  await expect(overlay).toBeHidden({ timeout: 10000 });
  await expect(page.locator("gnumarus-shell .statusbar")).toContainText("Exported 2 files to SheetDir");
});

test("full project export shows the spinner until finished @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await stubSaveFilePicker(page);
  await setMinLoadingMs(page, 4000);
  const dialog = await openExportDialog(page);
  await dialog.locator('[data-testid="export-tab-full"]').click();
  await dialog.locator("#exportFullProjectOk").click();
  await expectSpinnerDuringExport(page);
  await expect(page.locator("gnumarus-shell .statusbar")).toContainText("Exported");
  const blob = await exportedBlob(page);
  expect(blob?.fileName).toBe("Untitled.gpp");
  expect(blob?.type).toBe("application/zip");
});
