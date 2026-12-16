/**
 * Shared raster-image decoding for image imports, drag-and-drop, clipboard
 * paste and the image palette. PNG/APNG, JPEG/JFIF, GIF and BMP use the
 * browser decoder; AVIF and WebP use the browser decoder with fallback to
 * the bundled WASM codecs; JPEG XL always goes through the bundled libjxl
 * codec since browsers do not decode it portably.
 */
import { decodeAvifBytes } from "../export/GnumarusAvifExport";
import { decodeJxlBytes } from "../export/GnumarusJxlExport";
import { decodeWebpBytes } from "../export/GnumarusWebpExport";
import { isAvifBytes, isJxlBytes, isWebpBytes } from "./GnumarusFileSystem";

export interface GnumarusDecodedRasterImage {
  width: number;
  height: number;
  buffer: Uint8ClampedArray;
}

function decodeWithBrowser(bytes: Uint8Array): Promise<GnumarusDecodedRasterImage> {
  return createImageBitmap(new Blob([bytes as Uint8Array<ArrayBuffer>])).then((bitmap) => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d");
      if (context === null) {
        throw new Error("2D canvas is unavailable for image decoding.");
      }
      context.drawImage(bitmap, 0, 0);
      if (canvas.width < 1 || canvas.height < 1) {
        throw new Error("Decoded image is empty.");
      }
      const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
      return { width: canvas.width, height: canvas.height, buffer: imageData.data };
    } finally {
      bitmap.close();
    }
  });
}

/**
 * Decode raster image bytes to 8-bit RGBA. Uses the browser decoder for
 * natively supported formats and falls back to the bundled AVIF/WebP/JXL
 * WASM codecs when needed. Throws when no decoder accepts the bytes.
 */
export async function decodeRasterImageBytes(bytes: Uint8Array): Promise<GnumarusDecodedRasterImage> {
  if (isJxlBytes(bytes)) {
    return decodeJxlBytes(bytes);
  }
  try {
    return await decodeWithBrowser(bytes);
  } catch (error) {
    if (isAvifBytes(bytes)) {
      return decodeAvifBytes(bytes);
    }
    if (isWebpBytes(bytes)) {
      return decodeWebpBytes(bytes);
    }
    throw error;
  }
}
