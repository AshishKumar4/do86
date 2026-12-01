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
import type { MachineSpec } from "../shared/catalog";

/** A pack keeps this much: the modules that are worth most for their size. */
const MAX_PACK_BYTES = 8 * 1024 * 1024;
/**
 * An engine loads this much of it. Compiled modules stay in its memory and take several times
 * their size there. Measured on staging on 2026-12-01 with Slax desktops from a snapshot, ten
 * minutes each: with 8 MiB, three of five ended as `exceededMemory`; with 4, 3 and 2 MiB, none
 * of four, four and three.
 */
const LOADED_BYTES = 4 * 1024 * 1024;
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
});
type IndexEntry = z.infer<typeof indexEntry>;

export interface Pack {
  units: Array<IndexEntry & { code: Uint8Array }>;
}

/** The version of a pack without modules. */
export const NO_PACK = "none";

/** A version of a pack, and a name for the modules that an engine loads from it. */
export interface PackVersion {
  version: string;
  /** Two versions with the same selection give an engine the same modules. */
  selection: string;
}
const NO_VERSION: PackVersion = { version: NO_PACK, selection: "" };

async function sha256(data: Uint8Array | string): Promise<string> {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Machines that boot the same images run the same code. The modules of one build of the
 * emulator are of no use to another.
 */
export async function packKey(emulator: string, spec: MachineSpec): Promise<string> {
  const media = [spec.floppy, spec.cdrom, spec.disk, spec.sata, spec.kernel];
  return `jit/${emulator}/${await sha256(JSON.stringify(media))}`;
}

const newestKey = (key: string) => `${key}/newest.json`;
const versionKey = (key: string, version: string) => `${key}/${version}.pack`;

/** The object that names the newest version, and the ones before it that are still kept. */
const newest = z.object({
  version: z.string(),
  selection: z.string(),
  superseded: z.array(z.object({ version: z.string(), at: z.number() })),
});
type Newest = z.infer<typeof newest>;

async function readNewest(bucket: R2Bucket, key: string): Promise<(Newest & { etag: string }) | null> {
  const object = await bucket.get(newestKey(key));
  return object ? { ...newest.parse(await object.json()), etag: object.etag } : null;
}

// The object: the length of the index as 4 bytes, the index as JSON, the code of all units
async function decode(object: R2ObjectBody): Promise<Pack> {
  const data = new Uint8Array(await object.arrayBuffer());
  const indexLength = new DataView(data.buffer).getUint32(0, true);
  const index = z.array(indexEntry).parse(JSON.parse(new TextDecoder().decode(data.subarray(4, 4 + indexLength))));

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
  if (!head || head.version === NO_PACK || !(await bucket.head(versionKey(key, head.version)))) return NO_VERSION;
  return { version: head.version, selection: head.selection };
}

/** The pack of a version. Null if the version is not in the bucket any more. */
export async function readPack(bucket: R2Bucket, key: string, version: string): Promise<Pack | null> {
  if (version === NO_PACK) return { units: [] };
  const object = await bucket.get(versionKey(key, version));
  return object ? decode(object) : null;
}

/**
 * A module that a machine neither ran nor missed since its last report is worth this much of
 * what it was. Code of a boot runs once: after three reports it has made room for the code that
 * the machine runs all the time.
 */
const UNNEEDED = 0.5;

/** The modules that are worth most for their size come first. The order is the same for everyone. */
function byWorth(a: IndexEntry, b: IndexEntry): number {
  return b.work / b.length - a.work / a.length || (a.hash < b.hash ? -1 : 1);
}

/**
 * Take the report of a machine into the pack: add the modules that it generated, value every
 * module by what the machine did with it, and drop the ones that are worth least over the
 * limit. That is a new version, the newest; a version itself never changes. Returns it. Other
 * machines update the same pack: an update that loses against one is made again.
 */
export async function updatePack(bucket: R2Bucket, key: string, report: JitReport): Promise<PackVersion> {
  const hashed = await Promise.all(report.units.map(async (unit) => ({ unit, hash: await sha256(unit.code) })));
  const used = new Set(report.used);
  // By the hash that the engine computed. It decides what a module is worth, never what it is
  const interpreted = new Map(report.interpreted.map(({ hash, instructions }) => [hash, instructions]));

  for (let attempt = 0; attempt < UPDATE_ATTEMPTS; attempt++) {
    const head = await readNewest(bucket, key);
    const pack = (await readPack(bucket, key, head?.version ?? NO_PACK)) ?? { units: [] };
    const byHash = new Map(pack.units.map((unit) => [unit.hash, unit]));

    for (const { unit, hash } of hashed) {
      if (byHash.has(hash)) continue;
      byHash.set(hash, {
        hash,
        keyLow: unit.keyLow,
        keyHigh: unit.keyHigh,
        entryPoints: unit.entryPoints,
        length: unit.code.length,
        work: 0,
        code: unit.code,
      });
    }
    for (const unit of byHash.values()) {
      const missed = interpreted.get(unit.hash);
      if (missed !== undefined) unit.work += missed;
      else if (!used.has(unit.hash)) unit.work *= UNNEEDED;
    }

    let bytes = 0;
    const kept = [...byHash.values()].sort(byWorth).filter((unit) => (bytes += unit.length) <= MAX_PACK_BYTES);

    // A version of its own each time, also for the same modules: nobody else names it, so it
    // can go when this update loses, and when it is old
    const version = crypto.randomUUID();
    await bucket.put(versionKey(key, version), encode(kept));

    // The version before stays for the machines that run with it, from now for VERSION_KEPT_MS
    const at = Date.now();
    const before = [...(head?.superseded ?? []), ...(head && head.version !== NO_PACK ? [{ version: head.version, at }] : [])];
    const superseded = before.filter((old) => at - old.at < VERSION_KEPT_MS);
    const selection = (await sha256(loadedUnits(kept).map((unit) => unit.hash).join())).slice(0, 32);
    const pointer: Newest = { version, selection, superseded };
    const onlyIf = head ? { etagMatches: head.etag } : new Headers({ "If-None-Match": "*" });
    if (await bucket.put(newestKey(key), JSON.stringify(pointer), { onlyIf })) {
      const gone = before.filter((old) => !superseded.includes(old));
      if (gone.length > 0) await bucket.delete(gone.map((old) => versionKey(key, old.version)));
      return { version, selection };
    }
    await bucket.delete(versionKey(key, version));
  }
  throw new Error(`The pack ${key} changed ${UPDATE_ATTEMPTS} times while it was updated`);
}

/** The modules of a pack as modules of the engine: ./jit-modules.js and what it imports. */
/** The modules of a pack that an engine loads: the ones that are worth most, as many as fit. */
function loadedUnits(units: Pack["units"]): Pack["units"] {
  let bytes = 0;
  // In one order: the loader is to get the same code for a version every time
  return units
    .toSorted(byWorth)
    .filter((unit) => (bytes += unit.length) <= LOADED_BYTES)
    .sort((a, b) => (a.hash < b.hash ? -1 : 1));
}

export function packModules(pack: Pack): Record<string, WorkerLoaderModule> {
  const modules: Record<string, WorkerLoaderModule> = {};
  const imports: string[] = [];
  const entries: string[] = [];
  const units = loadedUnits(pack.units);

  units.forEach((unit, i) => {
    modules[`jit/${unit.hash}.wasm`] = { wasm: unit.code };
    imports.push(`import m${i} from "./jit/${unit.hash}.wasm";`);
    entries.push(`["${unit.hash}", m${i}]`);
  });

  const entryPoints = units.map((unit) => [unit.keyLow, unit.keyHigh, unit.entryPoints]);
  modules["jit-modules.js"] = {
    js: [
      ...imports,
      `export const modules = new Map([${entries.join(",")}]);`,
      `export const entryPoints = ${JSON.stringify(entryPoints)};`,
      `export const bytes = ${units.reduce((sum, unit) => sum + unit.length, 0)};`,
    ].join("\n"),
  };
  return modules;
}
