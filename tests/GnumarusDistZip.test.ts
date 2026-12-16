import { describe, expect, it } from "vitest";
import { unzipSync } from "fflate";
// @ts-ignore node builtin types would need @types/node; standard Node imports.
import { execFileSync, spawnSync } from "node:child_process";
// @ts-ignore node builtin types unavailable (same as other Node-based tests).
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
// @ts-ignore node builtin types unavailable.
import path from "node:path";
// @ts-ignore node builtin types unavailable.
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const scriptPath = path.join(projectRoot, "scripts", "build-zip.mjs");
const serveShSource = path.join(projectRoot, "scripts", "packaging", "serve.sh");
const servePs1Source = path.join(projectRoot, "scripts", "packaging", "serve.ps1");
const tmpRoot = path.join(projectRoot, "tmp");

function makeWorkDir(): string {
  mkdirSync(tmpRoot, { recursive: true });
  return mkdtempSync(path.join(tmpRoot, "zip-package-test-"));
}

function makeFakeBin(workDir: string, tools: string[]): string {
  const bin = path.join(workDir, `bin-${tools.length > 0 ? tools.join("-") : "empty"}`);
  mkdirSync(bin, { recursive: true });
  for (const tool of tools) {
    const file = path.join(bin, tool);
    writeFileSync(file, `#!/bin/sh\necho "${tool} $*"\n`);
    chmodSync(file, 0o755);
  }
  return bin;
}

describe("dist zip packaging", () => {
  it("wires the build+docs+zip scripts in package.json", () => {
    const pkg = JSON.parse(readFileSync(path.join(projectRoot, "package.json"), "utf8")) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts["build:zip"]).toContain("npm run build");
    expect(pkg.scripts["build:zip"]).toContain("npm run docs:build");
    expect(pkg.scripts["build:zip"]).toContain("node scripts/build-zip.mjs");
    expect(pkg.scripts.zip).toBe("npm run build:zip");
  });

  it("creates one root directory with the app files and both serve scripts", () => {
    const workDir = makeWorkDir();
    try {
      const dist = path.join(workDir, "dist");
      mkdirSync(path.join(dist, "assets"), { recursive: true });
      mkdirSync(path.join(dist, "manual", "en"), { recursive: true });
      writeFileSync(path.join(dist, "index.html"), "<!doctype html><title>Gnumarus test</title>");
      writeFileSync(path.join(dist, "assets", "app-abc123.js"), "console.log('gnumarus');\n");
      writeFileSync(path.join(dist, "manual", "en", "index.html"), "manual index");
      const out = path.join(workDir, "bundle.zip");

      const log = execFileSync("node", [scriptPath, "--dist", dist, "--out", out], { encoding: "utf8" });
      expect(log).toContain("Created");
      const entries = unzipSync(new Uint8Array(readFileSync(out)));
      const names = Object.keys(entries).sort();
      expect(names).toEqual(
        [
          "GnumarusPaintingAndAnimationApp/assets/app-abc123.js",
          "GnumarusPaintingAndAnimationApp/index.html",
          "GnumarusPaintingAndAnimationApp/manual/en/index.html",
          "GnumarusPaintingAndAnimationApp/serve.ps1",
          "GnumarusPaintingAndAnimationApp/serve.sh",
        ].sort(),
      );
      expect(new Set(names.map((name) => name.split("/")[0]))).toEqual(
        new Set(["GnumarusPaintingAndAnimationApp"]),
      );
      const decode = (name: string): string => new TextDecoder().decode(entries[name]);
      expect(decode("GnumarusPaintingAndAnimationApp/index.html")).toBe(
        "<!doctype html><title>Gnumarus test</title>",
      );
      expect(decode("GnumarusPaintingAndAnimationApp/assets/app-abc123.js")).toBe(
        "console.log('gnumarus');\n",
      );
      expect(decode("GnumarusPaintingAndAnimationApp/serve.sh")).toContain("python3 -m http.server");
      expect(decode("GnumarusPaintingAndAnimationApp/serve.ps1")).toContain("HttpListener");

      const emptyDist = path.join(workDir, "empty-dist");
      mkdirSync(emptyDist);
      const missing = spawnSync("node", [scriptPath, "--dist", emptyDist, "--out", out], {
        encoding: "utf8",
      });
      expect(missing.status).not.toBe(0);
      expect(missing.stderr).toContain("index.html");
    } finally {
      rmSync(workDir, { recursive: true, force: true });
    }
  });

  it("serve.sh uses python3, falls back to php and errors when neither exists", () => {
    const workDir = makeWorkDir();
    try {
      const site = path.join(workDir, "site");
      mkdirSync(site, { recursive: true });
      const serveSh = path.join(site, "serve.sh");
      writeFileSync(serveSh, readFileSync(serveShSource));
      expect(spawnSync("/bin/sh", ["-n", serveSh]).status).toBe(0);

      const bothBin = makeFakeBin(workDir, ["python3", "php"]);
      const withBoth = spawnSync("/bin/sh", [serveSh], {
        encoding: "utf8",
        env: { PATH: bothBin },
      });
      expect(withBoth.status).toBe(0);
      expect(withBoth.stdout).toContain(`Serving ${site} at http://localhost:8000/`);
      expect(withBoth.stdout).toContain("python3 -m http.server 8000");
      expect(withBoth.stdout).not.toContain("php -S");

      const phpWorkDir = path.join(workDir, "php-only");
      mkdirSync(phpWorkDir, { recursive: true });
      const phpBin = makeFakeBin(phpWorkDir, ["php"]);
      const phpOnly = spawnSync("/bin/sh", [serveSh], {
        encoding: "utf8",
        env: { PATH: phpBin },
      });
      expect(phpOnly.status).toBe(0);
      expect(phpOnly.stdout).toContain("php -S localhost:8000 -t .");
      expect(phpOnly.stdout).not.toContain("python3 -m http.server");

      const noneBin = makeFakeBin(workDir, []);
      const neither = spawnSync("/bin/sh", [serveSh], {
        encoding: "utf8",
        env: { PATH: noneBin },
      });
      expect(neither.status).toBe(1);
      expect(neither.stderr).toContain("no supported static HTTP server found in PATH");
    } finally {
      rmSync(workDir, { recursive: true, force: true });
    }
  });

  it("serve.ps1 tries python then php and falls back to a pure PowerShell static server", () => {
    const ps1 = readFileSync(servePs1Source, "utf8");
    const pythonIndex = ps1.indexOf("Get-Command python3");
    const pythonPlainIndex = ps1.indexOf("Get-Command python ");
    const phpIndex = ps1.indexOf("Get-Command php");
    const listenerIndex = ps1.indexOf("[System.Net.HttpListener]::new()");
    expect(pythonIndex).toBeGreaterThanOrEqual(0);
    expect(pythonPlainIndex).toBeGreaterThan(pythonIndex);
    expect(phpIndex).toBeGreaterThan(pythonPlainIndex);
    expect(listenerIndex).toBeGreaterThan(phpIndex);
    expect(ps1).toContain("Set-Location -LiteralPath $PSScriptRoot");
    expect(ps1).toContain("http.server");
    expect(ps1).toContain('-S "localhost:$port" -t .');
    expect(ps1).toContain('[System.Net.HttpListener]::new()');
    expect(ps1).toContain('$listener.Prefixes.Add("http://localhost:$port/")');
    for (const extension of [".html", ".js", ".css", ".wasm", ".webmanifest", ".svg", ".png"]) {
      expect(ps1).toContain(`"${extension}"`);
    }

    // Validate the script parses when PowerShell is installed (optional on CI).
    const escapedPath = servePs1Source.replace(/'/g, "''");
    const parse = spawnSync(
      "pwsh",
      [
        "-NoProfile",
        "-Command",
        `$errors = $null; [System.Management.Automation.Language.Parser]::ParseFile('${escapedPath}', [ref]$null, [ref]$errors) | Out-Null; if ($errors.Count -gt 0) { $errors | ForEach-Object { $_.Message }; exit 1 }`,
      ],
      { encoding: "utf8" },
    );
    if (parse.error === undefined) {
      expect(parse.status, parse.stderr || parse.stdout).toBe(0);
    }
  });
});
