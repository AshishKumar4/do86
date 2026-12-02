// A disk, CD or floppy of the guest. Blocks come from the image the first time they are read
// and stay in the block store. What the guest writes goes to the store too, so the image is
// never modified and the disk persists with the machine.

import type { DiskBuffer } from "../../vendor/stratum/libv86.mjs";
import type { MediaSource } from "../shared/catalog";
import { MAX_READ_BYTES, type Media } from "./media";
import { BLOCK_SIZE, SYNC_BYTES, type BlockStore } from "./store";

/** Blocks read from the image on a miss. Grows while the guest reads one block after another. */
const READ_AHEAD_MIN = 4;
const READ_AHEAD_MAX = MAX_READ_BYTES / BLOCK_SIZE;

export class Disk implements DiskBuffer {
  onload: (() => void) | undefined = undefined;
  readBytes = 0;
  writtenBytes = 0;

  private readonly blockCount: number;
  private readonly fetches = new Map<number, Promise<void>>();
  private readAhead = READ_AHEAD_MIN;
  private nextSequentialBlock = -1;
  private busy = 0;
  private idle: Array<() => void> = [];
  private failed = false;
  /** Where a block that is written in part is put together. */
  private readonly scratch = new Uint8Array(BLOCK_SIZE);

  constructor(
    private readonly store: BlockStore,
    private readonly kind: number,
    private readonly source: MediaSource,
    readonly byteLength: number,
    private readonly media: Media,
    /** Called once when the image cannot be read. The device that asked gets no answer. */
    private readonly onFailure: (error: Error) => void,
    /**
     * While the store is filled from a snapshot: resolves when it has the blocks `first` to
     * `last` of this disk that the snapshot brings, which are the ones that the guest wrote.
     * Null when none of them is still to come.
     */
    private readonly coming: (first: number, last: number) => Promise<void> | null,
  ) {
    this.blockCount = Math.ceil(byteLength / BLOCK_SIZE);
  }

  load(): void {
    this.onload?.();
  }

  /** Resolves when no read or write is in progress. */
  drained(): Promise<void> {
    const { promise, resolve } = Promise.withResolvers<void>();
    if (this.busy === 0) resolve();
    else this.idle.push(resolve);
    return promise;
  }

  get(start: number, length: number, done: (data: Uint8Array) => void): void {
    this.readBytes += length;
    // The device copies the data into guest memory, which may page memory out to the store: it
    // gets its answer when the store has room
    const coming = this.comingIn(start, length);
    if (!coming && this.store.unsyncedBytes < SYNC_BYTES && this.isLocalRange(start, length)) {
      done(this.assemble(start, length));
      return;
    }
    this.busy++;
    void Promise.resolve(coming)
      .then(() => this.fetched(start, length))
      .then(() => this.roomInStore())
      .then(
        () => done(this.assemble(start, length)),
        // The guest never gets an answer: the machine stops
        (error: Error) => this.fail(error),
      )
      .finally(() => this.finish());
  }

  private comingIn(start: number, length: number): Promise<void> | null {
    return this.coming(Math.floor(start / BLOCK_SIZE), Math.floor((start + Math.max(length, 1) - 1) / BLOCK_SIZE));
  }

  /** Resolves when the store takes more writes. */
  private async roomInStore(): Promise<void> {
    if (this.store.unsyncedBytes >= SYNC_BYTES) await this.store.sync();
  }

  get_and_cache(start: number, length: number, done: (data: Uint8Array) => void): void {
    this.get(start, length, done);
  }

  get_from_cache(start: number, length: number): Uint8Array | undefined {
    return !this.comingIn(start, length) && this.isLocalRange(start, length) ? this.assemble(start, length) : undefined;
  }

  set(start: number, data: Uint8Array, done: () => void): void {
    this.writtenBytes += data.length;
    const first = Math.floor(start / BLOCK_SIZE);
    const last = Math.floor((start + data.length - 1) / BLOCK_SIZE);
    // A block that is written in part needs the rest of its content
    const partial = () =>
      [first, last].filter(
        (block) =>
          !this.isLocal(block) && (block * BLOCK_SIZE < start || (block + 1) * BLOCK_SIZE > start + data.length),
      );

    const coming = this.comingIn(start, data.length);
    if (!coming && partial().length === 0 && this.store.unsyncedBytes + data.length < SYNC_BYTES) {
      this.writeBlocks(start, data, first, last);
      done();
      return;
    }

    // The device hands over a view of guest memory; it is ours only until we return
    const copy = data.slice();
    this.busy++;
    void Promise.resolve(coming)
      .then(() => Promise.all(partial().map((block) => this.fetchAround(block))))
      .then(async () => {
        for (let block = first; block <= last; block++) {
          await this.roomInStore();
          this.writeBlocks(start, copy, block, block);
        }
      })
      .then(
        done,
        // Without the rest of a block, writing it would destroy what the image has there
        (error: Error) => this.fail(error),
      )
      .finally(() => this.finish());
  }

  /** Write the part of `data`, which starts at `start`, that lies in the blocks `first` to `last`. */
  private writeBlocks(start: number, data: Uint8Array, first: number, last: number): void {
    const scratch = this.scratch;
    for (let block = first; block <= last; block++) {
      const blockStart = block * BLOCK_SIZE;
      const from = Math.max(start, blockStart);
      const to = Math.min(start + data.length, blockStart + BLOCK_SIZE);
      const written = data.subarray(from - start, to - start);
      if (written.length === BLOCK_SIZE) {
        this.store.write(this.kind, block, written);
      } else {
        if (!this.store.read(this.kind, block, scratch)) scratch.fill(0);
        scratch.set(written, from - blockStart);
        this.store.write(this.kind, block, scratch);
      }
    }
  }

  get_buffer(done: (buffer: ArrayBuffer | undefined) => void): void {
    done(undefined);
  }

  get_state(): [] {
    return [];
  }

  set_state(): void {}

  /** A block is local if the store has it or the image has nothing to read for it. */
  private isLocal(block: number): boolean {
    return this.source.kind === "blank" || this.store.has(this.kind, block);
  }

  private isLocalRange(start: number, length: number): boolean {
    for (let block = Math.floor(start / BLOCK_SIZE); block * BLOCK_SIZE < start + length; block++) {
      if (!this.isLocal(block)) return false;
    }
    return true;
  }

  private assemble(start: number, length: number): Uint8Array<ArrayBuffer> {
    const data = new Uint8Array(length);
    for (let block = Math.floor(start / BLOCK_SIZE); block * BLOCK_SIZE < start + length; block++) {
      const blockStart = block * BLOCK_SIZE;
      const from = Math.max(start, blockStart);
      const to = Math.min(start + length, blockStart + BLOCK_SIZE);
      // A block that the store does not have reads as zeros, which `data` has there
      this.store.read(this.kind, block, data.subarray(from - start, to - start), from - blockStart);
    }
    return data;
  }

  /** Resolves when the blocks of a range are local. */
  private async fetched(start: number, length: number): Promise<void> {
    const fetches: Promise<void>[] = [];
    for (let block = Math.floor(start / BLOCK_SIZE); block * BLOCK_SIZE < start + length; block++) {
      if (!this.isLocal(block)) fetches.push(this.fetchAround(block));
    }
    await Promise.all(fetches);
  }

  private finish(): void {
    this.busy--;
    if (this.busy === 0) {
      for (const resolve of this.idle.splice(0)) resolve();
    }
  }

  private fail(error: Error): void {
    if (!this.failed) {
      this.failed = true;
      this.onFailure(error);
    }
  }

  /**
   * Read the block and the ones after it from the image into the store. `ahead`: where the guest
   * reads on from the last read, the part after this one is read too, before the guest asks.
   */
  private fetchAround(block: number, ahead = true): Promise<void> {
    // Blocks that are being read or that the guest has written are left alone
    const inFlight = this.fetches.get(block);
    if (inFlight) return inFlight;

    const unitBlocks = this.media.readUnit(this.source) / BLOCK_SIZE;
    let first = block;
    let count: number;

    let next = -1;
    if (unitBlocks >= 1) {
      // The image is read in parts of a fixed size
      first = block - (block % unitBlocks);
      count = unitBlocks;
      if (ahead && first === this.nextSequentialBlock && first + count < this.blockCount) next = first + count;
      this.nextSequentialBlock = first + count;
    } else {
      this.readAhead =
        block === this.nextSequentialBlock ? Math.min(this.readAhead * 2, READ_AHEAD_MAX) : READ_AHEAD_MIN;
      count = this.readAhead;
      this.nextSequentialBlock = block + count;
    }
    count = Math.min(count, this.blockCount - first);

    if (unitBlocks < 1) {
      for (let i = 1; i < count; i++) {
        if (this.fetches.has(first + i) || this.store.has(this.kind, first + i)) {
          count = i;
          break;
        }
      }
    }

    const length = unitBlocks >= 1 ? count * BLOCK_SIZE : Math.min(count * BLOCK_SIZE, this.byteLength - first * BLOCK_SIZE);
    const fetch = this.media
      .read(this.source, first * BLOCK_SIZE, unitBlocks >= 1 ? unitBlocks * BLOCK_SIZE : length)
      .then(async (data) => {
        const padded = new Uint8Array(BLOCK_SIZE);
        for (let i = 0; i < count; i++) {
          await this.roomInStore();
          // The guest may have written a whole block while the image was read
          if (this.store.has(this.kind, first + i)) continue;
          const bytes = data.subarray(i * BLOCK_SIZE, (i + 1) * BLOCK_SIZE);
          if (bytes.length === BLOCK_SIZE) {
            this.store.writeBase(this.kind, first + i, bytes);
          } else {
            padded.fill(0);
            padded.set(bytes);
            this.store.writeBase(this.kind, first + i, padded);
          }
        }
      })
      .finally(() => {
        for (let i = 0; i < count; i++) this.fetches.delete(first + i);
      });

    for (let i = 0; i < count; i++) this.fetches.set(first + i, fetch);
    if (next >= 0 && !this.isLocal(next)) {
      // The disk is busy until the part is in the store: nothing else may take the store over
      // before. A part that cannot be read fails the read that needs it, not this one
      this.busy++;
      void this.fetchAround(next, false)
        .catch(() => {})
        .finally(() => this.finish());
    }
    return fetch;
  }
}
