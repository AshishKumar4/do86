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
import { exportSnapshot, SnapshotCopy, type SnapshotBucket, type SnapshotManifest } from "./snapshot";
import { RAM_FORMAT } from "../shared/formats";
import { PAGE_SIZE, RamPages } from "./ram-pages";
import { BLOCK_SIZE, BlockStore, Kind, SYNC_BYTES } from "./store";
import seabios from "./seabios.bin";
import vgabios from "./vgabios.bin";
import v86Wasm from "./v86.wasm";

/**
 * Guest RAM that stays in the memory of the isolate. The rest of it is paged from the store.
 * Measured on staging on 2026-12-01: with 96 MiB, FreeBSD ended as `exceededMemory` after two
 * minutes, antiX and Lubuntu after twenty; 128 MiB failed within a minute, and wasm memory did
 * not grow to hold 160 MiB. 80 MiB ran for five minutes on seven machines, which proves little.
 */
const RAM_POOL_BYTES = 64 * 1024 * 1024;

/** A call for a turn of a machine that does not run is answered after this long. */
export const STANDING_MS = 30;
/** Input that arrives while the machine is saved is kept up to this many messages. */
const HELD_INPUT_MAX = 256;
/**
 * A key stays down for this long before the guest sees its release, and the next key follows a
 * release no sooner than the gap, by the clock of the guest. A page that types text and a test
 * send a press and its release together. A guest that polls the keyboard and takes the last
 * byte that waits there saw only the release: the boot menu of ToaruOS never took Enter.
 */
const KEY_HELD_MS = 30;
const KEY_GAP_MS = 10;
const KEYS_MAX = 2048;
/**
 * The sleep of a guest that has nothing to do. Devices wake it earlier. A timer shorter than a
 * millisecond would fire at once without the clock moving, and the guest would wait forever.
 */
const IDLE_MS_MIN = 1;
const IDLE_MS_MAX = 100;
/**
 * A turn lasts about this long (see takeTurn). Nothing of the browser or the network reaches the
 * engine while the cpu runs, and the clock of the guest gets ahead of the time that it was told
 * by no more than this.
 */
const TURN_MS = 24;
/** A run of the cpu takes this much of a turn at least: a turn has to end, whatever the guest does. */
const RUN_MS_MIN = 0.1;

/** A checkpoint writes video memory in steps of this many blocks. */
const SAVE_STEP_BLOCKS = 16;
/**
 * Pages of guest RAM go to their rows in the store in steps of this many. Every page of a step
 * may be in another row, and a row may be 64 KiB long.
 */
const SAVE_STEP_PAGES = 64;
/**
 * A save writes memory while the machine runs until this little of it is left unsaved, and
 * gives up on a guest that changes memory as fast as it is written after this many times the
 * amount that was unsaved at the start.
 */
const SAVE_STILL_PAGES = 512;
const SAVE_AHEAD_PASSES = 2;
/** The statistics count guest RAM in units of 64 KiB, as browsers that are open know them. */
const PAGES_PER_BLOCK = BLOCK_SIZE / PAGE_SIZE;

const BOOT_ORDER = { cdrom: 0x123, disk: 0x312, floppy: 0x321 } as const;

/** The drives of a machine, in the order of their kinds in the store. */
const DRIVES = ["floppy", "cdrom", "disk", "sata"] as const;
type Drive = (typeof DRIVES)[number];

const CHECKPOINT = "checkpoint";
/** Where the revision of a snapshot is noted that the machine could not continue from. */
const REJECTED_SNAPSHOT = "snapshot-rejected";

interface Checkpoint {
  /** The machine it was taken from; it cannot be restored into another. */
  spec: string;
  stateBytes: number;
  /** The clock of the machine when it was saved. */
  clockMs: number;
  /** The guest switched itself off: its disks are kept and it boots again. */
  poweredOff: boolean;
  /** How its guest RAM lies in the store (RAM_FORMAT). */
  format?: number;
}

export interface MachineEvents {
  status(state: MachineState, detail: string): void;
  serial(data: Uint8Array): void;
  pointer(absolute: boolean): void;
  /** The cpu ran: the screen may have changed. */
  turn(): void;
  /** The guest of `machine` switched itself off. */
  poweredOff(machine: Machine): void;
}

export class Machine {
  readonly display: Display;
  readonly jit: Jit;

  private state: MachineState = "running";
  private readonly clock: Clock;

  private resume: (() => Promise<void> | undefined) | null = null;
  /**
   * The snapshot that the machine continues from, while the store still gets its blocks. What
   * reads memory or disks asks it for what has not come (see `follow`).
   */
  private filling: SnapshotCopy | null = null;
  /**
   * The run of the cpu that is in progress. It may wait for memory of the snapshot in the
   * middle of an instruction: nothing reads the cpu or its memory for a save meanwhile.
   */
  private executing: Promise<void> | null = null;
  /** Until when, by the clock of the machine, the guest has nothing to do. */
  private idleUntil = 0;
  private turns = 0;
  /** The machine stood still at the last call for a turn. */
  private stood = false;
  /** The call for a turn that is in progress. */
  private turning: Promise<void> | null = null;
  /** Ends the sleep of an idle guest early. */
  private wake: (() => void) | null = null;

  /** A checkpoint that is in progress. */
  private saving: Promise<void> | null = null;
  /** The guest has switched itself off. Only its disks are saved from here. */
  private poweringOff = false;
  private serialOut: number[] = [];
  private heldInput: ClientMessage[] = [];
  /** Keys that the guest has not seen yet, and when it sees the next (see KEY_HELD_MS). */
  private keys: Array<Extract<ClientMessage, { type: "key" }>> = [];
  private keyDueAt = 0;
  private checkpoints = 0;
  private lastCheckpointMs = 0;
  private lastCheckpointPages = 0;

  private constructor(
    private readonly emulator: V86,
    private readonly cpu: CPU,
    private readonly store: BlockStore,
    private readonly ram: RamPages,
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
   * Boot the machine, or continue it from its last checkpoint. A machine that has none continues
   * from the snapshot `snapshot`, if there is one of the same machine. `fresh`: boot it with the
   * disks of its last checkpoint and nothing else.
   */
  static async start(
    storage: DurableObjectStorage,
    spec: MachineSpec,
    bucket: ImageBucket & SnapshotBucket,
    generation: number,
    events: MachineEvents,
    fresh: boolean,
    snapshot: string | null,
  ): Promise<Machine> {
    const store = new BlockStore(storage);
    const media = new Media(bucket);
    const specText = JSON.stringify(spec);
    const parts: { display?: Display; network?: Network; machine?: Machine } = {};

    let saved = store.record<Checkpoint>(CHECKPOINT);
    /**
     * The snapshot that a machine without a checkpoint of its own continues from. It is copied
     * into the store while the machine starts and after (see SnapshotCopy).
     */
    let copy: SnapshotCopy | null = null;
    if (!saved && !fresh && snapshot !== null) {
      // A snapshot that cannot be read must not keep the system from booting
      const manifest = await bucket.snapshotManifest(snapshot).catch(() => null);
      const usable = manifest?.spec === specText && manifest.format === RAM_FORMAT;
      if (manifest && usable && manifest.revision !== storage.kv.get<string>(REJECTED_SNAPSHOT)) {
        events.status("starting", `${spec.name}: loading snapshot`);
        copy = new SnapshotCopy(store, bucket, snapshot, manifest);
      }
    }

    const ram = new RamPages(store);
    const sizes = store.record<Partial<Record<Drive, number>>>("media-sizes") ?? {};
    const disks: Partial<Record<Drive, Disk>> = {};
    for (const [index, drive] of DRIVES.entries()) {
      const source: MediaSource | undefined = spec[drive];
      if (!source) continue;
      const size = (sizes[drive] ??= await media.size(source));
      const kind = Kind.disk + index;
      disks[drive] = new Disk(
        store,
        kind,
        source,
        size,
        media,
        (error) => parts.machine?.fail(`Reading the ${drive} image failed: ${error.message}`),
        (first, last) => parts.machine?.filling?.blocks(kind, first, last) ?? null,
      );
    }
    storage.kv.put("media-sizes", sizes);

    const kernel = spec.kernel && (await media.readAll(spec.kernel.image));
    const initrd = spec.kernel?.initrd && (await media.readAll(spec.kernel.initrd));

    if (copy) {
      // The index and the parts that the machine starts from came meanwhile. A snapshot that
      // does not get this far is not used: the machine boots
      const usable = await copy.prepared.then(
        () => true,
        (error: Error) => {
          console.error(`The snapshot ${snapshot} was not used: ${error.message}`);
          return false;
        },
      );
      if (usable) {
        const { stateBytes, clockMs, format } = copy.manifest;
        saved = { spec: specText, stateBytes, clockMs, poweredOff: false, format };
      } else {
        storage.kv.put(REJECTED_SNAPSHOT, copy.manifest.revision);
        copy = null;
      }
    }
    /** The machine does not continue from the snapshot after all: nothing of it stays, and it boots when it is started again. */
    const rejected = (from: SnapshotCopy, error: Error) => {
      from.cancel();
      store.rollback();
      storage.kv.put(REJECTED_SNAPSHOT, from.manifest.revision);
      return new Error(`The snapshot of ${spec.name} could not be used. Reboot the machine to boot it without.`, { cause: error });
    };
    /** The checkpoint that the machine continues from. */
    const continues = saved !== undefined && saved.spec === specText && saved.format === RAM_FORMAT && !saved.poweredOff;
    const checkpoint = saved !== undefined && continues && !fresh ? saved : null;
    if (saved && !checkpoint) {
      // A machine that was switched off or changed, or that an older engine saved, keeps its
      // disks and nothing else
      store.discard(CHECKPOINT, [Kind.ram, Kind.video, Kind.state]);
    }
    events.status(checkpoint ? "restoring" : "starting", spec.name);

    const jit = new Jit();
    const clock = new Clock(checkpoint?.clockMs ?? 0);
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
        load: (page, into) => ram.load(page, into),
        store: (page, bytes) => {
          ram.store(page, bytes);
          // The emulator gives a few pages and then waits to be told that they are durable. As
          // long as the storage takes writes, it need not wait
          if (!ram.overfull && store.unsyncedBytes < SYNC_BYTES) emulator.v86.cpu.ram_writes_synced();
        },
        // While a snapshot is copied: the cpu waits for a page of it inside a run, and a
        // device that cannot say what it copies waits for all of it (see ram.rs in Stratum)
        pending: (page) => parts.machine?.filling?.pending(Kind.ram, RamPages.groupOf(page)) ?? false,
        wait: (page) => parts.machine?.filling?.block(Kind.ram, RamPages.groupOf(page)) ?? Promise.resolve(),
        filled: () => parts.machine?.filling?.finished ?? null,
      },
      jit_modules: jit,
      network_adapter: (bus) => (parts.network = new Network(bus)),
      screen_adapter: (fillBuffer) => (parts.display = new Display(fillBuffer, () => emulator.v86.cpu.wasm_memory.buffer)),
    });
    media.decompress = (size, compressed) => emulator.zstd_decompress(size, compressed);
    emulator.add_listener("emulator-loaded", () => loaded.resolve());
    emulator.add_listener("emulator-load-failed", (error) => loaded.reject(error));
    await loaded.promise;

    const cpu = emulator.v86.cpu;
    if (!parts.display) throw new Error("The emulator did not create its screen");

    clock.attach(cpu);

    const machine = new Machine(
      emulator,
      cpu,
      store,
      ram,
      spec,
      Object.values(disks),
      media,
      spec.network === "none" ? null : (parts.network ?? null),
      events,
      generation,
      { display: parts.display, clock, jit },
    );
    parts.machine = machine;

    if (checkpoint) {
      // Setting up the emulator may have paged memory out: none of that belongs to the checkpoint
      store.rollback();
      ram.forget();
      if (copy) {
        const from = copy;
        from.begin();
        await from.started.catch((error: Error) => {
          throw rejected(from, error);
        });
        machine.follow(from, (error) => rejected(from, error));
      }
      const state = new Uint8Array(checkpoint.stateBytes);
      for (let at = 0; at < state.length; at += BLOCK_SIZE) {
        const block = new Uint8Array(BLOCK_SIZE);
        store.read(Kind.state, at / BLOCK_SIZE, block);
        state.set(block.subarray(0, Math.min(BLOCK_SIZE, state.length - at)), at);
      }
      try {
        await emulator.restore_state(state.buffer);
      } catch (error) {
        // The snapshot is not one that this emulator continues from
        if (copy && error instanceof Error) throw rejected(copy, error);
        throw error;
      }
      // The pages of a snapshot that is still copied are the ones that its index names
      cpu.ram_restore_from_store(copy ? RamPages.pagesOf(copy.ids(Kind.ram)) : ram.storedPages(), copy !== null);
      cpu.video_memory_restore((chunk, into) => store.read(Kind.video, chunk, into));
    }

    emulator.add_listener("serial0-output-byte", (byte) => machine.serialOut.push(byte));
    emulator.add_listener("vmware-absolute-mouse", (absolute) => events.pointer(absolute));
    emulator.add_listener("acpi-power-off", () => {
      // At once: a save that runs now must not take the guest for one that goes on
      machine.poweringOff = true;
      events.poweredOff(machine);
    });

    // A machine that still copies its snapshot says so when the copy is done (`follow`)
    if (!machine.filling) events.status("running", spec.name);
    await emulator.run();
    return machine;
  }

  /**
   * The machine runs while `copy` fills its store, as far as the copy leaves it turns: its
   * status stays "restoring". Until the copy has finished, the cpu waits for memory that is
   * still to come, disks and devices for what they copy (Disk, FillingRamStore), frames from
   * the network are kept, and the clock runs on its own count.
   */
  private follow(copy: SnapshotCopy, rejected: (error: Error) => Error): void {
    this.filling = copy;
    this.clock.alone = true;
    this.network?.hold();
    void copy.finished.then(
      () => {
        this.filling = null;
        // A run that waits now goes on first: the cpu takes this at its next run (see
        // ram_set_filling in Stratum), and what the network raises meanwhile waits for that
        this.cpu.ram_filled();
        this.clock.alone = false;
        // The time until here has not passed for the guest (see takeTurn)
        this.stood = true;
        this.network?.release();
        // Until here, viewers saw the machine and it answered little or not at all
        if (this.state === "running") this.events.status("running", this.spec.name);
      },
      (error: Error) => {
        // Stopped with the machine (`stop`): the store may be another machine's by now
        if (this.filling !== copy) return;
        this.filling = null;
        this.fail(rejected(error).message);
      },
    );
  }

  /** Called by the emulator after each run of the cpu. */
  private yielded(idleMs: number, resume: () => Promise<void> | undefined): void {
    this.resume = resume;
    this.idleUntil = idleMs > 0 ? this.clock.now() + idleMs : 0;
    // A guest that sleeps: a device has work for it
    this.wake?.();
  }

  /**
   * One turn of the guest, at the real time `realNow` (see Clock). The machine executes only in
   * these calls: the object that owns it waits for each, so the guest never runs unattended, and
   * between two calls the engine is free for the browser, the network and its timers.
   */
  turn(realNow: number): Promise<void> {
    this.turning ??= this.takeTurn(realNow).finally(() => {
      this.turning = null;
    });
    return this.turning;
  }

  /** The guest does not execute: the machine is saved, has stopped, or the guest switched itself off. */
  private stands(): boolean {
    return this.state !== "running" || !this.resume || this.poweringOff;
  }

  /**
   * A turn is TURN_MS of the guest's time: the cpu runs, and where the guest has nothing to do
   * it sleeps until a timer of its own or a device wakes it, as often as that fits. A call from
   * the owner and back costs 2 to 5 ms. When every run of the cpu and every sleep was a call,
   * a guest with a timer of 1000 Hz got 220 of its ticks a second, and a guest that computed
   * spent a third of its time between calls (staging, 2026-12-01).
   */
  private async takeTurn(realNow: number): Promise<void> {
    // A machine that stands still keeps no time: a guest takes a step of its clock for a hang
    if (this.stands()) {
      this.stood = true;
      return scheduler.wait(STANDING_MS);
    }
    if (this.stood) {
      this.stood = false;
      this.clock.resume(realNow);
    }
    this.clock.sync(realNow);

    // The engine cannot tell how long a run took: the work of a turn is bounded as a whole
    let workLeft = this.clock.workIn(TURN_MS);
    for (let spentMs = 0; spentMs < TURN_MS && workLeft > 0; ) {
      this.pressKey();
      const keyMs = this.keys.length > 0 ? this.keyDueAt - this.clock.now() : Infinity;
      const idleMs = Math.min(this.idleUntil - this.clock.now(), keyMs);
      if (idleMs > 0) {
        // A guest that begins its turn idle may sleep longer than a turn: nothing is lost by it
        const longest = spentMs === 0 ? IDLE_MS_MAX : TURN_MS - spentMs;
        const before = performance.now();
        await this.sleep(Math.min(Math.max(Math.ceil(idleMs), IDLE_MS_MIN), Math.ceil(longest)));
        if (this.stands()) return;
        const sleptMs = performance.now() - before;
        this.clock.slept(sleptMs);
        spentMs += Math.max(sleptMs, IDLE_MS_MIN);
        continue;
      }

      if (!this.resume) return;
      const work = await this.execute(this.resume, Math.min(workLeft, this.clock.workIn(TURN_MS - spentMs)));
      workLeft -= work;
      spentMs += Math.max(work * this.clock.msPerInstruction, RUN_MS_MIN);
      if (this.stands()) return;

      if (this.store.unsyncedBytes >= SYNC_BYTES || this.ram.overfull) {
        // Evicted memory and disk writes: the guest waits until the storage has taken them.
        // The run itself counts for the speed of the guest: a guest that pages is that slow,
        // and a clock that left these runs out took the speed of the others for all (500
        // million instructions per second measured, 29 million executed)
        const before = performance.now();
        await this.ram.drain();
        if (this.store.unsyncedBytes >= SYNC_BYTES) await this.store.sync();
        this.cpu.ram_writes_synced();
        // Not if a save began meanwhile: a machine that stands still keeps no time
        if (this.stands()) return;
        this.clock.waited(performance.now() - before);
        // How long the storage took is not known in advance: the turn ends here
        return;
      }
      this.cpu.ram_writes_synced();
    }
  }

  /** Give the guest the next key that waits, if it is due. */
  private pressKey(): void {
    const now = this.clock.now();
    if (now < this.keyDueAt) return;
    const key = this.keys.shift();
    if (!key) return;
    this.sendKey(key);
    this.keyDueAt = now + (key.down ? KEY_HELD_MS : KEY_GAP_MS);
  }

  /**
   * Give the guest every key that waits, at once. Before the machine is saved for the last
   * time in this engine: the keys go into the keyboard of the guest, which is saved, and a key
   * that is down gets its release.
   */
  pressKeysNow(): void {
    for (const key of this.keys.splice(0)) this.sendKey(key);
  }

  private sendKey(key: Extract<ClientMessage, { type: "key" }>): void {
    const bus = this.emulator.bus;
    if (key.scancode > 0xff) bus.send("keyboard-code", key.scancode >> 8);
    bus.send("keyboard-code", (key.scancode & 0x7f) | (key.down ? 0 : 0x80));
  }

  private sleep(ms: number): Promise<void> {
    const { promise, resolve } = Promise.withResolvers<void>();
    const timer = setTimeout(resolve, ms);
    this.wake = () => {
      clearTimeout(timer);
      this.wake = null;
      resolve();
    };
    return promise.then(() => {
      this.wake = null;
    });
  }

  /** Run the cpu for `work` at most. Returns the work that it did. */
  private async execute(resume: () => Promise<void> | undefined, work: number): Promise<number> {
    this.turns++;
    this.cpu.set_main_loop_work(work);
    this.clock.beginRun();
    this.resume = null;
    this.idleUntil = 0;
    try {
      // The cpu may wait inside the run, for memory of a snapshot that is still copied
      const run = resume();
      if (run) {
        this.executing = run;
        await run.finally(() => {
          this.executing = null;
        });
      }
      const done = this.clock.endRun();
      // A guest that executed nothing and did not say how long it has nothing to do waits for
      // its clock to move: it sleeps for a moment instead of running again and again
      if (this.idleUntil === 0 && done === 0) this.idleUntil = this.clock.now() + IDLE_MS_MIN;

      if (this.serialOut.length > 0) {
        this.events.serial(Uint8Array.from(this.serialOut));
        this.serialOut = [];
      }
      this.events.turn();
      return done;
    } catch (error) {
      this.clock.endRun();
      this.fail(error instanceof Error ? `${error.message}\n${error.stack ?? ""}` : String(error));
      return 0;
    }
  }

  /** The machine cannot go on. Its last checkpoint is intact, and nothing of now is saved. */
  fail(detail: string): void {
    if (this.state === "failed" || this.state === "stopped") return;
    this.state = "failed";
    this.heldInput = [];
    this.keys = [];
    this.events.status("failed", detail);
    this.wake?.();
  }

  /** Keys that a browser sent wait for the guest (see KEY_HELD_MS). */
  get typing(): boolean {
    return this.keys.length > 0;
  }

  /** The clock of the machine: milliseconds since it started, at the pace of real time. */
  now(): number {
    return this.clock.now();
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
      case "key":
        if (this.keys.length < KEYS_MAX) this.keys.push(message);
        // A guest that sleeps gets the key when it is due
        this.wake?.();
        break;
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
   * run meanwhile. `poweredOff` saves the disks only, and so does the save of a guest that has
   * switched itself off.
   */
  async checkpoint(poweredOff = false): Promise<void> {
    if (await this.saved(poweredOff || this.poweringOff, async () => {})) return;
    // The guest switched itself off while its memory was copied: its disks are left to save
    if (this.poweringOff && !poweredOff) await this.saved(true, async () => {});
  }

  /**
   * Save the machine and publish the checkpoint as the snapshot `name`: new machines of this
   * kind continue from it. Returns its manifest, or null if the machine does not run.
   */
  async publish(bucket: SnapshotBucket, name: string): Promise<SnapshotManifest | null> {
    let manifest: SnapshotManifest | null = null;
    await this.saved(false, async () => {
      const checkpoint = this.store.record<Checkpoint>(CHECKPOINT);
      if (!checkpoint) return;
      const { spec, stateBytes, clockMs } = checkpoint;
      // Copied: the bitmap is the emulator's until its next call
      const resident = this.cpu.ram_resident_pages().slice();
      const used = (block: number) => {
        for (let page = block * PAGES_PER_BLOCK; page < (block + 1) * PAGES_PER_BLOCK; page++) {
          if (((resident[page >> 3] ?? 0) & (1 << (page & 7))) !== 0) return true;
        }
        return false;
      };
      manifest = { spec, stateBytes, clockMs, format: RAM_FORMAT, ...(await exportSnapshot(this.store, bucket, name, used)) };
      await bucket.putSnapshotManifest(name, manifest);
    });
    return manifest;
  }

  /** Save the machine, then do `afterwards` while it still stands still. Returns false if nothing was saved. */
  private async saved(poweredOff: boolean, afterwards: () => Promise<void>): Promise<boolean> {
    while (this.saving) await this.saving;
    // A checkpoint is the whole machine: one that continues from a snapshot has it when the
    // copy has finished
    if (this.filling) await this.filling.finished.catch(() => {});
    if (this.state !== "running") return false;
    let saved = false;
    this.saving = this.save(poweredOff)
      .then(async (done) => {
        saved = done;
        if (done) await afterwards();
      })
      .finally(() => {
        this.saving = null;
        this.clock.interrupted();
        if (this.state !== "saving") return;
        this.state = "running";
        this.events.status("running", this.spec.name);
        this.network?.release();
        for (const message of this.heldInput.splice(0)) this.input(message);
      });
    await this.saving;
    return saved;
  }

  /**
   * Returns false if nothing was saved: the machine failed meanwhile, or the guest switched
   * itself off and this is not the save of its disks.
   */
  private async save(poweredOff: boolean): Promise<boolean> {
    /** The machine is as a checkpoint has to find it: in `state`, and the guest goes on. */
    const sound = (state: MachineState) => this.state === state && (poweredOff || !this.poweringOff);
    let pages = 0;
    const putRam = (page: number, bytes: Uint8Array) => {
      this.ram.store(page, bytes);
      pages++;
    };
    const putVideo = (chunk: number, bytes: Uint8Array) => this.store.write(Kind.video, chunk, bytes);
    /** No run of the cpu is in progress: its memory and its state can be read (see `executing`). */
    const settled = async () => {
      while (this.executing) await this.executing.catch(() => {});
    };

    if (!poweredOff) {
      // Most of what changed since the last checkpoint is written while the machine runs.
      // Nothing of it counts before the checkpoint is committed, and what the machine changes
      // again meanwhile is written once more below, when it stands still. That is little, so
      // the machine stands still for a moment where it would for seconds.
      let steps = Math.ceil((this.cpu.ram_get_stats().dirty_pages * SAVE_AHEAD_PASSES) / SAVE_STEP_PAGES);
      while (sound("running") && steps-- > 0 && this.cpu.ram_get_stats().dirty_pages > SAVE_STILL_PAGES) {
        await settled();
        this.cpu.ram_save_changed(putRam, SAVE_STEP_PAGES);
        await this.ram.drain();
      }
      // Video memory likewise, once over: a guest that draws all the time changes it again anyway
      for (let chunks = 0; sound("running") && chunks < this.spec.videoMemoryMb * 16; chunks += SAVE_STEP_BLOCKS) {
        await settled();
        const done = this.cpu.video_memory_save_changed(putVideo, SAVE_STEP_BLOCKS);
        if (this.store.unsyncedBytes >= SYNC_BYTES) await this.store.sync();
        if (done) break;
      }
    }
    if (!sound("running")) return false;

    this.state = "saving";
    const stoodStillAt = performance.now();
    this.clock.interrupted();
    this.events.status("saving", this.spec.name);
    this.network?.hold();

    // No run begins from here. One that is in progress ends first: it may start a disk
    await settled();
    await Promise.all(this.disks.map((disk) => disk.drained()));
    // A read of an image that failed while the disks finished has failed the machine
    if (!sound("saving")) return false;

    let stateBytes = 0;
    let clockMs = this.clock.now();
    if (!poweredOff) {
      // The guest waits: the storage is waited for only where it has to take what was written
      // first, and once at the end
      while (!this.cpu.ram_save_changed(putRam, SAVE_STEP_PAGES)) await this.ram.drain();
      this.cpu.ram_save_low(putRam);
      await this.ram.flush();

      while (!this.cpu.video_memory_save_changed(putVideo, SAVE_STEP_BLOCKS)) {
        if (this.store.unsyncedBytes >= SYNC_BYTES) await this.store.sync();
      }

      const state = new Uint8Array(await this.emulator.save_state());
      // The clock goes on while the state is written: the checkpoint has the time of its devices
      clockMs = this.clock.now();
      stateBytes = state.length;
      for (let at = 0; at < state.length; at += BLOCK_SIZE) {
        this.store.write(Kind.state, at / BLOCK_SIZE, state.subarray(at, at + BLOCK_SIZE));
        if (this.store.unsyncedBytes >= SYNC_BYTES) await this.store.sync();
      }
    }

    if (!sound("saving")) return false;
    // A page that left the pool since then is in no row yet
    await this.ram.flush();
    const checkpoint: Checkpoint = { spec: JSON.stringify(this.spec), stateBytes, clockMs, poweredOff, format: RAM_FORMAT };
    this.store.commit(CHECKPOINT, checkpoint);
    await this.store.sync();
    this.cpu.ram_writes_synced();

    this.checkpoints++;
    this.lastCheckpointMs = performance.now() - stoodStillAt;
    this.lastCheckpointPages = pages;
    return true;
  }

  /** Stop the machine for good. A checkpoint that is in progress completes first. */
  async stop(): Promise<void> {
    while (this.saving) await this.saving;
    const resume = this.state === "failed" ? null : this.resume;
    this.state = "stopped";
    this.wake?.();
    this.resume = null;
    const filling = this.filling;
    this.filling = null;
    filling?.cancel();
    this.network?.destroy();
    if (resume) {
      // The emulator stops when it is next asked to run
      const stopped = this.emulator.stop();
      await resume();
      await stopped;
    }
  }

  stats(): Stats {
    const ram = this.cpu.ram_get_stats();
    return statsFrom({
      uptimeSeconds: this.clock.now() / 1000,
      instructionsPerSecond: this.clock.instructionsPerSecond,
      busyShare: this.clock.busyShare,
      instructions: this.clock.instructions,
      turns: this.turns,
      clockTicks: this.clock.ticks,
      generation: this.generation,
      jitModulesLoaded: this.jit.modulesLoaded,
      jitHits: this.jit.hits,
      jitMisses: this.jit.misses,
      jitModuleBytes: this.jit.moduleBytes,
      ramPoolBlocks: ram.pool_pages / PAGES_PER_BLOCK,
      ramFreeBlocks: ram.free_pages / PAGES_PER_BLOCK,
      ramLoads: ram.loads,
      ramEvictions: ram.evictions,
      ramRestarts: ram.restarts,
      ramEvictedCodePages: ram.evicted_code_pages,
      interpretedInstructions: this.cpu.get_interpreted_work(),
      unavailableInstructions: this.cpu.get_unavailable_work(),
      wasmBytes: this.cpu.wasm_memory.buffer.byteLength,
      diskReadBytes: this.disks.reduce((sum, disk) => sum + disk.readBytes, 0),
      diskWrittenBytes: this.disks.reduce((sum, disk) => sum + disk.writtenBytes, 0),
      diskFetchedBytes: this.media.fetchedBytes,
      netPacketsOut: this.network?.packetsOut ?? 0,
      netPacketsIn: this.network?.packetsIn ?? 0,
      netConnections: this.network?.connections ?? 0,
      checkpoints: this.checkpoints,
      lastCheckpointMs: this.lastCheckpointMs,
      lastCheckpointBlocks: this.lastCheckpointPages / PAGES_PER_BLOCK,
    });
  }
}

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
import { exportSnapshot, SnapshotCopy, type SnapshotBucket, type SnapshotManifest } from "./snapshot";
import { RAM_FORMAT } from "../shared/formats";
import { PAGE_SIZE, RamPages } from "./ram-pages";
import { BLOCK_SIZE, BlockStore, Kind, SYNC_BYTES } from "./store";
import seabios from "./seabios.bin";
import vgabios from "./vgabios.bin";
import v86Wasm from "./v86.wasm";

/**
 * Guest RAM that stays in the memory of the isolate. The rest of it is paged from the store.
 * Measured on staging on 2026-12-01: with 96 MiB, FreeBSD ended as `exceededMemory` after two
 * minutes, antiX and Lubuntu after twenty; 128 MiB failed within a minute, and wasm memory did
 * not grow to hold 160 MiB. 80 MiB ran for five minutes on seven machines, which proves little.
 */
const RAM_POOL_BYTES = 64 * 1024 * 1024;

/** A call for a turn of a machine that does not run is answered after this long. */
export const STANDING_MS = 30;
/** Input that arrives while the machine is saved is kept up to this many messages. */
const HELD_INPUT_MAX = 256;
/**
 * A key stays down for this long before the guest sees its release, and the next key follows a
 * release no sooner than the gap, by the clock of the guest. A page that types text and a test
 * send a press and its release together. A guest that polls the keyboard and takes the last
 * byte that waits there saw only the release: the boot menu of ToaruOS never took Enter.
 */
const KEY_HELD_MS = 30;
const KEY_GAP_MS = 10;
const KEYS_MAX = 2048;
/**
 * The sleep of a guest that has nothing to do. Devices wake it earlier. A timer shorter than a
 * millisecond would fire at once without the clock moving, and the guest would wait forever.
 */
const IDLE_MS_MIN = 1;
const IDLE_MS_MAX = 100;
/**
 * A turn lasts about this long (see takeTurn). Nothing of the browser or the network reaches the
 * engine while the cpu runs, and the clock of the guest gets ahead of the time that it was told
 * by no more than this.
 */
const TURN_MS = 24;
/** A run of the cpu takes this much of a turn at least: a turn has to end, whatever the guest does. */
const RUN_MS_MIN = 0.1;

/** A checkpoint writes video memory in steps of this many blocks. */
const SAVE_STEP_BLOCKS = 16;
/**
 * Pages of guest RAM go to their rows in the store in steps of this many. Every page of a step
 * may be in another row, and a row may be 64 KiB long.
 */
const SAVE_STEP_PAGES = 64;
/**
 * A save writes memory while the machine runs until this little of it is left unsaved, and
 * gives up on a guest that changes memory as fast as it is written after this many times the
 * amount that was unsaved at the start.
 */
const SAVE_STILL_PAGES = 512;
const SAVE_AHEAD_PASSES = 2;
/** The statistics count guest RAM in units of 64 KiB, as browsers that are open know them. */
const PAGES_PER_BLOCK = BLOCK_SIZE / PAGE_SIZE;

const BOOT_ORDER = { cdrom: 0x123, disk: 0x312, floppy: 0x321 } as const;

/** The drives of a machine, in the order of their kinds in the store. */
const DRIVES = ["floppy", "cdrom", "disk", "sata"] as const;
type Drive = (typeof DRIVES)[number];

const CHECKPOINT = "checkpoint";
/** Where the revision of a snapshot is noted that the machine could not continue from. */
const REJECTED_SNAPSHOT = "snapshot-rejected";

interface Checkpoint {
  /** The machine it was taken from; it cannot be restored into another. */
  spec: string;
  stateBytes: number;
  /** The clock of the machine when it was saved. */
  clockMs: number;
  /** The guest switched itself off: its disks are kept and it boots again. */
  poweredOff: boolean;
  /** How its guest RAM lies in the store (RAM_FORMAT). */
  format?: number;
}

export interface MachineEvents {
  status(state: MachineState, detail: string): void;
  serial(data: Uint8Array): void;
  pointer(absolute: boolean): void;
  /** The cpu ran: the screen may have changed. */
  turn(): void;
  /** The guest of `machine` switched itself off. */
  poweredOff(machine: Machine): void;
}

export class Machine {
  readonly display: Display;
  readonly jit: Jit;

  private state: MachineState = "running";
  private readonly clock: Clock;

  private resume: (() => Promise<void> | undefined) | null = null;
  /**
   * The snapshot that the machine continues from, while the store still gets its blocks. What
   * reads memory or disks asks it for what has not come (see `follow`).
   */
  private filling: SnapshotCopy | null = null;
  /**
   * The run of the cpu that is in progress. It may wait for memory of the snapshot in the
   * middle of an instruction: nothing reads the cpu or its memory for a save meanwhile.
   */
  private executing: Promise<void> | null = null;
  /** Until when, by the clock of the machine, the guest has nothing to do. */
  private idleUntil = 0;
  private turns = 0;
  /** The machine stood still at the last call for a turn. */
  private stood = false;
  /** The call for a turn that is in progress. */
  private turning: Promise<void> | null = null;
  /** Ends the sleep of an idle guest early. */
  private wake: (() => void) | null = null;

  /** A checkpoint that is in progress. */
  private saving: Promise<void> | null = null;
  /** The guest has switched itself off. Only its disks are saved from here. */
  private poweringOff = false;
  private serialOut: number[] = [];
  private heldInput: ClientMessage[] = [];
  /** Keys that the guest has not seen yet, and when it sees the next (see KEY_HELD_MS). */
  private keys: Array<Extract<ClientMessage, { type: "key" }>> = [];
  private keyDueAt = 0;
  private checkpoints = 0;
  private lastCheckpointMs = 0;
  private lastCheckpointPages = 0;

  private constructor(
    private readonly emulator: V86,
    private readonly cpu: CPU,
    private readonly store: BlockStore,
    private readonly ram: RamPages,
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
   * Boot the machine, or continue it from its last checkpoint. A machine that has none continues
   * from the snapshot `snapshot`, if there is one of the same machine. `fresh`: boot it with the
   * disks of its last checkpoint and nothing else.
   */
  static async start(
    storage: DurableObjectStorage,
    spec: MachineSpec,
    bucket: ImageBucket & SnapshotBucket,
    generation: number,
    events: MachineEvents,
    fresh: boolean,
    snapshot: string | null,
  ): Promise<Machine> {
    const store = new BlockStore(storage);
    const media = new Media(bucket);
    const specText = JSON.stringify(spec);
    const parts: { display?: Display; network?: Network; machine?: Machine } = {};

    let saved = store.record<Checkpoint>(CHECKPOINT);
    /**
     * The snapshot that a machine without a checkpoint of its own continues from. It is copied
     * into the store while the machine starts and after (see SnapshotCopy).
     */
    let copy: SnapshotCopy | null = null;
    if (!saved && !fresh && snapshot !== null) {
      // A snapshot that cannot be read must not keep the system from booting
      const manifest = await bucket.snapshotManifest(snapshot).catch(() => null);
      const usable = manifest?.spec === specText && manifest.format === RAM_FORMAT;
      if (manifest && usable && manifest.revision !== storage.kv.get<string>(REJECTED_SNAPSHOT)) {
        events.status("starting", `${spec.name}: loading snapshot`);
        copy = new SnapshotCopy(store, bucket, snapshot, manifest);
      }
    }

    const ram = new RamPages(store);
    const sizes = store.record<Partial<Record<Drive, number>>>("media-sizes") ?? {};
    const disks: Partial<Record<Drive, Disk>> = {};
    for (const [index, drive] of DRIVES.entries()) {
      const source: MediaSource | undefined = spec[drive];
      if (!source) continue;
      const size = (sizes[drive] ??= await media.size(source));
      const kind = Kind.disk + index;
      disks[drive] = new Disk(
        store,
        kind,
        source,
        size,
        media,
        (error) => parts.machine?.fail(`Reading the ${drive} image failed: ${error.message}`),
        (first, last) => parts.machine?.filling?.blocks(kind, first, last) ?? null,
      );
    }
    storage.kv.put("media-sizes", sizes);

    const kernel = spec.kernel && (await media.readAll(spec.kernel.image));
    const initrd = spec.kernel?.initrd && (await media.readAll(spec.kernel.initrd));

    if (copy) {
      // The index and the parts that the machine starts from came meanwhile. A snapshot that
      // does not get this far is not used: the machine boots
      const usable = await copy.prepared.then(
        () => true,
        (error: Error) => {
          console.error(`The snapshot ${snapshot} was not used: ${error.message}`);
          return false;
        },
      );
      if (usable) {
        const { stateBytes, clockMs, format } = copy.manifest;
        saved = { spec: specText, stateBytes, clockMs, poweredOff: false, format };
      } else {
        storage.kv.put(REJECTED_SNAPSHOT, copy.manifest.revision);
        copy = null;
      }
    }
    /** The machine does not continue from the snapshot after all: nothing of it stays, and it boots when it is started again. */
    const rejected = (from: SnapshotCopy, error: Error) => {
      from.cancel();
      store.rollback();
      storage.kv.put(REJECTED_SNAPSHOT, from.manifest.revision);
      return new Error(`The snapshot of ${spec.name} could not be used. Reboot the machine to boot it without.`, { cause: error });
    };
    /** The checkpoint that the machine continues from. */
    const continues = saved !== undefined && saved.spec === specText && saved.format === RAM_FORMAT && !saved.poweredOff;
    const checkpoint = saved !== undefined && continues && !fresh ? saved : null;
    if (saved && !checkpoint) {
      // A machine that was switched off or changed, or that an older engine saved, keeps its
      // disks and nothing else
      store.discard(CHECKPOINT, [Kind.ram, Kind.video, Kind.state]);
    }
    events.status(checkpoint ? "restoring" : "starting", spec.name);

    const jit = new Jit();
    const clock = new Clock(checkpoint?.clockMs ?? 0);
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
        load: (page, into) => ram.load(page, into),
        store: (page, bytes) => {
          ram.store(page, bytes);
          // The emulator gives a few pages and then waits to be told that they are durable. As
          // long as the storage takes writes, it need not wait
          if (!ram.overfull && store.unsyncedBytes < SYNC_BYTES) emulator.v86.cpu.ram_writes_synced();
        },
        // While a snapshot is copied: the cpu waits for a page of it inside a run, and a
        // device that cannot say what it copies waits for all of it (see ram.rs in Stratum)
        pending: (page) => parts.machine?.filling?.pending(Kind.ram, RamPages.groupOf(page)) ?? false,
        wait: (page) => parts.machine?.filling?.block(Kind.ram, RamPages.groupOf(page)) ?? Promise.resolve(),
        filled: () => parts.machine?.filling?.finished ?? null,
      },
      jit_modules: jit,
      network_adapter: (bus) => (parts.network = new Network(bus)),
      screen_adapter: (fillBuffer) => (parts.display = new Display(fillBuffer, () => emulator.v86.cpu.wasm_memory.buffer)),
    });
    media.decompress = (size, compressed) => emulator.zstd_decompress(size, compressed);
    emulator.add_listener("emulator-loaded", () => loaded.resolve());
    emulator.add_listener("emulator-load-failed", (error) => loaded.reject(error));
    await loaded.promise;

    const cpu = emulator.v86.cpu;
    if (!parts.display) throw new Error("The emulator did not create its screen");

    clock.attach(cpu);

    const machine = new Machine(
      emulator,
      cpu,
      store,
      ram,
      spec,
      Object.values(disks),
      media,
      spec.network === "none" ? null : (parts.network ?? null),
      events,
      generation,
      { display: parts.display, clock, jit },
    );
    parts.machine = machine;

    if (checkpoint) {
      // Setting up the emulator may have paged memory out: none of that belongs to the checkpoint
      store.rollback();
      ram.forget();
      if (copy) {
        const from = copy;
        from.begin();
        await from.started.catch((error: Error) => {
          throw rejected(from, error);
        });
        machine.follow(from, (error) => rejected(from, error));
      }
      const state = new Uint8Array(checkpoint.stateBytes);
      for (let at = 0; at < state.length; at += BLOCK_SIZE) {
        const block = new Uint8Array(BLOCK_SIZE);
        store.read(Kind.state, at / BLOCK_SIZE, block);
        state.set(block.subarray(0, Math.min(BLOCK_SIZE, state.length - at)), at);
      }
      try {
        await emulator.restore_state(state.buffer);
      } catch (error) {
        // The snapshot is not one that this emulator continues from
        if (copy && error instanceof Error) throw rejected(copy, error);
        throw error;
      }
      // The pages of a snapshot that is still copied are the ones that its index names
      cpu.ram_restore_from_store(copy ? RamPages.pagesOf(copy.ids(Kind.ram)) : ram.storedPages(), copy !== null);
      cpu.video_memory_restore((chunk, into) => store.read(Kind.video, chunk, into));
    }

    emulator.add_listener("serial0-output-byte", (byte) => machine.serialOut.push(byte));
    emulator.add_listener("vmware-absolute-mouse", (absolute) => events.pointer(absolute));
    emulator.add_listener("acpi-power-off", () => {
      // At once: a save that runs now must not take the guest for one that goes on
      machine.poweringOff = true;
      events.poweredOff(machine);
    });

    // A machine that still copies its snapshot says so when the copy is done (`follow`)
    if (!machine.filling) events.status("running", spec.name);
    await emulator.run();
    return machine;
  }

  /**
   * The machine runs while `copy` fills its store, as far as the copy leaves it turns: its
   * status stays "restoring". Until the copy has finished, the cpu waits for memory that is
   * still to come, disks and devices for what they copy (Disk, FillingRamStore), frames from
   * the network are kept, and the clock runs on its own count.
   */
  private follow(copy: SnapshotCopy, rejected: (error: Error) => Error): void {
    this.filling = copy;
    this.clock.alone = true;
    this.network?.hold();
    void copy.finished.then(
      () => {
        this.filling = null;
        // A run that waits now goes on first: the cpu takes this at its next run (see
        // ram_set_filling in Stratum), and what the network raises meanwhile waits for that
        this.cpu.ram_filled();
        this.clock.alone = false;
        // The time until here has not passed for the guest (see takeTurn)
        this.stood = true;
        this.network?.release();
        // Until here, viewers saw the machine and it answered little or not at all
        if (this.state === "running") this.events.status("running", this.spec.name);
      },
      (error: Error) => {
        // Stopped with the machine (`stop`): the store may be another machine's by now
        if (this.filling !== copy) return;
        this.filling = null;
        this.fail(rejected(error).message);
      },
    );
  }

  /** Called by the emulator after each run of the cpu. */
  private yielded(idleMs: number, resume: () => Promise<void> | undefined): void {
    this.resume = resume;
    this.idleUntil = idleMs > 0 ? this.clock.now() + idleMs : 0;
    // A guest that sleeps: a device has work for it
    this.wake?.();
  }

  /**
   * One turn of the guest, at the real time `realNow` (see Clock). The machine executes only in
   * these calls: the object that owns it waits for each, so the guest never runs unattended, and
   * between two calls the engine is free for the browser, the network and its timers.
   */
  turn(realNow: number): Promise<void> {
    this.turning ??= this.takeTurn(realNow).finally(() => {
      this.turning = null;
    });
    return this.turning;
  }

  /** The guest does not execute: the machine is saved, has stopped, or the guest switched itself off. */
  private stands(): boolean {
    return this.state !== "running" || !this.resume || this.poweringOff;
  }

  /**
   * A turn is TURN_MS of the guest's time: the cpu runs, and where the guest has nothing to do
   * it sleeps until a timer of its own or a device wakes it, as often as that fits. A call from
   * the owner and back costs 2 to 5 ms. When every run of the cpu and every sleep was a call,
   * a guest with a timer of 1000 Hz got 220 of its ticks a second, and a guest that computed
   * spent a third of its time between calls (staging, 2026-12-01).
   */
  private async takeTurn(realNow: number): Promise<void> {
    // A machine that stands still keeps no time: a guest takes a step of its clock for a hang
    if (this.stands()) {
      this.stood = true;
      return scheduler.wait(STANDING_MS);
    }
    if (this.stood) {
      this.stood = false;
      this.clock.resume(realNow);
    }
    this.clock.sync(realNow);

    // The engine cannot tell how long a run took: the work of a turn is bounded as a whole
    let workLeft = this.clock.workIn(TURN_MS);
    for (let spentMs = 0; spentMs < TURN_MS && workLeft > 0; ) {
      this.pressKey();
      const keyMs = this.keys.length > 0 ? this.keyDueAt - this.clock.now() : Infinity;
      const idleMs = Math.min(this.idleUntil - this.clock.now(), keyMs);
      if (idleMs > 0) {
        // A guest that begins its turn idle may sleep longer than a turn: nothing is lost by it
        const longest = spentMs === 0 ? IDLE_MS_MAX : TURN_MS - spentMs;
        const before = performance.now();
        await this.sleep(Math.min(Math.max(Math.ceil(idleMs), IDLE_MS_MIN), Math.ceil(longest)));
        if (this.stands()) return;
        const sleptMs = performance.now() - before;
        this.clock.slept(sleptMs);
        spentMs += Math.max(sleptMs, IDLE_MS_MIN);
        continue;
      }

      if (!this.resume) return;
      const work = await this.execute(this.resume, Math.min(workLeft, this.clock.workIn(TURN_MS - spentMs)));
      workLeft -= work;
      spentMs += Math.max(work * this.clock.msPerInstruction, RUN_MS_MIN);
      if (this.stands()) return;

      if (this.store.unsyncedBytes >= SYNC_BYTES || this.ram.overfull) {
        // Evicted memory and disk writes: the guest waits until the storage has taken them.
        // The run itself counts for the speed of the guest: a guest that pages is that slow,
        // and a clock that left these runs out took the speed of the others for all (500
        // million instructions per second measured, 29 million executed)
        const before = performance.now();
        await this.ram.drain();
        if (this.store.unsyncedBytes >= SYNC_BYTES) await this.store.sync();
        this.cpu.ram_writes_synced();
        // Not if a save began meanwhile: a machine that stands still keeps no time
        if (this.stands()) return;
        this.clock.waited(performance.now() - before);
        // How long the storage took is not known in advance: the turn ends here
        return;
      }
      this.cpu.ram_writes_synced();
    }
  }

  /** Give the guest the next key that waits, if it is due. */
  private pressKey(): void {
    const now = this.clock.now();
    if (now < this.keyDueAt) return;
    const key = this.keys.shift();
    if (!key) return;
    this.sendKey(key);
    this.keyDueAt = now + (key.down ? KEY_HELD_MS : KEY_GAP_MS);
  }

  /**
   * Give the guest every key that waits, at once. Before the machine is saved for the last
   * time in this engine: the keys go into the keyboard of the guest, which is saved, and a key
   * that is down gets its release.
   */
  pressKeysNow(): void {
    for (const key of this.keys.splice(0)) this.sendKey(key);
  }

  private sendKey(key: Extract<ClientMessage, { type: "key" }>): void {
    const bus = this.emulator.bus;
    if (key.scancode > 0xff) bus.send("keyboard-code", key.scancode >> 8);
    bus.send("keyboard-code", (key.scancode & 0x7f) | (key.down ? 0 : 0x80));
  }

  private sleep(ms: number): Promise<void> {
    const { promise, resolve } = Promise.withResolvers<void>();
    const timer = setTimeout(resolve, ms);
    this.wake = () => {
      clearTimeout(timer);
      this.wake = null;
      resolve();
    };
    return promise.then(() => {
      this.wake = null;
    });
  }

  /** Run the cpu for `work` at most. Returns the work that it did. */
  private async execute(resume: () => Promise<void> | undefined, work: number): Promise<number> {
    this.turns++;
    this.cpu.set_main_loop_work(work);
    this.clock.beginRun();
    this.resume = null;
    this.idleUntil = 0;
    try {
      // The cpu may wait inside the run, for memory of a snapshot that is still copied
      const run = resume();
      if (run) {
        this.executing = run;
        await run.finally(() => {
          this.executing = null;
        });
      }
      const done = this.clock.endRun();
      // A guest that executed nothing and did not say how long it has nothing to do waits for
      // its clock to move: it sleeps for a moment instead of running again and again
      if (this.idleUntil === 0 && done === 0) this.idleUntil = this.clock.now() + IDLE_MS_MIN;

      if (this.serialOut.length > 0) {
        this.events.serial(Uint8Array.from(this.serialOut));
        this.serialOut = [];
      }
      this.events.turn();
      return done;
    } catch (error) {
      this.clock.endRun();
      this.fail(error instanceof Error ? `${error.message}\n${error.stack ?? ""}` : String(error));
      return 0;
    }
  }

  /** The machine cannot go on. Its last checkpoint is intact, and nothing of now is saved. */
  fail(detail: string): void {
    if (this.state === "failed" || this.state === "stopped") return;
    this.state = "failed";
    this.heldInput = [];
    this.keys = [];
    this.events.status("failed", detail);
    this.wake?.();
  }

  /** Keys that a browser sent wait for the guest (see KEY_HELD_MS). */
  get typing(): boolean {
    return this.keys.length > 0;
  }

  /** The clock of the machine: milliseconds since it started, at the pace of real time. */
  now(): number {
    return this.clock.now();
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
      case "key":
        if (this.keys.length < KEYS_MAX) this.keys.push(message);
        // A guest that sleeps gets the key when it is due
        this.wake?.();
        break;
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
   * run meanwhile. `poweredOff` saves the disks only, and so does the save of a guest that has
   * switched itself off.
   */
  async checkpoint(poweredOff = false): Promise<void> {
    if (await this.saved(poweredOff || this.poweringOff, async () => {})) return;
    // The guest switched itself off while its memory was copied: its disks are left to save
    if (this.poweringOff && !poweredOff) await this.saved(true, async () => {});
  }

  /**
   * Save the machine and publish the checkpoint as the snapshot `name`: new machines of this
   * kind continue from it. Returns its manifest, or null if the machine does not run.
   */
  async publish(bucket: SnapshotBucket, name: string): Promise<SnapshotManifest | null> {
    let manifest: SnapshotManifest | null = null;
    await this.saved(false, async () => {
      const checkpoint = this.store.record<Checkpoint>(CHECKPOINT);
      if (!checkpoint) return;
      const { spec, stateBytes, clockMs } = checkpoint;
      // Copied: the bitmap is the emulator's until its next call
      const resident = this.cpu.ram_resident_pages().slice();
      const used = (block: number) => {
        for (let page = block * PAGES_PER_BLOCK; page < (block + 1) * PAGES_PER_BLOCK; page++) {
          if (((resident[page >> 3] ?? 0) & (1 << (page & 7))) !== 0) return true;
        }
        return false;
      };
      manifest = { spec, stateBytes, clockMs, format: RAM_FORMAT, ...(await exportSnapshot(this.store, bucket, name, used)) };
      await bucket.putSnapshotManifest(name, manifest);
    });
    return manifest;
  }

  /** Save the machine, then do `afterwards` while it still stands still. Returns false if nothing was saved. */
  private async saved(poweredOff: boolean, afterwards: () => Promise<void>): Promise<boolean> {
    while (this.saving) await this.saving;
    // A checkpoint is the whole machine: one that continues from a snapshot has it when the
    // copy has finished
    if (this.filling) await this.filling.finished.catch(() => {});
    if (this.state !== "running") return false;
    let saved = false;
    this.saving = this.save(poweredOff)
      .then(async (done) => {
        saved = done;
        if (done) await afterwards();
      })
      .finally(() => {
        this.saving = null;
        this.clock.interrupted();
        if (this.state !== "saving") return;
        this.state = "running";
        this.events.status("running", this.spec.name);
        this.network?.release();
        for (const message of this.heldInput.splice(0)) this.input(message);
      });
    await this.saving;
    return saved;
  }

  /**
   * Returns false if nothing was saved: the machine failed meanwhile, or the guest switched
   * itself off and this is not the save of its disks.
   */
  private async save(poweredOff: boolean): Promise<boolean> {
    /** The machine is as a checkpoint has to find it: in `state`, and the guest goes on. */
    const sound = (state: MachineState) => this.state === state && (poweredOff || !this.poweringOff);
    let pages = 0;
    const putRam = (page: number, bytes: Uint8Array) => {
      this.ram.store(page, bytes);
      pages++;
    };
    const putVideo = (chunk: number, bytes: Uint8Array) => this.store.write(Kind.video, chunk, bytes);
    /** No run of the cpu is in progress: its memory and its state can be read (see `executing`). */
    const settled = async () => {
      while (this.executing) await this.executing.catch(() => {});
    };

    if (!poweredOff) {
      // Most of what changed since the last checkpoint is written while the machine runs.
      // Nothing of it counts before the checkpoint is committed, and what the machine changes
      // again meanwhile is written once more below, when it stands still. That is little, so
      // the machine stands still for a moment where it would for seconds.
      let steps = Math.ceil((this.cpu.ram_get_stats().dirty_pages * SAVE_AHEAD_PASSES) / SAVE_STEP_PAGES);
      while (sound("running") && steps-- > 0 && this.cpu.ram_get_stats().dirty_pages > SAVE_STILL_PAGES) {
        await settled();
        this.cpu.ram_save_changed(putRam, SAVE_STEP_PAGES);
        await this.ram.drain();
      }
      // Video memory likewise, once over: a guest that draws all the time changes it again anyway
      for (let chunks = 0; sound("running") && chunks < this.spec.videoMemoryMb * 16; chunks += SAVE_STEP_BLOCKS) {
        await settled();
        const done = this.cpu.video_memory_save_changed(putVideo, SAVE_STEP_BLOCKS);
        if (this.store.unsyncedBytes >= SYNC_BYTES) await this.store.sync();
        if (done) break;
      }
    }
    if (!sound("running")) return false;

    this.state = "saving";
    const stoodStillAt = performance.now();
    this.clock.interrupted();
    this.events.status("saving", this.spec.name);
    this.network?.hold();

    // No run begins from here. One that is in progress ends first: it may start a disk
    await settled();
    await Promise.all(this.disks.map((disk) => disk.drained()));
    // A read of an image that failed while the disks finished has failed the machine
    if (!sound("saving")) return false;

    let stateBytes = 0;
    let clockMs = this.clock.now();
    if (!poweredOff) {
      // The guest waits: the storage is waited for only where it has to take what was written
      // first, and once at the end
      while (!this.cpu.ram_save_changed(putRam, SAVE_STEP_PAGES)) await this.ram.drain();
      this.cpu.ram_save_low(putRam);
      await this.ram.flush();

      while (!this.cpu.video_memory_save_changed(putVideo, SAVE_STEP_BLOCKS)) {
        if (this.store.unsyncedBytes >= SYNC_BYTES) await this.store.sync();
      }

      const state = new Uint8Array(await this.emulator.save_state());
      // The clock goes on while the state is written: the checkpoint has the time of its devices
      clockMs = this.clock.now();
      stateBytes = state.length;
      for (let at = 0; at < state.length; at += BLOCK_SIZE) {
        this.store.write(Kind.state, at / BLOCK_SIZE, state.subarray(at, at + BLOCK_SIZE));
        if (this.store.unsyncedBytes >= SYNC_BYTES) await this.store.sync();
      }
    }

    if (!sound("saving")) return false;
    // A page that left the pool since then is in no row yet
    await this.ram.flush();
    const checkpoint: Checkpoint = { spec: JSON.stringify(this.spec), stateBytes, clockMs, poweredOff, format: RAM_FORMAT };
    this.store.commit(CHECKPOINT, checkpoint);
    await this.store.sync();
    this.cpu.ram_writes_synced();

    this.checkpoints++;
    this.lastCheckpointMs = performance.now() - stoodStillAt;
    this.lastCheckpointPages = pages;
    return true;
  }

  /** Stop the machine for good. A checkpoint that is in progress completes first. */
  async stop(): Promise<void> {
    while (this.saving) await this.saving;
    const resume = this.state === "failed" ? null : this.resume;
    this.state = "stopped";
    this.wake?.();
    this.resume = null;
    const filling = this.filling;
    this.filling = null;
    filling?.cancel();
    this.network?.destroy();
    if (resume) {
      // The emulator stops when it is next asked to run
      const stopped = this.emulator.stop();
      await resume();
      await stopped;
    }
  }

  stats(): Stats {
    const ram = this.cpu.ram_get_stats();
    return statsFrom({
      uptimeSeconds: this.clock.now() / 1000,
      instructionsPerSecond: this.clock.instructionsPerSecond,
      busyShare: this.clock.busyShare,
      instructions: this.clock.instructions,
      turns: this.turns,
      clockTicks: this.clock.ticks,
      generation: this.generation,
      jitModulesLoaded: this.jit.modulesLoaded,
      jitHits: this.jit.hits,
      jitMisses: this.jit.misses,
      jitModuleBytes: this.jit.moduleBytes,
      jitRanBytes: this.jit.ranBytes,
      ramPoolBlocks: ram.pool_pages / PAGES_PER_BLOCK,
      ramFreeBlocks: ram.free_pages / PAGES_PER_BLOCK,
      ramLoads: ram.loads,
      ramEvictions: ram.evictions,
      ramRestarts: ram.restarts,
      ramEvictedCodePages: ram.evicted_code_pages,
      interpretedInstructions: this.cpu.get_interpreted_work(),
      unavailableInstructions: this.cpu.get_unavailable_work(),
      wasmBytes: this.cpu.wasm_memory.buffer.byteLength,
      diskReadBytes: this.disks.reduce((sum, disk) => sum + disk.readBytes, 0),
      diskWrittenBytes: this.disks.reduce((sum, disk) => sum + disk.writtenBytes, 0),
      diskFetchedBytes: this.media.fetchedBytes,
      netPacketsOut: this.network?.packetsOut ?? 0,
      netPacketsIn: this.network?.packetsIn ?? 0,
      netConnections: this.network?.connections ?? 0,
      checkpoints: this.checkpoints,
      lastCheckpointMs: this.lastCheckpointMs,
      lastCheckpointBlocks: this.lastCheckpointPages / PAGES_PER_BLOCK,
    });
  }
}
