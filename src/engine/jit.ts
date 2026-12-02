// The JIT of the emulator generates WebAssembly modules, and a Worker cannot compile them while
// it runs. A module that an earlier run generated is compiled when this engine is loaded (the
// worker puts it into ./jit-modules.js). The same code generates the same module again, which is
// then found here by its hash. A module that is not found is kept for the next load.

import { createHash } from "node:crypto";
import type { JitModules } from "../../vendor/stratum/libv86.mjs";
import { bytes, entryPoints, modules } from "./jit-modules.js";

/** A module that the JIT generated, and what it was generated from. */
export interface JitUnit {
  /** SHA-256 of `code`, in hex. */
  hash: string;
  keyLow: number;
  keyHigh: number;
  entryPoints: number[];
  code: Uint8Array;
}

/** What an engine has for the pack of its kind of machine. */
export interface JitReport {
  /** Modules that were generated and not found. */
  units: JitUnit[];
  /** The hashes of the loaded modules that ran. */
  used: string[];
  /**
   * For the modules that were not found, by hash: how many instructions were interpreted in
   * their code. It is what loading the module would have saved.
   */
  interpreted: Array<{
    hash: string;
    /** Since the last report. */
    instructions: number;
    /** Since this engine was loaded. */
    total: number;
  }>;
}

/**
 * The loaded modules that have run in this isolate may have this size in all. A module costs
 * memory when it has run: the platform compiles it then, at several times its size, and keeps
 * that as long as the isolate lives, also when the engine in it is started again. So an engine
 * can load far more than it may run, and what it runs is what its machine needs. Measured on
 * 2026-12-02 with desktops in use for 15 minutes: with up to 6.7 MiB that had run, none of
 * eight engines ended as `exceededMemory`. A module over the limit counts as not found: its
 * code is interpreted, and the worker loads the engine anew when that has cost enough.
 */
const RAN_BYTES_MAX = 8 * 1024 * 1024;
/** The hashes of the loaded modules that have run in this isolate, and their size. */
const ran = new Set<string>();
let ranBytes = 0;

/** New modules are kept up to this size until the worker takes them. */
const MAX_PENDING_BYTES = 4 * 1024 * 1024;

export class Jit implements JitModules {
  readonly modulesLoaded = modules.size;
  readonly moduleBytes = bytes;
  /** The size of the loaded modules that have run in this isolate. */
  get ranBytes(): number {
    return ranBytes;
  }
  hits = 0;
  misses = 0;
  /** How many times a loaded module was not run because of RAN_BYTES_MAX. */
  overLimit = 0;

  private readonly known = new Map<number, Map<number, Uint16Array>>();
  private readonly used = new Set<string>();
  /** Hashes of the modules in `pending`. */
  private readonly pendingHashes = new Set<string>();
  /** By hash, for the modules that were not found: instructions interpreted since the last report, and in all. */
  private readonly interpreted = new Map<string, number>();
  private readonly interpretedInAll = new Map<string, number>();
  private pending: JitUnit[] = [];
  private pendingBytes = 0;

  constructor() {
    for (const [keyLow, keyHigh, offsets] of entryPoints) {
      let byLow = this.known.get(keyHigh);
      if (!byLow) this.known.set(keyHigh, (byLow = new Map()));
      byLow.set(keyLow, Uint16Array.from(offsets));
    }
  }

  find(
    code: Uint8Array,
    keyLow: number,
    keyHigh: number,
    entryPoints: Uint16Array,
    interpreted: number,
  ): WebAssembly.Module | undefined {
    const hash = createHash("sha256").update(code).digest("hex");
    const found = modules.get(hash);
    if (found && (ran.has(hash) || ranBytes + found.bytes <= RAN_BYTES_MAX)) {
      this.hits++;
      this.used.add(hash);
      if (!ran.has(hash)) {
        ran.add(hash);
        ranBytes += found.bytes;
      }
      return found.module;
    }

    this.misses++;
    if (found) this.overLimit++;
    // The page is generated again each time it has been interpreted for long enough
    this.interpreted.set(hash, (this.interpreted.get(hash) ?? 0) + interpreted);
    this.interpretedInAll.set(hash, (this.interpretedInAll.get(hash) ?? 0) + interpreted);
    // The module goes to the worker with every report in which it was missed: the pack may
    // have dropped it since
    if (!found && !this.pendingHashes.has(hash) && this.pendingBytes + code.length <= MAX_PENDING_BYTES) {
      this.pendingHashes.add(hash);
      this.pending.push({ hash, keyLow, keyHigh, entryPoints: Array.from(entryPoints), code: code.slice() });
      this.pendingBytes += code.length;
    }
    return undefined;
  }

  known_entry_points(keyLow: number, keyHigh: number): Uint16Array | undefined {
    return this.known.get(keyHigh)?.get(keyLow);
  }

  /** What happened since the last call. */
  take(): JitReport {
    const interpreted = Array.from(this.interpreted, ([hash, instructions]) => ({
      hash,
      instructions,
      total: this.interpretedInAll.get(hash) ?? instructions,
    }));
    const report = { units: this.pending, used: [...this.used], interpreted };
    this.pending = [];
    this.pendingHashes.clear();
    this.pendingBytes = 0;
    this.used.clear();
    this.interpreted.clear();
    return report;
  }
}
