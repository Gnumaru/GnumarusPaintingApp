import { expect, test } from "@playwright/test";
// @ts-ignore node builtin types would need @types/node; the import itself is standard.
import { execSync, spawn } from "node:child_process";

// The service worker only exists in production builds, so this file builds
// once and serves dist/ over `vite preview` instead of using the dev server
// like the rest of the suite (absolute URLs bypass the dev baseURL).
const PREVIEW_PORT = 4174;
const PREVIEW_URL = `http://127.0.0.1:${PREVIEW_PORT}/`;
// @ts-ignore node types unavailable (see import above); spawn returns a ChildProcess.
let preview: ReturnType<typeof spawn> | null = null;

test.beforeAll(async () => {
  test.setTimeout(360_000);
  execSync("npm run build", { stdio: "inherit", timeout: 300_000 });
  preview = spawn(
    "npx",
    ["vite", "preview", "--port", String(PREVIEW_PORT), "--strictPort"],
    // @ts-ignore node types unavailable (see import above).
    { stdio: "ignore", shell: typeof process !== "undefined" && process.platform === "win32" },
  );
  const deadline = Date.now() + 60_000;
  for (;;) {
    try {
      const response = await fetch(PREVIEW_URL);
      if (response.ok) {
        return;
      }
    } catch {
      // Server still booting.
    }
    if (Date.now() > deadline) {
      throw new Error("vite preview did not start in time");
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
});

test.afterAll(() => {
  preview?.kill("SIGTERM");
  preview = null;
});

test("prod manifest meets installability criteria @recent", async ({ page }) => {
  await page.goto(PREVIEW_URL);
  await page.waitForSelector("gnumarus-shell canvas");
  const href = await page.getAttribute('link[rel="manifest"]', "href");
  expect(href).toBe("./manifest.webmanifest");
  const manifest = (await (await fetch(new URL(href ?? "", PREVIEW_URL))).json()) as {
    name?: string;
    short_name?: string;
    display?: string;
    start_url?: string;
    scope?: string;
    theme_color?: string;
    icons?: Array<{ src?: string; sizes?: string; type?: string; purpose?: string }>;
  };
  expect(manifest.name).toBe("Gnumaru's Painting and Animation App");
  expect(manifest.short_name?.length).toBeGreaterThan(0);
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toBe(".");
  expect(manifest.scope).toBe(".");
  expect(manifest.theme_color).toBe("#1e1e1e");
  const bySizes: Record<string, { src?: string; purpose?: string }> = {};
  for (const icon of manifest.icons ?? []) {
    if (icon.sizes !== undefined) {
      bySizes[icon.sizes] = { src: icon.src, purpose: icon.purpose };
    }
  }
  expect(Object.keys(bySizes).sort()).toEqual(["192x192", "512x512"]);
  // Every icon resolves and decodes at its declared size; the maskable
  // variant exists as a separate full-bleed entry for the 512 slot.
  const maskable = (manifest.icons ?? []).find((icon) => icon.purpose === "maskable");
  expect(maskable?.sizes).toBe("512x512");
  const checked = new Set<string>();
  for (const icon of manifest.icons ?? []) {
    if (icon.src === undefined || icon.sizes === undefined || checked.has(icon.src)) {
      continue;
    }
    checked.add(icon.src);
    const response = await fetch(new URL(icon.src, new URL(href ?? "", PREVIEW_URL)));
    expect(response.ok).toBe(true);
    const expected = Number(icon.sizes.split("x")[0]);
    const decoded = await page.evaluate(async (url: string) => {
      const bitmap = await createImageBitmap(await (await fetch(url)).blob());
      return { width: bitmap.width, height: bitmap.height };
    }, new URL(icon.src, new URL(href ?? "", PREVIEW_URL)).toString());
    expect(decoded.width).toBe(expected);
    expect(decoded.height).toBe(expected);
  }
  // iOS home-screen icon + install-capable metas resolve outside the manifest.
  const appleHref = await page.getAttribute('link[rel="apple-touch-icon"]', "href");
  expect(appleHref).toBe("./apple-touch-icon.png");
  expect((await fetch(new URL(appleHref ?? "", PREVIEW_URL))).ok).toBe(true);
  expect(await page.getAttribute('meta[name="mobile-web-app-capable"]', "content")).toBe("yes");
  expect(await page.getAttribute('meta[name="theme-color"]', "content")).toBe("#1e1e1e");
});

test("service worker registers and precaches the shell @recent", async ({ page }) => {
  await page.goto(PREVIEW_URL);
  await page.waitForSelector("gnumarus-shell canvas");
  const state = await page.evaluate(async () => {
    const registration = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("no-sw")), 90_000)),
    ]);
    const names = await caches.keys();
    let precached = 0;
    for (const name of names) {
      precached += (await caches.open(name).then((cache) => cache.keys())).length;
    }
    return {
      scriptURL: registration.active?.scriptURL ?? null,
      caches: names.length,
      precached,
    };
  });
  expect(state.scriptURL).toContain("sw.js");
  expect(state.caches).toBeGreaterThan(0);
  // 30 build entries (bundle + WASM codecs + icons + manifest).
  expect(state.precached).toBeGreaterThanOrEqual(25);
});
