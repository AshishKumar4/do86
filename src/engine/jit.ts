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

/** New modules are kept up to this size until the worker takes them. */
const MAX_PENDING_BYTES = 8 * 1024 * 1024;

export class Jit implements JitModules {
  readonly modulesLoaded = modules.size;
  readonly moduleBytes = bytes;
  hits = 0;
  misses = 0;

  private readonly known = new Map<number, Map<number, Uint16Array>>();
  private readonly used = new Set<string>();
  /** Hashes of the modules that were not found: each is kept for the worker once. */
  private readonly missing = new Set<string>();
  private pending: JitUnit[] = [];
  private pendingBytes = 0;

  constructor() {
    for (const [keyLow, keyHigh, offsets] of entryPoints) {
      let byLow = this.known.get(keyHigh);
      if (!byLow) this.known.set(keyHigh, (byLow = new Map()));
      byLow.set(keyLow, Uint16Array.from(offsets));
    }
  }

  find(code: Uint8Array, keyLow: number, keyHigh: number, entryPoints: Uint16Array): WebAssembly.Module | undefined {
    const hash = createHash("sha256").update(code).digest("hex");
    const module = modules.get(hash);
    if (module) {
      this.hits++;
      this.used.add(hash);
      return module;
    }

    this.misses++;
    if (!this.missing.has(hash) && this.pendingBytes + code.length <= MAX_PENDING_BYTES) {
      this.missing.add(hash);
      this.pending.push({ hash, keyLow, keyHigh, entryPoints: Array.from(entryPoints), code: code.slice() });
      this.pendingBytes += code.length;
    }
    return undefined;
  }

  known_entry_points(keyLow: number, keyHigh: number): Uint16Array | undefined {
    return this.known.get(keyHigh)?.get(keyLow);
  }

  /** The modules that were generated and not found, and the hashes of those that were used. */
  take(): { units: JitUnit[]; used: string[] } {
    const units = this.pending;
    const used = [...this.used];
    this.pending = [];
    this.pendingBytes = 0;
    this.used.clear();
    return { units, used };
  }
}
