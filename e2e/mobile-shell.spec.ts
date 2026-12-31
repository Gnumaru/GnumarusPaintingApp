import { expect, test } from "@playwright/test";
import { getLayers, loadBlankProject, readPixel } from "./e2e-helpers";

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";

const BLANK = { r: 0, g: 0, b: 0, a: 0 };

test("desktop UA boots the desktop shell (no mobile chrome)", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await expect(page.locator('gnumarus-shell [data-testid="mobile-shell"]')).toHaveCount(0);
  await expect(page.locator("gnumarus-shell .menubar")).toBeVisible();
  // Desktop keeps the default new-project preset size regardless of window.
  const { layers } = await getLayers(page);
  expect(layers.length).toBeGreaterThan(0);
  expect({ width: layers[0].width, height: layers[0].height }).toEqual({ width: 1920, height: 1080 });
});

test("desktop shell leaves native browser zoom gestures unblocked", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const result = await page.evaluate(() => {
    const shell = document.querySelector("gnumarus-shell");
    if (shell === null) {
      throw new Error("missing shell");
    }
    const event = new Event("gesturestart", { bubbles: true, cancelable: true, composed: true });
    const allowed = shell.dispatchEvent(event);
    const dblClick = new Event("dblclick", { bubbles: true, cancelable: true, composed: true });
    const dblClickAllowed = shell.dispatchEvent(dblClick);
    const documentDblClick = new Event("dblclick", { bubbles: true, cancelable: true, composed: true });
    const documentDblClickAllowed = document.dispatchEvent(documentDblClick);
    return {
      allowed,
      prevented: event.defaultPrevented,
      dblClickAllowed,
      dblClickPrevented: dblClick.defaultPrevented,
      documentDblClickAllowed,
      documentDblClickPrevented: documentDblClick.defaultPrevented,
    };
  });
  expect(result.allowed).toBe(true);
  expect(result.prevented).toBe(false);
  expect(result.dblClickAllowed).toBe(true);
  expect(result.dblClickPrevented).toBe(false);
  expect(result.documentDblClickAllowed).toBe(true);
  expect(result.documentDblClickPrevented).toBe(false);
});

test.describe("mobile shell", () => {
  test.use({
    userAgent: IPHONE_UA,
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });

  test("boots the mobile shell with a single scrollable bar", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector('gnumarus-shell [data-testid="mobile-shell"]');
    await expect(page.locator("gnumarus-shell .menubar")).toHaveCount(0);
    for (const id of [
      "mobile-brush",
      "mobile-eraser",
      "mobile-undo",
      "mobile-redo",
      "mobile-settings",
      "mobile-bucket",
      "mobile-eyedropper",
      "mobile-menu",
    ]) {
      await expect(page.locator(`gnumarus-shell [data-testid="${id}"]`)).toBeVisible();
    }
    await expect(page.locator('gnumarus-shell [data-testid="mobile-brush"]')).toHaveClass(/active/);
    // Save and the desktop switch live inside the hamburger menu.
    await expect(page.locator('gnumarus-shell [data-testid="mobile-menu-sheet"]')).toHaveCount(0);
  });

  test("hamburger menu holds save and the desktop switch", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector('gnumarus-shell [data-testid="mobile-shell"]');
    await page.locator('gnumarus-shell [data-testid="mobile-menu"]').click();
    const sheet = page.locator('gnumarus-shell [data-testid="mobile-menu-sheet"]');
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('[data-testid="mobile-save"]')).toBeVisible();
    await expect(sheet.locator('[data-testid="mobile-desktop"]')).toBeVisible();
    await page.locator('gnumarus-shell [data-testid="mobile-menu"]').click();
    await expect(sheet).toHaveCount(0);
  });

  test("hamburger menu opens embedded projects without the File System Access API @recent", async ({ page }) => {
    await page.addInitScript(() => {
      delete (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker;
    });
    await page.goto("/");
    await page.waitForSelector('gnumarus-shell [data-testid="mobile-shell"]');
    await page.locator('gnumarus-shell [data-testid="mobile-menu"]').click();
    const sheet = page.locator('gnumarus-shell [data-testid="mobile-menu-sheet"]');
    await expect(sheet.locator('[data-testid="mobile-open"]')).toBeVisible();
    await sheet.locator('[data-testid="mobile-open"]').click();
    await expect(sheet).toHaveCount(0);
    await expect(page.locator('gnumarus-shell dialog#embeddedOpenDialog')).toBeVisible();
  });

  test("mobile settings sheet edits frame duration and background @recent", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector('gnumarus-shell [data-testid="mobile-shell"]');
    await page.locator('gnumarus-shell [data-testid="mobile-menu"]').click();
    await page.locator('gnumarus-shell [data-testid="mobile-settings-open"]').click();
    const sheet = page.locator('gnumarus-shell [data-testid="mobile-settings-sheet"]');
    await expect(sheet).toBeVisible();
    // The sheet is a horizontal list: it must actually scroll sideways.
    const scrollable = await sheet.evaluate((el) => {
      const target = el as HTMLElement;
      return target.scrollWidth > target.clientWidth + 1;
    });
    expect(scrollable).toBe(true);
    const scrolled = await sheet.evaluate((el) => {
      const target = el as HTMLElement;
      target.scrollTo({ left: target.scrollWidth });
      return target.scrollLeft;
    });
    expect(scrolled).toBeGreaterThan(0);
    const shellField = (name: string): Promise<unknown> =>
      page.evaluate(
        (field: string) =>
          (document.querySelector("gnumarus-shell") as unknown as Record<string, unknown>)[field] ?? null,
        name,
      );
    // Default frame duration commits on blur.
    const duration = sheet.locator("input#defaultFrameDurationMobile");
    await duration.fill("0.5");
    await duration.evaluate((el: HTMLElement) => el.blur());
    await expect.poll(() => shellField("defaultFrameDuration")).toBe(0.5);
    const engineDuration = await page.evaluate(() => {
      const root = window as unknown as { __gnumarus?: { engine?: { getDefaultFrameDuration(): number } } };
      return root.__gnumarus?.engine?.getDefaultFrameDuration() ?? -1;
    });
    expect(engineDuration).toBe(0.5);
    // Background mode switches to solid (same shared rows as desktop).
    await sheet.locator("select#backgroundModeMobile").selectOption("solid");
    await expect.poll(() => shellField("backgroundMode")).toBe("solid");
    await expect(sheet.locator("gnumarus-color-picker#backgroundColorMobile")).toBeVisible();
    // Back to checkerboard: the checker width applies live.
    await sheet.locator("select#backgroundModeMobile").selectOption("checkerboard");
    const width = sheet.locator("input#checkerSizeXMobile");
    await width.fill("24");
    await expect.poll(() => shellField("checkerSizeX")).toBe(24);
  });

  test("mobile boots a portrait project at the screen resolution", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector('gnumarus-shell [data-testid="mobile-shell"]');
    // Viewport is 390x844 at DPR 1, so the boot project matches the screen.
    const { layers } = await getLayers(page);
    expect(layers.length).toBeGreaterThan(0);
    expect({ width: layers[0].width, height: layers[0].height }).toEqual({ width: 390, height: 844 });
  });

  test("touch tap paints and the undo button clears it", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector('gnumarus-shell [data-testid="mobile-shell"]');
    await loadBlankProject(page, 64);
    const canvas = page.locator("gnumarus-shell canvas");
    const box = await canvas.boundingBox();
    if (box === null) {
      throw new Error("canvas has no bounding box");
    }
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect.poll(() => readPixel(page, 32, 32)).not.toEqual(BLANK);
    await page.locator('gnumarus-shell [data-testid="mobile-undo"]').click();
    expect(await readPixel(page, 32, 32)).toEqual(BLANK);
    await page.locator('gnumarus-shell [data-testid="mobile-redo"]').click();
    await expect.poll(() => readPixel(page, 32, 32)).not.toEqual(BLANK);
  });

  test("tool buttons switch tool and blend, sheet edits color and size", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector('gnumarus-shell [data-testid="mobile-shell"]');
    await loadBlankProject(page, 64);

    await page.locator('gnumarus-shell [data-testid="mobile-eyedropper"]').click();
    await expect(page.locator('gnumarus-shell [data-testid="mobile-eyedropper"]')).toHaveClass(/active/);
    await page.locator('gnumarus-shell [data-testid="mobile-eraser"]').click();
    await expect(page.locator('gnumarus-shell [data-testid="mobile-eraser"]')).toHaveClass(/active/);
    const blend = await page.evaluate(() => {
      const root = window as unknown as { __gnumarus?: { shell?: { blendMode: string } } };
      return root.__gnumarus?.shell?.blendMode ?? null;
    });
    expect(blend).toBe("eraser");

    await page.locator('gnumarus-shell [data-testid="mobile-settings"]').click();
    await expect(page.locator('gnumarus-shell [data-testid="mobile-sheet"]')).toBeVisible();
    await page.locator('gnumarus-shell [data-testid="mobile-color"]').fill("#ff0000");
    expect(
      await page.evaluate(() => {
        const root = window as unknown as { __gnumarus?: { shell?: { colorValue: string } } };
        return root.__gnumarus?.shell?.colorValue ?? null;
      }),
    ).toBe("#ff0000");
    await page.locator('gnumarus-shell [data-testid="mobile-size"]').fill("12.5");
    expect(
      await page.evaluate(() => {
        const root = window as unknown as { __gnumarus?: { shell?: { brushSize: number } } };
        return root.__gnumarus?.shell?.brushSize ?? null;
      }),
    ).toBeCloseTo(12.5, 5);
  });

  test("mobile shell blocks native double-tap and pinch browser zoom without blocking canvas gestures @recent", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector('gnumarus-shell [data-testid="mobile-shell"]');
    const meta = await page.locator('meta[name="viewport"]').getAttribute("content");
    expect(meta).toContain("maximum-scale=1.0");
    expect(meta).toContain("user-scalable=no");

    const styles = await page.evaluate(() => {
      const root = document.querySelector("gnumarus-shell")?.shadowRoot;
      if (root === null || root === undefined) {
        throw new Error("missing shell shadow root");
      }
      const touchAction = (selector: string): string => {
        const element = root.querySelector(selector);
        if (!(element instanceof HTMLElement)) {
          throw new Error(`missing ${selector}`);
        }
        return getComputedStyle(element).touchAction;
      };
      return {
        html: getComputedStyle(document.documentElement).touchAction,
        body: getComputedStyle(document.body).touchAction,
        shellHost: getComputedStyle(document.querySelector("gnumarus-shell")!).touchAction,
        shell: touchAction('[data-testid="mobile-shell"]'),
        toolbar: touchAction('[data-testid="mobile-toolbar"]'),
        button: touchAction('[data-testid="mobile-brush"]'),
        canvasHost: touchAction(".mobile-canvas-host"),
      };
    });
    expect(styles.html).toBe("manipulation");
    expect(styles.body).toBe("manipulation");
    expect(styles.shellHost).toBe("manipulation");
    expect(styles.shell).toBe("manipulation");
    expect(styles.toolbar).toBe("manipulation");
    expect(styles.button).toBe("manipulation");
    expect(styles.canvasHost).toBe("none");

    const events = await page.evaluate(() => {
      const root = document.querySelector("gnumarus-shell")?.shadowRoot;
      if (root === null || root === undefined) {
        throw new Error("missing shell shadow root");
      }
      const button = root.querySelector('[data-testid="mobile-brush"]');
      const canvasHost = root.querySelector(".mobile-canvas-host");
      if (!(button instanceof HTMLElement) || !(canvasHost instanceof HTMLElement)) {
        throw new Error("missing mobile targets");
      }
      const gesture = new Event("gesturestart", { bubbles: true, cancelable: true, composed: true });
      const gestureAllowed = button.dispatchEvent(gesture);
      const documentGesture = new Event("gesturestart", { bubbles: true, cancelable: true, composed: true });
      const documentGestureAllowed = document.dispatchEvent(documentGesture);
      const bodyGesture = new Event("gesturestart", { bubbles: true, cancelable: true, composed: true });
      const bodyGestureAllowed = document.body.dispatchEvent(bodyGesture);
      const dblClick = new Event("dblclick", { bubbles: true, cancelable: true, composed: true });
      const dblClickAllowed = button.dispatchEvent(dblClick);
      const documentDblClick = new Event("dblclick", { bubbles: true, cancelable: true, composed: true });
      const documentDblClickAllowed = document.dispatchEvent(documentDblClick);
      const bodyDblClick = new Event("dblclick", { bubbles: true, cancelable: true, composed: true });
      const bodyDblClickAllowed = document.body.dispatchEvent(bodyDblClick);
      const makeMove = (target: Element): TouchEvent => {
        const first = new Touch({ identifier: 1, target, clientX: 10, clientY: 10 });
        const second = new Touch({ identifier: 2, target, clientX: 30, clientY: 10 });
        return new TouchEvent("touchmove", {
          touches: [first, second],
          targetTouches: [first, second],
          changedTouches: [first, second],
          bubbles: true,
          cancelable: true,
          composed: true,
        });
      };
      const barMove = makeMove(button);
      const barMoveAllowed = button.dispatchEvent(barMove);
      const canvasMove = makeMove(canvasHost);
      const canvasMoveAllowed = canvasHost.dispatchEvent(canvasMove);
      return {
        gestureAllowed,
        gesturePrevented: gesture.defaultPrevented,
        documentGestureAllowed,
        documentGesturePrevented: documentGesture.defaultPrevented,
        bodyGestureAllowed,
        bodyGesturePrevented: bodyGesture.defaultPrevented,
        dblClickAllowed,
        dblClickPrevented: dblClick.defaultPrevented,
        documentDblClickAllowed,
        documentDblClickPrevented: documentDblClick.defaultPrevented,
        bodyDblClickAllowed,
        bodyDblClickPrevented: bodyDblClick.defaultPrevented,
        barMoveAllowed,
        barMovePrevented: barMove.defaultPrevented,
        canvasMoveAllowed,
        canvasMovePrevented: canvasMove.defaultPrevented,
      };
    });
    expect(events.gesturePrevented).toBe(true);
    expect(events.gestureAllowed).toBe(false);
    expect(events.documentGesturePrevented).toBe(true);
    expect(events.documentGestureAllowed).toBe(false);
    expect(events.bodyGesturePrevented).toBe(true);
    expect(events.bodyGestureAllowed).toBe(false);
    expect(events.dblClickPrevented).toBe(true);
    expect(events.dblClickAllowed).toBe(false);
    expect(events.documentDblClickPrevented).toBe(true);
    expect(events.documentDblClickAllowed).toBe(false);
    expect(events.bodyDblClickPrevented).toBe(true);
    expect(events.bodyDblClickAllowed).toBe(false);
    expect(events.barMovePrevented).toBe(true);
    expect(events.barMoveAllowed).toBe(false);
    expect(events.canvasMovePrevented).toBe(false);
    expect(events.canvasMoveAllowed).toBe(true);

    const button = page.locator('gnumarus-shell [data-testid="mobile-brush"]');
    const box = await button.boundingBox();
    if (box === null) {
      throw new Error("mobile toolbar button has no bounding box");
    }
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const scaleBefore = await page.evaluate(() => window.visualViewport?.scale ?? 1);
    await page.touchscreen.tap(cx, cy);
    await page.touchscreen.tap(cx, cy);
    await page.waitForTimeout(150);
    expect(await page.evaluate(() => window.visualViewport?.scale ?? 1)).toBeCloseTo(scaleBefore, 5);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.synthesizePinchGesture", {
      x: cx,
      y: cy,
      scaleFactor: 2,
      relativeSpeed: 400,
      gestureSourceType: "touch",
    });
    await page.waitForTimeout(150);
    expect(await page.evaluate(() => window.visualViewport?.scale ?? 1)).toBeCloseTo(scaleBefore, 5);
  });

  test("pinch zooms without committing a paint dot", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector('gnumarus-shell [data-testid="mobile-shell"]');
    await loadBlankProject(page, 64);
    const zoomBefore = await page.evaluate(() => {
      const root = window as unknown as { __gnumarus?: { shell?: { zoomText: string } } };
      return root.__gnumarus?.shell?.zoomText ?? null;
    });
    const box = await page.locator("gnumarus-shell canvas").boundingBox();
    if (box === null) {
      throw new Error("canvas has no bounding box");
    }
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const cdp = await page.context().newCDPSession(page);
    const points = (spread: number): Array<{ x: number; y: number; id: number }> => [
      { x: cx - spread, y: cy, id: 1 },
      { x: cx + spread, y: cy, id: 2 },
    ];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(20) });
    for (const spread of [30, 45, 65, 90]) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points(spread) });
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect
      .poll(async () => {
        return page.evaluate(() => {
          const root = window as unknown as { __gnumarus?: { shell?: { zoomText: string } } };
          return root.__gnumarus?.shell?.zoomText ?? null;
        });
      })
      .not.toBe(zoomBefore);
    // The first finger's touchdown dot must have been discarded, not committed.
    expect(await readPixel(page, 32, 32)).toEqual(BLANK);
    const undoDepth = await page.evaluate(() => {
      const root = window as unknown as {
        __gnumarus?: { engine?: { history: { undoDepth(): number } } };
      };
      return root.__gnumarus?.engine?.history.undoDepth() ?? null;
    });
    expect(undoDepth).toBe(0);
  });

  test("two-finger twist rotates without committing a paint dot", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector('gnumarus-shell [data-testid="mobile-shell"]');
    await loadBlankProject(page, 64);
    const box = await page.locator("gnumarus-shell canvas").boundingBox();
    if (box === null) {
      throw new Error("canvas has no bounding box");
    }
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const cdp = await page.context().newCDPSession(page);
    // Start horizontal, end vertical: a 90-degree clockwise twist.
    const twist = (angleDeg: number): Array<{ x: number; y: number; id: number }> => {
      const angle = (angleDeg * Math.PI) / 180;
      const radius = 45;
      return [
        { x: cx - radius * Math.cos(angle), y: cy - radius * Math.sin(angle), id: 1 },
        { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle), id: 2 },
      ];
    };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: twist(0) });
    for (const angle of [20, 45, 70, 90]) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: twist(angle) });
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect
      .poll(async () => {
        return page.evaluate(() => {
          const root = window as unknown as { __gnumarus?: { shell?: { rotText: string } } };
          return root.__gnumarus?.shell?.rotText ?? null;
        });
      })
      .toBe("90°");
    expect(await readPixel(page, 32, 32)).toEqual(BLANK);
  });

  test("override switches mobile to desktop and back", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector('gnumarus-shell [data-testid="mobile-shell"]');
    await page.locator('gnumarus-shell [data-testid="mobile-menu"]').click();
    await page.locator('gnumarus-shell [data-testid="mobile-desktop"]').click();
    await expect(page.locator("gnumarus-shell .menubar")).toBeVisible();
    await expect(page.locator('gnumarus-shell [data-testid="mobile-shell"]')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("gnumarus.uiMode"))).toBe("desktop");
    // The shared engine canvas moved hosts: painting still works on desktop.
    await loadBlankProject(page, 64);
    const box = await page.locator("gnumarus-shell canvas").boundingBox();
    if (box === null) {
      throw new Error("canvas has no bounding box");
    }
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 10, box.y + box.height / 2 + 10, { steps: 3 });
    await page.mouse.up();
    await expect.poll(() => readPixel(page, 32, 32)).not.toEqual(BLANK);

    await page.getByRole("button", { name: "Help" }).click();
    await page.getByRole("button", { name: "Mobile version" }).click();
    await expect(page.locator('gnumarus-shell [data-testid="mobile-shell"]')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("gnumarus.uiMode"))).toBe("mobile");
  });
test("mobile layers strip adds, selects, hides and deletes layers @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector('gnumarus-shell [data-testid="mobile-shell"]');
  // Two entry points live in the toolbar: Layers and Frames.
  await expect(page.locator('gnumarus-shell [data-testid="mobile-layers"]')).toBeVisible();
  await expect(page.locator('gnumarus-shell [data-testid="mobile-frames"]')).toBeVisible();
  const strip = page.locator('gnumarus-shell [data-testid="mobile-layers-sheet"]');
  await expect(strip).toHaveCount(0);
  await page.locator('gnumarus-shell [data-testid="mobile-layers"]').click();
  await expect(strip).toBeVisible();
  await expect(strip).toHaveAttribute("data-kind", "layers");
  const chips = strip.locator('[data-testid="mobile-layer-chip"]');
  await expect(chips).toHaveCount(1);
  // Tapping the open kind again closes the strip; reopen for the rest.
  await page.locator('gnumarus-shell [data-testid="mobile-layers"]').click();
  await expect(strip).toHaveCount(0);
  await page.locator('gnumarus-shell [data-testid="mobile-layers"]').click();
  await expect(strip).toBeVisible();
  // Add a layer above; the new one becomes active.
  await strip.locator('[data-testid="mobile-add-layer"]').click();
  await expect(chips).toHaveCount(2);
  const activeId = await page.evaluate(
    () => (window as unknown as { __gnumarus?: { engine?: { getActiveLayerId(): string } } }).__gnumarus?.engine?.getActiveLayerId(),
  );
  await expect(strip.locator(`[data-testid="mobile-layer-chip"][data-layer-id="${activeId}"]`)).toHaveClass(
    /active/,
  );
  // Long-press opens the context menu; the eye toggles visibility.
  const chip = strip.locator(`[data-testid="mobile-layer-chip"][data-layer-id="${activeId}"]`);
  const box = await chip.boundingBox();
  if (box === null) {
    throw new Error("layer chip has no bounding box");
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  const menu = page.locator('gnumarus-shell [data-testid="mobile-layer-menu"]');
  await expect(menu).toBeVisible({ timeout: 5000 });
  await page.mouse.up();
  const eye = menu.locator('[data-testid="mobile-layer-eye"]');
  await expect(eye).toContainText("👁");
  await eye.click();
  await expect(menu).toHaveCount(0);
  // Reopen the menu: the eye now shows the hidden state.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(menu).toBeVisible({ timeout: 5000 });
  await page.mouse.up();
  await expect(menu.locator('[data-testid="mobile-layer-eye"]')).toContainText("🚫");
  // Delete back to one layer; the last layer cannot be deleted.
  await menu.locator('[data-testid="mobile-layer-delete"]').click();
  await expect(chips).toHaveCount(1);
  const remaining = await chips.nth(0).boundingBox();
  if (remaining === null) {
    throw new Error("remaining layer chip has no bounding box");
  }
  await page.mouse.move(remaining.x + remaining.width / 2, remaining.y + remaining.height / 2);
  await page.mouse.down();
  await expect(menu).toBeVisible({ timeout: 5000 });
  await page.mouse.up();
  await expect(menu.locator('[data-testid="mobile-layer-delete"]')).toBeDisabled();
});

test("mobile play button plays and stops all frames @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector('gnumarus-shell [data-testid="mobile-shell"]');
  const play = page.locator('gnumarus-shell [data-testid="mobile-play"]');
  await expect(play).toBeVisible();
  await expect(play).toHaveText("▶");
  // Two frames are needed to observe advancement: add one via the strip.
  await page.locator('gnumarus-shell [data-testid="mobile-frames"]').click();
  const strip = page.locator('gnumarus-shell [data-testid="mobile-layers-sheet"]');
  await strip.locator('[data-testid="mobile-add-frame"]').click();
  await expect(strip.locator('[data-testid="mobile-frame-chip"]')).toHaveCount(2);
  const frameOf = (): Promise<number> =>
    page.evaluate(
      () => (window as unknown as { __gnumarus?: { engine?: { getCurrentFrame(): number } } }).__gnumarus?.engine?.getCurrentFrame() ?? -1,
    );
  await strip.locator('[data-testid="mobile-frame-chip"]').nth(0).click();
  expect(await frameOf()).toBe(0);
  await play.click();
  await expect(play).toHaveText("■");
  // Frames advance on their own (default 250ms per frame).
  await expect.poll(frameOf, { timeout: 5000 }).not.toBe(0);
  // Stop: four samples 150ms apart must all agree (a 250ms tick cannot
  // hide inside a 450ms window, so any drift would show).
  await play.click();
  await expect(play).toHaveText("▶");
  const frozen = await frameOf();
  for (let sample = 0; sample < 3; sample += 1) {
    await page.waitForTimeout(150);
    expect(await frameOf()).toBe(frozen);
  }
});

test("mobile frames strip adds, selects and deletes frames @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector('gnumarus-shell [data-testid="mobile-shell"]');
  await page.locator('gnumarus-shell [data-testid="mobile-frames"]').click();
  const strip = page.locator('gnumarus-shell [data-testid="mobile-layers-sheet"]');
  await expect(strip).toHaveAttribute("data-kind", "frames");
  const chips = strip.locator('[data-testid="mobile-frame-chip"]');
  await expect(chips).toHaveCount(1);
  const frameCount = (): Promise<number> =>
    page.evaluate(
      () => (window as unknown as { __gnumarus?: { engine?: { getFrameCount(): number } } }).__gnumarus?.engine?.getFrameCount() ?? -1,
    );
  const currentFrame = (): Promise<number> =>
    page.evaluate(
      () => (window as unknown as { __gnumarus?: { engine?: { getCurrentFrame(): number } } }).__gnumarus?.engine?.getCurrentFrame() ?? -1,
    );
  // Add a frame at the end; the new one becomes current.
  await strip.locator('[data-testid="mobile-add-frame"]').click();
  await expect(chips).toHaveCount(2);
  expect(await frameCount()).toBe(2);
  expect(await currentFrame()).toBe(1);
  // Tapping the first chip goes back to it.
  await chips.nth(0).click();
  expect(await currentFrame()).toBe(0);
  // Long-press the second chip and delete it; the last frame cannot be deleted.
  const chip = chips.nth(1);
  const box = await chip.boundingBox();
  if (box === null) {
    throw new Error("frame chip has no bounding box");
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  const menu = page.locator('gnumarus-shell [data-testid="mobile-frame-menu"]');
  await expect(menu).toBeVisible({ timeout: 5000 });
  await page.mouse.up();
  await menu.locator('[data-testid="mobile-frame-delete"]').click();
  expect(await frameCount()).toBe(1);
  await expect(chips).toHaveCount(1);
  const remaining = await chips.nth(0).boundingBox();
  if (remaining === null) {
    throw new Error("remaining frame chip has no bounding box");
  }
  await page.mouse.move(remaining.x + remaining.width / 2, remaining.y + remaining.height / 2);
  await page.mouse.down();
  await expect(menu).toBeVisible({ timeout: 5000 });
  await page.mouse.up();
  await expect(menu.locator('[data-testid="mobile-frame-delete"]')).toBeDisabled();
});

test("mobile layers and frames strips are mutually exclusive @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector('gnumarus-shell [data-testid="mobile-shell"]');
  const strip = page.locator('gnumarus-shell [data-testid="mobile-layers-sheet"]');
  const layersButton = page.locator('gnumarus-shell [data-testid="mobile-layers"]');
  const framesButton = page.locator('gnumarus-shell [data-testid="mobile-frames"]');
  await layersButton.click();
  await expect(strip).toHaveAttribute("data-kind", "layers");
  await expect(layersButton).toHaveClass(/active/);
  await framesButton.click();
  await expect(strip).toHaveAttribute("data-kind", "frames");
  await expect(framesButton).toHaveClass(/active/);
  await expect(layersButton).not.toHaveClass(/active/);
  await framesButton.click();
  await expect(strip).toHaveCount(0);
});
});
