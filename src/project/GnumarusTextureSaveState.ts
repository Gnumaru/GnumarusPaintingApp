import type { GnumarusStorageFormat } from "../settings/GnumarusStorageSettings";

/** Storage settings relevant to how project texture files are encoded. */
export interface GnumarusTextureStorageSignatureFields {
  format: GnumarusStorageFormat;
  lossless: boolean;
  quality: number;
  pngLevel: number;
  jxlEffort: number;
  avifSpeed: number;
  webpMethod: number;
  webpEffortLevel: number;
  webpNearLossless: number;
}

/**
 * Signature of the storage settings that affect encoded texture files for
 * the selected format. Unchanged textures may only skip re-encoding when
 * this signature matches the one used for their saved files.
 */
export function textureStorageSignature(settings: GnumarusTextureStorageSignatureFields): string {
  if (settings.format === "jpg") {
    return `jpg:${settings.quality}`;
  }
  if (settings.format === "png") {
    return `png:${settings.pngLevel}`;
  }
  const mode = settings.lossless ? "lossless" : "lossy";
  if (settings.format === "webp") {
    return `webp:${mode}:${settings.quality}:${settings.webpMethod}:${settings.webpEffortLevel}:${settings.webpNearLossless}`;
  }
  if (settings.format === "avif") {
    return `avif:${mode}:${settings.quality}:${settings.avifSpeed}`;
  }
  return `jxl:${mode}:${settings.quality}:${settings.jxlEffort}`;
}

/** Next free `tN` stem at or after `index + 1`, avoiding preserved stems. */
export function nextTextureStem(index: number, usedStems: ReadonlySet<string>): string {
  let number = index + 1;
  while (usedStems.has(`t${number}`)) {
    number += 1;
  }
  return `t${number}`;
}
