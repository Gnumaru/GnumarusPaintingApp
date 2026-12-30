import { expect, test } from "@playwright/test";
import {
  EN_STRINGS,
  PT_BR_STRINGS,
} from "../src/i18n/GnumarusI18n";
import { stubProjectDirectory } from "./e2e-helpers";

interface ZoomMetricsState {
  outerWidth: number;
  innerWidth: number;
  devicePixelRatio: number;
}

const ZOOM_100: ZoomMetricsState = {
  outerWidth: 1280,
  innerWidth: 1280,
  devicePixelRatio: 1,
};

const ZOOM_125: ZoomMetricsState = {
  outerWidth: 1600,
  innerWidth: 1280,
  devicePixelRatio: 1.25,
};

const ZOOM_80: ZoomMetricsState = {
  outerWidth: 1024,
  innerWidth: 1280,
  devicePixelRatio: 0.8,
};

const WARNING_EN = EN_STRINGS["status.browserZoomWarning"];
const TITLE_EN = EN_STRINGS["dialog.browserZoomTitle"];
const ACK_EN = EN_STRINGS["btn.browserZoomAck"];

async function installZoomMetrics(
  page: import("@playwright/test").Page,
  initial: ZoomMetricsState,
): Promise<void> {
  await page.addInitScript((initialState: ZoomMetricsState) => {
    const state = { ...initialState };
    (window as unknown as { __gnumarusZoomTestState?: ZoomMetricsState }).__gnumarusZoomTestState = state;
    const define = (name: keyof ZoomMetricsState): void => {
      Object.defineProperty(window, name, {
        configurable: true,
        get: (): number => state[name],
      });
    };
    define("outerWidth");
    define("innerWidth");
    define("devicePixelRatio");
  }, initial);
}

async function setZoomMetrics(
  page: import("@playwright/test").Page,
  next: ZoomMetricsState,
): Promise<void> {
  await page.evaluate((state: ZoomMetricsState) => {
    const root = window as unknown as { __gnumarusZoomTestState?: ZoomMetricsState };
    if (root.__gnumarusZoomTestState === undefined) {
      throw new Error("zoom metrics state is missing");
    }
    Object.assign(root.__gnumarusZoomTestState, state);
    window.dispatchEvent(new Event("resize"));
  }, next);
}

async function waitForBoot(page: import("@playwright/test").Page): Promise<void> {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
}

function zoomDialog(page: import("@playwright/test").Page): import("@playwright/test").Locator {
  return page.locator("gnumarus-shell dialog#browserZoomDialog");
}

function toast(page: import("@playwright/test").Page): import("@playwright/test").Locator {
  return page.locator('gnumarus-shell [data-testid="toast"]');
}

test("page load at 100% shows no browser zoom warning @recent", async ({ page }) => {
  await installZoomMetrics(page, ZOOM_100);
  await waitForBoot(page);
  await expect(zoomDialog(page)).toBeHidden();
  await expect(toast(page)).toBeHidden();
});

test("page load above 100% shows the warning modal with one acknowledgment button @recent", async ({ page }) => {
  await installZoomMetrics(page, ZOOM_125);
  await waitForBoot(page);
  const dialog = zoomDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("h3")).toHaveText(TITLE_EN);
  await expect(dialog.locator("p")).toHaveText(WARNING_EN);
  await expect(dialog.getByRole("button")).toHaveCount(1);
  const ack = dialog.getByRole("button", { name: "I'm aware of the consequences", exact: true });
  await expect(ack).toBeVisible();
  await expect(toast(page)).toBeHidden();
  await ack.click();
  await expect(dialog).toBeHidden();
});

test("page load below 100% shows the warning modal @recent", async ({ page }) => {
  await installZoomMetrics(page, ZOOM_80);
  await waitForBoot(page);
  const dialog = zoomDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("p")).toHaveText(WARNING_EN);
  await expect(dialog.getByRole("button", { name: ACK_EN, exact: true })).toBeVisible();
  await expect(dialog.getByRole("button")).toHaveCount(1);
});

test("live zoom changes toast away from 100% without opening the modal @recent", async ({ page }) => {
  await installZoomMetrics(page, ZOOM_100);
  await waitForBoot(page);
  const toastLocator = toast(page);
  const dialog = zoomDialog(page);
  await expect(toastLocator).toBeHidden();
  await expect(dialog).toBeHidden();

  // Plain window resize at 100% stays silent.
  await setZoomMetrics(page, { outerWidth: 1200, innerWidth: 1280, devicePixelRatio: 1 });
  await page.waitForTimeout(150);
  await expect(toastLocator).toBeHidden();

  // Zooming in to 125% shows the warning toast only.
  await setZoomMetrics(page, ZOOM_125);
  await expect(toastLocator).toBeVisible();
  await expect(toastLocator).toHaveText(WARNING_EN);
  await expect(dialog).toBeHidden();
  await expect(toastLocator).toBeHidden({ timeout: 5_000 });

  // Returning to 100% is silent.
  await setZoomMetrics(page, ZOOM_100);
  await page.waitForTimeout(150);
  await expect(toastLocator).toBeHidden();

  // Zooming out below 100% also toasts.
  await setZoomMetrics(page, ZOOM_80);
  await expect(toastLocator).toBeVisible();
  await expect(toastLocator).toHaveText(WARNING_EN);
  await expect(dialog).toBeHidden();

  // Resizing the window while still zoomed does not retoast.
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarusZoomTestState?: ZoomMetricsState };
    if (root.__gnumarusZoomTestState !== undefined) {
      root.__gnumarusZoomTestState.outerWidth = 960;
    }
  });
  // Dismiss the current toast so the resize check cannot pass on a stale one.
  await page.evaluate(() => {
    const shell = window as unknown as { __gnumarus?: { shell?: { toastMessage: string } } };
    if (shell.__gnumarus?.shell !== undefined) {
      shell.__gnumarus.shell.toastMessage = "";
    }
  });
  await expect(toastLocator).toBeHidden();
  await setZoomMetrics(page, { outerWidth: 960, innerWidth: 1280, devicePixelRatio: 0.8 });
  await page.waitForTimeout(150);
  await expect(toastLocator).toBeHidden();
});

test("creating a new project at non-100% shows the warning modal again @recent", async ({ page }) => {
  await installZoomMetrics(page, ZOOM_125);
  await waitForBoot(page);
  const dialog = zoomDialog(page);
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: ACK_EN, exact: true }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("button", { name: "New Project", exact: true }).click();
  const newDialog = page.locator("gnumarus-shell dialog#newDialog");
  await expect(newDialog).toBeVisible();
  await newDialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(newDialog).toBeHidden();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("p")).toHaveText(WARNING_EN);
  await expect(dialog.getByRole("button")).toHaveCount(1);
  await expect(dialog.getByRole("button", { name: ACK_EN, exact: true })).toBeVisible();
});

test("opening an existing project at non-100% shows the warning modal @recent", async ({ page }) => {
  await installZoomMetrics(page, ZOOM_125);
  await waitForBoot(page);
  const dialog = zoomDialog(page);
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: ACK_EN, exact: true }).click();
  await expect(dialog).toBeHidden();

  await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  await expect(dialog).toBeHidden();

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("button", { name: "Open Project" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("p")).toHaveText(WARNING_EN);
  await expect(dialog.getByRole("button")).toHaveCount(1);
  await expect(dialog.getByRole("button", { name: ACK_EN, exact: true })).toBeVisible();
});

test("browser zoom warning modal and toast are localized in Brazilian Portuguese @recent", async ({ page }) => {
  await installZoomMetrics(page, ZOOM_125);
  await page.addInitScript(() => {
    window.localStorage.setItem("gnumarus.settings.locale.v1", JSON.stringify({ locale: "pt-BR" }));
  });
  await waitForBoot(page);
  const dialog = zoomDialog(page);
  const warningPt = PT_BR_STRINGS["status.browserZoomWarning"];
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("h3")).toHaveText(PT_BR_STRINGS["dialog.browserZoomTitle"]);
  await expect(dialog.locator("p")).toHaveText(warningPt);
  await expect(dialog.getByRole("button")).toHaveCount(1);
  await expect(dialog.getByRole("button", { name: ACK_EN, exact: true })).toHaveCount(0);
  const ack = dialog.getByRole("button", {
    name: PT_BR_STRINGS["btn.browserZoomAck"],
    exact: true,
  });
  await expect(ack).toBeVisible();
  await ack.click();
  await expect(dialog).toBeHidden();

  await setZoomMetrics(page, ZOOM_100);
  await page.waitForTimeout(150);
  await expect(toast(page)).toBeHidden();
  await setZoomMetrics(page, ZOOM_80);
  const toastLocator = toast(page);
  await expect(toastLocator).toBeVisible();
  await expect(toastLocator).toHaveText(warningPt);
  await expect(dialog).toBeHidden();
});
