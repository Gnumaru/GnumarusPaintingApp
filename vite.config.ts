import { defineConfig } from "vitest/config";
import { VitePWA } from "vite-plugin-pwa";
// @ts-ignore node builtin types would need @types/node; the import itself is standard in Vite configs.
import { execSync } from "node:child_process";

/**
 * Commit SHA of the working tree baked into the build for the update
 * checker (`__GNUMARUS_BUILD_SHA__`). Falls back to "unknown" when git is
 * unavailable so local archives still build.
 */
function buildCommitSha(): string {
  try {
    const sha = execSync("git rev-parse HEAD", {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return /^[0-9a-f]{40}$/i.test(sha) ? sha.toLowerCase() : "unknown";
  } catch {
    return "unknown";
  }
}

/** Sequential commit count baked into the build for the About dialog. */
function buildCommitNumber(): string {
  try {
    const count = execSync("git rev-list --count HEAD", {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return /^\d+$/.test(count) ? count : "unknown";
  } catch {
    return "unknown";
  }
}

export default defineConfig({
  base: "./",
  define: {
    __GNUMARUS_BUILD_SHA__: JSON.stringify(buildCommitSha()),
    __GNUMARUS_BUILD_COMMIT_NUMBER__: JSON.stringify(buildCommitNumber()),
  },
  plugins: [
    // Installable PWA: web manifest (relative URLs so nested hosting
    // keeps working) + generated service worker precaching the app shell
    // and the bundled WASM codecs for offline use. Registration is
    // injected automatically; updates apply on next load.
    VitePWA({
      registerType: "autoUpdate",
      manifestFilename: "manifest.webmanifest",
      manifest: {
        name: "Gnumaru's Painting and Animation App",
        short_name: "Gnumarus Paint",
        description:
          "Frontend-only WebGL2 painting, pixel art and frame-by-frame animation.",
        id: ".",
        start_url: ".",
        scope: ".",
        display: "standalone",
        orientation: "any",
        background_color: "#1e1e1e",
        theme_color: "#1e1e1e",
        categories: ["graphics", "productivity"],
        icons: [
          { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
          {
            src: "pwa-maskable-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        // Precache the hashed app shell plus the WASM codecs; the
        // 2.5 MB JS bundle and the 2.5/3.5 MB shims exceed the 2 MB
        // default cap. Test fixtures under public/ stay out of the cache.
        globPatterns: ["**/*.{js,css,html,svg,png,jxl,wasm,webmanifest}"],
        globIgnores: ["**/test-fixtures/**"],
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        navigateFallback: "index.html",
        // The Sphinx manual lives under <scope>/manual/ as static HTML
        // pages. Without this denylist the navigation fallback would answer
        // every manual page request with the app's index.html, whose
        // relative assets then 404 under /manual/ (black tab); Ctrl+Shift+R
        // bypasses the stale service worker until the next navigation.
        navigateFallbackDenylist: [/\/manual(?:\/|$)/],
      },
    }),
  ],
  build: {
    outDir: "dist",
    sourcemap: false,
    target: "es2022",
    // Content-hashed file names: every deploy gets unique asset URLs, so a
    // browser or CDN cached copy can never shadow the new code. The update
    // banner pairs this with a `?v=<sha>` document reload (see
    // GnumarusUpdateCheck), because hashes alone cannot refresh a stale
    // cached `index.html` that still points at the old assets.
    rollupOptions: {
      output: {
        entryFileNames: "assets/[name]-[hash].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
  },
  server: {
    port: 5173,
  },
  preview: {
    port: 4173,
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});
