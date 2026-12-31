// @ts-ignore node builtin types are unavailable (same pattern as other Node tests).
import { DatabaseSync } from "node:sqlite";
import { zlibSync } from "fflate";

export interface ClipFixturePixel {
  x: number;
  y: number;
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface ClipFixtureKey {
  frame: number;
  value?: number;
  tag: string;
}

export interface ClipFixtureTrack {
  keys: ClipFixtureKey[];
  timeStart?: number;
  timeEnd?: number;
  motionStart?: number;
  motionEnd?: number;
}

export interface ClipFixtureLayer {
  name: string;
  type?: number;
  folder?: boolean;
  animationFolder?: boolean;
  visible?: boolean;
  opacity?: number;
  composite?: number;
  offsetX?: number;
  offsetY?: number;
  renderOffsetX?: number;
  renderOffsetY?: number;
  pixels?: ClipFixturePixel[];
  defaultFill?: boolean;
  offscreenWidth?: number;
  offscreenHeight?: number;
  special?: "gradient" | "text";
  uuidHex?: string;
  children?: ClipFixtureLayer[];
  track?: ClipFixtureTrack;
}

export interface ClipFixtureSpec {
  width: number;
  height: number;
  frames?: number;
  frameRate?: number;
  layers: ClipFixtureLayer[];
}

interface BuiltLayer {
  id: number;
  spec: ClipFixtureLayer;
  children: BuiltLayer[];
  renderMipmap: number;
  uuidHex: string;
}

interface ExternalEntry {
  id: string;
  payload: Uint8Array;
}

class ByteWriter {
  private readonly bytes: number[] = [];

  u8(value: number): this {
    this.bytes.push(value & 0xff);
    return this;
  }

  u16BE(value: number): this {
    this.bytes.push((value >>> 8) & 0xff, value & 0xff);
    return this;
  }

  u32BE(value: number): this {
    this.bytes.push((value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff);
    return this;
  }

  u32LE(value: number): this {
    this.bytes.push(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff);
    return this;
  }

  u64BE(value: number): this {
    const high = Math.floor(value / 0x100000000);
    const low = value >>> 0;
    return this.u32BE(high).u32BE(low);
  }

  ascii(text: string): this {
    for (let index = 0; index < text.length; index += 1) {
      this.bytes.push(text.charCodeAt(index) & 0xff);
    }
    return this;
  }

  raw(data: Uint8Array | number[]): this {
    for (let index = 0; index < data.length; index += 1) {
      this.bytes.push((data[index] ?? 0) & 0xff);
    }
    return this;
  }

  f64LE(value: number): this {
    const buffer = new ArrayBuffer(8);
    new DataView(buffer).setFloat64(0, value, true);
    return this.raw(new Uint8Array(buffer));
  }

  f32LE(value: number): this {
    const buffer = new ArrayBuffer(4);
    new DataView(buffer).setFloat32(0, value, true);
    return this.raw(new Uint8Array(buffer));
  }

  toBytes(): Uint8Array {
    return new Uint8Array(this.bytes);
  }
}

function deflate(data: Uint8Array): Uint8Array {
  return zlibSync(data, { level: 1 });
}

function hex32(value: number): string {
  return value.toString(16).toUpperCase().padStart(32, "0");
}

function makeUuidHex(seed: number): string {
  return hex32(seed + 0x1000);
}

function uuidToBytes(uuidHex: string): Uint8Array {
  if (uuidHex.length !== 32 || !/^[0-9a-fA-F]+$/.test(uuidHex)) {
    throw new Error("invalid fixture UUID");
  }
  const out = new Uint8Array(16);
  for (let index = 0; index < 16; index += 1) {
    out[index] = Number.parseInt(uuidHex.slice(index * 2, index * 2 + 2), 16);
  }
  return out;
}

function buildTile(pixels: ClipFixturePixel[], tileX: number, tileY: number): Uint8Array {
  const data = new Uint8Array(5 * 256 * 256);
  for (const pixel of pixels) {
    const localX = pixel.x - tileX * 256;
    const localY = pixel.y - tileY * 256;
    if (localX < 0 || localX >= 256 || localY < 0 || localY >= 256) {
      continue;
    }
    const index = localY * 256 + localX;
    data[index] = pixel.a;
    const base = 256 * 256 + index * 4;
    data[base] = pixel.b;
    data[base + 1] = pixel.g;
    data[base + 2] = pixel.r;
    data[base + 3] = 0;
  }
  return deflate(data);
}

function buildOffscreenBlocks(
  width: number,
  height: number,
  gridWidth: number,
  gridHeight: number,
  pixels: ClipFixturePixel[],
): Uint8Array {
  void width;
  void height;
  const writer = new ByteWriter();
  const label = "BlockDataBeginChunk";
  const endLabel = "BlockDataEndChunk";
  const labelUtf16: number[] = [];
  for (let index = 0; index < label.length; index += 1) {
    labelUtf16.push(0, label.charCodeAt(index) & 0xff);
  }
  const endUtf16: number[] = [];
  for (let index = 0; index < endLabel.length; index += 1) {
    endUtf16.push(0, endLabel.charCodeAt(index) & 0xff);
  }
  for (let gridY = 0; gridY < gridHeight; gridY += 1) {
    for (let gridX = 0; gridX < gridWidth; gridX += 1) {
      const tilePixels = pixels.filter(
        (pixel) =>
          pixel.x >= gridX * 256 &&
          pixel.x < (gridX + 1) * 256 &&
          pixel.y >= gridY * 256 &&
          pixel.y < (gridY + 1) * 256,
      );
      const content = new ByteWriter();
      content.u32BE(19).raw(labelUtf16);
      content.u32BE(gridY * gridWidth + gridX);
      content.u32BE(327680).u32BE(256).u32BE(256);
      if (tilePixels.length === 0) {
        content.u32BE(0).u32BE(17).raw(endUtf16);
      } else {
        const compressed = buildTile(tilePixels, gridX, gridY);
        content.u32BE(1);
        content.u32BE(compressed.length + 4);
        content.u32LE(compressed.length);
        content.raw(compressed);
        content.u32BE(17).raw(endUtf16);
      }
      writer.u32BE(4 + content.toBytes().length).raw(content.toBytes());
    }
  }
  return writer.toBytes();
}

function buildOffscreenAttribute(
  width: number,
  height: number,
  gridWidth: number,
  gridHeight: number,
  defaultFill: boolean,
): Uint8Array {
  const parameter = new ByteWriter();
  const paramLabel = "Parameter";
  parameter.u32BE(9);
  for (let index = 0; index < paramLabel.length; index += 1) {
    parameter.u16BE(paramLabel.charCodeAt(index));
  }
  parameter.u32BE(width).u32BE(height).u32BE(gridWidth).u32BE(gridHeight);
  const values = [33, 1, 4, 5, 65536, 4, 1024, 1, 256, 65536, 0, 0, 0, 0, 0, 0];
  for (const value of values) {
    parameter.u32BE(value);
  }
  const init = new ByteWriter();
  const initLabel = "InitColor";
  init.u32BE(9);
  for (let index = 0; index < initLabel.length; index += 1) {
    init.u16BE(initLabel.charCodeAt(index));
  }
  init.u32BE(20).u32BE(defaultFill ? 1 : 0).u32BE(defaultFill ? 0xffffffff : 0).u32BE(4).u32BE(4);
  const blockSize = new ByteWriter();
  const blockLabel = "BlockSize";
  blockSize.u32BE(9);
  for (let index = 0; index < blockLabel.length; index += 1) {
    blockSize.u16BE(blockLabel.charCodeAt(index));
  }
  blockSize.u32BE(gridWidth * gridHeight);
  const parameterBytes = parameter.toBytes();
  const initBytes = init.toBytes();
  const blockBytes = blockSize.toBytes();
  const header = new ByteWriter();
  header
    .u32BE(16)
    .u32BE(parameterBytes.length)
    .u32BE(initBytes.length)
    .u32BE(blockBytes.length);
  return new ByteWriter()
    .raw(header.toBytes())
    .raw(parameterBytes)
    .raw(initBytes)
    .raw(blockBytes)
    .toBytes();
}

interface CmtFixtureNode {
  name: string;
  type: string;
  value?: number | string | number[] | string[];
  attrs?: Record<string, string>;
  children?: CmtFixtureNode[];
}

function buildCmtBytes(root: CmtFixtureNode): Uint8Array {
  const typeNames = [
    "null", "Byte", "SByte", "UInt16", "Int16", "UInt32", "Int32", "Single", "Double", "String",
    "Float2", "Float3", "Quat", "Matrix44", "Single[]", "Byte[]", "Int32[]", "String[]",
    "Float2[]", "Float3[]", "Quat[]", "Matrix44[]",
  ];
  const symbols: string[] = [...typeNames];
  const symbolIndex = new Map<string, number>();
  for (let index = 0; index < symbols.length; index += 1) {
    symbolIndex.set(symbols[index] ?? "", index);
  }
  const intern = (text: string): number => {
    const existing = symbolIndex.get(text);
    if (existing !== undefined) {
      return existing;
    }
    const index = symbols.length;
    symbols.push(text);
    symbolIndex.set(text, index);
    return index;
  };
  const visit = (node: CmtFixtureNode): void => {
    intern(node.name);
    intern(node.type);
    if (typeof node.value === "string") {
      intern(node.value);
    } else if (Array.isArray(node.value) && node.value.some((entry) => typeof entry === "string")) {
      for (const entry of node.value) {
        if (typeof entry === "string") {
          intern(entry);
        }
      }
    }
    for (const [key, value] of Object.entries(node.attrs ?? {})) {
      intern(key);
      intern(value);
    }
    for (const child of node.children ?? []) {
      visit(child);
    }
  };
  visit(root);
  const out = new ByteWriter();
  out.ascii("cmt 0100binc").u32LE(0).u32LE(symbols.length);
  for (const symbol of symbols) {
    const encoded = new TextEncoder().encode(symbol);
    out.u8(encoded.length).raw(encoded);
  }
  const writeNode = (node: CmtFixtureNode): void => {
    out.u32LE(intern(node.name)).u32LE(intern(node.type));
    switch (node.type) {
      case "null":
        break;
      case "Double":
        out.f64LE(typeof node.value === "number" ? node.value : 0);
        break;
      case "String":
        out.u32LE(intern(typeof node.value === "string" ? node.value : ""));
        break;
      case "Single[]": {
        const values = Array.isArray(node.value) ? (node.value as number[]) : [];
        out.u32LE(values.length);
        for (const value of values) {
          out.f32LE(value);
        }
        break;
      }
      case "String[]": {
        const values = Array.isArray(node.value) ? (node.value as string[]) : [];
        out.u32LE(values.length);
        for (const value of values) {
          out.u32LE(intern(value));
        }
        break;
      }
      default:
        throw new Error(`unsupported fixture CMT type ${node.type}`);
    }
    const attrs = Object.entries(node.attrs ?? {});
    out.u32LE(attrs.length);
    for (const [key, value] of attrs) {
      out.u32LE(intern(key)).u32LE(intern(value));
    }
    const children = node.children ?? [];
    out.u32LE(children.length);
    for (const child of children) {
      writeNode(child);
    }
  };
  writeNode(root);
  return out.toBytes();
}

function buildMixerPayload(track: ClipFixtureTrack, defaultTimeEnd: number): Uint8Array {
  const timeStart = track.timeStart ?? 0;
  const timeEnd = track.timeEnd ?? defaultTimeEnd;
  const motionStart = track.motionStart ?? 0;
  const motionEnd = track.motionEnd ?? timeEnd - timeStart;
  const rangeNode = (name: string, start: number, end: number): CmtFixtureNode => ({
    name,
    type: "null",
    children: [
      { name: "Start", type: "Double", value: start },
      { name: "End", type: "Double", value: end },
    ],
  });
  const cmtRoot: CmtFixtureNode = {
    name: "celsysdocument",
    type: "null",
    children: [
      {
        name: "ActionNodeClip",
        type: "null",
        children: [
          rangeNode("TimeClip", timeStart, timeEnd),
          rangeNode("MotionClip", motionStart, motionEnd),
          {
            name: "AnimInfo",
            type: "null",
            children: [
              {
                name: "FCurve",
                type: "null",
                attrs: { Type: "ImageCelName" },
                children: [
                  { name: "Frame", type: "Single[]", value: track.keys.map((key) => key.frame) },
                  { name: "Value", type: "Single[]", value: track.keys.map((key) => key.value ?? 0) },
                  { name: "Tag", type: "String[]", value: track.keys.map((key) => key.tag) },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
  const cmt = buildCmtBytes(cmtRoot);
  const compressed = deflate(cmt);
  const out = new ByteWriter();
  out.u32LE(compressed.length).raw(compressed);
  return out.toBytes();
}

export function buildClipBytes(spec: ClipFixtureSpec): Uint8Array {
  const frames = spec.frames ?? 1;
  const frameRate = spec.frameRate ?? 30;
  const external: ExternalEntry[] = [];
  let externalIdCounter = 1;
  const addExternal = (payload: Uint8Array): string => {
    const id = `extrnlid${hex32(externalIdCounter)}`;
    externalIdCounter += 1;
    external.push({ id, payload });
    return id;
  };
  const builtRoot: BuiltLayer = {
    id: 1,
    spec: { name: "", folder: true, type: 256 },
    children: [],
    renderMipmap: 0,
    uuidHex: makeUuidHex(1),
  };
  let nextLayerId = 2;
  let nextResourceId = 1000;
  const buildNode = (layerSpec: ClipFixtureLayer, seed: number): BuiltLayer => {
    const id = nextLayerId;
    nextLayerId += 1;
    return {
      id,
      spec: layerSpec,
      children: [],
      renderMipmap: 0,
      uuidHex: layerSpec.uuidHex ?? makeUuidHex(seed * 17 + id),
    };
  };
  const populateChildren = (parent: BuiltLayer, children: ClipFixtureLayer[]): void => {
    for (const childSpec of children) {
      const child = buildNode(childSpec, parent.id);
      parent.children.push(child);
      if (childSpec.children !== undefined) {
        populateChildren(child, childSpec.children);
      }
    }
  };
  populateChildren(builtRoot, spec.layers);

  const allLayers: BuiltLayer[] = [];
  const collect = (node: BuiltLayer): void => {
    allLayers.push(node);
    for (const child of node.children) {
      collect(child);
    }
  };
  collect(builtRoot);

  const database = new DatabaseSync(":memory:");
  database.exec(`
    CREATE TABLE Canvas (_PW_ID INTEGER PRIMARY KEY AUTOINCREMENT, MainId INTEGER, CanvasWidth REAL, CanvasHeight REAL, CanvasRootFolder INTEGER);
    CREATE TABLE Layer (
      _PW_ID INTEGER PRIMARY KEY AUTOINCREMENT, MainId INTEGER, LayerName TEXT, LayerType INTEGER, LayerFolder INTEGER,
      AnimationFolder INTEGER, LayerVisibility INTEGER, LayerOpacity INTEGER, LayerComposite INTEGER,
      LayerFirstChildIndex INTEGER, LayerNextIndex INTEGER, LayerOffsetX INTEGER, LayerOffsetY INTEGER,
      LayerRenderOffscrOffsetX INTEGER, LayerRenderOffscrOffsetY INTEGER, LayerRenderMipmap INTEGER,
      LayerUuid TEXT, GradationFillInfo BLOB, FilterLayerInfo BLOB, TextLayerString BLOB
    );
    CREATE TABLE Mipmap (_PW_ID INTEGER PRIMARY KEY AUTOINCREMENT, MainId INTEGER, BaseMipmapInfo INTEGER);
    CREATE TABLE MipmapInfo (_PW_ID INTEGER PRIMARY KEY AUTOINCREMENT, MainId INTEGER, Offscreen INTEGER);
    CREATE TABLE Offscreen (_PW_ID INTEGER PRIMARY KEY AUTOINCREMENT, MainId INTEGER, Attribute BLOB, BlockData TEXT);
    CREATE TABLE TimeLine (_PW_ID INTEGER PRIMARY KEY AUTOINCREMENT, MainId INTEGER, FirstTrack INTEGER, StartFrame REAL, EndFrame REAL, FrameRate REAL);
    CREATE TABLE Track (
      _PW_ID INTEGER PRIMARY KEY AUTOINCREMENT, MainId INTEGER, TrackKind INTEGER, TrackNextIndex INTEGER,
      LayerUuidWithTrack BLOB, TrackActionMixer TEXT, TrackActionMixer2 TEXT
    );
  `);
  const insertCanvas = database.prepare("INSERT INTO Canvas (MainId, CanvasWidth, CanvasHeight, CanvasRootFolder) VALUES (?, ?, ?, ?)");
  insertCanvas.run(1, spec.width, spec.height, 1);
  const insertLayer = database.prepare(`
    INSERT INTO Layer (
      MainId, LayerName, LayerType, LayerFolder, AnimationFolder, LayerVisibility, LayerOpacity,
      LayerComposite, LayerFirstChildIndex, LayerNextIndex, LayerOffsetX, LayerOffsetY,
      LayerRenderOffscrOffsetX, LayerRenderOffscrOffsetY, LayerRenderMipmap, LayerUuid,
      GradationFillInfo, FilterLayerInfo, TextLayerString
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertMipmap = database.prepare("INSERT INTO Mipmap (MainId, BaseMipmapInfo) VALUES (?, ?)");
  const insertMipmapInfo = database.prepare("INSERT INTO MipmapInfo (MainId, Offscreen) VALUES (?, ?)");
  const insertOffscreen = database.prepare("INSERT INTO Offscreen (MainId, Attribute, BlockData) VALUES (?, ?, ?)");
  const insertTrack = database.prepare(`
    INSERT INTO Track (
      MainId, TrackKind, TrackNextIndex, LayerUuidWithTrack, TrackActionMixer, TrackActionMixer2
    ) VALUES (?, ?, ?, ?, ?, ?)
  `);
  const insertTimeline = database.prepare(
    "INSERT INTO TimeLine (MainId, FirstTrack, StartFrame, EndFrame, FrameRate) VALUES (?, ?, ?, ?, ?)",
  );

  const tracks: Array<{ layer: BuiltLayer; track: ClipFixtureTrack }> = [];
  for (const node of allLayers) {
    if (node.spec.track !== undefined) {
      tracks.push({ layer: node, track: node.spec.track });
    }
    const isFolder = node.spec.folder === true || node.spec.animationFolder === true;
    if (!isFolder && (node.spec.pixels !== undefined || node.spec.defaultFill === true)) {
      const offscreenWidth = node.spec.offscreenWidth ?? spec.width;
      const offscreenHeight = node.spec.offscreenHeight ?? spec.height;
      const gridWidth = Math.max(1, Math.ceil(offscreenWidth / 256));
      const gridHeight = Math.max(1, Math.ceil(offscreenHeight / 256));
      const attribute = buildOffscreenAttribute(
        offscreenWidth,
        offscreenHeight,
        gridWidth,
        gridHeight,
        node.spec.defaultFill === true,
      );
      let blockData: string | null = null;
      if (node.spec.pixels !== undefined && node.spec.pixels.length > 0) {
        const payload = buildOffscreenBlocks(
          offscreenWidth,
          offscreenHeight,
          gridWidth,
          gridHeight,
          node.spec.pixels,
        );
        blockData = addExternal(payload);
      }
      const offscreenId = nextResourceId;
      const mipmapInfoId = nextResourceId + 1;
      const mipmapId = nextResourceId + 2;
      nextResourceId += 3;
      insertOffscreen.run(offscreenId, attribute, blockData);
      insertMipmapInfo.run(mipmapInfoId, offscreenId);
      insertMipmap.run(mipmapId, mipmapInfoId);
      node.renderMipmap = mipmapId;
    }
  }
  // Insert layer rows after all mipmaps have been allocated.
  const writeNode = (current: BuiltLayer, nextSibling: number): void => {
    const currentSpec = current.spec;
    const currentFolder =
      currentSpec.folder === true || currentSpec.animationFolder === true || current.children.length > 0;
    const currentLayerType = currentSpec.type ?? (currentFolder ? 0 : 1);
    const currentFolderFlag = currentFolder ? 1 | (currentSpec.animationFolder === true ? 16 : 0) : 0;
    insertLayer.run(
      current.id,
      currentSpec.name,
      currentLayerType,
      currentFolderFlag,
      currentSpec.animationFolder === true ? 1 : null,
      currentSpec.visible === false ? 0 : 1,
      currentSpec.opacity ?? 256,
      currentSpec.composite ?? 0,
      current.children[0]?.id ?? 0,
      nextSibling,
      currentSpec.offsetX ?? 0,
      currentSpec.offsetY ?? 0,
      currentSpec.renderOffsetX ?? 0,
      currentSpec.renderOffsetY ?? 0,
      current.renderMipmap,
      current.uuidHex,
      currentSpec.special === "gradient" ? new Uint8Array([1]) : null,
      null,
      currentSpec.special === "text" ? new Uint8Array([65]) : null,
    );
    for (let index = 0; index < current.children.length; index += 1) {
      const child = current.children[index]!;
      writeNode(child, current.children[index + 1]?.id ?? 0);
    }
  };
  insertLayer.run(
    builtRoot.id,
    "",
    builtRoot.spec.type ?? 256,
    1,
    null,
    1,
    256,
    0,
    builtRoot.children[0]?.id ?? 0,
    0,
    0,
    0,
    0,
    0,
    0,
    builtRoot.uuidHex,
    null,
    null,
    null,
  );
  for (let index = 0; index < builtRoot.children.length; index += 1) {
    writeNode(builtRoot.children[index]!, builtRoot.children[index + 1]?.id ?? 0);
  }
  let trackId = 1;
  for (const entry of tracks) {
    const mixerPayload = buildMixerPayload(entry.track, (frames * 60) / frameRate);
    const mixerId = addExternal(mixerPayload);
    insertTrack.run(
      trackId,
      2000,
      trackId < tracks.length ? trackId + 1 : 0,
      uuidToBytes(entry.layer.uuidHex),
      mixerId,
      mixerId,
    );
    trackId += 1;
  }
  insertTimeline.run(1, tracks.length > 0 ? 1 : 0, 0, frames, frameRate);
  const sqliteBytes = new Uint8Array(
    (database as unknown as { serialize(): Uint8Array }).serialize(),
  );
  database.close();

  const headChunkBodyLength = 40;
  const externalChunkTotal = external.reduce((sum, entry) => sum + 16 + 56 + entry.payload.length, 0);
  const sqliteChunkPosition = 24 + 16 + headChunkBodyLength + externalChunkTotal;
  const totalSize =
    24 +
    (16 + headChunkBodyLength) +
    externalChunkTotal +
    (16 + sqliteBytes.length) +
    16;
  const out = new ByteWriter();
  out.ascii("CSFCHUNK").u64BE(totalSize).u64BE(24);
  const head = new ByteWriter();
  head.u64BE(256).u64BE(sqliteChunkPosition).u64BE(16).raw(new Uint8Array(16).fill(7));
  out.ascii("CHNKHead").u64BE(head.toBytes().length).raw(head.toBytes());
  for (const entry of external) {
    const body = new ByteWriter();
    body.u64BE(40).ascii(entry.id).u64BE(entry.payload.length).raw(entry.payload);
    out.ascii("CHNKExta").u64BE(body.toBytes().length).raw(body.toBytes());
  }
  out.ascii("CHNKSQLi").u64BE(sqliteBytes.length).raw(sqliteBytes);
  out.ascii("CHNKFoot").u64BE(0);
  return out.toBytes();
}
