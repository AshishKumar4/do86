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
  /**
   * A machine can start when this many parts are in its store: they hold the device state, the
   * video memory and the first megabyte of guest RAM. The rest follows while it runs, and a
   * part that it needs before is asked for at once: the object after the last part is the
   * index, which names the blocks of every part. Absent in a snapshot that has neither.
   */
  startParts?: number;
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
 * A copy asks for this many parts ahead of the one that it writes, and waits for the storage
 * after this many bytes of its own. Measured on Cloudflare on 2026-12-02 with a snapshot of
 * 746 MB: four parts at a time and a wait after every MiB took 38 to 57 s, of which the 700
 * waits were 27; this takes 8 to 12 s. A wait costs 40 to 400 ms whatever was written, and
 * 128 MiB between two were taken as well.
 */
const PARTS_AHEAD = 8;
const COPY_SYNC_BYTES = 32 * 1024 * 1024;
/** An export puts this many parts at a time: one after the other, 712 MB took three minutes, in which the guest stands still. */
const PUTS_IN_FLIGHT = 4;
/** The first megabyte of guest RAM, in blocks: the emulator takes it when a machine starts. */
const LOW_RAM_BLOCKS = (1024 * 1024) / BLOCK_SIZE;
/** Blocks of a kind have ids below this (see store.ts). */
const IDS_PER_KIND = 2 ** 32;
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

function concat(pieces: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const all = new Uint8Array(pieces.reduce((sum, piece) => sum + piece.length, 0));
  let at = 0;
  for (const piece of pieces) {
    all.set(piece, at);
    at += piece.length;
  }
  return all;
}

/** The blocks of a part: kind, id, and where the data is in it. Throws if the part is not one. */
function* blocksOf(part: Uint8Array, at = 0): Generator<{ kind: number; id: number; data: Uint8Array; end: number }> {
  const view = new DataView(part.buffer, part.byteOffset, part.byteLength);
  const count = part.length >= at + 4 ? view.getUint32(at, true) : 0;
  let data = at + 4 + count * ENTRY_BYTES;
  if (count === 0 || data > part.length) throw new Error("A part of a snapshot is damaged");
  for (let i = 0; i < count; i++) {
    const entry = at + 4 + i * ENTRY_BYTES;
    const length = view.getUint32(entry + 5, true);
    if (data + length > part.length) throw new Error("A part of a snapshot is damaged");
    yield { kind: view.getUint8(entry), id: view.getUint32(entry + 1, true), data: part.subarray(data, data + length), end: data + length };
    data += length;
  }
}

/**
 * Write the checkpoint that the store holds to the bucket as a new revision, and return its
 * manifest without the fields of the checkpoint. Nothing may write to the store meanwhile.
 * What a machine needs to start comes first, then the guest RAM that `used` names: a machine
 * that continues from the snapshot waits for the memory that it touches before the copy has
 * got there.
 */
export async function exportSnapshot(
  store: BlockStore,
  bucket: SnapshotBucket,
  name: string,
  used: (ramBlock: number) => boolean,
): Promise<Pick<SnapshotManifest, "revision" | "parts" | "blocks" | "bytes" | "startParts">> {
  const revision = crypto.randomUUID();
  let parts = 0;
  let blocks = 0;
  let bytes = 0;
  let pending: Array<{ kind: number; id: number; data: Uint8Array }> = [];
  let pendingBytes = 0;
  const puts = new Set<Promise<void>>();
  /** The blocks of each part, without their data. */
  const index: Uint8Array[] = [];
  const flush = async () => {
    if (pending.length === 0) return;
    // A put that fails stays here: it fails the export where one is waited for next
    while (puts.size >= PUTS_IN_FLIGHT) await Promise.race(puts);
    index.push(encodePart(pending.map(({ kind, id }) => ({ kind, id, data: new Uint8Array(0) }))));
    const put = bucket.putSnapshotPart(name, revision, parts++, encodePart(pending));
    puts.add(put);
    put.then(
      () => puts.delete(put),
      () => {},
    );
    pending = [];
    pendingBytes = 0;
  };

  const START = 0;
  const rank = ({ kind, id }: { kind: number; id: number }) => {
    if (kind === Kind.state || kind === Kind.video) return START;
    if (kind !== Kind.ram) return 3;
    return id < LOW_RAM_BLOCKS ? START : used(id) ? 1 : 2;
  };
  const ordered = [...store.blocks()]
    .filter(({ kind, fromImage }) => kind < Kind.disk || !fromImage)
    .map((block) => ({ ...block, rank: rank(block) }))
    .sort((a, b) => a.rank - b.rank);
  let startParts = 0;
  for (const [index, { kind, id, rank: order }] of ordered.entries()) {
    const data = store.stored(kind, id);
    pending.push({ kind, id, data });
    pendingBytes += data.length;
    blocks++;
    bytes += data.length;
    const startEnds = order === START && ordered[index + 1]?.rank !== START;
    if (pendingBytes >= PART_BYTES || startEnds) await flush();
    if (startEnds) startParts = parts;
  }
  await flush();
  await Promise.all(puts);
  await bucket.putSnapshotPart(name, revision, parts, concat(index));
  return { revision, parts, blocks, bytes, startParts };
}

/**
 * The copy of a snapshot into a store that has no checkpoint. A machine starts when the first
 * parts are in (`started`): its screen is there at once. The rest follows in order, and a block
 * that the machine needs before its part has come is asked for at once (`block`). The blocks are written like any
 * others: they count once the machine is saved, and a store that is opened again forgets a copy
 * that did not get that far.
 */
export class SnapshotCopy {
  /** The store holds what the machine needs to start: SnapshotManifest.startParts, or everything. */
  readonly started: Promise<void>;
  /** The store holds the snapshot. Rejects if the snapshot is not what its manifest says or cannot be read. */
  readonly finished: Promise<void>;
  /** `finished` has resolved. */
  done = false;

  /** Each part, from when it is asked for until it is in the store. */
  private readonly parts = new Map<number, Promise<void>>();
  private readonly fetched = new Map<number, Promise<ArrayBuffer>>();
  /** The part that brings a block, by `kind * IDS_PER_KIND + id`. Empty for a snapshot without an index. */
  private readonly partOf = new Map<number, number>();
  private readonly index: Promise<void>;
  private cancelled = false;
  private blocksWritten = 0;
  private written = 0;
  private readonly start = Promise.withResolvers<void>();
  private readonly finish = Promise.withResolvers<void>();

  constructor(
    private readonly store: BlockStore,
    private readonly bucket: SnapshotBucket,
    private readonly name: string,
    readonly manifest: SnapshotManifest,
    private readonly progress: (fraction: number) => void,
  ) {
    this.started = this.start.promise;
    this.finished = this.finish.promise;
    // Whoever waits for them hears of a failure; nobody has to
    this.started.catch(() => {});
    this.finished.catch(() => {});
    // The index and the first parts are on their way while the emulator is set up
    this.index = manifest.startParts === undefined ? Promise.resolve() : this.readIndex();
    this.index.catch(() => {});
    for (let part = 0; part < Math.min(PARTS_AHEAD, manifest.parts); part++) this.fetch(part);
  }

  /** Write the parts into the store, from now on. Before this the store may be rolled back. */
  begin(): void {
    void this.run().then(
      () => {
        this.done = true;
        this.start.resolve();
        this.finish.resolve();
      },
      (error: Error) => {
        this.start.reject(error);
        this.finish.reject(error);
      },
    );
  }

  /** Stop: the machine does not continue from the snapshot. */
  cancel(): void {
    this.cancelled = true;
  }

  /** The copy brings the block and has not yet. Known for a machine that has started. */
  pending(kind: number, id: number): boolean {
    return !this.done && this.partOf.has(kind * IDS_PER_KIND + id) && !this.store.has(kind, id);
  }

  /** Resolves when a block that is pending is in the store. Its part is asked for now. */
  async block(kind: number, id: number): Promise<void> {
    const part = this.partOf.get(kind * IDS_PER_KIND + id);
    if (part !== undefined && !this.store.has(kind, id)) await this.taken(part);
  }

  /** `block` for the blocks `first` to `last` of a kind. Null if none of them is pending. */
  blocks(kind: number, first: number, last: number): Promise<void> | null {
    const waits: Array<Promise<void>> = [];
    for (let id = first; id <= last; id++) {
      if (this.pending(kind, id)) waits.push(this.block(kind, id));
    }
    return waits.length > 0 ? Promise.all(waits).then(() => {}) : null;
  }

  private async readIndex(): Promise<void> {
    const { manifest, name } = this;
    const index = new Uint8Array(await this.bucket.snapshotPart(name, manifest.revision, manifest.parts));
    let at = 0;
    for (let part = 0; part < manifest.parts; part++) {
      for (const { kind, id, end } of blocksOf(index, at)) {
        this.partOf.set(kind * IDS_PER_KIND + id, part);
        at = end;
      }
    }
  }

  private fetch(part: number): Promise<ArrayBuffer> {
    let fetched = this.fetched.get(part);
    if (!fetched) {
      fetched = this.bucket.snapshotPart(this.name, this.manifest.revision, part);
      // A part that fails while another is written fails the copy when its turn comes
      fetched.catch(() => {});
      this.fetched.set(part, fetched);
    }
    return fetched;
  }

  /** The part is in the store. It is written once, whoever asks first. */
  private taken(part: number): Promise<void> {
    let taken = this.parts.get(part);
    if (!taken) {
      taken = this.write(part);
      taken.catch(() => {});
      this.parts.set(part, taken);
    }
    return taken;
  }

  private async write(index: number): Promise<void> {
    const { name, store } = this;
    const waitedAt = performance.now();
    const buffer = await this.fetch(index);
    this.fetched.delete(index);
    const ms = performance.now() - waitedAt;
    if (ms >= SLOW_MS) console.warn(`part ${index} of the snapshot ${name} came after ${Math.round(ms)} ms of waiting`);
    if (this.cancelled) throw new Error(`The copy of the snapshot ${name} was stopped`);

    for (const { kind, id, data } of blocksOf(new Uint8Array(buffer))) {
      const sound = kind === Kind.ram ? isGroupRow(data) : data.length <= BLOCK_SIZE;
      if (!KINDS.has(kind) || !sound) throw new Error(`A part of the snapshot ${name} is damaged`);
      store.writeCopied(kind, id, data);
      this.blocksWritten++;
      if (store.unsyncedCopiedBytes >= COPY_SYNC_BYTES) await store.sync();
    }
    this.progress(++this.written / this.manifest.parts);
  }

  private async run(): Promise<void> {
    const { manifest, name, store } = this;
    await this.index;
    for (let part = 0; part < manifest.parts; part++) {
      for (let next = part; next < Math.min(part + PARTS_AHEAD, manifest.parts); next++) {
        if (!this.parts.has(next)) this.fetch(next);
      }
      await this.taken(part);

      // The machine starts here. It gets few turns until the copy is done, and nothing that it
      // sends arrives: the platform holds what an object sends until its writes are stored, and
      // the copy writes all the time. Leaving room for turns between the parts gave the guest
      // 13 runs in 10 s and made the copy half as long again (2026-12-02)
      if (part + 1 === manifest.startParts) this.start.resolve();
    }
    const stateBlocks = Math.ceil(manifest.stateBytes / BLOCK_SIZE);
    const hasState = Array.from({ length: stateBlocks }, (_, id) => store.has(Kind.state, id)).every(Boolean);
    if (this.blocksWritten !== manifest.blocks || stateBlocks === 0 || !hasState) {
      throw new Error(`The snapshot ${name} is not complete`);
    }
  }
}
