// One emulated PC: Stratum with its memory, disks, screen, network and clock, and the loop that
// runs it in turns.

import { V86, type CPU, type TCPConnection } from "../../vendor/stratum/libv86.mjs";
import type { MachineSpec, MediaSource } from "../shared/catalog";
import { statsFrom, type ClientMessage, type MachineState, type Stats } from "../shared/protocol";
import { Clock } from "./clock";
import { Disk } from "./disk";
import { Display } from "./display";
import { Jit } from "./jit";
import { Media, type ImageBucket } from "./media";
import { Network } from "./network";
import { BLOCK_SIZE, BlockStore, Kind } from "./store";
import seabios from "./seabios.bin";
import vgabios from "./vgabios.bin";
import v86Wasm from "./v86.wasm";

/** Guest RAM that stays in the memory of the isolate. The rest of it is paged from the store. */
const RAM_POOL_BYTES = 64 * 1024 * 1024;

/** A turn runs the guest for about this long before other events get their chance. */
const TURN_MS = 12;
const TURN_INSTRUCTIONS_MIN = 50_000;
const TURN_INSTRUCTIONS_MAX = 20_000_000;
/** The longest sleep of an idle guest. Devices wake it earlier. */
const IDLE_MS_MAX = 100;

/** Storage is written in steps of this size, each made durable before the next (64 KiB blocks). */
const SAVE_STEP_BLOCKS = 32;

const BOOT_ORDER = { cdrom: 0x123, disk: 0x312, floppy: 0x321 } as const;

/** The images of a machine, in the order of their kinds in the store. */
const DRIVES = ["floppy", "cdrom", "disk", "sata", "kernel", "initrd"] as const;
type Drive = (typeof DRIVES)[number];

const CHECKPOINT = "checkpoint";

interface Checkpoint {
  /** The machine it was taken from; it cannot be restored into another. */
  spec: string;
  stateBytes: number;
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
  private readonly startedAt = performance.now();

  private resume: (() => void) | null = null;
  private idleMs = 0;
  private timer: NodeJS.Timeout | undefined = undefined;
  private inTurn = false;
  private turnInstructions = 200_000;
  private lastBusyTurnAt = 0;
  private instructionsPerSecond = 0;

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
    private readonly storage: DurableObjectStorage,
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

  /** Boot the machine, or continue it from its last checkpoint. */
  static async start(
    storage: DurableObjectStorage,
    spec: MachineSpec,
    bucket: ImageBucket,
    generation: number,
    events: MachineEvents,
  ): Promise<Machine> {
    const store = new BlockStore(storage.sql, storage.kv);
    const media = new Media(bucket);
    const specText = JSON.stringify(spec);

    const saved = store.record<Checkpoint>(CHECKPOINT);
    const restorable = saved !== undefined && saved.spec === specText && !saved.poweredOff;
    if (saved && !restorable) {
      // A machine that was switched off or changed keeps its disks and nothing else
      store.discard(CHECKPOINT, [Kind.ram, Kind.video, Kind.state]);
    }
    events.status(restorable ? "restoring" : "starting", spec.name);

    const sizes = store.record<Partial<Record<Drive, number>>>("media-sizes") ?? {};
    const sources: Partial<Record<Drive, MediaSource>> = {
      floppy: spec.floppy,
      cdrom: spec.cdrom,
      disk: spec.disk,
      sata: spec.sata,
      kernel: spec.kernel?.image,
      initrd: spec.kernel?.initrd,
    };
    const disks: Partial<Record<Drive, Disk>> = {};
    let failure: Error | null = null;
    for (const [index, drive] of DRIVES.entries()) {
      const source = sources[drive];
      if (!source) continue;
      const size = (sizes[drive] ??= await media.size(source));
      disks[drive] = new Disk(store, Kind.disk + index, source, size, media, (error) => {
        failure ??= error;
        events.status("failed", `Reading the ${drive} image failed: ${error.message}`);
      });
    }
    storage.kv.put("media-sizes", sizes);

    const kernel = await disks.kernel?.readAll();
    const initrd = await disks.initrd?.readAll();
    if (failure) throw failure;

    const parts: { display?: Display; network?: Network; machine?: Machine } = {};
    const clock = new Clock();
    const jit = new Jit();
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
    await loaded.promise;

    const cpu = emulator.v86.cpu;
    if (!parts.display) throw new Error("The emulator did not create its screen");

    const counterAt = cpu.instruction_counter.byteOffset;
    let counter = new Uint32Array(cpu.wasm_memory.buffer, counterAt, 1);
    clock.attach(() => {
      // The memory moves when it grows
      if (counter.length === 0) counter = new Uint32Array(cpu.wasm_memory.buffer, counterAt, 1);
      return counter[0] ?? 0;
    });

    const machine = new Machine(
      emulator,
      cpu,
      store,
      storage,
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

    const now = performance.now();
    if (this.lastBusyTurnAt !== 0) {
      // The previous turn ran without a pause before this one: its duration is known now
      const ips = (this.turnInstructions * 1000) / Math.max(now - this.lastBusyTurnAt, 1);
      this.instructionsPerSecond = this.instructionsPerSecond === 0 ? ips : this.instructionsPerSecond * 0.8 + ips * 0.2;
      this.turnInstructions = Math.min(
        Math.max(Math.round((this.instructionsPerSecond * TURN_MS) / 1000), TURN_INSTRUCTIONS_MIN),
        TURN_INSTRUCTIONS_MAX,
      );
    }

    this.inTurn = true;
    this.clock.beginTurn(this.turnInstructions, TURN_MS);
    const start = this.instructionCount();
    let executed = 0;
    try {
      do {
        const resume = this.resume;
        this.resume = null;
        this.idleMs = 0;
        resume();
        executed = (this.instructionCount() - start) >>> 0;
      } while (this.resume && this.idleMs === 0 && executed < this.turnInstructions);
    } catch (error) {
      // The emulator cannot continue. The last checkpoint is intact
      this.state = "failed";
      this.events.status("failed", error instanceof Error ? error.message : String(error));
      return;
    } finally {
      this.clock.endTurn();
      this.inTurn = false;
    }

    const busy = this.idleMs === 0 && executed >= this.turnInstructions;
    this.lastBusyTurnAt = busy ? now : 0;
    if (busy) this.turnInstructions = executed;

    if (this.serialOut.length > 0) {
      this.events.serial(Uint8Array.from(this.serialOut));
      this.serialOut = [];
    }
    this.events.turn();

    if (this.resume && this.state === "running") {
      this.schedule(Math.min(this.idleMs, IDLE_MS_MAX));
    }
  }

  private instructionCount(): number {
    return new Uint32Array(this.cpu.wasm_memory.buffer, this.cpu.instruction_counter.byteOffset, 1)[0] ?? 0;
  }

  /** Input of a browser. While the machine is being saved it waits. */
  input(message: ClientMessage): void {
    if (this.state !== "running") {
      this.heldInput.push(message);
      return;
    }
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
      case "paste":
        void this.emulator.keyboard_send_text(message.text);
        break;
      case "serial":
        for (const byte of message.data) bus.send("serial0-input", byte);
        break;
      case "ack":
      case "refresh":
      case "stats":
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
    // A machine that failed can still be switched off: its disks are as the guest left them
    if (this.state !== "running" && !(poweredOff && this.state === "failed")) return;
    const before = this.state;
    this.saving = this.save(poweredOff).finally(() => {
      this.saving = null;
      this.state = before;
      if (before !== "running") return;
      this.events.status("running", this.spec.name);
      this.network?.release();
      for (const message of this.heldInput.splice(0)) this.input(message);
      if (this.resume) this.schedule(0);
    });
    await this.saving;
  }

  private async save(poweredOff: boolean): Promise<void> {
    this.state = "saving";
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
      while (!this.cpu.ram_save_changed(putRam, SAVE_STEP_BLOCKS)) await this.storage.sync();
      this.cpu.ram_save_low(putRam);
      await this.storage.sync();

      const putVideo = (chunk: number, bytes: Uint8Array) => this.store.write(Kind.video, chunk, bytes);
      while (!this.cpu.video_memory_save_changed(putVideo, SAVE_STEP_BLOCKS)) await this.storage.sync();

      const state = new Uint8Array(await this.emulator.save_state());
      stateBytes = state.length;
      for (let at = 0; at < state.length; at += BLOCK_SIZE) {
        this.store.write(Kind.state, at / BLOCK_SIZE, state.subarray(at, at + BLOCK_SIZE));
        if ((at / BLOCK_SIZE) % SAVE_STEP_BLOCKS === SAVE_STEP_BLOCKS - 1) await this.storage.sync();
      }
      await this.storage.sync();
    }

    const checkpoint: Checkpoint = { spec: JSON.stringify(this.spec), stateBytes, poweredOff };
    this.store.commit(CHECKPOINT, checkpoint);
    await this.storage.sync();

    this.checkpoints++;
    this.lastCheckpointMs = performance.now() - startedAt;
    this.lastCheckpointExtents = extents;
  }

  /** Stop the machine for good. A checkpoint that is in progress completes first. */
  async stop(): Promise<void> {
    while (this.saving) await this.saving;
    this.state = "stopped";
    clearTimeout(this.timer);
    this.timer = undefined;
    this.resume = null;
    this.network?.destroy();
    await this.emulator.destroy();
  }

  stats(): Stats {
    const ram = this.cpu.ram_get_stats();
    return statsFrom({
      uptimeSeconds: (performance.now() - this.startedAt) / 1000,
      instructionsPerSecond: this.lastBusyTurnAt === 0 ? 0 : this.instructionsPerSecond,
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
