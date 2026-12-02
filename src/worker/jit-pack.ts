// The modules that the JIT generated for one kind of machine. Every machine of that kind loads
// them with its engine and adds the ones it generates.
//
// A pack has versions. A version is one object of the bucket that does not change, and a small
// object names the newest. A machine keeps the version that its engine was loaded with: other
// modules are other code, which the platform loads as a new isolate (MachineDO.engineWorker).
//
// A module is used only where the JIT generates exactly its bytes again, so a pack can hold
// modules of any origin. Their hashes are computed here, never taken from the machine.

import { z } from "zod";
import type { JitReport } from "../engine";
import { retried } from "../shared/retry";
import { readUnchanging, type Reader } from "./unchanging";
import type { MachineSpec } from "../shared/catalog";

/**
 * A pack keeps this much: the modules that are worth most for their size. An engine took 48 MiB
 * of modules and not 64 (2026-12-02), and what it loads costs it almost nothing: what it may
 * run is bounded in the engine (RAN_BYTES_MAX in engine/jit.ts).
 */
const MAX_PACK_BYTES = 24 * 1024 * 1024;
/**
 * An engine loads this much of it: the modules that are worth most. Measured on 2026-12-02:
 * - With 8 MiB loaded (300 modules), four desktops in use for 15 minutes ran 3.7 to 6.7 MiB of
 *   it and none of eight engines ended as `exceededMemory`; they interpreted 8 to 30 % of their
 *   instructions, against 12 to 40 % with 4 MiB.
 * - With 24 MiB loaded (750 modules), every engine of antiX and Lubuntu and most of Slax ended
 *   as `exceededMemory` again and again, 18 to 30 times in 13 minutes, also those that had run
 *   less than a megabyte of it. Haiku with 12 to 16 MiB did not. So a loaded module is not
 *   free: an engine without a guest took 48 MiB of them, one with a full pool that copies its
 *   snapshot does not take 24.
 */
const LOADED_BYTES = 8 * 1024 * 1024;
/**
 * The loaded modules that have run in one isolate may have this size in all. A module costs
 * memory when it has run: the platform compiles it then, at several times its size, and keeps
 * that. So an engine can load far more than it may run, and what it runs is what its machine
 * needs. Measured on 2026-12-02 with desktops in use for 15 minutes: with up to 6.7 MiB that
 * had run, none of eight engines ended as `exceededMemory`. A module over the limit is
 * interpreted, and the engine is loaded anew, in a new isolate, when that has cost enough.
 */
export const RAN_BYTES_MAX = 8 * 1024 * 1024;

/**
 * The objects of all machines share one isolate and its 128 MB. A pack is up to MAX_PACK_BYTES
 * and an update holds two of them: whoever needs a pack in memory takes its turn here.
 */
let turn: Promise<unknown> = Promise.resolve();
export function withPackInMemory<T>(work: () => Promise<T>): Promise<T> {
  const done = turn.then(work, work);
  turn = done.catch(() => {});
  return done;
}
/**
 * A machine that boots gets this much of the code of a boot. In the packs of four systems, the
 * megabyte that was worth most held 72 to 100 % of the interpreted work (2026-12-01).
 */
const BOOT_BYTES = 2 * 1024 * 1024;
const UPDATE_ATTEMPTS = 3;
/**
 * Machines keep their version until they load new modules or sleep, which is minutes. A version
 * stays in the bucket for this long after another became the newest; a machine whose version is
 * gone takes the newest.
 */
const VERSION_KEPT_MS = 24 * 3600 * 1000;

const indexEntry = z.object({
  hash: z.string(),
  keyLow: z.number(),
  keyHigh: z.number(),
  entryPoints: z.array(z.number()),
  length: z.number(),
  /**
   * What the module is worth: the instructions that machines interpreted because they did not
   * have it loaded, less with every report of a machine that did not need it (see updatePack).
   */
  work: z.number(),
  /**
   * The most instructions that an engine interpreted for lack of the module while its machine
   * booted. It does not fade: a boot runs the same code every time, and runs it once.
   */
  boot: z.number().default(0),
  /**
   * How many reports in a row needed another module from the same source and not this one
   * (see `source`). After PASSED_OVER of them it is left out of what a booting machine loads,
   * until a machine runs or misses it again.
   */
  passedOver: z.number().default(0),
});
type IndexEntry = z.infer<typeof indexEntry>;

export interface Pack {
  units: Array<IndexEntry & { code: Uint8Array }>;
}

/** The version of a pack without modules. */
export const NO_PACK = "none";

/**
 * What a machine does decides which modules it gets. One that boots gets the code of the boot,
 * which later runs never ask for again; one that runs gets what machines run all the time.
 */
export type Phase = "boot" | "run";

/** A version of a pack, and a name for the modules that an engine loads from it in each phase. */
export interface PackVersion {
  version: string;
  /** Two versions with the same selection give an engine the same modules. */
  selections: Record<Phase, string>;
}
const NO_VERSION: PackVersion = { version: NO_PACK, selections: { boot: "", run: "" } };

async function sha256(data: Uint8Array | string): Promise<string> {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Machines that boot the same images run the same code. A pack outlives the build of the
 * emulator: a module is used only where the JIT generates its very bytes again. That it does
 * from build to build is a property of Stratum (everything that generated code refers to has a
 * fixed address, see global_pointers.rs). When a build does generate other code, its modules
 * take over the worth of the old ones as machines report them, and the old ones fade (see
 * `source`).
 */
export async function packKey(spec: MachineSpec): Promise<string> {
  const media = [spec.floppy, spec.cdrom, spec.disk, spec.sata, spec.kernel];
  return `jit/${await sha256(JSON.stringify(media))}`;
}

const newestKey = (key: string) => `${key}/newest.json`;
const versionKey = (key: string, version: string) => `${key}/${version}.pack`;

/** The object that names the newest version, and the ones before it that are still kept. */
const newest = z.object({
  version: z.string(),
  selections: z.object({ boot: z.string(), run: z.string() }),
  superseded: z.array(z.object({ version: z.string(), at: z.number() })),
});
type Newest = z.infer<typeof newest>;

async function readNewest(bucket: R2Bucket, key: string): Promise<(Newest & { etag: string }) | null> {
  const read = await retried(async () => {
    const object = await bucket.get(newestKey(key));
    return object ? { text: await object.text(), etag: object.etag } : null;
  });
  if (!read) return null;
  // A pointer that an older worker wrote names nothing that this one can load. It is replaced
  // by the next update
  const pointer = newest.safeParse(JSON.parse(read.text));
  return { ...(pointer.success ? pointer.data : { ...NO_VERSION, superseded: [] }), etag: read.etag };
}

// The object: the length of the index as 4 bytes, the index as JSON, the code of all units
function decode(data: Uint8Array): Pack {
  const indexLength = new DataView(data.buffer).getUint32(0, true);
  const read = z.array(indexEntry).safeParse(JSON.parse(new TextDecoder().decode(data.subarray(4, 4 + indexLength))));
  // A pack that an older worker wrote: nothing of it is used
  const index = read.success ? read.data : [];

  let at = 4 + indexLength;
  const units = index.map((entry) => {
    const code = data.subarray(at, at + entry.length);
    at += entry.length;
    return { ...entry, code };
  });
  return { units };
}

function encode(units: Pack["units"]): Uint8Array<ArrayBuffer> {
  const index = new TextEncoder().encode(JSON.stringify(units.map(({ code: _code, ...entry }) => entry)));
  const data = new Uint8Array(4 + index.length + units.reduce((sum, unit) => sum + unit.length, 0));
  new DataView(data.buffer).setUint32(0, index.length, true);
  data.set(index, 4);
  let at = 4 + index.length;
  for (const unit of units) {
    data.set(unit.code, at);
    at += unit.length;
  }
  return data;
}

/** The newest version of the pack that is in the bucket. */
export async function newestVersion(bucket: R2Bucket, key: string): Promise<PackVersion> {
  const head = await readNewest(bucket, key);
  if (!head || head.version === NO_PACK) return NO_VERSION;
  if (!(await retried(() => bucket.head(versionKey(key, head.version))))) return NO_VERSION;
  return { version: head.version, selections: head.selections };
}

/**
 * The pack of a version. Null if the version is neither in the bucket nor in the cache of this
 * data centre any more: a machine that keeps a version may load it from the cache for longer
 * than the bucket has it, which is as good.
 */
export async function readPack(bucket: R2Bucket, key: string, version: string, reader: Reader): Promise<Pack | null> {
  if (version === NO_PACK) return { units: [] };
  const data = await readUnchanging(bucket, versionKey(key, version), reader);
  return data ? decode(new Uint8Array(data)) : null;
}

/**
 * A module that a machine neither ran nor missed since its last report is worth this much of
 * what it was. Code of a boot runs once: after three reports it has made room for the code that
 * the machine runs all the time.
 */
const UNNEEDED = 0.5;

/**
 * What a module was generated from: the page (its key) and the entry points into it. The
 * emulator generates one module from that, except that a branch into another mapping of the same
 * page is part of the module only while that mapping exists. So two modules from one source
 * are two mappings, which machines need by turns, or one of them is of a build of the emulator
 * that generated other code, which no machine needs again.
 */
function source(unit: Pick<IndexEntry, "keyLow" | "keyHigh" | "entryPoints">): string {
  return `${unit.keyHigh}:${unit.keyLow}:${unit.entryPoints.join()}`;
}

/** A module that was passed over this often in a row is taken for one that no machine needs again. */
const PASSED_OVER = 4;

/** The modules that are worth most for their size come first. The order is the same for everyone. */
function byWorth(a: IndexEntry, b: IndexEntry): number {
  return b.work / b.length - a.work / a.length || (a.hash < b.hash ? -1 : 1);
}
function byBoot(a: IndexEntry, b: IndexEntry): number {
  return b.boot / b.length - a.boot / a.length || (a.hash < b.hash ? -1 : 1);
}

const passedOver = (unit: IndexEntry) => unit.passedOver >= PASSED_OVER;

/** Up to `bootBytes` from `forBoot` in its order, then the modules that are worth most, `bytes` in all. */
function chosen<Unit extends IndexEntry>(units: Unit[], forBoot: Unit[], bootBytes: number, bytes: number): Unit[] {
  const taken = new Set<Unit>();
  let size = 0;
  const take = (ranked: Unit[], limit: number) => {
    for (const unit of ranked) {
      if (taken.has(unit) || size + unit.length > limit) continue;
      taken.add(unit);
      size += unit.length;
    }
  };
  take(forBoot, bootBytes);
  take(units.toSorted(byWorth), bytes);
  return [...taken];
}

/**
 * What a pack keeps. Of the modules that are worth something to a boot it keeps twice what a
 * booting machine loads, the passed-over ones last. That is the policy of a cache: modules of
 * a build that generated other code do not stay for ever, and a module of another mapping can
 * be dropped while the boot share is full. One that is missed again comes back with the worth
 * of its siblings, not with its own.
 */
function retained<Unit extends IndexEntry>(units: Unit[]): Unit[] {
  const forBoot = units
    .filter((unit) => unit.boot > 0)
    .sort((a, b) => Number(passedOver(a)) - Number(passedOver(b)) || byBoot(a, b));
  return chosen(units, forBoot, 2 * BOOT_BYTES, MAX_PACK_BYTES);
}

/**
 * Take the report of a machine into the pack: add the modules that it generated, value every
 * module by what the machine did with it, and drop the ones that are worth least over the
 * limit. That is a new version, the newest; a version itself never changes. Returns it. Other
 * machines update the same pack: an update that loses against one is made again.
 */
export function updatePack(bucket: R2Bucket, key: string, report: JitReport, phase: Phase, reader: Reader): Promise<PackVersion> {
  return withPackInMemory(() => updated(bucket, key, report, phase, reader));
}

async function updated(bucket: R2Bucket, key: string, report: JitReport, phase: Phase, reader: Reader): Promise<PackVersion> {
  const hashed = await Promise.all(report.units.map(async (unit) => ({ unit, hash: await sha256(unit.code) })));
  const used = new Set(report.used);
  // By the hash that the engine computed. It decides what a module is worth, never what it is
  const interpreted = new Map(report.interpreted.map((missed) => [missed.hash, missed]));

  for (let attempt = 0; attempt < UPDATE_ATTEMPTS; attempt++) {
    const head = await readNewest(bucket, key);
    const pack = (await readPack(bucket, key, head?.version ?? NO_PACK, reader)) ?? { units: [] };
    const byHash = new Map(pack.units.map((unit) => [unit.hash, unit]));
    const bySource = Map.groupBy(pack.units, source);

    for (const { unit, hash } of hashed) {
      if (byHash.has(hash)) continue;
      // It begins with what the modules from the same source are worth: after a build of the
      // emulator that generates other code, the ranking of a pack is not lost
      const siblings = bySource.get(source(unit)) ?? [];
      const fresh = {
        hash,
        keyLow: unit.keyLow,
        keyHigh: unit.keyHigh,
        entryPoints: unit.entryPoints,
        length: unit.code.length,
        work: Math.max(0, ...siblings.map((sibling) => sibling.work)),
        boot: Math.max(0, ...siblings.map((sibling) => sibling.boot)),
        passedOver: 0,
        code: unit.code,
      };
      byHash.set(hash, fresh);
      bySource.set(source(fresh), [...siblings, fresh]);
    }
    const needed = (unit: IndexEntry) => used.has(unit.hash) || interpreted.has(unit.hash);
    for (const unit of byHash.values()) {
      const missed = interpreted.get(unit.hash);
      if (missed === undefined) {
        if (!used.has(unit.hash)) unit.work *= UNNEEDED;
        continue;
      }
      unit.work += missed.instructions;
      if (phase === "boot") unit.boot = Math.max(unit.boot, missed.total);
    }
    for (const siblings of bySource.values()) {
      const one = siblings.some(needed);
      for (const unit of siblings) unit.passedOver = needed(unit) ? 0 : unit.passedOver + (one ? 1 : 0);
    }

    const kept = retained([...byHash.values()]);

    // A version of its own each time, also for the same modules: nobody else names it, so it
    // can go when this update loses, and when it is old
    const version = crypto.randomUUID();
    await bucket.put(versionKey(key, version), encode(kept));

    // The version before stays for the machines that run with it, from now for VERSION_KEPT_MS
    const at = Date.now();
    const before = [...(head?.superseded ?? []), ...(head && head.version !== NO_PACK ? [{ version: head.version, at }] : [])];
    const superseded = before.filter((old) => at - old.at < VERSION_KEPT_MS);
    const selection = async (of: Phase) => (await sha256(loadedUnits(kept, of).map((unit) => unit.hash).join())).slice(0, 32);
    const selections = { boot: await selection("boot"), run: await selection("run") };
    const pointer: Newest = { version, selections, superseded };
    const onlyIf = head ? { etagMatches: head.etag } : new Headers({ "If-None-Match": "*" });
    if (await bucket.put(newestKey(key), JSON.stringify(pointer), { onlyIf })) {
      const gone = before.filter((old) => !superseded.includes(old));
      if (gone.length > 0) await bucket.delete(gone.map((old) => versionKey(key, old.version)));
      return { version, selections };
    }
    await bucket.delete(versionKey(key, version));
  }
  throw new Error(`The pack ${key} changed ${UPDATE_ATTEMPTS} times while it was updated`);
}

/** The modules of a pack as modules of the engine: ./jit-modules.js and what it imports. */
/** The modules of a pack that an engine loads in a phase, as many as fit. */
function loadedUnits<Unit extends IndexEntry>(units: Unit[], phase: Phase): Unit[] {
  // In one order: the loader is to get the same code for a version every time
  const forBoot = phase === "boot" ? units.filter((unit) => unit.boot > 0 && !passedOver(unit)).sort(byBoot) : [];
  return chosen(units, forBoot, BOOT_BYTES, LOADED_BYTES).sort((a, b) => (a.hash < b.hash ? -1 : 1));
}

export function packModules(pack: Pack, phase: Phase, ranBytesMax = RAN_BYTES_MAX): Record<string, WorkerLoaderModule> {
  const modules: Record<string, WorkerLoaderModule> = {};
  const imports: string[] = [];
  const entries: string[] = [];
  const units = loadedUnits(pack.units, phase);

  units.forEach((unit, i) => {
    modules[`jit/${unit.hash}.wasm`] = { wasm: unit.code };
    imports.push(`import m${i} from "./jit/${unit.hash}.wasm";`);
    entries.push(`["${unit.hash}", { module: m${i}, bytes: ${unit.length} }]`);
  });

  const entryPoints = units.map((unit) => [unit.keyLow, unit.keyHigh, unit.entryPoints]);
  modules["jit-modules.js"] = {
    js: [
      ...imports,
      `export const modules = new Map([${entries.join(",")}]);`,
      `export const entryPoints = ${JSON.stringify(entryPoints)};`,
      `export const bytes = ${units.reduce((sum, unit) => sum + unit.length, 0)};`,
      `export const ranBytesMax = ${ranBytesMax};`,
    ].join("\n"),
  };
  return modules;
}
