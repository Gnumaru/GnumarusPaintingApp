import { describe, expect, it } from "vitest";
import {
  isAvifBytes,
  isJxlBytes,
  isModel3dDropFile,
  isRasterDropFile,
  isTextDropFile,
  isVectorDropFile,
  isWebpBytes,
  projectDropKind,
} from "../src/project/GnumarusFileSystem";

describe("isRasterDropFile", () => {
  it("accepts the picker raster types by MIME or extension", () => {
    expect(isRasterDropFile("photo.png", "image/png")).toBe(true);
    expect(isRasterDropFile("anim.apng", "image/apng")).toBe(true);
    expect(isRasterDropFile("photo.jpg", "image/jpeg")).toBe(true);
    expect(isRasterDropFile("photo.jpeg", "image/jpeg")).toBe(true);
    expect(isRasterDropFile("photo.jfif", "")).toBe(true);
    expect(isRasterDropFile("photo.webp", "image/webp")).toBe(true);
    expect(isRasterDropFile("anim.gif", "image/gif")).toBe(true);
    expect(isRasterDropFile("scan.bmp", "image/bmp")).toBe(true);
    expect(isRasterDropFile("photo.avif", "image/avif")).toBe(true);
    expect(isRasterDropFile("diagram.jxl", "image/jxl")).toBe(true);
    // Browser tabs often drop files without a MIME type; extension still matches.
    expect(isRasterDropFile("red.PNG", "")).toBe(true);
    expect(isRasterDropFile("UPPER.JPEG", "")).toBe(true);
    expect(isRasterDropFile("UPPER.AVIF", "")).toBe(true);
    expect(isRasterDropFile("UPPER.JXL", "")).toBe(true);
    // Browser image drags may carry URL query parameters in the suggested name.
    expect(isRasterDropFile("4532-6016x3441.jpg?auto=format&fit=max&q=75&w=2256", "")).toBe(true);
  });

  it("rejects non-image drops (SVG needs its own importer)", () => {
    expect(isRasterDropFile("notes.txt", "text/plain")).toBe(false);
    expect(isRasterDropFile("archive.zip", "application/zip")).toBe(false);
    expect(isRasterDropFile("project.gpp", "")).toBe(false);
    expect(isRasterDropFile("noext", "")).toBe(false);
    expect(isRasterDropFile("vector.svg", "image/svg+xml")).toBe(false);
    expect(isRasterDropFile("photo.heic", "image/heic")).toBe(false);
  });
});

describe("raster format magic detection", () => {
  function makeFtyp(major: string, compatible: string[] = []): Uint8Array {
    const out = new Uint8Array(16 + compatible.length * 4);
    const view = new DataView(out.buffer);
    view.setUint32(0, out.length, false);
    out.set(new TextEncoder().encode("ftyp"), 4);
    out.set(new TextEncoder().encode(major), 8);
    compatible.forEach((brand, index) => {
      out.set(new TextEncoder().encode(brand), 16 + index * 4);
    });
    return out;
  }

  it("recognizes JPEG XL codestream and container signatures", () => {
    expect(isJxlBytes(new Uint8Array([0xff, 0x0a]))).toBe(true);
    expect(
      isJxlBytes(new Uint8Array([0, 0, 0, 0x0c, 0x4a, 0x58, 0x4c, 0x20, 0x0d, 0x0a, 0x87, 0x0a])),
    ).toBe(true);
    expect(isJxlBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(false);
    expect(isJxlBytes(new Uint8Array(0))).toBe(false);
  });

  it("recognizes AVIF brands and rejects other ISOBMFF containers", () => {
    expect(isAvifBytes(makeFtyp("avif"))).toBe(true);
    expect(isAvifBytes(makeFtyp("avis"))).toBe(true);
    expect(isAvifBytes(makeFtyp("mif1", ["avif"]))).toBe(true);
    expect(isAvifBytes(makeFtyp("heic"))).toBe(false);
    expect(isAvifBytes(makeFtyp("mp42", ["isom"]))).toBe(false);
    expect(isAvifBytes(new Uint8Array([1, 2, 3]))).toBe(false);
  });

  it("recognizes the RIFF/WEBP signature", () => {
    const riff = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    expect(isWebpBytes(riff)).toBe(true);
    const wave = new Uint8Array(riff);
    wave[11] = 0x45;
    expect(isWebpBytes(wave)).toBe(false);
    expect(isWebpBytes(new Uint8Array(8))).toBe(false);
  });
});

describe("projectDropKind", () => {
  it("routes project drops by extension", () => {
    expect(projectDropKind("art.psd")).toBe("psd");
    expect(projectDropKind("ART.PSD")).toBe("psd");
    expect(projectDropKind("art.xcf")).toBe("xcf");
    expect(projectDropKind("art.kra")).toBe("kra");
    expect(projectDropKind("art.krz")).toBe("kra");
    expect(projectDropKind("hero.ase")).toBe("ase");
    expect(projectDropKind("hero.aseprite")).toBe("ase");
    expect(projectDropKind("art.clip")).toBe("clip");
    expect(projectDropKind("ART.CLIP")).toBe("clip");
    expect(projectDropKind("photo.png")).toBeNull();
    expect(projectDropKind("notes.txt")).toBeNull();
    expect(projectDropKind("noext")).toBeNull();
  });
});

describe("content drop classifiers", () => {
  it("accepts vector files", () => {
    expect(isVectorDropFile("icon.svg")).toBe(true);
    expect(isVectorDropFile("ICON.SVG")).toBe(true);
    expect(isVectorDropFile("archive.svgz")).toBe(true);
    expect(isVectorDropFile("photo.png")).toBe(false);
    expect(isVectorDropFile("model.glb")).toBe(false);
  });

  it("accepts rich-text files", () => {
    expect(isTextDropFile("page.html", "")).toBe(true);
    expect(isTextDropFile("PAGE.HTM", "")).toBe(true);
    expect(isTextDropFile("noext", "text/html")).toBe(true);
    expect(isTextDropFile("notes.txt", "text/plain")).toBe(false);
    expect(isTextDropFile("page.html.svg", "")).toBe(false);
  });

  it("accepts 3D model files the app can load", () => {
    for (const ext of ["glb", "gltf", "obj", "stl", "ply", "fbx", "dae", "3mf", "amf", "blend"]) {
      expect(isModel3dDropFile(`model.${ext}`)).toBe(true);
    }
    expect(isModel3dDropFile("MODEL.GLB")).toBe(true);
    expect(isModel3dDropFile("scene.txt")).toBe(false);
    expect(isModel3dDropFile("photo.png")).toBe(false);
  });
});
