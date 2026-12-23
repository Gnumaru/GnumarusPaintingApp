import { expect, test } from "@playwright/test";
import { loadBlankProject, stubProjectDirectory, stubSaveFilePicker } from "./e2e-helpers";

test("saving a project shows a Project saved toast with one-decimal seconds on first save and resave @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await stubProjectDirectory(page, "TimedProject");
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        shell?: {
          showToast(message: string): void;
          writeProjectToDirectory(...args: unknown[]): Promise<void>;
        };
      };
    };
    const shell = root.__gnumarus?.shell;
    if (shell === undefined) {
      throw new Error("shell unavailable");
    }
    const state = { toasts: [] as string[] };
    (window as unknown as { __saveTimingToasts?: string[] }).__saveTimingToasts = state.toasts;
    const originalToast = shell.showToast.bind(shell);
    shell.showToast = (message: string): void => {
      state.toasts.push(message);
      originalToast(message);
    };
    const originalWrite = shell.writeProjectToDirectory.bind(shell);
    shell.writeProjectToDirectory = async (...args: unknown[]): Promise<void> => {
      await new Promise<void>((resolve) => setTimeout(resolve, 120));
      await originalWrite(...args);
    };
  });

  const toastMessages = (): Promise<string[]> =>
    page.evaluate(() => (window as unknown as { __saveTimingToasts?: string[] }).__saveTimingToasts ?? []);
  const checkSavedToast = (message: string | undefined): number => {
    expect(message).toMatch(/^Project saved \(\d+\.\d secs\)$/);
    return Number(/\((\d+\.\d) secs\)/.exec(message ?? "")?.[1] ?? 0);
  };

  await page.keyboard.press("Control+s");
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to TimedProject");
  await expect(page.locator('gnumarus-shell [data-testid="toast"]')).toHaveText(/^Project saved \(\d+\.\d secs\)$/);
  await expect.poll(async () => (await toastMessages()).length).toBe(1);
  expect(checkSavedToast((await toastMessages())[0])).toBeGreaterThanOrEqual(0.1);

  // Re-save into the same folder shows the timed toast again.
  await page.keyboard.press("Control+s");
  await expect.poll(async () => (await toastMessages()).length).toBe(2);
  const messages = await toastMessages();
  expect(checkSavedToast(messages[0])).toBeGreaterThanOrEqual(0.1);
  expect(checkSavedToast(messages[1])).toBeGreaterThanOrEqual(0.1);
  await expect(page.locator('gnumarus-shell [data-testid="toast"]')).toHaveText(/^Project saved \(\d+\.\d secs\)$/);
});

test("exporting shows a toast with elapsed seconds for frame and full-project exports @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await stubSaveFilePicker(page);

  await page.getByRole("button", { name: "File" }).click();
  await page.locator("gnumarus-shell .menubar .dropdown").getByRole("button", { name: "Export project", exact: true }).click();
  const dialog = page.locator("gnumarus-shell dialog#exportDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator("#exportOk").click();
  await expect(page.locator('gnumarus-shell [data-testid="toast"]')).toHaveText(
    /^Exported .+ \(\d+\.\d secs\)$/,
  );

  await page.getByRole("button", { name: "File" }).click();
  await page.locator("gnumarus-shell .menubar .dropdown").getByRole("button", { name: "Export project", exact: true }).click();
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="export-tab-full"]').click();
  await dialog.locator("#exportFullProjectOk").click();
  await expect(page.locator('gnumarus-shell [data-testid="toast"]')).toHaveText(
    /^Exported .+\.gpp \(\d+\.\d secs\)$/,
  );
});
