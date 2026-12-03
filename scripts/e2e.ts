// Runs machines on a deployment and checks what they do, the way a browser would see it.
//
//   bun scripts/e2e.ts <host> [--os a,b,c] [--seconds 180] [--only boot] [--cold]
//
// For every system: create a machine, connect, wait until it shows what the system is expected
// to show. For Linux, which has a shell on its serial port, also: run a command, reach the
// network, save and stop the machine and continue it, and load the engine again with the code
// that the JIT generated. The last screen of every machine is written to .scratch/e2e.

import { mkdir } from "node:fs/promises";
import { deflateSync, inflateRawSync } from "node:zlib";
import { parseArgs } from "node:util";
import { CATALOG } from "../src/shared/catalog";
import {
  ALIVE_INTERVAL_MS,
  TEXT_CELL_BYTES,
  decodeServerMessage,
  encodeClientMessage,
  type ClientMessage,
  type MachineState,
  type Stats,
} from "../src/shared/protocol";

const RESETS_TOLERATED = 2;
const { values: options, positionals } = parseArgs({
  args: Bun.argv.slice(2),
  allowPositionals: true,
  options: {
    os: { type: "string", default: Object.keys(CATALOG).join(",") },
    seconds: { type: "string", default: "180" },
    only: { type: "string" },
    /** Where the results and the last screens go, under .scratch. */
    out: { type: "string", default: "e2e" },
    /** A file with a machine to test in place of the catalog: { "spec": ... }. Its name in the results is "custom". */
    spec: { type: "string" },
    /** After a system has booted, publish it as the snapshot of its kind and start a second machine from that. Needs DO86_ADMIN_TOKEN. */
    publish: { type: "boolean", default: false },
    /** Boot every system from its images, also where a snapshot of it exists: as a machine of its own kind. */
    cold: { type: "boolean", default: false },
    /** Print the state of each machine every 30 s while it boots. */
    watch: { type: "boolean", default: false },
    parallel: { type: "string", default: "6" },
  },
});
const host = positionals[0];
if (!host) throw new Error("Usage: bun scripts/e2e.ts <host> [--os a,b] [--seconds 180] [--only boot]");


const run = crypto.randomUUID().slice(0, 6);
const out = new URL(`../.scratch/${options.out}/`, import.meta.url).pathname;
const bootSeconds = Number(options.seconds);

const ENTER = 0x1c;
const KEY_B = 0x30;

/**
 * What a system shows when it has booted: text on the screen or the serial port, or a graphical
 * mode. `keys`: what to press when the screen shows a boot menu.
 */
const BOOTED: Record<
  string,
  {
    screen?: RegExp;
    serial?: RegExp;
    graphicalWidth?: number;
    /** The serial port is a POSIX shell once the system has booted. */
    shell?: boolean;
    /** The part of a graphical screen that is not black, at least. A desktop: 0.2, the default. */
    lit?: number;
    /** False for a graphical system that shows no pointer. */
    pointer?: false;
    /** The system never comes to rest: it is published while it is busy. */
    restless?: true;
    /**
     * Keys for what a system asks in a graphical mode, where the test cannot read the question:
     * one each time the screen has stood still for PROMPT_STILL_MS. Only while the system boots.
     */
    graphicalPrompts?: number[];
    keys?: Array<{ when: RegExp; scancode: number }>;
  }
> = {
  kolibri: { graphicalWidth: 800 },
  linux: { serial: /~% $/, shell: true },
  freedos: { screen: /A:\\>|FreeDOS/ },
  // The prompt of its shell on the screen: a machine from a snapshot prints nothing else again
  aqeous: { screen: />\s*$/, restless: true },
  reactos: { graphicalWidth: 640 },
  haiku: { graphicalWidth: 640, keys: [{ when: /Select an OS from the menu/, scancode: ENTER }] },
  serenity: { graphicalWidth: 640 },
  dsl: { graphicalWidth: 800, keys: [{ when: /boot:/, scancode: ENTER }] },
  tinycore: { graphicalWidth: 800, keys: [{ when: /boot:\s*$/, scancode: ENTER }] },
  // Shows its boot on a 1024x768 console, which is mostly black, then the desktop
  slax: { graphicalWidth: 1024 },
  antix: { graphicalWidth: 1024 },
  lubuntu: { graphicalWidth: 1024 },
  slitaz: { graphicalWidth: 800 },
  linux4: { serial: /~% $/, shell: true },
  openbsd: { screen: /login:/ },
  netbsd: { screen: /login:/ },
  freebsd: { screen: /login:/ },
  // Asks for its boot device, user, screen and mouse; each prompt shows its default in brackets
  // Asks for the mouse port when it has switched to graphics: the desktop comes after that
  plan9: { graphicalWidth: 640, keys: [{ when: /\[[^\]]*\]:?\s*$/, scancode: ENTER }], graphicalPrompts: [ENTER] },
  minix: { screen: /login:/, keys: [{ when: /Choose an option/, scancode: ENTER }] },
  helenos: { graphicalWidth: 640 },
  redox: { serial: /redox login:/, keys: [{ when: /Arrow keys and enter select mode/, scancode: ENTER }] },
  toaruos: { graphicalWidth: 640, keys: [{ when: /Press <Enter>/, scancode: ENTER }] },
  // Boots to a console on an 800x600 framebuffer
  tilck: {
    graphicalWidth: 800,
    lit: 0.02,
    pointer: false,
    keys: [
      { when: /b\) Boot\s+>$/, scancode: KEY_B },
      { when: /b\) Boot\s+> b$/, scancode: ENTER },
    ],
  },
  mikeos: { screen: /MikeOS/ },
  elks: { screen: /login:|# $/m },
};

const api = (id: string, action = "") => `https://${host}/api/machines/${id}${action && `/${action}`}`;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

class Viewer {
  state: MachineState | "disconnected" = "disconnected";
  detail = "";
  statuses: string[] = [];
  serial = "";
  stats: Stats | null = null;
  graphical = false;
  /** The guest has an absolute pointing device: the browser tells it where the pointer is. */
  absolutePointer = false;
  width = 0;
  height = 0;
  frames = 0;
  private rgb = new Uint8Array(0);
  private columns = 0;
  private rows = 0;
  private cells = new Uint8Array(0);
  private socket: WebSocket | null = null;
  /** The test closed the connection itself. */
  private closed = false;
  private readonly startedAt = Date.now();

  constructor(readonly id: string) {}

  connect(): Promise<void> {
    this.closed = false;
    const socket = new WebSocket(`wss://${host}/api/machines/${this.id}/socket`);
    socket.binaryType = "arraybuffer";
    this.socket = socket;
    const opened = Promise.withResolvers<void>();
    socket.addEventListener("open", () => {
      this.send({ type: "stats", subscribe: true });
      opened.resolve();
    });
    const alive = setInterval(() => this.send({ type: "alive" }), ALIVE_INTERVAL_MS);
    socket.addEventListener("close", () => clearInterval(alive));
    socket.addEventListener("error", () => opened.reject(new Error(`${this.id}: the WebSocket failed`)));
    socket.addEventListener("close", (event) => {
      this.note(`closed ${event.code} ${event.reason}`);
      if (this.socket !== socket) return;
      // Like the browser: a machine that stopped or failed stays so, any other connection comes back
      const reconnect = !this.closed && this.state !== "failed" && !(this.state === "stopped" && this.detail !== "");
      this.state = "disconnected";
      if (reconnect) setTimeout(() => void this.connect().catch(() => {}), 500);
    });
    socket.addEventListener("message", (event) => {
      if (event.data instanceof ArrayBuffer) this.receive(new Uint8Array(event.data));
    });
    return opened.promise;
  }

  close(): void {
    this.closed = true;
    this.socket?.close();
    this.socket = null;
  }

  send(message: ClientMessage): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(encodeClientMessage(message));
  }

  private note(text: string): void {
    this.statuses.push(`+${((Date.now() - this.startedAt) / 1000).toFixed(1)}s ${text}`);
  }

  private receive(data: Uint8Array): void {
    const message = decodeServerMessage(data);
    switch (message?.type) {
      case "status":
        this.state = message.state;
        this.detail = message.detail;
        this.note(`${message.state} ${message.detail}`);
        break;
      case "serial":
        this.serial += new TextDecoder().decode(message.data);
        break;
      case "stats":
        this.stats = message.stats;
        break;
      case "pointer":
        this.absolutePointer = message.absolute;
        break;
      case "frame": {
        this.graphical = true;
        this.frames++;
        if (message.width !== this.width || message.height !== this.height) {
          this.width = message.width;
          this.height = message.height;
          this.rgb = new Uint8Array(this.width * this.height * 3);
        }
        const pixels = inflateRawSync(message.pixels);
        let at = 0;
        for (const rect of message.rects) {
          for (let y = 0; y < rect.height; y++) {
            const row = pixels.subarray(at, at + rect.width * 3);
            this.rgb.set(row, ((rect.y + y) * this.width + rect.x) * 3);
            at += rect.width * 3;
          }
        }
        this.send({ type: "ack" });
        break;
      }
      case "text":
        this.graphical = false;
        this.columns = message.columns;
        this.rows = message.rows;
        this.cells = inflateRawSync(message.cells);
        this.send({ type: "ack" });
        break;
    }
  }

  /** The text screen, one line per row. Empty in a graphical mode. */
  screenText(): string {
    if (this.graphical) return "";
    const lines: string[] = [];
    for (let row = 0; row < this.rows; row++) {
      let line = "";
      for (let column = 0; column < this.columns; column++) {
        const code = this.cells[(row * this.columns + column) * TEXT_CELL_BYTES] ?? 0;
        line += code >= 0x20 && code < 0x7f ? String.fromCharCode(code) : " ";
      }
      lines.push(line.trimEnd());
    }
    return lines.join("\n").trimEnd();
  }

  /** A copy of the graphical screen, for `changedIn`. */
  picture(): Uint8Array {
    return this.rgb.slice();
  }

  /** Whether a pixel of a part of the screen differs from an earlier picture. The part is given in fractions of the screen. */
  changedIn(before: Uint8Array, left: number, top: number, right: number, bottom: number): boolean {
    if (before.length !== this.rgb.length) return true;
    for (let y = Math.floor(top * this.height); y < Math.min(this.height, Math.ceil(bottom * this.height)); y++) {
      const from = (y * this.width + Math.floor(left * this.width)) * 3;
      const to = (y * this.width + Math.min(this.width, Math.ceil(right * this.width))) * 3;
      for (let i = from; i < to; i++) if (before[i] !== this.rgb[i]) return true;
    }
    return false;
  }

  /** The fraction of the graphical screen that is not black. */
  litFraction(): number {
    if (this.rgb.length === 0) return 0;
    let lit = 0;
    for (let i = 0; i < this.rgb.length; i += 3) {
      if ((this.rgb[i] ?? 0) + (this.rgb[i + 1] ?? 0) + (this.rgb[i + 2] ?? 0) > 24) lit++;
    }
    return lit / (this.rgb.length / 3);
  }

  /** The fraction of the graphical screen that is not of its most common colour. An empty desktop has almost none. */
  detailFraction(): number {
    const counts = new Map<number, number>();
    let sampled = 0;
    for (let i = 0; i < this.rgb.length; i += 12) {
      const colour = ((this.rgb[i] ?? 0) << 16) | ((this.rgb[i + 1] ?? 0) << 8) | (this.rgb[i + 2] ?? 0);
      counts.set(colour, (counts.get(colour) ?? 0) + 1);
      sampled++;
    }
    if (sampled === 0) return 0;
    return 1 - Math.max(...counts.values()) / sampled;
  }

  /** The graphical screen as a PNG file. */
  png(): Uint8Array | null {
    if (!this.graphical || this.width === 0) return null;
    const raw = new Uint8Array((this.width * 3 + 1) * this.height);
    for (let y = 0; y < this.height; y++) {
      raw.set(this.rgb.subarray(y * this.width * 3, (y + 1) * this.width * 3), y * (this.width * 3 + 1) + 1);
    }
    const header = new Uint8Array(13);
    const view = new DataView(header.buffer);
    view.setUint32(0, this.width);
    view.setUint32(4, this.height);
    header.set([8, 2, 0, 0, 0], 8); // 8 bits per channel, RGB
    const chunk = (type: string, data: Uint8Array) => {
      const body = new Uint8Array(4 + data.length);
      body.set(new TextEncoder().encode(type));
      body.set(data, 4);
      const framed = new Uint8Array(12 + data.length);
      const frame = new DataView(framed.buffer);
      frame.setUint32(0, data.length);
      framed.set(body, 4);
      frame.setUint32(8 + data.length, Bun.hash.crc32(body));
      return framed;
    };
    return Buffer.concat([
      Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
      chunk("IHDR", header),
      chunk("IDAT", deflateSync(raw)),
      chunk("IEND", new Uint8Array(0)),
    ]);
  }

  /** Wait until `reached` holds. Returns false after `seconds`, or when the machine fails. */
  async until(reached: () => boolean, seconds: number): Promise<boolean> {
    const deadline = Date.now() + seconds * 1000;
    while (Date.now() < deadline) {
      if (reached()) return true;
      if (this.state === "failed") return false;
      await sleep(250);
    }
    return reached();
  }

  /** Type a line on the serial port and wait for text in what the port answers. */
  async shell(command: string, expected: RegExp, seconds: number): Promise<string | null> {
    const from = this.serial.length;
    this.send({ type: "serial", data: new TextEncoder().encode(`${command}\n`) });
    const found = await this.until(() => expected.test(this.serial.slice(from)), seconds);
    return found ? this.serial.slice(from) : null;
  }
}

interface Result {
  os: string;
  id: string;
  checks: Record<string, string>;
  /** What showed that the system had booted: its serial port, its text screen or a graphical screen. */
  bootedBy: "serial" | "text" | "graphics" | null;
  /** How long the system took to boot, or null if it did not. */
  bootSeconds: number | null;
  ok: boolean;
  statuses: string[];
  screen: string;
  serialTail: string;
  stats: Stats | null;
  /** What the machine recorded about failed invocations of its engine. */
  failures: string[];
}

async function act(id: string, action: string): Promise<void> {
  const response = await fetch(api(id, action), { method: "POST" });
  if (!response.ok) throw new Error(`${action}: status ${response.status} ${await response.text()}`);
}

type Booted = (typeof BOOTED)[string];

function showsBooted(viewer: Viewer, expected: Booted): boolean {
  if (expected.serial) return expected.serial.test(viewer.serial);
  if (expected.screen) return expected.screen.test(viewer.screenText());
  return (
    viewer.graphical &&
    viewer.width >= (expected.graphicalWidth ?? 640) &&
    viewer.litFraction() > (expected.lit ?? 0.2) &&
    // A screen of one colour is a display server without a desktop yet
    viewer.detailFraction() > (expected.lit === undefined ? 0.03 : 0.005)
  );
}

/**
 * Move the pointer of a graphical guest the way the browser does and see whether its screen
 * follows: to a place, for a guest with an absolute pointing device; out of the top left
 * corner, for one with a mouse.
 */
/**
 * A letter that is typed at a prompt on a text screen shows there. AqeousOS took no key when it
 * had just booted, and showed its prompt all the same (2026-12-03).
 */
async function keyboardTypes(viewer: Viewer): Promise<boolean> {
  const KEY_X = 0x2d;
  const before = viewer.screenText();
  viewer.send({ type: "key", down: true, scancode: KEY_X });
  viewer.send({ type: "key", down: false, scancode: KEY_X });
  const typed = await viewer.until(() => viewer.screenText() !== before && /x\s*$/i.test(viewer.screenText()), 10);
  // The prompt is left as it was: the machine may be published
  const BACKSPACE = 0x0e;
  viewer.send({ type: "key", down: true, scancode: BACKSPACE });
  viewer.send({ type: "key", down: false, scancode: BACKSPACE });
  await viewer.until(() => viewer.screenText() === before, 5);
  return typed;
}

async function pointerMoves(viewer: Viewer): Promise<boolean> {
  const SPOT = 0.06;
  // A desktop that has just been restored draws its pointer seconds after the mouse moved
  const POINTER_SETTLE_MS = 3000;
  const POINTER_SECONDS = 8;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (viewer.absolutePointer) {
      const at = (x: number, y: number) => viewer.send({ type: "mousePosition", x: Math.round(x * 0xffff), y: Math.round(y * 0xffff) });
      at(0.3, 0.3);
      await sleep(POINTER_SETTLE_MS);
      const before = viewer.picture();
      at(0.6, 0.6);
      if (await viewer.until(() => viewer.changedIn(before, 0.6 - SPOT, 0.6 - SPOT, 0.6 + SPOT, 0.6 + SPOT), POINTER_SECONDS)) return true;
    } else {
      const by = async (dx: number, dy: number, times: number) => {
        for (let i = 0; i < times; i++) {
          viewer.send({ type: "mouseMove", dx, dy });
          await sleep(30);
        }
      };
      await by(-40, -40, 60);
      await sleep(POINTER_SETTLE_MS);
      const before = viewer.picture();
      await by(6, 6, 40);
      if (await viewer.until(() => viewer.changedIn(before, 0, 0, SPOT, SPOT), POINTER_SECONDS)) return true;
    }
  }
  return false;
}

const PROMPT_STILL_MS = 8_000;
/** A machine has copied its snapshot within this long. The largest, 750 MB, takes 12 s alone. */
const COPY_SECONDS = 120;
/** A guest is quiet when its cpu was busy for less than this share of the time, for this long. Waited for SETTLE_SECONDS at least. */
const SETTLED_BUSY = 0.2;
const SETTLED_MS = 15_000;
const SETTLE_SECONDS = 240;

/**
 * Publish the machine as the snapshot of its kind, then start a second machine of that kind and
 * see it continue from there.
 */
async function publishAndClone(
  viewer: Viewer,
  id: string,
  os: string,
  expected: Booted,
  check: (name: string, passed: boolean, detail: string) => boolean,
  settleSeconds: number,
): Promise<void> {
  // Let the system settle: what it still loads now, every machine would load again. Haiku
  // worked for 20 s more after its desktop was there. A system that is still busy is not
  // published: what looked like its desktop was a picture that it shows while it boots. On
  // 2026-12-02 that published Lubuntu at its splash screen and Slax at a spinner
  const waitedAt = Date.now();
  let quietSince: number | null = null;
  const settled = await viewer.until(() => {
    quietSince = (viewer.stats?.busyShare ?? 1) < SETTLED_BUSY ? (quietSince ?? Date.now()) : null;
    return quietSince !== null && Date.now() - quietSince >= SETTLED_MS;
  }, settleSeconds);
  const waited = `after ${Math.round((Date.now() - waitedAt) / 1000)} s`;
  if (!check("settled", settled || expected.restless === true, settled ? `quiet ${waited}` : `still busy ${waited}${expected.restless ? "" : ": not published"}`)) return;
  const publishedAt = Date.now();
  const publish = () => fetch(api(id, "publish"), { method: "POST", headers: { Authorization: `Bearer ${process.env.DO86_ADMIN_TOKEN ?? ""}` } });
  let published = await publish();
  // A machine that loads new JIT modules at this moment is back in a few seconds
  for (let attempt = 0; !published.ok && attempt < 2; attempt++) {
    await sleep(5000);
    published = await publish();
  }
  const answer: object | null = await published.json().catch(() => null);
  const field = (name: string) => (answer && name in answer ? String(Reflect.get(answer, name)) : "");
  const size = `${field("blocks")} blocks, ${(Number(field("bytes")) / 1048576).toFixed(0)} MB in ${field("parts")} parts`;
  const detail = published.ok ? `${size}, ${Date.now() - publishedAt} ms` : `${published.status} ${field("error")}`;
  if (!check("publish", published.ok, detail)) return;

  const cloneId = `${id}-clone`;
  const clone = new Viewer(cloneId);
  try {
    await fetch(api(cloneId), { method: "POST", body: JSON.stringify({ os }) });
    const startedAt = Date.now();
    await clone.connect();
    // A machine that copied a snapshot says so before it continues. One that booted instead
    // may also say "restoring" later, after its engine was loaded again
    const copied = () => clone.statuses.findIndex((status) => status.includes("loading snapshot"));
    const restored = () => clone.statuses.findIndex((status) => status.includes("restoring"));
    const continued = await clone.until(() => {
      if (clone.state !== "running" || copied() < 0 || restored() < copied()) return false;
      // The serial port of a machine that continues says nothing until it is asked
      return expected.serial ? clone.stats !== null : showsBooted(clone, expected);
    }, 120);
    // A shell that was at its prompt when the snapshot was taken answers in the new machine
    const alive = !expected.shell || (await clone.shell("echo snap-$((20+3))", /snap-23/, 20)) !== null;
    check(
      "from snapshot",
      continued && alive,
      `after ${((Date.now() - startedAt) / 1000).toFixed(1)} s; ${clone.statuses.slice(0, 6).join("; ").slice(0, 300)}`,
    );
  } finally {
    clone.close();
    await fetch(api(cloneId), { method: "DELETE" });
  }
}

async function test(os: string): Promise<Result> {
  const id = `e2e-${run}-${os}`;
  const viewer = new Viewer(id);
  const checks: Record<string, string> = {};
  let bootedBy: Result["bootedBy"] = null;
  let bootedAfterSeconds: number | null = null;
  const check = (name: string, passed: boolean, detail: string) => {
    checks[name] = `${passed ? "ok" : "FAILED"} ${detail}`;
    console.log(`  ${os}: ${name}: ${checks[name]}`);
    return passed;
  };

  try {
    const body = options.spec ? await Bun.file(options.spec).text() : JSON.stringify(options.cold ? { os, snapshot: false } : { os });
    const created = await fetch(api(id), { method: "POST", body });
    if (!check("create", created.ok, `status ${created.status} ${created.ok ? "" : await created.text()}`)) {
      throw new Error("create");
    }
    await viewer.connect();

    const expected = BOOTED[os] ?? {};
    const startedAt = Date.now();
    let keyAt = 0;
    let askedAt = 0;
    const prompts = [...(expected.graphicalPrompts ?? [])];
    let promptFrames = 0;
    let stillSince = Date.now();
    let watchedAt = Date.now();
    const booted = await viewer.until(() => {
      if (options.watch && Date.now() - watchedAt > 30_000) {
        watchedAt = Date.now();
        const screen = viewer.graphical
          ? `${viewer.width}x${viewer.height}, ${Math.round(viewer.litFraction() * 100)}% lit, ${Math.round(viewer.detailFraction() * 100)}% detail`
          : viewer.screenText().split("\n").slice(-2).join(" / ");
        console.log(`  ${os} +${Math.round((Date.now() - startedAt) / 1000)}s ${viewer.state}: ${screen.slice(0, 200)}`);
      }
      // A key for the menu on the screen, again every few seconds while the menu stays
      const key = (expected.keys ?? []).find(({ when }) => when.test(viewer.screenText()));
      if (key && Date.now() - keyAt > 5000) {
        keyAt = Date.now();
        viewer.send({ type: "key", down: true, scancode: key.scancode });
        viewer.send({ type: "key", down: false, scancode: key.scancode });
      }
      const continued = viewer.statuses.some((status) => status.includes("loading snapshot"));
      if (!continued && prompts.length > 0 && viewer.graphical && viewer.width >= (expected.graphicalWidth ?? 640)) {
        if (viewer.frames !== promptFrames) {
          promptFrames = viewer.frames;
          stillSince = Date.now();
        } else if (Date.now() - stillSince > PROMPT_STILL_MS) {
          const scancode = prompts.shift() ?? ENTER;
          viewer.send({ type: "key", down: true, scancode });
          viewer.send({ type: "key", down: false, scancode });
          stillSince = Date.now();
        }
        return false;
      }
      // The serial port of a machine that continued from a snapshot says nothing until it is
      // asked: a new line makes its shell or its login print the prompt again
      if (continued && expected.serial && viewer.state === "running" && Date.now() - askedAt > 5000) {
        askedAt = Date.now();
        viewer.send({ type: "serial", data: new TextEncoder().encode("\n") });
      }
      return showsBooted(viewer, expected);
    }, bootSeconds);
    if (booted) {
      bootedBy = expected.serial ? "serial" : expected.screen ? "text" : "graphics";
      bootedAfterSeconds = Math.round((Date.now() - startedAt) / 1000);
    }
    const mode = viewer.graphical
      ? `${viewer.width}x${viewer.height}, ${Math.round(viewer.litFraction() * 100)}% lit, ${Math.round(viewer.detailFraction() * 100)}% detail`
      : "text";
    check("boot", booted, `after ${Math.round((Date.now() - startedAt) / 1000)} s, ${mode}, state ${viewer.state}`);
    // A machine that continues from a snapshot shows its screen first and answers when it has
    // copied the snapshot: until then its status is "restoring"
    if (booted && viewer.state !== "running") {
      const answers = await viewer.until(() => viewer.state === "running", COPY_SECONDS);
      check("answers", answers, `after ${Math.round((Date.now() - startedAt) / 1000)} s`);
    }
    // The clock of the machine against this one, over ten seconds in which the machine is not
    // saved or reloaded (its clock stands still meanwhile). The stats come once a second
    let passed = 0;
    let real = 0;
    for (let attempt = 0; attempt < 4; attempt++) {
      const statusesBefore = viewer.statuses.length;
      const uptimeBefore = viewer.stats?.uptimeSeconds ?? 0;
      const clockAt = Date.now();
      await sleep(10_000);
      passed = (viewer.stats?.uptimeSeconds ?? 0) - uptimeBefore;
      real = (Date.now() - clockAt) / 1000;
      if (viewer.statuses.length === statusesBefore) break;
    }
    check("clock", Math.abs(passed - real) < 2, `${passed.toFixed(1)} s passed in the machine in ${real.toFixed(1)} s`);

    if (booted && viewer.graphical && expected.pointer !== false) {
      check("pointer", await pointerMoves(viewer), viewer.absolutePointer ? "follows the position that it is told" : "follows the movement that it is told");
    }
    if (booted && expected.screen && !viewer.graphical) check("keyboard", await keyboardTypes(viewer), "shows a letter that is typed");

    // A system gets the rest of the time that it had to boot to come to rest
    const settleSeconds = Math.max(SETTLE_SECONDS, bootSeconds - (Date.now() - startedAt) / 1000);
    if (booted && options.publish) await publishAndClone(viewer, id, os, expected, check, settleSeconds);

    if (os === "linux" && booted && options.only !== "boot") {
      const answer = await viewer.shell("echo do86-$((6*7))", /do86-42/, 20);
      check("serial shell", answer !== null, "echo over the serial port");

      const dhcp = await viewer.shell("udhcpc -i eth0 -n -q >/dev/null 2>&1; echo dhcp-$?", /dhcp-\d+/, 40);
      check("dhcp", dhcp !== null && /dhcp-0/.test(dhcp), "udhcpc got a lease");
      const http = await viewer.shell("wget -q -O - http://example.com | grep -c 'Example Domain'; echo http-$?", /http-\d+/, 40);
      check("http", http !== null && /http-0/.test(http), http?.trim().split("\n").slice(-2).join(" | ") ?? "no answer");
      // A server that answers on every port: this one is not 80, so the connection is a socket of the Worker
      const tcp = await viewer.shell(
        // The marker is computed, so that the echo of the command does not match it
        "wget -T 20 -O - http://portquiz.net:8080 2>&1 | tail -n 3; echo tcp-$((1+1))",
        /tcp-2/,
        40,
      );
      // The page of the server ends with the address that it saw the connection come from
      check("tcp socket", tcp !== null && /Your IP: \d+\./.test(tcp), tcp?.trim().split("\n").slice(-5).join(" | ") ?? "no answer");

      // Save and stop, then continue: the shell still has the variable and the file in RAM
      await viewer.shell(`MARK=${run}; echo ${run} > /tmp/mark; echo set-$?`, /set-0/, 10);
      const uptimeBefore = viewer.stats?.uptimeSeconds ?? 0;
      await act(id, "sleep");
      await viewer.until(() => viewer.state === "disconnected", 30);
      await viewer.connect();
      const restored = await viewer.until(() => viewer.state === "running", 60);
      const restoring = viewer.statuses.some((status) => status.includes("restoring"));
      check("restore", restored && restoring, `uptime before ${Math.round(uptimeBefore)} s; ${viewer.statuses.slice(-3).join("; ")}`);
      const mark = await viewer.shell('echo "mark-$MARK-$(cat /tmp/mark)"', new RegExp(`mark-${run}-${run}`), 20);
      check("memory after restore", mark !== null, "shell variable and file in RAM");
      // The interface is up from before: nothing sets the network card up again
      const again = await viewer.shell("wget -q -O - http://example.com | grep -c 'Example Domain'; echo again-$?", /again-\d+/, 40);
      check("network after restore", again !== null && /again-0/.test(again), again?.trim().split("\n").slice(-2).join(" | ") ?? "no answer");

      // Load the engine again with the modules that the JIT generated
      const loop = "i=0; while [ $i -lt 20000 ]; do i=$((i+1)); done; echo loop-$i";
      await viewer.shell(loop, /loop-20000/, 120);
      const interpretedAt = Date.now();
      await viewer.shell(loop, /loop-20000/, 120);
      const interpretedMs = Date.now() - interpretedAt;
      const before = viewer.stats;
      await act(id, "optimize");
      await viewer.until(() => viewer.state === "running" && (viewer.stats?.generation ?? 0) > (before?.generation ?? 0), 60);
      await viewer.shell(loop, /loop-20000/, 120);
      const compiledAt = Date.now();
      await viewer.shell(loop, /loop-20000/, 120);
      const compiledMs = Date.now() - compiledAt;
      await sleep(2000);
      const after = viewer.stats;
      check(
        "jit",
        (after?.jitModulesLoaded ?? 0) > 0 && (after?.jitHits ?? 0) > 0,
        `generation ${before?.generation} -> ${after?.generation}, loaded ${after?.jitModulesLoaded}, used ${after?.jitHits}, missing ${after?.jitMisses}, ` +
          `a shell loop took ${interpretedMs} ms before and ${compiledMs} ms after`,
      );
    }
  } catch (error) {
    checks.error = error instanceof Error ? error.message : String(error);
  }

  const info: object | null = await fetch(api(id))
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null);
  const failures: string[] = [];
  if (info && "failures" in info && Array.isArray(info.failures)) {
    for (const failure of info.failures) failures.push(`${String(failure.at).slice(11, 19)} ${String(failure.text)}`);
  }
  // The object that owns a machine notes each time it starts again, and each time it meant to
  const count = (beginning: string) => failures.filter((failure) => failure.slice(9).startsWith(beginning)).length;
  const resets = count("owner started") - count("restarting:");
  if (checks.boot) {
    // The platform moves an engine that computes hard to another process, once or twice, and the
    // machine continues from its last save. More than that is a fault of ours
    if (!info) check("resets", false, "the machine did not say whether it was reset");
    else check("resets", resets <= RESETS_TOLERATED, resets > 0 ? `the platform reset the machine ${resets} times` : "the machine was never reset");
  }
  // What else the machine noted: a wait that took long, an invocation that failed
  const told = failures.filter((failure) => !/^(created|owner started|restarting:)/.test(failure.slice(9)));
  if (told.length > 0) console.log(`  ${os}: notes: ${told.join("; ").slice(0, 600)}`);
  const png = viewer.png();
  if (png) await Bun.write(`${out}${os}.png`, png);
  const result: Result = {
    os,
    id,
    checks,
    bootedBy,
    bootSeconds: bootedAfterSeconds,
    ok: Object.values(checks).every((value) => value.startsWith("ok")),
    statuses: viewer.statuses,
    screen: viewer.screenText(),
    serialTail: viewer.serial.slice(-600),
    stats: viewer.stats,
    failures,
  };
  viewer.close();
  await fetch(api(id), { method: "DELETE" });
  return result;
}

await mkdir(out, { recursive: true });
const queue = options.spec ? ["custom"] : options.os.split(",");
const results: Result[] = [];
await Promise.all(
  Array.from({ length: Number(options.parallel) }, async () => {
    for (let os = queue.shift(); os !== undefined; os = queue.shift()) {
      const result = await test(os);
      results.push(result);
      console.log(`${result.ok ? "ok    " : "FAILED"} ${os}`);
    }
  }),
);
await Bun.write(`${out}results.json`, JSON.stringify(results, null, 1));
process.exit(results.every((result) => result.ok) ? 0 : 1);
