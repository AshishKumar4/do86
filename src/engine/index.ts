// The Durable Object class of a machine. The worker loads this module, together with the
// emulator and the modules of its JIT, and runs the class as a facet of the Durable Object
// that owns the machine (src/worker/machine.ts).

import { DurableObject } from "cloudflare:workers";
import type { MachineSpec } from "../shared/catalog";
import {
  decodeClientMessage,
  encodeServerMessage,
  type MachineState,
  type ServerMessage,
  type Stats,
} from "../shared/protocol";
import { SYNC_INTERVAL_MS } from "./clock";
import type { JitUnit } from "./jit";
import type { ImageBucket } from "./media";
import { Machine } from "./vm";

export type { JitUnit };

interface Env {
  IMAGES: ImageBucket;
}

/** What the worker needs to know to look after the machine. */
export interface Report {
  state: MachineState;
  detail: string;
  /** Browsers and TCP connections that are attached. */
  clients: number;
  stats: Stats | null;
}

const FRAME_INTERVAL_MS = 1000 / 30;
const STATS_INTERVAL_MS = 1000;
/** A browser that has not drawn this many frames gets no more until it has. */
const MAX_UNACKED_FRAMES = 4;
/** Output of the serial port that a client gets when it attaches. */
const SERIAL_HISTORY_BYTES = 16 * 1024;

interface Viewer {
  socket: WebSocket;
  sentSequence: number;
  ackedSequence: number;
  /** It missed frames and needs the whole screen. */
  stale: boolean;
  stats: boolean;
}

export class Engine extends DurableObject<Env> {
  private machine: Machine | null = null;
  private starting: Promise<void> | null = null;
  private state: MachineState = "stopped";
  private detail = "";
  private absolutePointer = false;

  private readonly viewers = new Set<Viewer>();
  private readonly serialListeners = new Set<(data: Uint8Array) => void>();
  private tcpConnections = 0;
  private serialHistory = new Uint8Array(0);

  private lastFrameAt = 0;
  private lastStatsAt = 0;
  private framesSent = 0;
  private frameBytesSent = 0;
  private framesPerSecond = 0;
  private frameBytesPerSecond = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // A failure that nothing catches would otherwise only show as a machine that does not answer
    addEventListener("unhandledrejection", (event) => {
      const reason: Error | string = event.reason;
      this.setStatus("failed", reason instanceof Error ? `${reason.message}\n${reason.stack ?? ""}` : String(reason));
    });
  }

  /** Boot the machine or continue it from its checkpoint. Does nothing if it runs. */
  start(spec: MachineSpec, generation: number): Promise<void> {
    this.starting ??= Machine.start(this.ctx.storage, spec, this.env.IMAGES, generation, {
      status: (state, detail) => this.setStatus(state, detail),
      serial: (data) => this.serialOutput(data),
      pointer: (absolute) => {
        this.absolutePointer = absolute;
        this.broadcast({ type: "pointer", absolute });
      },
      turn: () => this.afterTurn(),
      poweredOff: () => void this.powerOff(),
    }).then(
      (machine) => {
        this.machine = machine;
        this.lastFrameAt = 0;
        this.lastStatsAt = 0;
        // The screen is a new one: its frames are numbered from the start
        for (const viewer of this.viewers) {
          viewer.sentSequence = 0;
          viewer.ackedSequence = 0;
          viewer.stale = true;
        }
      },
      (error: Error) => {
        this.starting = null;
        this.setStatus("failed", error.message);
        throw error;
      },
    );
    return this.starting;
  }

  /**
   * The real time, which an engine cannot read for itself (see Clock). Resolves when the machine
   * wants to be told the time again.
   */
  tick(realNow: number): Promise<void> {
    return this.machine?.sync(realNow) ?? scheduler.wait(SYNC_INTERVAL_MS);
  }

  /** Save the machine. It continues to run afterwards. */
  async checkpoint(): Promise<void> {
    await this.machine?.checkpoint();
  }

  /** Save the machine and stop it. The browsers are told why and disconnected. */
  async shutdown(state: MachineState, detail: string): Promise<void> {
    if (!(await this.halt(false))) return;
    this.setStatus(state, detail);
    for (const viewer of this.viewers) viewer.socket.close(1012, detail);
    this.viewers.clear();
  }

  /** Switch the machine off and on again. Its disks stay; its memory does not. */
  async reset(spec: MachineSpec, generation: number): Promise<void> {
    await this.halt(true);
    await this.start(spec, generation);
  }

  /** Save the machine (`poweredOff`: its disks only) and stop it. Returns false if none runs. */
  private async halt(poweredOff: boolean): Promise<boolean> {
    const machine = this.machine;
    if (!machine) return false;
    this.machine = null;
    this.starting = null;
    await machine.checkpoint(poweredOff);
    await machine.stop();
    return true;
  }

  report(): Report {
    return {
      state: this.state,
      detail: this.detail,
      clients: this.viewers.size + this.tcpConnections,
      stats: this.stats(),
    };
  }

  /** The modules that the JIT generated and could not run, and the hashes of those it ran. */
  takeJit(): { units: JitUnit[]; used: string[] } {
    return this.machine?.jit.take() ?? { units: [], used: [] };
  }

  /** A browser attaches. */
  override fetch(request: Request): Response {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected a WebSocket", { status: 426 });
    }
    const { 0: client, 1: socket } = new WebSocketPair();
    socket.accept();
    socket.binaryType = "arraybuffer";

    const viewer: Viewer = { socket, sentSequence: 0, ackedSequence: 0, stale: true, stats: false };
    this.viewers.add(viewer);
    socket.addEventListener("message", (event) => {
      if (event.data instanceof ArrayBuffer) this.fromViewer(viewer, new Uint8Array(event.data));
    });
    const detach = () => this.viewers.delete(viewer);
    socket.addEventListener("close", detach);
    socket.addEventListener("error", detach);

    this.send(viewer, { type: "status", state: this.state, detail: this.detail });
    this.send(viewer, { type: "pointer", absolute: this.absolutePointer });
    if (this.serialHistory.length > 0) this.send(viewer, { type: "serial", data: this.serialHistory });
    this.refresh(viewer);

    return new Response(null, { status: 101, webSocket: client });
  }

  /** The serial port as a pair of byte streams, for a TCP connection. */
  serial(input: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
    return this.attach(
      input,
      (data) => this.machine?.input({ type: "serial", data }),
      (emit) => {
        emit(this.serialHistory);
        this.serialListeners.add(emit);
        return () => this.serialListeners.delete(emit);
      },
    );
  }

  /** A TCP connection to a port of the guest, as a pair of byte streams. */
  dial(port: number, input: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
    const connection = this.machine?.dial(port);
    if (!connection) throw new Error("The machine has no network or does not run");
    return this.attach(
      input,
      (data) => connection.write(data),
      (emit, end) => {
        connection.on("data", (data) => emit(data.slice()));
        connection.on("close", end);
        return () => connection.close();
      },
    );
  }

  /**
   * Join a stream of bytes from outside (`input`, delivered to `deliver`) with one to outside:
   * `listen` gets the function that emits bytes and one that ends the stream, and returns what
   * to do when either side closes.
   */
  private attach(
    input: ReadableStream<Uint8Array>,
    deliver: (data: Uint8Array) => void,
    listen: (emit: (data: Uint8Array) => void, end: () => void) => () => void,
  ): ReadableStream<Uint8Array> {
    this.tcpConnections++;
    let detach = () => {};
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      this.tcpConnections--;
      detach();
    };

    const output = new ReadableStream<Uint8Array>({
      start: (controller) => {
        detach = listen(
          (data) => {
            if (!closed) controller.enqueue(data);
          },
          () => {
            if (!closed) controller.close();
            close();
          },
        );
      },
      cancel: close,
    });

    void input
      .pipeTo(new WritableStream({ write: deliver }))
      .catch(() => {})
      .finally(close);
    return output;
  }

  private fromViewer(viewer: Viewer, data: Uint8Array): void {
    const message = decodeClientMessage(data);
    if (!message) return;
    switch (message.type) {
      case "ack":
        viewer.ackedSequence = message.sequence;
        if (viewer.stale) this.refresh(viewer);
        break;
      case "refresh":
        this.refresh(viewer);
        break;
      case "stats":
        viewer.stats = message.subscribe;
        break;
      default:
        this.machine?.input(message);
    }
  }

  /** Send a viewer the whole screen. */
  private refresh(viewer: Viewer): void {
    const snapshot = this.machine?.display.snapshot();
    if (!snapshot) return;
    viewer.stale = false;
    this.send(viewer, snapshot);
  }

  private afterTurn(): void {
    const machine = this.machine;
    if (!machine) return;
    const now = machine.now();

    if (this.viewers.size > 0 && now - this.lastFrameAt >= FRAME_INTERVAL_MS) {
      this.lastFrameAt = now;
      const update = machine.display.capture();
      if (update) {
        const encoded = encodeServerMessage(update);
        this.framesSent++;
        this.frameBytesSent += encoded.length;
        for (const viewer of this.viewers) {
          // Sequence numbers wrap; the difference does not
          const unacked = (viewer.sentSequence - viewer.ackedSequence) >>> 0;
          if (update.type === "frame" && unacked >= MAX_UNACKED_FRAMES) {
            viewer.stale = true;
          } else if (viewer.stale) {
            this.refresh(viewer);
          } else {
            if (update.type === "frame") viewer.sentSequence = update.sequence;
            viewer.socket.send(encoded);
          }
        }
      }
    }

    if (now - this.lastStatsAt >= STATS_INTERVAL_MS) {
      const seconds = (now - this.lastStatsAt) / 1000;
      this.framesPerSecond = this.framesSent / seconds;
      this.frameBytesPerSecond = this.frameBytesSent / seconds;
      this.framesSent = 0;
      this.frameBytesSent = 0;
      this.lastStatsAt = now;

      const stats = this.stats();
      if (stats) {
        const encoded = encodeServerMessage({ type: "stats", stats });
        for (const viewer of this.viewers) {
          if (viewer.stats) viewer.socket.send(encoded);
        }
      }
    }
  }

  private stats(): Stats | null {
    if (!this.machine) return null;
    return {
      ...this.machine.stats(),
      framesPerSecond: this.framesPerSecond,
      frameBytesPerSecond: this.frameBytesPerSecond,
    };
  }

  private async powerOff(): Promise<void> {
    if (await this.halt(true)) {
      this.setStatus("stopped", "The system switched itself off. Its disks are saved.");
    }
  }

  private setStatus(state: MachineState, detail: string): void {
    this.state = state;
    this.detail = detail;
    this.broadcast({ type: "status", state, detail });
  }

  private serialOutput(data: Uint8Array): void {
    const history = new Uint8Array(Math.min(this.serialHistory.length + data.length, SERIAL_HISTORY_BYTES));
    const kept = this.serialHistory.subarray(Math.max(0, this.serialHistory.length + data.length - history.length));
    history.set(kept);
    history.set(data.subarray(Math.max(0, data.length - history.length)), Math.min(kept.length, history.length));
    this.serialHistory = history;

    this.broadcast({ type: "serial", data });
    for (const emit of this.serialListeners) emit(data);
  }

  private broadcast(message: ServerMessage): void {
    const encoded = encodeServerMessage(message);
    for (const viewer of this.viewers) viewer.socket.send(encoded);
  }

  private send(viewer: Viewer, message: ServerMessage): void {
    if (message.type === "frame") viewer.sentSequence = message.sequence;
    viewer.socket.send(encodeServerMessage(message));
  }
}
