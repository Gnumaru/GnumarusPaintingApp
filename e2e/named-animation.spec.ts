import { expect, test } from "@playwright/test";
import { addAnimation, addFrames, animationDialog, getLayers, getMatrixFrame, loadBlankProject, loadRedProject, namedAnimations, paintCenter, readPixel, selectAnimation } from "./e2e-helpers";

test("layer menu Resize to canvas crops excess and pads to cover", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadRedProject(page, 64, 64, -32, -32);
  await page.getByRole("button", { name: "Final preview" }).click();
  const previewCanvas = page.locator("gnumarus-shell canvas#previewCanvas");
  await expect(previewCanvas).toBeVisible();
  const previewPixel = (x: number, y: number): Promise<number[] | null> =>
    page.evaluate(([px, py]: number[]) => {
      const root = document.querySelector("gnumarus-shell")?.shadowRoot ?? null;
      const target = root?.getElementById("previewCanvas") as HTMLCanvasElement | null;
      const ctx = target?.getContext("2d") ?? null;
      if (ctx === null) {
        return null;
      }
      const data = ctx.getImageData(px, py, 1, 1).data;
      return [data[0], data[1], data[2], data[3]];
    }, [x, y]);
  expect(await previewPixel(0, 0)).toEqual([255, 0, 0, 255]);
  await page.locator('gnumarus-shell [data-layer-id="layer0"]').click({ button: "right" });
  await page.getByRole("button", { name: "Resize to canvas" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Texture resized to 64 x 64");
  const resized = (await getLayers(page)).layers[0];
  expect(resized?.width).toBe(64);
  expect(resized?.height).toBe(64);
  expect(resized?.transform.x).toBeCloseTo(0, 9);
  expect(resized?.transform.y).toBeCloseTo(0, 9);
  // Old bottom-right quadrant moved to the top-left; padding is transparent.
  expect(await readPixel(page, 0, 0)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 31, 31)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(await readPixel(page, 63, 63)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  // Rendering position is preserved.
  expect(await previewPixel(0, 0)).toEqual([255, 0, 0, 255]);
  // Undo restores the full offset texture; redo resizes again.
  await page.keyboard.press("Control+z");
  const undone = (await getLayers(page)).layers[0];
  expect(undone?.width).toBe(64);
  expect(undone?.transform.x).toBeCloseTo(-32, 9);
  expect(await readPixel(page, 0, 0)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  await page.keyboard.press("Control+y");
  const redone = (await getLayers(page)).layers[0];
  expect(redone?.width).toBe(64);
  expect(redone?.transform.x).toBeCloseTo(0, 9);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
});

test("cell menu Resize to canvas pads a small texture with transparency", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadRedProject(page, 64, 32, 0, 0);
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  const cell = matrix.locator('[data-testid="anim-cell"][data-matrix-layer="layer0"][data-matrix-frame="0"]');
  await cell.click({ button: "right" });
  await page.getByRole("button", { name: "Resize to canvas" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Texture resized to 64 x 64");
  const resized = (await getLayers(page)).layers[0];
  expect(resized?.width).toBe(64);
  expect(resized?.height).toBe(64);
  expect(resized?.transform.x).toBeCloseTo(0, 9);
  expect(resized?.transform.y).toBeCloseTo(0, 9);
  // Old pixels sit centered; the new border is zeroed in all channels.
  expect(await readPixel(page, 16, 16)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 47, 47)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 0, 0)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(await readPixel(page, 63, 63)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await page.keyboard.press("Control+z");
  expect((await getLayers(page)).layers[0]?.width).toBe(32);
});

test("Ctrl+Alt+Arrow expands the current cell texture by the configured step", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await paintCenter(page);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
  await page.keyboard.press("Control+Alt+ArrowRight");
  await expect(page.locator("gnumarus-shell")).toContainText("Texture expanded to 80 x 64");
  expect((await getLayers(page)).layers[0]?.width).toBe(80);
  // Expanding right keeps existing coordinates: the painted pixel stays put.
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
  await page.keyboard.press("Control+Alt+ArrowLeft");
  await expect(page.locator("gnumarus-shell")).toContainText("Texture expanded to 96 x 64");
  expect((await getLayers(page)).layers[0]?.width).toBe(96);
  // Expanding left shifts existing pixels right by the step.
  expect(await readPixel(page, 48, 32)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  await page.keyboard.press("Control+z");
  expect((await getLayers(page)).layers[0]?.width).toBe(80);
  // The step setting changes the growth: 8px down from 64px height.
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  await page.locator("gnumarus-shell input#expandStep").fill("8");
  const persisted = await page.evaluate(() => window.localStorage.getItem("gnumarus.settings.expand.v1"));
  expect(persisted).toContain("8");
  await page.getByRole("button", { name: "Close" }).click();
  await page.keyboard.press("Control+Alt+ArrowDown");
  await expect(page.locator("gnumarus-shell")).toContainText("Texture expanded to 80 x 72");
  expect((await getLayers(page)).layers[0]?.height).toBe(72);
});

test("fit texture dialog focuses OK so Enter confirms immediately", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.locator('gnumarus-shell [aria-label="Brush options"] select#brushPreset').selectOption("Pixel Hard");
  await paintCenter(page);
  await page.locator('gnumarus-shell [data-layer-id="layer0"]').click({ button: "right" });
  await page.getByRole("button", { name: "Fit texture to size" }).click();
  const dialog = page.locator("gnumarus-shell dialog#fitTextureDialog");
  await expect(dialog).toBeVisible();
  const focusedId = await page.evaluate(() => {
    const root = document.querySelector("gnumarus-shell")?.shadowRoot ?? null;
    const active = root?.activeElement;
    return active instanceof HTMLElement ? active.id : null;
  });
  expect(focusedId).toBe("fitTextureOk");
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(page.locator('gnumarus-shell [data-layer-id="layer0"]')).toContainText("1×1");
});

test("fit alpha threshold default flows into the dialog and persists", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await paintCenter(page);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  const setting = page.locator("gnumarus-shell input#fitDefaultThreshold");
  await expect(setting).toHaveValue("0");
  await setting.fill("10");
  const persisted = await page.evaluate(() => window.localStorage.getItem("gnumarus.settings.fit.v1"));
  expect(persisted).toContain("10");
  await page.getByRole("button", { name: "Close" }).click();
  await page.locator('gnumarus-shell [data-layer-id="layer0"]').click({ button: "right" });
  await page.getByRole("button", { name: "Fit texture to size" }).click();
  await expect(page.locator("gnumarus-shell dialog#fitTextureDialog input#fitThreshold")).toHaveValue("10");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Reset fit alpha threshold to default" }).click();
  await expect(page.locator("gnumarus-shell input#fitDefaultThreshold")).toHaveValue("0");
});

test("new animation dialog rejects bad definitions", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await addFrames(page, 2);
  const dialog = await animationDialog(page);
  await dialog.getByRole("button", { name: "Create new animation" }).click();
  const create = page.locator("gnumarus-shell dialog#animationCreateDialog");
  await expect(create).toBeVisible();
  // Empty name and bad frames block OK with inline errors.
  await create.locator('[data-testid="animation-create-frames"]').fill("sideways");
  await expect(create.locator('[data-testid="animation-create-frames-error"]')).toBeVisible();
  await create.getByRole("button", { name: "OK", exact: true }).click();
  await expect(create).toBeVisible();
  await expect(create.locator('[data-testid="animation-create-error"]')).toContainText("Name");
  // A valid definition creates, selects and lists the animation.
  await create.locator('[data-testid="animation-create-name"]').fill("walk");
  await create.locator('[data-testid="animation-create-frames"]').fill("1,2");
  await expect(create.locator('[data-testid="animation-create-frames-error"]')).toHaveCount(0);
  await create.getByRole("button", { name: "OK", exact: true }).click();
  await expect(create).toBeHidden();
  await expect(dialog.locator('[data-testid="animation-name"][data-animation="walk"]')).toHaveValue("walk");
  await expect(dialog.locator('[data-testid="animation-loop"][data-animation="walk"]')).toBeChecked();
  await expect(dialog.locator('[data-testid="animation-pingpong"][data-animation="walk"]')).not.toBeChecked();
  await expect(dialog.locator('[data-testid="animation-reverse"][data-animation="walk"]')).not.toBeChecked();
  await expect(dialog.locator('[data-testid="animation-frames"][data-animation="walk"]')).toHaveValue("1-2");
  await expect(page.locator('gnumarus-shell [data-testid="animation-select"]')).toContainText("walk");
  // Duplicates are refused on OK.
  await dialog.getByRole("button", { name: "Create new animation" }).click();
  await expect(create).toBeVisible();
  await create.locator('[data-testid="animation-create-name"]').fill("walk");
  await create.locator('[data-testid="animation-create-frames"]').fill("1");
  await create.getByRole("button", { name: "OK", exact: true }).click();
  await expect(create.locator('[data-testid="animation-create-error"]')).toContainText("already exists");
  await create.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(create).toBeHidden();
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(dialog).toBeHidden();
});

test("manage dialog creates through the new animation dialog and reveals tags @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await addFrames(page, 2);
  await page.locator('gnumarus-shell [data-testid="tags-toggle"]').click();
  await expect(page.locator('gnumarus-shell [data-testid="animation-tags"]')).toBeHidden();
  const dialog = await animationDialog(page);
  await dialog.getByRole("button", { name: "Create new animation" }).click();
  const create = page.locator("gnumarus-shell dialog#animationCreateDialog");
  await expect(create).toBeVisible();
  await create.locator('[data-testid="animation-create-name"]').fill("walk");
  await create.locator('[data-testid="animation-create-frames"]').fill("1,2");
  await create.getByRole("button", { name: "OK", exact: true }).click();
  await expect(create).toBeHidden();
  await expect(dialog.locator('[data-testid="animation-row"][data-animation="walk"]')).toBeVisible();
  await expect(page.locator('gnumarus-shell [data-testid="animation-tags"]')).toBeVisible();
  await expect(page.locator('gnumarus-shell [data-testid="animation-tags"]')).toContainText("walk");
});

test("animation delete asks for confirmation", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await addFrames(page, 1);
  await addAnimation(page, "walk,forward,1,2");
  const dialog = await animationDialog(page);
  const listItem = dialog.locator('[data-testid="animation-row"][data-animation="walk"]');
  await expect(listItem).toBeVisible();
  await listItem.getByRole("button", { name: 'Delete animation walk' }).click();
  const confirm = page.locator("gnumarus-shell dialog#animationDeleteDialog");
  await expect(confirm).toBeVisible();
  await expect(confirm).toContainText("Are you sure");
  await confirm.getByRole("button", { name: "No", exact: true }).click();
  await expect(confirm).toBeHidden();
  await expect(dialog.locator('[data-testid="animation-row"][data-animation="walk"]')).toBeVisible();
  await listItem.getByRole("button", { name: 'Delete animation walk' }).click();
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Yes", exact: true }).click();
  await expect(confirm).toBeHidden();
  await expect(dialog.locator('[data-testid="animation-row"][data-animation="walk"]')).toHaveCount(0);
  await expect(page.locator("gnumarus-shell")).toContainText("Animation walk deleted");
});

test("selecting an animation highlights its frame columns", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await addFrames(page, 2);
  await addAnimation(page, "walk,forward,1,3");
  // Creating already selects the new animation, so step through blank to
  // exercise the dropdown change path (status + highlights).
  await selectAnimation(page, "");
  await selectAnimation(page, "walk");
  await expect(page.locator("gnumarus-shell")).toContainText("Animation walk selected");
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await expect(matrix.locator('.anim-frame-header:has([data-frame="0"])')).toHaveClass(/in-animation/);
  await expect(matrix.locator('.anim-frame-header:has([data-frame="2"])')).toHaveClass(/in-animation/);
  await expect(matrix.locator('.anim-frame-header:has([data-frame="1"])')).not.toHaveClass(/in-animation/);
  await expect(
    matrix.locator('[data-testid="anim-cell"][data-matrix-frame="0"]').first(),
  ).toHaveClass(/in-animation/);
  await selectAnimation(page, "");
  await expect(matrix.locator('.anim-frame-header:has([data-frame="0"])')).not.toHaveClass(/in-animation/);
});

test("frame headers show how many animations include each frame", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  const titleOf = async (frame: number): Promise<string | null> =>
    matrix.locator(`[data-testid="anim-frame"][data-frame="${frame}"]`).getAttribute("title");
  await expect.poll(() => titleOf(0)).toContain("in no animations");
  await addFrames(page, 3);
  await addAnimation(page, "walk,forward,1,3");
  await addAnimation(page, "run,forward,2,3,4");
  await expect.poll(() => titleOf(0)).toBe("Frame 1: F1 — 0.25 s, in 1 animation");
  await expect.poll(() => titleOf(1)).toBe("Frame 2: F2 — 0.25 s, in 1 animation");
  await expect.poll(() => titleOf(2)).toBe("Frame 3: F3 — 0.25 s, in 2 animations");
  await expect.poll(() => titleOf(3)).toBe("Frame 4 (current): F4 — 0.25 s, in 1 animation");
});

test("forward playback follows the animation order and skips other frames", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await addFrames(page, 2);
  await addAnimation(page, "walk,forward,3,1");
  await selectAnimation(page, "walk");
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.getByRole("button", { name: "Play animation", exact: true }).click();
  // Custom order 3,1: from frame 1 the next shown frame is 3, then 1 again.
  // Dense polls: frames flip every ~250ms, so the default poll backoff
  // (100/250/500/1000ms) aliases and can miss a frame window under load.
  await expect.poll(async () => getMatrixFrame(page), { timeout: 10000, intervals: [50] }).toBe(2);
  await expect.poll(async () => getMatrixFrame(page), { timeout: 10000, intervals: [50] }).toBe(0);
  await matrix.getByRole("button", { name: "Stop animation", exact: true }).click();
  await expect(matrix.getByRole("button", { name: "Play animation", exact: true })).toBeVisible();
});

test("a none animation stops after its last frame", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await addFrames(page, 2);
  await addAnimation(page, "once,none,1,2");
  await selectAnimation(page, "once");
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.getByRole("button", { name: "Play animation", exact: true }).click();
  await expect.poll(async () => getMatrixFrame(page), { timeout: 10000, intervals: [50] }).toBe(1);
  await expect(matrix.getByRole("button", { name: "Play animation", exact: true })).toBeVisible();
  await page.waitForTimeout(400);
  expect(await getMatrixFrame(page)).toBe(1);
});

test("a ping-pong animation bounces without repeating endpoints", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await addFrames(page, 2);
  await addAnimation(page, "boing,ping-pong,1,2,3");
  await selectAnimation(page, "boing");
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.getByRole("button", { name: "Play animation", exact: true }).click();
  // Dense polls: frames flip every ~250ms, so the default poll backoff
  // (100/250/500/1000ms) aliases and can miss a frame window deterministically.
  await expect.poll(async () => getMatrixFrame(page), { timeout: 10000, intervals: [50] }).toBe(1);
  await expect.poll(async () => getMatrixFrame(page), { timeout: 10000, intervals: [50] }).toBe(2);
  // Forward would wrap to frame 1 here; ping-pong bounces back to frame 2.
  await expect.poll(async () => getMatrixFrame(page), { timeout: 10000, intervals: [50] }).toBe(1);
  await matrix.getByRole("button", { name: "Stop animation", exact: true }).click();
});

test("deleting the selected animation restores the full timeline", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await addFrames(page, 1);
  await addAnimation(page, "walk,forward,1,2");
  await selectAnimation(page, "walk");
  const dialog = await animationDialog(page);
  await dialog.getByRole("button", { name: "Delete animation walk", exact: true }).click();
  const confirm = page.locator("gnumarus-shell dialog#animationDeleteDialog");
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Yes", exact: true }).click();
  await expect(confirm).toBeHidden();
  await expect(page.locator("gnumarus-shell")).toContainText("Animation walk deleted");
  await expect(page.locator('gnumarus-shell [data-testid="animation-select"]')).toHaveValue("");
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await expect(matrix.locator('.anim-frame-header:has([data-frame="0"])')).not.toHaveClass(/in-animation/);
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
});

test("animation duration overrides win over the project default", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await addFrames(page, 1);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setDefaultFrameDuration(d: number): boolean } } };
    root.__gnumarus?.engine?.setDefaultFrameDuration(2);
  });
  await addAnimation(page, "fast,forward,1:0.1,2:0.1");
  await selectAnimation(page, "fast");
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.getByRole("button", { name: "Play animation", exact: true }).click();
  // With the 2s project default this would time out; overrides tick at 0.1s.
  await expect.poll(async () => getMatrixFrame(page), { timeout: 1500 }).toBe(1);
  await matrix.getByRole("button", { name: "Stop animation", exact: true }).click();
});

test("switching animation mid-playback restarts on the new animation", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await addFrames(page, 3);
  await addAnimation(page, "walk,forward,1,2");
  await addAnimation(page, "run,forward,3,4");
  await selectAnimation(page, "walk");
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.getByRole("button", { name: "Play animation", exact: true }).click();
  await expect(matrix.getByRole("button", { name: "Stop animation", exact: true })).toBeVisible();
  // Switch scope while playing: the old animation stops and the new one starts.
  await page.locator('gnumarus-shell [data-testid="animation-select"]').selectOption("run");
  await expect(matrix.getByRole("button", { name: "Stop animation", exact: true })).toBeVisible();
  await expect.poll(async () => getMatrixFrame(page), { timeout: 10000 }).toBe(2);
  // Back to all frames keeps playing the full timeline.
  await page.locator('gnumarus-shell [data-testid="animation-select"]').selectOption("");
  await expect(matrix.getByRole("button", { name: "Stop animation", exact: true })).toBeVisible();
  await matrix.getByRole("button", { name: "Stop animation", exact: true }).click();
  await expect(matrix.getByRole("button", { name: "Play animation", exact: true })).toBeVisible();
});

test("switching animation while stopped does not start playback", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await addFrames(page, 3);
  await addAnimation(page, "walk,forward,1,2");
  await addAnimation(page, "run,forward,3,4");
  await selectAnimation(page, "walk");
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await expect(matrix.getByRole("button", { name: "Play animation", exact: true })).toBeVisible();
  await page.locator('gnumarus-shell [data-testid="animation-select"]').selectOption("run");
  await expect(page.locator("gnumarus-shell")).toContainText("Animation run selected");
  await expect(matrix.getByRole("button", { name: "Play animation", exact: true })).toBeVisible();
});

test("animation rows edit name, loop and frames with validation @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await addFrames(page, 3);
  await addAnimation(page, "walk,forward,1,2");
  await addAnimation(page, "jump,forward,3,4");
  const dialog = await animationDialog(page);
  await expect(dialog.locator("h3").first()).toHaveText("Animations");
  await dialog.getByRole("button", { name: "Create new animation" }).click();
  const create = page.locator("gnumarus-shell dialog#animationCreateDialog");
  await expect(create.locator("h3 + p")).toContainText("comma separated list of frame numbers starting from 1");
  await expect(create.locator("h3 + p code")).toHaveText("1:0.4, 2-4, 7, 3, 6");
  await create.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(create).toBeHidden();
  for (const label of ["Tag color", "Animation name", "Loop", "Ping-pong", "Reverse", "Frame list"]) {
    await expect(dialog.locator("li", { hasText: label }).first()).toBeVisible();
  }
  const name = dialog.locator('[data-testid="animation-name"][data-animation="walk"]');
  const loop = dialog.locator('[data-testid="animation-loop"][data-animation="walk"]');
  // Rename applies live to the matrix dropdown.
  await name.fill("stroll");
  await name.press("Enter");
  await expect(dialog.locator('[data-testid="animation-name"][data-animation="stroll"]')).toHaveValue("stroll");
  await expect(page.locator("gnumarus-shell")).toContainText("stroll");
  // Duplicate names are refused with a toast and revert.
  await dialog.locator('[data-testid="animation-name"][data-animation="stroll"]').fill("jump");
  await dialog.locator('[data-testid="animation-name"][data-animation="stroll"]').press("Enter");
  await expect(page.locator("gnumarus-shell")).toContainText("already exists");
  await expect(dialog.locator('[data-testid="animation-name"][data-animation="stroll"]')).toHaveValue("stroll");
  // Loop and ping-pong toggle via checkboxes.
  await dialog.locator('[data-testid="animation-loop"][data-animation="stroll"]').uncheck();
  await dialog.locator('[data-testid="animation-pingpong"][data-animation="stroll"]').check();
  await expect(dialog.locator('[data-testid="animation-loop"][data-animation="stroll"]')).not.toBeChecked();
  await expect(dialog.locator('[data-testid="animation-pingpong"][data-animation="stroll"]')).toBeChecked();
  // Frames edit with per-frame durations; bad strings toast and revert.
  await dialog.locator('[data-testid="animation-frames"][data-animation="stroll"]').fill("1,3:0.5");
  await dialog.locator('[data-testid="animation-frames"][data-animation="stroll"]').press("Enter");
  await expect(dialog.locator('[data-testid="animation-frames"][data-animation="stroll"]')).toHaveValue("1,3:0.5");
  await dialog.locator('[data-testid="animation-frames"][data-animation="stroll"]').fill("nope");
  await dialog.locator('[data-testid="animation-frames"][data-animation="stroll"]').press("Enter");
  await expect(dialog.locator('[data-testid="animation-frames"][data-animation="stroll"]')).toHaveValue("1,3:0.5");
  // Reverse checkbox flips playback direction; the string form carries it too.
  await dialog.locator('[data-testid="animation-reverse"][data-animation="stroll"]').check();
  await expect(dialog.locator('[data-testid="animation-reverse"][data-animation="stroll"]')).toBeChecked();
  expect(await namedAnimations(page)).toEqual([
    { name: "stroll", loop: false, pingpong: true, reverse: true, frames: [{ frame: 0, duration: null }, { frame: 2, duration: 0.5 }] },
    { name: "jump", loop: true, pingpong: false, reverse: false, frames: [{ frame: 2, duration: null }, { frame: 3, duration: null }] },
  ]);
  await expect(loop).toBeHidden();
});
