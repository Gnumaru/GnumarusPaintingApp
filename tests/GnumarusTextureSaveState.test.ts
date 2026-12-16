import { describe, expect, it } from "vitest";
import {
  nextTextureStem,
  textureStorageSignature,
  type GnumarusTextureStorageSignatureFields,
} from "../src/project/GnumarusTextureSaveState";

const base: GnumarusTextureStorageSignatureFields = {
  format: "webp",
  lossless: true,
  quality: 95,
  pngLevel: 9,
  jxlEffort: 7,
  avifSpeed: 6,
  webpMethod: 4,
  webpEffortLevel: 6,
  webpNearLossless: 100,
};

describe("textureStorageSignature", () => {
  it("changes with the settings that affect the selected format", () => {
    expect(textureStorageSignature({ ...base, format: "png", pngLevel: 3 })).not.toBe(
      textureStorageSignature({ ...base, format: "png", pngLevel: 9 }),
    );
    expect(textureStorageSignature({ ...base, format: "jpg", quality: 80 })).not.toBe(
      textureStorageSignature({ ...base, format: "jpg", quality: 95 }),
    );
    expect(textureStorageSignature({ ...base, lossless: false })).not.toBe(textureStorageSignature(base));
    expect(textureStorageSignature({ ...base, quality: 80 })).not.toBe(textureStorageSignature(base));
    expect(textureStorageSignature({ ...base, webpMethod: 6 })).not.toBe(textureStorageSignature(base));
    expect(textureStorageSignature({ ...base, webpEffortLevel: 9 })).not.toBe(textureStorageSignature(base));
    expect(textureStorageSignature({ ...base, webpNearLossless: 50 })).not.toBe(textureStorageSignature(base));
    expect(textureStorageSignature({ ...base, format: "avif", avifSpeed: 1 })).not.toBe(
      textureStorageSignature({ ...base, format: "avif", avifSpeed: 6 }),
    );
    expect(textureStorageSignature({ ...base, format: "jxl", jxlEffort: 1 })).not.toBe(
      textureStorageSignature({ ...base, format: "jxl", jxlEffort: 7 }),
    );
  });

  it("ignores settings that do not affect the selected format", () => {
    expect(textureStorageSignature({ ...base, format: "png", jxlEffort: 1, avifSpeed: 0, webpMethod: 0 })).toBe(
      textureStorageSignature({ ...base, format: "png", jxlEffort: 10, avifSpeed: 10, webpMethod: 6 }),
    );
    expect(textureStorageSignature({ ...base, format: "jpg", pngLevel: 0, jxlEffort: 1 })).toBe(
      textureStorageSignature({ ...base, format: "jpg", pngLevel: 9, jxlEffort: 10 }),
    );
    expect(textureStorageSignature({ ...base, format: "webp", jxlEffort: 1, avifSpeed: 0 })).toBe(
      textureStorageSignature({ ...base, format: "webp", jxlEffort: 10, avifSpeed: 10 }),
    );
    expect(textureStorageSignature({ ...base, format: "avif", jxlEffort: 1, webpMethod: 0 })).toBe(
      textureStorageSignature({ ...base, format: "avif", jxlEffort: 10, webpMethod: 6 }),
    );
    expect(textureStorageSignature({ ...base, format: "jxl", pngLevel: 0, avifSpeed: 0 })).toBe(
      textureStorageSignature({ ...base, format: "jxl", pngLevel: 9, avifSpeed: 10 }),
    );
  });

  it("changes across formats", () => {
    const formats: GnumarusTextureStorageSignatureFields["format"][] = ["png", "jpg", "webp", "avif", "jxl"];
    const signatures = new Set(formats.map((format) => textureStorageSignature({ ...base, format })));
    expect(signatures.size).toBe(formats.length);
  });
});

describe("nextTextureStem", () => {
  it("allocates sequential stems and skips preserved ones", () => {
    expect(nextTextureStem(0, new Set())).toBe("t1");
    expect(nextTextureStem(1, new Set())).toBe("t2");
    expect(nextTextureStem(0, new Set(["t1"]))).toBe("t2");
    expect(nextTextureStem(1, new Set(["t1", "t2"]))).toBe("t3");
    expect(nextTextureStem(2, new Set(["t3", "t4"]))).toBe("t5");
  });
});
