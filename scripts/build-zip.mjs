#!/usr/bin/env node
// Package dist/ into a standalone zip with one top-level directory plus
// serve.sh and serve.ps1. Usage:
//   node scripts/build-zip.mjs [--dist <dir>] [--out <zip>]
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { strToU8, zipSync } from "fflate";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDir, "..");
const ZIP_ROOT = "GnumarusPaintingAndAnimationApp";

function fail(message) {
  console.error(`build-zip: ${message}`);
  process.exit(1);
}

let distDir = path.join(projectRoot, "dist");
let outPath = path.join(projectRoot, `${ZIP_ROOT}.zip`);
const args = process.argv.slice(2);
for (let index = 0; index < args.length; index += 1) {
  const arg = args[index];
  if (arg === "--dist") {
    const value = args[index + 1];
    if (value === undefined) {
      fail("--dist requires a directory");
    }
    distDir = path.resolve(value);
    index += 1;
  } else if (arg === "--out") {
    const value = args[index + 1];
    if (value === undefined) {
      fail("--out requires a file path");
    }
    outPath = path.resolve(value);
    index += 1;
  } else {
    fail(`unknown argument: ${arg}`);
  }
}

if (!existsSync(path.join(distDir, "index.html"))) {
  fail(`missing ${path.join(distDir, "index.html")}; run the app build first`);
}

const serveShPath = path.join(projectRoot, "scripts", "packaging", "serve.sh");
const servePs1Path = path.join(projectRoot, "scripts", "packaging", "serve.ps1");
if (!existsSync(serveShPath) || !existsSync(servePs1Path)) {
  fail("missing serve.sh/serve.ps1 templates under scripts/packaging");
}

function collectFiles(relativeDir = "") {
  const dir = path.join(distDir, relativeDir);
  const files = [];
  const entries = readdirSync(dir, { withFileTypes: true }).sort((left, right) =>
    left.name < right.name ? -1 : left.name > right.name ? 1 : 0,
  );
  for (const entry of entries) {
    const childRelative = relativeDir === "" ? entry.name : path.join(relativeDir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFiles(childRelative));
    } else if (entry.isFile()) {
      files.push(childRelative);
    }
  }
  return files;
}

const zipFiles = {};
for (const relative of collectFiles()) {
  const zipPath = `${ZIP_ROOT}/${relative.split(path.sep).join("/")}`;
  zipFiles[zipPath] = new Uint8Array(readFileSync(path.join(distDir, relative)));
}
zipFiles[`${ZIP_ROOT}/serve.sh`] = [
  strToU8(readFileSync(serveShPath, "utf8")),
  { os: 3, attrs: 0o755 << 16, level: 9 },
];
zipFiles[`${ZIP_ROOT}/serve.ps1`] = [
  strToU8(readFileSync(servePs1Path, "utf8")),
  { os: 3, attrs: 0o644 << 16, level: 9 },
];

const zipBytes = zipSync(zipFiles, { level: 9 });
mkdirSync(path.dirname(outPath), { recursive: true });
writeFileSync(outPath, zipBytes);
const displayPath = path.relative(projectRoot, outPath) || outPath;
console.log(`Created ${displayPath} (${Object.keys(zipFiles).length} files, ${zipBytes.length} bytes)`);
