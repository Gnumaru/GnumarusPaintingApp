import { describe, expect, it } from "vitest";
import {
  GNUMARUS_HDRI_DEFAULT_TONE_MAPPING,
  decodeHdriImage,
  defaultHdriToneMapping,
  hdriPreviewSize,
  isHdriOperator,
  isHdriSignature,
  parseHdriExtension,
  parseHdriToneMapping,
  toneMapHdri,
} from "../src/hdri/GnumarusHdri";

function ascii(text: string): number[] {
  return Array.from(new TextEncoder().encode(text));
}

function hdrBytes(width: number, height: number, pixels: Array<[number, number, number, number]>): Uint8Array {
  const header = ascii(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${height} +X ${width}\n`);
  const out = new Uint8Array(header.length + pixels.length * 4);
  out.set(header);
  pixels.forEach((pixel, index) => out.set(pixel, header.length + index * 4));
  return out;
}

/** Minimal uncompressed float scanline OpenEXR (B/G/R channels, 2x2). */
function tinyExr(topRed: number, bottomBlue: number): Uint8Array {
  const parts: number[] = [];
  const u32 = (value: number): void => {
    parts.push(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff);
  };
  const i32 = (value: number): void => {
    u32(value >>> 0);
  };
  const f32 = (value: number): void => {
    const buffer = new ArrayBuffer(4);
    new DataView(buffer).setFloat32(0, value, true);
    parts.push(...new Uint8Array(buffer));
  };
  const attr = (name: string, type: string, data: number[]): void => {
    parts.push(...ascii(name), 0, ...ascii(type), 0);
    u32(data.length);
    parts.push(...data);
  };
  u32(20000630);
  u32(2);
  const channels: number[] = [];
  for (const name of ["B", "G", "R"]) {
    channels.push(...ascii(name), 0);
    // pixelType FLOAT=2, pLinear=0, reserved 3 bytes, xSampling=1, ySampling=1
    channels.push(2, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0);
  }
  channels.push(0);
  attr("channels", "chlist", channels);
  attr("compression", "compression", [0]);
  const box: number[] = [];
  const pushBox = (values: number[]): void => {
    for (const value of values) {
      box.push(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff);
    }
  };
  pushBox([0, 0, 1, 1]);
  attr("dataWindow", "box2i", box);
  const box2: number[] = [];
  for (const value of [0, 0, 1, 1]) {
    box2.push(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff);
  }
  attr("displayWindow", "box2i", box2);
  attr("lineOrder", "lineOrder", [0]);
  const one: number[] = [];
  const buffer = new ArrayBuffer(4);
  new DataView(buffer).setFloat32(0, 1, true);
  one.push(...new Uint8Array(buffer));
  attr("pixelAspectRatio", "float", one);
  const center: number[] = [];
  for (const value of [0, 0]) {
    const b = new ArrayBuffer(4);
    new DataView(b).setFloat32(0, value, true);
    center.push(...new Uint8Array(b));
  }
  attr("screenWindowCenter", "v2f", center);
  attr("screenWindowWidth", "float", one);
  parts.push(0);
  const dataStart = parts.length + 16;
  const rowSize = 2 * 3 * 4 + 8;
  const rows = [
    { y: 0, values: [0, 0, topRed] },
    { y: 1, values: [bottomBlue, 0, 0] },
  ];
  let offset = dataStart;
  for (const _row of rows) {
    u32(offset);
    u32(0);
    offset += rowSize;
  }
  for (const row of rows) {
    i32(row.y);
    i32(24);
    for (let channel = 0; channel < 3; channel += 1) {
      const value = row.values[channel] ?? 0;
      f32(value);
      f32(value);
    }
  }
  return new Uint8Array(parts);
}

describe("GnumarusHdri helpers", () => {
  it("parses extensions and validates raw signatures", () => {
    expect(parseHdriExtension("scene.HDR")).toBe("hdr");
    expect(parseHdriExtension("light.exr")).toBe("exr");
    expect(parseHdriExtension("light.png")).toBeNull();
    expect(parseHdriExtension("hdri")).toBeNull();
    expect(isHdriSignature(new Uint8Array([0x23, 0x3f]), "hdr")).toBe(true);
    expect(isHdriSignature(new Uint8Array([0x76, 0x2f, 0x31, 0x01]), "exr")).toBe(true);
    expect(isHdriSignature(new Uint8Array([0x76, 0x2f, 0x31, 0x01]), "hdr")).toBe(false);
    expect(isHdriSignature(new Uint8Array([1, 2, 3]), "exr")).toBe(false);
  });

  it("validates operators and parses/clamps tone mapping settings", () => {
    expect(isHdriOperator("reinhard")).toBe(true);
    expect(isHdriOperator("film")).toBe(false);
    expect(parseHdriToneMapping(null)).toEqual(GNUMARUS_HDRI_DEFAULT_TONE_MAPPING);
    expect(
      parseHdriToneMapping({
        operator: "aces",
        exposure: 99,
        gamma: -5,
        reinhardKey: 0.25,
        reinhardWhite: 12,
        logBase: "bad",
        maxLuminance: 100,
      }),
    ).toEqual({
      operator: "aces",
      exposure: 15,
      gamma: 0.05,
      reinhardKey: 0.25,
      reinhardWhite: 12,
      logBase: 2,
      maxLuminance: 100,
    });
    expect(defaultHdriToneMapping({ maxLuminance: 50, logAverageLuminance: 2 })).toMatchObject({
      operator: "linear",
      reinhardWhite: 50,
      maxLuminance: 50,
    });
  });

  it("bounds preview dimensions preserving aspect ratio", () => {
    expect(hdriPreviewSize(64, 32)).toEqual({ width: 64, height: 32 });
    expect(hdriPreviewSize(4096, 2048)).toEqual({ width: 1024, height: 512 });
    expect(hdriPreviewSize(2048, 4096)).toEqual({ width: 512, height: 1024 });
    expect(hdriPreviewSize(5000, 1)).toEqual({ width: 1024, height: 1 });
  });

  it("decodes Radiance HDR top-down into linear RGB", async () => {
    const bytes = hdrBytes(2, 2, [
      [128, 0, 0, 129],
      [128, 0, 0, 129],
      [0, 0, 128, 129],
      [0, 0, 128, 129],
    ]);
    const decoded = await decodeHdriImage(bytes, "hdr");
    expect(decoded.sourceWidth).toBe(2);
    expect(decoded.sourceHeight).toBe(2);
    expect(decoded.width).toBe(2);
    expect(decoded.height).toBe(2);
    expect(decoded.rgb[0]).toBeCloseTo(1, 2);
    expect(decoded.rgb[1]).toBe(0);
    expect(decoded.rgb[2]).toBe(0);
    expect(decoded.rgb[6]).toBe(0);
    expect(decoded.rgb[8]).toBeCloseTo(1, 2);
    expect(decoded.maxLuminance).toBeCloseTo(0.2126, 2);
  });

  it("decodes OpenEXR top-down and preserves high dynamic range", async () => {
    const bytes = tinyExr(10, 0.25);
    expect(isHdriSignature(bytes, "exr")).toBe(true);
    const decoded = await decodeHdriImage(bytes, "exr");
    expect(decoded.sourceWidth).toBe(2);
    expect(decoded.sourceHeight).toBe(2);
    expect(decoded.width).toBe(2);
    expect(decoded.height).toBe(2);
    expect(decoded.rgb[0]).toBeCloseTo(10, 4);
    expect(decoded.rgb[1]).toBeCloseTo(0, 4);
    expect(decoded.rgb[2]).toBeCloseTo(0, 4);
    expect(decoded.rgb[6]).toBeCloseTo(0, 4);
    expect(decoded.rgb[7]).toBeCloseTo(0, 4);
    expect(decoded.rgb[8]).toBeCloseTo(0.25, 4);
    expect(decoded.maxLuminance).toBeCloseTo(10 * 0.2126, 4);
  });

  it("rejects wrong or corrupt files", async () => {
    await expect(decodeHdriImage(new Uint8Array([1, 2, 3, 4]), "hdr")).rejects.toThrow();
    await expect(decodeHdriImage(new Uint8Array([0x23, 0x3f, 0x0a]), "hdr")).rejects.toThrow();
    await expect(decodeHdriImage(new Uint8Array([0x76, 0x2f, 0x31, 0x01, 0, 0, 0, 0]), "exr")).rejects.toThrow();
  });

  it("tone maps previews with every operator", async () => {
    const decoded = await decodeHdriImage(
      tinyExr(4, 0.5),
      "exr",
    );
    for (const operator of ["linear", "reinhard", "gamma", "logarithmic", "falsecolour", "aces"] as const) {
      const raster = toneMapHdri(decoded, { ...defaultHdriToneMapping(decoded), operator });
      expect(raster.width).toBe(2);
      expect(raster.height).toBe(2);
      expect(raster.buffer).toHaveLength(2 * 2 * 4);
      for (let index = 0; index < raster.buffer.length; index += 4) {
        expect(raster.buffer[index + 3]).toBe(255);
      }
    }
    const low = toneMapHdri(decoded, {
      ...GNUMARUS_HDRI_DEFAULT_TONE_MAPPING,
      operator: "linear",
      exposure: -5,
    });
    const high = toneMapHdri(decoded, {
      ...GNUMARUS_HDRI_DEFAULT_TONE_MAPPING,
      operator: "linear",
      exposure: -4,
    });
    expect(high.buffer[0]!).toBeGreaterThan(low.buffer[0]!);
    const black = toneMapHdri(
      {
        width: 1,
        height: 1,
        sourceWidth: 1,
        sourceHeight: 1,
        rgb: new Float32Array([0, 0, 0]),
        maxLuminance: 0,
        logAverageLuminance: 0,
      },
      { ...GNUMARUS_HDRI_DEFAULT_TONE_MAPPING, operator: "reinhard" },
    );
    expect(Array.from(black.buffer)).toEqual([0, 0, 0, 255]);
  });
});
