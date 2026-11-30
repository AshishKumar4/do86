// Runs machines on a deployment and checks what they do, the way a browser would see it.
//
//   bun scripts/e2e.ts <host> [--os a,b,c] [--seconds 180] [--only boot]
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

const { values: options, positionals } = parseArgs({
  args: Bun.argv.slice(2),
  allowPositionals: true,
  options: {
    os: { type: "string", default: Object.keys(CATALOG).join(",") },
    seconds: { type: "string", default: "180" },
    only: { type: "string" },
    parallel: { type: "string", default: "6" },
  },
});
const host = positionals[0];
if (!host) throw new Error("Usage: bun scripts/e2e.ts <host> [--os a,b] [--seconds 180] [--only boot]");

const run = crypto.randomUUID().slice(0, 6);
const out = new URL("../.scratch/e2e/", import.meta.url).pathname;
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
    /** The part of a graphical screen that is not black, at least. A desktop: 0.2, the default. */
    lit?: number;
    keys?: Array<{ when: RegExp; scancode: number }>;
  }
> = {
  kolibri: { graphicalWidth: 800 },
  linux: { serial: /~% $/ },
  freedos: { screen: /A:\\>|FreeDOS/ },
  aqeous: { serial: /Launching the Shell[\s\S]*>\s*$/ },
  reactos: { graphicalWidth: 640 },
  haiku: { graphicalWidth: 640, keys: [{ when: /Select an OS from the menu/, scancode: ENTER }] },
  serenity: { graphicalWidth: 640 },
  dsl: { graphicalWidth: 800, keys: [{ when: /boot:/, scancode: ENTER }] },
  tinycore: { graphicalWidth: 800, keys: [{ when: /boot:\s*$/, scancode: ENTER }] },
  slitaz: { graphicalWidth: 800 },
  linux4: { serial: /~% $/ },
  openbsd: { screen: /login:/ },
  netbsd: { screen: /login:/ },
  freebsd: { screen: /login:/ },
  // Asks for its boot device, user, screen and mouse; each prompt shows its default in brackets
  plan9: { graphicalWidth: 640, keys: [{ when: /\[[^\]]*\]:?\s*$/, scancode: ENTER }] },
  minix: { screen: /login:/, keys: [{ when: /Choose an option/, scancode: ENTER }] },
  helenos: { graphicalWidth: 640 },
  redox: { serial: /redox login:/, keys: [{ when: /Arrow keys and enter select mode/, scancode: ENTER }] },
  toaruos: { graphicalWidth: 640, keys: [{ when: /Press <Enter>/, scancode: ENTER }] },
  // Boots to a console on an 800x600 framebuffer
  tilck: {
    graphicalWidth: 800,
    lit: 0.02,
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
      const reconnect = !this.closed && this.state !== "stopped" && this.state !== "failed";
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

  /** The fraction of the graphical screen that is not black. */
  litFraction(): number {
    if (this.rgb.length === 0) return 0;
    let lit = 0;
    for (let i = 0; i < this.rgb.length; i += 3) {
      if ((this.rgb[i] ?? 0) + (this.rgb[i + 1] ?? 0) + (this.rgb[i + 2] ?? 0) > 24) lit++;
    }
    return lit / (this.rgb.length / 3);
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

async function test(os: string): Promise<Result> {
  const id = `e2e-${run}-${os}`;
  const viewer = new Viewer(id);
  const checks: Record<string, string> = {};
  const check = (name: string, passed: boolean, detail: string) => {
    checks[name] = `${passed ? "ok" : "FAILED"} ${detail}`;
    console.log(`  ${os}: ${name}: ${checks[name]}`);
    return passed;
  };

  try {
    const created = await fetch(api(id), { method: "POST", body: JSON.stringify({ os }) });
    if (!check("create", created.ok, `status ${created.status} ${created.ok ? "" : await created.text()}`)) {
      throw new Error("create");
    }
    await viewer.connect();

    const expected = BOOTED[os] ?? {};
    const startedAt = Date.now();
    let keyAt = 0;
    const booted = await viewer.until(() => {
      // A key for the menu on the screen, again every few seconds while the menu stays
      const key = (expected.keys ?? []).find(({ when }) => when.test(viewer.screenText()));
      if (key && Date.now() - keyAt > 5000) {
        keyAt = Date.now();
        viewer.send({ type: "key", down: true, scancode: key.scancode });
        viewer.send({ type: "key", down: false, scancode: key.scancode });
      }
      if (expected.serial) return expected.serial.test(viewer.serial);
      if (expected.screen) return expected.screen.test(viewer.screenText());
      return (
        viewer.graphical &&
        viewer.width >= (expected.graphicalWidth ?? 640) &&
        viewer.litFraction() > (expected.lit ?? 0.2)
      );
    }, bootSeconds);
    const mode = viewer.graphical
      ? `${viewer.width}x${viewer.height}, ${Math.round(viewer.litFraction() * 100)}% lit`
      : "text";
    check("boot", booted, `after ${Math.round((Date.now() - startedAt) / 1000)} s, ${mode}, state ${viewer.state}`);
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
    .then((response) => response.json())
    .catch(() => null);
  const failures: string[] = [];
  if (info && "failures" in info && Array.isArray(info.failures)) {
    for (const failure of info.failures) failures.push(`${String(failure.at).slice(11, 19)} ${String(failure.text)}`);
  }
  const png = viewer.png();
  if (png) await Bun.write(`${out}${os}.png`, png);
  const result: Result = {
    os,
    id,
    checks,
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
const queue = options.os.split(",");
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
