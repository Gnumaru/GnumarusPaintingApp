/**
 * Loads and decodes the built-in paper background textures bundled with
 * the application (128x128 JPEG XL tiles). The decoded set is cached for
 * the session and shared by the canvas engine and the CPU compositor.
 */
import { decodeJxlBytes } from "../export/GnumarusJxlExport";
import type {
  GnumarusPaperTexture,
  GnumarusPaperTextureId,
  GnumarusPaperTextureSet,
} from "../settings/GnumarusPaperTexture";
import paperAUrl from "../assets/paper/PaperTextureA128q100.jxl?url";
import paperBUrl from "../assets/paper/PaperTextureB128q100.jxl?url";

async function loadOne(url: string): Promise<GnumarusPaperTexture> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`could not load paper texture (${response.status})`);
  }
  const decoded = await decodeJxlBytes(new Uint8Array(await response.arrayBuffer()));
  if (
    !Number.isInteger(decoded.width) ||
    !Number.isInteger(decoded.height) ||
    decoded.width < 1 ||
    decoded.height < 1 ||
    decoded.buffer.length !== decoded.width * decoded.height * 4
  ) {
    throw new Error("invalid paper texture size");
  }
  return {
    width: decoded.width,
    height: decoded.height,
    buffer: decoded.buffer,
  };
}

let cached: Promise<GnumarusPaperTextureSet> | null = null;

export function loadGnumarusPaperTextures(): Promise<GnumarusPaperTextureSet> {
  if (cached !== null) {
    return cached;
  }
  const urls: Record<GnumarusPaperTextureId, string> = {
    a: paperAUrl,
    b: paperBUrl,
  };
  const promise = Promise.all([loadOne(urls.a), loadOne(urls.b)]).then(([a, b]) => ({ a, b }));
  cached = promise.catch((error: unknown) => {
    cached = null;
    throw error;
  });
  return cached;
}
