// Types for the parts of Stratum (github.com/AshishKumar4/stratum) that do86 uses.
// libv86.mjs and v86.wasm in this directory are built from it; see scripts/vendor.ts.

/** A disk, CD or floppy image that the host stores. Offsets and lengths are in bytes. */
export interface DiskBuffer {
  byteLength: number;
  onload: (() => void) | undefined;
  /** Calls onload when the buffer is ready for get and set. */
  load(): void;
  get(start: number, length: number, done: (data: Uint8Array) => void): void;
  get_and_cache(start: number, length: number, done: (data: Uint8Array) => void): void;
  /** The data when it is available without waiting. */
  get_from_cache(start: number, length: number): Uint8Array | undefined;
  set(start: number, data: Uint8Array, done: () => void): void;
  get_buffer(done: (buffer: ArrayBuffer | undefined) => void): void;
  /** The content is the host's to keep, so the state that the emulator saves is empty. */
  get_state(): [];
  set_state(state: []): void;
}

/** Guest RAM in a store, in extents of 64 KiB (src/rust/cpu/ram.rs). */
export interface RamStore {
  /** Fill `into` with the page of 4 KiB and return true, or return false if the store has none. */
  load(page: number, into: Uint8Array): boolean;
  /** `bytes` is valid until the call returns. */
  store(page: number, bytes: Uint8Array): void;
}

/**
 * A store that is filled while the guest runs: the guest continues from a copy that its host
 * does not have all of yet (CPU.ram_restore_from_store with `filling`). The main loop returns a
 * promise then.
 */
export interface FillingRamStore extends RamStore {
  /** The store does not know yet what the page holds. */
  pending(page: number): boolean;
  /** Resolves when the store knows the page. The cpu waits for it inside a run. */
  wait(page: number): Promise<void>;
  /** Resolves when the store is full, null if it is. A device that cannot say what it copies waits for it. */
  filled(): Promise<void> | null;
}

/**
 * What the module of a page was generated from, as offsets in the page in rising order: where
 * the page is entered, and where the blocks of the module begin.
 */
export interface JitUnitShape {
  entry_points: Uint16Array;
  blocks: Uint16Array;
}

/** Modules of the JIT that the host compiled earlier (src/rust/jit.rs). */
export interface JitModules {
  /**
   * `interpreted` is how many instructions the interpreter executed in the page before this
   * module was generated: what a host that returns the module would have run as compiled code.
   */
  find(
    code: Uint8Array,
    keyLow: number,
    keyHigh: number,
    shape: JitUnitShape,
    interpreted: number,
  ): WebAssembly.Module | undefined;
  /** The shape of the module that the host has for a page. The same shape gives the same module. */
  known_unit(keyLow: number, keyHigh: number): JitUnitShape | undefined;
  /** A module that `find` returned has executed this many instructions since the host was last told. */
  ran(module: WebAssembly.Module, instructions: number): void;
}

export interface ScreenLayer {
  image_data: { data: Uint8ClampedArray; width: number; height: number };
  screen_x: number;
  screen_y: number;
  buffer_x: number;
  buffer_y: number;
  buffer_width: number;
  buffer_height: number;
}

/** What the display device calls. Colours are 0xRRGGBB. */
export interface ScreenAdapter {
  put_char(row: number, column: number, character: number, blinking: number, background: number, foreground: number): void;
  update_cursor(row: number, column: number): void;
  update_cursor_scanline(start: number, end: number, max: number): void;
  set_mode(graphical: boolean): void;
  set_size_text(columns: number, rows: number): void;
  set_size_graphical(width: number, height: number, virtualWidth: number, virtualHeight: number): void;
  set_scale(x: number, y: number): void;
  set_font_bitmap(
    height: number,
    width9px: boolean,
    widthDouble: boolean,
    copy8thColumn: boolean,
    bitmap: Uint8Array,
    changed: boolean,
  ): void;
  set_font_page(pageA: number, pageB: number): void;
  clear_screen(): void;
  clear_text_state(): void;
  update_buffer(layers: ScreenLayer[]): void;
  destroy(): void;
  pause(): void;
  continue(): void;
}

interface BusEvents {
  "keyboard-code": number;
  "mouse-delta": [dx: number, dy: number];
  "mouse-click": [left: boolean, middle: boolean, right: boolean];
  "mouse-wheel": [dx: number, dy: number];
  "mouse-absolute": [x: number, y: number, width: number, height: number];
  "vmware-absolute-mouse": boolean;
  "serial0-input": number;
  "serial0-output-byte": number;
  "net0-receive": Uint8Array;
  "net0-send": Uint8Array;
  "emulator-loaded": undefined;
  "emulator-load-failed": Error;
  "emulator-stopped": undefined;
  "acpi-power-off": undefined;
}

export interface Bus {
  send<E extends keyof BusEvents>(event: E, value: BusEvents[E]): void;
  register<E extends keyof BusEvents>(event: E, listener: (value: BusEvents[E]) => void, thisValue: object): void;
}

export interface TCPConnection {
  /** Of the guest's peer: for a connection that the guest opens, the address it connects to. */
  psrc: Uint8Array;
  sport: number;
  tuple: string;
  send_buffer: { length: number };
  on(event: "data", handler: (data: Uint8Array) => void): void;
  on(event: "connect" | "shutdown" | "close", handler: () => void): void;
  accept(): void;
  write(data: Uint8Array): void;
  close(): void;
}

/** The emulated network: answers ARP, DHCP, DNS and ping, and turns port 80 into fetch(). */
export class FetchNetworkAdapter {
  constructor(bus: Bus, config: { dns_method: "static" | "doh"; doh_server?: string });
  tcp_conn: Record<string, TCPConnection>;
  /** Called for every connection that the guest opens, after the port 80 handling. */
  on_tcp_connection: ((connection: TCPConnection) => void) | undefined;
  /** Deliver an Ethernet frame to the guest. */
  receive(frame: Uint8Array): void;
  /** Open a connection to a port of the guest. */
  connect(port: number): TCPConnection;
  destroy(): void;
}

export interface RamStats {
  pool_pages: number;
  free_pages: number;
  dirty_pages: number;
  loads: number;
  zero_fills: number;
  evictions: number;
  evictions_written: number;
  restarts: number;
  tlb_flushes: number;
  /** Pages with compiled code that left the pool. */
  evicted_code_pages: number;
}

export interface CPU {
  /** The memory of the emulator. Its buffer is another one after the memory grew. */
  wasm_memory: WebAssembly.Memory;
  /** Guest RAM is paged in pages of 4 KiB. */
  ram_save_changed(store: (page: number, bytes: Uint8Array) => void, maxPages: number): boolean;
  ram_save_low(store: (page: number, bytes: Uint8Array) => void): void;
  /** `filling`: the store is a FillingRamStore that its host still fills. */
  ram_restore_from_store(storedPages: Iterable<number>, filling?: boolean): void;
  /** The store is full: no page is pending any more. */
  ram_filled(): void;
  /** One bit per page: the page is in the pool. Valid until the next call. */
  ram_resident_pages(): Uint8Array;
  ram_get_stats(): RamStats;
  /**
   * A run of the cpu ends after this much work, or when the guest has nothing to do. Work is
   * instructions plus the extra work that slow ones are (count_work in Stratum).
   */
  set_main_loop_work(work: number): void;
  /**
   * The clock of the emulated hardware for one run of the cpu, in milliseconds: it starts at
   * `now`, moves by `msPerWork` with each unit of work, slows down as it gets ahead of `real`
   * and stops `maxAhead` beyond it. The cpu reads it without a call into JavaScript. Devices in
   * JavaScript still call `microtick`, which has to return `clock_now()` during the run.
   */
  clock_begin(now: number, real: number, msPerWork: number, maxAhead: number): void;
  clock_now(): number;
  /** Instructions that the interpreter executed. */
  get_interpreted_work(): number;
  /** Of those, the ones in pages whose compiled code the host did not have. */
  get_unavailable_work(): number;
  /** Tells the host what each of its modules has executed (JitModules.ran). */
  jit_report_all_ran_work(): void;
  /** Ends the run. Returns the work that the cpu did in it. */
  clock_end(): number;
  /** The store has made durable what it was given: eviction may give it more. */
  ram_writes_synced(): void;
  video_memory_save_changed(store: (chunk: number, bytes: Uint8Array) => void, maxChunks: number): boolean;
  video_memory_restore(load: (chunk: number, into: Uint8Array) => boolean): void;
}

export interface V86Options {
  wasm_fn(imports: WebAssembly.Imports): Promise<WebAssembly.Exports>;
  bios: { buffer: ArrayBuffer };
  vga_bios: { buffer: ArrayBuffer };
  memory_size: number;
  memory_pool_size: number;
  vga_memory_size: number;
  cpu_count: number;
  acpi: boolean;
  autostart: false;
  disable_keyboard: true;
  disable_mouse: true;
  disable_speaker: true;
  boot_order: number;
  net_device: { type: "ne2k" | "virtio" | "none" };
  /** A network card that is restored keeps the address that it was saved with. */
  preserve_mac_from_state_image: true;
  fda?: DiskBuffer;
  cdrom?: DiskBuffer;
  hda?: DiskBuffer;
  ahci?: DiskBuffer[];
  multiboot?: { buffer: ArrayBuffer };
  bzimage?: { buffer: ArrayBuffer };
  initrd?: { buffer: ArrayBuffer };
  cmdline?: string;
  /** The clock of the emulated hardware, in milliseconds. */
  microtick(): number;
  /** Called after each run of the cpu with the time that the guest has nothing to do. */
  /** `resume` runs the cpu. With RamStore.wait it returns a promise: the run may have waited for memory. */
  yield(idleMs: number, resume: () => Promise<void> | undefined): void;
  ram_store: RamStore | FillingRamStore;
  jit_modules: JitModules;
  network_adapter(bus: Bus): { destroy(): void };
  screen_adapter(fillBuffer: () => void): ScreenAdapter;
}

/** The version of what `save_state` writes. A state of another version cannot be restored. */
export const STATE_VERSION: number;

export class V86 {
  constructor(options: V86Options);
  bus: Bus;
  v86: { cpu: CPU };
  add_listener<E extends keyof BusEvents>(event: E, listener: (value: BusEvents[E]) => void): void;
  run(): Promise<void>;
  stop(): Promise<void>;
  save_state(): Promise<ArrayBuffer>;
  restore_state(state: ArrayBuffer): Promise<void>;
  zstd_decompress(decompressedSize: number, source: Uint8Array): ArrayBuffer;
}
