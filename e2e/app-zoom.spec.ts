import { expect, test } from "@playwright/test";

const APP_ZOOM_KEY = "gnumarus.settings.appZoom.v1";
const HINT_EN = "Scale the entire interface from 50% to 500% (100% is normal).";
const HINT_PT = "Escala a interface inteira de 50% a 500% (100% é o normal).";

function cssZoom(page: import("@playwright/test").Page): Promise<string> {
  return page.evaluate(() => document.documentElement.style.zoom);
}

async function openSettings(page: import("@playwright/test").Page): Promise<import("@playwright/test").Locator> {
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  const dialog = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

test("app zoom setting defaults to 100, mirrors between editor bar and Settings, and drives CSS zoom @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  expect(await cssZoom(page)).toBe("1");

  const editorBar = page.locator('gnumarus-shell [data-testid="editor-options"]');
  const editorInput = editorBar.locator('[data-testid="editor-app-zoom"]');
  await expect(editorInput).toBeVisible();
  await expect(editorInput).toHaveAttribute("min", "50");
  await expect(editorInput).toHaveAttribute("max", "500");
  await expect(editorInput).toHaveAttribute("title", HINT_EN);
  await expect(editorInput).toHaveValue("100");
  await expect(editorInput.locator("xpath=ancestor::label[1]")).toContainText("UI zoom");

  let dialog = await openSettings(page);
  const settingsInput = dialog.locator('[data-testid="app-zoom"]');
  await expect(settingsInput.locator("xpath=ancestor::label[1]")).toContainText("UI zoom");
  await expect(settingsInput).toHaveAttribute("min", "50");
  await expect(settingsInput).toHaveAttribute("max", "500");
  await expect(settingsInput).toHaveAttribute("title", HINT_EN);
  await expect(settingsInput).toHaveValue("100");
  await expect(settingsInput.locator("xpath=ancestor::label[1]")).toHaveAttribute("title", HINT_EN);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await editorInput.fill("120");
  expect(await cssZoom(page)).toBe("1.2");
  await expect(editorInput).toHaveValue("120");
  expect(await page.evaluate((key) => window.localStorage.getItem(key), APP_ZOOM_KEY)).toContain('"percent": 120');

  dialog = await openSettings(page);
  await expect(dialog.locator('[data-testid="app-zoom"]')).toHaveValue("120");
  await dialog.locator('[data-testid="app-zoom"]').fill("150");
  expect(await cssZoom(page)).toBe("1.5");
  expect(await page.evaluate((key) => window.localStorage.getItem(key), APP_ZOOM_KEY)).toContain('"percent": 150');
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(editorInput).toHaveValue("150");

  await page.reload();
  await page.waitForSelector("gnumarus-shell canvas");
  expect(await cssZoom(page)).toBe("1.5");
  await expect(editorInput).toHaveValue("150");
  await expect(page.locator("gnumarus-shell dialog#browserZoomDialog")).toBeHidden();
  dialog = await openSettings(page);
  await expect(dialog.locator('[data-testid="app-zoom"]')).toHaveValue("150");
});

test("app zoom below and above 100 keeps the shell filling the viewport @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const editorInput = page.locator('gnumarus-shell [data-testid="editor-options"] [data-testid="editor-app-zoom"]');
  for (const percent of ["90", "120"]) {
    await editorInput.fill(percent);
    await expect(editorInput).toHaveValue(percent);
    const readLayout = (): Promise<{
      width: number;
      height: number;
      left: number;
      top: number;
      statusBottom: number;
      layersRight: number;
      hostLeft: number;
      hostTop: number;
      hostWidth: number;
      hostHeight: number;
      canvasWidth: number;
      canvasHeight: number;
      canvasLeft: number;
      canvasTop: number;
      backingWidth: number;
      backingHeight: number;
      dpr: number;
      viewportWidth: number;
      viewportHeight: number;
    } | null> =>
      page.evaluate(() => {
        const shell = document.querySelector("gnumarus-shell");
        const root = shell?.shadowRoot ?? null;
        if (shell === null || root === null) {
          return null;
        }
        const shellRect = shell.getBoundingClientRect();
        const status = root.querySelector(".statusbar");
        const layers = root.querySelector(".layers-panel");
        const host = root.getElementById("canvasHost");
        const canvas = host?.querySelector("canvas") ?? null;
        if (status === null || layers === null || host === null || canvas === null) {
          return null;
        }
        const statusRect = status.getBoundingClientRect();
        const layersRect = layers.getBoundingClientRect();
        const hostRect = host.getBoundingClientRect();
        const canvasRect = canvas.getBoundingClientRect();
        return {
          width: shellRect.width,
          height: shellRect.height,
          left: shellRect.left,
          top: shellRect.top,
          statusBottom: statusRect.bottom,
          layersRight: layersRect.right,
          hostLeft: hostRect.left,
          hostTop: hostRect.top,
          hostWidth: hostRect.width,
          hostHeight: hostRect.height,
          canvasWidth: canvasRect.width,
          canvasHeight: canvasRect.height,
          canvasLeft: canvasRect.left,
          canvasTop: canvasRect.top,
          backingWidth: canvas.width,
          backingHeight: canvas.height,
          dpr: Math.min(2, window.devicePixelRatio || 1),
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
        };
      });
    await expect
      .poll(async () => {
        const layout = await readLayout();
        if (layout === null) {
          return false;
        }
        const close = (a: number, b: number): boolean => Math.abs(a - b) < 1;
        return (
          close(layout.width, layout.viewportWidth) &&
          close(layout.height, layout.viewportHeight) &&
          close(layout.left, 0) &&
          close(layout.top, 0) &&
          close(layout.statusBottom, layout.viewportHeight) &&
          close(layout.layersRight, layout.viewportWidth) &&
          close(layout.canvasWidth, layout.hostWidth) &&
          close(layout.canvasHeight, layout.hostHeight) &&
          close(layout.canvasLeft, layout.hostLeft) &&
          close(layout.canvasTop, layout.hostTop) &&
          layout.canvasLeft <= layout.hostLeft + 0.5 &&
          layout.canvasTop <= layout.hostTop + 0.5 &&
          layout.canvasLeft + layout.canvasWidth >= layout.hostLeft + layout.hostWidth - 0.01 &&
          layout.canvasTop + layout.canvasHeight >= layout.hostTop + layout.hostHeight - 0.01 &&
          close(layout.backingWidth, layout.canvasWidth * layout.dpr) &&
          close(layout.backingHeight, layout.canvasHeight * layout.dpr)
        );
      })
      .toBe(true);
    const layout = await readLayout();
    if (layout === null) {
      throw new Error("layout unavailable");
    }
    expect(layout.width).toBeCloseTo(layout.viewportWidth, 0);
    expect(layout.height).toBeCloseTo(layout.viewportHeight, 0);
    expect(layout.statusBottom).toBeCloseTo(layout.viewportHeight, 0);
    expect(layout.layersRight).toBeCloseTo(layout.viewportWidth, 0);
    expect(Math.abs(layout.canvasWidth - layout.hostWidth)).toBeLessThan(1);
    expect(Math.abs(layout.canvasHeight - layout.hostHeight)).toBeLessThan(1);
    expect(Math.abs(layout.canvasLeft - layout.hostLeft)).toBeLessThan(1);
    expect(Math.abs(layout.canvasTop - layout.hostTop)).toBeLessThan(1);
    expect(layout.canvasLeft).toBeLessThanOrEqual(layout.hostLeft + 0.5);
    expect(layout.canvasTop).toBeLessThanOrEqual(layout.hostTop + 0.5);
    expect(layout.canvasLeft + layout.canvasWidth).toBeGreaterThanOrEqual(layout.hostLeft + layout.hostWidth - 0.01);
    expect(layout.canvasTop + layout.canvasHeight).toBeGreaterThanOrEqual(layout.hostTop + layout.hostHeight - 0.01);
    expect(Math.abs(layout.backingWidth - layout.canvasWidth * layout.dpr)).toBeLessThan(1);
    expect(Math.abs(layout.backingHeight - layout.canvasHeight * layout.dpr)).toBeLessThan(1);
  }
});

test("app zoom keeps brush cursor preview aligned with the pointer @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const editorInput = page.locator('gnumarus-shell [data-testid="editor-options"] [data-testid="editor-app-zoom"]');
  for (const percent of ["90", "120"]) {
    await editorInput.fill(percent);
    await expect(editorInput).toHaveValue(percent);
    const canvas = page.locator("gnumarus-shell canvas");
    const box = await canvas.boundingBox();
    if (box === null) {
      throw new Error("canvas has no bounding box");
    }
    const px = box.x + box.width * 0.61;
    const py = box.y + box.height * 0.43;
    await page.mouse.move(px, py);
    await expect
      .poll(async () =>
        page.evaluate(
          ([x, y]: [number, number]) => {
            const root = document.querySelector("gnumarus-shell")?.shadowRoot ?? null;
            const preview = root?.querySelector('[data-testid="brush-preview"]');
            if (!(preview instanceof HTMLElement)) {
              return false;
            }
            const rect = preview.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) {
              return false;
            }
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            return Math.abs(cx - x) < 1 && Math.abs(cy - y) < 1;
          },
          [px, py] as [number, number],
        ),
      )
      .toBe(true);
  }
});

test("number slider popup stays anchored below its input under app zoom @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const readPopup = (inputSelector: string): Promise<{
    zoom: number;
    inputLeft: number;
    inputBottom: number;
    inputWidth: number;
    popupLeft: number;
    popupTop: number;
    popupWidth: number;
  } | null> =>
    page.evaluate((selector) => {
      const root = document.querySelector("gnumarus-shell")?.shadowRoot ?? null;
      const input = root?.querySelector(selector) ?? null;
      if (!(input instanceof HTMLInputElement)) {
        return null;
      }
      const popup = Array.from(root?.querySelectorAll(".gnumarus-number-popup") ?? []).find(
        (node): node is HTMLElement => node instanceof HTMLElement && !node.hidden,
      );
      if (popup === undefined) {
        return null;
      }
      const inputRect = input.getBoundingClientRect();
      const popupRect = popup.getBoundingClientRect();
      const zoom = Number.parseFloat(document.documentElement.style.zoom) || 1;
      return {
        zoom,
        inputLeft: inputRect.left,
        inputBottom: inputRect.bottom,
        inputWidth: inputRect.width,
        popupLeft: popupRect.left,
        popupTop: popupRect.top,
        popupWidth: popupRect.width,
      };
    }, inputSelector);
  const expectAnchored = async (inputSelector: string, expectedZoom: number): Promise<void> => {
    await expect
      .poll(async () => {
        const metrics = await readPopup(inputSelector);
        if (metrics === null) {
          return false;
        }
        const close = (a: number, b: number): boolean => Math.abs(a - b) < 1;
        const expectedWidth = Math.max(metrics.inputWidth, 140 * expectedZoom) + 22 * expectedZoom;
        return (
          Math.abs(metrics.zoom - expectedZoom) < 1e-6 &&
          close(metrics.popupLeft, metrics.inputLeft) &&
          close(metrics.popupTop, metrics.inputBottom + 4 * expectedZoom) &&
          close(metrics.popupWidth, expectedWidth)
        );
      })
      .toBe(true);
  };

  const editorInput = page.locator('gnumarus-shell [data-testid="editor-options"] [data-testid="editor-app-zoom"]');
  await editorInput.click();
  await expectAnchored("#editorAppZoom", 1);
  await editorInput.fill("90");
  await expectAnchored("#editorAppZoom", 0.9);
  await editorInput.fill("120");
  await expectAnchored("#editorAppZoom", 1.2);

  await page.keyboard.press("Escape");
  let dialog = await openSettings(page);
  await dialog.locator("#toastDuration").click();
  await expectAnchored("#toastDuration", 1.2);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  // Change zoom from inside the Settings dialog while its slider is open.
  dialog = await openSettings(page);
  await dialog.locator("#appZoom").click();
  await dialog.locator("#appZoom").fill("80");
  await expectAnchored("#appZoom", 0.8);
});

test("app zoom setting clamps 50..500, resets to 100, and localizes its tooltip @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const editorInput = page.locator('gnumarus-shell [data-testid="editor-options"] [data-testid="editor-app-zoom"]');

  await editorInput.fill("20");
  expect(await cssZoom(page)).toBe("0.5");
  await expect(editorInput).toHaveValue("50");
  expect(await page.evaluate((key) => window.localStorage.getItem(key), APP_ZOOM_KEY)).toContain('"percent": 50');

  await editorInput.fill("900");
  expect(await cssZoom(page)).toBe("5");
  await expect(editorInput).toHaveValue("500");
  expect(await page.evaluate((key) => window.localStorage.getItem(key), APP_ZOOM_KEY)).toContain('"percent": 500');

  let dialog = await openSettings(page);
  const reset = dialog.getByRole("button", { name: "Reset zoom to default" });
  await expect(reset).toBeVisible();
  await reset.click();
  expect(await cssZoom(page)).toBe("1");
  await expect(dialog.locator('[data-testid="app-zoom"]')).toHaveValue("100");
  await expect(reset).toHaveCount(0);
  await dialog.locator("select#localeSelect").selectOption("pt-BR");
  await expect(dialog.locator('[data-testid="app-zoom"]')).toHaveAttribute("title", HINT_PT);
  await expect(
    dialog.locator('[data-testid="app-zoom"]').locator("xpath=ancestor::label[1]"),
  ).toContainText("Zoom da UI");
  await dialog.locator('[data-testid="app-zoom"]').fill("125");
  await expect(dialog.getByRole("button", { name: "Redefinir zoom para o padrão" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(editorInput).toHaveAttribute("title", HINT_PT);
  await expect(editorInput.locator("xpath=ancestor::label[1]")).toContainText("Zoom da UI");
  await expect(editorInput).toHaveValue("125");
});

test("tool drawer flyouts stay anchored to their buttons under app zoom @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const editorInput = page.locator(
    'gnumarus-shell [data-testid="editor-options"] [data-testid="editor-app-zoom"]',
  );
  for (const percent of ["80", "120"]) {
    await editorInput.fill(percent);
    await expect(editorInput).toHaveValue(percent);
    const zoom = Number(percent) / 100;
    for (const drawerId of ["paint", "retouch", "fill", "view"]) {
      const button = page.locator(`gnumarus-shell [data-testid="${drawerId}-drawer"] > button`);
      await button.click({ button: "right" });
      const flyout = page.locator(`gnumarus-shell [data-testid="${drawerId}-flyout"]`);
      await expect(flyout).toBeVisible();
      const buttonBox = await button.boundingBox();
      const flyoutBox = await flyout.boundingBox();
      if (buttonBox === null || flyoutBox === null) {
        throw new Error("drawer flyout has no bounding box");
      }
      // Visual placement: 4px layout gap to the right, top aligned with the
      // button (not drifting upward with the button's vertical position).
      expect(Math.abs(flyoutBox.x - (buttonBox.x + buttonBox.width + 4 * zoom))).toBeLessThan(1.5);
      expect(Math.abs(flyoutBox.y - buttonBox.y)).toBeLessThan(1.5);
      await page.keyboard.press("Escape");
      await expect(flyout).toBeHidden();
    }
  }
});


test("layer context menu appears at the pointer under app zoom @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const editorInput = page.locator(
    'gnumarus-shell [data-testid="editor-options"] [data-testid="editor-app-zoom"]',
  );
  for (const percent of ["80", "120"]) {
    await editorInput.fill(percent);
    await expect(editorInput).toHaveValue(percent);
    const row = page.locator('gnumarus-shell .layer-row[data-layer-id="layer0"]').first();
    const box = await row.boundingBox();
    if (box === null) {
      throw new Error("layer row has no bounding box");
    }
    const clickX = box.x + 12;
    const clickY = box.y + box.height / 2;
    await page.mouse.click(clickX, clickY, { button: "right" });
    const menu = page.locator("gnumarus-shell .context-menu").first();
    await expect(menu).toBeVisible();
    const menuBox = await menu.boundingBox();
    if (menuBox === null) {
      throw new Error("layer context menu has no bounding box");
    }
    expect(Math.abs(menuBox.x - clickX)).toBeLessThan(1.5);
    expect(Math.abs(menuBox.y - clickY)).toBeLessThan(1.5);
    expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(page.viewportSize()?.width ?? 1280);
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();

    // Near the right edge the menu is pulled back just enough to stay on
    // screen, still scaled in layout pixels rather than drifting left.
    const edgeX = box.x + box.width - 4;
    await page.mouse.click(edgeX, clickY, { button: "right" });
    await expect(menu).toBeVisible();
    const edgeBox = await menu.boundingBox();
    if (edgeBox === null) {
      throw new Error("edge layer context menu has no bounding box");
    }
    const viewportWidth = page.viewportSize()?.width ?? 1280;
    expect(edgeBox.x).toBeLessThanOrEqual(edgeX + 1.5);
    expect(Math.abs(edgeBox.x + edgeBox.width - (viewportWidth - 8))).toBeLessThanOrEqual(1.5);
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
  }
});
