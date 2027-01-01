import { expect, test } from "@playwright/test";
import { getDefaultFrameDuration, getFrameDuration, getMatrixFrame, loadBlankProject, openPicker, readPixel, setBrushColor } from "./e2e-helpers";

test("custom picker edits brush color through models and inputs", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const picker = await openPicker(page, "brushColor");
  const modelSelect = picker.locator("select#modelSelect");
  await expect(modelSelect.locator("option")).toHaveCount(13);
  for (const id of ["hsl", "okhsl", "hsv", "okhsv", "ard", "hwb", "ypbpr", "lab", "oklab", "lch", "oklch", "rgb", "cmyk"]) {
    await expect(modelSelect.locator(`option[value="${id}"]`)).toHaveCount(1);
  }
  await modelSelect.selectOption("rgb");
  await picker.getByLabel("Red", { exact: true }).fill("255");
  await picker.getByLabel("Green", { exact: true }).fill("0");
  await picker.getByLabel("Blue", { exact: true }).fill("0");
  await picker.getByLabel("Alpha", { exact: true }).fill("255");
  await expect(page.locator("gnumarus-shell")).toContainText("#ff0000");
  await modelSelect.selectOption("cmyk");
  await expect(picker.getByLabel("Cyan", { exact: true })).toHaveValue("0.0");
  await expect(picker.getByLabel("Magenta", { exact: true })).toHaveValue("100.0");
  await picker.getByLabel("Yellow", { exact: true }).fill("0");
  await picker.getByLabel("Magenta", { exact: true }).fill("0");
  await picker.getByLabel("Cyan", { exact: true }).fill("100");
  await picker.getByLabel("Black", { exact: true }).fill("0");
  await expect(page.locator("gnumarus-shell")).toContainText("#00ffff");
  await modelSelect.selectOption("hsl");
  await expect(picker.getByLabel("Hue", { exact: true })).toHaveValue("180.0");
  const canvas = page.locator("gnumarus-shell canvas");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  await page.keyboard.press("Escape");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 0, g: 255, b: 255, a: 255 });
});

test("custom picker bars render gradients and drag to change color", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await setBrushColor(page, "#ff0000");
  const picker = await openPicker(page, "brushColor");
  await picker.locator("select#modelSelect").selectOption("hsl");
  const hueBar = picker.locator('[data-testid="axis-bar-h"]');
  const style = await hueBar.getAttribute("style");
  expect(style).toContain("linear-gradient(to right");
  expect(style).toContain("rgb(255, 0, 0) 0%");
  expect(style).toContain("100%");
  const before = await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { colorValue: string } } };
    return root.__gnumarus?.shell?.colorValue ?? "";
  });
  const barBox = await hueBar.boundingBox();
  if (barBox === null) {
    throw new Error("hue bar has no bounding box");
  }
  await page.mouse.move(barBox.x + barBox.width * 0.9, barBox.y + barBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(barBox.x + barBox.width * 0.1, barBox.y + barBox.height / 2, { steps: 5 });
  await page.mouse.up();
  const after = await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { colorValue: string } } };
    return root.__gnumarus?.shell?.colorValue ?? "";
  });
  expect(after).not.toBe(before);
  await expect(picker.getByLabel("Hue", { exact: true })).not.toHaveValue("0.0");
});

test("custom picker supports alpha and clamps manual input", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const picker = await openPicker(page, "brushColor");
  await picker.locator("select#modelSelect").selectOption("rgb");
  await picker.getByLabel("Red", { exact: true }).fill("10");
  await picker.getByLabel("Green", { exact: true }).fill("20");
  await picker.getByLabel("Blue", { exact: true }).fill("30");
  await picker.getByLabel("Alpha", { exact: true }).fill("128");
  await expect(page.locator("gnumarus-shell")).toContainText("#0a141e80");
  const canvas = page.locator("gnumarus-shell canvas");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("canvas has no bounding box");
  }
  await page.keyboard.press("Escape");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 10, g: 20, b: 30, a: 128 });
  await page.locator("gnumarus-shell [data-testid='fg-well']").click();
  await picker.locator("select#modelSelect").selectOption("hsv");
  await picker.getByLabel("Saturation", { exact: true }).fill("999");
  // The draft keeps raw text while typing; blur commits the clamped value.
  await picker.getByLabel("Saturation", { exact: true }).press("Tab");
  await expect(picker.getByLabel("Saturation", { exact: true })).toHaveValue("100.0");
  const hueBefore = await picker.getByLabel("Hue", { exact: true }).inputValue();
  await picker.getByLabel("Hue", { exact: true }).fill("");
  await picker.getByLabel("Hue", { exact: true }).press("Tab");
  await expect(picker.getByLabel("Hue", { exact: true })).toHaveValue(hueBefore);
});

test("custom picker defaults to hsl and exposes alpha in every model", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const picker = await openPicker(page, "brushColor");
  await expect(picker.locator("select#modelSelect")).toHaveValue("hsl");
  for (const id of ["hsl", "okhsl", "hsv", "okhsv", "ard", "hwb", "ypbpr", "lab", "oklab", "lch", "oklch", "rgb", "cmyk"]) {
    await picker.locator("select#modelSelect").selectOption(id);
    await expect(picker.getByLabel("Alpha", { exact: true })).toBeVisible();
  }
  await picker.locator("select#modelSelect").selectOption("hsv");
  await picker.getByLabel("Hue", { exact: true }).fill("0");
  await picker.getByLabel("Saturation", { exact: true }).fill("100");
  await picker.getByLabel("Value", { exact: true }).fill("100");
  await picker.getByLabel("Alpha", { exact: true }).fill("128");
  await expect(page.locator("gnumarus-shell")).toContainText("#ff000080");
});

test("custom picker ard uses diagonal 0-360 and ratio 0-255", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const picker = await openPicker(page, "brushColor");
  await picker.locator("select#modelSelect").selectOption("ard");
  await expect(picker.getByLabel("Angle", { exact: true })).toHaveAttribute("max", "360");
  await expect(picker.getByLabel("Ratio", { exact: true })).toHaveAttribute("max", "255");
  await expect(picker.getByLabel("Diagonal", { exact: true })).toHaveAttribute("max", "360");
  await picker.getByLabel("Angle", { exact: true }).fill("30");
  await picker.getByLabel("Ratio", { exact: true }).fill("255");
  await picker.getByLabel("Diagonal", { exact: true }).fill("120");
  await expect(page.locator("gnumarus-shell")).toContainText("#ff0000");
});

test("custom picker sliders and inputs work while value is zero", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const picker = await openPicker(page, "brushColor");
  await picker.locator("select#modelSelect").selectOption("hsv");
  await picker.getByLabel("Value", { exact: true }).fill("0");
  const hueBar = picker.locator('[data-testid="axis-bar-h"]');
  const hueBox = await hueBar.boundingBox();
  if (hueBox === null) {
    throw new Error("hue bar has no bounding box");
  }
  await page.mouse.move(hueBox.x + hueBox.width * 0.75, hueBox.y + hueBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(hueBox.x + hueBox.width * 0.25, hueBox.y + hueBox.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(picker.getByLabel("Hue", { exact: true })).not.toHaveValue("0.0");
  await picker.getByLabel("Saturation", { exact: true }).fill("50");
  await picker.getByLabel("Saturation", { exact: true }).press("Tab");
  await expect(picker.getByLabel("Saturation", { exact: true })).toHaveValue("50.0");
  await picker.getByLabel("Value", { exact: true }).fill("100");
  await expect(page.locator("gnumarus-shell")).not.toContainText("#000000");
});

test("frame menu sets and clears an explicit frame duration", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  expect(await getFrameDuration(page, 0)).toBeNull();
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.getByRole("button", { name: "Add frame", exact: true }).click();
  await matrix.locator('[data-testid="anim-frame"][data-frame="1"]').click({ button: "right" });
  await page.getByRole("button", { name: "Set frame duration…" }).click();
  const singleDialog = page.locator("gnumarus-shell dialog#frameDurationDialog");
  await expect(singleDialog).toContainText("How long this frame shows during playback");
  await expect(singleDialog).not.toContainText("evenly divided");
  await page.locator("gnumarus-shell input#frameDuration").fill("0.25");
  await page.getByRole("button", { name: "Set", exact: true }).click();
  expect(await getFrameDuration(page, 1)).toBe(0.25);
  expect(await getFrameDuration(page, 0)).toBeNull();
  await expect(page.locator("gnumarus-shell")).toContainText("Frame 2 duration: 0.25 s");
  await matrix.locator('[data-testid="anim-frame"][data-frame="1"]').click({ button: "right" });
  await page.getByRole("button", { name: "Set frame duration…" }).click();
  await expect(page.locator("gnumarus-shell input#frameDuration")).toHaveValue("0.25");
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.locator("gnumarus-shell dialog#frameDurationDialog")).toBeHidden();
  expect(await getFrameDuration(page, 1)).toBeNull();
  await expect(page.locator("gnumarus-shell")).toContainText("uses the project default");
});

test("project default frame duration is configurable with a reset", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  expect(await getDefaultFrameDuration(page)).toBe(0.25);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Default frame duration");
  const input = page.locator("gnumarus-shell input#defaultFrameDuration");
  await expect(input).toHaveValue("0.25");
  await expect(page.getByRole("button", { name: "Reset default frame duration to default" })).toHaveCount(0);
  await input.fill("0.5");
  expect(await getDefaultFrameDuration(page)).toBe(0.5);
  await expect(page.getByRole("button", { name: "Reset default frame duration to default" })).toBeVisible();
  await expect(page.locator("gnumarus-shell")).toContainText("Default frame duration: 0.5 s");
  await page.getByRole("button", { name: "Reset default frame duration to default" }).click();
  expect(await getDefaultFrameDuration(page)).toBe(0.25);
  await expect(page.getByRole("button", { name: "Reset default frame duration to default" })).toHaveCount(0);
});

test("menubar closes on outside click and Escape", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const menubar = page.locator("gnumarus-shell .menubar");
  const fileItem = menubar.getByRole("button", { name: "New Project", exact: true });
  await page.getByRole("button", { name: "File" }).click();
  await expect(fileItem).toBeVisible();
  await page.locator("gnumarus-shell canvas").click();
  await expect(fileItem).toBeHidden();
  await page.getByRole("button", { name: "File" }).click();
  await expect(fileItem).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(fileItem).toBeHidden();
});

test("menubar switches menus on hover while open", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const menubar = page.locator("gnumarus-shell .menubar");
  const fileItem = menubar.getByRole("button", { name: "New Project", exact: true });
  const editItem = menubar.getByRole("button", { name: "Settings", exact: true });
  const helpItem = menubar.getByRole("button", { name: "Manual", exact: true });
  // Hovering with no menu open opens nothing.
  await menubar.getByRole("button", { name: "Edit", exact: true }).hover();
  await expect(fileItem).toBeHidden();
  await expect(editItem).toBeHidden();
  await page.getByRole("button", { name: "File" }).click();
  await expect(fileItem).toBeVisible();
  await menubar.getByRole("button", { name: "Edit", exact: true }).hover();
  await expect(fileItem).toBeHidden();
  await expect(editItem).toBeVisible();
  await menubar.getByRole("button", { name: "Help" }).hover();
  await expect(editItem).toBeHidden();
  await expect(helpItem).toBeVisible();
});

test("playback suspends onion skin and restores it on stop @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  const onion = matrix.locator('[data-testid="onion-toggle"]');
  await onion.click();
  await expect(onion).toHaveClass(/active/);
  await matrix.getByRole("button", { name: "Play animation", exact: true }).click();
  await expect(matrix.getByRole("button", { name: "Stop animation", exact: true })).toBeVisible();
  await expect(onion).not.toHaveClass(/active/);
  await matrix.getByRole("button", { name: "Stop animation", exact: true }).click();
  await expect(matrix.getByRole("button", { name: "Play animation", exact: true })).toBeVisible();
  await expect(onion).toHaveClass(/active/);
});

test("playback advances frames by duration and stops on demand", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.getByRole("button", { name: "Add frame", exact: true }).click();
  await matrix.getByRole("button", { name: "Add frame", exact: true }).click();
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: { engine?: { setFrameDuration(f: number, d: number | null): boolean; setCurrentFrame(f: number): boolean } };
    };
    root.__gnumarus?.engine?.setFrameDuration(0, 0.2);
    root.__gnumarus?.engine?.setFrameDuration(2, 0.2);
    root.__gnumarus?.engine?.setCurrentFrame(1);
  });
  await expect(matrix.locator('[data-testid="anim-frame"][data-frame="1"]')).toHaveAttribute("aria-label", /current/);
  await matrix.getByRole("button", { name: "Play animation", exact: true }).click();
  await expect(matrix.getByRole("button", { name: "Stop animation", exact: true })).toBeVisible();
  await expect
    .poll(async () => getMatrixFrame(page), { timeout: 5000 })
    .toBe(2);
  await matrix.getByRole("button", { name: "Stop animation", exact: true }).click();
  const stoppedAt = await getMatrixFrame(page);
  await page.waitForTimeout(400);
  expect(await getMatrixFrame(page)).toBe(stoppedAt);
  await expect(matrix.getByRole("button", { name: "Play animation", exact: true })).toBeVisible();
});

test("reverse animation plays frames in reverse order @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const matrix = page.locator('gnumarus-shell [data-testid="animation-matrix"]');
  await matrix.getByRole("button", { name: "Add frame", exact: true }).click();
  await matrix.getByRole("button", { name: "Add frame", exact: true }).click();
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { engine?: { setFrameDuration(f: number, d: number | null): boolean } } };
    root.__gnumarus?.engine?.setFrameDuration(0, 0.2);
    root.__gnumarus?.engine?.setFrameDuration(1, 0.2);
    root.__gnumarus?.engine?.setFrameDuration(2, 0.2);
  });
  await matrix.locator('[data-testid="anim-frame"][data-frame="0"]').click();
  await matrix.locator('[data-testid="anim-frame"][data-frame="1"]').click({ modifiers: ["Control"] });
  await matrix.locator('[data-testid="anim-frame"][data-frame="2"]').click({ modifiers: ["Control"] });
  await matrix.locator('[data-testid="anim-frame"][data-frame="2"]').click({ button: "right" });
  await page.getByRole("button", { name: "New animation" }).click();
  const dialog = page.locator("gnumarus-shell dialog#animationCreateDialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="animation-create-name"]').fill("Back");
  await dialog.locator('[data-testid="animation-create-loop"]').check();
  await dialog.locator('[data-testid="animation-create-reverse"]').check();
  await dialog.locator('[data-testid="animation-create-ok"]').click();
  await matrix.getByRole("button", { name: "Play animation", exact: true }).click();
  await expect.poll(async () => getMatrixFrame(page), { timeout: 5000 }).toBe(1);
  await expect.poll(async () => getMatrixFrame(page), { timeout: 5000 }).toBe(0);
  await matrix.getByRole("button", { name: "Stop animation", exact: true }).click();
});

test("opening the picker on black keeps black by default @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const picker = await openPicker(page, "brushColor");
  const hexInput = picker.locator("#hexInput");
  await expect(hexInput).toHaveValue("#000000");
  await expect(picker.getByLabel("Saturation", { exact: true })).toHaveValue("0.0");
  await expect(picker.getByLabel("Lightness", { exact: true })).toHaveValue("0.0");
});

test("switch out of black when opening the color picker is an off-by-default setting @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const dialog = page.locator("gnumarus-shell dialog#settingsDialog");
  const openSwitch = dialog.locator("input#blackSwitchOnOpen");
  await expect(openSwitch).not.toBeChecked();
  await expect(openSwitch).toHaveAttribute(
    "title",
    "When on, opening the color picker on pure black jumps to a vivid color (maximum saturation/value) instead of keeping black; when off, the color stays unchanged",
  );
  // Isolate the open-picker switch from the model-switch setting so the
  // HSV assertion below exercises opening, not selecting the model.
  await dialog.locator("input#blackSwitchOutOfBlack").uncheck();
  await openSwitch.check();
  expect(await page.evaluate(() => window.localStorage.getItem("gnumarus.settings.blackSwitch.v1"))).toContain(
    '"switchOutOfBlackOnOpen":true',
  );
  const reset = dialog.getByRole("button", { name: "Reset open-picker black switch to default" });
  await expect(reset).toBeVisible();
  await page.keyboard.press("Escape");

  const picker = await openPicker(page, "brushColor");
  // Opening on black in the default HSL model switches out immediately.
  await expect(picker.locator("#hexInput")).toHaveValue("#ff0000");
  await expect(picker.getByLabel("Saturation", { exact: true })).toHaveValue("100.0");
  await expect(picker.getByLabel("Lightness", { exact: true })).toHaveValue("50.0");
  // Switch to HSV, go back to pure black (model switching is off), close
  // and reopen: the open-picker switch must set saturation/value to 100.
  await picker.locator("select#modelSelect").selectOption("hsv");
  await picker.locator("#hexInput").fill("#000000");
  await expect(picker.locator("#hexInput")).toHaveValue("#000000");
  await expect(picker.getByLabel("Saturation", { exact: true })).toHaveValue("0.0");
  await expect(picker.getByLabel("Value", { exact: true })).toHaveValue("0.0");
  await page.keyboard.press("Escape");
  await expect(picker.getByRole("dialog", { name: "Color picker" })).toBeHidden();
  const reopened = await openPicker(page, "brushColor");
  await expect(reopened.locator("select#modelSelect")).toHaveValue("hsv");
  await expect(reopened.getByLabel("Saturation", { exact: true })).toHaveValue("100.0");
  await expect(reopened.getByLabel("Value", { exact: true })).toHaveValue("100.0");
  await expect(reopened.locator("#hexInput")).toHaveValue("#ff0000");

  // Turning the setting off again leaves the current color unchanged on
  // open, and resetting restores the default off state.
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(dialog.locator("input#blackSwitchOnOpen")).toBeChecked();
  await reset.click();
  await expect(dialog.locator("input#blackSwitchOnOpen")).not.toBeChecked();
  await expect(reset).toHaveCount(0);
  expect(await page.evaluate(() => window.localStorage.getItem("gnumarus.settings.blackSwitch.v1"))).toContain(
    '"switchOutOfBlackOnOpen":false',
  );
  await page.keyboard.press("Escape");
  await setBrushColor(page, "#000000");
  const closed = await openPicker(page, "brushColor");
  await expect(closed.locator("#hexInput")).toHaveValue("#000000");
});

test("image palette open button matches dialog button styling @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const picker = await openPicker(page, "brushColor");
  await picker.getByTestId("palette-toggle").click();
  const openButton = picker.getByTestId("palette-open");
  await expect(openButton).toBeVisible();
  await expect(openButton).toHaveCSS("background-color", "rgb(14, 99, 156)");
  await expect(openButton).toHaveCSS("color", "rgb(255, 255, 255)");
});

test("black switches out to vivid colors when changing color models @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const picker = await openPicker(page, "brushColor");
  const modelSelect = picker.locator("select#modelSelect");
  const hexInput = picker.locator("#hexInput");
  await expect(modelSelect.locator("option")).toHaveCount(13);
  const optionValues = await modelSelect.locator("option").evaluateAll((options) =>
    options.map((option) => (option as HTMLOptionElement).value),
  );
  expect(optionValues).toEqual(["hsl", "okhsl", "hsv", "okhsv", "ard", "hwb", "ypbpr", "lab", "oklab", "lch", "oklch", "rgb", "cmyk"]);

  await hexInput.fill("#000000");
  await modelSelect.selectOption("rgb");
  await modelSelect.selectOption("hsl");
  await expect(picker.getByLabel("Saturation", { exact: true })).toHaveValue("100.0");
  await expect(picker.getByLabel("Lightness", { exact: true })).toHaveValue("50.0");
  await expect(hexInput).toHaveValue("#ff0000");

  await hexInput.fill("#000000");
  await modelSelect.selectOption("rgb");
  await modelSelect.selectOption("okhsl");
  await expect(picker.getByLabel("Saturation", { exact: true })).toHaveValue("100.0");
  await expect(picker.getByLabel("Lightness", { exact: true })).toHaveValue("56.8");
  await expect(picker.getByLabel("Hue", { exact: true })).toHaveValue("29.2");

  await hexInput.fill("#000000");
  await modelSelect.selectOption("hsv");
  await expect(picker.getByLabel("Saturation", { exact: true })).toHaveValue("100.0");
  await expect(picker.getByLabel("Value", { exact: true })).toHaveValue("100.0");

  await hexInput.fill("#000000");
  await modelSelect.selectOption("okhsv");
  await expect(picker.getByLabel("Saturation", { exact: true })).toHaveValue("100.0");
  await expect(picker.getByLabel("Value", { exact: true })).toHaveValue("100.0");
  await expect(picker.getByLabel("Hue", { exact: true })).toHaveValue("29.2");

  await hexInput.fill("#000000");
  await modelSelect.selectOption("ard");
  await expect(picker.getByLabel("Angle", { exact: true })).toHaveValue("30.0");
  await expect(picker.getByLabel("Ratio", { exact: true })).toHaveValue("255");
  await expect(picker.getByLabel("Diagonal", { exact: true })).toHaveValue("120.0");

  await hexInput.fill("#000000");
  await modelSelect.selectOption("lab");
  await expect(picker.getByLabel("L*", { exact: true })).toHaveValue("53.2");
  await expect(picker.getByLabel("a*", { exact: true })).toHaveValue("80.1");
  await expect(picker.getByLabel("b*", { exact: true })).toHaveValue("67.2");
  await expect(hexInput).toHaveValue("#ff0000");

  await hexInput.fill("#000000");
  await modelSelect.selectOption("lch");
  await expect(picker.getByLabel("L*", { exact: true })).toHaveValue("53.2");
  await expect(picker.getByLabel("C*", { exact: true })).toHaveValue("104.6");
  await expect(picker.getByLabel("H°", { exact: true })).toHaveValue("40.0");
  await expect(hexInput).toHaveValue("#ff0000");

  await hexInput.fill("#000000");
  await modelSelect.selectOption("oklab");
  await expect(picker.getByLabel("L", { exact: true })).toHaveValue("0.628");
  await expect(picker.getByLabel("a", { exact: true })).toHaveValue("0.225");
  await expect(picker.getByLabel("b", { exact: true })).toHaveValue("0.126");
  await expect(hexInput).toHaveValue("#ff0000");

  await hexInput.fill("#000000");
  await modelSelect.selectOption("oklch");
  await expect(picker.getByLabel("L", { exact: true })).toHaveValue("0.628");
  await expect(picker.getByLabel("C", { exact: true })).toHaveValue("0.258");
  await expect(picker.getByLabel("H°", { exact: true })).toHaveValue("29.2");
  await expect(hexInput).toHaveValue("#ff0000");

  await hexInput.fill("#000000");
  await modelSelect.selectOption("ypbpr");
  await expect(picker.getByLabel("Y", { exact: true })).toHaveValue("0.299");
  await expect(picker.getByLabel("Pb", { exact: true })).toHaveValue("-0.169");
  await expect(picker.getByLabel("Pr", { exact: true })).toHaveValue("0.500");
  await expect(hexInput).toHaveValue("#ff0000");

  await hexInput.fill("#000000");
  await modelSelect.selectOption("hwb");
  await expect(picker.getByLabel("Hue", { exact: true })).toHaveValue("0.0");
  await expect(picker.getByLabel("Whiteness", { exact: true })).toHaveValue("0.0");
  await expect(picker.getByLabel("Blackness", { exact: true })).toHaveValue("0.0");
  await expect(hexInput).toHaveValue("#ff0000");

  // rgb and cmyk keep the legacy behavior (no switch).
  await hexInput.fill("#000000");
  await modelSelect.selectOption("rgb");
  await expect(picker.getByLabel("Red", { exact: true })).toHaveValue("0");
  await modelSelect.selectOption("cmyk");
  await expect(picker.getByLabel("Black", { exact: true })).toHaveValue("100.0");
  await expect(hexInput).toHaveValue("#000000");
});

test("custom picker lab edits CIELab axes and alpha @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const picker = await openPicker(page, "brushColor");
  const modelSelect = picker.locator("select#modelSelect");
  await modelSelect.selectOption("lab");
  const l = picker.locator("input.axis-input[data-axis='l']");
  const a = picker.locator("input.axis-input[data-axis='a']");
  const b = picker.locator("input.axis-input[data-axis='b']");
  const alpha = picker.locator("input.axis-input[data-axis='alpha']");
  await expect(l).toHaveAttribute("min", "0");
  await expect(l).toHaveAttribute("max", "100");
  await expect(a).toHaveAttribute("min", "-128");
  await expect(a).toHaveAttribute("max", "128");
  await expect(b).toHaveAttribute("min", "-128");
  await expect(b).toHaveAttribute("max", "128");
  await expect(picker.getByLabel("Alpha", { exact: true })).toHaveValue("255");

  await l.fill("53.24");
  await a.fill("80.09");
  await b.fill("67.2");
  await expect(page.locator("gnumarus-shell")).toContainText("#ff0000");
  await alpha.fill("128");
  await expect(page.locator("gnumarus-shell")).toContainText("#ff000080");
  await page.keyboard.press("Escape");
});

test("custom picker lch edits D65 LCH axes and alpha @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const picker = await openPicker(page, "brushColor");
  const modelSelect = picker.locator("select#modelSelect");
  await modelSelect.selectOption("lch");
  const l = picker.locator("input.axis-input[data-axis='l']");
  const c = picker.locator("input.axis-input[data-axis='c']");
  const h = picker.locator("input.axis-input[data-axis='h']");
  const alpha = picker.locator("input.axis-input[data-axis='alpha']");
  const lLabel = picker.getByLabel("L*", { exact: true });
  const cLabel = picker.getByLabel("C*", { exact: true });
  const hLabel = picker.getByLabel("H°", { exact: true });
  await expect(lLabel).toHaveAttribute("min", "0");
  await expect(lLabel).toHaveAttribute("max", "100");
  await expect(cLabel).toHaveAttribute("min", "0");
  await expect(cLabel).toHaveAttribute("max", "181");
  await expect(hLabel).toHaveAttribute("min", "0");
  await expect(hLabel).toHaveAttribute("max", "360");
  await expect(lLabel).toHaveValue("53.2");
  await expect(cLabel).toHaveValue("104.6");
  await expect(hLabel).toHaveValue("40.0");
  await expect(picker.getByLabel("Alpha", { exact: true })).toHaveValue("255");

  await l.fill("100");
  await c.fill("0");
  await h.fill("0");
  await alpha.fill("128");
  await expect(page.locator("gnumarus-shell")).toContainText("#ffffff80");

  await l.fill("53.2");
  await c.fill("104.6");
  await h.fill("40");
  await alpha.fill("255");
  await expect(page.locator("gnumarus-shell")).toContainText("#ff0000");
  await page.keyboard.press("Escape");
});

test("custom picker oklab edits OKLab axes and alpha @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const picker = await openPicker(page, "brushColor");
  const modelSelect = picker.locator("select#modelSelect");
  await modelSelect.selectOption("oklab");
  const l = picker.locator("input.axis-input[data-axis='l']");
  const a = picker.locator("input.axis-input[data-axis='a']");
  const b = picker.locator("input.axis-input[data-axis='b']");
  const alpha = picker.locator("input.axis-input[data-axis='alpha']");
  const lLabel = picker.getByLabel("L", { exact: true });
  const aLabel = picker.getByLabel("a", { exact: true });
  const bLabel = picker.getByLabel("b", { exact: true });
  await expect(lLabel).toHaveAttribute("min", "0");
  await expect(lLabel).toHaveAttribute("max", "1");
  await expect(lLabel).toHaveAttribute("step", "0.001");
  await expect(aLabel).toHaveAttribute("min", "-0.4");
  await expect(aLabel).toHaveAttribute("max", "0.4");
  await expect(bLabel).toHaveAttribute("min", "-0.4");
  await expect(bLabel).toHaveAttribute("max", "0.4");
  await expect(lLabel).toHaveValue("0.628");
  await expect(aLabel).toHaveValue("0.225");
  await expect(bLabel).toHaveValue("0.126");
  await expect(picker.getByLabel("Alpha", { exact: true })).toHaveValue("255");

  await l.fill("1");
  await a.fill("0");
  await b.fill("0");
  await alpha.fill("128");
  await expect(page.locator("gnumarus-shell")).toContainText("#ffffff80");

  await l.fill("0.628");
  await a.fill("0.225");
  await b.fill("0.126");
  await alpha.fill("255");
  await expect(page.locator("gnumarus-shell")).toContainText("#ff0000");
  await page.keyboard.press("Escape");
});

test("custom picker oklch edits OKLCH axes and alpha @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const picker = await openPicker(page, "brushColor");
  const modelSelect = picker.locator("select#modelSelect");
  await modelSelect.selectOption("oklch");
  const l = picker.locator("input.axis-input[data-axis='l']");
  const c = picker.locator("input.axis-input[data-axis='c']");
  const h = picker.locator("input.axis-input[data-axis='h']");
  const alpha = picker.locator("input.axis-input[data-axis='alpha']");
  const lLabel = picker.getByLabel("L", { exact: true });
  const cLabel = picker.getByLabel("C", { exact: true });
  const hLabel = picker.getByLabel("H°", { exact: true });
  await expect(lLabel).toHaveAttribute("min", "0");
  await expect(lLabel).toHaveAttribute("max", "1");
  await expect(lLabel).toHaveAttribute("step", "0.001");
  await expect(cLabel).toHaveAttribute("min", "0");
  await expect(cLabel).toHaveAttribute("max", "0.566");
  await expect(cLabel).toHaveAttribute("step", "0.001");
  await expect(hLabel).toHaveAttribute("min", "0");
  await expect(hLabel).toHaveAttribute("max", "360");
  await expect(lLabel).toHaveValue("0.628");
  await expect(cLabel).toHaveValue("0.258");
  await expect(hLabel).toHaveValue("29.2");
  await expect(picker.getByLabel("Alpha", { exact: true })).toHaveValue("255");

  await l.fill("1");
  await c.fill("0");
  await h.fill("120");
  await alpha.fill("128");
  await expect(page.locator("gnumarus-shell")).toContainText("#ffffff80");

  await l.fill("0.628");
  await c.fill("0.258");
  await h.fill("29.2");
  await alpha.fill("255");
  await expect(page.locator("gnumarus-shell")).toContainText("#ff0000");
  await page.keyboard.press("Escape");
});

test("custom picker ypbpr edits YPbPr axes and alpha @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const picker = await openPicker(page, "brushColor");
  const modelSelect = picker.locator("select#modelSelect");
  await modelSelect.selectOption("ypbpr");
  const y = picker.locator("input.axis-input[data-axis='y']");
  const pb = picker.locator("input.axis-input[data-axis='pb']");
  const pr = picker.locator("input.axis-input[data-axis='pr']");
  const alpha = picker.locator("input.axis-input[data-axis='alpha']");
  const yLabel = picker.getByLabel("Y", { exact: true });
  const pbLabel = picker.getByLabel("Pb", { exact: true });
  const prLabel = picker.getByLabel("Pr", { exact: true });
  await expect(yLabel).toHaveAttribute("min", "0");
  await expect(yLabel).toHaveAttribute("max", "1");
  await expect(yLabel).toHaveAttribute("step", "0.001");
  await expect(pbLabel).toHaveAttribute("min", "-0.5");
  await expect(pbLabel).toHaveAttribute("max", "0.5");
  await expect(pbLabel).toHaveAttribute("step", "0.001");
  await expect(prLabel).toHaveAttribute("min", "-0.5");
  await expect(prLabel).toHaveAttribute("max", "0.5");
  await expect(prLabel).toHaveAttribute("step", "0.001");
  await expect(yLabel).toHaveValue("0.299");
  await expect(pbLabel).toHaveValue("-0.169");
  await expect(prLabel).toHaveValue("0.500");
  await expect(picker.getByLabel("Alpha", { exact: true })).toHaveValue("255");

  await y.fill("1");
  await pb.fill("0");
  await pr.fill("0");
  await alpha.fill("128");
  await expect(page.locator("gnumarus-shell")).toContainText("#ffffff80");

  await y.fill("0.299");
  await pb.fill("-0.169");
  await pr.fill("0.5");
  await alpha.fill("255");
  await expect(page.locator("gnumarus-shell")).toContainText("#ff0000");
  await page.keyboard.press("Escape");
});

test("custom picker hwb edits HWB axes and alpha @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const picker = await openPicker(page, "brushColor");
  const modelSelect = picker.locator("select#modelSelect");
  await modelSelect.selectOption("hwb");
  const h = picker.locator("input.axis-input[data-axis='h']");
  const w = picker.locator("input.axis-input[data-axis='w']");
  const b = picker.locator("input.axis-input[data-axis='b']");
  const alpha = picker.locator("input.axis-input[data-axis='a']");
  const hueLabel = picker.getByLabel("Hue", { exact: true });
  const wLabel = picker.getByLabel("Whiteness", { exact: true });
  const bLabel = picker.getByLabel("Blackness", { exact: true });
  await expect(hueLabel).toHaveAttribute("min", "0");
  await expect(hueLabel).toHaveAttribute("max", "360");
  await expect(wLabel).toHaveAttribute("min", "0");
  await expect(wLabel).toHaveAttribute("max", "100");
  await expect(wLabel).toHaveAttribute("step", "0.1");
  await expect(bLabel).toHaveAttribute("min", "0");
  await expect(bLabel).toHaveAttribute("max", "100");
  await expect(bLabel).toHaveAttribute("step", "0.1");
  await expect(hueLabel).toHaveValue("0.0");
  await expect(wLabel).toHaveValue("0.0");
  await expect(bLabel).toHaveValue("0.0");
  await expect(picker.getByLabel("Alpha", { exact: true })).toHaveValue("255");

  await h.fill("120");
  await w.fill("50");
  await b.fill("50");
  await alpha.fill("128");
  await expect(page.locator("gnumarus-shell")).toContainText("#80808080");

  await h.fill("0");
  await w.fill("80");
  await b.fill("40");
  await alpha.fill("255");
  await expect(page.locator("gnumarus-shell")).toContainText("#aaaaaa");

  await h.fill("0");
  await w.fill("0");
  await b.fill("0");
  await alpha.fill("255");
  await expect(page.locator("gnumarus-shell")).toContainText("#ff0000");
  await page.keyboard.press("Escape");
});

test("black switch can be disabled in settings @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await page.evaluate(() => window.localStorage.setItem("gnumarus.settings.blackSwitch.v1", '{"switchOutOfBlack":false}'));
  await page.reload();
  await page.waitForSelector("gnumarus-shell canvas");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.locator("gnumarus-shell input#blackSwitchOutOfBlack")).not.toBeChecked();
  await page.keyboard.press("Escape");
  const picker = await openPicker(page, "brushColor");
  const modelSelect = picker.locator("select#modelSelect");
  const hexInput = picker.locator("#hexInput");
  await expect(hexInput).toHaveValue("#000000");
  await hexInput.fill("#000000");
  await modelSelect.selectOption("hsl");
  await expect(picker.getByLabel("Saturation", { exact: true })).toHaveValue("0.0");
  await expect(picker.getByLabel("Lightness", { exact: true })).toHaveValue("0.0");
  await expect(hexInput).toHaveValue("#000000");
  // Re-enabling restores the switch and persists it.
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  await page.locator("gnumarus-shell input#blackSwitchOutOfBlack").check();
  const persisted = await page.evaluate(() => window.localStorage.getItem("gnumarus.settings.blackSwitch.v1"));
  expect(persisted).toContain("true");
  await page.keyboard.press("Escape");
  if (!(await hexInput.isVisible())) {
    await openPicker(page, "brushColor");
  }
  await hexInput.fill("#000000");
  await modelSelect.selectOption("hsv");
  await expect(picker.getByLabel("Saturation", { exact: true })).toHaveValue("100.0");
  await expect(picker.getByLabel("Value", { exact: true })).toHaveValue("100.0");
});

test("sampler dropdown switches between hsv wheel and rgb disc with value bar @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const picker = await openPicker(page, "brushColor");
  const samplerSelect = picker.locator("select#samplerSelect");
  const modelSelect = picker.locator("select#modelSelect");
  await expect(samplerSelect).toBeVisible();
  await expect(samplerSelect.locator("option")).toHaveCount(6);
  const samplerIds = await samplerSelect.locator("option").evaluateAll((options) =>
    options.map((option) => ({ value: (option as HTMLOptionElement).value, text: option.textContent ?? "" })),
  );
  expect(samplerIds).toEqual([
    { value: "triangle", text: "HSV triangle + hue wheel" },
    { value: "circle", text: "RGB circle + value bar" },
    { value: "rybCircle", text: "RYB circle + value bar" },
    { value: "square", text: "HSV square + hue bar" },
    { value: "rectangle", text: "HSL rectangle + saturation bar" },
    { value: "hsvRect", text: "HSV rectangle + value bar" },
  ]);
  await expect(samplerSelect).toHaveValue("triangle");
  const samplerBox = await samplerSelect.boundingBox();
  const modelBox = await modelSelect.boundingBox();
  if (samplerBox === null || modelBox === null) {
    throw new Error("selectors have no bounding box");
  }
  expect(samplerBox.y).toBeLessThan(modelBox.y);
  await expect(picker.locator("label[for='samplerSelect']")).toHaveText("Sampler");
  await expect(picker.getByLabel("Sampler", { exact: true })).toHaveCount(1);

  const wheel = picker.locator('[data-testid="hsv-wheel"]');
  const disc = picker.locator('[data-testid="hsv-disc"]');
  const valueBar = picker.locator('[data-testid="hsv-value-bar"]');
  await expect(wheel).toBeVisible();
  await expect(disc).toHaveCount(0);
  await samplerSelect.selectOption("circle");
  await expect(wheel).toHaveCount(0);
  await expect(disc).toBeVisible();
  await expect(valueBar).toBeVisible();
  await expect(picker.locator('[data-testid="hsv-disc-thumb"]')).toBeVisible();
  await expect(picker.locator('[data-testid="hsv-value-thumb"]')).toBeVisible();
  const discBox = await disc.boundingBox();
  const barBox = await valueBar.boundingBox();
  if (discBox === null || barBox === null) {
    throw new Error("circle sampler has no bounding box");
  }
  expect(discBox.width).toBeCloseTo(discBox.height, 0);
  expect(barBox.height).toBeGreaterThan(barBox.width);
  expect(barBox.x).toBeGreaterThan(discBox.x + discBox.width - 1);

  await modelSelect.selectOption("hsv");
  const hexInput = picker.locator("#hexInput");
  const hueInput = picker.locator("input.axis-input[data-axis='h']");
  const satInput = picker.locator("input.axis-input[data-axis='s']");
  const valInput = picker.locator("input.axis-input[data-axis='v']");
  const alphaInput = picker.locator("input.axis-input[data-axis='a']");
  await hexInput.fill("#ff000080");
  await expect(hueInput).toHaveValue("0.0");
  await expect(satInput).toHaveValue("100.0");
  await expect(valInput).toHaveValue("100.0");
  await expect(alphaInput).toHaveValue("128");

  // Disc center is zero saturation, preserving hue and value.
  await page.mouse.click(discBox.x + discBox.width / 2, discBox.y + discBox.height / 2);
  await expect(satInput).toHaveValue("0.0");
  await expect(valInput).toHaveValue("100.0");
  await expect(hexInput).toHaveValue("#ffffff80");
  await expect(alphaInput).toHaveValue("128");

  // Disc bottom edge is hue 180 with near-full saturation.
  await page.mouse.click(discBox.x + discBox.width / 2, discBox.y + discBox.height - 1);
  expect(Number(await hueInput.inputValue())).toBeCloseTo(180, 0);
  expect(Number(await satInput.inputValue())).toBeGreaterThan(98);
  await expect(valInput).toHaveValue("100.0");
  await expect(alphaInput).toHaveValue("128");

  // Keyboard on the disc moves hue with Left/Right and saturation with Up/Down.
  await hexInput.fill("#00ffff80");
  await expect(hueInput).toHaveValue("180.0");
  await disc.focus();
  const hueBefore = Number(await hueInput.inputValue());
  await page.keyboard.press("ArrowRight");
  const hueAfter = Number(await hueInput.inputValue());
  expect(hueAfter - hueBefore).toBeGreaterThan(0.5);
  expect(hueAfter - hueBefore).toBeLessThan(1.5);
  await expect(satInput).toHaveValue("100.0");
  await page.keyboard.press("ArrowDown");
  const loweredSat = Number(await satInput.inputValue());
  expect(loweredSat).toBeLessThan(99.9);
  expect(loweredSat).toBeGreaterThan(98);
  await page.keyboard.press("ArrowUp");
  expect(Number(await satInput.inputValue())).toBeGreaterThan(99.5);
  await page.keyboard.press("ArrowLeft");
  expect(Number(await hueInput.inputValue())).toBeCloseTo(180, 0);
  await expect(alphaInput).toHaveValue("128");

  // Value bar click changes only value and keeps hue, saturation and alpha.
  const hueBeforeBar = Number(await hueInput.inputValue());
  const satBeforeBar = Number(await satInput.inputValue());
  await page.mouse.click(barBox.x + barBox.width / 2, barBox.y + barBox.height / 2);
  const midValue = Number(await valInput.inputValue());
  expect(midValue).toBeGreaterThan(45);
  expect(midValue).toBeLessThan(55);
  expect(Number(await hueInput.inputValue())).toBeCloseTo(hueBeforeBar, 0);
  expect(Number(await satInput.inputValue())).toBeCloseTo(satBeforeBar, 0);
  await expect(alphaInput).toHaveValue("128");

  // Reaching black keeps the tracked hue/saturation so Home restores cyan.
  await page.mouse.click(barBox.x + barBox.width / 2, barBox.y + barBox.height - 1);
  expect(Number(await valInput.inputValue())).toBeLessThan(1);
  await valueBar.focus();
  await page.keyboard.press("End");
  await expect(valInput).toHaveValue("0.0");
  await expect(hexInput).toHaveValue("#00000080");
  await page.keyboard.press("Home");
  await expect(valInput).toHaveValue("100.0");
  const restoredHex = await hexInput.inputValue();
  expect(restoredHex).toBe("#00ffff80");
  expect(Number(await hueInput.inputValue())).toBeCloseTo(180, 0);
  expect(Number(await satInput.inputValue())).toBeGreaterThan(99.5);
  await page.keyboard.press("End");
  await expect(valInput).toHaveValue("0.0");
  await page.keyboard.press("ArrowUp");
  expect(Number(await valInput.inputValue())).toBeLessThan(2);
  expect(Number(await valInput.inputValue())).toBeGreaterThan(0.5);
  await page.keyboard.press("Home");
  await expect(hexInput).toHaveValue("#00ffff80");
  await expect(alphaInput).toHaveValue("128");

  // Switching back to the triangle sampler keeps the color and hides the disc.
  await samplerSelect.selectOption("triangle");
  await expect(wheel).toBeVisible();
  await expect(disc).toHaveCount(0);
  await expect(hexInput).toHaveValue("#00ffff80");
  await samplerSelect.selectOption("circle");
  await expect(disc).toBeVisible();
  await expect(hexInput).toHaveValue("#00ffff80");
  await page.keyboard.press("Escape");
});

test("square sampler edits the HSV square and hue bar @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const picker = await openPicker(page, "brushColor");
  const samplerSelect = picker.locator("select#samplerSelect");
  await samplerSelect.selectOption("square");
  const wheel = picker.locator('[data-testid="hsv-wheel"]');
  const disc = picker.locator('[data-testid="hsv-disc"]');
  const square = picker.locator('[data-testid="hsv-square"]');
  const squareThumb = picker.locator('[data-testid="hsv-square-thumb"]');
  const hueBar = picker.locator('[data-testid="hsv-hue-bar"]');
  const hueThumb = picker.locator('[data-testid="hsv-hue-thumb"]');
  await expect(wheel).toHaveCount(0);
  await expect(disc).toHaveCount(0);
  await expect(square).toBeVisible();
  await expect(hueBar).toBeVisible();
  await expect(squareThumb).toBeVisible();
  await expect(hueThumb).toBeVisible();
  await expect(square).toHaveAttribute("aria-label", "Saturation and value square");
  await expect(hueBar).toHaveAttribute("aria-label", "Hue bar");
  const squareBox = await square.boundingBox();
  const barBox = await hueBar.boundingBox();
  if (squareBox === null || barBox === null) {
    throw new Error("square sampler has no bounding box");
  }
  expect(squareBox.width).toBeCloseTo(squareBox.height, 0);
  expect(barBox.height).toBeGreaterThan(barBox.width);
  expect(barBox.x).toBeGreaterThan(squareBox.x + squareBox.width - 1);

  await picker.locator("select#modelSelect").selectOption("hsv");
  const hexInput = picker.locator("#hexInput");
  const hueInput = picker.locator("input.axis-input[data-axis='h']");
  const satInput = picker.locator("input.axis-input[data-axis='s']");
  const valInput = picker.locator("input.axis-input[data-axis='v']");
  const alphaInput = picker.locator("input.axis-input[data-axis='a']");
  await hexInput.fill("#ff000080");
  await expect(hueInput).toHaveValue("0.0");
  await expect(satInput).toHaveValue("100.0");
  await expect(valInput).toHaveValue("100.0");
  await expect(alphaInput).toHaveValue("128");
  // Pure red sits in the top-right corner.
  await expect(squareThumb).toHaveAttribute("style", /left: 100%; top: 0%;/);

  const dragSquare = async (fx: number, fy: number): Promise<void> => {
    await page.mouse.move(squareBox.x + squareBox.width / 2, squareBox.y + squareBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(squareBox.x + squareBox.width * fx, squareBox.y + squareBox.height * fy);
    await page.mouse.up();
  };

  // Top-left corner is pure white; alpha is preserved.
  await dragSquare(-0.1, -0.1);
  await expect(hexInput).toHaveValue("#ffffff80");
  await expect(satInput).toHaveValue("0.0");
  await expect(valInput).toHaveValue("100.0");
  await expect(alphaInput).toHaveValue("128");

  // Top-right corner is the pure hue.
  await dragSquare(1.1, -0.1);
  await expect(hexInput).toHaveValue("#ff000080");
  await expect(satInput).toHaveValue("100.0");
  await expect(valInput).toHaveValue("100.0");

  // Both bottom corners are black; saturation is tracked across the black edge.
  await dragSquare(-0.1, 1.1);
  await expect(hexInput).toHaveValue("#00000080");
  await expect(valInput).toHaveValue("0.0");
  await square.focus();
  await page.keyboard.press("ArrowUp");
  await expect(hexInput).toHaveValue("#03030380");
  await expect(hexInput).not.toHaveValue("#03000080");

  await hexInput.fill("#ff000080");
  await dragSquare(1.1, 1.1);
  await expect(hexInput).toHaveValue("#00000080");
  await square.focus();
  await page.keyboard.press("ArrowUp");
  await expect(hexInput).toHaveValue("#03000080");
  await expect(alphaInput).toHaveValue("128");

  // Square keyboard: Left/Right change saturation, Up/Down change value.
  await hexInput.fill("#ff000080");
  await square.focus();
  await page.keyboard.press("ArrowLeft");
  const loweredSat = Number(await satInput.inputValue());
  expect(loweredSat).toBeLessThan(100);
  expect(loweredSat).toBeGreaterThan(97);
  await page.keyboard.press("ArrowDown");
  const loweredVal = Number(await valInput.inputValue());
  expect(loweredVal).toBeLessThan(100);
  expect(loweredVal).toBeGreaterThan(97);
  await expect(alphaInput).toHaveValue("128");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  await expect(valInput).not.toHaveValue("100.0");

  // Hue bar pointer: midpoint is cyan; top returns to red; alpha/hue edits stay in sync.
  await hexInput.fill("#ff000080");
  const dragHue = async (fy: number): Promise<void> => {
    await page.mouse.move(barBox.x + barBox.width / 2, barBox.y + barBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(barBox.x + barBox.width / 2, barBox.y + barBox.height * fy);
    await page.mouse.up();
  };
  await dragHue(0.5);
  await expect(hexInput).toHaveValue("#00ffff80");
  await expect(hueInput).toHaveValue("180.0");
  await expect(satInput).toHaveValue("100.0");
  await expect(valInput).toHaveValue("100.0");
  await expect(alphaInput).toHaveValue("128");
  await dragHue(1.1);
  await expect(hueBar).toHaveAttribute("aria-valuenow", "359.9");
  await expect(hexInput).toHaveValue("#ff000080");
  await dragHue(-0.1);
  await expect(hueBar).toHaveAttribute("aria-valuenow", "0");
  await expect(hexInput).toHaveValue("#ff000080");

  // Hue bar keyboard keeps saturation/value and alpha, and restores hue from red.
  await hexInput.fill("#00ffff80");
  await hueBar.focus();
  await page.keyboard.press("End");
  await expect(hueBar).toHaveAttribute("aria-valuenow", "359.9");
  await expect(hexInput).toHaveValue("#ff000080");
  await page.keyboard.press("ArrowLeft");
  await expect(hueBar).toHaveAttribute("aria-valuenow", "358.9");
  await page.keyboard.press("Home");
  await expect(hueBar).toHaveAttribute("aria-valuenow", "0");
  await expect(hexInput).toHaveValue("#ff000080");
  await page.keyboard.press("ArrowRight");
  await expect(hueBar).toHaveAttribute("aria-valuenow", "1");
  await expect(alphaInput).toHaveValue("128");

  // Switching samplers keeps the color and brings the square back.
  await samplerSelect.selectOption("triangle");
  await expect(wheel).toBeVisible();
  await expect(square).toHaveCount(0);
  await hexInput.fill("#ff000080");
  await samplerSelect.selectOption("circle");
  await expect(disc).toBeVisible();
  await expect(hueBar).toHaveCount(0);
  await samplerSelect.selectOption("square");
  await expect(square).toBeVisible();
  await expect(hueBar).toBeVisible();
  await expect(hexInput).toHaveValue("#ff000080");
  await page.keyboard.press("Escape");
});

test("hsl rectangle sampler edits hue/lightness with a saturation bar @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const picker = await openPicker(page, "brushColor");
  const samplerSelect = picker.locator("select#samplerSelect");
  await samplerSelect.selectOption("rectangle");
  const wheel = picker.locator('[data-testid="hsv-wheel"]');
  const disc = picker.locator('[data-testid="hsv-disc"]');
  const square = picker.locator('[data-testid="hsv-square"]');
  const rect = picker.locator('[data-testid="hsl-rect"]');
  const rectThumb = picker.locator('[data-testid="hsl-rect-thumb"]');
  const satBar = picker.locator('[data-testid="hsl-sat-bar"]');
  const satThumb = picker.locator('[data-testid="hsl-sat-thumb"]');
  await expect(wheel).toHaveCount(0);
  await expect(disc).toHaveCount(0);
  await expect(square).toHaveCount(0);
  await expect(rect).toBeVisible();
  await expect(satBar).toBeVisible();
  await expect(rectThumb).toBeVisible();
  await expect(satThumb).toBeVisible();
  await expect(rect).toHaveAttribute("aria-label", "Hue and lightness rectangle");
  await expect(satBar).toHaveAttribute("aria-label", "Saturation bar");

  const rectBox = await rect.boundingBox();
  const barBox = await satBar.boundingBox();
  if (rectBox === null || barBox === null) {
    throw new Error("rectangle sampler has no bounding box");
  }
  expect(rectBox.width).toBeCloseTo(rectBox.height, 0);
  expect(barBox.height).toBeGreaterThan(barBox.width);
  expect(barBox.x).toBeGreaterThan(rectBox.x + rectBox.width - 1);
  // The field itself always shows white top, pure hues in the middle and black bottom.
  const rectBackground = await rect.evaluate((element) => getComputedStyle(element).backgroundImage);
  expect(rectBackground).toContain("rgb(255, 255, 255) 0%");
  expect(rectBackground).toContain("rgba(255, 255, 255, 0) 50%");
  expect(rectBackground).toContain("rgba(0, 0, 0, 0) 50%");
  expect(rectBackground).toContain("rgb(0, 0, 0) 100%");
  expect(rectBackground).toContain("linear-gradient(to right");

  await expect(picker.locator("select#modelSelect")).toHaveValue("hsl");
  const hexInput = picker.locator("#hexInput");
  const hueInput = picker.locator("input.axis-input[data-axis='h']");
  const satInput = picker.locator("input.axis-input[data-axis='s']");
  const lightInput = picker.locator("input.axis-input[data-axis='l']");
  const alphaInput = picker.locator("input.axis-input[data-axis='a']");
  await hexInput.fill("#ff000080");
  await expect(hueInput).toHaveValue("0.0");
  await expect(satInput).toHaveValue("100.0");
  await expect(lightInput).toHaveValue("50.0");
  await expect(alphaInput).toHaveValue("128");
  await expect(rectThumb).toHaveAttribute("style", /left: 0%; top: 50%;/);

  const dragRect = async (fx: number, fy: number): Promise<void> => {
    await page.mouse.move(rectBox.x + rectBox.width / 2, rectBox.y + rectBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(rectBox.x + rectBox.width * fx, rectBox.y + rectBox.height * fy);
    await page.mouse.up();
  };
  const dragBar = async (fy: number): Promise<void> => {
    await page.mouse.move(barBox.x + barBox.width / 2, barBox.y + barBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(barBox.x + barBox.width / 2, barBox.y + barBox.height * fy);
    await page.mouse.up();
  };

  // Top row is white everywhere, including both top corners.
  await dragRect(0.5, -0.1);
  await expect(hexInput).toHaveValue("#ffffff80");
  await expect(lightInput).toHaveValue("100.0");
  await expect(alphaInput).toHaveValue("128");
  await dragRect(-0.1, -0.1);
  await expect(hexInput).toHaveValue("#ffffff80");
  await dragRect(1.1, -0.1);
  await expect(hexInput).toHaveValue("#ffffff80");

  // Leaving white restores the tracked full saturation at the middle row.
  await dragRect(0.5, 0.5);
  await expect(hexInput).toHaveValue("#00ffff80");
  await expect(lightInput).toHaveValue("50.0");

  // Bottom row is black everywhere, and saturation survives the black edge.
  await dragRect(0.5, 1.1);
  await expect(hexInput).toHaveValue("#00000080");
  await expect(lightInput).toHaveValue("0.0");
  await dragRect(-0.1, 1.1);
  await expect(hexInput).toHaveValue("#00000080");
  await dragRect(1.1, 1.1);
  await expect(hexInput).toHaveValue("#00000080");
  await dragRect(0.25, 0.5);
  await expect(hexInput).toHaveValue("#80ff0080");
  const yellowGreenHue = Number(await hueInput.inputValue());
  expect(yellowGreenHue).toBeGreaterThan(89);
  expect(yellowGreenHue).toBeLessThan(91);
  await expect(lightInput).toHaveValue("50.0");

  // The middle rows show pure hues at 50% lightness across the width.
  await dragRect(0.5, 0.5);
  await expect(hexInput).toHaveValue("#00ffff80");
  await expect(hueInput).toHaveValue("180.0");
  await dragRect(1.1, 0.5);
  await expect(hexInput).toHaveValue("#ff000080");
  await expect(hueInput).toHaveValue("359.9");

  // Keyboard: Left/Right change hue, Up/Down change lightness; Shift is coarse.
  await hexInput.fill("#ff000080");
  await rect.focus();
  await page.keyboard.press("ArrowRight");
  const hueStep = Number(await hueInput.inputValue());
  expect(hueStep).toBeGreaterThan(0.5);
  expect(hueStep).toBeLessThan(1.5);
  await expect(lightInput).toHaveValue("50.0");
  await page.keyboard.press("ArrowDown");
  await expect(lightInput).toHaveValue("49.0");
  await page.keyboard.press("ArrowUp");
  await expect(lightInput).toHaveValue("50.0");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  const shiftedHue = Number(await hueInput.inputValue());
  expect(shiftedHue).toBeGreaterThan(10.5);
  expect(shiftedHue).toBeLessThan(12.5);
  await expect(alphaInput).toHaveValue("128");

  // Saturation bar pointer changes only saturation, preserving hue/lightness/alpha.
  await hexInput.fill("#ff000080");
  await expect(satBar).toHaveAttribute("aria-valuenow", "100");
  await dragBar(0.5);
  await expect(hexInput).toHaveValue("#bf404080");
  await expect(hueInput).toHaveValue("0.0");
  await expect(lightInput).toHaveValue("50.0");
  await expect(alphaInput).toHaveValue("128");
  const halfSat = Number(await satBar.getAttribute("aria-valuenow"));
  expect(halfSat).toBeGreaterThan(49);
  expect(halfSat).toBeLessThan(51);
  await dragBar(1.1);
  await expect(satBar).toHaveAttribute("aria-valuenow", "0");
  await expect(hexInput).toHaveValue("#80808080");
  await dragBar(-0.1);
  await expect(satBar).toHaveAttribute("aria-valuenow", "100");
  await expect(hexInput).toHaveValue(/#ff0[0-3]0[0-3]80/);
  await expect(hueInput).toHaveValue("0.0");
  await expect(alphaInput).toHaveValue("128");

  // Keyboard on the saturation bar adjusts saturation and jumps with Home/End.
  await hexInput.fill("#00ffff80");
  await satBar.focus();
  await page.keyboard.press("ArrowDown");
  const satAfterDown = Number(await satBar.getAttribute("aria-valuenow"));
  expect(satAfterDown).toBeGreaterThan(98);
  expect(satAfterDown).toBeLessThan(100);
  await expect(hueInput).toHaveValue("180.0");
  await expect(lightInput).toHaveValue("50.0");
  await page.keyboard.press("End");
  await expect(satBar).toHaveAttribute("aria-valuenow", "0");
  await expect(hexInput).toHaveValue("#80808080");
  await page.keyboard.press("Home");
  await expect(satBar).toHaveAttribute("aria-valuenow", "100");
  await expect(hexInput).toHaveValue(/^#0[01]ffff80/);
  await expect(hueInput).toHaveValue("180.0");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.up("Shift");
  const satAfterShift = Number(await satBar.getAttribute("aria-valuenow"));
  expect(satAfterShift).toBeGreaterThan(88);
  expect(satAfterShift).toBeLessThan(92);
  await expect(alphaInput).toHaveValue("128");

  // Switching among all four samplers keeps the color and current controls.
  await hexInput.fill("#00ffff80");
  await samplerSelect.selectOption("triangle");
  await expect(wheel).toBeVisible();
  await expect(rect).toHaveCount(0);
  await samplerSelect.selectOption("circle");
  await expect(disc).toBeVisible();
  await expect(rect).toHaveCount(0);
  await samplerSelect.selectOption("square");
  await expect(square).toBeVisible();
  await expect(rect).toHaveCount(0);
  await expect(hexInput).toHaveValue("#00ffff80");
  await samplerSelect.selectOption("rectangle");
  await expect(rect).toBeVisible();
  await expect(satBar).toBeVisible();
  await expect(hexInput).toHaveValue("#00ffff80");
  await page.keyboard.press("Escape");
});

test("hsv rectangle sampler edits hue/saturation with a right value bar @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const picker = await openPicker(page, "brushColor");
  const samplerSelect = picker.locator("select#samplerSelect");
  await samplerSelect.selectOption("hsvRect");
  const wheel = picker.locator('[data-testid="hsv-wheel"]');
  const disc = picker.locator('[data-testid="hsv-disc"]');
  const square = picker.locator('[data-testid="hsv-square"]');
  const hslRect = picker.locator('[data-testid="hsl-rect"]');
  const hsvRect = picker.locator('[data-testid="hsv-rect"]');
  const hsvRectThumb = picker.locator('[data-testid="hsv-rect-thumb"]');
  const valueBar = picker.locator('[data-testid="hsv-rect-value-bar"]');
  const valueThumb = picker.locator('[data-testid="hsv-rect-value-thumb"]');
  await expect(wheel).toHaveCount(0);
  await expect(disc).toHaveCount(0);
  await expect(square).toHaveCount(0);
  await expect(hslRect).toHaveCount(0);
  await expect(hsvRect).toBeVisible();
  await expect(hsvRectThumb).toBeVisible();
  await expect(valueBar).toBeVisible();
  await expect(valueThumb).toBeVisible();
  await expect(hsvRect).toHaveAttribute("aria-label", "Hue and saturation rectangle");
  await expect(valueBar).toHaveAttribute("aria-label", "Value bar");

  const rectBox = await hsvRect.boundingBox();
  const barBox = await valueBar.boundingBox();
  if (rectBox === null || barBox === null) {
    throw new Error("hsv rectangle sampler has no bounding box");
  }
  expect(rectBox.width).toBeCloseTo(rectBox.height, 0);
  expect(barBox.height).toBeGreaterThan(barBox.width);
  expect(barBox.x).toBeGreaterThan(rectBox.x + rectBox.width - 1);
  expect(Math.abs(barBox.y - rectBox.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(barBox.height - rectBox.height)).toBeLessThanOrEqual(1);

  await picker.locator("select#modelSelect").selectOption("hsv");
  const hexInput = picker.locator("#hexInput");
  const hueInput = picker.locator("input.axis-input[data-axis='h']");
  const satInput = picker.locator("input.axis-input[data-axis='s']");
  const valInput = picker.locator("input.axis-input[data-axis='v']");
  const alphaInput = picker.locator("input.axis-input[data-axis='a']");
  await hexInput.fill("#ff000080");
  await expect(hueInput).toHaveValue("0.0");
  await expect(satInput).toHaveValue("100.0");
  await expect(valInput).toHaveValue("100.0");
  await expect(alphaInput).toHaveValue("128");
  await expect(hsvRectThumb).toHaveAttribute("style", /left: 0%; top: 0%;/);
  await expect(valueBar).toHaveAttribute("aria-valuenow", "100");
  await expect(valueThumb).toHaveAttribute("style", /top: 0%;/);
  const rectBackgroundAtOne = await hsvRect.evaluate((element) => getComputedStyle(element).backgroundImage);
  expect(rectBackgroundAtOne).toContain("rgb(255, 255, 255) 100%");
  expect(rectBackgroundAtOne).toContain("linear-gradient(to right");
  const valueBackground = await valueBar.evaluate((element) => getComputedStyle(element).backgroundImage);
  expect(valueBackground).toContain("rgb(0, 0, 0)");
  expect(valueBackground).toContain("rgb(255, 0, 0)");

  const dragRect = async (fx: number, fy: number): Promise<void> => {
    await page.mouse.move(rectBox.x + rectBox.width / 2, rectBox.y + rectBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(rectBox.x + rectBox.width * fx, rectBox.y + rectBox.height * fy);
    await page.mouse.up();
  };
  const dragValue = async (value: number): Promise<void> => {
    await page.mouse.move(barBox.x + barBox.width / 2, barBox.y + barBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(barBox.x + barBox.width / 2, barBox.y + barBox.height * (1 - value));
    await page.mouse.up();
  };

  // Top row has saturated pure hues across the whole width.
  await dragRect(-0.1, -0.1);
  await expect(hexInput).toHaveValue("#ff000080");
  await expect(satInput).toHaveValue("100.0");
  await expect(valInput).toHaveValue("100.0");
  await expect(alphaInput).toHaveValue("128");
  await dragRect(0.5, -0.1);
  await expect(hexInput).toHaveValue("#00ffff80");
  await expect(hueInput).toHaveValue("180.0");
  await dragRect(1.1, -0.1);
  await expect(hexInput).toHaveValue("#ff000080");
  await expect(satInput).toHaveValue("100.0");

  // Bottom row is a uniform gray line; at value 100 it is pure white.
  await dragRect(-0.1, 1.1);
  await expect(hexInput).toHaveValue("#ffffff80");
  await expect(satInput).toHaveValue("0.0");
  await expect(valInput).toHaveValue("100.0");
  await dragRect(0.5, 1.1);
  await expect(hexInput).toHaveValue("#ffffff80");
  await dragRect(1.1, 1.1);
  await expect(hexInput).toHaveValue("#ffffff80");
  await expect(hsvRectThumb).toHaveAttribute("style", /top: 100%;/);

  // Half saturation at the middle and value 100 is a light saturated color.
  await dragRect(0.5, 0.5);
  await expect(hexInput).toHaveValue("#80ffff80");
  const halfSaturation = Number(await satInput.inputValue());
  expect(halfSaturation).toBeGreaterThan(49);
  expect(halfSaturation).toBeLessThan(51);
  await expect(valInput).toHaveValue("100.0");
  await expect(alphaInput).toHaveValue("128");

  // Vertical value bar darkens the field; its bottom line becomes gray.
  await hexInput.fill("#00ffff80");
  await dragValue(0.5);
  await expect(hexInput).toHaveValue("#00808080");
  const halfVal = Number(await valInput.inputValue());
  expect(halfVal).toBeGreaterThan(49);
  expect(halfVal).toBeLessThan(52);
  await expect(hueInput).toHaveValue("180.0");
  await expect(satInput).toHaveValue("100.0");
  await expect(alphaInput).toHaveValue("128");
  const halfValueNow = Number(await valueBar.getAttribute("aria-valuenow"));
  expect(halfValueNow).toBeGreaterThan(49);
  expect(halfValueNow).toBeLessThan(52);
  const rectBackgroundHalf = await hsvRect.evaluate((element) => getComputedStyle(element).backgroundImage);
  expect(rectBackgroundHalf).toContain("rgb(128, 128, 128) 100%");

  // Zero value is black; tracked hue/saturation let Home restore cyan.
  await dragValue(-0.1);
  await expect(hexInput).toHaveValue("#00000080");
  await expect(valueBar).toHaveAttribute("aria-valuenow", "0");
  const rectBackgroundZero = await hsvRect.evaluate((element) => getComputedStyle(element).backgroundImage);
  expect(rectBackgroundZero).toContain("rgb(0, 0, 0) 100%");
  await valueBar.focus();
  await page.keyboard.press("Home");
  await expect(hexInput).toHaveValue("#00ffff80");
  await expect(hueInput).toHaveValue("180.0");
  await expect(satInput).toHaveValue("100.0");
  await expect(valInput).toHaveValue("100.0");
  await expect(alphaInput).toHaveValue("128");

  // Rectangle keyboard: Left/Right hue, Up/Down saturation; Shift is coarse.
  await hexInput.fill("#ff000080");
  await hsvRect.focus();
  await page.keyboard.press("ArrowRight");
  const hueStep = Number(await hueInput.inputValue());
  expect(hueStep).toBeGreaterThan(0.5);
  expect(hueStep).toBeLessThan(1.5);
  await expect(satInput).toHaveValue("100.0");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  const shiftedHue = Number(await hueInput.inputValue());
  expect(shiftedHue).toBeGreaterThan(10.5);
  expect(shiftedHue).toBeLessThan(12.5);
  await hexInput.fill("#ff000080");
  await hsvRect.focus();
  await page.keyboard.press("ArrowDown");
  const loweredSat = Number(await satInput.inputValue());
  expect(loweredSat).toBeGreaterThan(97);
  expect(loweredSat).toBeLessThan(100);
  await expect(valInput).toHaveValue("100.0");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.up("Shift");
  const coarseSat = Number(await satInput.inputValue());
  expect(coarseSat).toBeLessThan(loweredSat - 8);
  await expect(alphaInput).toHaveValue("128");

  // Keyboard on the value bar: arrows adjust value, End black, Home full.
  await hexInput.fill("#ff000080");
  await valueBar.focus();
  await page.keyboard.press("ArrowLeft");
  const loweredVal = Number(await valInput.inputValue());
  expect(loweredVal).toBeGreaterThan(97);
  expect(loweredVal).toBeLessThan(100);
  await expect(satInput).toHaveValue("100.0");
  await page.keyboard.press("End");
  await expect(valInput).toHaveValue("0.0");
  await expect(hexInput).toHaveValue("#00000080");
  await page.keyboard.press("Home");
  await expect(valInput).toHaveValue("100.0");
  await expect(hexInput).toHaveValue("#ff000080");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.up("Shift");
  const shiftedVal = Number(await valInput.inputValue());
  expect(shiftedVal).toBeLessThan(loweredVal - 8);
  await expect(alphaInput).toHaveValue("128");

  // Switching among all six samplers preserves the color.
  await hexInput.fill("#00ffff80");
  await samplerSelect.selectOption("triangle");
  await expect(wheel).toBeVisible();
  await expect(hsvRect).toHaveCount(0);
  await samplerSelect.selectOption("circle");
  await expect(disc).toBeVisible();
  await expect(hsvRect).toHaveCount(0);
  await samplerSelect.selectOption("rybCircle");
  await expect(picker.locator('[data-testid="ryb-disc"]')).toBeVisible();
  await expect(hsvRect).toHaveCount(0);
  await samplerSelect.selectOption("square");
  await expect(square).toBeVisible();
  await expect(hsvRect).toHaveCount(0);
  await samplerSelect.selectOption("rectangle");
  await expect(hslRect).toBeVisible();
  await expect(hsvRect).toHaveCount(0);
  await expect(hexInput).toHaveValue("#00ffff80");
  await samplerSelect.selectOption("hsvRect");
  await expect(hsvRect).toBeVisible();
  await expect(valueBar).toBeVisible();
  await expect(hexInput).toHaveValue("#00ffff80");
  await page.keyboard.press("Escape");
});


test("ryb circle sampler remaps yellow/blue and edits value with a value bar @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const picker = await openPicker(page, "brushColor");
  const samplerSelect = picker.locator("select#samplerSelect");
  await samplerSelect.selectOption("rybCircle");
  const wheel = picker.locator('[data-testid="hsv-wheel"]');
  const rgbDisc = picker.locator('[data-testid="hsv-disc"]');
  const disc = picker.locator('[data-testid="ryb-disc"]');
  const thumb = picker.locator('[data-testid="ryb-disc-thumb"]');
  const valueBar = picker.locator('[data-testid="ryb-value-bar"]');
  const valueThumb = picker.locator('[data-testid="ryb-value-thumb"]');
  await expect(wheel).toHaveCount(0);
  await expect(rgbDisc).toHaveCount(0);
  await expect(disc).toBeVisible();
  await expect(thumb).toBeVisible();
  await expect(valueBar).toBeVisible();
  await expect(valueThumb).toBeVisible();
  await expect(disc).toHaveAttribute("aria-label", "Hue and saturation disc");
  await expect(valueBar).toHaveAttribute("aria-label", "Value bar");

  const discBox = await disc.boundingBox();
  const barBox = await valueBar.boundingBox();
  if (discBox === null || barBox === null) {
    throw new Error("ryb circle sampler has no bounding box");
  }
  expect(discBox.width).toBeCloseTo(discBox.height, 0);
  expect(barBox.height).toBeGreaterThan(barBox.width);
  expect(barBox.x).toBeGreaterThan(discBox.x + discBox.width - 1);
  expect(Math.abs(barBox.y - discBox.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(barBox.height - discBox.height)).toBeLessThanOrEqual(1);

  const discStyle = await disc.getAttribute("style");
  expect(discStyle).toContain("conic-gradient");
  expect(discStyle).toContain("#ff0000 0deg");
  expect(discStyle).toContain("#ffff00 120deg");
  expect(discStyle).toContain("#00ff00 180deg");
  expect(discStyle).toContain("#0000ff 240deg");
  // The blue→red arc matches RGB exactly (blue→violet→magenta→red) and closes at 360°.
  expect(discStyle).toContain("#4000ff 255deg");
  expect(discStyle).toContain("#8000ff 270deg");
  expect(discStyle).toContain("#bf00ff 285deg");
  expect(discStyle).toContain("#ff00ff 300deg");
  expect(discStyle).toContain("#ff00bf 315deg");
  expect(discStyle).toContain("#ff0080 330deg");
  expect(discStyle).toContain("#ff0040 345deg");
  expect(discStyle).toContain("#ff0000 360deg");
  expect((discStyle ?? "").match(/deg/g)).toHaveLength(25);

  await picker.locator("select#modelSelect").selectOption("hsv");
  const hexInput = picker.locator("#hexInput");
  const hueInput = picker.locator("input.axis-input[data-axis='h']");
  const satInput = picker.locator("input.axis-input[data-axis='s']");
  const valInput = picker.locator("input.axis-input[data-axis='v']");
  const alphaInput = picker.locator("input.axis-input[data-axis='a']");
  await hexInput.fill("#ffff0080");
  await expect(hueInput).toHaveValue("60.0");
  await expect(satInput).toHaveValue("100.0");
  await expect(valInput).toHaveValue("100.0");
  await expect(alphaInput).toHaveValue("128");
  await expect(valueThumb).toHaveAttribute("style", /top: 0%;/);
  const thumbPosition = async (): Promise<{ left: number; top: number }> =>
    thumb.evaluate((element) => {
      const style = (element as HTMLElement).style;
      return { left: Number.parseFloat(style.left), top: Number.parseFloat(style.top) };
    });
  // HSV yellow (hue 60) sits at the lower-right RYB position (120° clockwise from top).
  const yellowThumb = await thumbPosition();
  expect(yellowThumb.left).toBeCloseTo(93.301, 2);
  expect(yellowThumb.top).toBeCloseTo(75, 2);
  const valueBackground = await valueBar.evaluate((element) => getComputedStyle(element).backgroundImage);
  expect(valueBackground).toContain("rgb(0, 0, 0)");
  expect(valueBackground).toContain("rgb(255, 255, 0)");

  const discRadius = Math.min(discBox.width, discBox.height) / 2;
  const pointAt = (angleDeg: number, radiusFraction: number): { x: number; y: number } => {
    const rad = (angleDeg * Math.PI) / 180;
    return {
      x: discBox.x + discBox.width / 2 + Math.sin(rad) * discRadius * radiusFraction,
      y: discBox.y + discBox.height / 2 - Math.cos(rad) * discRadius * radiusFraction,
    };
  };
  const dragDiscTo = async (angleDeg: number, radiusFraction: number): Promise<void> => {
    const target = pointAt(angleDeg, radiusFraction);
    await page.mouse.move(discBox.x + discBox.width / 2, discBox.y + discBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y);
    await page.mouse.up();
  };
  const clickDiscAt = async (angleDeg: number, radiusFraction: number): Promise<void> => {
    const target = pointAt(angleDeg, radiusFraction);
    await page.mouse.click(target.x, target.y);
  };

  // Lower right (120°) is yellow (HSV 60), not RGB green (120).
  await hexInput.fill("#ff000080");
  await dragDiscTo(120, 0.9);
  const yellowHue = Number(await hueInput.inputValue());
  expect(yellowHue).toBeGreaterThan(59);
  expect(yellowHue).toBeLessThan(61);
  const yellowSat = Number(await satInput.inputValue());
  expect(yellowSat).toBeGreaterThan(88);
  expect(yellowSat).toBeLessThan(92);
  await expect(valInput).toHaveValue("100.0");
  await expect(alphaInput).toHaveValue("128");
  const yellowHex = await hexInput.inputValue();
  expect(yellowHex.startsWith("#ffff")).toBe(true);
  expect(yellowHex.endsWith("80")).toBe(true);

  // Upper right (60°) is orange (HSV 30), expanding red→yellow.
  await clickDiscAt(60, 0.9);
  const orangeHue = Number(await hueInput.inputValue());
  expect(orangeHue).toBeGreaterThan(29);
  expect(orangeHue).toBeLessThan(31);
  await expect(alphaInput).toHaveValue("128");

  // Bottom (180°) is green (HSV 120), not RGB cyan (180); lower left (240°) stays blue.
  await clickDiscAt(180, 0.9);
  const greenHue = Number(await hueInput.inputValue());
  expect(greenHue).toBeGreaterThan(119);
  expect(greenHue).toBeLessThan(121);
  await clickDiscAt(240, 0.9);
  const blueHue = Number(await hueInput.inputValue());
  expect(blueHue).toBeGreaterThan(239);
  expect(blueHue).toBeLessThan(241);
  // The blue→red arc matches RGB: 300° is magenta (HSV 300), not violet (270).
  await clickDiscAt(300, 0.9);
  const magentaHue = Number(await hueInput.inputValue());
  expect(magentaHue).toBeGreaterThan(299);
  expect(magentaHue).toBeLessThan(301);

  // Center is zero saturation and preserves the tracked hue/value.
  await hexInput.fill("#ffff0080");
  await clickDiscAt(0, 0);
  await expect(satInput).toHaveValue("0.0");
  await expect(valInput).toHaveValue("100.0");
  await expect(hexInput).toHaveValue("#ffffff80");
  await expect(alphaInput).toHaveValue("128");

  // Keyboard on the disc adjusts standard HSV hue/saturation, keeping alpha.
  await hexInput.fill("#ffff0080");
  await disc.focus();
  await page.keyboard.press("ArrowRight");
  const hueStep = Number(await hueInput.inputValue());
  expect(hueStep).toBeGreaterThan(60.5);
  expect(hueStep).toBeLessThan(61.5);
  await page.keyboard.press("ArrowDown");
  const loweredSat = Number(await satInput.inputValue());
  expect(loweredSat).toBeGreaterThan(98);
  expect(loweredSat).toBeLessThan(99.9);
  await page.keyboard.press("ArrowUp");
  expect(Number(await satInput.inputValue())).toBeGreaterThan(99.5);
  await expect(alphaInput).toHaveValue("128");

  // Vertical value bar changes only value, preserving hue, saturation and alpha.
  const dragValue = async (value: number): Promise<void> => {
    await page.mouse.move(barBox.x + barBox.width / 2, barBox.y + barBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(barBox.x + barBox.width / 2, barBox.y + barBox.height * (1 - value));
    await page.mouse.up();
  };
  await hexInput.fill("#ffff0080");
  await dragValue(0.5);
  const midValue = Number(await valInput.inputValue());
  expect(midValue).toBeGreaterThan(45);
  expect(midValue).toBeLessThan(55);
  await expect(hueInput).toHaveValue("60.0");
  await expect(satInput).toHaveValue("100.0");
  await expect(alphaInput).toHaveValue("128");
  // Reaching black keeps tracked hue/saturation; Home restores yellow at the lower right.
  await dragValue(-0.1);
  await expect(valInput).toHaveValue("0.0");
  await expect(hexInput).toHaveValue("#00000080");
  await valueBar.focus();
  await page.keyboard.press("Home");
  await expect(hexInput).toHaveValue("#ffff0080");
  await expect(hueInput).toHaveValue("60.0");
  await expect(satInput).toHaveValue("100.0");
  await expect(valInput).toHaveValue("100.0");
  await expect(alphaInput).toHaveValue("128");
  const homeThumb = await thumbPosition();
  expect(homeThumb.left).toBeCloseTo(93.301, 2);
  expect(homeThumb.top).toBeCloseTo(75, 2);
  await page.keyboard.press("End");
  await expect(hexInput).toHaveValue("#00000080");
  await page.keyboard.press("ArrowUp");
  const barelyLit = Number(await valInput.inputValue());
  expect(barelyLit).toBeGreaterThan(0.5);
  expect(barelyLit).toBeLessThan(2);
  await page.keyboard.press("Home");
  await expect(hexInput).toHaveValue("#ffff0080");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.up("Shift");
  const coarseValue = Number(await valInput.inputValue());
  expect(coarseValue).toBeGreaterThan(88);
  expect(coarseValue).toBeLessThan(92);
  await expect(hueInput).toHaveValue("60.0");
  await expect(alphaInput).toHaveValue("128");

  // Switching among all six samplers preserves the color; the thumb remaps cyan.
  await hexInput.fill("#00ffff80");
  await samplerSelect.selectOption("triangle");
  await expect(wheel).toBeVisible();
  await expect(disc).toHaveCount(0);
  await samplerSelect.selectOption("circle");
  await expect(rgbDisc).toBeVisible();
  await expect(disc).toHaveCount(0);
  await expect(hexInput).toHaveValue("#00ffff80");
  await samplerSelect.selectOption("rybCircle");
  await expect(disc).toBeVisible();
  await expect(rgbDisc).toHaveCount(0);
  await expect(hexInput).toHaveValue("#00ffff80");
  const cyanThumb = await thumbPosition();
  expect(cyanThumb.left).toBeCloseTo(25, 2);
  expect(cyanThumb.top).toBeCloseTo(93.301, 2);
  await samplerSelect.selectOption("square");
  await expect(picker.locator('[data-testid="hsv-square"]')).toBeVisible();
  await expect(disc).toHaveCount(0);
  await samplerSelect.selectOption("rectangle");
  await expect(picker.locator('[data-testid="hsl-rect"]')).toBeVisible();
  await expect(disc).toHaveCount(0);
  await samplerSelect.selectOption("hsvRect");
  await expect(picker.locator('[data-testid="hsv-rect"]')).toBeVisible();
  await expect(disc).toHaveCount(0);
  await expect(hexInput).toHaveValue("#00ffff80");
  await page.keyboard.press("Escape");
});


test("harmony dropdown lists harmony colors above the sampler and applies them @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const picker = await openPicker(page, "brushColor");
  const harmonySelect = picker.locator("select#harmonySelect");
  const samplerSelect = picker.locator("select#samplerSelect");
  const modelSelect = picker.locator("select#modelSelect");
  await expect(harmonySelect).toBeVisible();
  await expect(picker.locator("label[for='harmonySelect']")).toHaveText("Harmony");
  await expect(harmonySelect).toHaveValue("off");
  const harmonyIds = await harmonySelect.locator("option").evaluateAll((options) =>
    options.map((option) => ({ value: (option as HTMLOptionElement).value, text: option.textContent ?? "" })),
  );
  expect(harmonyIds).toEqual([
    { value: "off", text: "Off" },
    { value: "complementary", text: "Complementary" },
    { value: "analogous", text: "Analogous" },
    { value: "triadic", text: "Triadic" },
    { value: "splitComplementary", text: "Split complementary" },
    { value: "tetradic", text: "Tetradic" },
    { value: "square", text: "Square" },
    { value: "monochromatic", text: "Monochromatic" },
  ]);

  const samplerBox = await samplerSelect.boundingBox();
  const harmonyBox = await harmonySelect.boundingBox();
  const modelBox = await modelSelect.boundingBox();
  if (samplerBox === null || harmonyBox === null || modelBox === null) {
    throw new Error("sampler/harmony/model selectors have no bounding box");
  }
  expect(samplerBox.y).toBeLessThan(harmonyBox.y);
  expect(harmonyBox.y).toBeLessThan(modelBox.y);

  const hexInput = picker.locator("#hexInput");
  const alphaInput = picker.locator("input.axis-input[data-axis='a']");
  const swatches = picker.getByTestId("harmony-swatch");
  const swatchGrid = picker.getByTestId("harmony-swatches");
  const swatchHexes = (): Promise<string[]> =>
    swatches.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-hex") ?? ""));
  await hexInput.fill("#ff000080");
  await expect(alphaInput).toHaveValue("128");
  await expect(swatchGrid).toHaveCount(0);
  await expect(swatches).toHaveCount(0);

  await harmonySelect.selectOption("complementary");
  await expect(swatchGrid).toBeVisible();
  expect(await swatchHexes()).toEqual(["#ff000080", "#00ffff80"]);
  await expect(swatches).toHaveCount(2);
  const gridBox = await swatchGrid.boundingBox();
  const samplerBoxWithSwatches = await samplerSelect.boundingBox();
  if (gridBox === null || samplerBoxWithSwatches === null) {
    throw new Error("harmony swatches or sampler have no bounding box");
  }
  expect(gridBox.y + gridBox.height).toBeLessThanOrEqual(samplerBoxWithSwatches.y);

  await harmonySelect.selectOption("analogous");
  expect(await swatchHexes()).toEqual(["#ff000080", "#ff800080", "#ff008080"]);
  await harmonySelect.selectOption("triadic");
  expect(await swatchHexes()).toEqual(["#ff000080", "#00ff0080", "#0000ff80"]);
  await harmonySelect.selectOption("splitComplementary");
  expect(await swatchHexes()).toEqual(["#ff000080", "#00ff8080", "#0080ff80"]);
  await harmonySelect.selectOption("tetradic");
  expect(await swatchHexes()).toEqual(["#ff000080", "#ffff0080", "#00ffff80", "#0000ff80"]);
  await harmonySelect.selectOption("square");
  expect(await swatchHexes()).toEqual(["#ff000080", "#80ff0080", "#00ffff80", "#8000ff80"]);
  await harmonySelect.selectOption("monochromatic");
  expect(await swatchHexes()).toEqual(["#ff000080", "#ff808080", "#80000080", "#ff404080"]);
  await expect(swatches).toHaveCount(4);

  // The swatch list follows the current color live.
  await harmonySelect.selectOption("complementary");
  await hexInput.fill("#00ff0080");
  expect(await swatchHexes()).toEqual(["#00ff0080", "#ff00ff80"]);

  // Clicking a harmony square applies that color, keeps alpha and recomputes around it.
  await swatches.nth(1).click();
  await expect(hexInput).toHaveValue("#ff00ff80");
  await expect(alphaInput).toHaveValue("128");
  expect(await swatchHexes()).toEqual(["#ff00ff80", "#00ff0080"]);

  // The squares use the same swatch styling as swatches and recents.
  await expect(swatches.first()).toHaveClass(/palette-swatch/);
  await expect(swatches.first()).toHaveAttribute("title", "#ff00ff80");
  await expect(swatches.first()).toHaveCSS("background-color", "rgba(255, 0, 255, 0.5)");

  // Turning harmony off hides the list and keeps the current color.
  await harmonySelect.selectOption("off");
  await expect(swatchGrid).toHaveCount(0);
  await expect(hexInput).toHaveValue("#ff00ff80");
  await page.keyboard.press("Escape");
});


test("harmony markers show on multi-hue samplers and stay display-only @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const picker = await openPicker(page, "brushColor");
  const samplerSelect = picker.locator("select#samplerSelect");
  const harmonySelect = picker.locator("select#harmonySelect");
  const hexInput = picker.locator("#hexInput");
  const markers = picker.getByTestId("harmony-marker");
  type MarkerInfo = { hex: string; left: number; top: number };
  const markerData = (): Promise<MarkerInfo[]> =>
    markers.evaluateAll((nodes) =>
      nodes.map((node) => {
        const element = node as HTMLElement;
        return {
          hex: node.getAttribute("data-hex") ?? "",
          left: Number.parseFloat(element.style.left),
          top: Number.parseFloat(element.style.top),
        };
      }),
    );
  const expectMarker = (data: MarkerInfo[], index: number, hex: string, left: number, top: number): void => {
    const marker = data[index];
    expect(marker, `marker ${index}`).toBeDefined();
    if (marker === undefined) {
      return;
    }
    expect(marker.hex).toBe(hex);
    expect(marker.left).toBeCloseTo(left, 1);
    expect(marker.top).toBeCloseTo(top, 1);
  };

  await hexInput.fill("#ff0000");
  await harmonySelect.selectOption("complementary");
  // Unsupported samplers show no markers.
  await expect(markers).toHaveCount(0);
  await samplerSelect.selectOption("square");
  await expect(markers).toHaveCount(0);

  // RGB circle: derived harmony colors get display-only diamonds at their HSV positions.
  await samplerSelect.selectOption("circle");
  await expect(markers).toHaveCount(1);
  expectMarker(await markerData(), 0, "#00ffff", 50, 100);
  const marker = markers.first();
  await expect(marker).toHaveClass("harmony-marker");
  await expect(marker).toHaveAttribute("aria-hidden", "true");
  await expect(marker).not.toHaveAttribute("tabindex");
  await expect(marker).toHaveCSS("pointer-events", "none");
  const markerTransform = await marker.evaluate((element) => getComputedStyle(element).transform);
  expect(markerTransform).not.toBe("none");
  const markerRadius = await marker.evaluate((element) => getComputedStyle(element).borderRadius);
  const thumb = picker.getByTestId("hsv-disc-thumb");
  const thumbTransform = await thumb.evaluate((element) => getComputedStyle(element).transform);
  const thumbRadius = await thumb.evaluate((element) => getComputedStyle(element).borderRadius);
  expect(thumbTransform).toBe("none");
  expect(thumbRadius).toBe("50%");
  expect(markerRadius).not.toBe(thumbRadius);

  await harmonySelect.selectOption("triadic");
  await expect(markers).toHaveCount(2);
  let data = await markerData();
  expectMarker(data, 0, "#00ff00", 93.3, 75);
  expectMarker(data, 1, "#0000ff", 6.7, 75);

  // RYB circle uses the RYB wheel remap: standard green (HSV 120) sits at the bottom.
  await samplerSelect.selectOption("rybCircle");
  await expect(markers).toHaveCount(2);
  data = await markerData();
  expectMarker(data, 0, "#00ff00", 50, 100);
  expectMarker(data, 1, "#0000ff", 6.7, 75);

  // HSL rectangle places markers at hue/lightness; monochromatic tones stack vertically.
  await samplerSelect.selectOption("rectangle");
  await expect(markers).toHaveCount(2);
  data = await markerData();
  expectMarker(data, 0, "#00ff00", 33.3, 50);
  expectMarker(data, 1, "#0000ff", 66.7, 50);
  await harmonySelect.selectOption("monochromatic");
  await expect(markers).toHaveCount(3);
  data = await markerData();
  expectMarker(data, 0, "#ff8080", 0, 24.9);
  expectMarker(data, 1, "#800000", 0, 74.9);
  expectMarker(data, 2, "#ff4040", 0, 37.5);

  // HSV rectangle places markers at hue/saturation.
  await harmonySelect.selectOption("triadic");
  await samplerSelect.selectOption("hsvRect");
  await expect(markers).toHaveCount(2);
  data = await markerData();
  expectMarker(data, 0, "#00ff00", 33.3, 0);
  expectMarker(data, 1, "#0000ff", 66.7, 0);

  // Triangle and square samplers stay marker-free; turning harmony off hides them everywhere.
  await samplerSelect.selectOption("triangle");
  await expect(markers).toHaveCount(0);
  await samplerSelect.selectOption("circle");
  await expect(markers).toHaveCount(2);
  await harmonySelect.selectOption("off");
  await expect(markers).toHaveCount(0);
  await expect(picker.getByTestId("harmony-swatches")).toHaveCount(0);

  // Markers do not block the sampler: clicking one drags/picks the disc underneath.
  await picker.locator("select#modelSelect").selectOption("hsv");
  const hueInput = picker.locator("input.axis-input[data-axis='h']");
  const satInput = picker.locator("input.axis-input[data-axis='s']");
  const valInput = picker.locator("input.axis-input[data-axis='v']");
  await harmonySelect.selectOption("complementary");
  await hexInput.fill("#cc3333");
  await expect(markers).toHaveCount(1);
  data = await markerData();
  expectMarker(data, 0, "#33cccc", 50, 87.5);
  const markerBox = await markers.first().boundingBox();
  if (markerBox === null) {
    throw new Error("harmony marker has no bounding box");
  }
  await page.mouse.click(markerBox.x + markerBox.width / 2, markerBox.y + markerBox.height / 2);
  await expect(hueInput).toHaveValue("180.0");
  expect(Number(await satInput.inputValue())).toBeGreaterThan(73);
  expect(Number(await satInput.inputValue())).toBeLessThan(77);
  await expect(valInput).toHaveValue("80.0");
  await page.keyboard.press("Escape");
});

test("value sliders keep hue and saturation stable on non-max colors @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const picker = await openPicker(page, "brushColor");
  const modelSelect = picker.locator("select#modelSelect");
  const samplerSelect = picker.locator("select#samplerSelect");
  const hexInput = picker.locator("#hexInput");
  await hexInput.fill("#808080");
  await modelSelect.selectOption("hsv");
  const hueInput = picker.locator("input.axis-input[data-axis='h']");
  const satInput = picker.locator("input.axis-input[data-axis='s']");
  const valInput = picker.locator("input.axis-input[data-axis='v']");
  const setAxis = async (locator: import("@playwright/test").Locator, text: string): Promise<void> => {
    await locator.fill(text);
    await locator.dispatchEvent("change");
  };

  const samplers = [
    { sampler: "circle", bar: "hsv-value-bar", thumb: "hsv-disc-thumb" },
    { sampler: "rybCircle", bar: "ryb-value-bar", thumb: "ryb-disc-thumb" },
    { sampler: "hsvRect", bar: "hsv-rect-value-bar", thumb: "hsv-rect-thumb" },
  ] as const;

  for (const entry of samplers) {
    await samplerSelect.selectOption(entry.sampler);
    await setAxis(hueInput, "210");
    await setAxis(satInput, "37.5");
    await setAxis(valInput, "80");
    await expect(hueInput).toHaveValue("210.0");
    await expect(satInput).toHaveValue("37.5");
    await expect(valInput).toHaveValue("80.0");
    await expect(hexInput).toHaveValue("#80a6cc");

    const valueBar = picker.getByTestId(entry.bar);
    const thumb = picker.getByTestId(entry.thumb);
    await expect(valueBar).toBeVisible();
    const barBox = await valueBar.boundingBox();
    if (barBox === null) {
      throw new Error(`${entry.bar} has no bounding box`);
    }
    const thumbPosition = async (): Promise<{ left: number; top: number }> => {
      const style = (await thumb.getAttribute("style")) ?? "";
      const left = /left:\s*([-0-9.eE]+)%/.exec(style)?.[1];
      const top = /top:\s*([-0-9.eE]+)%/.exec(style)?.[1];
      if (left === undefined || top === undefined) {
        throw new Error(`unexpected thumb style: ${style}`);
      }
      return { left: Number.parseFloat(left), top: Number.parseFloat(top) };
    };
    const initialThumb = await thumbPosition();
    const expectSameThumb = async (): Promise<void> => {
      const currentThumb = await thumbPosition();
      expect(currentThumb.left).toBeCloseTo(initialThumb.left, 6);
      expect(currentThumb.top).toBeCloseTo(initialThumb.top, 6);
    };
    const barX = barBox.x + barBox.width / 2;

    await page.mouse.move(barX, barBox.y + barBox.height * 0.2);
    await page.mouse.down();
    for (const value of [0.6, 0.4, 0.2, 0.1, 0.05, 0.02]) {
      await page.mouse.move(barX, barBox.y + barBox.height * (1 - value));
      await expect(hueInput).toHaveValue("210.0");
      await expect(satInput).toHaveValue("37.5");
      await expectSameThumb();
    }

    // At the bottom the output is pure black, but the tracked hue/saturation
    // keep the sampler marker fixed instead of jumping to full saturation.
    await page.mouse.move(barX, barBox.y + barBox.height + 4);
    await expect(valInput).toHaveValue("0.0");
    await expect(hexInput).toHaveValue("#000000");
    expect(Number(await satInput.inputValue())).toBeLessThan(99);
    await expectSameThumb();
    await page.mouse.up();

    // Raising value back restores the exact hue/saturation color.
    await valueBar.focus();
    await page.keyboard.press("Home");
    await expect(hueInput).toHaveValue("210.0");
    await expect(satInput).toHaveValue("37.5");
    await expect(valInput).toHaveValue("100.0");
    await expect(hexInput).toHaveValue("#9fcfff");
    await expectSameThumb();
  }
  await page.keyboard.press("Escape");
});
