// The Durable Object that owns a machine. The machine itself runs in a facet of it: the engine
// (src/engine), loaded together with the modules that the JIT of earlier runs generated. This
// class decides when the machine runs, when it is saved, and when the engine is loaded again
// with more of those modules.

import { DurableObject } from "cloudflare:workers";
import engineCode from "../../dist/engine/engine.txt";
import { id as engineId } from "../../dist/engine/manifest.json";
import seabios from "../../dist/engine/seabios.bin";
import v86Wasm from "../../dist/engine/v86.bin";
import vgabios from "../../dist/engine/vgabios.bin";
import type { Engine, Report } from "../engine";
import type { MachineSpec } from "../shared/catalog";
import type { Env } from "./env";
import { EMPTY_PACK, emptyPack, packKey, packModules, readPack, updatePack } from "./jit-pack";

const ENGINE = "engine";
const ENGINE_COMPATIBILITY_DATE = "2026-11-01";
/** The most that the platform gives one invocation. */
const ENGINE_CPU_MS = 300_000;

const TICK_MS = 20_000;
/** A machine that runs is saved this often. */
const CHECKPOINT_TICKS = 3;
/** A machine that nobody is connected to is saved and stopped after this long. */
const IDLE_TICKS = 3;
/** The engine is loaded again when the JIT has generated this many modules that it could not run. */
const OPTIMIZE_MIN_UNITS = 24;
/** Each generation of the engine runs longer before the next: 30 s, 1 min, 2 min, up to 10 min. */
const optimizeAfterMs = (generation: number) => Math.min(30_000 * 2 ** generation, 600_000);

export const ACTIONS = ["save", "sleep", "reboot", "optimize"] as const;
export type Action = (typeof ACTIONS)[number];

interface Stored {
  spec: MachineSpec;
  /** How many times the engine was loaded with a new set of modules. */
  generation: number;
}

export interface MachineInfo {
  spec: MachineSpec;
  generation: number;
  running: boolean;
  report: Report | null;
  /** How invocations of the engine failed, the last ones. */
  failures: Failure[];
}

interface Failure {
  at: string;
  text: string;
}

const FAILURES_KEPT = 40;

export class MachineDO extends DurableObject<Env> {
  private running = false;
  private startedAt = 0;
  private ticks = 0;
  private idleTicks = 0;
  /** Modules that the JIT generated since the engine was loaded. */
  private newUnits = 0;
  /** Counts the times that telling the time was started: only the last one goes on. */
  private clockRun = 0;
  /** The pack of JIT modules that the engine was loaded with last. */
  private loadedPack = EMPTY_PACK.id;
  private queue: Promise<void> = Promise.resolve();

  private get stored(): Stored | undefined {
    return this.ctx.storage.kv.get<Stored>("machine");
  }

  /** Create the machine. If it exists, it stays as it is. */
  create(spec: MachineSpec): MachineSpec {
    const existing = this.stored;
    if (existing) return existing.spec;
    this.ctx.storage.kv.put<Stored>("machine", { spec, generation: 0 });
    return spec;
  }

  async info(): Promise<MachineInfo | null> {
    const stored = this.stored;
    if (!stored) return null;
    return {
      ...stored,
      running: this.running,
      report: this.running ? await this.engine(stored).report() : null,
      failures: this.ctx.storage.kv.get<Failure[]>("failures") ?? [],
    };
  }

  /** Called by the log of the engine (EngineLog). */
  note(texts: string[]): void {
    if (!this.stored) return;
    const at = new Date().toISOString();
    const failures = [...(this.ctx.storage.kv.get<Failure[]>("failures") ?? []), ...texts.map((text) => ({ at, text }))];
    this.ctx.storage.kv.put("failures", failures.slice(-FAILURES_KEPT));
  }

  /** A browser connects. The machine starts if it does not run. */
  override async fetch(request: Request): Promise<Response> {
    // In the queue: the engine that the browser attaches to is the one that the queue has now
    const response = await this.exclusive(async () => {
      const stored = this.stored;
      if (!stored) return new Response("There is no such machine", { status: 404 });
      return (await this.loadedEngine(stored)).fetch(request);
    });
    // The browser sees the progress and a failure as status messages
    if (response.status === 101) void this.exclusive(() => this.start()).catch(() => {});
    return response;
  }

  /** A TCP connection to the serial port (`port` null) or to a port of the guest. */
  tcp(port: number | null, input: ReadableStream<Uint8Array>): Promise<ReadableStream<Uint8Array>> {
    return this.exclusive(async () => {
      const stored = this.stored;
      if (!stored) throw new Error("There is no such machine");
      const engine = await this.loadedEngine(stored);
      await this.start();
      return port === null ? engine.serial(input) : engine.dial(port, input);
    });
  }

  act(action: Action): Promise<void> {
    return this.exclusive(async () => {
      const stored = this.stored;
      if (!stored) throw new Error("There is no such machine");
      const engine = await this.loadedEngine(stored);
      switch (action) {
        case "save":
          return engine.checkpoint();
        case "sleep":
          return this.sleep(stored);
        case "reboot":
          await engine.reset(stored.spec, stored.generation);
          return this.started(stored);
        case "optimize":
          await this.collectJit(stored);
          if (this.newUnits > 0) await this.reload(stored);
      }
    });
  }

  /** Delete the machine with its disks. */
  destroy(): Promise<void> {
    return this.exclusive(async () => {
      this.stopped();
      this.ctx.facets.delete(ENGINE);
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
    });
  }

  override alarm(): Promise<void> {
    return this.exclusive(async () => {
      const stored = this.stored;
      // After the Durable Object was evicted, the machine waits for someone to connect
      if (!stored || !this.running) return;

      const engine = this.engine(stored);
      const report = await engine.report();
      if (report.state === "stopped" || report.state === "failed") {
        this.stopped();
        return;
      }
      this.tellTime(stored);

      this.ticks++;
      this.idleTicks = report.clients === 0 ? this.idleTicks + 1 : 0;
      if (this.idleTicks >= IDLE_TICKS) return this.sleep(stored);

      if (Date.now() - this.startedAt >= optimizeAfterMs(stored.generation)) {
        // The machine runs as well without the modules that are lost here
        await this.collectJit(stored).catch((error: Error) => console.error(`Collecting JIT modules failed: ${error.message}`));
        if (this.newUnits >= OPTIMIZE_MIN_UNITS) return this.reload(stored);
      }
      if (this.ticks % CHECKPOINT_TICKS === 0) await engine.checkpoint();

      await this.ctx.storage.setAlarm(Date.now() + TICK_MS);
    });
  }

  /** One at a time: operations that start, stop or replace the engine. */
  private exclusive<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task);
    this.queue = result.then(
      () => {},
      () => {},
    );
    return result;
  }

  private engine(stored: Stored): Fetcher<Engine> {
    return this.ctx.facets.get<Engine>(ENGINE, async () => {
      const pack = await readPack(this.env.BUCKET, await packKey(engineId, stored.spec));
      this.loadedPack = pack.id;
      // An isolate for this machine alone: the emulator keeps state in its modules
      const worker = this.env.LOADER.get(`${engineId}-${pack.id}-${this.ctx.id.toString()}`, () => ({
        compatibilityDate: ENGINE_COMPATIBILITY_DATE,
        compatibilityFlags: ["nodejs_compat"],
        limits: { cpuMs: ENGINE_CPU_MS },
        mainModule: "engine.js",
        modules: {
          "engine.js": engineCode,
          "v86.wasm": { wasm: v86Wasm },
          "seabios.bin": { data: seabios },
          "vgabios.bin": { data: vgabios },
          ...packModules(pack),
        },
        env: { IMAGES: this.ctx.exports.Images({ props: {} }) },
        tails: [this.ctx.exports.EngineLog({ props: { machine: this.ctx.id.name ?? "" } })],
      }));
      return { class: worker.getDurableObjectClass<Engine>("Engine", { limits: { cpuMs: ENGINE_CPU_MS } }) };
    });
  }

  /**
   * The engine, loaded. A stub may be of an engine that is gone, so a failure is tried again. An
   * engine that fails twice with the same modules of the JIT is loaded without them.
   */
  private loadedEngine(stored: Stored): Promise<Fetcher<Engine>> {
    const load = async () => {
      const engine = this.engine(stored);
      await engine.report();
      return engine;
    };
    return load()
      .catch((first: Error) => {
        this.ctx.facets.abort(ENGINE, first);
        return load();
      })
      .catch(async (second: Error) => {
        if (this.loadedPack === EMPTY_PACK.id) throw second;
        await emptyPack(this.env.BUCKET, await packKey(engineId, stored.spec), this.loadedPack);
        this.ctx.facets.abort(ENGINE, second);
        return load();
      });
  }

  private async start(): Promise<void> {
    const stored = this.stored;
    if (!stored || this.running) return;
    await this.engine(stored).start(stored.spec, stored.generation);
    await this.started(stored);
  }

  /**
   * Tell the engine the time from now on: it has no clock that moves while it computes. This
   * object waits while the engine computes, and after each call into the engine its clock shows
   * the time that has really passed. The engine answers a call when it wants the time again; a
   * timer of this object would be late while the engine is busy. Each alarm starts this again, as
   * part of its own invocation.
   */
  private tellTime(stored: Stored): void {
    const run = ++this.clockRun;
    const engine = this.engine(stored);
    const loop = async () => {
      while (this.clockRun === run) await engine.tick(Date.now());
    };
    void loop().catch(() => {});
  }

  private stopped(): void {
    this.running = false;
    this.clockRun++;
  }

  private async started(stored: Stored): Promise<void> {
    this.tellTime(stored);
    this.running = true;
    this.startedAt = Date.now();
    this.ticks = 0;
    this.idleTicks = 0;
    this.newUnits = 0;
    await this.ctx.storage.setAlarm(Date.now() + TICK_MS);
  }

  /** Save the machine and unload the engine. The next connection continues it. */
  private async sleep(stored: Stored): Promise<void> {
    await this.unload(stored, "stopped", "The machine is saved. Connect to continue.");
  }

  /** Save the machine and unload the engine, so that the next connection loads it with the current pack. */
  private async reload(stored: Stored): Promise<void> {
    await this.unload(stored, "optimizing", "Loading compiled code. The machine continues in a moment.");
    this.ctx.storage.kv.put<Stored>("machine", { ...stored, generation: stored.generation + 1 });
  }

  private async unload(stored: Stored, state: "stopped" | "optimizing", detail: string): Promise<void> {
    if (this.running) await this.engine(stored).shutdown(state, detail);
    this.stopped();
    this.ctx.facets.abort(ENGINE, new Error(detail));
    await this.ctx.storage.deleteAlarm();
  }

  /** Move the modules that the JIT generated from the engine to the pack. */
  private async collectJit(stored: Stored): Promise<void> {
    if (!this.running) return;
    const { units, used } = await this.engine(stored).takeJit();
    if (units.length + used.length === 0) return;
    await updatePack(this.env.BUCKET, await packKey(engineId, stored.spec), units, used);
    this.newUnits += units.length;
  }
}
