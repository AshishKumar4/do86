// The modules that the JIT generated for one kind of machine. Every machine of that kind loads
// them with its engine and adds the ones it generates.
//
// A pack has versions. A version is one object of the bucket that does not change, and a small
// object names the newest. A machine keeps the version that its engine was loaded with: other
// modules are other code, which the platform loads as a new isolate (MachineDO.engineWorker).
//
// A module is used only where the JIT generates exactly its bytes again, so a pack can hold
// modules of any origin. Their hashes are computed here, never taken from the machine.
//
// An engine holds a third of a pack. Which third is decided for each machine: first what the
// machine itself needed of late (Needs), then what machines of its kind need in general.

import { z } from "zod";
import type { JitReport } from "../engine";
import { retried } from "../shared/retry";
import { readUnchanging, type Reader } from "./unchanging";
import type { MachineSpec } from "../shared/catalog";

/**
 * A pack keeps this much: the modules that are worth most for their size. Every machine draws
 * its own share from it (see `loadedUnits`).
 */
const MAX_PACK_BYTES = 24 * 1024 * 1024;
/**
 * An engine loads this much of it. A module that has run stays in the memory of its isolate at
 * several times its size, and an engine runs most of what it loads, because the modules are
 * chosen for its machine. Measured on 2026-12-02 with Lubuntu, Slax and antiX desktops in use,
 * two machines of each for every size, their engines loaded anew with what they needed:
 * - 4 MiB: no engine ended as `exceededMemory`.
 * - 5 MiB: one Lubuntu of two did, three times in nine minutes.
 * - 6 MiB: both Lubuntu and both Slax did again and again, every 34 s. So did three of four
 *   Lubuntu with 8 MiB, 13 to 18 times in five minutes.
 * Before the modules were chosen for the machine, engines with 8 MiB loaded ran 3.7 to 6.7 MiB
 * of them in 15 minutes and none of eight ended so; with 24 MiB loaded, every engine of antiX
 * and Lubuntu did while it copied its snapshot.
 */
const LOADED_BYTES = 4 * 1024 * 1024;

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
  /** Where the blocks of the module begin in its page: with the entry points, what it is generated from again. */
  blocks: z.array(z.number()),
  length: z.number(),
  /**
   * What the module is worth to a machine that runs: the instructions that the guests of such
   * machines executed in its code, in the module or interpreted for lack of it. It fades with
   * time (WORK_HALF_LIFE_MS).
   */
  work: z.number(),
  /**
   * The most instructions that a guest executed in its code with one engine while it booted.
   * It does not fade: a boot runs the same code every time, and runs it once.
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

/**
 * What one machine needed of late, by the hash of the module: the instructions that the guest
 * executed in the code of the module, whether the module ran or the code was interpreted for
 * lack of it.
 */
export type Needs = Array<[hash: string, instructions: number]>;
/**
 * The needs of a machine while an engine runs it: what it needed before this engine, and what
 * the guest executed with this engine, in loaded modules (`ran`) and for lack of a module
 * (`missed`).
 */
export interface Tally {
  before: Needs;
  ran: Needs;
  missed: Needs;
}
export const NO_TALLY: Tally = { before: [], ran: [], missed: [] };
/** A machine remembers this many modules, the ones that it needed most. */
const NEEDS_MAX = 1500;
/** What a machine needed counts half with every engine after, and is forgotten under NEED_MIN instructions. */
const AGED = 0.5;
const NEED_MIN = 100_000;

const mostNeeded = (a: Needs[number], b: Needs[number]) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1);

function added(needs: Needs, work: JitReport["ran"]): Needs {
  const sum = new Map(needs);
  for (const { hash, instructions } of work) sum.set(hash, (sum.get(hash) ?? 0) + instructions);
  return [...sum].sort(mostNeeded).slice(0, NEEDS_MAX);
}

/** The tally with the report of the engine in it. */
export function tallied(tally: Tally, report: JitReport): Tally {
  return { before: tally.before, ran: added(tally.ran, report.ran), missed: added(tally.missed, report.interpreted) };
}

/** The needs that the next engine of the machine is loaded with. */
export function needsOf(tally: Tally): Needs {
  const sum = new Map(tally.before);
  for (const [hash, instructions] of [...tally.ran, ...tally.missed]) sum.set(hash, (sum.get(hash) ?? 0) + instructions);
  return [...sum]
    .filter(([, instructions]) => instructions >= NEED_MIN)
    .sort(mostNeeded)
    .slice(0, NEEDS_MAX);
}

/** The tally of the engine that is loaded with these needs. */
export function nextTally(needs: Needs): Tally {
  return { before: needs.map(([hash, instructions]): Needs[number] => [hash, instructions * AGED]), ran: [], missed: [] };
}

/**
 * What an engine of the machine would load now, and what loading it would gain: the
 * instructions that the engine in use interpreted for lack of modules that the next would
 * have, less what it ran in modules that the next would not have.
 */
export interface Choice {
  /** See `selection`. */
  modules: string;
  gain: number;
}

/**
 * What a pack says of a module. Until 2026-12-03 it had no list of blocks: a module was all
 * the code that its entry points reach. A pack of another form is another pack.
 */
const PACK_FORM = 2;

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
  return `jit/${await sha256(JSON.stringify([PACK_FORM, ...media]))}`;
}

const newestKey = (key: string) => `${key}/newest.json`;
const versionKey = (key: string, version: string) => `${key}/${version}.pack`;

/** The object that names the newest version, and the ones before it that are still kept. */
const newest = z.object({
  version: z.string(),
  /** When the version was written: what its modules are worth fades from then on. 0 in a pointer of an older worker. */
  at: z.number().default(0),
  superseded: z.array(z.object({ version: z.string(), at: z.number() })),
});
type Newest = z.infer<typeof newest>;

async function readNewest(bucket: R2Bucket, key: string): Promise<(Newest & { etag: string }) | null> {
  const read = await retried(async () => {
    const object = await bucket.get(newestKey(key));
    return object ? { text: await object.text(), etag: object.etag } : null;
  });
  if (!read) return null;
  // A pointer that is not one names nothing that can be loaded. It is replaced by the next update
  const pointer = newest.safeParse(JSON.parse(read.text));
  return { ...(pointer.success ? pointer.data : { version: NO_PACK, at: 0, superseded: [] }), etag: read.etag };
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
export async function newestVersion(bucket: R2Bucket, key: string): Promise<string> {
  const head = await readNewest(bucket, key);
  if (!head || head.version === NO_PACK) return NO_PACK;
  return (await retried(() => bucket.head(versionKey(key, head.version)))) ? head.version : NO_PACK;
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
 * What a module is worth halves in this time. Until 2026-12-02 it halved with every report of a
 * machine that had not needed the module. A pack then held what the last two or three machines
 * had done: when Lubuntu opened a terminal, the 8 MiB that an engine loaded covered 9 % of the
 * work that it interpreted, and the 8 MiB that fit that best, 89 %. With those loaded, the
 * terminal was there after 16 to 18 s, not after 27 to 54.
 */
const WORK_HALF_LIFE_MS = 3 * 24 * 3600 * 1000;

/**
 * What a module was generated from: the page (its key), the entry points into it and where
 * its blocks begin. The
 * emulator generates one module from that, except that a branch into another mapping of the same
 * page is part of the module only while that mapping exists. So two modules from one source
 * are two mappings, which machines need by turns, or one of them is of a build of the emulator
 * that generated other code, which no machine needs again.
 */
function source(unit: Pick<IndexEntry, "keyLow" | "keyHigh" | "entryPoints" | "blocks">): string {
  return `${unit.keyHigh}:${unit.keyLow}:${unit.entryPoints.join()}:${unit.blocks.join()}`;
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

/** The page that a module is code of. Two modules of one page are two sets of entry points into it. */
const page = (unit: IndexEntry) => `${unit.keyHigh}:${unit.keyLow}`;

/**
 * Modules from each list in its order, until what is taken in all has the size that goes with
 * the list. Of the modules that `name` gives the same name, the first only.
 */
function chosen<Unit extends IndexEntry>(shares: Array<[ranked: Unit[], bytes: number]>, name: (unit: Unit) => string): Unit[] {
  const taken = new Map<string, Unit>();
  let size = 0;
  for (const [ranked, limit] of shares) {
    for (const unit of ranked) {
      const named = name(unit);
      if (taken.has(named) || size + unit.length > limit) continue;
      taken.set(named, unit);
      size += unit.length;
    }
  }
  return [...taken.values()];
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
  return chosen(
    [
      [forBoot, 2 * LOADED_BYTES],
      [units.toSorted(byWorth), MAX_PACK_BYTES],
    ],
    (unit) => unit.hash,
  );
}

/**
 * Take the report of a machine into the pack: add the modules that it generated, value every
 * module by what the machine did with it, and drop the ones that are worth least over the
 * limit. That is a new version, the newest; a version itself never changes. Returns the name of
 * the modules that an engine of the machine would load from it now (see `selection`). Other
 * machines update the same pack: an update that loses against one is made again.
 */
export function updatePack(bucket: R2Bucket, key: string, report: JitReport, phase: Phase, tally: Tally, reader: Reader): Promise<Choice> {
  return withPackInMemory(() => updated(bucket, key, report, phase, tally, reader));
}

async function updated(bucket: R2Bucket, key: string, report: JitReport, phase: Phase, tally: Tally, reader: Reader): Promise<Choice> {
  const hashed = await Promise.all(report.units.map(async (unit) => ({ unit, hash: await sha256(unit.code) })));
  // By the hash that the engine computed. It decides what a module is worth, never what it is
  const executed = new Map([...report.ran, ...report.interpreted].map((work) => [work.hash, work]));

  for (let attempt = 0; attempt < UPDATE_ATTEMPTS; attempt++) {
    const head = await readNewest(bucket, key);
    const pack = (await readPack(bucket, key, head?.version ?? NO_PACK, reader)) ?? { units: [] };
    // Never before the version that it follows: the clock of another writer may be ahead
    const at = Math.max(Date.now(), head?.at ?? 0);
    const faded = head && head.at > 0 ? 0.5 ** ((at - head.at) / WORK_HALF_LIFE_MS) : 1;
    for (const unit of pack.units) unit.work *= faded;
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
        blocks: unit.blocks,
        length: unit.code.length,
        work: Math.max(0, ...siblings.map((sibling) => sibling.work)),
        boot: Math.max(0, ...siblings.map((sibling) => sibling.boot)),
        passedOver: 0,
        code: unit.code,
      };
      byHash.set(hash, fresh);
      bySource.set(source(fresh), [...siblings, fresh]);
    }
    const needed = (unit: IndexEntry) => executed.has(unit.hash);
    for (const unit of byHash.values()) {
      const work = executed.get(unit.hash);
      if (work === undefined) continue;
      // The code of a boot runs once: it is worth nothing to a machine that has booted
      if (phase === "boot") unit.boot = Math.max(unit.boot, work.total);
      else unit.work += work.instructions;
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
    const before = [...(head?.superseded ?? []), ...(head && head.version !== NO_PACK ? [{ version: head.version, at }] : [])];
    const superseded = before.filter((old) => at - old.at < VERSION_KEPT_MS);
    const pointer: Newest = { version, at, superseded };
    const onlyIf = head ? { etagMatches: head.etag } : new Headers({ "If-None-Match": "*" });
    if (await bucket.put(newestKey(key), JSON.stringify(pointer), { onlyIf })) {
      const gone = before.filter((old) => !superseded.includes(old));
      if (gone.length > 0) await bucket.delete(gone.map((old) => versionKey(key, old.version)));
      const next = new Set(loadedUnits(kept, phase, needsOf(tally)).map((unit) => unit.hash));
      const sum = (needs: Needs, counts: (hash: string) => boolean) =>
        needs.reduce((all, [hash, instructions]) => all + (counts(hash) ? instructions : 0), 0);
      return {
        modules: await selection([...next]),
        gain: sum(tally.missed, (hash) => next.has(hash)) - sum(tally.ran, (hash) => !next.has(hash)),
      };
    }
    await bucket.delete(versionKey(key, version));
  }
  throw new Error(`The pack ${key} changed ${UPDATE_ATTEMPTS} times while it was updated`);
}

/**
 * The modules of a pack that an engine loads, as many as fit: for a machine that boots, the code
 * of a boot; then what the machine itself needs, by the instructions that its guest executed
 * in the code of the module; then what is worth most in general. Of the modules of one page,
 * one: the engine names the emulator one set of entry points for a page. A machine that boots
 * gets no module that was passed over.
 *
 * What a booting machine needed with its last engine is behind it: a boot runs its code once.
 * In a trace of a Lubuntu boot (74 G instructions, 2026-12-02), the 4 MiB that were worth most
 * over the whole boot held 75 % of the interpreted work, and the 4 MiB that had fit the two
 * billion instructions before, 63 %. Until 2026-12-03 a booting machine got 2 MiB by the
 * first measure and the rest by the second.
 */
function loadedUnits<Unit extends IndexEntry>(units: Unit[], phase: Phase, needs: Needs): Unit[] {
  const eligible = phase === "boot" ? units.filter((unit) => !passedOver(unit)) : units;
  const forBoot = phase === "boot" ? eligible.filter((unit) => unit.boot > 0).sort(byBoot) : [];
  const needed = new Map(needs);
  const worth = (unit: Unit) => (needed.get(unit.hash) ?? 0) / unit.length;
  const own = eligible.filter((unit) => needed.has(unit.hash)).sort((a, b) => worth(b) - worth(a) || (a.hash < b.hash ? -1 : 1));
  const loaded = chosen(
    [
      [forBoot, LOADED_BYTES],
      [own, LOADED_BYTES],
      [eligible.toSorted(byWorth), LOADED_BYTES],
    ],
    page,
  );
  // In one order: the loader is to get the same code for the same modules every time
  return loaded.sort((a, b) => (a.hash < b.hash ? -1 : 1));
}

/** A name for a set of modules: an engine that is loaded with the same set runs the same code. */
async function selection(hashes: string[]): Promise<string> {
  return (await sha256(hashes.toSorted().join())).slice(0, 32);
}

/** The modules of a pack as modules of the engine, for a machine with these needs: ./jit-modules.js and what it imports. */
export async function packModules(pack: Pack, phase: Phase, needs: Needs): Promise<Record<string, WorkerLoaderModule>> {
  const modules: Record<string, WorkerLoaderModule> = {};
  const imports: string[] = [];
  const entries: string[] = [];
  const units = loadedUnits(pack.units, phase, needs);

  units.forEach((unit, i) => {
    modules[`jit/${unit.hash}.wasm`] = { wasm: unit.code };
    imports.push(`import m${i} from "./jit/${unit.hash}.wasm";`);
    entries.push(`["${unit.hash}", { module: m${i}, bytes: ${unit.length} }]`);
  });

  const shapes = units.map((unit) => [unit.keyLow, unit.keyHigh, unit.entryPoints, unit.blocks]);
  modules["jit-modules.js"] = {
    js: [
      ...imports,
      `export const modules = new Map([${entries.join(",")}]);`,
      `export const shapes = ${JSON.stringify(shapes)};`,
      `export const bytes = ${units.reduce((sum, unit) => sum + unit.length, 0)};`,
      `export const selection = "${await selection(units.map((unit) => unit.hash))}";`,
    ].join("\n"),
  };
  return modules;
}
