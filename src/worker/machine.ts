// The Durable Object that owns a machine. The machine itself runs in a facet of it: the engine
// (src/engine), loaded together with the modules that the JIT of earlier runs generated. This
// class decides when the machine runs, when it is saved, and when the engine is loaded again
// with more of those modules.

import { DurableObject } from "cloudflare:workers";
import engineCode from "../../dist/engine/engine.txt";
import { id as engineId, snapshotFormat } from "../../dist/engine/manifest.json";
import seabios from "../../dist/engine/seabios.bin";
import v86Wasm from "../../dist/engine/v86.bin";
import vgabios from "../../dist/engine/vgabios.bin";
import type { Engine, Report, SnapshotManifest } from "../engine";
import type { MachineSpec } from "../shared/catalog";
import type { Env } from "./env";
import { readSnapshotManifest } from "./images";
import {
  NO_PACK,
  NO_TALLY,
  needsOf,
  newestVersion,
  nextTally,
  packKey,
  packModules,
  readPack,
  tallied,
  updatePack,
  withPackInMemory,
  type Choice,
  type Needs,
  type Phase,
  type Tally,
} from "./jit-pack";
import type { Reader } from "./unchanging";

const ENGINE = "engine";
const ENGINE_COMPATIBILITY_DATE = "2026-11-01";
/** The most that the platform gives one invocation. */
const ENGINE_CPU_MS = 300_000;

/**
 * A machine runs in slices. One invocation of this object's alarm looks after the machine, runs
 * it for this long, and sets the alarm for now; the next invocation goes on. So whatever the
 * engine computes, an invocation of this object waits for it, and no invocation lasts long.
 */
const SLICE_MS = 15_000;
/** After a slice that failed with an engine that still answers, the next begins this much later. */
const SLICE_RETRY_MS = 1_000;
/**
 * It is saved so often that saving takes about a tenth of its time, within these bounds. What
 * the platform takes away without warning is then never more than this old. It does take it
 * away: an engine that computes hard is moved to another process once, seconds after it began.
 * So a machine is saved more often while its engine is young. Every save writes a row per
 * 64 KiB of memory that changed, and rows cost money.
 */
const CHECKPOINT_MIN_MS = 15_000;
const CHECKPOINT_MIN_YOUNG_MS = 5_000;
const ENGINE_YOUNG_MS = 60_000;
const CHECKPOINT_MAX_MS = 60_000;
const CHECKPOINT_SHARE = 0.1;
/** A machine that nobody is connected to is saved and stopped after this long. */
const UNATTENDED_MS = 60_000;
/**
 * The engine is loaded again with other JIT modules when they would have saved it this many
 * interpreted instructions (`Choice.gain`). That is about 4 s of work, which is what loading
 * costs: the machine is away for two seconds, and for two more when the platform moves the new
 * isolate some seconds later. Whoever pays the price of loading when he has lost as much
 * without it never pays more than twice the best. Each generation of the engine waits half as
 * long again, up to sixteen times: code that changes all the time is not worth following. The
 * machine asks each time that it has interpreted as much of code that it had generated a
 * module for and could not run. Until 2026-12-03 it loaded whenever it would get other
 * modules: a busy guest with more code than an engine holds was loaded anew every minute or
 * two without end (antiX: six times in ten minutes).
 */
const RELOAD_AFTER_UNAVAILABLE = 200e6;
/** A guest boots for this long, by its own clock. What it runs then is the code of a boot (see Phase). */
const BOOT_SECONDS = 900;
const reloadAfterUnavailable = (generation: number) => RELOAD_AFTER_UNAVAILABLE * Math.min(1.5 ** generation, 16);
/**
 * Loading the engine again stops the machine for a second or two. It waits for a moment in
 * which nobody has typed or moved the mouse for this long, looks for one this often, and stops
 * waiting after RELOAD_WAIT_MAX_MS.
 */
const RELOAD_INPUT_IDLE_MS = 2_000;
const RELOAD_RETRY_MS = 3_000;
const RELOAD_WAIT_MAX_MS = 90_000;

/** The snapshot that a machine without a checkpoint continues from, by its name, or null if it boots. */
const snapshotOf = (stored: Stored): string | null => (stored.cold ? null : stored.os);

export const ACTIONS = ["save", "sleep", "reboot", "optimize"] as const;
export type Action = (typeof ACTIONS)[number];

/** See MachineDO.outOfMemory. */
const MEMORY_ENDS_MAX = 2;

/** What the machine needed when a generation of its engine began (see Needs in jit-pack.ts). */
interface GenerationNeeds {
  generation: number;
  needs: Needs;
}

interface Stored {
  spec: MachineSpec;
  /** The system of the catalog that the machine was created as: the name of the snapshot that it can publish. */
  os: string | null;
  /** The machine boots from its images: it does not continue from the snapshot of its system. Absent in older records. */
  cold?: boolean;
  /** How many times the engine was loaded with a new set of modules. */
  generation: number;
  /**
   * The version of the JIT pack that the engine is loaded with. The machine keeps it until it
   * loads new modules itself or sleeps: another version is other code in a new isolate, and the
   * platform moves every new isolate that computes hard, which resets this object once more.
   */
  pack?: string;
  /** For which phase the engine got its modules from that version. */
  phase?: Phase;
  /**
   * The guest has booted: it has run for BOOT_SECONDS, or it began from a snapshot. From the next
   * load on, the engine gets the modules of a machine that runs. Not set before the first load.
   */
  booted?: boolean;
}

/**
 * From the last time that the machine brought its modules to the pack: the set of JIT modules
 * that its engine was loaded with (`selection` in jit-pack.ts), and the set that an engine
 * would get then. Kept in the object as `jit-choice`.
 */
interface Candidate {
  loaded: string;
  next: Choice;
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
  /** Somebody has connected to a machine that does not run: the alarm starts it. */
  private wanted = false;
  private startedAt = 0;
  private savedAt = 0;
  /** How long the last save took. */
  private saveMs = 0;
  /** Since when nobody is connected, or null if somebody is. */
  private unattendedSince: number | null = null;
  /**
   * Since when the engine waits to be loaded again with new JIT modules, or null if it does not.
   * It waits for the user to stop typing, but not for long, and not at all since ever.
   */
  private reloadWantedSince: number | null = null;
  /** The JIT modules of the engine are collected when it has interpreted this much that it had a module generated for. */
  private collectAfter = Infinity;
  /** This object is about to start again (see restart): it takes no more work. */
  private restarting = false;
  /** Counts the slices that were begun or ended from outside: only the last one runs the machine. */
  private clockRun = 0;
  private queue: Promise<void> = Promise.resolve();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // A machine whose owner starts more than once was evicted or reset in between. The platform
    // also resets an object to give it the code of a new deployment
    this.note([`owner started (version ${env.VERSION.id.slice(0, 8)})`]);
  }

  private get stored(): Stored | undefined {
    return this.ctx.storage.kv.get<Stored>("machine");
  }

  /** The machine, for work that needs its engine. */
  private get machine(): Stored {
    const stored = this.stored;
    if (!stored) throw new Error("There is no such machine");
    // The caller tries again and finds the object that follows this one
    if (this.restarting) throw new Error("The machine is restarting");
    return stored;
  }

  /** Create the machine. If it exists, it stays as it is. `os`: the system of the catalog that it is. */
  create(spec: MachineSpec, os: string | null, cold: boolean): MachineSpec {
    const existing = this.stored;
    if (existing) return existing.spec;
    this.ctx.storage.kv.put<Stored>("machine", { spec, os, cold, generation: 0 });
    this.note([`created (version ${this.env.VERSION.id.slice(0, 8)})`]);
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
    if (!this.stored) return new Response("There is no such machine", { status: 404 });
    if (this.restarting) return new Response("The machine is restarting", { status: 503 });
    // In the queue: the engine that the browser attaches to is the one that the queue has now
    return this.exclusive(async () => {
      const { engine, report } = await this.loadedEngine(this.machine);
      const response = await engine.fetch(request);
      if (response.status === 101 && report.state === "stopped") {
        // The machine does not run: it is new, was saved, or switched itself off. The alarm
        // starts it and runs it. The browser sees the progress and a failure as status messages
        this.wanted = true;
        await this.ctx.storage.setAlarm(Date.now());
      }
      return response;
    });
  }

  /** A TCP connection to the serial port (`port` null) or to a port of the guest. */
  tcp(port: number | null, input: ReadableStream<Uint8Array>): Promise<ReadableStream<Uint8Array>> {
    return this.exclusive(async () => {
      const { engine } = await this.loadedEngine(this.machine);
      await this.start();
      return port === null ? engine.serial(input) : engine.dial(port, input);
    });
  }

  act(action: Action): Promise<void> {
    return this.exclusive(async () => {
      const stored = this.machine;
      const { engine } = await this.loadedEngine(stored);
      switch (action) {
        case "save":
          return engine.checkpoint();
        case "sleep":
          return this.sleep(stored);
        case "reboot":
          await engine.reset(stored.spec, stored.generation);
          return this.started();
        case "optimize":
          await this.collectJit(stored);
          if (!this.wouldChange()) break;
          if (this.running) {
            // The alarm loads the engine again (`tend`), in a slice that begins now
            this.reloadWantedSince = Number.NEGATIVE_INFINITY;
            this.clockRun++;
            await this.ctx.storage.setAlarm(Date.now());
          } else {
            // Nothing runs: the next connection loads the engine with the newest modules
            await this.sleep(stored);
          }
      }
    });
  }

  /**
   * Publish the machine as it is now as the snapshot of its kind: new machines of that kind
   * continue from here. The JIT modules that it generated go to the pack of its kind first.
   */
  publish(): Promise<SnapshotManifest> {
    return this.exclusive(async () => {
      const stored = this.machine;
      // Not one that would have to be started for it: what it then showed would be its boot
      if (stored.os === null || !this.running) throw new Error("Only a running machine of the catalog has a snapshot");
      await this.collectJit(stored);
      const manifest = await this.engine(stored).publish(stored.os);
      if (!manifest) throw new Error("The machine does not run");
      return manifest;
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

  /** One slice of a running machine (see SLICE_MS). */
  override async alarm(): Promise<void> {
    try {
      const stored = await this.exclusive(() => this.awake());
      if (!stored) return;
      const sliceMs = this.reloadWantedSince === null ? SLICE_MS : RELOAD_RETRY_MS;
      // The next slice begins when the next save is due. A save that is due now is made in this one
      const now = Date.now();
      const saveDue = this.savedAt + this.saveEveryMs;
      const until = Math.min(now + sliceMs, saveDue > now ? saveDue : now + this.saveEveryMs);
      // The machine runs while this object looks after it: a save copies most of the memory
      // while the guest executes
      let tending = true;
      const tended = this.exclusive(() => this.tend(stored))
        .catch((error: Error) => {
          // The slice ends here: the next one goes on
          this.clockRun++;
          throw error;
        })
        .finally(() => {
          tending = false;
        });
      // Both end before this invocation goes on, also when one of them fails
      const [ran, cared] = await Promise.allSettled([this.run(until, () => tending), tended]);
      if (ran.status === "rejected") throw ran.reason;
      if (cared.status === "rejected") throw cared.reason;
      if (this.running && !this.restarting) await this.ctx.storage.setAlarm(Date.now());
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.note([`a slice failed: ${message}`]);
      // The words of the platform for an engine that ended as `exceededMemory`
      if (message.includes("exceeded its memory limit")) this.outOfMemory();
      await this.exclusive(() => this.recover());
    }
  }

  /**
   * After a slice that failed. An engine that still answers goes on in a moment. One that does
   * not is gone, and the browsers have lost it too: the machine continues from its last save
   * when they come back.
   */
  private async recover(): Promise<void> {
    const stored = this.stored;
    if (!stored || !this.running || this.restarting) return;
    const answers = await this.engine(stored)
      .report()
      .then(
        () => true,
        () => false,
      );
    if (answers) await this.ctx.storage.setAlarm(Date.now() + SLICE_RETRY_MS);
    else await this.ended(stored);
  }

  /**
   * The guest has stopped by itself, or the engine is gone. A reload that was asked for is not
   * lost with it: the engine is unloaded, and the next start loads the newest modules.
   */
  private async ended(stored: Stored): Promise<void> {
    this.stopped();
    if (this.reloadWantedSince !== null) await this.sleep(stored);
  }

  /**
   * The machine that this slice runs: started if somebody wants it, and put to sleep when
   * nobody uses it. Null if it does not run.
   */
  private async awake(): Promise<Stored | null> {
    const stored = this.stored;
    if (!stored || this.restarting) return null;

    const engine = this.engine(stored);
    let report = this.running ? await engine.report() : null;
    if (report?.state === "stopped" || report?.state === "failed") {
      await this.ended(stored);
      report = null;
    }
    if (!report) {
      // After the platform evicted this object, the machine waits for someone to connect
      if (!this.wanted) return null;
      await this.start();
      report = await this.engine(this.machine).report();
    }
    this.wanted = false;

    const now = Date.now();
    this.unattendedSince = report.clients > 0 ? null : (this.unattendedSince ?? now);
    if (this.unattendedSince !== null && now - this.unattendedSince >= UNATTENDED_MS) {
      await this.sleep(stored);
      return null;
    }
    return stored;
  }

  /** Look after a running machine: load new JIT modules when they are worth it, and save it. */
  private async tend(stored: Stored): Promise<void> {
    if (!this.running) return;
    const engine = this.engine(stored);
    const now = Date.now();
    const stats = (await engine.report()).stats;
    // The machine runs as well without the modules that are lost here
    const collect = () => this.collectJit(stored).catch((error: Error) => console.error(`Collecting JIT modules failed: ${error.message}`));
    if ((stats?.uptimeSeconds ?? 0) >= BOOT_SECONDS && !this.machine.booted) {
      // What the engine missed until here is code of the boot: it goes to the pack as that
      await collect();
      this.haveBooted();
    }
    const unavailable = stats?.unavailableInstructions ?? 0;
    if (this.reloadWantedSince === null && unavailable >= this.collectAfter) {
      const reloadAfter = reloadAfterUnavailable(stored.generation);
      await collect();
      if (unavailable >= reloadAfter && this.gains()) {
        this.reloadWantedSince = now;
      } else {
        // Half way, the modules are in the pack for the case that the platform restarts this
        // object. Later, nothing that it generated would be loaded: asked again after as much more
        this.collectAfter = unavailable < reloadAfter ? reloadAfter : unavailable + reloadAfter;
      }
    }
    const reloadWantedSince = this.reloadWantedSince;
    const quiet = async () =>
      reloadWantedSince !== null &&
      ((await engine.report()).inputIdleMs >= RELOAD_INPUT_IDLE_MS || Date.now() - reloadWantedSince >= RELOAD_WAIT_MAX_MS);
    if (await quiet()) {
      await collect();
      // Asked again: the user may have begun to type while the modules went to the pack, and
      // the pack may give the machine what it has after all
      if (await quiet()) {
        // Whoever asked for it, the machine or its user, had the reason
        if (this.wouldChange()) return this.reload();
        this.reloadWantedSince = null;
        this.collectAfter = unavailable + reloadAfterUnavailable(stored.generation);
      }
    }
    if (Date.now() - this.savedAt >= this.saveEveryMs) {
      const startedAt = Date.now();
      await engine.checkpoint();
      this.savedAt = Date.now();
      this.saveMs = this.savedAt - startedAt;
    }
  }

  private get saveEveryMs(): number {
    const least = Date.now() - this.startedAt < ENGINE_YOUNG_MS ? CHECKPOINT_MIN_YOUNG_MS : CHECKPOINT_MIN_MS;
    return Math.min(Math.max(this.saveMs / CHECKPOINT_SHARE, least), CHECKPOINT_MAX_MS);
  }

  /** What this object is to a read of the bucket (see readUnchanging). */
  private readonly reader: Reader = {
    later: (work) => this.ctx.waitUntil(work),
    note: (text) => this.note([text]),
  };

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
      const worker = await this.engineWorker(stored);
      return { class: worker.getDurableObjectClass<Engine>("Engine", { limits: { cpuMs: ENGINE_CPU_MS } }) };
    });
  }

  /** The loaded code of the engine: an isolate for this machine alone, since the emulator keeps state in its modules. */
  private async engineWorker(stored: Stored): Promise<WorkerStub> {
    const key = await packKey(stored.spec);
    // Read now: `stored` may be older than the last decision
    let now = this.machine;
    if (now.booted === undefined) {
      // Decided once: a machine that begins from a snapshot begins where another one had booted
      const from = snapshotOf(now);
      const snapshot = from === null ? null : await readSnapshotManifest(this.env.BUCKET, snapshotFormat, from);
      now = { ...this.machine, booted: snapshot !== null };
      this.ctx.storage.kv.put<Stored>("machine", now);
    }
    // The engine is loaded anew here in any case. If other modules are worth loading it for,
    // it gets them now: that saves the reload that `tend` would make
    if (now.pack !== undefined && this.gains()) now = this.nextGeneration(now);
    if (now.pack === undefined) {
      now = { ...now, pack: await newestVersion(this.env.BUCKET, key), phase: this.phase(now) };
      this.ctx.storage.kv.put<Stored>("machine", now);
    }
    const version = now.pack ?? NO_PACK;
    const phase = now.phase ?? "boot";
    // A generation is an isolate of its own: what an engine has compiled stays in its isolate
    const { generation } = now;
    const id = `${engineId}-${version}-${phase}-${generation}-${this.ctx.id.toString()}`;
    // What the machine needed when this generation began: the loader may ask for the code of
    // an isolate again, and it is to get the same modules
    const kept = this.ctx.storage.kv.get<GenerationNeeds>("jit-needs");
    const needs = kept?.generation === generation ? kept.needs : [];
    // Read when the loader asks, not kept: a pack is megabytes (see withPackInMemory)
    const code = async () => {
      const pack = await readPack(this.env.BUCKET, key, version, this.reader);
      if (!pack) {
        this.keepPack(undefined);
        this.restart("the bucket does not keep its JIT modules any more");
        throw new Error("The bucket does not keep the JIT modules of the machine any more");
      }
      return {
        compatibilityDate: ENGINE_COMPATIBILITY_DATE,
        compatibilityFlags: ["nodejs_compat"],
        limits: { cpuMs: ENGINE_CPU_MS },
        mainModule: "engine.js",
        modules: {
          "engine.js": engineCode,
          "v86.wasm": { wasm: v86Wasm },
          "seabios.bin": { data: seabios },
          "vgabios.bin": { data: vgabios },
          ...(await packModules(pack, phase, needs)),
        },
        env: { IMAGES: this.ctx.exports.Images({ props: { snapshotFormat, machine: this.ctx.id.name ?? "" } }) },
        tails: [this.ctx.exports.EngineLog({ props: { machine: this.ctx.id.name ?? "" } })],
      };
    };
    return this.env.LOADER.get(id, () => withPackInMemory(code));
  }

  /**
   * The engine, loaded, and what it reports. A stub may be of an engine that is gone, so a
   * failure is tried again. An engine that fails twice with JIT modules is loaded without them:
   * this object starts again. One that fails without them cannot be loaded.
   */
  private loadedEngine(stored: Stored): Promise<{ engine: Fetcher<Engine>; report: Report }> {
    const load = async () => {
      const engine = this.engine(stored);
      return { engine, report: await engine.report() };
    };
    return load()
      .catch((first: Error) => {
        this.ctx.facets.abort(ENGINE, first);
        return load();
      })
      .catch(async (second: Error) => {
        const pack = this.stored?.pack;
        if (pack !== undefined && pack !== NO_PACK) {
          // For this machine only: what failed may have been the bucket or the platform
          this.keepPack(NO_PACK);
          this.restart("the engine did not load with its JIT modules");
        }
        throw second;
      });
  }

  /** The version of the JIT pack that the engine is loaded with from now on. Undefined: the newest, when it is loaded next. */
  private keepPack(pack: string | undefined): void {
    const stored = this.stored;
    if (stored) this.ctx.storage.kv.put<Stored>("machine", { ...stored, pack });
  }

  /** An engine that is loaded now gets other modules than this one has. */
  /**
   * The engine ended because its isolate had no memory left. Its JIT modules are the part of
   * that memory which this object chooses, and an engine that is started again gets the same
   * ones. So one that ends this way MEMORY_ENDS_MAX times goes on without modules, until its
   * machine gets others (`nextGeneration`). On 2026-12-02, engines with more modules than they
   * had memory for ended every 34 s for as long as their machines ran.
   */
  private outOfMemory(): void {
    const ends = (this.ctx.storage.kv.get<number>("jit-memory-ends") ?? 0) + 1;
    this.ctx.storage.kv.put("jit-memory-ends", ends);
    if (ends < MEMORY_ENDS_MAX || this.stored?.pack === NO_PACK) return;
    this.keepPack(NO_PACK);
    this.note([`the engine ran out of memory ${ends} times: it goes on without JIT modules`]);
  }

  /** Whether an engine that is loaded now gets other modules than the one that the machine has. */
  /** An engine that is loaded now gets other modules than the one in use has. */
  private wouldChange(): boolean {
    const candidate = this.ctx.storage.kv.get<Candidate>("jit-choice");
    return candidate !== undefined && candidate.next.modules !== candidate.loaded;
  }

  /**
   * The other modules are worth an engine of its own: with them, the guest would have run as
   * compiled code what loading costs, on balance. A guest that needs more code than an engine
   * holds misses some of it with any choice, and gains nothing from another one.
   */
  private gains(): boolean {
    const candidate = this.ctx.storage.kv.get<Candidate>("jit-choice");
    return this.wouldChange() && candidate !== undefined && candidate.next.gain >= reloadAfterUnavailable(this.machine.generation);
  }

  /**
   * The machine as its next engine finds it: a generation further, with the newest pack and
   * with what the machine needed until now (`jit-needs`).
   */
  private nextGeneration(stored: Stored): Stored {
    const needs = needsOf(this.ctx.storage.kv.get<Tally>("jit-demand") ?? NO_TALLY);
    const next = { ...stored, generation: stored.generation + 1, pack: undefined };
    this.ctx.storage.kv.put<Tally>("jit-demand", nextTally(needs));
    this.ctx.storage.kv.put<GenerationNeeds>("jit-needs", { generation: next.generation, needs });
    this.ctx.storage.kv.delete("jit-choice");
    this.ctx.storage.kv.delete("jit-memory-ends");
    this.ctx.storage.kv.put<Stored>("machine", next);
    return next;
  }

  private haveBooted(): void {
    const stored = this.stored;
    if (stored && !stored.booted) this.ctx.storage.kv.put<Stored>("machine", { ...stored, booted: true });
  }

  /** The phase that the machine is in. The engine has the modules of `Stored.phase` until it is loaded again. */
  private phase(stored: Stored): Phase {
    return stored.booted ? "run" : "boot";
  }

  private async start(): Promise<void> {
    if (this.running) return;
    const engine = this.engine(this.machine);
    // Loading the engine decides with which JIT modules, and that can be a new generation
    await engine.report();
    const stored = this.machine;
    // A machine that has no checkpoint of its own continues from the snapshot of its kind
    await engine.start(stored.spec, stored.generation, snapshotOf(stored));
    await this.started();
  }

  /**
   * Run the machine until `until` and for as long as it is `tending`: the guest executes one turn in each call into the engine,
   * and this object waits for it. The engine has no clock that moves while it computes; after
   * each call the clock of this object shows the time that has really passed, and the next call
   * tells the engine. A machine that is not called stands still.
   */
  private async run(until: number, tending: () => boolean): Promise<void> {
    const stored = this.stored;
    if (!stored) return;
    const run = ++this.clockRun;
    const engine = this.engine(stored);
    try {
      // Also while the machine is looked after: a guest that stands still meanwhile loses time
      while (this.clockRun === run && (Date.now() < until || tending())) {
        // The clock of this object is behind real time by up to two seconds here, and exact
        // now and then: the engine keeps the time of the guest itself (see engine/clock.ts)
        await engine.tick(Date.now());
        // The engine answers and is called again without the platform looking at anything else:
        // without this timer, no browser and no other call reaches the engine or this object
        // while the guest executes (measured on staging, 2026-12-01)
        await scheduler.wait(0);
      }
    } catch (error) {
      // Whoever stopped or replaced the engine meanwhile has taken care of the rest
      if (this.clockRun === run) throw error;
    }
  }

  private stopped(): void {
    this.running = false;
    this.clockRun++;
  }

  private async started(): Promise<void> {
    this.running = true;
    this.startedAt = Date.now();
    this.savedAt = this.startedAt;
    this.saveMs = 0;
    this.unattendedSince = null;
    this.reloadWantedSince = null;
    this.collectAfter = reloadAfterUnavailable(this.machine.generation) / 2;
    // The alarm runs the machine from here
    await this.ctx.storage.setAlarm(Date.now());
  }

  /** Save the machine and unload the engine. The next connection continues it, with the newest JIT modules. */
  private async sleep(stored: Stored): Promise<void> {
    // The machine runs as well without the modules that are lost here
    await this.collectJit(stored).catch((error: Error) => console.error(`Collecting JIT modules failed: ${error.message}`));
    await this.unload(stored, "stopped", "Saved. Reconnect to resume.");
    if (this.wouldChange()) this.nextGeneration(this.machine);
    else this.keepPack(undefined);
    this.reloadWantedSince = null;
  }

  /**
   * Save the machine and load its engine anew, with the newest JIT modules. The object stays:
   * one that restarted itself for this (`ctx.abort`) was away for seven seconds more with 500 MB
   * of storage, ten with 750 (measured 2026-12-02).
   */
  private async reload(): Promise<void> {
    await this.unload(this.machine, "optimizing", "Loading compiled code. Back in a few seconds.");
    // Read now: collecting the modules has written to it
    this.nextGeneration(this.machine);
    // The alarm loads the engine anew, with the newest modules
    this.wanted = true;
    await this.ctx.storage.setAlarm(Date.now());
  }

  /** Start this object again. The next connection finds a new object, which reads the pack anew. */
  private restart(why: string): void {
    this.note([`restarting: ${why}`]);
    this.restarting = true;
    // What was written is stored first. Nobody waits for an answer of the invocation that
    // comes here: it ends with the object
    const abort = () => setTimeout(() => this.ctx.abort(`do86 restarts the machine's object: ${why}`), 0);
    void this.ctx.storage.sync().then(abort, abort);
  }

  private async unload(stored: Stored, state: "stopped" | "optimizing", detail: string): Promise<void> {
    if (this.running) await this.engine(stored).shutdown(state, detail);
    this.stopped();
    this.ctx.facets.abort(ENGINE, new Error(detail));
    await this.ctx.storage.deleteAlarm();
  }

  /** Move the modules that the JIT generated from the engine to the pack, with what the engine missed and used. */
  private async collectJit(stored: Stored): Promise<void> {
    if (!this.running) return;
    const engine = this.engine(stored);
    const report = await engine.takeJit();
    if (report.units.length + report.ran.length + report.interpreted.length === 0) return;
    const tally = tallied(this.ctx.storage.kv.get<Tally>("jit-demand") ?? NO_TALLY, report);
    this.ctx.storage.kv.put<Tally>("jit-demand", tally);
    // What a guest executes before it has booted is the code of its boot
    const next = await updatePack(this.env.BUCKET, await packKey(stored.spec), report, this.phase(this.machine), tally, this.reader);
    this.ctx.storage.kv.put<Candidate>("jit-choice", { loaded: (await engine.report()).jitSelection, next });
  }
}
