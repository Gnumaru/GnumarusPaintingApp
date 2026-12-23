import { expect, test, type Page } from "@playwright/test";
import { loadBlankProject, stubProjectDirectory } from "./e2e-helpers";

const BRUSH_STATE_FIELDS = [
  "brushPresetName",
  "brushSize",
  "brushSizeMin",
  "brushShape",
  "brushTipKind",
  "brushHardness",
  "brushSpacing",
  "brushFlow",
  "pressureResponse",
  "pressureSizeCurve",
  "pressureAlphaCurve",
  "paintFuzzy",
  "paintGrainStrength",
  "paintGrainScale",
  "tiltSizeAmount",
  "speedFadeAmount",
  "tipAngleMode",
  "paintScatter",
  "paintScatterBothAxes",
  "paintCount",
  "paintCountJitter",
  "tipFixedAngle",
  "paintAngleJitter",
  "paintRoundness",
  "paintRoundnessJitter",
  "paintRoundnessMin",
  "paintSizeJitter",
  "paintSizeMin",
  "paintHueJitter",
  "paintSatJitter",
  "paintBrightJitter",
  "airbrushRate",
  "smudgeRate",
  "smudgeWet",
  "paintDualScale",
  "paintDualStrength",
  "pixelSprayDensity",
  "brushDither",
  "brushColorMode",
  "shadeDirection",
  "blendMode",
  "accumulate",
  "symmetryMode",
  "wrapMode",
  "brushAngle",
  "brushAntialias",
  "brushPixelPerfect",
  "brushSource",
  "selectionBrushMode",
  "stabilizerMode",
  "ropeLength",
  "followStrength",
] as const;

interface BrushTestShell {
  setBrushSize(size: number): void;
  setBrushSizeMin(size: number): void;
  setBrushShape(shape: string): void;
  setBrushAngle(degrees: number): void;
  setBrushTipKind(kind: string): void;
  setBrushHardness(percent: number): void;
  setBrushSpacing(percent: number): void;
  setBrushFlow(percent: number): void;
  setPixelSpray(percent: number): void;
  setPressureResponse(response: string): void;
  setPressureSizeCurve(curve: string): void;
  setPressureAlphaCurve(curve: string): void;
  setPaintFuzzy(percent: number): void;
  setPaintGrain(strengthPercent: number, scalePx: number): void;
  setTiltSizeAmount(percent: number): void;
  setSpeedFadeAmount(percent: number): void;
  setTipAngleMode(mode: string): void;
  setTipFixedAngle(degrees: number): void;
  setPaintAngleJitter(percent: number): void;
  setPaintScatter(percent: number): void;
  setPaintScatterBothAxes(enabled: boolean): void;
  setPaintCount(count: number): void;
  setPaintCountJitter(percent: number): void;
  setPaintRoundness(percent: number, jitterPercent: number, minPercent: number): void;
  setPaintSizeJitter(percent: number, minPercent: number): void;
  setPaintColorJitter(huePercent: number, satPercent: number, brightPercent: number): void;
  setAirbrushRate(rate: number): void;
  setSmudge(ratePercent: number, wetPercent: number): void;
  setPaintDualTuning(scalePercent: number, strengthPercent: number): void;
  setBlendMode(mode: string): void;
  setAccumulate(enabled: boolean): void;
  setSymmetryMode(mode: string): void;
  setWrapMode(mode: string): void;
  setBrushAntialias(enabled: boolean): void;
  setBrushPixelPerfect(enabled: boolean): void;
  setBrushSource(source: string): void;
  setSelectionBrushMode(mode: string): void;
  setStabilizerMode(mode: string): void;
  setRopeLength(length: number): void;
  setFollowStrength(strength: number): void;
}

type BrushStateSnapshot = Record<(typeof BRUSH_STATE_FIELDS)[number], unknown>;

async function readBrushState(page: Page): Promise<BrushStateSnapshot> {
  return page.evaluate((fields: readonly string[]) => {
    const shell = (
      window as unknown as {
        __gnumarus?: { shell?: Record<string, unknown> };
      }
    ).__gnumarus?.shell;
    const out: Record<string, unknown> = {};
    for (const field of fields) {
      out[field] = shell?.[field];
    }
    return out as Record<(typeof BRUSH_STATE_FIELDS)[number], unknown>;
  }, BRUSH_STATE_FIELDS);
}

async function switchPreset(page: Page, name: string): Promise<void> {
  const options = page.locator('gnumarus-shell [aria-label="Brush options"]');
  await options.locator("select#brushPreset").selectOption(name);
  await expect(options.locator("select#brushPreset")).toHaveValue(name);
}

test("every brush preset remembers all of its parameters when switching @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const options = page.locator('gnumarus-shell [aria-label="Brush options"]');

  await switchPreset(page, "Chalk");
  await options.locator("input#brushDither").check();
  await options.locator("select#brushColorMode").selectOption("palette");
  await options.locator("select#brushShadeDirection").selectOption("backward");
  await page.evaluate(() => {
    const shell = (
      window as unknown as {
        __gnumarus?: { shell?: BrushTestShell };
      }
    ).__gnumarus?.shell as BrushTestShell;
    shell.setBrushSize(9);
    shell.setBrushSizeMin(2);
    shell.setBrushShape("line");
    shell.setBrushAngle(37);
    shell.setBrushTipKind("soft");
    shell.setBrushHardness(65);
    shell.setBrushSpacing(35);
    shell.setBrushFlow(48);
    shell.setPixelSpray(73);
    shell.setPressureResponse("size+opacity");
    shell.setPressureSizeCurve("soft");
    shell.setPressureAlphaCurve("firm");
    shell.setPaintFuzzy(21);
    shell.setPaintGrain(42, 12);
    shell.setTiltSizeAmount(33);
    shell.setSpeedFadeAmount(27);
    shell.setTipAngleMode("fixed");
    shell.setTipFixedAngle(15);
    shell.setPaintAngleJitter(20);
    shell.setPaintScatter(30);
    shell.setPaintScatterBothAxes(true);
    shell.setPaintCount(3);
    shell.setPaintCountJitter(15);
    shell.setPaintRoundness(70, 20, 40);
    shell.setPaintSizeJitter(25, 50);
    shell.setPaintColorJitter(10, 15, 20);
    shell.setAirbrushRate(45);
    shell.setSmudge(30, 60);
    shell.setPaintDualTuning(150, 65);
    shell.setAccumulate(false);
    shell.setSymmetryMode("mirror-x");
    shell.setWrapMode("both");
    shell.setBrushAntialias(true);
    shell.setBrushPixelPerfect(false);
    shell.setBrushSource("tip");
    shell.setSelectionBrushMode("origin");
    shell.setStabilizerMode("rope");
    shell.setRopeLength(44);
    shell.setFollowStrength(66);
    shell.setBlendMode("normal");
  });
  const chalkState = await readBrushState(page);
  expect(chalkState).toMatchObject({
    brushPresetName: "Chalk",
    brushSize: 9,
    brushAngle: 37,
    paintGrainStrength: 0.42,
    paintGrainScale: 12,
    brushDither: true,
    brushColorMode: "palette",
    shadeDirection: "backward",
    stabilizerMode: "rope",
    ropeLength: 44,
    brushAntialias: true,
    selectionBrushMode: "origin",
  });

  await switchPreset(page, "Airbrush");
  expect(await readBrushState(page)).toMatchObject({
    brushPresetName: "Airbrush",
    brushSize: 32,
    brushFlow: 0.25,
    paintGrainStrength: 0,
    brushAngle: 0,
    brushDither: false,
    brushColorMode: "solid",
    stabilizerMode: "none",
    brushAntialias: false,
  });
  await page.evaluate(() => {
    const shell = (
      window as unknown as {
        __gnumarus?: { shell?: BrushTestShell };
      }
    ).__gnumarus?.shell as BrushTestShell;
    shell.setBrushSize(22);
    shell.setBrushSizeMin(3);
    shell.setBrushShape("square");
    shell.setBrushAngle(-27);
    shell.setBrushTipKind("soft");
    shell.setBrushHardness(80);
    shell.setBrushSpacing(70);
    shell.setBrushFlow(66);
    shell.setPixelSpray(45);
    shell.setPressureResponse("opacity");
    shell.setPressureSizeCurve("firm");
    shell.setPressureAlphaCurve("soft");
    shell.setPaintFuzzy(12);
    shell.setPaintGrain(18, 6);
    shell.setTiltSizeAmount(9);
    shell.setSpeedFadeAmount(14);
    shell.setTipAngleMode("direction");
    shell.setTipFixedAngle(22);
    shell.setPaintAngleJitter(11);
    shell.setPaintScatter(8);
    shell.setPaintScatterBothAxes(false);
    shell.setPaintCount(2);
    shell.setPaintCountJitter(5);
    shell.setPaintRoundness(85, 10, 60);
    shell.setPaintSizeJitter(10, 70);
    shell.setPaintColorJitter(5, 6, 7);
    shell.setAirbrushRate(90);
    shell.setSmudge(20, 30);
    shell.setPaintDualTuning(80, 40);
    shell.setAccumulate(true);
    shell.setSymmetryMode("mirror-y");
    shell.setWrapMode("x");
    shell.setBrushAntialias(false);
    shell.setBrushPixelPerfect(false);
    shell.setBrushSource("tip");
    shell.setSelectionBrushMode("destination");
    shell.setStabilizerMode("follow");
    shell.setRopeLength(77);
    shell.setFollowStrength(88);
    shell.setBlendMode("normal");
  });
  const airbrushState = await readBrushState(page);

  await switchPreset(page, "Chalk");
  expect(await readBrushState(page)).toEqual(chalkState);
  await expect(options.locator("input#brushSize")).toHaveValue("9");
  await expect(options.locator("input#brushAngle")).toHaveValue("37");
  await expect(options.locator("select#stabilizerMode")).toHaveValue("rope");
  await expect(options.locator("input#ropeLength")).toHaveValue("44");

  await switchPreset(page, "Airbrush");
  expect(await readBrushState(page)).toEqual(airbrushState);
  await expect(options.locator("input#brushSize")).toHaveValue("22");
  await expect(options.locator("input#brushAngle")).toHaveValue("-27");
  await expect(options.locator("select#stabilizerMode")).toHaveValue("follow");
  await expect(options.locator("input#followStrength")).toHaveValue("88");
});

test("brush preset parameters persist in the project and reset clears the stored override @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const options = page.locator('gnumarus-shell [aria-label="Brush options"]');

  await switchPreset(page, "Chalk");
  await options.locator("input#brushDither").check();
  await options.locator("select#brushColorMode").selectOption("palette");
  await options.locator("select#brushShadeDirection").selectOption("backward");
  await page.evaluate(() => {
    const shell = (
      window as unknown as {
        __gnumarus?: { shell?: BrushTestShell };
      }
    ).__gnumarus?.shell as BrushTestShell;
    shell.setBrushSize(9);
    shell.setBrushSizeMin(2);
    shell.setBrushShape("line");
    shell.setBrushAngle(37);
    shell.setBrushFlow(48);
    shell.setPixelSpray(73);
    shell.setPaintGrain(42, 12);
    shell.setPaintScatter(30);
    shell.setPaintCount(3);
    shell.setBrushAntialias(true);
    shell.setBrushPixelPerfect(false);
    shell.setBrushSource("tip");
    shell.setSelectionBrushMode("origin");
    shell.setStabilizerMode("rope");
    shell.setRopeLength(44);
    shell.setFollowStrength(66);
  });
  const chalkState = await readBrushState(page);

  await switchPreset(page, "Airbrush");
  await page.evaluate(() => {
    const shell = (
      window as unknown as {
        __gnumarus?: { shell?: BrushTestShell };
      }
    ).__gnumarus?.shell as BrushTestShell;
    shell.setBrushSize(22);
    shell.setBrushShape("square");
    shell.setBrushAngle(-27);
    shell.setBrushFlow(66);
    shell.setPaintFuzzy(12);
    shell.setPaintGrain(18, 6);
    shell.setAirbrushRate(90);
    shell.setSmudge(20, 30);
    shell.setSelectionBrushMode("destination");
    shell.setStabilizerMode("follow");
    shell.setRopeLength(77);
    shell.setFollowStrength(88);
  });
  const airbrushState = await readBrushState(page);
  // Z toggles between the two presets and restores each remembered set.
  await page.keyboard.press("z");
  await expect(options.locator("select#brushPreset")).toHaveValue("Chalk");
  expect(await readBrushState(page)).toEqual(chalkState);
  await page.keyboard.press("z");
  await expect(options.locator("select#brushPreset")).toHaveValue("Airbrush");
  expect(await readBrushState(page)).toEqual(airbrushState);

  await switchPreset(page, "Chalk");
  expect(await readBrushState(page)).toEqual(chalkState);
  await expect(options.locator("input#brushSize")).toHaveValue("9");
  await expect(options.locator("input#brushAngle")).toHaveValue("37");
  await expect(options.locator("input#paintGrainStrength")).toHaveValue("42");
  await expect(options.locator("select#stabilizerMode")).toHaveValue("rope");
  await expect(options.locator("input#ropeLength")).toHaveValue("44");
  await expect(options.locator("select#brushColorMode")).toHaveValue("palette");
  await expect(options.locator("select#brushShadeDirection")).toHaveValue("backward");
  await expect(options.locator("input#brushDither")).toBeChecked();

  const project = await stubProjectDirectory(page, "BrushMemoryProject");
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to BrushMemoryProject");
  const saved = JSON.parse((await project.writtenProject()) ?? "{}") as {
    toolOptions?: { brushPresetName?: string; brushPresetStates?: Array<Record<string, unknown>> };
  };
  expect(saved.toolOptions?.brushPresetName).toBe("Chalk");
  const states = saved.toolOptions?.brushPresetStates ?? [];
  const savedChalk = states.find((state) => state["name"] === "Chalk");
  const savedAirbrush = states.find((state) => state["name"] === "Airbrush");
  expect(savedChalk).toMatchObject({
    name: "Chalk",
    brushSize: 9,
    brushSizeMin: 2,
    brushShape: "line",
    brushAngle: 37,
    brushFlow: 0.48,
    pixelSprayDensity: 0.73,
    paintGrainStrength: 0.42,
    paintGrainScale: 12,
    paintScatter: 0.3,
    paintCount: 3,
    brushDither: true,
    brushColorMode: "palette",
    shadeDirection: "backward",
    brushAntialias: true,
    brushPixelPerfect: false,
    brushSource: "tip",
    selectionBrushMode: "origin",
    stabilizerMode: "rope",
    ropeLength: 44,
    followStrength: 66,
  });
  expect(savedAirbrush).toMatchObject({
    name: "Airbrush",
    brushSize: 22,
    brushShape: "square",
    brushAngle: -27,
    brushFlow: 0.66,
    paintFuzzy: 0.12,
    paintGrainStrength: 0.18,
    paintGrainScale: 6,
    airbrushRate: 90,
    smudgeRate: 0.2,
    smudgeWet: 0.3,
    selectionBrushMode: "destination",
    stabilizerMode: "follow",
    ropeLength: 77,
    followStrength: 88,
  });

  // New Project clears the in-memory preset memories; reopening restores both.
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "New Project" }).click();
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("New canvas");
  await expect(options.locator("select#brushPreset")).toHaveValue("Soft Round");
  await expect(options.locator("input#brushSize")).toHaveValue("16");

  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened BrushMemoryProject");
  await expect(options.locator("select#brushPreset")).toHaveValue("Chalk");
  expect(await readBrushState(page)).toEqual(chalkState);
  await switchPreset(page, "Airbrush");
  expect(await readBrushState(page)).toEqual(airbrushState);

  // Reset discards the active preset's remembered tweaks for future switches.
  await switchPreset(page, "Chalk");
  await options.locator('[data-testid="brush-reset"]').click();
  await expect(options.locator("input#brushSize")).toHaveValue("20");
  await expect(options.locator("input#paintGrainStrength")).toHaveValue("60");
  await expect(options.locator("input#brushAngle")).toHaveValue("0");
  await expect(options.locator("select#stabilizerMode")).toHaveValue("none");
  await switchPreset(page, "Airbrush");
  await switchPreset(page, "Chalk");
  await expect(options.locator("input#brushSize")).toHaveValue("20");
  await expect(options.locator("input#brushAngle")).toHaveValue("0");
});

test("legacy projects without brushPresetStates restore the current brush and use defaults for other presets @recent", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  const options = page.locator('gnumarus-shell [aria-label="Brush options"]');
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
  await switchPreset(page, "Chalk");
  await options.locator("input#brushSize").fill("9");
  await switchPreset(page, "Airbrush");
  await options.locator("input#brushSize").fill("31");
  const project = await stubProjectDirectory(page, "LegacyBrushProject");
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to LegacyBrushProject");
  const raw = JSON.parse((await project.writtenProject()) ?? "{}") as {
    toolOptions?: Record<string, unknown>;
  };
  expect(raw.toolOptions?.["brushPresetStates"]).toBeDefined();
  delete raw.toolOptions?.["brushPresetStates"];
  await project.seedFile("project.json", Array.from(new TextEncoder().encode(JSON.stringify(raw))));

  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "New Project" }).click();
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("New canvas");
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened LegacyBrushProject");
  await expect(options.locator("select#brushPreset")).toHaveValue("Airbrush");
  await expect(options.locator("input#brushSize")).toHaveValue("31");
  await switchPreset(page, "Chalk");
  await expect(options.locator("input#brushSize")).toHaveValue("20");
});
