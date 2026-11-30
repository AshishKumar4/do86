// Draws what the machine sends: pixels in graphical modes, characters in text modes.

import { TEXT_CELL_BYTES, type ServerMessage } from "../shared/protocol";

type Frame = Extract<ServerMessage, { type: "frame" }>;
type Text = Extract<ServerMessage, { type: "text" }>;

const CELL_WIDTH = 9;
const CELL_HEIGHT = 16;
const FONT = `${CELL_HEIGHT}px "Cascadia Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace`;

/** Code page 437, the character set of the PC text screen. */
const CP437 =
  " ☺☻♥♦♣♠•◘○◙♂♀♪♫☼►◄↕‼¶§▬↨↑↓→←∟↔▲▼" +
  " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~⌂" +
  "ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐" +
  "└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ ";

async function inflate(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export class Screen {
  private readonly context: CanvasRenderingContext2D;
  private pending: Promise<void> = Promise.resolve();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    /** Called when a frame is on the screen. */
    private readonly drawn: (sequence: number) => void,
  ) {
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("This browser has no 2D canvas");
    this.context = context;
  }

  /** Messages are drawn in the order in which they arrive. */
  show(message: Frame | Text): void {
    this.pending = this.pending
      .then(() => (message.type === "frame" ? this.frame(message) : this.text(message)))
      .catch((error: Error) => console.error("Drawing failed", error));
  }

  private resize(width: number, height: number): void {
    if (this.canvas.width === width && this.canvas.height === height) return;
    this.canvas.width = width;
    this.canvas.height = height;
  }

  private async frame(frame: Frame): Promise<void> {
    const rgb = await inflate(new Uint8Array(frame.pixels));
    this.resize(frame.width, frame.height);

    let at = 0;
    for (const rect of frame.rects) {
      const image = this.context.createImageData(rect.width, rect.height);
      const rgba = image.data;
      for (let i = 0; i < rgba.length; i += 4) {
        rgba[i] = rgb[at] ?? 0;
        rgba[i + 1] = rgb[at + 1] ?? 0;
        rgba[i + 2] = rgb[at + 2] ?? 0;
        rgba[i + 3] = 255;
        at += 3;
      }
      this.context.putImageData(image, rect.x, rect.y);
    }
    this.drawn(frame.sequence);
  }

  private async text(text: Text): Promise<void> {
    const cells = await inflate(new Uint8Array(text.cells));
    this.resize(text.columns * CELL_WIDTH, text.rows * CELL_HEIGHT);

    const context = this.context;
    context.font = FONT;
    context.textBaseline = "top";
    const colour = (at: number) => `rgb(${cells[at]},${cells[at + 1]},${cells[at + 2]})`;

    for (let row = 0; row < text.rows; row++) {
      for (let column = 0; column < text.columns; column++) {
        const at = (row * text.columns + column) * TEXT_CELL_BYTES;
        const x = column * CELL_WIDTH;
        const y = row * CELL_HEIGHT;
        context.fillStyle = colour(at + 4);
        context.fillRect(x, y, CELL_WIDTH, CELL_HEIGHT);
        const character = CP437[cells[at] ?? 0];
        if (character !== undefined && character !== " ") {
          context.fillStyle = colour(at + 1);
          context.fillText(character, x, y, CELL_WIDTH);
        }
      }
    }

    if (text.cursor && text.cursor.row < text.rows && text.cursor.column < text.columns) {
      const at = (text.cursor.row * text.columns + text.cursor.column) * TEXT_CELL_BYTES;
      context.fillStyle = colour(at + 1);
      context.fillRect(text.cursor.column * CELL_WIDTH, (text.cursor.row + 1) * CELL_HEIGHT - 2, CELL_WIDTH, 2);
    }
  }
}
