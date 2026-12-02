// The screen of the machine, as messages for the browsers that watch it.
//
// The display device reports the regions that it redrew. They are compared tile by tile with
// what the browsers already have, and only tiles that differ are sent, deflated.

import { deflateRawSync } from "node:zlib";
import type { ScreenAdapter, ScreenLayer } from "../../vendor/stratum/libv86.mjs";
import { TEXT_CELL_BYTES, type Rect, type ServerMessage } from "../shared/protocol";

const TILE_WIDTH = 64;
const TILE_HEIGHT = 16;
/** Screens larger than this are not sent. */
const MAX_PIXELS = 1920 * 1200;
/**
 * One frame carries about this many pixels, up to a band of tiles more; what is left of a larger
 * change follows in the next frames. Packing a whole screen takes tens of milliseconds in which
 * the guest does not execute, and a guest that redraws all the time would pay that thirty times
 * a second. A planar screen is small and goes out whole, and so does the first frame for a
 * browser that connects.
 */
const FRAME_PIXELS_MAX = 128 * 1024;
/** Fast compression: the cost is paid on every frame. */
const DEFLATE = { level: 1 } as const;

type Message = Extract<ServerMessage, { type: "frame" | "text" }>;

/**
 * A layer that the device drew, and where its picture is in the memory of the emulator. The
 * array that the device passes is of no use later: when the memory grows it is detached, and
 * the device passes a new one only with the next thing that the guest draws.
 */
interface Drawn {
  layer: ScreenLayer;
  offset: number;
  pixels: number;
}

export class Display implements ScreenAdapter {
  private graphical = false;

  private width = 0;
  private height = 0;
  /** The pixels that the browsers have, in the byte order of the device (RGBA). */
  private shown = new Uint32Array(0);
  private rects: Rect[] = [];
  private pixels = new Uint8Array(0);
  private pixelBytes = 0;
  /** What the device drew last, and the rows of the screen that the browsers may not have yet. */
  private layers: Drawn[] = [];
  private pendingTop = 0;
  private pendingBottom = 0;
  /** The row where the last frame stopped: the next one goes on from there. */
  private pendingFrom = 0;

  private columns = 0;
  private rows = 0;
  private cells = new Uint8Array(0);
  private cursor = { row: 0, column: 0, visible: true };
  private textChanged = false;

  /**
   * `fillBuffer` makes the display device report what it redrew, through update_buffer.
   * `memory` is the memory of the emulator as it is now.
   */
  constructor(
    private readonly fillBuffer: () => void,
    private readonly memory: () => ArrayBuffer,
  ) {
    this.set_size_text(80, 25);
  }

  /**
   * What changed on the screen since the last call, or null if nothing did. `whole`: all of
   * it, however much: for the first picture of a machine, which its viewers would else see
   * grow band by band.
   */
  capture(whole = false): Message | null {
    this.rects = [];
    this.pixelBytes = 0;
    this.fillBuffer();

    if (!this.graphical) {
      if (!this.textChanged) return null;
      this.textChanged = false;
      return this.text();
    }
    this.takePending(whole ? Infinity : FRAME_PIXELS_MAX * 3);
    if (this.rects.length === 0) return null;
    return this.frame(false, this.rects, this.pixels.subarray(0, this.pixelBytes));
  }

  /** The whole screen as the browsers have it, for a browser that joins. */
  snapshot(): Message | null {
    if (!this.graphical) return this.text();
    if (this.shown.length === 0) return null;

    const rgb = new Uint8Array(this.width * this.height * 3);
    copyRgb(this.shown, 0, this.width, this.width, this.height, rgb, 0);
    return this.frame(true, [{ x: 0, y: 0, width: this.width, height: this.height }], rgb);
  }

  private frame(keyframe: boolean, rects: Rect[], rgb: Uint8Array): Message {
    return {
      type: "frame",
      keyframe,
      width: this.width,
      height: this.height,
      rects,
      pixels: deflateRawSync(rgb, DEFLATE),
    };
  }

  private text(): Message {
    return {
      type: "text",
      columns: this.columns,
      rows: this.rows,
      cursor: this.cursor.visible ? { row: this.cursor.row, column: this.cursor.column } : null,
      cells: deflateRawSync(this.cells, DEFLATE),
    };
  }

  update_buffer(layers: ScreenLayer[]): void {
    if (this.shown.length === 0) return;
    this.layers = layers.map((layer) => ({
      layer,
      offset: layer.image_data.data.byteOffset,
      pixels: layer.image_data.data.byteLength >> 2,
    }));
    for (const layer of layers) {
      const { top, height } = this.visibleRows(layer);
      if (top >= height) continue;
      const empty = this.pendingTop >= this.pendingBottom;
      this.pendingTop = empty ? layer.screen_y + top : Math.min(this.pendingTop, layer.screen_y + top);
      this.pendingBottom = empty ? layer.screen_y + height : Math.max(this.pendingBottom, layer.screen_y + height);
    }
  }

  /** The rows of a layer that are on the screen and in its buffer: a guest that pans puts layers partly outside. */
  private visibleRows(layer: ScreenLayer): { top: number; height: number } {
    return {
      top: Math.max(0, -layer.screen_y, -layer.buffer_y),
      height: Math.min(layer.buffer_height, this.height - layer.screen_y, layer.image_data.height - layer.buffer_y),
    };
  }

  /** Compare the pending rows with what the browsers have and take what differs, up to `budget` bytes of pixels. */
  private takePending(budget: number): void {
    const [only] = this.layers;
    if (!only) return;
    if (this.layers.length > 1) {
      for (const drawn of this.layers) {
        const rows = this.visibleRows(drawn.layer);
        this.takeRows(drawn, rows.top, rows.height, Infinity);
      }
      this.pendingTop = 0;
      this.pendingBottom = 0;
      return;
    }
    // One layer is a window into a picture of the whole screen, of which the device redraws
    // parts: the rows that wait can lie outside the window of its last update. From where the
    // last frame stopped to the end, then from the start: rows that change all the time do not
    // keep the others waiting
    const from = this.pendingFrom > this.pendingTop && this.pendingFrom < this.pendingBottom ? this.pendingFrom : this.pendingTop;
    const screenY = only.layer.screen_y;
    const stopped = this.takeRows(only, from - screenY, this.pendingBottom - screenY, budget);
    if (stopped !== null) {
      this.pendingFrom = stopped;
      return;
    }
    if (from > this.pendingTop) {
      this.pendingFrom = this.pendingTop;
      if (this.pixelBytes >= budget) return;
      const stoppedBefore = this.takeRows(only, this.pendingTop - screenY, from - screenY, budget);
      if (stoppedBefore !== null) {
        this.pendingFrom = stoppedBefore;
        return;
      }
    }
    this.pendingTop = 0;
    this.pendingBottom = 0;
    this.pendingFrom = 0;
  }

  /**
   * Take what differs in the rows `top` to `bottom` of a layer, counted from its first row,
   * until `limit` bytes of pixels are taken. Returns the row of the screen to go on from, or
   * null if it got to the end.
   */
  private takeRows({ layer, offset, pixels }: Drawn, top: number, bottom: number, limit: number): number | null {
    const source = new Uint32Array(this.memory(), offset, pixels);
    const stride = layer.image_data.width;
    const left = Math.max(0, -layer.screen_x, -layer.buffer_x);
    const width = Math.min(layer.buffer_width, this.width - layer.screen_x, stride - layer.buffer_x);
    const first = Math.max(top, -layer.screen_y, -layer.buffer_y);
    const end = Math.min(bottom, this.height - layer.screen_y, layer.image_data.height - layer.buffer_y);

    for (let bandY = first; bandY < end; bandY += TILE_HEIGHT) {
      const bandHeight = Math.min(TILE_HEIGHT, end - bandY);
      const sourceAt = (layer.buffer_y + bandY) * stride + layer.buffer_x;
      const y = layer.screen_y + bandY;
      // Tiles that changed and lie next to each other go out as one rect
      let runStart = -1;
      const endRun = (runEnd: number) => {
        if (runStart < 0) return;
        const rect = { x: layer.screen_x + runStart, y, width: runEnd - runStart, height: bandHeight };
        this.take(source, sourceAt + runStart, stride, rect);
        runStart = -1;
      };

      for (let tileX = left; tileX < width; tileX += TILE_WIDTH) {
        const tileWidth = Math.min(TILE_WIDTH, width - tileX);
        if (this.tileDiffers(source, sourceAt + tileX, stride, y * this.width + layer.screen_x + tileX, tileWidth, bandHeight)) {
          if (runStart < 0) runStart = tileX;
        } else {
          endRun(tileX);
        }
      }
      endRun(width);

      if (this.pixelBytes >= limit && bandY + bandHeight < end) return y + bandHeight;
    }
    return null;
  }

  private tileDiffers(
    source: Uint32Array,
    sourceAt: number,
    stride: number,
    shownAt: number,
    width: number,
    height: number,
  ): boolean {
    const shown = this.shown;
    for (let y = 0; y < height; y++) {
      const from = sourceAt + y * stride;
      const to = shownAt + y * this.width;
      for (let x = 0; x < width; x++) {
        if (source[from + x] !== shown[to + x]) return true;
      }
    }
    return false;
  }

  /** Record a changed region: it goes to the browsers and becomes what they have. */
  private take(source: Uint32Array, sourceAt: number, stride: number, rect: Rect): void {
    for (let y = 0; y < rect.height; y++) {
      const from = sourceAt + y * stride;
      this.shown.set(source.subarray(from, from + rect.width), (rect.y + y) * this.width + rect.x);
    }
    this.pixelBytes = copyRgb(source, sourceAt, stride, rect.width, rect.height, this.pixels, this.pixelBytes);
    this.rects.push(rect);
  }

  set_mode(graphical: boolean): void {
    // The device says its mode again whenever the guest enables the display, and draws nothing
    // again for it: what the browsers have stays right
    if (graphical === this.graphical) return;
    this.graphical = graphical;
    // The browsers showed the other mode, so they have nothing of this one
    this.textChanged = true;
    this.shown.fill(0);
    this.pendingTop = 0;
    this.pendingBottom = this.height;
  }

  set_size_graphical(width: number, height: number): void {
    if (width === this.width && height === this.height) return;
    const visible = width > 0 && height > 0 && width * height <= MAX_PIXELS;
    this.width = visible ? width : 0;
    this.height = visible ? height : 0;
    // No pixel of the device is 0 (alpha is always set), so everything counts as changed
    this.shown = new Uint32Array(this.width * this.height);
    this.pixels = new Uint8Array(this.width * this.height * 3);
    // The device has a new picture, of which it has drawn nothing yet
    this.layers = [];
    this.pendingTop = 0;
    this.pendingBottom = this.height;
  }

  set_size_text(columns: number, rows: number): void {
    if (columns === this.columns && rows === this.rows) return;
    this.columns = columns;
    this.rows = rows;
    this.cells = new Uint8Array(columns * rows * TEXT_CELL_BYTES);
    this.textChanged = true;
  }

  put_char(row: number, column: number, character: number, _blinking: number, background: number, foreground: number): void {
    if (row >= this.rows || column >= this.columns) return;
    const at = (row * this.columns + column) * TEXT_CELL_BYTES;
    const cells = this.cells;
    cells[at] = character;
    cells[at + 1] = foreground >> 16;
    cells[at + 2] = foreground >> 8;
    cells[at + 3] = foreground;
    cells[at + 4] = background >> 16;
    cells[at + 5] = background >> 8;
    cells[at + 6] = background;
    this.textChanged = true;
  }

  update_cursor(row: number, column: number): void {
    if (row === this.cursor.row && column === this.cursor.column) return;
    this.cursor.row = row;
    this.cursor.column = column;
    this.textChanged = true;
  }

  update_cursor_scanline(start: number, end: number): void {
    // The device hides the cursor by giving it no scanlines
    const visible = start <= end;
    if (visible === this.cursor.visible) return;
    this.cursor.visible = visible;
    this.textChanged = true;
  }

  clear_screen(): void {
    this.cells.fill(0);
    this.textChanged = true;
  }

  // The browsers draw text with their own font and at their own scale
  set_scale(): void {}
  set_font_bitmap(): void {}
  set_font_page(): void {}
  clear_text_state(): void {}
  destroy(): void {}
  pause(): void {}
  continue(): void {}
}

/** Append the pixels of a region, without their alpha bytes, to `into` at `at`. Returns the new end. */
function copyRgb(
  source: Uint32Array,
  sourceAt: number,
  stride: number,
  width: number,
  height: number,
  into: Uint8Array,
  at: number,
): number {
  for (let y = 0; y < height; y++) {
    const from = sourceAt + y * stride;
    for (let x = 0; x < width; x++) {
      const pixel = source[from + x] ?? 0;
      into[at] = pixel;
      into[at + 1] = pixel >> 8;
      into[at + 2] = pixel >> 16;
      at += 3;
    }
  }
  return at;
}
