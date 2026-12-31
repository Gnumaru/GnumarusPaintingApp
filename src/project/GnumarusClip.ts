/**
 * Clip Studio Paint (.clip) import.
 *
 * Clean-room reader implemented from format facts documented by the
 * format-analysis details and sample files (no code copied from any
 * third-party implementation). The container is a `CSFCHUNK` wrapper
 * holding `CHNKHead`, `CHNKExta` external payloads, an embedded SQLite 3
 * database (`CHNKSQLi`) and `CHNKFoot`. A small read-only SQLite page
 * reader is included so no extra dependency is needed.
 *
 * Imported: canvas size, raster/paper layers with their layer tree order
 * (folders are flattened), names, visibility, opacity, blend modes,
 * layer offsets and trimmed straight-alpha pixels decoded from the
 * 256x256 zlib tiles, plus animation timelines whose animation-folder
 * cels are selected by `cmt` timeline curves (`ImageCelName`). Static
 * layers are shared across frames.
 *
 * Ignored: vector, text, gradient/flat fill, filter/adjustment, 3D,
 * image-material, story, ruler and camera layers, masks, clipping,
 * layer colors/effects, non-color/gray offscreens, fractional transforms
 * of keyframed layers and unrelated metadata. Files with no importable
 * layers are rejected.
 */
import { unzlibSync } from "fflate";
import {
  clampFrameDurationSec,
  GNUMARUS_DEFAULT_FRAME_DURATION_SEC,
  type GnumarusTexturePixels,
} from "../animation/GnumarusAnimationModel";
import type {
  GnumarusChannelLock,
  GnumarusLayerBlendMode,
} from "../canvas/GnumarusPixelBuffer";
import {
  IDENTITY_LAYER_TRANSFORM,
  type GnumarusLayerTransform,
} from "../canvas/GnumarusViewportMath";

export class GnumarusClipError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GnumarusClipError";
  }
}

export interface GnumarusClipLayer {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  blend: GnumarusLayerBlendMode;
  lockedChannels: GnumarusChannelLock;
}

export interface GnumarusClipContent {
  id: string;
  name: string;
  textureId: string;
  transform: GnumarusLayerTransform;
}

export interface GnumarusClipCell {
  layer: string;
  frame: number;
  content: string;
}

export interface GnumarusClipFrameDuration {
  frame: number;
  duration: number;
}

export interface GnumarusClipDocument {
  width: number;
  height: number;
  layers: GnumarusClipLayer[];
  textures: GnumarusTexturePixels[];
  contents: GnumarusClipContent[];
  cells: GnumarusClipCell[];
  frames: number;
  defaultFrameDuration: number;
  frameDurations: GnumarusClipFrameDuration[];
}

const CLIP_MAX_DIMENSION = 4096;
const CLIP_MAX_LAYER_DIMENSION = 8192;
const CLIP_MAX_LAYERS = 4096;
const CLIP_MAX_FRAMES = 10000;
const CLIP_BLOCK_SIZE = 256;
const CLIP_TILE_COLOR_BYTES = 5 * CLIP_BLOCK_SIZE * CLIP_BLOCK_SIZE;
const CLIP_TILE_GRAY_BYTES = 2 * CLIP_BLOCK_SIZE * CLIP_BLOCK_SIZE;
const CLIP_MAX_CMT_BYTES = 64 << 20;
const CLIP_MAX_CMT_STRINGS = 100000;
const CLIP_MAX_CMT_NODES = 200000;
const CLIP_TEXT_DECODER = new TextDecoder("utf-8", { fatal: true });

function fail(message: string): never {
  throw new GnumarusClipError(`Clip Studio file: ${message}`);
}

function asciiAt(data: Uint8Array, offset: number, length: number): string {
  let text = "";
  for (let index = 0; index < length; index += 1) {
    text += String.fromCharCode(data[offset + index] ?? 0);
  }
  return text;
}

function readU16BE(data: Uint8Array, offset: number): number {
  return ((data[offset] ?? 0) << 8) | (data[offset + 1] ?? 0);
}

function readU16LE(data: Uint8Array, offset: number): number {
  return (data[offset] ?? 0) | ((data[offset + 1] ?? 0) << 8);
}

function readU32BE(data: Uint8Array, offset: number): number {
  return (
    ((data[offset] ?? 0) * 0x1000000) +
    (((data[offset + 1] ?? 0) << 16) | ((data[offset + 2] ?? 0) << 8) | (data[offset + 3] ?? 0))
  );
}

function readU32LE(data: Uint8Array, offset: number): number {
  return (
    (data[offset] ?? 0) +
    (data[offset + 1] ?? 0) * 0x100 +
    (data[offset + 2] ?? 0) * 0x10000 +
    (data[offset + 3] ?? 0) * 0x1000000
  );
}

function readU64BEAsNumber(data: Uint8Array, offset: number, what: string): number {
  const high = readU32BE(data, offset);
  const low = readU32BE(data, offset + 4);
  if (high > 0x1fffff) {
    fail(`invalid ${what}`);
  }
  const value = high * 0x100000000 + low;
  if (!Number.isSafeInteger(value) || value < 0) {
    fail(`invalid ${what}`);
  }
  return value;
}

function decodeUtf16BE(slice: Uint8Array, what: string): string {
  if (slice.length % 2 !== 0) {
    fail(`invalid ${what}`);
  }
  let text = "";
  for (let index = 0; index < slice.length; index += 2) {
    const code = ((slice[index] ?? 0) << 8) | (slice[index + 1] ?? 0);
    if (code >= 0xd800 && code <= 0xdbff) {
      if (index + 3 >= slice.length) {
        fail(`invalid ${what}`);
      }
      const low = ((slice[index + 2] ?? 0) << 8) | (slice[index + 3] ?? 0);
      if (low < 0xdc00 || low > 0xdfff) {
        fail(`invalid ${what}`);
      }
      text += String.fromCharCode(code, low);
      index += 2;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      fail(`invalid ${what}`);
    } else {
      text += String.fromCharCode(code);
    }
  }
  return text;
}

function normalizeUuid(text: string): string {
  return text.replace(/-/g, "").toLowerCase();
}

/** True when the bytes start with the Clip Studio `CSFCHUNK` signature. */
export function isClipFile(bytes: Uint8Array): boolean {
  if (bytes.length < 24) {
    return false;
  }
  return asciiAt(bytes, 0, 8) === "CSFCHUNK";
}

interface ClipExternalChunk {
  offset: number;
  length: number;
}

interface ClipContainer {
  sqlite: Uint8Array;
  external: Map<string, ClipExternalChunk>;
}

function parseClipContainer(bytes: Uint8Array): ClipContainer {
  if (bytes.length < 24 || asciiAt(bytes, 0, 8) !== "CSFCHUNK") {
    fail("not a Clip Studio (.clip) file");
  }
  const declaredSize = readU64BEAsNumber(bytes, 8, "file size");
  if (declaredSize !== bytes.length) {
    fail("file size does not match its header");
  }
  const firstChunk = readU64BEAsNumber(bytes, 16, "first chunk position");
  if (firstChunk < 24 || firstChunk > bytes.length) {
    fail("invalid first chunk position");
  }
  let position = firstChunk;
  let sqlite: Uint8Array | null = null;
  const external = new Map<string, ClipExternalChunk>();
  let sawFoot = false;
  while (position < bytes.length) {
    if (position + 16 > bytes.length) {
      fail("truncated chunk header");
    }
    const tag = asciiAt(bytes, position, 8);
    const size = readU64BEAsNumber(bytes, position + 8, `${tag} size`);
    const bodyStart = position + 16;
    if (bodyStart + size > bytes.length) {
      fail(`truncated ${tag} chunk`);
    }
    position = bodyStart + size;
    if (tag === "CHNKHead") {
      if (size < 40) {
        fail("truncated CHNKHead chunk");
      }
      // 256, SQLite chunk position, GUID length 16, GUID bytes.
      if (readU64BEAsNumber(bytes, bodyStart, "head format") !== 256) {
        fail("unsupported CHNKHead format");
      }
      if (readU64BEAsNumber(bytes, bodyStart + 16, "head GUID length") !== 16) {
        fail("invalid CHNKHead GUID length");
      }
    } else if (tag === "CHNKExta") {
      if (size < 56) {
        fail("truncated CHNKExta chunk");
      }
      const idLength = readU64BEAsNumber(bytes, bodyStart, "external ID length");
      if (idLength !== 40 || 16 + idLength > size) {
        fail("invalid external ID length");
      }
      const id = asciiAt(bytes, bodyStart + 8, 40);
      const payloadLength = readU64BEAsNumber(bytes, bodyStart + 8 + idLength, "external body size");
      const payloadStart = bodyStart + 16 + idLength;
      if (payloadLength > bytes.length - payloadStart || payloadStart + payloadLength > bodyStart + size) {
        fail(`truncated external chunk ${id}`);
      }
      external.set(id, { offset: payloadStart, length: payloadLength });
    } else if (tag === "CHNKSQLi") {
      sqlite = bytes.subarray(bodyStart, bodyStart + size);
    } else if (tag === "CHNKFoot") {
      if (size !== 0) {
        fail("invalid CHNKFoot chunk");
      }
      sawFoot = true;
    } else {
      fail(`unknown chunk ${JSON.stringify(tag)}`);
    }
  }
  if (!sawFoot) {
    // Tolerate a trailing chunk without a footer, but nothing else.
  }
  if (sqlite === null || sqlite.length < 100) {
    fail("missing embedded SQLite database");
  }
  return { sqlite, external };
}

// ---------------------------------------------------------------------------
// Minimal read-only SQLite 3 reader
// ---------------------------------------------------------------------------

type ClipSqlValue = null | number | string | Uint8Array;
type ClipSqlRow = Record<string, ClipSqlValue>;

interface ClipSqlTable {
  name: string;
  rootPage: number;
  columns: string[];
}

class ClipSqliteReader {
  private readonly pageSize: number;
  private readonly reserved: number;
  private readonly usableSize: number;
  private readonly pageCount: number;
  private readonly textEncoding: number;
  private readonly tables = new Map<string, ClipSqlTable>();
  private readonly cache = new Map<string, ClipSqlRow[]>();

  constructor(private readonly data: Uint8Array) {
    if (data.length < 100 || asciiAt(data, 0, 16) !== "SQLite format 3\0") {
      fail("invalid embedded SQLite database");
    }
    const rawPageSize = readU16BE(data, 16);
    this.pageSize = rawPageSize === 1 ? 65536 : rawPageSize;
    if (this.pageSize < 512 || this.pageSize > 65536 || this.pageSize % 8 !== 0) {
      fail("invalid SQLite page size");
    }
    this.reserved = data[20] ?? 0;
    this.usableSize = this.pageSize - this.reserved;
    if (this.usableSize < 480) {
      fail("invalid SQLite usable page size");
    }
    const headerPages = readU32BE(data, 28);
    const actualPages = Math.floor(data.length / this.pageSize);
    this.pageCount = headerPages === 0 ? actualPages : Math.min(headerPages, actualPages);
    if (this.pageCount < 1 || this.pageCount * this.pageSize > data.length) {
      fail("truncated SQLite database");
    }
    this.textEncoding = readU32BE(data, 56);
    this.readSchema();
  }

  private pageOffset(pageNumber: number): number {
    if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > this.pageCount) {
      fail("SQLite page reference out of range");
    }
    return (pageNumber - 1) * this.pageSize;
  }

  private varint(offset: number, limit: number): { value: number; next: number } {
    let value = 0;
    for (let index = 0; index < 9; index += 1) {
      if (offset + index >= limit) {
        fail("truncated SQLite varint");
      }
      const byte = this.data[offset + index] ?? 0;
      if (index === 8) {
        value = value * 256 + byte;
        return { value, next: offset + 9 };
      }
      value = value * 128 + (byte & 0x7f);
      if ((byte & 0x80) === 0) {
        return { value, next: offset + index + 1 };
      }
    }
    fail("invalid SQLite varint");
  }

  private decodeSqlText(bytes: Uint8Array): string {
    try {
      if (this.textEncoding === 2) {
        return new TextDecoder("utf-16le").decode(bytes);
      }
      if (this.textEncoding === 3) {
        return new TextDecoder("utf-16be").decode(bytes);
      }
      return CLIP_TEXT_DECODER.decode(bytes);
    } catch {
      fail("invalid SQLite text");
    }
  }

  private decodeRecord(payload: Uint8Array): ClipSqlValue[] {
    if (payload.length === 0) {
      return [];
    }
    const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
    const readVar = (start: number): { value: number; next: number } => {
      let value = 0;
      for (let index = 0; index < 9; index += 1) {
        if (start + index >= payload.length) {
          fail("truncated SQLite record header");
        }
        const byte = payload[start + index] ?? 0;
        if (index === 8) {
          return { value: value * 256 + byte, next: start + 9 };
        }
        value = value * 128 + (byte & 0x7f);
        if ((byte & 0x80) === 0) {
          return { value, next: start + index + 1 };
        }
      }
      fail("invalid SQLite record header");
    };
    const header = readVar(0);
    const headerSize = header.value;
    if (headerSize < 1 || headerSize > payload.length) {
      fail("invalid SQLite record header size");
    }
    const serials: number[] = [];
    let cursor = header.next;
    while (cursor < headerSize) {
      const serial = readVar(cursor);
      serials.push(serial.value);
      cursor = serial.next;
    }
    if (cursor !== headerSize) {
      fail("invalid SQLite record header");
    }
    const values: ClipSqlValue[] = [];
    let body = headerSize;
    for (const serial of serials) {
      let result: { value: ClipSqlValue; next: number };
      const kind = serial;
      if (kind === 0) {
        result = { value: null, next: body };
      } else if (kind >= 1 && kind <= 6) {
        const count = [0, 1, 2, 3, 4, 6, 8][kind] ?? 1;
        if (body + count > payload.length) {
          fail("truncated SQLite integer");
        }
        const dv = new DataView(payload.buffer, payload.byteOffset + body, count);
        let value: number;
        if (count === 1) value = dv.getInt8(0);
        else if (count === 2) value = dv.getInt16(0, false);
        else if (count === 3) {
          const raw = (dv.getUint8(0) << 16) | (dv.getUint8(1) << 8) | dv.getUint8(2);
          value = (raw & 0x800000) !== 0 ? raw - 0x1000000 : raw;
        } else if (count === 4) value = dv.getInt32(0, false);
        else if (count === 6) {
          value = dv.getInt16(0, false) * 0x100000000 + dv.getUint32(2, false);
        } else {
          value = dv.getInt32(0, false) * 0x100000000 + dv.getUint32(4, false);
        }
        result = { value, next: body + count };
      } else if (kind === 7) {
        if (body + 8 > payload.length) {
          fail("truncated SQLite float");
        }
        result = { value: view.getFloat64(body, false), next: body + 8 };
      } else if (kind === 8) {
        result = { value: 0, next: body };
      } else if (kind === 9) {
        result = { value: 1, next: body };
      } else if (kind >= 12) {
        const odd = kind % 2 === 1;
        const length = (kind - (odd ? 13 : 12)) / 2;
        if (length < 0 || body + length > payload.length) {
          fail("truncated SQLite value");
        }
        const slice = payload.subarray(body, body + length);
        result = { value: odd ? this.decodeSqlText(slice) : slice.slice(), next: body + length };
      } else {
        fail(`unsupported SQLite serial type ${kind}`);
      }
      values.push(result.value);
      body = result.next;
    }
    return values;
  }

  private leafCellPayload(cellStart: number): Uint8Array {
    const pageBase = Math.floor(cellStart / this.pageSize) * this.pageSize;
    const pageEnd = Math.min(pageBase + this.pageSize, this.data.length);
    let cursor = cellStart;
    const sizeVar = this.varint(cursor, pageEnd);
    const payloadSize = sizeVar.value;
    if (!Number.isSafeInteger(payloadSize) || payloadSize < 0) {
      fail("invalid SQLite payload size");
    }
    cursor = sizeVar.next;
    const rowid = this.varint(cursor, pageEnd);
    cursor = rowid.next;
    const maxLocal = this.usableSize - 35;
    let local = payloadSize;
    if (payloadSize > maxLocal) {
      const minLocal = Math.floor(((this.usableSize - 12) * 32) / 255) - 23;
      const k = minLocal + ((payloadSize - minLocal) % (this.usableSize - 4));
      local = k <= maxLocal ? k : minLocal;
    }
    if (local < 0 || cursor + local > pageEnd) {
      fail("invalid SQLite cell payload");
    }
    if (payloadSize === local) {
      return this.data.subarray(cursor, cursor + payloadSize);
    }
    const payload = new Uint8Array(payloadSize);
    payload.set(this.data.subarray(cursor, cursor + local), 0);
    let copied = local;
    if (cursor + local + 4 > pageEnd) {
      fail("truncated SQLite overflow pointer");
    }
    let overflowPage = readU32BE(this.data, cursor + local);
    let guard = 0;
    while (copied < payloadSize) {
      guard += 1;
      if (guard > this.pageCount + 1 || overflowPage === 0) {
        fail("invalid SQLite overflow chain");
      }
      const overflowOffset = this.pageOffset(overflowPage);
      const nextPage = readU32BE(this.data, overflowOffset);
      const chunk = Math.min(this.usableSize - 4, payloadSize - copied);
      payload.set(this.data.subarray(overflowOffset + 4, overflowOffset + 4 + chunk), copied);
      copied += chunk;
      overflowPage = nextPage;
    }
    return payload;
  }

  private collectRawRows(rootPage: number): ClipSqlValue[][] {
    const rows: ClipSqlValue[][] = [];
    const stack: number[] = [rootPage];
    const visited = new Set<number>();
    while (stack.length > 0) {
      const pageNumber = stack.pop() ?? 0;
      if (visited.has(pageNumber)) {
        fail("cycle in SQLite b-tree");
      }
      visited.add(pageNumber);
      if (visited.size > this.pageCount) {
        fail("too many SQLite pages");
      }
      const pageBase = this.pageOffset(pageNumber);
      const header = pageBase + (pageNumber === 1 ? 100 : 0);
      if (header + 8 > pageBase + this.pageSize || header + 8 > this.data.length) {
        fail("truncated SQLite page header");
      }
      const type = this.data[header] ?? 0;
      const cellCount = readU16BE(this.data, header + 3);
      if (type === 0x0d) {
        const ptrStart = header + 8;
        if (ptrStart + cellCount * 2 > pageBase + this.pageSize) {
          fail("truncated SQLite cell pointer array");
        }
        for (let index = 0; index < cellCount; index += 1) {
          const cellPointer = readU16BE(this.data, ptrStart + index * 2);
          const cellStart = pageBase + cellPointer;
          if (cellStart >= pageBase + this.pageSize || cellStart < pageBase) {
            fail("invalid SQLite cell pointer");
          }
          rows.push(this.decodeRecord(this.leafCellPayload(cellStart)));
        }
      } else if (type === 0x05) {
        const rightChild = readU32BE(this.data, header + 8);
        const ptrStart = header + 12;
        if (ptrStart + cellCount * 2 > pageBase + this.pageSize) {
          fail("truncated SQLite cell pointer array");
        }
        for (let index = 0; index < cellCount; index += 1) {
          const cellPointer = readU16BE(this.data, ptrStart + index * 2);
          const cellStart = pageBase + cellPointer;
          if (cellStart + 4 > pageBase + this.pageSize) {
            fail("invalid SQLite interior cell");
          }
          stack.push(readU32BE(this.data, cellStart));
        }
        stack.push(rightChild);
      } else {
        fail(`unsupported SQLite page type ${type}`);
      }
    }
    return rows;
  }

  private readSchema(): void {
    const raw = this.collectRawRows(1);
    for (const row of raw) {
      const type = row[0];
      const name = row[1];
      const rootPage = row[3];
      const sql = row[4];
      if (type !== "table" || typeof name !== "string" || typeof sql !== "string" || typeof rootPage !== "number") {
        continue;
      }
      const columns = parseCreateTableColumns(sql);
      this.tables.set(name.toLowerCase(), { name, rootPage, columns });
    }
  }

  rows(tableName: string): ClipSqlRow[] {
    const key = tableName.toLowerCase();
    const cached = this.cache.get(key);
    if (cached !== undefined) {
      return cached;
    }
    const table = this.tables.get(key);
    if (table === undefined || table.rootPage <= 0 || table.columns.length === 0) {
      this.cache.set(key, []);
      return [];
    }
    const result: ClipSqlRow[] = [];
    for (const values of this.collectRawRows(table.rootPage)) {
      const row: ClipSqlRow = {};
      for (let index = 0; index < table.columns.length; index += 1) {
        row[table.columns[index] ?? `c${index}`] = values[index] ?? null;
      }
      result.push(row);
    }
    this.cache.set(key, result);
    return result;
  }
}

function parseCreateTableColumns(sql: string): string[] {
  const open = sql.indexOf("(");
  if (open < 0) {
    return [];
  }
  let depth = 0;
  let quote = "";
  let start = open + 1;
  const pieces: string[] = [];
  for (let index = open; index < sql.length; index += 1) {
    const ch = sql[index] ?? "";
    if (quote !== "") {
      if (ch === quote) {
        if (quote === "'" && sql[index + 1] === "'") {
          index += 1;
        } else if (quote === '"' && sql[index + 1] === '"') {
          index += 1;
        } else {
          quote = "";
        }
      }
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch;
    } else if (ch === "[") {
      quote = "]";
    } else if (ch === "(") {
      depth += 1;
    } else if (ch === ")") {
      depth -= 1;
      if (depth === 0) {
        pieces.push(sql.slice(start, index));
        break;
      }
    } else if (ch === "," && depth === 1) {
      pieces.push(sql.slice(start, index));
      start = index + 1;
    }
  }
  const columns: string[] = [];
  for (const piece of pieces) {
    const text = piece.trim();
    if (text === "") {
      continue;
    }
    if (/^(constraint|primary|unique|check|foreign)\b/i.test(text)) {
      continue;
    }
    let name = "";
    const first = text[0] ?? "";
    if (first === '"' || first === "`") {
      const end = text.indexOf(first, 1);
      name = end > 0 ? text.slice(1, end) : text.slice(1);
    } else if (first === "[") {
      const end = text.indexOf("]", 1);
      name = end > 0 ? text.slice(1, end) : text.slice(1);
    } else {
      const match = /^[A-Za-z_][A-Za-z0-9_$]*/.exec(text);
      name = match?.[0] ?? "";
    }
    if (name !== "") {
      columns.push(name.toLowerCase());
    }
  }
  return columns;
}

function sqlNumber(row: ClipSqlRow, column: string): number | undefined {
  const value = row[column.toLowerCase()];
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && /^-?\d+(?:\.\d+)?$/.test(value)) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

function sqlInteger(row: ClipSqlRow, column: string, fallback = 0): number {
  const value = sqlNumber(row, column);
  return value === undefined ? fallback : Math.trunc(value);
}

function sqlText(row: ClipSqlRow, column: string): string | undefined {
  const value = row[column.toLowerCase()];
  if (typeof value === "string") {
    return value;
  }
  if (value instanceof Uint8Array) {
    try {
      return CLIP_TEXT_DECODER.decode(value);
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function sqlBytes(row: ClipSqlRow, column: string): Uint8Array | undefined {
  const value = row[column.toLowerCase()];
  if (value instanceof Uint8Array) {
    return value;
  }
  if (typeof value === "string") {
    const out = new Uint8Array(value.length);
    for (let index = 0; index < value.length; index += 1) {
      out[index] = value.charCodeAt(index) & 0x7f;
    }
    return out;
  }
  return undefined;
}

function sqlIdText(row: ClipSqlRow, column: string): string | undefined {
  const value = row[column.toLowerCase()];
  if (typeof value === "string") {
    return value;
  }
  if (value instanceof Uint8Array) {
    let text = "";
    for (const byte of value) {
      if (byte < 0x20 || byte > 0x7e) {
        return undefined;
      }
      text += String.fromCharCode(byte);
    }
    return text;
  }
  return undefined;
}

function sqlIsNotNull(row: ClipSqlRow, column: string): boolean {
  const value = row[column.toLowerCase()];
  return value !== undefined && value !== null;
}

// ---------------------------------------------------------------------------
// Container payload helpers
// ---------------------------------------------------------------------------

function inflateClipZlib(compressed: Uint8Array, what: string): Uint8Array {
  try {
    return unzlibSync(compressed);
  } catch {
    fail(`invalid zlib data in ${what}`);
  }
}

function readExternalMixerZlib(payload: Uint8Array, what: string): Uint8Array {
  if (payload.length < 6) {
    fail(`truncated ${what}`);
  }
  const compressedLength = readU32LE(payload, 0);
  if (compressedLength > payload.length - 4) {
    fail(`truncated ${what}`);
  }
  const inflated = inflateClipZlib(payload.subarray(4, 4 + compressedLength), what);
  if (inflated.length > CLIP_MAX_CMT_BYTES) {
    fail(`${what} is too large`);
  }
  return inflated;
}

interface ClipBlockRef {
  data: Uint8Array;
}

function parseClipBlockContainer(
  containerBytes: Uint8Array,
  payloadOffset: number,
  payloadLength: number,
  gridCount: number,
): Array<ClipBlockRef | null> {
  const blocks: Array<ClipBlockRef | null> = [];
  const beginLabel = "BlockDataBeginChunk";
  let position = 0;
  while (position + 4 <= payloadLength && blocks.length < gridCount) {
    const recordLength = readU32BE(containerBytes, payloadOffset + position);
    if (recordLength < 104 || position + recordLength > payloadLength) {
      fail("invalid raster block record");
    }
    const labelLength = readU32BE(containerBytes, payloadOffset + position + 4);
    if (labelLength !== 19) {
      fail("invalid raster block label");
    }
    const label = decodeUtf16BE(
      containerBytes.subarray(payloadOffset + position + 8, payloadOffset + position + 8 + labelLength * 2),
      "raster block label",
    );
    if (label !== beginLabel) {
      fail("invalid raster block label");
    }
    const hasData = readU32BE(containerBytes, payloadOffset + position + 62);
    if (hasData === 0) {
      blocks.push(null);
    } else if (hasData === 1) {
      if (recordLength < 112) {
        fail("truncated raster block data");
      }
      const innerLength = readU32LE(containerBytes, payloadOffset + position + 70);
      if (innerLength !== recordLength - 112) {
        fail("invalid raster block data length");
      }
      blocks.push({
        data: containerBytes.subarray(payloadOffset + position + 74, payloadOffset + position + 74 + innerLength),
      });
    } else {
      fail("invalid raster block data flag");
    }
    position += recordLength;
  }
  while (blocks.length < gridCount) {
    blocks.push(null);
  }
  return blocks;
}

interface ClipOffscreenDistance {
  width: number;
  height: number;
  gridWidth: number;
  gridHeight: number;
  channelOrder: number;
  channelBytes: number;
  firstChannels: number;
  secondChannels: number;
  defaultFill: boolean;
}

function parseOffscreenAttribute(attribute: Uint8Array): ClipOffscreenDistance {
  let cursor = 0;
  const requireBytes = (count: number, what: string): void => {
    if (cursor + count > attribute.length) {
      fail(`truncated offscreen ${what}`);
    }
  };
  const readU32 = (what: string): number => {
    requireBytes(4, what);
    const value = readU32BE(attribute, cursor);
    cursor += 4;
    return value;
  };
  const readLabel = (expected: string): void => {
    const chars = readU32("offscreen section label length");
    if (chars > 1024) {
      fail("invalid offscreen section label");
    }
    requireBytes(chars * 2, "offscreen section label");
    const label = decodeUtf16BE(attribute.subarray(cursor, cursor + chars * 2), "offscreen section label");
    cursor += chars * 2;
    if (label !== expected) {
      fail(`unexpected offscreen section ${JSON.stringify(label)}`);
    }
  };
  const headerLength = readU32("offscreen header length");
  const parameterLength = readU32("offscreen parameter length");
  const initColorLength = readU32("offscreen init color length");
  const blockSizeLength = readU32("offscreen block size length");
  if (headerLength !== 16) {
    fail("unsupported offscreen header");
  }
  const parameterStart = cursor;
  readLabel("Parameter");
  const width = readU32("offscreen width");
  const height = readU32("offscreen height");
  const gridWidth = readU32("offscreen grid width");
  const gridHeight = readU32("offscreen grid height");
  const parameters: number[] = [];
  for (let index = 0; index < 16; index += 1) {
    parameters.push(readU32("offscreen parameter"));
  }
  if (cursor > parameterStart + parameterLength) {
    fail("offscreen parameter section overrun");
  }
  cursor = parameterStart + parameterLength;
  const initStart = cursor;
  readLabel("InitColor");
  const initValues: number[] = [];
  const initWords = Math.floor((initColorLength - (cursor - initStart)) / 4);
  if (initWords < 5) {
    fail("truncated offscreen init color section");
  }
  for (let index = 0; index < initWords; index += 1) {
    initValues.push(readU32("offscreen init color"));
  }
  const defaultFill = (initValues[1] ?? 0) !== 0;
  cursor = initStart + initColorLength;
  if (cursor + blockSizeLength > attribute.length) {
    fail("invalid offscreen block size section");
  }
  if (width < 1 || height < 1 || width > CLIP_MAX_LAYER_DIMENSION || height > CLIP_MAX_LAYER_DIMENSION) {
    fail("invalid offscreen dimensions");
  }
  if (gridWidth < 1 || gridHeight < 1 || gridWidth > 256 || gridHeight > 256) {
    fail("invalid offscreen block grid");
  }
  return {
    width,
    height,
    gridWidth,
    gridHeight,
    channelOrder: parameters[0] ?? 0,
    firstChannels: parameters[1] ?? 0,
    secondChannels: parameters[2] ?? 0,
    channelBytes: parameters[3] ?? 0,
    defaultFill,
  };
}

interface ClipDecodedRaster {
  width: number;
  height: number;
  buffer: Uint8ClampedArray;
  canvasX: number;
  canvasY: number;
}

function decodeClipRaster(
  offscreen: ClipOffscreenDistance,
  blocks: Array<ClipBlockRef | null>,
  layerOffsetX: number,
  layerOffsetY: number,
  renderOffsetX: number,
  renderOffsetY: number,
): ClipDecodedRaster | null {
  const { width, height, gridWidth, gridHeight } = offscreen;
  if (gridWidth * gridHeight !== blocks.length) {
    fail("raster block grid size mismatch");
  }
  const colorPacking = offscreen.channelOrder === 33 && offscreen.firstChannels === 1 && offscreen.secondChannels === 4;
  const grayPacking = offscreen.channelOrder === 17 && offscreen.firstChannels === 1 && offscreen.secondChannels === 1;
  if (!colorPacking && !grayPacking) {
    // Unsupported pixel packing (monochrome, alpha-only mask, etc.).
    return null;
  }
  const expectedTileBytes = colorPacking ? CLIP_TILE_COLOR_BYTES : CLIP_TILE_GRAY_BYTES;
  interface DecodedBlock {
    x: number;
    y: number;
    width: number;
    height: number;
    rgba: Uint8ClampedArray;
  }
  const decodedBlocks: DecodedBlock[] = [];
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let gridY = 0; gridY < gridHeight; gridY += 1) {
    for (let gridX = 0; gridX < gridWidth; gridX += 1) {
      const block = blocks[gridY * gridWidth + gridX] ?? null;
      if (block === null) {
        continue;
      }
      const inflated = inflateClipZlib(block.data, "raster tile");
      if (inflated.length !== expectedTileBytes) {
        fail("invalid decompressed raster tile size");
      }
      const blockOriginX = gridX * CLIP_BLOCK_SIZE;
      const blockOriginY = gridY * CLIP_BLOCK_SIZE;
      const blockWidth = Math.min(CLIP_BLOCK_SIZE, width - blockOriginX);
      const blockHeight = Math.min(CLIP_BLOCK_SIZE, height - blockOriginY);
      if (blockWidth <= 0 || blockHeight <= 0) {
        continue;
      }
      const rgba = new Uint8ClampedArray(blockWidth * blockHeight * 4);
      let any = false;
      let localMinX = blockWidth;
      let localMinY = blockHeight;
      let localMaxX = -1;
      let localMaxY = -1;
      const alphaOffset = 0;
      if (colorPacking) {
        const colorBase = CLIP_BLOCK_SIZE * CLIP_BLOCK_SIZE;
        for (let y = 0; y < blockHeight; y += 1) {
          const srcAlphaRow = alphaOffset + y * CLIP_BLOCK_SIZE;
          const srcColorRow = colorBase + y * CLIP_BLOCK_SIZE * 4;
          const dstRow = y * blockWidth * 4;
          for (let x = 0; x < blockWidth; x += 1) {
            const alpha = inflated[srcAlphaRow + x] ?? 0;
            const src = srcColorRow + x * 4;
            const dst = dstRow + x * 4;
            rgba[dst] = inflated[src + 2] ?? 0;
            rgba[dst + 1] = inflated[src + 1] ?? 0;
            rgba[dst + 2] = inflated[src] ?? 0;
            rgba[dst + 3] = alpha;
            if (alpha !== 0) {
              any = true;
              if (x < localMinX) localMinX = x;
              if (x > localMaxX) localMaxX = x;
              if (y < localMinY) localMinY = y;
              if (y > localMaxY) localMaxY = y;
            }
          }
        }
      } else {
        const grayBase = CLIP_BLOCK_SIZE * CLIP_BLOCK_SIZE;
        for (let y = 0; y < blockHeight; y += 1) {
          const srcAlphaRow = y * CLIP_BLOCK_SIZE;
          const srcGrayRow = grayBase + y * CLIP_BLOCK_SIZE;
          const dstRow = y * blockWidth * 4;
          for (let x = 0; x < blockWidth; x += 1) {
            const alpha = inflated[srcAlphaRow + x] ?? 0;
            const gray = inflated[srcGrayRow + x] ?? 0;
            const dst = dstRow + x * 4;
            rgba[dst] = gray;
            rgba[dst + 1] = gray;
            rgba[dst + 2] = gray;
            rgba[dst + 3] = alpha;
            if (alpha !== 0) {
              any = true;
              if (x < localMinX) localMinX = x;
              if (x > localMaxX) localMaxX = x;
              if (y < localMinY) localMinY = y;
              if (y > localMaxY) localMaxY = y;
            }
          }
        }
      }
      if (!any && !offscreen.defaultFill) {
        continue;
      }
      decodedBlocks.push({ x: blockOriginX, y: blockOriginY, width: blockWidth, height: blockHeight, rgba });
      if (any) {
        minX = Math.min(minX, blockOriginX + localMinX);
        minY = Math.min(minY, blockOriginY + localMinY);
        maxX = Math.max(maxX, blockOriginX + localMaxX);
        maxY = Math.max(maxY, blockOriginY + localMaxY);
      }
    }
  }
  const baseCanvasX = layerOffsetX + renderOffsetX;
  const baseCanvasY = layerOffsetY + renderOffsetY;
  if (offscreen.defaultFill) {
    const buffer = new Uint8ClampedArray(width * height * 4);
    buffer.fill(255);
    for (const block of decodedBlocks) {
      for (let y = 0; y < block.height; y += 1) {
        const src = y * block.width * 4;
        const dst = ((block.y + y) * width + block.x) * 4;
        buffer.set(block.rgba.subarray(src, src + block.width * 4), dst);
      }
    }
    return { width, height, buffer, canvasX: baseCanvasX, canvasY: baseCanvasY };
  }
  if (decodedBlocks.length === 0 || maxX < minX || maxY < minY) {
    return null;
  }
  const outWidth = maxX - minX + 1;
  const outHeight = maxY - minY + 1;
  const buffer = new Uint8ClampedArray(outWidth * outHeight * 4);
  for (const block of decodedBlocks) {
    for (let y = 0; y < block.height; y += 1) {
      const globalY = block.y + y;
      if (globalY < minY || globalY > maxY) {
        continue;
      }
      for (let x = 0; x < block.width; x += 1) {
        const globalX = block.x + x;
        if (globalX < minX || globalX > maxX) {
          continue;
        }
        const src = (y * block.width + x) * 4;
        if ((block.rgba[src + 3] ?? 0) === 0) {
          continue;
        }
        const dst = ((globalY - minY) * outWidth + (globalX - minX)) * 4;
        buffer[dst] = block.rgba[src] ?? 0;
        buffer[dst + 1] = block.rgba[src + 1] ?? 0;
        buffer[dst + 2] = block.rgba[src + 2] ?? 0;
        buffer[dst + 3] = block.rgba[src + 3] ?? 0;
      }
    }
  }
  return {
    width: outWidth,
    height: outHeight,
    buffer,
    canvasX: baseCanvasX + minX,
    canvasY: baseCanvasY + minY,
  };
}

// ---------------------------------------------------------------------------
// CMT ("cmt 0100binc") animation mixer reader
// ---------------------------------------------------------------------------

type ClipCmtValue = null | number | string | number[] | string[];

interface ClipCmtNode {
  name: string;
  type: string;
  value: ClipCmtValue;
  attrs: Record<string, string>;
  children: ClipCmtNode[];
}

function parseCmtDocument(decoded: Uint8Array): ClipCmtNode {
  if (decoded.length < 20 || asciiAt(decoded, 0, 4) !== "cmt ") {
    fail("invalid animation mixer header");
  }
  const version = asciiAt(decoded, 4, 4);
  if (version !== "0100" || asciiAt(decoded, 8, 4) !== "binc") {
    fail("unsupported animation mixer encoding");
  }
  let cursor = 16;
  const need = (count: number, what: string): void => {
    if (!Number.isSafeInteger(count) || count < 0 || cursor + count > decoded.length) {
      fail(`truncated animation mixer ${what}`);
    }
  };
  const readU8 = (): number => {
    need(1, "byte");
    const value = decoded[cursor] ?? 0;
    cursor += 1;
    return value;
  };
  const readU32 = (): number => {
    need(4, "word");
    const value = readU32LE(decoded, cursor);
    cursor += 4;
    return value;
  };
  const readF32 = (): number => {
    need(4, "float");
    const view = new DataView(decoded.buffer, decoded.byteOffset + cursor, 4);
    cursor += 4;
    return view.getFloat32(0, true);
  };
  const readF64 = (): number => {
    need(8, "double");
    const view = new DataView(decoded.buffer, decoded.byteOffset + cursor, 8);
    cursor += 8;
    return view.getFloat64(0, true);
  };
  const stringCount = readU32();
  if (stringCount > CLIP_MAX_CMT_STRINGS) {
    fail("too many animation mixer strings");
  }
  const strings: string[] = [];
  for (let index = 0; index < stringCount; index += 1) {
    const length = readU8();
    need(length, "string");
    try {
      strings.push(CLIP_TEXT_DECODER.decode(decoded.subarray(cursor, cursor + length)));
    } catch {
      fail("invalid animation mixer string");
    }
    cursor += length;
  }
  const stringAt = (index: number): string => {
    const value = strings[index];
    if (value === undefined) {
      fail("invalid animation mixer string reference");
    }
    return value;
  };
  let nodes = 0;
  const parseNode = (depth: number): ClipCmtNode => {
    nodes += 1;
    if (depth > 64 || nodes > CLIP_MAX_CMT_NODES) {
      fail("animation mixer tree too large");
    }
    const name = stringAt(readU32());
    const type = stringAt(readU32());
    let value: ClipCmtValue = null;
    const readCount = (elementSize: number): number => {
      const count = readU32();
      if (count > CLIP_MAX_CMT_NODES || count * elementSize > decoded.length - cursor) {
        fail("invalid animation mixer array length");
      }
      return count;
    };
    switch (type) {
      case "null":
        break;
      case "Byte":
        value = readU8();
        break;
      case "SByte":
        value = (readU8() << 24) >> 24;
        break;
      case "UInt16": {
        need(2, "uint16");
        value = readU16LE(decoded, cursor);
        cursor += 2;
        break;
      }
      case "Int16": {
        need(2, "int16");
        const raw = readU16LE(decoded, cursor);
        cursor += 2;
        value = (raw << 16) >> 16;
        break;
      }
      case "UInt32":
        value = readU32();
        break;
      case "Int32":
        value = readU32() | 0;
        break;
      case "Single":
        value = readF32();
        break;
      case "Double":
        value = readF64();
        break;
      case "String":
        value = stringAt(readU32());
        break;
      case "Float2":
        need(8, "float2");
        cursor += 8;
        break;
      case "Float3":
        need(12, "float3");
        cursor += 12;
        break;
      case "Quat":
        need(16, "quaternion");
        cursor += 16;
        break;
      case "Matrix44":
        need(64, "matrix");
        cursor += 64;
        break;
      case "Single[]": {
        const count = readCount(4);
        const array: number[] = [];
        for (let index = 0; index < count; index += 1) {
          array.push(readF32());
        }
        value = array;
        break;
      }
      case "Byte[]": {
        const count = readCount(1);
        cursor += count;
        break;
      }
      case "Int32[]": {
        const count = readCount(4);
        const array: number[] = [];
        for (let index = 0; index < count; index += 1) {
          array.push(readU32() | 0);
        }
        value = array;
        break;
      }
      case "String[]": {
        const count = readCount(4);
        const array: string[] = [];
        for (let index = 0; index < count; index += 1) {
          array.push(stringAt(readU32()));
        }
        value = array;
        break;
      }
      case "Float2[]": {
        const count = readCount(8);
        cursor += count * 8;
        break;
      }
      case "Float3[]": {
        const count = readCount(12);
        cursor += count * 12;
        break;
      }
      case "Quat[]": {
        const count = readCount(16);
        cursor += count * 16;
        break;
      }
      case "Matrix44[]": {
        const count = readCount(64);
        cursor += count * 64;
        break;
      }
      default:
        fail(`unsupported animation mixer value type ${JSON.stringify(type)}`);
    }
    const attrCount = readU32();
    if (attrCount > 1024) {
      fail("too many animation mixer attributes");
    }
    const attrs: Record<string, string> = {};
    for (let index = 0; index < attrCount; index += 1) {
      const attrName = stringAt(readU32());
      const attrValue = stringAt(readU32());
      attrs[attrName] = attrValue;
    }
    const childCount = readU32();
    if (childCount > CLIP_MAX_CMT_NODES) {
      fail("too many animation mixer children");
    }
    const children: ClipCmtNode[] = [];
    for (let index = 0; index < childCount; index += 1) {
      children.push(parseNode(depth + 1));
    }
    return { name, type, value, attrs, children };
  };
  const root = parseNode(0);
  if (cursor !== decoded.length) {
    fail("trailing data in animation mixer");
  }
  return root;
}

function findCmtNodes(node: ClipCmtNode, name: string, out: ClipCmtNode[]): void {
  if (node.name === name) {
    out.push(node);
  }
  for (const child of node.children) {
    findCmtNodes(child, name, out);
  }
}

function cmtNumber(node: ClipCmtNode): number | null {
  return typeof node.value === "number" && Number.isFinite(node.value) ? node.value : null;
}

interface ClipCelKey {
  frame: number;
  value: number;
  tag: string;
}

interface ClipCelCurve {
  keys: ClipCelKey[];
}

interface ClipTrackSegment {
  timeStart: number;
  timeEnd: number;
  motionStart: number;
  motionEnd: number;
  curve: ClipCelCurve;
}

function extractCelCurve(animInfo: ClipCmtNode): ClipCelCurve | null {
  const curves: ClipCmtNode[] = [];
  findCmtNodes(animInfo, "FCurve", curves);
  for (const curve of curves) {
    if (curve.attrs.Type !== "ImageCelName") {
      continue;
    }
    let frameNode: ClipCmtNode | undefined;
    let valueNode: ClipCmtNode | undefined;
    let tagNode: ClipCmtNode | undefined;
    for (const child of curve.children) {
      if (child.name === "Frame") frameNode = child;
      else if (child.name === "Value") valueNode = child;
      else if (child.name === "Tag") tagNode = child;
    }
    const frames = Array.isArray(frameNode?.value) && (frameNode.value.length === 0 || typeof frameNode.value[0] === "number")
      ? (frameNode.value as number[])
      : null;
    const values = Array.isArray(valueNode?.value) && (valueNode.value.length === 0 || typeof valueNode.value[0] === "number")
      ? (valueNode.value as number[])
      : null;
    if (frames === null || values === null) {
      continue;
    }
    const tags = Array.isArray(tagNode?.value) && (tagNode.value.length === 0 || typeof tagNode.value[0] === "string")
      ? (tagNode.value as string[])
      : [];
    const count = Math.min(frames.length, values.length);
    if (count === 0) {
      return { keys: [] };
    }
    const keys: ClipCelKey[] = [];
    for (let index = 0; index < count; index += 1) {
      const frame = frames[index] ?? 0;
      const value = values[index] ?? 0;
      if (!Number.isFinite(frame) || !Number.isFinite(value)) {
        continue;
      }
      keys.push({ frame, value, tag: tags[index] ?? "" });
    }
    keys.sort((a, b) => a.frame - b.frame);
    return { keys };
  }
  return null;
}

function extractTrackSegments(mixerPayload: Uint8Array): ClipTrackSegment[] {
  let decoded: Uint8Array;
  try {
    decoded = readExternalMixerZlib(mixerPayload, "track mixer");
  } catch {
    return [];
  }
  let root: ClipCmtNode;
  try {
    root = parseCmtDocument(decoded);
  } catch {
    return [];
  }
  const clips: ClipCmtNode[] = [];
  findCmtNodes(root, "ActionNodeClip", clips);
  const segments: ClipTrackSegment[] = [];
  for (const clip of clips) {
    let timeClip: ClipCmtNode | undefined;
    let motionClip: ClipCmtNode | undefined;
    let animInfo: ClipCmtNode | undefined;
    for (const child of clip.children) {
      if (child.name === "TimeClip") timeClip = child;
      else if (child.name === "MotionClip") motionClip = child;
      else if (child.name === "AnimInfo") animInfo = child;
    }
    if (timeClip === undefined || animInfo === undefined) {
      continue;
    }
    const readRange = (range: ClipCmtNode): { start: number; end: number } | null => {
      let start: number | null = null;
      let end: number | null = null;
      for (const child of range.children) {
        if (child.name === "Start") start = cmtNumber(child);
        else if (child.name === "End") end = cmtNumber(child);
      }
      return start === null || end === null ? null : { start, end };
    };
    const timeRange = readRange(timeClip);
    const motionRange = motionClip === undefined ? timeRange : readRange(motionClip);
    if (timeRange === null || motionRange === null) {
      continue;
    }
    if (!(timeRange.end > timeRange.start)) {
      continue;
    }
    const curve = extractCelCurve(animInfo);
    if (curve === null || curve.keys.length === 0) {
      continue;
    }
    segments.push({
      timeStart: timeRange.start,
      timeEnd: timeRange.end,
      motionStart: motionRange.start,
      motionEnd: motionRange.end,
      curve,
    });
  }
  segments.sort((a, b) => a.timeStart - b.timeStart);
  return segments;
}

type ClipCelSelector = (timelineTime: number) => ClipCelKey | null;

function makeCelSelector(segments: ClipTrackSegment[]): ClipCelSelector {
  return (timelineTime: number): ClipCelKey | null => {
    let active: ClipTrackSegment | null = null;
    for (const segment of segments) {
      if (timelineTime + 1e-6 >= segment.timeStart && timelineTime < segment.timeEnd - 1e-6) {
        if (active === null || segment.timeStart >= active.timeStart) {
          active = segment;
        }
      }
    }
    if (active === null) {
      return null;
    }
    const span = active.timeEnd - active.timeStart;
    const motion = span === 0
      ? active.motionStart
      : active.motionStart + ((timelineTime - active.timeStart) * (active.motionEnd - active.motionStart)) / span;
    const keys = active.curve.keys;
    let chosen = keys[0] ?? null;
    for (const key of keys) {
      if (key.frame <= motion + 1e-4) {
        chosen = key;
      } else {
        break;
      }
    }
    return chosen;
  };
}

// ---------------------------------------------------------------------------
// .clip model reader
// ---------------------------------------------------------------------------

interface ClipLayerRow {
  mainId: number;
  name: string;
  type: number;
  folder: number;
  animationFolder: number;
  visibility: number;
  opacity: number;
  composite: number;
  firstChild: number;
  nextIndex: number;
  uuid: string;
  offsetX: number;
  offsetY: number;
  renderOffsetX: number;
  renderOffsetY: number;
  renderMipmap: number;
}

interface ClipMipmapRow {
  baseMipmapInfo: number;
}

interface ClipMipmapInfoRow {
  offscreen: number;
}

interface ClipOffscreenRow {
  attribute: Uint8Array | null;
  blockDataId: string | undefined;
}

function mapClipBlend(raw: number): GnumarusLayerBlendMode {
  switch (raw) {
    case 1:
      return "darken";
    case 2:
      return "multiply";
    case 3:
      return "color-burn";
    case 4:
      return "linear-burn";
    case 5:
      return "subtract";
    case 6:
      return "darker-color";
    case 7:
      return "lighten";
    case 8:
      return "screen";
    case 9:
    case 10:
      return "color-dodge";
    case 11:
    case 12:
      return "add";
    case 13:
      return "lighter-color";
    case 14:
      return "overlay";
    case 15:
      return "soft-light";
    case 16:
      return "hard-light";
    case 17:
      return "vivid-light";
    case 18:
      return "linear-light";
    case 19:
      return "pin-light";
    case 20:
      return "hard-mix";
    case 21:
      return "difference";
    case 22:
      return "exclusion";
    case 23:
      return "hue";
    case 24:
      return "saturation";
    case 25:
      return "color";
    case 26:
      return "luminosity";
    case 36:
      return "divide";
    default:
      return "normal";
  }
}

function isClipRasterLayer(layer: ClipLayerRow, row: ClipSqlRow): boolean {
  const baseType = layer.type & ~2;
  if (baseType === 256 || baseType === 800 || baseType === 512) {
    return false;
  }
  if (
    sqlIsNotNull(row, "GradationFillInfo") ||
    sqlIsNotNull(row, "FilterLayerInfo") ||
    sqlIsNotNull(row, "TextLayerString") ||
    sqlIsNotNull(row, "FirstLayerObject") ||
    sqlIsNotNull(row, "ResizableImageInfo") ||
    sqlIsNotNull(row, "FilterLayerV132")
  ) {
    return false;
  }
  // Paper and some animation cels use LayerType 0 while still carrying
  // ordinary raster offscreens; attempt decoding whenever pixels exist.
  return layer.renderMipmap > 0;
}

export async function parseClipFile(bytes: Uint8Array): Promise<GnumarusClipDocument> {
  const container = parseClipContainer(bytes);
  const sqlite = new ClipSqliteReader(container.sqlite);

  const canvasRows = sqlite.rows("Canvas");
  if (canvasRows.length === 0) {
    fail("missing Canvas table row");
  }
  const canvas = canvasRows[0] ?? {};
  const canvasWidthValue = sqlNumber(canvas, "CanvasWidth");
  const canvasHeightValue = sqlNumber(canvas, "CanvasHeight");
  if (canvasWidthValue === undefined || canvasHeightValue === undefined) {
    fail("missing canvas size");
  }
  const width = Math.round(canvasWidthValue);
  const height = Math.round(canvasHeightValue);
  if (width < 1 || height < 1 || width > CLIP_MAX_DIMENSION || height > CLIP_MAX_DIMENSION) {
    fail(`canvas size ${width}x${height} is outside the import limit`);
  }
  const rootFolder = sqlInteger(canvas, "CanvasRootFolder", 0);
  if (rootFolder <= 0) {
    fail("missing canvas root folder");
  }

  const layerRows = new Map<number, ClipLayerRow>();
  const rawLayerRows = new Map<number, ClipSqlRow>();
  for (const row of sqlite.rows("Layer")) {
    const mainId = sqlInteger(row, "MainId", 0);
    if (mainId <= 0 || layerRows.has(mainId)) {
      continue;
    }
    const uuidText = sqlText(row, "LayerUuid") ?? "";
    layerRows.set(mainId, {
      mainId,
      name: sqlText(row, "LayerName") ?? "",
      type: sqlInteger(row, "LayerType", 0),
      folder: sqlInteger(row, "LayerFolder", 0),
      animationFolder: sqlInteger(row, "AnimationFolder", 0),
      visibility: sqlInteger(row, "LayerVisibility", 1),
      opacity: sqlInteger(row, "LayerOpacity", 256),
      composite: sqlInteger(row, "LayerComposite", 0),
      firstChild: sqlInteger(row, "LayerFirstChildIndex", 0),
      nextIndex: sqlInteger(row, "LayerNextIndex", 0),
      uuid: normalizeUuid(uuidText),
      offsetX: sqlInteger(row, "LayerOffsetX", 0),
      offsetY: sqlInteger(row, "LayerOffsetY", 0),
      renderOffsetX: sqlInteger(row, "LayerRenderOffscrOffsetX", 0),
      renderOffsetY: sqlInteger(row, "LayerRenderOffscrOffsetY", 0),
      renderMipmap: sqlInteger(row, "LayerRenderMipmap", 0),
    });
    rawLayerRows.set(mainId, row);
  }
  if (layerRows.size === 0) {
    fail("no layers in file");
  }
  if (layerRows.size > CLIP_MAX_LAYERS) {
    fail("too many layers");
  }

  const mipmaps = new Map<number, ClipMipmapRow>();
  for (const row of sqlite.rows("Mipmap")) {
    const mainId = sqlInteger(row, "MainId", 0);
    if (mainId > 0) {
      mipmaps.set(mainId, { baseMipmapInfo: sqlInteger(row, "BaseMipmapInfo", 0) });
    }
  }
  const mipmapInfos = new Map<number, ClipMipmapInfoRow>();
  for (const row of sqlite.rows("MipmapInfo")) {
    const mainId = sqlInteger(row, "MainId", 0);
    if (mainId > 0) {
      mipmapInfos.set(mainId, { offscreen: sqlInteger(row, "Offscreen", 0) });
    }
  }
  const offscreens = new Map<number, ClipOffscreenRow>();
  for (const row of sqlite.rows("Offscreen")) {
    const mainId = sqlInteger(row, "MainId", 0);
    if (mainId > 0) {
      offscreens.set(mainId, {
        attribute: sqlBytes(row, "Attribute") ?? null,
        blockDataId: sqlIdText(row, "BlockData"),
      });
    }
  }

  // Timeline and animation tracks.
  let frames = 1;
  let defaultFrameDuration = GNUMARUS_DEFAULT_FRAME_DURATION_SEC;
  let timelineStart = 0;
  let timelineFps = 30;
  const timelineRows = sqlite.rows("TimeLine");
  if (timelineRows.length > 0) {
    const timeline = timelineRows[0] ?? {};
    const start = sqlNumber(timeline, "StartFrame") ?? 0;
    const end = sqlNumber(timeline, "EndFrame") ?? 0;
    const fps = sqlNumber(timeline, "FrameRate") ?? 0;
    if (Number.isFinite(fps) && fps > 0) {
      timelineFps = fps;
      defaultFrameDuration = clampFrameDurationSec(1 / fps);
    }
    if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
      const counted = Math.round(end) - Math.round(start);
      if (counted >= 1) {
        frames = Math.min(CLIP_MAX_FRAMES, counted);
        timelineStart = Math.round(start);
      }
    }
  }

  const layerUuidToId = new Map<string, number>();
  for (const layer of layerRows.values()) {
    if (layer.uuid !== "") {
      layerUuidToId.set(layer.uuid, layer.mainId);
    }
  }
  const celSegmentsByLayer = new Map<number, ClipTrackSegment[]>();
  const trackRows = sqlite.rows("Track");
  for (const row of trackRows) {
    if (sqlInteger(row, "TrackKind", 0) !== 2000) {
      continue;
    }
    const uuidBytes = sqlBytes(row, "LayerUuidWithTrack");
    let uuid = "";
    if (uuidBytes !== undefined) {
      for (const byte of uuidBytes) {
        uuid += byte.toString(16).padStart(2, "0");
      }
    } else {
      uuid = normalizeUuid(sqlText(row, "LayerUuidWithTrack") ?? "");
    }
    const layerId = layerUuidToId.get(uuid);
    if (layerId === undefined) {
      continue;
    }
    const mixerId = sqlIdText(row, "TrackActionMixer");
    if (mixerId === undefined) {
      continue;
    }
    const external = container.external.get(mixerId);
    if (external === undefined) {
      continue;
    }
    const payload = bytes.subarray(external.offset, external.offset + external.length);
    const segments = extractTrackSegments(payload);
    if (segments.length === 0) {
      continue;
    }
    const existing = celSegmentsByLayer.get(layerId);
    if (existing === undefined) {
      celSegmentsByLayer.set(layerId, segments);
    } else {
      existing.push(...segments);
      existing.sort((a, b) => a.timeStart - b.timeStart);
    }
  }

  const childrenOf = (folderId: number): ClipLayerRow[] => {
    const result: ClipLayerRow[] = [];
    const seen = new Set<number>();
    let childId = layerRows.get(folderId)?.firstChild ?? 0;
    while (childId !== 0) {
      if (seen.has(childId)) {
        fail("cycle in layer tree");
      }
      seen.add(childId);
      const child = layerRows.get(childId);
      if (child === undefined) {
        fail("layer tree references a missing layer");
      }
      result.push(child);
      if (result.length > CLIP_MAX_LAYERS) {
        fail("layer tree is too large");
      }
      childId = child.nextIndex;
    }
    return result;
  };

  const blockCache = new Map<string, Array<ClipBlockRef | null> | null>();
  const getBlocks = (blockDataId: string | undefined, gridCount: number): Array<ClipBlockRef | null> => {
    if (blockDataId === undefined) {
      return new Array<ClipBlockRef | null>(gridCount).fill(null);
    }
    const cached = blockCache.get(blockDataId);
    if (cached !== undefined) {
      if (cached === null) {
        return new Array<ClipBlockRef | null>(gridCount).fill(null);
      }
      if (cached.length === gridCount) {
        return cached;
      }
    }
    const external = container.external.get(blockDataId);
    let blocks: Array<ClipBlockRef | null> | null = null;
    if (external !== undefined) {
      try {
        blocks = parseClipBlockContainer(bytes, external.offset, external.length, gridCount);
      } catch {
        blocks = [];
      }
    }
    if (blocks === null || blocks.length !== gridCount) {
      blockCache.set(blockDataId, null);
      return new Array<ClipBlockRef | null>(gridCount).fill(null);
    }
    blockCache.set(blockDataId, blocks);
    return blocks;
  };

  const decodeLayer = (layer: ClipLayerRow): ClipDecodedRaster | null => {
    if (layer.renderMipmap <= 0) {
      return null;
    }
    const mipmap = mipmaps.get(layer.renderMipmap);
    if (mipmap === undefined) {
      return null;
    }
    const mipmapInfo = mipmapInfos.get(mipmap.baseMipmapInfo);
    if (mipmapInfo === undefined) {
      return null;
    }
    const offscreen = offscreens.get(mipmapInfo.offscreen);
    if (offscreen === undefined || offscreen.attribute === null) {
      return null;
    }
    let parsed: ClipOffscreenDistance;
    try {
      parsed = parseOffscreenAttribute(offscreen.attribute);
    } catch {
      return null;
    }
    const colorOrGray =
      (parsed.channelOrder === 33 && parsed.firstChannels === 1 && parsed.secondChannels === 4) ||
      (parsed.channelOrder === 17 && parsed.firstChannels === 1 && parsed.secondChannels === 1);
    if (!colorOrGray) {
      return null;
    }
    const gridCount = parsed.gridWidth * parsed.gridHeight;
    if (gridCount <= 0 || gridCount > 4096) {
      return null;
    }
    const blocks = getBlocks(offscreen.blockDataId, gridCount);
    try {
      return decodeClipRaster(
        parsed,
        blocks,
        layer.offsetX,
        layer.offsetY,
        layer.renderOffsetX,
        layer.renderOffsetY,
      );
    } catch {
      return null;
    }
  };

  const layers: GnumarusClipLayer[] = [];
  const textures: GnumarusTexturePixels[] = [];
  const contents: GnumarusClipContent[] = [];
  const cells: GnumarusClipCell[] = [];
  const unlocked: GnumarusChannelLock = { r: false, g: false, b: false, a: false };
  const contentCounter = { value: 0 };

  const addContent = (raster: ClipDecodedRaster): string => {
    const index = contentCounter.value;
    contentCounter.value += 1;
    const textureId = `texture${index}`;
    const contentId = `content${index}`;
    textures.push({
      id: textureId,
      name: `t${index + 1}`,
      width: raster.width,
      height: raster.height,
      buffer: raster.buffer,
    });
    contents.push({
      id: contentId,
      name: `C${index + 1}`,
      textureId,
      transform: {
        ...IDENTITY_LAYER_TRANSFORM,
        x: raster.canvasX + raster.width / 2 - width / 2,
        y: raster.canvasY + raster.height / 2 - height / 2,
      },
    });
    return contentId;
  };

  const addLayer = (
    name: string,
    visible: boolean,
    opacity: number,
    blend: GnumarusLayerBlendMode,
    frameContent: Array<string | null>,
  ): void => {
    const nonEmpty = frameContent.some((entry) => entry !== null);
    if (!nonEmpty) {
      return;
    }
    const layerIndex = layers.length;
    if (layerIndex >= CLIP_MAX_LAYERS) {
      fail("too many importable layers");
    }
    const layerId = `layer${layerIndex}`;
    const trimmed = name.trim();
    layers.push({
      id: layerId,
      name: trimmed === "" ? `L${layerIndex + 1}` : trimmed.slice(0, 64),
      visible,
      opacity: Math.min(1, Math.max(0, opacity / 256)),
      blend,
      lockedChannels: { ...unlocked },
    });
    for (let frame = 0; frame < frameContent.length; frame += 1) {
      const content = frameContent[frame];
      if (content !== null && content !== undefined) {
        cells.push({ layer: layerId, frame, content });
      }
    }
  };

  const visited = new Set<number>();
  const traverse = (folderId: number, inheritedVisible: boolean): void => {
    if (visited.has(folderId)) {
      fail("cycle in layer tree");
    }
    visited.add(folderId);
    for (const child of childrenOf(folderId)) {
      const row = rawLayerRows.get(child.mainId) ?? {};
      const isFolder = (child.folder & 1) !== 0;
      const childVisible = inheritedVisible && (child.visibility & 1) !== 0;
      if (isFolder) {
        if (child.animationFolder === 1) {
          const segments = celSegmentsByLayer.get(child.mainId) ?? [];
          const selector = makeCelSelector(segments);
          const celChildren = childrenOf(child.mainId);
          const byName = new Map<string, ClipLayerRow>();
          for (const cel of celChildren) {
            if (!byName.has(cel.name)) {
              byName.set(cel.name, cel);
            }
          }
          const decodedByCel = new Map<number, string | null>();
          const frameContent: Array<string | null> = [];
          const timelineTimes: number[] = [];
          for (let frame = 0; frame < frames; frame += 1) {
            const timelineFrame = timelineStart + frame;
            const time = (timelineFrame * 60) / timelineFps;
            timelineTimes.push(time);
          }
          for (let frame = 0; frame < frames; frame += 1) {
            const time = timelineTimes[frame] ?? 0;
            const key = selector(time);
            if (key === null) {
              frameContent.push(null);
              continue;
            }
            let cel = key.tag !== "" ? byName.get(key.tag) : undefined;
            if (cel === undefined) {
              const index = Math.round(key.value);
              if (index >= 0 && index < celChildren.length) {
                cel = celChildren[index];
              }
            }
            if (cel === undefined) {
              frameContent.push(null);
              continue;
            }
            let content = decodedByCel.get(cel.mainId);
            if (content === undefined) {
              const raster = decodeLayer(cel);
              content = raster === null ? null : addContent(raster);
              decodedByCel.set(cel.mainId, content);
            }
            frameContent.push(content);
          }
          // Avoid decoding unused cels and content created for cels that
          // only occur in unused frames: decodeLayer is lazy above, so
          // only referenced cels were decoded.
          addLayer(child.name, childVisible, child.opacity, mapClipBlend(child.composite), frameContent);
        } else {
          traverse(child.mainId, childVisible);
        }
        continue;
      }
      if (!isClipRasterLayer(child, row)) {
        continue;
      }
      const raster = decodeLayer(child);
      if (raster === null) {
        continue;
      }
      const content = addContent(raster);
      const frameContent: Array<string | null> = new Array<string | null>(frames).fill(content);
      addLayer(child.name, childVisible, child.opacity, mapClipBlend(child.composite), frameContent);
    }
    visited.delete(folderId);
  };
  const rootLayer = layerRows.get(rootFolder);
  if (rootLayer === undefined) {
    fail("missing canvas root folder");
  }
  traverse(rootFolder, true);

  if (layers.length === 0) {
    fail("no importable layers");
  }
  return {
    width,
    height,
    layers,
    textures,
    contents,
    cells,
    frames,
    defaultFrameDuration,
    frameDurations: [],
  };
}
