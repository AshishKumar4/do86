// The WebSocket protocol between a browser and a machine. Every message is binary and starts
// with a type byte. Multi-byte integers are little-endian.

const text = new TextEncoder();
const utf8 = new TextDecoder();

/** The stats message carries these fields as 64-bit floats, in this order. */
const ZERO_STATS = {
  uptimeSeconds: 0,
  /** What the guest executed in the last second. One that waits for something executes little. */
  instructionsPerSecond: 0,
  /** Totals since the machine started: for a look at how the engine paces the guest. */
  instructions: 0,
  turns: 0,
  clockTicks: 0,
  framesPerSecond: 0,
  frameBytesPerSecond: 0,
  generation: 0,
  jitModulesLoaded: 0,
  jitHits: 0,
  jitMisses: 0,
  /** Guest RAM in the pool of the engine, in units of 64 KiB. */
  ramPoolBlocks: 0,
  ramFreeBlocks: 0,
  ramLoads: 0,
  ramEvictions: 0,
  ramRestarts: 0,
  diskReadBytes: 0,
  diskWrittenBytes: 0,
  diskFetchedBytes: 0,
  netPacketsOut: 0,
  netPacketsIn: 0,
  netConnections: 0,
  checkpoints: 0,
  lastCheckpointMs: 0,
  /** The guest RAM that the last checkpoint wrote, in units of 64 KiB. */
  lastCheckpointBlocks: 0,
  // New fields go here, at the end: a page that is open across a deployment reads the
  // fields that it knows and ignores the rest
  /** The share of the time that the engine computes, 0 to 1. The rest it waits. */
  busyShare: 0,
  /** The size of the loaded JIT modules as WebAssembly. */
  jitModuleBytes: 0,
  /** Instructions that were interpreted, and of those the ones whose compiled code was not loaded. */
  interpretedInstructions: 0,
  unavailableInstructions: 0,
  /** Pages with compiled code that left the pool: their code is generated again. */
  ramEvictedCodePages: 0,
  /** The size of the memory of the emulator. */
  wasmBytes: 0,
  /** The size of the loaded JIT modules that have run. */
  jitRanBytes: 0,
  /** How many times a loaded module was not run, because as much has run as an engine may. */
  jitOverLimit: 0,
};

export type Stats = typeof ZERO_STATS;

const isStatField = (name: string): name is keyof Stats => name in ZERO_STATS;
const STAT_FIELDS = Object.keys(ZERO_STATS).filter(isStatField);
const STATS_BYTES = STAT_FIELDS.length * 8;

/** A complete stats record from a partial one; fields that are absent are 0. */
export function statsFrom(values: Partial<Stats>): Stats {
  return { ...ZERO_STATS, ...values };
}

export const MACHINE_STATES = ["starting", "restoring", "running", "saving", "optimizing", "stopped", "failed"] as const;
export type MachineState = (typeof MACHINE_STATES)[number];

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The most that one serial message from a client carries. */
export const MAX_SERIAL_INPUT_BYTES = 4096;

/** A character cell of the text screen: CP437 code and 24-bit colours. */
export const TEXT_CELL_BYTES = 7;

export type ServerMessage =
  | {
      type: "frame";
      /** The frame holds the whole screen. */
      keyframe: boolean;
      width: number;
      height: number;
      rects: Rect[];
      /** deflate-raw of the RGB pixels of all rects, row by row, in order. */
      pixels: Uint8Array;
    }
  | {
      type: "text";
      columns: number;
      rows: number;
      cursor: { row: number; column: number } | null;
      /** deflate-raw of rows x columns cells of TEXT_CELL_BYTES: character, foreground, background. */
      cells: Uint8Array;
    }
  | { type: "status"; state: MachineState; detail: string }
  | { type: "serial"; data: Uint8Array }
  | { type: "stats"; stats: Stats }
  | { type: "pointer"; absolute: boolean };

export type ClientMessage =
  /** A set 1 scancode; extended keys have 0xE0 in the high byte. */
  | { type: "key"; down: boolean; scancode: number }
  | { type: "mouseMove"; dx: number; dy: number }
  /** Position as a fraction of the screen, 0 to 65535 on both axes. */
  | { type: "mousePosition"; x: number; y: number }
  /** Bit 0 left, bit 1 middle, bit 2 right. */
  | { type: "mouseButtons"; buttons: number }
  | { type: "mouseWheel"; dy: number }
  | { type: "serial"; data: Uint8Array }
  /** The client has drawn a frame or a text screen. It gets only a few more before it says so. */
  | { type: "ack" }
  | { type: "refresh" }
  | { type: "stats"; subscribe: boolean }
  /**
   * The browser is there. An engine gets a new budget of cpu time with every message that comes
   * in, and a browser that only watches a screen that does not change sends none otherwise.
   */
  | { type: "alive" };

/** How often a client says that it is there. */
export const ALIVE_INTERVAL_MS = 5000;

const SERVER_TYPES = { frame: 1, text: 2, status: 3, serial: 4, stats: 5, pointer: 6 } as const;
const CLIENT_TYPES = {
  key: 1,
  mouseMove: 2,
  mousePosition: 3,
  mouseButtons: 4,
  mouseWheel: 5,
  serial: 7,
  ack: 8,
  refresh: 9,
  stats: 10,
  alive: 11,
} as const;

const FRAME_HEADER_BYTES = 8;
const RECT_BYTES = 8;
const TEXT_HEADER_BYTES = 8;
const NO_CURSOR = 0xffff;

function withPayload(header: Uint8Array, payload: Uint8Array): Uint8Array<ArrayBuffer> {
  const message = new Uint8Array(header.length + payload.length);
  message.set(header);
  message.set(payload, header.length);
  return message;
}

export function encodeServerMessage(message: ServerMessage): Uint8Array<ArrayBuffer> {
  switch (message.type) {
    case "frame": {
      const header = new Uint8Array(FRAME_HEADER_BYTES + message.rects.length * RECT_BYTES);
      const view = new DataView(header.buffer);
      view.setUint8(0, SERVER_TYPES.frame);
      view.setUint8(1, message.keyframe ? 1 : 0);
      view.setUint16(2, message.width, true);
      view.setUint16(4, message.height, true);
      view.setUint16(6, message.rects.length, true);
      message.rects.forEach((rect, i) => {
        const at = FRAME_HEADER_BYTES + i * RECT_BYTES;
        view.setUint16(at, rect.x, true);
        view.setUint16(at + 2, rect.y, true);
        view.setUint16(at + 4, rect.width, true);
        view.setUint16(at + 6, rect.height, true);
      });
      return withPayload(header, message.pixels);
    }
    case "text": {
      const header = new Uint8Array(TEXT_HEADER_BYTES);
      const view = new DataView(header.buffer);
      view.setUint8(0, SERVER_TYPES.text);
      view.setUint8(1, message.columns);
      view.setUint8(2, message.rows);
      view.setUint16(4, message.cursor ? message.cursor.row : NO_CURSOR, true);
      view.setUint16(6, message.cursor ? message.cursor.column : NO_CURSOR, true);
      return withPayload(header, message.cells);
    }
    case "status":
      return withPayload(
        Uint8Array.of(SERVER_TYPES.status, MACHINE_STATES.indexOf(message.state)),
        text.encode(message.detail),
      );
    case "serial":
      return withPayload(Uint8Array.of(SERVER_TYPES.serial), message.data);
    case "stats": {
      const data = new Uint8Array(1 + STATS_BYTES);
      const view = new DataView(data.buffer);
      view.setUint8(0, SERVER_TYPES.stats);
      let at = 1;
      for (const field of STAT_FIELDS) {
        view.setFloat64(at, message.stats[field], true);
        at += 8;
      }
      return data;
    }
    case "pointer":
      return Uint8Array.of(SERVER_TYPES.pointer, message.absolute ? 1 : 0);
  }
}

/** Returns null for a message that is not part of the protocol. */
export function decodeServerMessage(data: Uint8Array): ServerMessage | null {
  if (data.length === 0) return null;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);

  switch (data[0]) {
    case SERVER_TYPES.frame: {
      if (data.length < FRAME_HEADER_BYTES) return null;
      const rectCount = view.getUint16(6, true);
      const pixelsAt = FRAME_HEADER_BYTES + rectCount * RECT_BYTES;
      if (data.length < pixelsAt) return null;
      const rects: Rect[] = [];
      for (let i = 0; i < rectCount; i++) {
        const at = FRAME_HEADER_BYTES + i * RECT_BYTES;
        rects.push({
          x: view.getUint16(at, true),
          y: view.getUint16(at + 2, true),
          width: view.getUint16(at + 4, true),
          height: view.getUint16(at + 6, true),
        });
      }
      return {
        type: "frame",
        keyframe: view.getUint8(1) === 1,
        width: view.getUint16(2, true),
        height: view.getUint16(4, true),
        rects,
        pixels: data.subarray(pixelsAt),
      };
    }
    case SERVER_TYPES.text: {
      if (data.length < TEXT_HEADER_BYTES) return null;
      const row = view.getUint16(4, true);
      const column = view.getUint16(6, true);
      return {
        type: "text",
        columns: view.getUint8(1),
        rows: view.getUint8(2),
        cursor: row === NO_CURSOR ? null : { row, column },
        cells: data.subarray(TEXT_HEADER_BYTES),
      };
    }
    case SERVER_TYPES.status: {
      const state = MACHINE_STATES[data[1] ?? -1];
      if (state === undefined) return null;
      return { type: "status", state, detail: utf8.decode(data.subarray(2)) };
    }
    case SERVER_TYPES.serial:
      return { type: "serial", data: data.subarray(1) };
    case SERVER_TYPES.stats: {
      // A sender of another version has more fields at the end, or fewer
      const stats = { ...ZERO_STATS };
      let at = 1;
      for (const field of STAT_FIELDS) {
        if (at + 8 > data.length) break;
        stats[field] = view.getFloat64(at, true);
        at += 8;
      }
      return { type: "stats", stats };
    }
    case SERVER_TYPES.pointer:
      return { type: "pointer", absolute: data[1] === 1 };
    default:
      return null;
  }
}

export function encodeClientMessage(message: ClientMessage): Uint8Array<ArrayBuffer> {
  switch (message.type) {
    case "key": {
      const data = new Uint8Array(4);
      const view = new DataView(data.buffer);
      view.setUint8(0, CLIENT_TYPES.key);
      view.setUint8(1, message.down ? 1 : 0);
      view.setUint16(2, message.scancode, true);
      return data;
    }
    case "mouseMove":
    case "mousePosition": {
      const data = new Uint8Array(5);
      const view = new DataView(data.buffer);
      if (message.type === "mouseMove") {
        view.setUint8(0, CLIENT_TYPES.mouseMove);
        view.setInt16(1, message.dx, true);
        view.setInt16(3, message.dy, true);
      } else {
        view.setUint8(0, CLIENT_TYPES.mousePosition);
        view.setUint16(1, message.x, true);
        view.setUint16(3, message.y, true);
      }
      return data;
    }
    case "mouseButtons":
      return Uint8Array.of(CLIENT_TYPES.mouseButtons, message.buttons);
    case "mouseWheel": {
      const data = new Uint8Array(3);
      new DataView(data.buffer).setInt16(1, message.dy, true);
      data[0] = CLIENT_TYPES.mouseWheel;
      return data;
    }
    case "serial":
      return withPayload(Uint8Array.of(CLIENT_TYPES.serial), message.data);
    case "ack":
      return Uint8Array.of(CLIENT_TYPES.ack);
    case "refresh":
      return Uint8Array.of(CLIENT_TYPES.refresh);
    case "stats":
      return Uint8Array.of(CLIENT_TYPES.stats, message.subscribe ? 1 : 0);
    case "alive":
      return Uint8Array.of(CLIENT_TYPES.alive);
  }
}

/** Returns null for a message that is not part of the protocol. */
export function decodeClientMessage(data: Uint8Array): ClientMessage | null {
  if (data.length === 0) return null;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);

  switch (data[0]) {
    case CLIENT_TYPES.key:
      if (data.length !== 4) return null;
      return { type: "key", down: data[1] === 1, scancode: view.getUint16(2, true) };
    case CLIENT_TYPES.mouseMove:
      if (data.length !== 5) return null;
      return { type: "mouseMove", dx: view.getInt16(1, true), dy: view.getInt16(3, true) };
    case CLIENT_TYPES.mousePosition:
      if (data.length !== 5) return null;
      return { type: "mousePosition", x: view.getUint16(1, true), y: view.getUint16(3, true) };
    case CLIENT_TYPES.mouseButtons:
      if (data.length !== 2) return null;
      return { type: "mouseButtons", buttons: view.getUint8(1) & 7 };
    case CLIENT_TYPES.mouseWheel:
      if (data.length !== 3) return null;
      return { type: "mouseWheel", dy: view.getInt16(1, true) };
    case CLIENT_TYPES.serial:
      // What a terminal sends at once; more would only wait in memory for the guest
      if (data.length > 1 + MAX_SERIAL_INPUT_BYTES) return null;
      return { type: "serial", data: data.subarray(1) };
    case CLIENT_TYPES.ack:
      return { type: "ack" };
    case CLIENT_TYPES.refresh:
      return { type: "refresh" };
    case CLIENT_TYPES.stats:
      if (data.length !== 2) return null;
      return { type: "stats", subscribe: data[1] === 1 };
    case CLIENT_TYPES.alive:
      return { type: "alive" };
    default:
      return null;
  }
}
