import { expect, test } from "@playwright/test";
import { loadBlankProject, paintCenter, readPixel, setBrushColor, stubProjectDirectory } from "./e2e-helpers";

async function storageDialog(page: import("@playwright/test").Page): Promise<import("@playwright/test").Locator> {
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  const dialog = page.locator("gnumarus-shell dialog#settingsDialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

test("boot forces WebP lossless textures even with stored JXL settings @recent", async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "gnumarus.settings.storage.v1",
      JSON.stringify({
        format: "jxl",
        lossless: false,
        quality: 10,
        pngLevel: 1,
        brushQuality: 70,
        projectFile: "gpa",
        textStorage: "embedded",
        svgStorage: "compressed",
        modelLighting: "unlit",
      }),
    );
  });
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const dialog = await storageDialog(page);
  await expect(dialog.locator("select#storageFormat")).toHaveValue("webp");
  await expect(dialog.locator("select#storageJxlMode")).toHaveValue("lossless");
  // Other stored fields are still honored (only format/mode are forced);
  // lossy-only inputs stay hidden under the forced lossless mode.
  await expect(dialog.locator("input#storageQuality")).toHaveCount(0);
  await expect(dialog.locator("input#brushQuality")).toHaveValue("70");
  await dialog.getByRole("button", { name: "Close" }).click();
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await paintCenter(page);
  const project = await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  expect(Object.keys(await project.writtenBlobs()).sort()).toEqual(["project.gpa", "textures/t1.webp"]);
  expect(await project.writtenProject()).toContain('"format": "webp"');
});

test("brush tip JXL quality defaults to 95 @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  const dialog = await storageDialog(page);
  await expect(dialog.locator("input#brushQuality")).toHaveValue("95");
});

test("saved projects carry the texture storage section and reopen adopted @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await paintCenter(page);
  const project = await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  const meta = JSON.parse((await project.writtenProject()) ?? "") as {
    storage?: {
      format: string;
      lossless: boolean;
      quality: number;
      pngLevel: number;
      jxlEffort: number;
      avifSpeed: number;
      webpMethod: number;
      webpEffortLevel: number;
      webpNearLossless: number;
    };
  };
  expect(meta.storage).toEqual({
    format: "webp",
    lossless: true,
    quality: 95,
    pngLevel: 9,
    jxlEffort: 7,
    avifSpeed: 6,
    webpMethod: 4,
    webpEffortLevel: 6,
    webpNearLossless: 100,
  });
  // Switch away in-session, then reopen: the project values win and the open is clean.
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setProjectStorage(l: boolean, q: number, f: string): void } } };
    root.__gnumarus?.shell?.setProjectStorage(false, 10, "jxl");
  });
  const dialog = await storageDialog(page);
  await expect(dialog.locator("select#storageFormat")).toHaveValue("jxl");
  await dialog.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
  const reopened = await storageDialog(page);
  await expect(reopened.locator("select#storageFormat")).toHaveValue("webp");
  await expect(reopened.locator("select#storageJxlMode")).toHaveValue("lossless");
  await reopened.getByRole("button", { name: "Close" }).click();
  expect(await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { dirty: boolean } } };
    return root.__gnumarus?.shell?.dirty ?? null;
  })).toBe(false);
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});

test("legacy projects without the storage section sniff the texture format @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await paintCenter(page);
  // Plain JSON keeps project.json readable for section surgery.
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setProjectStorage(l: boolean, q: number, f: string, p: number, b: number, pf: string): void } } };
    root.__gnumarus?.shell?.setProjectStorage(true, 95, "jxl", 9, 95, "json");
  });
  const project = await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  expect(Object.keys(await project.writtenBlobs()).sort()).toEqual(["project.json", "textures/t1.jxl"]);
  const raw = JSON.parse((await project.writtenProject()) ?? "") as Record<string, unknown>;
  expect(raw["storage"]).toMatchObject({ format: "jxl" });
  delete raw["storage"];
  await project.seedFile("project.json", Array.from(new TextEncoder().encode(JSON.stringify(raw))));
  await loadBlankProject(page, 64);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
  // No section: the JXL texture files select the format.
  const dialog = await storageDialog(page);
  await expect(dialog.locator("select#storageFormat")).toHaveValue("jxl");
  await dialog.getByRole("button", { name: "Close" }).click();
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
});

test("mismatched texture files load normally but mark the project dirty @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await paintCenter(page);
  await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { setProjectStorage(l: boolean, q: number, f: string, p: number, b: number, pf: string): void } } };
    root.__gnumarus?.shell?.setProjectStorage(true, 95, "webp", 9, 95, "json");
  });
  const project = await stubProjectDirectory(page);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  // Pretend an older save: webp textures but a jxl storage section.
  const raw = JSON.parse((await project.writtenProject()) ?? "") as {
    storage?: { format: string };
  };
  expect(raw.storage?.format).toBe("webp");
  if (raw.storage !== undefined) {
    raw.storage.format = "jxl";
  }
  await project.seedFile("project.json", Array.from(new TextEncoder().encode(JSON.stringify(raw))));
  await loadBlankProject(page, 64);
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened MockProject");
  // Pixels load exactly, the section wins, and the open is dirty.
  expect(await readPixel(page, 32, 32)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  const dialog = await storageDialog(page);
  await expect(dialog.locator("select#storageFormat")).toHaveValue("jxl");
  await dialog.getByRole("button", { name: "Close" }).click();
  expect(await page.evaluate(() => {
    const root = window as unknown as { __gnumarus?: { shell?: { dirty: boolean } } };
    return root.__gnumarus?.shell?.dirty ?? null;
  })).toBe(true);
  // The next save re-encodes into the adopted format and drops the stale file.
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to MockProject");
  expect(Object.keys(await project.writtenBlobs()).sort()).toEqual(["project.json", "textures/t1.jxl"]);
  expect(await project.writtenProject()).toContain('"textures/t1.jxl"');
});

test("JXL encoding effort defaults to 7, saves in the project storage and reopens adopted @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await paintCenter(page);
  const dialog = await storageDialog(page);
  await expect(dialog.locator("input#storageJxlEffort")).toHaveCount(0);
  await dialog.locator("select#storageFormat").selectOption("jxl");
  const effort = dialog.locator("input#storageJxlEffort");
  await expect(effort).toHaveValue("7");
  await expect(effort).toHaveAttribute("min", "1");
  await expect(effort).toHaveAttribute("max", "10");
  await effort.fill("10");
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem("gnumarus.settings.storage.v1"))).toContain(
    '"jxlEffort": 10',
  );
  await dialog.locator("select#storageProjectFile").selectOption("json");
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Project textures save as lossless JXL");

  const project = await stubProjectDirectory(page, "JxlEffortProject");
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to JxlEffortProject");
  expect(Object.keys(await project.writtenBlobs()).sort()).toEqual(["project.json", "textures/t1.jxl"]);
  const raw = JSON.parse((await project.writtenProject()) ?? "") as {
    storage?: {
      format: string;
      lossless: boolean;
      quality: number;
      pngLevel: number;
      jxlEffort: number;
      avifSpeed: number;
      webpMethod: number;
      webpEffortLevel: number;
      webpNearLossless: number;
    };
    animation?: { textures?: Array<{ file: string }> };
  };
  expect(raw.storage).toEqual({
    format: "jxl",
    lossless: true,
    quality: 95,
    pngLevel: 9,
    jxlEffort: 10,
    avifSpeed: 6,
    webpMethod: 4,
    webpEffortLevel: 6,
    webpNearLossless: 100,
  });
  expect(raw.animation?.textures?.[0]?.file).toBe("textures/t1.jxl");

  // Change settings in-session, then reopen: the project's effort wins.
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        shell?: { setProjectStorage(l: boolean, q: number, f: string, p: number, b: number, pf: string, t: string, sv: string, ml: string, je: number): void };
      };
    };
    root.__gnumarus?.shell?.setProjectStorage(true, 95, "webp", 9, 95, "gpa", "embedded", "compressed", "unlit", 4);
  });
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened JxlEffortProject");
  const reopened = await storageDialog(page);
  await expect(reopened.locator("select#storageFormat")).toHaveValue("jxl");
  await expect(reopened.locator("input#storageJxlEffort")).toHaveValue("10");
  // Resetting the JXL effort only resets that field; JXL stays selected.
  await reopened.locator('[aria-label="Reset JXL encoding effort to default"]').click();
  await expect(reopened.locator("select#storageFormat")).toHaveValue("jxl");
  await expect(reopened.locator("input#storageJxlEffort")).toHaveValue("7");
});

test("AVIF encoding speed defaults to 6, saves in the project storage and reopens adopted @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await paintCenter(page);
  const dialog = await storageDialog(page);
  await expect(dialog.locator("input#storageAvifSpeed")).toHaveCount(0);
  await dialog.locator("select#storageFormat").selectOption("avif");
  const speed = dialog.locator("input#storageAvifSpeed");
  await expect(speed).toHaveValue("6");
  await expect(speed).toHaveAttribute("min", "0");
  await expect(speed).toHaveAttribute("max", "10");
  await speed.fill("3");
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem("gnumarus.settings.storage.v1"))).toContain(
    '"avifSpeed": 3',
  );
  await dialog.locator("select#storageProjectFile").selectOption("json");
  await dialog.getByRole("button", { name: "Close" }).click();

  const project = await stubProjectDirectory(page, "AvifSpeedProject");
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to AvifSpeedProject");
  expect(Object.keys(await project.writtenBlobs()).sort()).toEqual(["project.json", "textures/t1.avif"]);
  const raw = JSON.parse((await project.writtenProject()) ?? "") as {
    storage?: {
      format: string;
      lossless: boolean;
      quality: number;
      pngLevel: number;
      jxlEffort: number;
      avifSpeed: number;
      webpMethod: number;
      webpEffortLevel: number;
      webpNearLossless: number;
    };
    animation?: { textures?: Array<{ file: string }> };
  };
  expect(raw.storage).toEqual({
    format: "avif",
    lossless: true,
    quality: 95,
    pngLevel: 9,
    jxlEffort: 7,
    avifSpeed: 3,
    webpMethod: 4,
    webpEffortLevel: 6,
    webpNearLossless: 100,
  });
  expect(raw.animation?.textures?.[0]?.file).toBe("textures/t1.avif");

  // Change settings in-session, then reopen: the project's speed wins.
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        shell?: {
          setProjectStorage(
            l: boolean,
            q: number,
            f: string,
            p: number,
            b: number,
            pf: string,
            t: string,
            sv: string,
            ml: string,
            je: number,
            av: number,
          ): void;
        };
      };
    };
    root.__gnumarus?.shell?.setProjectStorage(
      true,
      95,
      "webp",
      9,
      95,
      "gpa",
      "embedded",
      "compressed",
      "unlit",
      1,
      7,
    );
  });
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened AvifSpeedProject");
  const reopened = await storageDialog(page);
  await expect(reopened.locator("select#storageFormat")).toHaveValue("avif");
  await expect(reopened.locator("input#storageAvifSpeed")).toHaveValue("3");
  // Resetting the AVIF speed only resets that field; AVIF stays selected.
  await reopened.locator('[aria-label="Reset AVIF encoding speed to default"]').click();
  await expect(reopened.locator("select#storageFormat")).toHaveValue("avif");
  await expect(reopened.locator("input#storageAvifSpeed")).toHaveValue("6");
});


test("WebP compression method, effort level and near lossless default and save in project storage @recent", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("gnumarus-shell canvas");
  await loadBlankProject(page, 64);
  await setBrushColor(page, "#ff0000");
  await paintCenter(page);
  const dialog = await storageDialog(page);
  const method = dialog.locator("input#storageWebpMethod");
  const effort = dialog.locator("input#storageWebpEffortLevel");
  const near = dialog.locator("input#storageWebpNearLossless");
  await expect(method).toHaveValue("4");
  await expect(method).toHaveAttribute("min", "0");
  await expect(method).toHaveAttribute("max", "6");
  await expect(effort).toHaveValue("6");
  await expect(effort).toHaveAttribute("min", "0");
  await expect(effort).toHaveAttribute("max", "9");
  await expect(near).toHaveValue("100");
  await expect(near).toHaveAttribute("min", "0");
  await expect(near).toHaveAttribute("max", "100");
  await method.fill("6");
  await effort.fill("9");
  await near.fill("50");
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem("gnumarus.settings.storage.v1"))).toContain(
    '"webpMethod": 6',
  );
  const persisted = await page.evaluate(() => window.localStorage.getItem("gnumarus.settings.storage.v1"));
  expect(persisted).toContain('"webpEffortLevel": 9');
  expect(persisted).toContain('"webpNearLossless": 50');
  await dialog.locator("select#storageProjectFile").selectOption("json");
  await dialog.getByRole("button", { name: "Close" }).click();

  const project = await stubProjectDirectory(page, "WebpSettingsProject");
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Saved to WebpSettingsProject");
  expect(Object.keys(await project.writtenBlobs()).sort()).toEqual(["project.json", "textures/t1.webp"]);
  const raw = JSON.parse((await project.writtenProject()) ?? "") as {
    storage?: {
      format: string;
      lossless: boolean;
      quality: number;
      pngLevel: number;
      jxlEffort: number;
      avifSpeed: number;
      webpMethod: number;
      webpEffortLevel: number;
      webpNearLossless: number;
    };
    animation?: { textures?: Array<{ file: string }> };
  };
  expect(raw.storage).toEqual({
    format: "webp",
    lossless: true,
    quality: 95,
    pngLevel: 9,
    jxlEffort: 7,
    avifSpeed: 6,
    webpMethod: 6,
    webpEffortLevel: 9,
    webpNearLossless: 50,
  });
  expect(raw.animation?.textures?.[0]?.file).toBe("textures/t1.webp");

  // Change settings in-session, then reopen: the project values win.
  await page.evaluate(() => {
    const root = window as unknown as {
      __gnumarus?: {
        shell?: {
          setProjectStorage(
            l: boolean,
            q: number,
            f: string,
            p: number,
            b: number,
            pf: string,
            t: string,
            sv: string,
            ml: string,
            je: number,
            av: number,
            wm: number,
            we: number,
            wn: number,
          ): void;
        };
      };
    };
    root.__gnumarus?.shell?.setProjectStorage(
      true,
      95,
      "webp",
      9,
      95,
      "gpa",
      "embedded",
      "compressed",
      "unlit",
      1,
      10,
      1,
      1,
      100,
    );
  });
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("button", { name: "Open Project" }).click();
  await expect(page.locator("gnumarus-shell")).toContainText("Opened WebpSettingsProject");
  const reopened = await storageDialog(page);
  await expect(reopened.locator("select#storageFormat")).toHaveValue("webp");
  await expect(reopened.locator("input#storageWebpMethod")).toHaveValue("6");
  await expect(reopened.locator("input#storageWebpEffortLevel")).toHaveValue("9");
  await expect(reopened.locator("input#storageWebpNearLossless")).toHaveValue("50");
  // Each WebP reset arrow resets only its own setting.
  await reopened.locator('[aria-label="Reset WebP compression method to default"]').click();
  await expect(reopened.locator("input#storageWebpMethod")).toHaveValue("4");
  await expect(reopened.locator("input#storageWebpEffortLevel")).toHaveValue("9");
  await expect(reopened.locator("input#storageWebpNearLossless")).toHaveValue("50");
  await reopened.locator('[aria-label="Reset WebP effort level to default"]').click();
  await expect(reopened.locator("input#storageWebpEffortLevel")).toHaveValue("6");
  await expect(reopened.locator("input#storageWebpNearLossless")).toHaveValue("50");
  await reopened.locator('[aria-label="Reset WebP near lossless to default"]').click();
  await expect(reopened.locator("input#storageWebpNearLossless")).toHaveValue("100");
});
