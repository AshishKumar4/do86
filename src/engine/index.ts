// The Durable Object class of a machine. The worker loads this module, together with the
// emulator and the modules of its JIT, and runs the class as a facet of the Durable Object
// that owns the machine (src/worker/machine.ts).

import { DurableObject } from "cloudflare:workers";
import type { MachineSpec } from "../shared/catalog";
import {
  type ClientMessage,
  decodeClientMessage,
  encodeServerMessage,
  type MachineState,
  type ServerMessage,
  type Stats,
} from "../shared/protocol";
import type { JitReport, JitUnit } from "./jit";
import { selection } from "./jit-modules.js";
import type { ImageBucket } from "./media";
import type { SnapshotBucket, SnapshotManifest } from "./snapshot";
import { Machine, STANDING_MS } from "./vm";

export type { JitReport, JitUnit };

export type { SnapshotManifest };

interface Env {
  IMAGES: ImageBucket & SnapshotBucket;
}

/** What the worker needs to know to look after the machine. */
export interface Report {
  state: MachineState;
  detail: string;
  /** Browsers and TCP connections that are attached. */
  clients: number;
  /** How long no keyboard, mouse or serial input has come in, in milliseconds. */
  inputIdleMs: number;
  stats: Stats | null;
  /** The name of the JIT modules that the engine is loaded with (see `selection` in worker/jit-pack.ts). */
  jitSelection: string;
}

/**
 * A browser gets a picture no sooner than this after the one before, in the time of the guest.
 * Until 2026-12-03 it was a thirtieth of a second: a busy guest runs for 24 ms at a time, so
 * every second run brought a picture, 20 a second, and the pointer of a guest moved in steps.
 */
const FRAME_INTERVAL_MS = 1000 / 60;
const STATS_INTERVAL_MS = 1000;
/** A browser gets this many screen updates before it has to say that it drew one. */
const MAX_UNDRAWN_UPDATES = 4;
/** Output of the serial port that a client gets when it attaches. */
const SERIAL_HISTORY_BYTES = 16 * 1024;
/** A TCP client that takes its data slower than the guest sends it loses the connection at this size. */
const MAX_QUEUED_TCP_BYTES = 4 * 1024 * 1024;

interface Viewer {
  socket: WebSocket;
  /** Screen updates that it got and has not drawn. */
  undrawn: number;
  /** It missed updates and needs the whole screen. */
  stale: boolean;
  stats: boolean;
}

export class Engine extends DurableObject<Env> {
  private machine: Machine | null = null;
  private state: MachineState = "stopped";
  private detail = "";
  private absolutePointer = false;
  /** One at a time: what starts, saves or stops the machine. */
  private lifecycle: Promise<void> = Promise.resolve();

  private readonly viewers = new Set<Viewer>();
  private readonly serialListeners = new Set<(data: Uint8Array) => void>();
  private tcpConnections = 0;
  /** When input last came in, on the clock of the machine. */
  private lastInputAt = 0;
  private serialHistory = new Uint8Array(0);

  private lastFrameAt = 0;
  private lastStatsAt = 0;
  private framesSent = 0;
  private frameBytesSent = 0;
  private framesPerSecond = 0;
  private frameBytesPerSecond = 0;
  private instructionsPerSecond = 0;
  /** The instructions that the machine had executed when the stats were last made. */
  private instructionsSeen = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // A failure that nothing catches would otherwise only show as a machine that does not answer
    addEventListener("unhandledrejection", (event) => {
      const reason: Error | string = event.reason;
      const detail = reason instanceof Error ? `${reason.message}\n${reason.stack ?? ""}` : String(reason);
      if (this.machine) this.machine.fail(detail);
      else this.setStatus("failed", detail);
    });
  }

  /**
   * Boot the machine or continue it: from its checkpoint, or from the snapshot `snapshot` if it
   * has none. Does nothing if it runs.
   */
  start(spec: MachineSpec, generation: number, snapshot: string | null): Promise<void> {
    return this.exclusive(() => this.boot(spec, generation, false, snapshot));
  }

  /**
   * Save the machine and publish the checkpoint as the snapshot `name`. The machine continues
   * afterwards. Returns the manifest, or null if no machine runs.
   */
  publish(name: string): Promise<SnapshotManifest | null> {
    return this.exclusive(async () => (await this.machine?.publish(this.env.IMAGES, name)) ?? null);
  }

  /**
   * One turn of the guest (Machine.turn). `realNow` is the real time, which an engine cannot
   * read for itself (see Clock). The object that owns the machine calls this again and again.
   */
  tick(realNow: number): Promise<void> {
    return this.machine?.turn(realNow) ?? scheduler.wait(STANDING_MS);
  }

  /** Save the machine. It continues to run afterwards. */
  checkpoint(): Promise<void> {
    return this.exclusive(async () => this.machine?.checkpoint());
  }

  /** Save the machine and stop it. The browsers are told why and disconnected. */
  shutdown(state: MachineState, detail: string): Promise<void> {
    return this.exclusive(async () => {
      if (!(await this.halt(false))) return;
      this.setStatus(state, detail);
      for (const viewer of this.viewers) viewer.socket.close(1012, detail);
      this.viewers.clear();
    });
  }

  /**
   * Switch the machine off and on again. Its disks stay; its memory does not. A machine that
   * failed gets the disks of its last checkpoint.
   */
  reset(spec: MachineSpec, generation: number): Promise<void> {
    return this.exclusive(async () => {
      const failed = this.state === "failed";
      await this.halt(true);
      await this.boot(spec, generation, failed, null);
    });
  }

  report(): Report {
    return {
      state: this.state,
      detail: this.detail,
      clients: this.viewers.size + this.tcpConnections,
      // Keys that still wait for the guest are input that goes on
      inputIdleMs: this.machine && !this.machine.typing ? this.machine.now() - this.lastInputAt : 0,
      stats: this.stats(),
      jitSelection: selection,
    };
  }

  /** The modules that the JIT generated and could not run, and what the guest executed in each module. */
  takeJit(): JitReport {
    return this.machine?.takeJit() ?? { units: [], ran: [], interpreted: [] };
  }

  /** A browser attaches. */
  override fetch(request: Request): Response {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected a WebSocket", { status: 426 });
    }
    const { 0: client, 1: socket } = new WebSocketPair();
    socket.accept();
    socket.binaryType = "arraybuffer";

    const viewer: Viewer = { socket, undrawn: 0, stale: true, stats: false };
    this.viewers.add(viewer);
    socket.addEventListener("message", (event) => {
      if (event.data instanceof ArrayBuffer) this.fromViewer(viewer, new Uint8Array(event.data));
    });
    const detach = () => this.viewers.delete(viewer);
    socket.addEventListener("close", detach);
    socket.addEventListener("error", detach);

    this.send(viewer, encodeServerMessage({ type: "status", state: this.state, detail: this.detail }));
    this.send(viewer, encodeServerMessage({ type: "pointer", absolute: this.absolutePointer }));
    if (this.serialHistory.length > 0) {
      this.send(viewer, encodeServerMessage({ type: "serial", data: this.serialHistory }));
    }
    this.showScreen(viewer, null);

    return new Response(null, { status: 101, webSocket: client });
  }

  /** The serial port as a pair of byte streams, for a TCP connection. */
  serial(input: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
    return this.attach(input, {
      deliver: (data) => this.input({ type: "serial", data }),
      // The port has no end: the connection lasts until the client gives it up
      inputEnded: () => {},
      listen: (emit) => {
        emit(this.serialHistory);
        this.serialListeners.add(emit);
        return () => this.serialListeners.delete(emit);
      },
    });
  }

  /** A TCP connection to a port of the guest, as a pair of byte streams. */
  dial(port: number, input: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
    const connection = this.machine?.dial(port);
    if (!connection) throw new Error("The machine has no network or does not run");
    return this.attach(input, {
      deliver: (data) => connection.write(data),
      // The client has sent everything; the guest may still answer
      inputEnded: () => connection.close(),
      listen: (emit, end) => {
        // The data is a view of the buffer of the network card
        connection.on("data", (data) => emit(data.slice()));
        connection.on("shutdown", end);
        connection.on("close", end);
        return () => connection.close();
      },
    });
  }

  /**
   * Join the two directions of a connection from outside: `input` goes to `deliver`, and what
   * `listen` is given to emit goes out. Each direction ends on its own; the connection is over
   * when both have, or when one breaks.
   */
  private attach(
    input: ReadableStream<Uint8Array>,
    guest: {
      deliver(data: Uint8Array): void;
      inputEnded(): void;
      /** Gets what emits bytes to the client and what ends them. Returns what releases the guest's side. */
      listen(emit: (data: Uint8Array) => void, end: () => void): () => void;
    },
  ): ReadableStream<Uint8Array> {
    this.tcpConnections++;
    const inputGone = new AbortController();
    let release = () => {};
    let open = 2;
    const directionEnded = () => {
      if (--open > 0) return;
      this.tcpConnections--;
      release();
    };
    let outputEnded = false;
    const endOutput = (controller: ReadableStreamDefaultController<Uint8Array>) => {
      if (outputEnded) return;
      outputEnded = true;
      controller.close();
      directionEnded();
    };

    const output = new ReadableStream<Uint8Array>(
      {
        start: (controller) => {
          release = guest.listen(
            (data) => {
              if (outputEnded) return;
              controller.enqueue(data);
              if ((controller.desiredSize ?? 0) < -MAX_QUEUED_TCP_BYTES) {
                endOutput(controller);
                inputGone.abort();
              }
            },
            () => endOutput(controller),
          );
        },
        // The client is gone: nothing more goes either way
        cancel: () => {
          if (!outputEnded) {
            outputEnded = true;
            directionEnded();
          }
          inputGone.abort();
        },
      },
      new ByteLengthQueuingStrategy({ highWaterMark: 0 }),
    );

    void input
      .pipeTo(new WritableStream({ write: guest.deliver }), { signal: inputGone.signal })
      .then(guest.inputEnded, () => {})
      .finally(directionEnded);
    return output;
  }

  /** One at a time, in the order of the calls. */
  private exclusive<T>(task: () => Promise<T>): Promise<T> {
    const result = this.lifecycle.then(task);
    this.lifecycle = result.then(
      () => {},
      () => {},
    );
    return result;
  }

  private async boot(
    spec: MachineSpec,
    generation: number,
    fresh: boolean,
    snapshot: string | null,
  ): Promise<void> {
    if (this.machine) {
      if (this.state !== "failed") return;
      // Nothing of a machine that failed is saved: it starts again from its last checkpoint
      await this.machine.stop();
      this.machine = null;
    }
    try {
      this.machine = await Machine.start(
        this.ctx.storage,
        spec,
        this.env.IMAGES,
        generation,
        {
          status: (state, detail) => this.setStatus(state, detail),
          serial: (data) => this.serialOutput(data),
          pointer: (absolute) => {
            this.absolutePointer = absolute;
            this.broadcast({ type: "pointer", absolute });
          },
          turn: () => this.afterTurn(),
          poweredOff: (machine) => void this.powerOff(machine),
        },
        fresh,
        snapshot,
      );
    } catch (error) {
      this.setStatus("failed", error instanceof Error ? error.message : String(error));
      throw error;
    }
    this.lastFrameAt = 0;
    this.lastStatsAt = 0;
    this.lastInputAt = this.machine.now();
    // The screen is a new one. Viewers get all of it now: a machine that copies its snapshot
    // gets few turns at first, and the screen would grow band by band
    this.machine.display.capture(true);
    for (const viewer of this.viewers) this.showScreen(viewer, null);
  }

  /** Save the machine (`poweredOff`: its disks only) and stop it. Returns false if there is none. */
  private async halt(poweredOff: boolean): Promise<boolean> {
    const machine = this.machine;
    if (!machine) return false;
    machine.pressKeysNow();
    await machine.checkpoint(poweredOff);
    await machine.stop();
    this.machine = null;
    return true;
  }

  /** The guest switched itself off. */
  private powerOff(machine: Machine): Promise<void> {
    return this.exclusive(async () => {
      // A reboot that waited in the queue has replaced the guest that switched itself off
      if (this.machine === machine && (await this.halt(true))) {
        this.setStatus("stopped", "The system powered off. Disks are saved.");
      }
    });
  }

  private fromViewer(viewer: Viewer, data: Uint8Array): void {
    const message = decodeClientMessage(data);
    if (!message) return;
    switch (message.type) {
      case "ack":
        viewer.undrawn = Math.max(0, viewer.undrawn - 1);
        if (viewer.stale) this.showScreen(viewer, null);
        break;
      case "refresh":
        viewer.stale = true;
        this.showScreen(viewer, null);
        break;
      case "stats":
        viewer.stats = message.subscribe;
        break;
      case "alive":
        break;
      default:
        this.input(message);
    }
  }

  private input(message: ClientMessage): void {
    if (!this.machine) return;
    this.lastInputAt = this.machine.now();
    this.machine.input(message);
  }

  /**
   * Send a viewer the update of the screen, or the whole screen if it missed one. A viewer that
   * has not drawn what it got gets nothing now and the whole screen later.
   */
  private showScreen(viewer: Viewer, update: Uint8Array<ArrayBuffer> | null): void {
    if (viewer.undrawn >= MAX_UNDRAWN_UPDATES) {
      viewer.stale = true;
      return;
    }
    if (viewer.stale || !update) {
      const snapshot = this.machine?.display.snapshot();
      if (!snapshot) return;
      update = encodeServerMessage(snapshot);
      viewer.stale = false;
    }
    viewer.undrawn++;
    this.send(viewer, update);
  }

  private afterTurn(): void {
    const machine = this.machine;
    if (!machine) return;
    const now = machine.now();

    // A frame is bounded work (see Display): the guest pays for it in its turn
    if (this.viewers.size > 0 && now - this.lastFrameAt >= FRAME_INTERVAL_MS) {
      this.lastFrameAt = now;
      const update = machine.display.capture();
      if (update) {
        const encoded = encodeServerMessage(update);
        this.framesSent++;
        this.frameBytesSent += encoded.length;
        for (const viewer of this.viewers) this.showScreen(viewer, encoded);
      }
    }

    if (now - this.lastStatsAt >= STATS_INTERVAL_MS) {
      const seconds = (now - this.lastStatsAt) / 1000;
      this.framesPerSecond = this.framesSent / seconds;
      this.frameBytesPerSecond = this.frameBytesSent / seconds;
      this.framesSent = 0;
      this.frameBytesSent = 0;
      this.lastStatsAt = now;
      const { instructions } = machine.stats();
      // A machine that was loaded anew counts from where its checkpoint was
      this.instructionsPerSecond = Math.max(0, instructions - this.instructionsSeen) / seconds;
      this.instructionsSeen = instructions;

      const stats = this.stats();
      if (stats) {
        const encoded = encodeServerMessage({ type: "stats", stats });
        for (const viewer of this.viewers) {
          if (viewer.stats) this.send(viewer, encoded);
        }
      }
    }
  }

  private stats(): Stats | null {
    if (!this.machine) return null;
    return {
      ...this.machine.stats(),
      instructionsPerSecond: this.instructionsPerSecond,
      framesPerSecond: this.framesPerSecond,
      frameBytesPerSecond: this.frameBytesPerSecond,
    };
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
    for (const viewer of this.viewers) this.send(viewer, encoded);
  }

  private send(viewer: Viewer, encoded: Uint8Array<ArrayBuffer>): void {
    try {
      viewer.socket.send(encoded);
    } catch {
      // The socket closed and its event has not arrived yet
      this.viewers.delete(viewer);
    }
  }
}
