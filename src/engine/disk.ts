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
  private failure: Error | null = null;

  constructor(
    private readonly store: BlockStore,
    private readonly kind: number,
    private readonly source: MediaSource,
    readonly byteLength: number,
    private readonly media: Media,
    /** Called when the image cannot be read. The guest gets zeros. */
    private readonly onFailure: (error: Error) => void,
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
    const data = this.get_from_cache(start, length);
    if (data) {
      done(data);
    } else {
      this.afterFetch(start, length, () => done(this.assemble(start, length)));
    }
  }

  get_and_cache(start: number, length: number, done: (data: Uint8Array) => void): void {
    this.get(start, length, done);
  }

  get_from_cache(start: number, length: number): Uint8Array | undefined {
    for (let block = Math.floor(start / BLOCK_SIZE); block * BLOCK_SIZE < start + length; block++) {
      if (!this.isLocal(block)) return undefined;
    }
    return this.assemble(start, length);
  }

  set(start: number, data: Uint8Array, done: () => void): void {
    this.writtenBytes += data.length;
    const first = Math.floor(start / BLOCK_SIZE);
    const last = Math.floor((start + data.length - 1) / BLOCK_SIZE);
    // A block that is written in part needs the rest of its content
    const partial = [first, last].filter(
      (block) =>
        !this.isLocal(block) && (block * BLOCK_SIZE < start || (block + 1) * BLOCK_SIZE > start + data.length),
    );

    const write = () => {
      const scratch = new Uint8Array(BLOCK_SIZE);
      for (let block = first; block <= last; block++) {
        const blockStart = block * BLOCK_SIZE;
        const from = Math.max(start, blockStart);
        const to = Math.min(start + data.length, blockStart + BLOCK_SIZE);
        if (to - from < BLOCK_SIZE && !this.store.read(this.kind, block, scratch)) scratch.fill(0);
        scratch.set(data.subarray(from - start, to - start), from - blockStart);
        this.store.write(this.kind, block, scratch);
      }
      if (this.store.unsyncedBytes < SYNC_BYTES) {
        done();
      } else {
        // The guest gets its answer when the storage has caught up
        this.busy++;
        void this.store.sync().then(() => {
          done();
          this.finish();
        });
      }
    };

    if (partial.length === 0) {
      write();
    } else {
      // The device hands over a view of guest memory; it is ours only until we return
      data = data.slice();
      this.busy++;
      Promise.all(partial.map((block) => this.fetchAround(block)))
        .catch((error: Error) => this.fail(error))
        .then(() => {
          write();
          this.finish();
        });
    }
  }

  get_buffer(done: (buffer: ArrayBuffer | undefined) => void): void {
    done(undefined);
  }

  get_state(): undefined {
    return undefined;
  }

  set_state(): void {}

  /** A block is local if the store has it or the image has nothing to read for it. */
  private isLocal(block: number): boolean {
    return this.source.kind === "blank" || this.failure !== null || this.store.has(this.kind, block);
  }

  private assemble(start: number, length: number): Uint8Array<ArrayBuffer> {
    const data = new Uint8Array(length);
    const scratch = new Uint8Array(BLOCK_SIZE);
    for (let block = Math.floor(start / BLOCK_SIZE); block * BLOCK_SIZE < start + length; block++) {
      const blockStart = block * BLOCK_SIZE;
      const from = Math.max(start, blockStart);
      const to = Math.min(start + length, blockStart + BLOCK_SIZE);
      if (!this.store.read(this.kind, block, scratch)) scratch.fill(0);
      data.set(scratch.subarray(from - blockStart, to - blockStart), from - start);
    }
    return data;
  }

  private afterFetch(start: number, length: number, then: () => void): void {
    const fetches: Promise<void>[] = [];
    for (let block = Math.floor(start / BLOCK_SIZE); block * BLOCK_SIZE < start + length; block++) {
      if (!this.isLocal(block)) fetches.push(this.fetchAround(block));
    }
    this.busy++;
    Promise.all(fetches)
      .catch((error: Error) => this.fail(error))
      .then(() => {
        then();
        this.finish();
      });
  }

  private finish(): void {
    this.busy--;
    if (this.busy === 0) {
      for (const resolve of this.idle.splice(0)) resolve();
    }
  }

  private fail(error: Error): void {
    if (!this.failure) {
      this.failure = error;
      this.onFailure(error);
    }
  }

  /** Read the block and the ones after it from the image into the store. */
  private fetchAround(block: number): Promise<void> {
    // Blocks that are being read or that the guest has written are left alone
    const inFlight = this.fetches.get(block);
    if (inFlight) return inFlight;

    const unitBlocks = this.media.readUnit(this.source) / BLOCK_SIZE;
    let first = block;
    let count: number;

    if (unitBlocks >= 1) {
      // The image is read in parts of a fixed size
      first = block - (block % unitBlocks);
      count = unitBlocks;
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
          if (this.store.unsyncedBytes >= SYNC_BYTES) await this.store.sync();
          // The guest may have written a whole block while the image was read
          if (this.store.has(this.kind, first + i)) continue;
          const bytes = data.subarray(i * BLOCK_SIZE, (i + 1) * BLOCK_SIZE);
          if (bytes.length === BLOCK_SIZE) {
            this.store.write(this.kind, first + i, bytes);
          } else {
            padded.fill(0);
            padded.set(bytes);
            this.store.write(this.kind, first + i, padded);
          }
        }
      })
      .finally(() => {
        for (let i = 0; i < count; i++) this.fetches.delete(first + i);
      });

    for (let i = 0; i < count; i++) this.fetches.set(first + i, fetch);
    return fetch;
  }
}
