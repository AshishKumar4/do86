// The JIT of the emulator generates WebAssembly modules, and a Worker cannot compile them while
// it runs. A module that an earlier run generated is compiled when this engine is loaded (the
// worker puts it into ./jit-modules.js). The same code generates the same module again, which is
// then found here by its hash. A module that is not found is kept for the next load.

import { createHash } from "node:crypto";
import type { JitModules, JitUnitShape } from "../../vendor/stratum/libv86.mjs";
import { bytes, modules, shapes } from "./jit-modules.js";

/** A module that the JIT generated, and what it was generated from. */
export interface JitUnit {
  /** SHA-256 of `code`, in hex. */
  hash: string;
  keyLow: number;
  keyHigh: number;
  entryPoints: number[];
  /** Where the blocks of the module begin in its page. */
  blocks: number[];
  code: Uint8Array;
}

/** The instructions that the guest executed in the code of a module, by the hash of the module. */
export interface JitWork {
  hash: string;
  /** Since the last report. */
  instructions: number;
  /** Since this engine was loaded. */
  total: number;
}

/** What an engine has for the pack of its kind of machine. */
export interface JitReport {
  /** Modules that were generated and not found. */
  units: JitUnit[];
  /** For the loaded modules that ran: what they executed. */
  ran: JitWork[];
  /**
   * For the modules that were not found: what was interpreted in their code. It is what
   * loading the module would have saved.
   */
  interpreted: JitWork[];
}

/** Work by hash, since the last report and in all. */
class Work {
  private readonly sinceReport = new Map<string, number>();
  private readonly inAll = new Map<string, number>();

  add(hash: string, instructions: number): void {
    this.sinceReport.set(hash, (this.sinceReport.get(hash) ?? 0) + instructions);
    this.inAll.set(hash, (this.inAll.get(hash) ?? 0) + instructions);
  }

  take(): JitWork[] {
    const work = Array.from(this.sinceReport, ([hash, instructions]) => ({ hash, instructions, total: this.inAll.get(hash) ?? instructions }));
    this.sinceReport.clear();
    return work;
  }
}

const hashes = new Map<WebAssembly.Module, string>(Array.from(modules, ([hash, { module }]) => [module, hash]));

/**
 * The hashes of the loaded modules that have run in this isolate, and their size. What the
 * platform compiled for a module stays as long as the isolate lives, also when the engine in it
 * is started again.
 */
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

  private readonly known = new Map<number, Map<number, JitUnitShape>>();
  private readonly ranWork = new Work();
  /** Hashes of the modules in `pending`. */
  private readonly pendingHashes = new Set<string>();
  private readonly interpreted = new Work();
  private pending: JitUnit[] = [];
  private pendingBytes = 0;

  constructor() {
    for (const [keyLow, keyHigh, entryPoints, blocks] of shapes) {
      let byLow = this.known.get(keyHigh);
      if (!byLow) this.known.set(keyHigh, (byLow = new Map()));
      byLow.set(keyLow, { entry_points: Uint16Array.from(entryPoints), blocks: Uint16Array.from(blocks) });
    }
  }

  find(
    code: Uint8Array,
    keyLow: number,
    keyHigh: number,
    shape: JitUnitShape,
    interpreted: number,
  ): WebAssembly.Module | undefined {
    const hash = createHash("sha256").update(code).digest("hex");
    const found = modules.get(hash);
    if (found) {
      this.hits++;
      if (!ran.has(hash)) {
        ran.add(hash);
        ranBytes += found.bytes;
      }
      return found.module;
    }

    this.misses++;
    // The page is generated again each time it has been interpreted for long enough
    this.interpreted.add(hash, interpreted);
    // The module goes to the worker with every report in which it was missed: the pack may
    // have dropped it since
    if (!this.pendingHashes.has(hash) && this.pendingBytes + code.length <= MAX_PENDING_BYTES) {
      this.pendingHashes.add(hash);
      this.pending.push({ hash, keyLow, keyHigh, entryPoints: Array.from(shape.entry_points), blocks: Array.from(shape.blocks), code: code.slice() });
      this.pendingBytes += code.length;
    }
    return undefined;
  }

  known_unit(keyLow: number, keyHigh: number): JitUnitShape | undefined {
    return this.known.get(keyHigh)?.get(keyLow);
  }

  ran(module: WebAssembly.Module, instructions: number): void {
    const hash = hashes.get(module);
    if (hash !== undefined) this.ranWork.add(hash, instructions);
  }

  /** What happened since the last call. The emulator has told what its modules ran (`jit_report_all_ran_work`). */
  take(): JitReport {
    const report = { units: this.pending, ran: this.ranWork.take(), interpreted: this.interpreted.take() };
    this.pending = [];
    this.pendingHashes.clear();
    this.pendingBytes = 0;
    return report;
  }
}
