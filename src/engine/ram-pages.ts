// Guest RAM in the block store.
//
// The emulator keeps single pages of 4 KiB in its pool and gives the others to its host (Stratum
// src/rust/cpu/ram.rs). A row of the store holds the pages of 64 KiB of guest memory that have
// content, a group. That is a sixteenth of the rows of a row per page, to write and to pay for,
// and no bytes for the pages that the guest never used.

import type { SnapshotCopy } from "./snapshot";
import { BLOCK_SIZE, Kind, SYNC_BYTES, isZero, type BlockStore } from "./store";

export const PAGE_SIZE = 4096;
const GROUP_PAGES = BLOCK_SIZE / PAGE_SIZE;
/** A row starts with one bit for each page of the group: the page follows, or it is all zeros. */
const MASK_BYTES = 2;
/**
 * Groups that are kept at hand, 64 KiB each. A guest uses pages near each other one after
 * another, and a page that is stored changes its row once when the group leaves here, not once
 * for every page. While the storage takes no more writes (SYNC_BYTES), groups that changed stay
 * beyond this number until `drain`, up to GROUPS_AT_MOST.
 */
const GROUPS_AT_HAND = 64;
/**
 * At this many, a group is written although the storage is behind. A device that copies a
 * megabyte into guest memory outside a turn makes the emulator give up as many pages at once,
 * and nothing drains in between: memory is the harder limit of the two.
 */
const GROUPS_AT_MOST = 2 * GROUPS_AT_HAND;

/** A row as `RamPages` writes it: nothing, or the mask and exactly the pages that it names. */
export function isGroupRow(row: Uint8Array): boolean {
  if (row.length === 0) return true;
  if (row.length < MASK_BYTES) return false;
  return row.length === MASK_BYTES + pagesIn(maskOf(row)) * PAGE_SIZE;
}

function maskOf(row: Uint8Array): number {
  return new DataView(row.buffer, row.byteOffset, row.byteLength).getUint16(0, true);
}

function pagesIn(mask: number): number {
  let count = 0;
  for (let index = 0; index < GROUP_PAGES; index++) count += (mask >> index) & 1;
  return count;
}

interface Group {
  /** Which pages have content. */
  mask: number;
  /** All pages of the group, each at its place. */
  pages: Uint8Array;
  /** The row in the store is older than this. */
  changed: boolean;
}

export class RamPages {
  /** In the order of their last use, the oldest first. */
  private readonly atHand = new Map<number, Group>();
  private readonly spare: Uint8Array[] = [];

  /** The copy of a snapshot that still fills the store: it may bring a group that the store does not have yet. */
  filling: SnapshotCopy | null = null;

  constructor(private readonly blocks: BlockStore) {}

  /** The store does not know yet what the page holds. */
  pending(page: number): boolean {
    return this.filling?.pending(Kind.ram, Math.floor(page / GROUP_PAGES)) ?? false;
  }

  /** Resolves when the store knows the page. */
  wait(page: number): Promise<void> {
    return this.filling?.block(Kind.ram, Math.floor(page / GROUP_PAGES)) ?? Promise.resolve();
  }

  /** Fill `into` with a page. Returns false if the store has nothing for it: it is all zeros. */
  load(page: number, into: Uint8Array): boolean {
    const id = Math.floor(page / GROUP_PAGES);
    if (!this.atHand.has(id) && !this.blocks.has(Kind.ram, id)) return false;
    const group = this.group(id);
    const index = page % GROUP_PAGES;
    if ((group.mask & (1 << index)) === 0) return false;
    into.set(group.pages.subarray(index * PAGE_SIZE, (index + 1) * PAGE_SIZE));
    return true;
  }

  /** Keep a page. `bytes` is the caller's and is not kept. */
  store(page: number, bytes: Uint8Array): void {
    const group = this.group(Math.floor(page / GROUP_PAGES));
    const index = page % GROUP_PAGES;
    group.pages.set(bytes, index * PAGE_SIZE);
    group.mask = isZero(bytes) ? group.mask & ~(1 << index) : group.mask | (1 << index);
    group.changed = true;
  }

  /** More groups are at hand than are kept there: the storage took no more writes. */
  get overfull(): boolean {
    return this.atHand.size > GROUPS_AT_HAND;
  }

  /** Write the groups that are too many, and wait for the storage where it has to take them first. */
  async drain(): Promise<void> {
    while (this.atHand.size > GROUPS_AT_HAND) {
      if (this.blocks.unsyncedBytes >= SYNC_BYTES) await this.blocks.sync();
      for (const [id, group] of this.atHand) {
        this.write(id, group);
        this.release(id, group);
        break;
      }
    }
  }

  /** Write every row that changed. A checkpoint has all of the memory only after this. */
  async flush(): Promise<void> {
    for (const [id, group] of this.atHand) {
      if (group.changed && this.blocks.unsyncedBytes >= SYNC_BYTES) await this.blocks.sync();
      this.write(id, group);
    }
  }

  /** The store has changed underneath: a rollback, or the memory of the machine was discarded. */
  forget(): void {
    this.atHand.clear();
  }

  /**
   * The pages that may have content. Some of them have none; `load` says so. Reading every row
   * to know it exactly would take longer than the few calls for those pages.
   */
  *storedPages(): IterableIterator<number> {
    for (const id of this.blocks.ids(Kind.ram)) {
      for (let index = 0; index < GROUP_PAGES; index++) yield id * GROUP_PAGES + index;
    }
  }

  private group(id: number): Group {
    let group = this.atHand.get(id);
    if (group) {
      // The newest is at the end
      this.atHand.delete(id);
      this.atHand.set(id, group);
      return group;
    }
    if (this.atHand.size >= GROUPS_AT_HAND) this.makeRoom();

    const pages = this.spare.pop() ?? new Uint8Array(BLOCK_SIZE);
    group = { mask: 0, pages, changed: false };
    if (this.blocks.has(Kind.ram, id)) {
      const row = this.blocks.stored(Kind.ram, id);
      if (!isGroupRow(row)) throw new Error(`The stored memory of the machine is damaged (group ${id})`);
      // A group of zeros is stored without bytes
      group.mask = row.length === 0 ? 0 : maskOf(row);
      let at = MASK_BYTES;
      for (let index = 0; index < GROUP_PAGES; index++) {
        const place = pages.subarray(index * PAGE_SIZE, (index + 1) * PAGE_SIZE);
        if ((group.mask & (1 << index)) === 0) {
          place.fill(0);
        } else {
          place.set(row.subarray(at, at + PAGE_SIZE));
          at += PAGE_SIZE;
        }
      }
    } else {
      pages.fill(0);
    }
    this.atHand.set(id, group);
    return group;
  }

  /**
   * Let the group go that was used longest ago. One that changed is written first; if the
   * storage takes no more writes now, the oldest that did not change goes instead, and if all
   * have changed, they stay until `drain`.
   */
  private makeRoom(): void {
    const full = this.blocks.unsyncedBytes >= SYNC_BYTES && this.atHand.size < GROUPS_AT_MOST;
    for (const [id, group] of this.atHand) {
      if (group.changed && full) continue;
      this.write(id, group);
      this.release(id, group);
      return;
    }
  }

  private release(id: number, group: Group): void {
    this.atHand.delete(id);
    // One buffer is enough to load the next group into
    if (this.spare.length === 0) this.spare.push(group.pages);
  }

  private write(id: number, group: Group): void {
    if (!group.changed) return;
    group.changed = false;
    const row = new Uint8Array(MASK_BYTES + pagesIn(group.mask) * PAGE_SIZE);
    new DataView(row.buffer).setUint16(0, group.mask, true);
    let at = MASK_BYTES;
    for (let index = 0; index < GROUP_PAGES; index++) {
      if ((group.mask & (1 << index)) === 0) continue;
      row.set(group.pages.subarray(index * PAGE_SIZE, (index + 1) * PAGE_SIZE), at);
      at += PAGE_SIZE;
    }
    this.blocks.write(Kind.ram, id, row);
  }
}
