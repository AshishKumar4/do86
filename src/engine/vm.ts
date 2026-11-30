// One emulated PC: Stratum with its memory, disks, screen, network and clock, and the loop that
// runs it in turns.

import { V86, type CPU, type TCPConnection } from "../../vendor/stratum/libv86.mjs";
import type { MachineSpec, MediaSource } from "../shared/catalog";
import { statsFrom, type ClientMessage, type MachineState, type Stats } from "../shared/protocol";
import { Clock, SYNC_INTERVAL_MS } from "./clock";
import { Disk } from "./disk";
import { Display } from "./display";
import { Jit } from "./jit";
import { Media, type ImageBucket } from "./media";
import { Network } from "./network";
import { BLOCK_SIZE, BlockStore, Kind, SYNC_BYTES } from "./store";
import seabios from "./seabios.bin";
import vgabios from "./vgabios.bin";
import v86Wasm from "./v86.wasm";

/**
 * Guest RAM that stays in the memory of the isolate. The rest of it is paged from the store.
 * With 96 MiB and with 128 MiB, large guests ended as `exceededMemory` (measured on staging).
 */
const RAM_POOL_BYTES = 64 * 1024 * 1024;

/** A turn runs the guest for about this long before other events get their chance. */
const TURN_MS = 6;
const TURN_INSTRUCTIONS_MIN = 2_000;
const TURN_INSTRUCTIONS_MAX = 1_000_000;
/**
 * The sleep of a guest that has nothing to do. Devices wake it earlier. A timer shorter than a
 * millisecond would fire at once without the clock moving, and the guest would wait forever.
 */
/** Input that arrives while the machine is saved is kept up to this many messages. */
const HELD_INPUT_MAX = 256;
const IDLE_MS_MIN = 1;
const IDLE_MS_MAX = 100;
/**
 * A guest that executes without a pause gets one of a millisecond after this many turns. Turns
 * that follow each other at once leave no time to the Durable Object that owns the machine: it
 * would not learn that the machine wants the time, and its alarm would be late.
 */
const TURNS_BETWEEN_PAUSES = Math.round(SYNC_INTERVAL_MS / TURN_MS);

/** A checkpoint is written in steps of this many blocks, each made durable before the next. */
const SAVE_STEP_BLOCKS = SYNC_BYTES / BLOCK_SIZE;

const BOOT_ORDER = { cdrom: 0x123, disk: 0x312, floppy: 0x321 } as const;

/** The drives of a machine, in the order of their kinds in the store. */
const DRIVES = ["floppy", "cdrom", "disk", "sata"] as const;
type Drive = (typeof DRIVES)[number];

const CHECKPOINT = "checkpoint";

interface Checkpoint {
  /** The machine it was taken from; it cannot be restored into another. */
  spec: string;
  stateBytes: number;
  /** The clock of the machine when it was saved. */
  clockMs: number;
  /** The guest switched itself off: its disks are kept and it boots again. */
  poweredOff: boolean;
}

export interface MachineEvents {
  status(state: MachineState, detail: string): void;
  serial(data: Uint8Array): void;
  pointer(absolute: boolean): void;
  /** A turn ended: the screen may have changed. */
  turn(): void;
  /** The guest switched itself off. */
  poweredOff(): void;
}

export class Machine {
  readonly display: Display;
  readonly jit: Jit;

  private state: MachineState = "running";
  private readonly clock: Clock;

  private resume: (() => void) | null = null;
  private idleMs = 0;
  private timer: NodeJS.Timeout | undefined = undefined;
  private inTurn = false;
  private turns = 0;
  private turnsSincePause = 0;
  /** Answers the one who told the time last, when the machine wants to be told again. */
  private askForTime: (() => void) | null = null;

  /** A checkpoint that is in progress. */
  private saving: Promise<void> | null = null;
  private serialOut: number[] = [];
  private heldInput: ClientMessage[] = [];
  private checkpoints = 0;
  private lastCheckpointMs = 0;
  private lastCheckpointExtents = 0;

  private constructor(
    private readonly emulator: V86,
    private readonly cpu: CPU,
    private readonly store: BlockStore,
    private readonly spec: MachineSpec,
    private readonly disks: Disk[],
    private readonly media: Media,
    private readonly network: Network | null,
    private readonly events: MachineEvents,
    private readonly generation: number,
    parts: { display: Display; clock: Clock; jit: Jit },
  ) {
    this.display = parts.display;
    this.clock = parts.clock;
    this.jit = parts.jit;
  }

  /**
   * Boot the machine, or continue it from its last checkpoint. `fresh`: boot it with the disks
   * of its last checkpoint and nothing else.
   */
  static async start(
    storage: DurableObjectStorage,
    spec: MachineSpec,
    bucket: ImageBucket,
    generation: number,
    events: MachineEvents,
    fresh: boolean,
  ): Promise<Machine> {
    const store = new BlockStore(storage);
    const media = new Media(bucket);
    const specText = JSON.stringify(spec);

    const saved = store.record<Checkpoint>(CHECKPOINT);
    const restorable = saved !== undefined && saved.spec === specText && !saved.poweredOff && !fresh;
    if (saved && !restorable) {
      // A machine that was switched off or changed keeps its disks and nothing else
      store.discard(CHECKPOINT, [Kind.ram, Kind.video, Kind.state]);
    }
    events.status(restorable ? "restoring" : "starting", spec.name);

    const parts: { display?: Display; network?: Network; machine?: Machine } = {};
    const sizes = store.record<Partial<Record<Drive, number>>>("media-sizes") ?? {};
    const disks: Partial<Record<Drive, Disk>> = {};
    for (const [index, drive] of DRIVES.entries()) {
      const source: MediaSource | undefined = spec[drive];
      if (!source) continue;
      const size = (sizes[drive] ??= await media.size(source));
      disks[drive] = new Disk(store, Kind.disk + index, source, size, media, (error) =>
        parts.machine?.fail(`Reading the ${drive} image failed: ${error.message}`),
      );
    }
    storage.kv.put("media-sizes", sizes);

    const kernel = spec.kernel && (await media.readAll(spec.kernel.image));
    const initrd = spec.kernel?.initrd && (await media.readAll(spec.kernel.initrd));

    const jit = new Jit();
    const clock = new Clock(restorable ? saved.clockMs : 0);
    const loaded = Promise.withResolvers<void>();

    const emulator = new V86({
      wasm_fn: async (imports) => new WebAssembly.Instance(v86Wasm, imports).exports,
      bios: { buffer: seabios },
      vga_bios: { buffer: vgabios },
      memory_size: spec.memoryMb * 1024 * 1024,
      memory_pool_size: RAM_POOL_BYTES,
      vga_memory_size: spec.videoMemoryMb * 1024 * 1024,
      cpu_count: spec.cpus,
      acpi: spec.acpi,
      autostart: false,
      disable_keyboard: true,
      disable_mouse: true,
      disable_speaker: true,
      boot_order: BOOT_ORDER[spec.boot],
      net_device: { type: spec.network },
      fda: disks.floppy,
      cdrom: disks.cdrom,
      hda: disks.disk,
      ahci: disks.sata ? [disks.sata] : undefined,
      multiboot: spec.kernel?.format === "multiboot" && kernel ? { buffer: kernel } : undefined,
      bzimage: spec.kernel?.format === "bzimage" && kernel ? { buffer: kernel } : undefined,
      initrd: initrd ? { buffer: initrd } : undefined,
      cmdline: spec.kernel?.commandLine,
      microtick: clock.now,
      yield: (idleMs, resume) => parts.machine?.yielded(idleMs, resume),
      ram_store: {
        load: (extent, into) => store.read(Kind.ram, extent, into),
        store: (extent, bytes) => store.write(Kind.ram, extent, bytes),
      },
      jit_modules: jit,
      network_adapter: (bus) => (parts.network = new Network(bus)),
      screen_adapter: (fillBuffer) => (parts.display = new Display(fillBuffer)),
    });
    media.decompress = (size, compressed) => emulator.zstd_decompress(size, compressed);
    emulator.add_listener("emulator-loaded", () => loaded.resolve());
    emulator.add_listener("emulator-load-failed", (error) => loaded.reject(error));
    await loaded.promise;

    const cpu = emulator.v86.cpu;
    if (!parts.display) throw new Error("The emulator did not create its screen");

    // Instructions, and the extra work that some of them are. The memory moves when it grows
    const instructionsAt = cpu.instruction_counter.byteOffset;
    const extraWorkAt = cpu.get_extra_work_ptr();
    let memory = new Uint32Array(cpu.wasm_memory.buffer);
    clock.attach(() => {
      if (memory.length === 0) memory = new Uint32Array(cpu.wasm_memory.buffer);
      return (memory[instructionsAt >> 2] ?? 0) + (memory[extraWorkAt >> 2] ?? 0);
    });

    const machine = new Machine(
      emulator,
      cpu,
      store,
      spec,
      Object.values(disks),
      media,
      spec.network === "none" ? null : (parts.network ?? null),
      events,
      generation,
      { display: parts.display, clock, jit },
    );
    parts.machine = machine;

    if (restorable) {
      // Setting up the emulator may have paged memory out: none of that belongs to the checkpoint
      store.rollback();
      const state = new Uint8Array(saved.stateBytes);
      for (let at = 0; at < state.length; at += BLOCK_SIZE) {
        const block = new Uint8Array(BLOCK_SIZE);
        store.read(Kind.state, at / BLOCK_SIZE, block);
        state.set(block.subarray(0, Math.min(BLOCK_SIZE, state.length - at)), at);
      }
      await emulator.restore_state(state.buffer);
      cpu.ram_restore_from_store(store.ids(Kind.ram));
      cpu.video_memory_restore((chunk, into) => store.read(Kind.video, chunk, into));
    }

    emulator.add_listener("serial0-output-byte", (byte) => machine.serialOut.push(byte));
    emulator.add_listener("vmware-absolute-mouse", (absolute) => events.pointer(absolute));
    emulator.add_listener("acpi-power-off", () => events.poweredOff());

    events.status("running", spec.name);
    await emulator.run();
    return machine;
  }

  /** Called by the emulator after each run of the cpu. */
  private yielded(idleMs: number, resume: () => void): void {
    this.resume = resume;
    this.idleMs = idleMs;
    // Outside a turn this is a device that has work for an idle guest
    if (!this.inTurn && this.state === "running") this.schedule(0);
  }

  private schedule(delayMs: number): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.turn(), delayMs);
  }

  private turn(): void {
    this.timer = undefined;
    if (this.state !== "running" || !this.resume) return;

    const turnInstructions = Math.min(
      Math.max(Math.round(this.clock.instructionsIn(TURN_MS)), TURN_INSTRUCTIONS_MIN),
      TURN_INSTRUCTIONS_MAX,
    );

    this.inTurn = true;
    this.turns++;
    this.cpu.set_main_loop_work(turnInstructions);
    this.clock.beginTurn();
    const resume = this.resume;
    this.resume = null;
    this.idleMs = 0;
    try {
      resume();
      this.clock.endTurn(this.idleMs > 0);
      this.inTurn = false;

      if (this.serialOut.length > 0) {
        this.events.serial(Uint8Array.from(this.serialOut));
        this.serialOut = [];
      }
      this.events.turn();
    } catch (error) {
      this.inTurn = false;
      this.fail(error instanceof Error ? `${error.message}\n${error.stack ?? ""}` : String(error));
      return;
    }
    if (this.clock.sinceSync >= SYNC_INTERVAL_MS) this.askForTime?.();

    if (this.store.unsyncedBytes >= SYNC_BYTES) {
      // Evicted memory and disk writes: the guest waits until the storage has taken them
      this.clock.interrupted();
      void this.store.sync().then(() => {
        this.clock.interrupted();
        this.cpu.ram_writes_synced();
        this.continue();
      });
    } else {
      this.cpu.ram_writes_synced();
      this.continue();
    }
  }

  /** The machine cannot go on. Its last checkpoint is intact, and nothing of now is saved. */
  fail(detail: string): void {
    if (this.state === "failed" || this.state === "stopped") return;
    this.state = "failed";
    clearTimeout(this.timer);
    this.heldInput = [];
    this.events.status("failed", detail);
    this.askForTime?.();
  }

  private continue(): void {
    if (!this.resume || this.state !== "running") return;
    if (this.idleMs > 0) {
      this.turnsSincePause = 0;
      this.schedule(Math.min(Math.max(Math.ceil(this.idleMs), IDLE_MS_MIN), IDLE_MS_MAX));
    } else {
      this.turnsSincePause = (this.turnsSincePause + 1) % TURNS_BETWEEN_PAUSES;
      this.schedule(this.turnsSincePause === 0 ? IDLE_MS_MIN : 0);
    }
  }

  /** The clock of the machine: milliseconds since it started, at the pace of real time. */
  now(): number {
    return this.clock.now();
  }

  /**
   * The real time, in milliseconds, from a host whose clock moves (see Clock). Resolves when the
   * machine wants to be told the time again.
   */
  sync(realNow: number): Promise<void> {
    this.clock.sync(realNow);
    this.askForTime?.();
    // A machine that does not run keeps no time, and the timers of its engine are free to wait
    if (this.state !== "running") return scheduler.wait(SYNC_INTERVAL_MS);

    const { promise, resolve } = Promise.withResolvers<void>();
    this.askForTime = resolve;
    return promise;
  }

  /** Input of a browser. While the machine is being saved it waits; some of it, the rest is lost. */
  input(message: ClientMessage): void {
    if (this.state === "saving") {
      if (this.heldInput.length < HELD_INPUT_MAX) this.heldInput.push(message);
      return;
    }
    if (this.state !== "running") return;
    const bus = this.emulator.bus;
    switch (message.type) {
      case "key": {
        const release = message.down ? 0 : 0x80;
        if (message.scancode > 0xff) bus.send("keyboard-code", message.scancode >> 8);
        bus.send("keyboard-code", (message.scancode & 0x7f) | release);
        break;
      }
      case "mouseMove":
        bus.send("mouse-delta", [message.dx, -message.dy]);
        break;
      case "mousePosition":
        bus.send("mouse-absolute", [message.x, message.y, 0xffff, 0xffff]);
        break;
      case "mouseButtons":
        bus.send("mouse-click", [(message.buttons & 1) !== 0, (message.buttons & 2) !== 0, (message.buttons & 4) !== 0]);
        break;
      case "mouseWheel":
        bus.send("mouse-wheel", [message.dy, 0]);
        break;
      case "serial":
        for (const byte of message.data) bus.send("serial0-input", byte);
        break;
      case "ack":
      case "refresh":
      case "stats":
      case "alive":
        break;
    }
  }

  /** Open a TCP connection to a port of the guest. */
  dial(port: number): TCPConnection | null {
    return this.network?.dial(port) ?? null;
  }

  /**
   * Save the machine: memory, devices and disks as they are at one moment. The guest does not
   * run meanwhile. `poweredOff` saves the disks only.
   */
  async checkpoint(poweredOff = false): Promise<void> {
    while (this.saving) await this.saving;
    if (this.state !== "running") return;
    this.saving = this.save(poweredOff).finally(() => {
      this.saving = null;
      this.clock.interrupted();
      if (this.state !== "saving") return;
      this.state = "running";
      this.events.status("running", this.spec.name);
      this.network?.release();
      for (const message of this.heldInput.splice(0)) this.input(message);
      if (this.resume) this.schedule(0);
    });
    await this.saving;
  }

  private async save(poweredOff: boolean): Promise<void> {
    this.state = "saving";
    this.clock.interrupted();
    this.events.status("saving", this.spec.name);
    this.network?.hold();
    const startedAt = performance.now();

    await Promise.all(this.disks.map((disk) => disk.drained()));

    let extents = 0;
    let stateBytes = 0;
    if (!poweredOff) {
      const putRam = (extent: number, bytes: Uint8Array) => {
        this.store.write(Kind.ram, extent, bytes);
        extents++;
      };
      while (!this.cpu.ram_save_changed(putRam, SAVE_STEP_BLOCKS)) await this.store.sync();
      this.cpu.ram_save_low(putRam);
      await this.store.sync();

      const putVideo = (chunk: number, bytes: Uint8Array) => this.store.write(Kind.video, chunk, bytes);
      while (!this.cpu.video_memory_save_changed(putVideo, SAVE_STEP_BLOCKS)) await this.store.sync();

      const state = new Uint8Array(await this.emulator.save_state());
      stateBytes = state.length;
      for (let at = 0; at < state.length; at += BLOCK_SIZE) {
        this.store.write(Kind.state, at / BLOCK_SIZE, state.subarray(at, at + BLOCK_SIZE));
        if (this.store.unsyncedBytes >= SYNC_BYTES) await this.store.sync();
      }
      await this.store.sync();
    }

    const checkpoint: Checkpoint = { spec: JSON.stringify(this.spec), stateBytes, clockMs: this.clock.now(), poweredOff };
    this.store.commit(CHECKPOINT, checkpoint);
    await this.store.sync();
    this.cpu.ram_writes_synced();

    this.checkpoints++;
    this.lastCheckpointMs = performance.now() - startedAt;
    this.lastCheckpointExtents = extents;
  }

  /** Stop the machine for good. A checkpoint that is in progress completes first. */
  async stop(): Promise<void> {
    while (this.saving) await this.saving;
    const resume = this.state === "failed" ? null : this.resume;
    this.state = "stopped";
    this.askForTime?.();
    clearTimeout(this.timer);
    this.timer = undefined;
    this.resume = null;
    this.network?.destroy();
    if (resume) {
      // The emulator stops when it is next asked to run
      const stopped = this.emulator.stop();
      resume();
      await stopped;
    }
  }

  stats(): Stats {
    const ram = this.cpu.ram_get_stats();
    return statsFrom({
      uptimeSeconds: this.clock.now() / 1000,
      instructionsPerSecond: 1000 / this.clock.msPerInstruction,
      instructions: this.clock.instructions,
      turns: this.turns,
      clockTicks: this.clock.ticks,
      generation: this.generation,
      jitModulesLoaded: this.jit.modulesLoaded,
      jitHits: this.jit.hits,
      jitMisses: this.jit.misses,
      ramPoolExtents: ram.pool_extents,
      ramFreeExtents: ram.free_extents,
      ramLoads: ram.loads,
      ramEvictions: ram.evictions,
      ramRestarts: ram.restarts,
      diskReadBytes: this.disks.reduce((sum, disk) => sum + disk.readBytes, 0),
      diskWrittenBytes: this.disks.reduce((sum, disk) => sum + disk.writtenBytes, 0),
      diskFetchedBytes: this.media.fetchedBytes,
      netPacketsOut: this.network?.packetsOut ?? 0,
      netPacketsIn: this.network?.packetsIn ?? 0,
      netConnections: this.network?.connections ?? 0,
      checkpoints: this.checkpoints,
      lastCheckpointMs: this.lastCheckpointMs,
      lastCheckpointExtents: this.lastCheckpointExtents,
    });
  }
}
