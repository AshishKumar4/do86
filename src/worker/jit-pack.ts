// The modules that the JIT generated for one kind of machine, in one object of the bucket.
// Every machine of that kind loads them with its engine and adds the ones it generates.
//
// A module is used only where the JIT generates exactly its bytes again, so a pack can hold
// modules of any origin. Their hashes are computed here, never taken from the machine.

import { z } from "zod";
import type { JitUnit } from "../engine";
import type { MachineSpec } from "../shared/catalog";

/** The modules of a pack are compiled when an engine loads, and stay in its memory. */
const MAX_PACK_BYTES = 8 * 1024 * 1024;
const UPDATE_ATTEMPTS = 3;

const indexEntry = z.object({
  hash: z.string(),
  keyLow: z.number(),
  keyHigh: z.number(),
  entryPoints: z.array(z.number()),
  length: z.number(),
  /** A count of pack updates: when a machine last ran or added the module. */
  usedAt: z.number(),
});
type IndexEntry = z.infer<typeof indexEntry>;

export interface Pack {
  /** Identifies the content: engines with the same pack are the same code. */
  id: string;
  units: Array<IndexEntry & { code: Uint8Array }>;
}

export const EMPTY_PACK: Pack = { id: "none", units: [] };

async function sha256(data: Uint8Array | string): Promise<string> {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Machines that boot the same images run the same code. The modules of one build of the engine
 * are of no use to another.
 */
export async function packKey(engineId: string, spec: MachineSpec): Promise<string> {
  const media = [spec.floppy, spec.cdrom, spec.disk, spec.sata, spec.kernel];
  return `jit/${engineId}/${await sha256(JSON.stringify(media))}.pack`;
}

// The object: the length of the index as 4 bytes, the index as JSON, the code of all units
async function decode(object: R2ObjectBody | null): Promise<Pack> {
  if (!object) return EMPTY_PACK;

  const data = new Uint8Array(await object.arrayBuffer());
  const indexLength = new DataView(data.buffer).getUint32(0, true);
  const index = z.array(indexEntry).parse(JSON.parse(new TextDecoder().decode(data.subarray(4, 4 + indexLength))));

  let at = 4 + indexLength;
  const units = index.map((entry) => {
    const code = data.subarray(at, at + entry.length);
    at += entry.length;
    return { ...entry, code };
  });
  return { id: object.etag, units };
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

export async function readPack(bucket: R2Bucket, key: string): Promise<Pack> {
  return decode(await bucket.get(key));
}

/** Only if the pack is still `pack`: replace it. Returns false if another machine changed it. */
async function replacePack(bucket: R2Bucket, key: string, pack: Pack, units: Pack["units"]): Promise<boolean> {
  const onlyIf = pack === EMPTY_PACK ? new Headers({ "If-None-Match": "*" }) : { etagMatches: pack.id };
  return (await bucket.put(key, encode(units), { onlyIf })) !== null;
}

/** Take the modules out of a pack that an engine could not load, unless the pack has changed since. */
export async function emptyPack(bucket: R2Bucket, key: string, id: string): Promise<void> {
  await bucket.put(key, encode([]), { onlyIf: { etagMatches: id } });
}

/**
 * Add the modules that a machine generated, note the ones it ran, and drop the oldest over the
 * limit. Other machines update the same pack: an update that loses against one is made again.
 */
export async function updatePack(bucket: R2Bucket, key: string, added: JitUnit[], used: string[]): Promise<void> {
  const hashed = await Promise.all(added.map(async (unit) => ({ unit, hash: await sha256(unit.code) })));

  for (let attempt = 0; attempt < UPDATE_ATTEMPTS; attempt++) {
    const pack = await readPack(bucket, key);
    const now = pack.units.reduce((latest, unit) => Math.max(latest, unit.usedAt), 0) + 1;
    const byHash = new Map(pack.units.map((unit) => [unit.hash, unit]));

    for (const hash of used) {
      const unit = byHash.get(hash);
      if (unit) unit.usedAt = now;
    }
    for (const { unit, hash } of hashed) {
      byHash.set(hash, {
        hash,
        keyLow: unit.keyLow,
        keyHigh: unit.keyHigh,
        entryPoints: unit.entryPoints,
        length: unit.code.length,
        usedAt: now,
        code: unit.code,
      });
    }

    let bytes = 0;
    const kept = [...byHash.values()]
      .sort((a, b) => b.usedAt - a.usedAt)
      .filter((unit) => (bytes += unit.length) <= MAX_PACK_BYTES);
    if (await replacePack(bucket, key, pack, kept)) return;
  }
  throw new Error(`The pack ${key} changed ${UPDATE_ATTEMPTS} times while it was updated`);
}

/** The modules of a pack as modules of the engine: ./jit-modules.js and what it imports. */
export function packModules(pack: Pack): Record<string, WorkerLoaderModule> {
  const modules: Record<string, WorkerLoaderModule> = {};
  const imports: string[] = [];
  const entries: string[] = [];

  pack.units.forEach((unit, i) => {
    modules[`jit/${unit.hash}.wasm`] = { wasm: unit.code };
    imports.push(`import m${i} from "./jit/${unit.hash}.wasm";`);
    entries.push(`["${unit.hash}", m${i}]`);
  });

  const entryPoints = pack.units.map((unit) => [unit.keyLow, unit.keyHigh, unit.entryPoints]);
  modules["jit-modules.js"] = {
    js: [
      ...imports,
      `export const modules = new Map([${entries.join(",")}]);`,
      `export const entryPoints = ${JSON.stringify(entryPoints)};`,
    ].join("\n"),
  };
  return modules;
}
