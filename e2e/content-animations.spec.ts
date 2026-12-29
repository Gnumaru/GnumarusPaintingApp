import { expect, test } from "@playwright/test";
import { addAnimation, getLayers, getMatrix, loadBlankProject, namedAnimations, paintCenter, setBrushColor, stubProjectDirectory } from "./e2e-helpers";

test("content manager dialog lists every project content @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await page.getByRole("button", { name: "Bucket fill" }).click();
  await paintCenter(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Content manager" }).click();
  const dialog = page.locator('gnumarus-shell dialog#contentManagerDialog');
  await expect(dialog).toBeVisible();
  // One tab per kind, with live counts; the dialog opens on Cell contents.
  const tabs = dialog.locator('[data-testid="content-manager-tab"]');
  await expect(tabs).toHaveText([
    "Layers (1)",
    "Frames (1)",
    "Textures (1)",
    "Cell contents (1)",
    "Texts (0)",
    "Vectors (0)",
    "3D models (0)",
    "HDRIs (0)",
    "Tilemaps (0)",
    "Texture atlases (0)",
    "Comic panels (0)",
  ]);
  await expect(dialog.locator('[data-testid="content-manager-tab"][data-kind="content"]')).toHaveAttribute("aria-pressed", "true");
  await expect(dialog.locator('[data-testid="content-manager-section"]')).toHaveText(["Cell contents (1)"]);
  const textureTab = dialog.locator('[data-testid="content-manager-tab"][data-kind="texture"]');
  await textureTab.click();
  const textureItem = dialog.locator('[data-testid="content-manager-item"][data-kind="texture"]');
  await expect(textureItem).toHaveCount(1);
  await expect(textureItem).toContainText("64 × 64");
  const state = await getMatrix(page);
  const paintedContent = state.rows[0]?.cells[0]?.contentId ?? "";
  const paintedName = state.contents.find((entry) => entry.id === paintedContent)?.name ?? "";
  expect(paintedContent).not.toBe("");
  expect(paintedName).not.toBe("");
  await expect(textureItem).toContainText("Used by 1 contents");
  await expect(textureItem.locator('[data-testid="content-manager-content"]')).toHaveText([paintedName]);
  await expect(textureItem.locator('[data-testid="content-manager-content"]')).toHaveAttribute(
    "data-content-id",
    paintedContent,
  );
  await dialog.locator('[data-testid="content-manager-tab"][data-kind="content"]').click();
  const contentItem = dialog.locator('[data-testid="content-manager-item"][data-kind="content"]');
  await expect(contentItem).toHaveCount(1);
  await expect(contentItem).toContainText("Used in 1 cells");
});

test("content manager search filters by name similarity @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await setBrushColor(page, "#ff0000");
  await page.getByRole("button", { name: "Bucket fill" }).click();
  await paintCenter(page);
  await page.keyboard.press("Control+K");
  const palette = page.locator("gnumarus-shell dialog#actionPaletteDialog");
  await palette.locator('[data-testid="action-palette-input"]').fill("content manager");
  await palette.locator('[data-testid="action-palette-item"][data-action-id="content-manager"]').click();
  const dialog = page.locator('gnumarus-shell dialog#contentManagerDialog');
  await expect(dialog).toBeVisible();
  const search = dialog.locator('[data-testid="content-manager-search"]');
  await search.fill("zzz-nothing-matches");
  await expect(dialog.locator('[data-testid="content-manager-empty"]')).toBeVisible();
  await expect(dialog.locator('[data-testid="content-manager-item"]')).toHaveCount(0);
  const textureName = await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { getContentManagerData(): { textures: Array<{ name: string }> } } };
    };
    return root.__gnumarus?.engine?.getContentManagerData()?.textures[0]?.name ?? "";
  });
  expect(textureName).not.toBe("");
  await search.fill(textureName);
  // Search combines with the active tab: the default Cell contents tab stays empty.
  await expect(dialog.locator('[data-testid="content-manager-empty"]')).toBeVisible();
  await expect(dialog.locator('[data-testid="content-manager-item"]')).toHaveCount(0);
  await dialog.locator('[data-testid="content-manager-tab"][data-kind="texture"]').click();
  await expect(dialog.locator('[data-testid="content-manager-item"]')).toHaveCount(1);
  await expect(dialog.locator('[data-testid="content-manager-section"]')).toHaveText(["Textures (1)"]);
  // Layers/Frames rows never match a texture name.
  await dialog.locator('[data-testid="content-manager-tab"][data-kind="layer"]').click();
  await expect(dialog.locator('[data-testid="content-manager-empty"]')).toBeVisible();
  await dialog.locator('[data-testid="content-manager-tab"][data-kind="frame"]').click();
  await expect(dialog.locator('[data-testid="content-manager-empty"]')).toBeVisible();
});

test("content manager shows on-disk sizes for saved textures @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await setBrushColor(page, "#ff0000");
  await page.getByRole("button", { name: "Bucket fill" }).click();
  await paintCenter(page);
  const project = await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  const blobs = await project.writtenBlobs();
  const textureFile = Object.keys(blobs).find((path) => path.startsWith("textures/"));
  expect(textureFile).toBeDefined();
  const fileBytes = blobs[textureFile ?? ""]?.length ?? 0;
  expect(fileBytes).toBeGreaterThan(0);
  // The encoded file differs from the raw RGBA buffer (64*64*4).
  expect(fileBytes).not.toBe(64 * 64 * 4);
  const formatBytes = (bytes: number): string => {
    if (bytes < 1024) {
      return `${bytes} B`;
    }
    const kb = bytes / 1024;
    if (kb < 1024) {
      return `${Math.round(kb * 10) / 10} KB`;
    }
    return `${Math.round((kb / 1024) * 10) / 10} MB`;
  };
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Content manager" }).click();
  const dialog = page.locator('gnumarus-shell dialog#contentManagerDialog');
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="content-manager-tab"][data-kind="texture"]').click();
  const item = dialog.locator('[data-testid="content-manager-item"][data-kind="texture"]');
  await expect(item).toHaveCount(1);
  await expect(item).toContainText(formatBytes(fileBytes));
});

test("new project lists one layer and one frame, nothing else @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.keyboard.press("Control+K");
  const palette = page.locator("gnumarus-shell dialog#actionPaletteDialog");
  await palette.locator('[data-testid="action-palette-input"]').fill("content manager");
  await palette.locator('[data-testid="action-palette-item"][data-action-id="content-manager"]').click();
  const dialog = page.locator('gnumarus-shell dialog#contentManagerDialog');
  await expect(dialog).toBeVisible();
  const tabs = dialog.locator('[data-testid="content-manager-tab"]');
  await expect(tabs).toHaveText([
    "Layers (1)",
    "Frames (1)",
    "Textures (0)",
    "Cell contents (0)",
    "Texts (0)",
    "Vectors (0)",
    "3D models (0)",
    "HDRIs (0)",
    "Tilemaps (0)",
    "Texture atlases (0)",
    "Comic panels (0)",
  ]);
  // The dialog opens on the empty Cell contents tab.
  await expect(dialog.locator('[data-testid="content-manager-empty"]')).toBeVisible();
  await dialog.locator('[data-testid="content-manager-tab"][data-kind="layer"]').click();
  await expect(dialog.locator('[data-testid="content-manager-item"]')).toHaveCount(1);
  await dialog.locator('[data-testid="content-manager-tab"][data-kind="frame"]').click();
  await expect(dialog.locator('[data-testid="content-manager-item"]')).toHaveCount(1);
});

test("adding layers and frames creates no textures or contents @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await setBrushColor(page, "#ff0000");
  await page.getByRole("button", { name: "Bucket fill" }).click();
  await paintCenter(page);
  await page.getByRole("button", { name: "Add layer" }).click();
  await page.getByRole("button", { name: "Add frame", exact: true }).click();
  await page.keyboard.press("Control+K");
  const palette = page.locator("gnumarus-shell dialog#actionPaletteDialog");
  await palette.locator('[data-testid="action-palette-input"]').fill("content manager");
  await palette.locator('[data-testid="action-palette-item"][data-action-id="content-manager"]').click();
  const dialog = page.locator('gnumarus-shell dialog#contentManagerDialog');
  await expect(dialog).toBeVisible();
  // Only the painted cell's texture and content exist, plus the 2 layers / 2 frames.
  await expect(dialog.locator('[data-testid="content-manager-tab"]')).toHaveText([
    "Layers (2)",
    "Frames (2)",
    "Textures (1)",
    "Cell contents (1)",
    "Texts (0)",
    "Vectors (0)",
    "3D models (0)",
    "HDRIs (0)",
    "Tilemaps (0)",
    "Texture atlases (0)",
    "Comic panels (0)",
  ]);
  await dialog.locator('[data-testid="content-manager-tab"][data-kind="texture"]').click();
  await expect(dialog.locator('[data-testid="content-manager-item"]')).toHaveCount(1);
  await dialog.locator('[data-testid="content-manager-tab"][data-kind="content"]').click();
  await expect(dialog.locator('[data-testid="content-manager-item"]')).toHaveCount(1);
});

test("new animation dialog lists the selected frames @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await page.getByRole("button", { name: "Add frame", exact: true }).click();
  await page.getByRole("button", { name: "Add frame", exact: true }).click();
  await matrix.locator('[data-testid="anim-frame"][data-frame="0"]').click();
  await matrix.locator('[data-testid="anim-frame"][data-frame="2"]').click({ modifiers: ["Control"] });
  await matrix.locator('[data-testid="anim-frame"][data-frame="2"]').click({ button: "right" });
  await page.getByRole("button", { name: "New animation" }).click();
  const dialog = page.locator("gnumarus-shell dialog#animationCreateDialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-testid="animation-create-frames"]')).toHaveValue("1, 3");
  await dialog.locator('[data-testid="animation-create-cancel"]').click();
  await expect(dialog).toBeHidden();
  // A contiguous run collapses to a hyphen range.
  await matrix.locator('[data-testid="anim-frame"][data-frame="0"]').click();
  await matrix.locator('[data-testid="anim-frame"][data-frame="2"]').click({ modifiers: ["Shift"] });
  await matrix.locator('[data-testid="anim-frame"][data-frame="2"]').click({ button: "right" });
  await page.getByRole("button", { name: "New animation" }).click();
  await expect(dialog.locator('[data-testid="animation-create-frames"]')).toHaveValue("1-3");
  await dialog.locator('[data-testid="animation-create-cancel"]').click();
});

test("new animation dialog lists the selected frames in Brazilian Portuguese @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  const settings = page.locator("gnumarus-shell dialog#settingsDialog");
  await settings.locator("select#localeSelect").selectOption("pt-BR");
  await settings.getByRole("button", { name: "Fechar" }).click();
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await page.getByRole("button", { name: "Adicionar quadro", exact: true }).click();
  await matrix.locator('[data-testid="anim-frame"][data-frame="0"]').click();
  await matrix.locator('[data-testid="anim-frame"][data-frame="1"]').click({ modifiers: ["Control"] });
  await matrix.locator('[data-testid="anim-frame"][data-frame="1"]').click({ button: "right" });
  await page.getByRole("button", { name: "Nova animação" }).click();
  const dialog = page.locator("gnumarus-shell dialog#animationCreateDialog");
  await expect(dialog.locator('[data-testid="animation-create-frames"]')).toHaveValue("1-2");
  await dialog.locator('[data-testid="animation-create-cancel"]').click();
});

test("new animation dialog offers loop, ping-pong and reverse checkboxes @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.locator('[data-testid="anim-frame"][data-frame="0"]').click({ button: "right" });
  await page.getByRole("button", { name: "New animation" }).click();
  const dialog = page.locator('gnumarus-shell dialog#animationCreateDialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-testid="animation-create-loop"]')).toBeChecked();
  await expect(dialog.locator('[data-testid="animation-create-pingpong"]')).not.toBeChecked();
  await expect(dialog.locator('[data-testid="animation-create-reverse"]')).not.toBeChecked();
  await dialog.locator('[data-testid="animation-create-name"]').fill("Back");
  await dialog.locator('[data-testid="animation-create-loop"]').check();
  await dialog.locator('[data-testid="animation-create-reverse"]').check();
  await dialog.locator('[data-testid="animation-create-ok"]').click();
  expect(await namedAnimations(page)).toEqual([{ name: "Back", loop: true, pingpong: false, reverse: true, frames: [{ frame: 0, duration: null }] }]);
});

test("new animation from a string accepts the loop flags @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.getByRole("button", { name: "Add frame", exact: true }).click();
  await page.getByRole("button", { name: "Add frame", exact: true }).click();
  await addAnimation(page, "Back,true,false,true,3,2,1");
  await addAnimation(page, "Yo,true,true,false,1,2");
  expect(await namedAnimations(page)).toEqual([
    { name: "Back", loop: true, pingpong: false, reverse: true, frames: [{ frame: 2, duration: null }, { frame: 1, duration: null }, { frame: 0, duration: null }] },
    { name: "Yo", loop: true, pingpong: true, reverse: false, frames: [{ frame: 0, duration: null }, { frame: 1, duration: null }] },
  ]);
});

test("new animation from a single frame menu @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.locator('[data-testid="anim-frame"][data-frame="0"]').click({ button: "right" });
  await page.getByRole("button", { name: "New animation" }).click();
  const dialog = page.locator('gnumarus-shell dialog#animationCreateDialog');
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="animation-create-name"]').fill("Walk");
  await dialog.locator('[data-testid="animation-create-loop"]').check();
  await dialog.locator('[data-testid="animation-create-pingpong"]').check();
  await dialog.locator('[data-testid="animation-create-ok"]').click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('gnumarus-shell [data-testid="animation-select"]')).toHaveValue("Walk");
  await expect(page.locator("gnumarus-shell")).toContainText("Animation Walk added (1 frame)");
  expect(await namedAnimations(page)).toEqual([{ name: "Walk", loop: true, pingpong: true, reverse: false, frames: [{ frame: 0, duration: null }] }]);
});

test("new animation from multiple frames rejects duplicate names @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await page.getByRole("button", { name: "Add frame", exact: true }).click();
  await matrix.locator('[data-testid="anim-frame"][data-frame="0"]').click();
  await matrix.locator('[data-testid="anim-frame"][data-frame="1"]').click({ modifiers: ["Control"] });
  await matrix.locator('[data-testid="anim-frame"][data-frame="1"]').click({ button: "right" });
  await page.getByRole("button", { name: "New animation" }).click();
  const dialog = page.locator('gnumarus-shell dialog#animationCreateDialog');
  await expect(dialog).toBeVisible();
  // Cancel leaves everything untouched.
  await dialog.locator('[data-testid="animation-create-cancel"]').click();
  await expect(dialog).toBeHidden();
  expect(await namedAnimations(page)).toEqual([]);
  await matrix.locator('[data-testid="anim-frame"][data-frame="1"]').click({ button: "right" });
  await page.getByRole("button", { name: "New animation" }).click();
  await dialog.locator('[data-testid="animation-create-name"]').fill("Run");
  await dialog.locator('[data-testid="animation-create-ok"]').click();
  await expect(page.locator('gnumarus-shell [data-testid="animation-select"]')).toHaveValue("Run");
  // Same name again is refused with the dialog kept open.
  await matrix.locator('[data-testid="anim-frame"][data-frame="0"]').click({ button: "right" });
  await page.getByRole("button", { name: "New animation" }).click();
  await dialog.locator('[data-testid="animation-create-name"]').fill("Run");
  await dialog.locator('[data-testid="animation-create-ok"]').click();
  await expect(dialog.locator('[data-testid="animation-create-error"]')).toBeVisible();
  // Plain-click first to collapse onto one frame, then create under a new name.
  await dialog.locator('[data-testid="animation-create-cancel"]').click();
  await matrix.locator('[data-testid="anim-frame"][data-frame="0"]').click();
  await matrix.locator('[data-testid="anim-frame"][data-frame="0"]').click({ button: "right" });
  await page.getByRole("button", { name: "New animation" }).click();
  await dialog.locator('[data-testid="animation-create-name"]').fill("Idle");
  await dialog.locator('[data-testid="animation-create-ok"]').click();
  await expect(dialog).toBeHidden();
  expect(await namedAnimations(page)).toEqual([
    { name: "Run", loop: true, pingpong: false, reverse: false, frames: [{ frame: 0, duration: null }, { frame: 1, duration: null }] },
    { name: "Idle", loop: true, pingpong: false, reverse: false, frames: [{ frame: 0, duration: null }] },
  ]);
});

test("new animation from the run action palette @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await page.getByRole("button", { name: "Add frame", exact: true }).click();
  await matrix.locator('[data-testid="anim-frame"][data-frame="1"]').click();
  await page.keyboard.press("Control+K");
  const palette = page.locator("gnumarus-shell dialog#actionPaletteDialog");
  await palette.locator('[data-testid="action-palette-input"]').fill("new animation");
  await palette.locator('[data-testid="action-palette-item"][data-action-id="new-animation"]').click();
  const dialog = page.locator('gnumarus-shell dialog#animationCreateDialog');
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="animation-create-name"]').fill("Jump");
  await dialog.locator('[data-testid="animation-create-ok"]').click();
  await expect(page.locator('gnumarus-shell [data-testid="animation-select"]')).toHaveValue("Jump");
  expect(await namedAnimations(page)).toEqual([{ name: "Jump", loop: true, pingpong: false, reverse: false, frames: [{ frame: 1, duration: null }] }]);
});

test("Ctrl+Shift+Arrows create layers and frames @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.keyboard.press("Control+Shift+ArrowUp");
  let state = await getLayers(page);
  expect(state.layers.map((layer) => layer.id)).toEqual(["layer0", "layer1"]);
  expect(state.active).toBe("layer1");
  await page.keyboard.press("Control+Shift+ArrowDown");
  state = await getLayers(page);
  expect(state.layers.map((layer) => layer.id)).toEqual(["layer0", "layer2", "layer1"]);
  expect(state.active).toBe("layer2");
  await page.keyboard.press("Control+Shift+ArrowLeft");
  let matrix = await getMatrix(page);
  expect(matrix.frameCount).toBe(2);
  expect(matrix.currentFrame).toBe(0);
  await page.keyboard.press("Control+Shift+ArrowRight");
  matrix = await getMatrix(page);
  expect(matrix.frameCount).toBe(3);
  expect(matrix.currentFrame).toBe(1);
});

test("first painted cell content is named C1 @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await paintCenter(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Content manager" }).click();
  const dialog = page.locator("gnumarus-shell dialog#contentManagerDialog");
  await expect(dialog).toBeVisible();
  const contentItem = dialog.locator('[data-testid="content-manager-item"][data-kind="content"]');
  await expect(contentItem).toHaveCount(1);
  await expect(contentItem.locator(".picker-name")).toHaveText("C1");
});

test("new animation dialog has a color field and blocks OK on bad frames @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await page.getByRole("button", { name: "Add frame", exact: true }).click();
  await page.getByRole("button", { name: "Add frame", exact: true }).click();
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.locator('[data-testid="anim-frame"][data-frame="0"]').click({ button: "right" });
  await page.getByRole("button", { name: "New animation" }).click();
  const dialog = page.locator("gnumarus-shell dialog#animationCreateDialog");
  await expect(dialog).toBeVisible();
  // Tag color defaults to a valid hex color and is editable.
  const color = dialog.locator('[data-testid="animation-create-color"]');
  await expect(color).toHaveValue(/^#[0-9a-f]{6}$/);
  await color.fill("#123456");
  // An out-of-range frame highlights the field and blocks OK.
  const frames = dialog.locator('[data-testid="animation-create-frames"]');
  await frames.fill("1,99");
  await expect(dialog.locator('[data-testid="animation-create-frames-error"]')).toContainText("does not exist");
  await expect(frames).toHaveClass(/input-invalid/);
  await dialog.locator('[data-testid="animation-create-ok"]').click();
  await expect(dialog).toBeVisible();
  await expect(page.locator("gnumarus-shell")).not.toContainText("Animation Walk added");
  // An empty sequence is invalid too.
  await frames.fill("");
  await expect(dialog.locator('[data-testid="animation-create-frames-error"]')).toBeVisible();
  await dialog.locator('[data-testid="animation-create-ok"]').click();
  await expect(dialog).toBeVisible();
  // Fixing the sequence clears the error and OK creates with the color.
  await frames.fill("1,2:0.5");
  await expect(dialog.locator('[data-testid="animation-create-frames-error"]')).toHaveCount(0);
  await expect(frames).not.toHaveClass(/input-invalid/);
  await dialog.locator('[data-testid="animation-create-name"]').fill("Walk");
  await dialog.locator('[data-testid="animation-create-ok"]').click();
  await expect(dialog).toBeHidden();
  const stored = await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { getNamedAnimations(): Array<{ color?: string }> } } };
    return root.__gnumarus?.engine?.getNamedAnimations()[0]?.color ?? null;
  });
  expect(stored).toBe("#123456");
});

test("new animation dialog explains the frame list @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.locator('[data-testid="anim-frame"][data-frame="0"]').click({ button: "right" });
  await page.getByRole("button", { name: "New animation" }).click();
  const create = page.locator("gnumarus-shell dialog#animationCreateDialog");
  await expect(create).toBeVisible();
  const hint = create.locator("h3 + p");
  await expect(hint).toContainText("comma separated list of frame numbers starting from 1");
  await expect(hint.locator("code")).toHaveText("1:0.4, 2-4, 7, 3, 6");
  for (const testId of [
    "animation-create-name",
    "animation-create-frames",
    "animation-create-color",
    "animation-create-loop",
    "animation-create-pingpong",
    "animation-create-reverse",
  ]) {
    const field = create.locator(`[data-testid="${testId}"]`);
    await expect(field).toHaveAttribute("title", /.+/);
  }
  // Narrow modal: the hint wraps instead of stretching the dialog.
  const layout = await create.evaluate((element) => {
    const hint = element.querySelector("h3 + p") as HTMLElement | null;
    const style = hint ? getComputedStyle(hint) : null;
    const parsed = style ? parseFloat(style.lineHeight) : NaN;
    const base = Number.isFinite(parsed) && parsed > 0 ? parsed : parseFloat(style?.fontSize ?? "16") * 1.2;
    const height = hint?.getBoundingClientRect().height ?? 0;
    return {
      width: element.getBoundingClientRect().width,
      hintLines: base > 0 ? height / base : 0,
      scrollWidth: (element as HTMLElement).scrollWidth,
      clientWidth: (element as HTMLElement).clientWidth,
      scrollHeight: (element as HTMLElement).scrollHeight,
      clientHeight: (element as HTMLElement).clientHeight,
    };
  });
  expect(layout.width).toBeLessThanOrEqual(700);
  expect(layout.hintLines).toBeGreaterThan(1);
  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.clientWidth);
  expect(layout.scrollHeight).toBeLessThanOrEqual(layout.clientHeight);
});

test("content manager renames textures, contents, layers and frames @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await page.getByRole("button", { name: "Bucket fill" }).click();
  await paintCenter(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Content manager" }).click();
  const dialog = page.locator("gnumarus-shell dialog#contentManagerDialog");
  await expect(dialog).toBeVisible();
  const renameDialog = page.locator("gnumarus-shell dialog#managerRenameDialog");
  const menu = page.locator('[data-testid="content-manager-actions-menu"]');
  const rename = async (kind: string, name: string): Promise<void> => {
    await dialog.locator(`[data-testid="content-manager-tab"][data-kind="${kind}"]`).click();
    if (kind === "layer" || kind === "frame") {
      await dialog.locator(`[data-testid="content-manager-rename"][data-kind="${kind}"]`).click();
    } else {
      await dialog.locator(`[data-testid="content-manager-actions"][data-kind="${kind}"]`).click();
      await menu.getByRole("button", { name: "Rename", exact: true }).click();
    }
    await expect(renameDialog).toBeVisible();
    await expect(renameDialog.locator("#managerRename")).not.toHaveValue("");
    await renameDialog.locator("#managerRename").fill(name);
    await renameDialog.locator('[data-testid="content-manager-rename-confirm"]').click();
    await expect(renameDialog).toBeHidden();
    await expect(page.locator("gnumarus-shell")).toContainText(`Renamed to ${name}`);
  };
  await rename("texture", "RedTex");
  await expect(dialog.locator('[data-testid="content-manager-item"][data-kind="texture"] .picker-name')).toHaveText("RedTex");
  await rename("content", "RedCell");
  await expect(dialog.locator('[data-testid="content-manager-item"][data-kind="content"] .picker-name')).toHaveText("RedCell");
  await rename("layer", "Ink");
  await expect(dialog.locator('[data-testid="content-manager-item"][data-kind="layer"] .picker-name')).toHaveText("Ink");
  await rename("frame", "First");
  await expect(dialog.locator('[data-testid="content-manager-item"][data-kind="frame"] .picker-name')).toHaveText("First");
  // Blank names cancel without renaming.
  await dialog.locator('[data-testid="content-manager-tab"][data-kind="texture"]').click();
  await dialog.locator('[data-testid="content-manager-actions"][data-kind="texture"]').click();
  await menu.getByRole("button", { name: "Rename", exact: true }).click();
  await expect(renameDialog).toBeVisible();
  await renameDialog.locator("#managerRename").fill("");
  await renameDialog.locator('[data-testid="content-manager-rename-confirm"]').click();
  await expect(renameDialog).toBeHidden();
  await expect(dialog.locator('[data-testid="content-manager-item"][data-kind="texture"] .picker-name')).toHaveText("RedTex");
  expect((await getLayers(page)).layers.map((layer) => layer.name)).toEqual(["Ink"]);
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await expect(matrix.locator('[data-testid="anim-frame"][data-frame="0"]')).toContainText("First");
  // Names survive save + reopen.
  await stubProjectDirectory(page);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
  expect((await getLayers(page)).layers.map((layer) => layer.name)).toEqual(["Ink"]);
  await expect(matrix.locator('[data-testid="anim-frame"][data-frame="0"]')).toContainText("First");
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Content manager" }).click();
  await dialog.locator('[data-testid="content-manager-tab"][data-kind="texture"]').click();
  await expect(dialog.locator('[data-testid="content-manager-item"][data-kind="texture"] .picker-name')).toHaveText("RedTex");
  await dialog.locator('[data-testid="content-manager-tab"][data-kind="content"]').click();
  await expect(dialog.locator('[data-testid="content-manager-item"][data-kind="content"] .picker-name')).toHaveText("RedCell");
});
