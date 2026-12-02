// A snapshot is the checkpoint of a machine that has booted, kept as objects in the bucket. A
// new machine of the same kind copies it and continues from there, which takes seconds where
// booting takes minutes.
//
// It holds the memory, the video memory, the device state and the disk blocks that the guest
// wrote. Disk blocks that came from an image are not in it: a machine reads them from the image
// when it needs them, as always.
//
// Every publication is a revision of its own. The manifest names the revision that new machines
// continue from, and it is replaced only when all parts of a new revision are in the bucket.

import { isGroupRow } from "./ram-pages";
import { BLOCK_SIZE, Kind, SLOW_MS, type BlockStore } from "./store";

export interface SnapshotManifest {
  revision: string;
  /** The machine that it was taken from, as JSON. Only the same machine can continue from it. */
  spec: string;
  stateBytes: number;
  clockMs: number;
  /** How its guest RAM lies in the blocks (RAM_FORMAT). */
  format: number;
  parts: number;
  blocks: number;
  bytes: number;
}

/** The snapshots of one build of the emulator in the bucket, implemented by the worker (src/worker/images.ts). */
export interface SnapshotBucket {
  /** The manifest of the revision that was published last, or null if there is none. */
  snapshotManifest(name: string): Promise<SnapshotManifest | null>;
  snapshotPart(name: string, revision: string, index: number): Promise<ArrayBuffer>;
  putSnapshotPart(name: string, revision: string, index: number, data: Uint8Array): Promise<void>;
  /** Make the revision of the manifest the one that new machines continue from. */
  putSnapshotManifest(name: string, manifest: SnapshotManifest): Promise<void>;
}

// A part: the number of blocks, then for each its kind, id and length, then the data of all.
// A block of zeros has length 0.
const PART_BYTES = 4 * 1024 * 1024;
const ENTRY_BYTES = 9;
/**
 * An import asks for this many parts ahead of the one that it writes, and waits for the storage
 * after this many bytes. Nothing else is in the memory of an engine then. Measured on Cloudflare
 * on 2026-12-02 with a snapshot of 746 MB: four parts at a time and a wait after every MiB
 * took 38 to 57 s, of which the 700 waits were 27; this takes 8 to 12 s. A wait costs 40 to
 * 400 ms whatever was written, and 128 MiB between two were taken as well.
 */
const PARTS_AHEAD = 8;
const IMPORT_SYNC_BYTES = 32 * 1024 * 1024;
/** The kinds of blocks that a part may hold: memory, video memory, device state, four drives. */
const KINDS = new Set<number>([Kind.ram, Kind.video, Kind.state, Kind.disk, Kind.disk + 1, Kind.disk + 2, Kind.disk + 3]);

function encodePart(blocks: Array<{ kind: number; id: number; data: Uint8Array }>): Uint8Array<ArrayBuffer> {
  const header = 4 + blocks.length * ENTRY_BYTES;
  const part = new Uint8Array(header + blocks.reduce((sum, block) => sum + block.data.length, 0));
  const view = new DataView(part.buffer);
  view.setUint32(0, blocks.length, true);
  let at = header;
  blocks.forEach((block, i) => {
    const entry = 4 + i * ENTRY_BYTES;
    view.setUint8(entry, block.kind);
    view.setUint32(entry + 1, block.id, true);
    view.setUint32(entry + 5, block.data.length, true);
    part.set(block.data, at);
    at += block.data.length;
  });
  return part;
}

/**
 * Write the checkpoint that the store holds to the bucket as a new revision, and return its
 * manifest without the fields of the checkpoint. Nothing may write to the store meanwhile.
 */
export async function exportSnapshot(
  store: BlockStore,
  bucket: SnapshotBucket,
  name: string,
): Promise<Pick<SnapshotManifest, "revision" | "parts" | "blocks" | "bytes">> {
  const revision = crypto.randomUUID();
  let parts = 0;
  let blocks = 0;
  let bytes = 0;
  let pending: Array<{ kind: number; id: number; data: Uint8Array }> = [];
  let pendingBytes = 0;
  const flush = async () => {
    if (pending.length === 0) return;
    await bucket.putSnapshotPart(name, revision, parts++, encodePart(pending));
    pending = [];
    pendingBytes = 0;
  };

  for (const { kind, id, fromImage } of store.blocks()) {
    if (kind >= Kind.disk && fromImage) continue;
    const data = store.stored(kind, id);
    pending.push({ kind, id, data });
    pendingBytes += data.length;
    blocks++;
    bytes += data.length;
    if (pendingBytes >= PART_BYTES) await flush();
  }
  await flush();
  return { revision, parts, blocks, bytes };
}

/** The parts of a snapshot in their order. Those that come next are asked for while one is written. */
async function* partsInOrder(bucket: SnapshotBucket, name: string, manifest: SnapshotManifest): AsyncGenerator<ArrayBuffer> {
  const asked: Array<Promise<ArrayBuffer>> = [];
  for (let next = 0; ; ) {
    while (next < manifest.parts && asked.length < PARTS_AHEAD) {
      const part = bucket.snapshotPart(name, manifest.revision, next++);
      // A part that fails while an earlier one is written fails the import when its turn comes
      part.catch(() => {});
      asked.push(part);
    }
    const part = asked.shift();
    if (!part) return;
    const waitedAt = performance.now();
    const buffer = await part;
    const ms = performance.now() - waitedAt;
    if (ms >= SLOW_MS) console.warn(`part ${next - asked.length - 1} of the snapshot ${name} came after ${Math.round(ms)} ms of waiting`);
    yield buffer;
  }
}

/**
 * Copy a snapshot into a store that has no checkpoint. The blocks are written like any others:
 * they count once the caller commits, and a copy that does not get that far is rolled back.
 * Throws if the snapshot is not what its manifest says. `progress` gets the fraction that is done.
 */
export async function importSnapshot(
  store: BlockStore,
  bucket: SnapshotBucket,
  name: string,
  manifest: SnapshotManifest,
  progress: (fraction: number) => void,
): Promise<void> {
  let blocks = 0;
  let parts = 0;
  for await (const buffer of partsInOrder(bucket, name, manifest)) {
    const part = new Uint8Array(buffer);
    const view = new DataView(buffer);
    const blockCount = part.length >= 4 ? view.getUint32(0, true) : 0;
    let at = 4 + blockCount * ENTRY_BYTES;
    if (blockCount === 0 || at > part.length) throw new Error(`A part of the snapshot ${name} is damaged`);
    for (let i = 0; i < blockCount; i++) {
      const entry = 4 + i * ENTRY_BYTES;
      const kind = view.getUint8(entry);
      const length = view.getUint32(entry + 5, true);
      const block = part.subarray(at, Math.min(at + length, part.length));
      const sound = kind === Kind.ram ? isGroupRow(block) : length <= BLOCK_SIZE;
      if (!KINDS.has(kind) || block.length !== length || !sound) {
        throw new Error(`A part of the snapshot ${name} is damaged`);
      }
      store.write(kind, view.getUint32(entry + 1, true), block);
      at += length;
      blocks++;
      if (store.unsyncedBytes >= IMPORT_SYNC_BYTES) await store.sync();
    }
    progress(++parts / manifest.parts);
  }
  const stateBlocks = Math.ceil(manifest.stateBytes / BLOCK_SIZE);
  const hasState = Array.from({ length: stateBlocks }, (_, id) => store.has(Kind.state, id)).every(Boolean);
  if (blocks !== manifest.blocks || stateBlocks === 0 || !hasState) {
    throw new Error(`The snapshot ${name} is not complete`);
  }
}
