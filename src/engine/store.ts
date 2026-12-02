// Everything a machine keeps between runs: guest RAM, video memory, device state and disks, as
// blocks of 64 KiB in the SQLite database of the Durable Object. (A block of guest RAM is the
// pages of 64 KiB that have content, see ram-pages.ts.)
//
// A checkpoint is a set of blocks that belong together. Blocks are written at any time, but
// they only count once their epoch is committed, which is one small write. Each block has two
// rows; a write goes to the row that does not hold the last committed version. After a crash
// the machine is back at its last checkpoint, with RAM, devices and disks from the same moment.

export const BLOCK_SIZE = 65536;

/**
 * Writes wait in memory until the storage has taken them. Whoever has written this much waits
 * for `sync` before it writes more. A wait takes 40 to 400 ms whatever was written, so a machine
 * waits seldom: with a wait after every MiB, a checkpoint of a few MiB held the guest for a
 * second. What bounds this is the memory of a running engine (measured 2026-12-02: an engine
 * without a machine wrote 128 MiB between two waits).
 */
export const SYNC_BYTES = 8 * 1024 * 1024;
/**
 * A wait for the storage or for the bucket that takes this long is noted with the machine
 * (console.warn, see src/worker/engine-log.ts). Now and then a machine stood still for a minute
 * or more while it copied its snapshot, and nothing said where.
 */
export const SLOW_MS = 5_000;

/** What a block holds. Disks follow from DISK. */
export const Kind = { ram: 0, video: 1, state: 2, disk: 8 } as const;

const SLOTS = 2;
const IDS_PER_KIND = 2 ** 32;

interface Epochs {
  /** Blocks of epochs up to this one are part of the last checkpoint. */
  committed: number;
  /** The epoch that writes carry now. */
  current: number;
}

/** The newest version of a block: epoch and row. */
interface Version {
  epoch: number;
  slot: number;
}

export class BlockStore {
  /** Bytes written since the last sync. */
  unsyncedBytes = 0;
  /**
   * Of a copy that fills the store beside a machine (writeCopied), counted apart: the machine
   * waits for the storage by what it wrote itself, and the copy by what it wrote.
   */
  unsyncedCopiedBytes = 0;

  private readonly versions = new Map<number, Version>();
  private readonly epochs: Epochs;
  private readonly sql: SqlStorage;
  private readonly kv: SyncKvStorage;

  constructor(private readonly storage: DurableObjectStorage) {
    const { sql, kv } = storage;
    this.sql = sql;
    this.kv = kv;
    sql.exec("CREATE TABLE IF NOT EXISTS blocks (key INTEGER PRIMARY KEY, epoch INTEGER NOT NULL, data BLOB NOT NULL)");

    const stored = kv.get<Epochs>("epochs") ?? { committed: 0, current: 0 };
    this.epochs = { committed: stored.committed, current: stored.current + 1 };
    kv.put("epochs", this.epochs);
    // Whatever the last run wrote after its last checkpoint is not part of any checkpoint
    this.rollback();
  }

  /** Forget everything that was written since the last checkpoint. */
  rollback(): void {
    this.sql.exec("DELETE FROM blocks WHERE epoch > ?", this.epochs.committed);
    this.versions.clear();
    for (const row of this.sql.exec<{ key: number; epoch: number }>("SELECT key, epoch FROM blocks")) {
      const block = Math.floor(row.key / SLOTS);
      const known = this.versions.get(block);
      if (!known || known.epoch < row.epoch) {
        this.versions.set(block, { epoch: row.epoch, slot: row.key % SLOTS });
      }
    }
  }

  has(kind: number, id: number): boolean {
    return this.versions.has(kind * IDS_PER_KIND + id);
  }

  /** The ids of all blocks of a kind. */
  *ids(kind: number): IterableIterator<number> {
    for (const block of this.versions.keys()) {
      if (Math.floor(block / IDS_PER_KIND) === kind) yield block % IDS_PER_KIND;
    }
  }

  /** All blocks. `fromImage`: the block was kept with writeBase and belongs to no checkpoint. */
  *blocks(): IterableIterator<{ kind: number; id: number; fromImage: boolean }> {
    for (const [block, version] of this.versions) {
      yield { kind: Math.floor(block / IDS_PER_KIND), id: block % IDS_PER_KIND, fromImage: version.epoch === 0 };
    }
  }

  /** A block as it is stored: without bytes if it is all zeros. */
  stored(kind: number, id: number): Uint8Array {
    const block = kind * IDS_PER_KIND + id;
    const version = this.versions.get(block);
    if (!version) throw new Error(`There is no block ${kind}/${id}`);
    const { data } = this.sql
      .exec<{ data: ArrayBuffer }>("SELECT data FROM blocks WHERE key = ?", block * SLOTS + version.slot)
      .one();
    return new Uint8Array(data);
  }

  /** Fill `into` with the block, from `offset` in it on. Returns false if there is none. */
  read(kind: number, id: number, into: Uint8Array, offset = 0): boolean {
    const block = kind * IDS_PER_KIND + id;
    const version = this.versions.get(block);
    if (!version) return false;

    const { data } = this.sql
      .exec<{ data: ArrayBuffer }>("SELECT data FROM blocks WHERE key = ?", block * SLOTS + version.slot)
      .one();
    // A block of zeros is stored without bytes, and the last block of the device state is short
    const from = Math.min(offset, data.byteLength);
    const stored = Math.min(into.length, data.byteLength - from);
    into.set(new Uint8Array(data, from, stored));
    into.fill(0, stored);
    return true;
  }

  /**
   * Blocks are BLOCK_SIZE long, except that the last block of something may be shorter, a
   * block of zeros may come without bytes, and a block of guest RAM has its own form.
   */
  write(kind: number, id: number, bytes: Uint8Array): void {
    const block = kind * IDS_PER_KIND + id;
    const version = this.versions.get(block);
    const { current } = this.epochs;
    // The row of the last committed version stays as it is until this epoch is committed
    const slot = version === undefined ? 0 : version.epoch === current ? version.slot : 1 - version.slot;

    this.put(block, { epoch: current, slot }, bytes);
    this.unsyncedBytes += bytes.length;
  }

  /** `write` for a copy that fills the store: counted in `unsyncedCopiedBytes`. */
  writeCopied(kind: number, id: number, bytes: Uint8Array): void {
    const before = this.unsyncedBytes;
    this.write(kind, id, bytes);
    this.unsyncedBytes = before;
    this.unsyncedCopiedBytes += bytes.length;
  }

  private put(block: number, version: Version, bytes: Uint8Array): void {
    this.sql.exec(
      "INSERT OR REPLACE INTO blocks (key, epoch, data) VALUES (?, ?, ?)",
      block * SLOTS + version.slot,
      version.epoch,
      isZero(bytes) ? new Uint8Array(0) : bytes,
    );
    this.versions.set(block, version);
  }

  /**
   * Keep a block of an image, which never changes: it belongs to no checkpoint and outlives all
   * of them. A block that exists stays as it is.
   */
  writeBase(kind: number, id: number, bytes: Uint8Array): void {
    const block = kind * IDS_PER_KIND + id;
    if (this.versions.has(block)) return;
    this.put(block, { epoch: 0, slot: 0 }, bytes);
    this.unsyncedBytes += bytes.length;
  }

  /** Resolves when everything written so far is durable. */
  async sync(): Promise<void> {
    const bytes = this.unsyncedBytes + this.unsyncedCopiedBytes;
    this.unsyncedBytes = 0;
    this.unsyncedCopiedBytes = 0;
    const askedAt = performance.now();
    await this.storage.sync();
    const ms = performance.now() - askedAt;
    if (ms >= SLOW_MS) console.warn(`the storage took ${Math.round(ms)} ms to take ${bytes} bytes`);
  }

  /** Forget the record of a checkpoint and all blocks of the kinds that only make sense with it. */
  discard(name: string, kinds: number[]): void {
    for (const kind of kinds) {
      const firstKey = kind * IDS_PER_KIND * SLOTS;
      this.sql.exec("DELETE FROM blocks WHERE key >= ? AND key < ?", firstKey, firstKey + IDS_PER_KIND * SLOTS);
      for (const id of [...this.ids(kind)]) this.versions.delete(kind * IDS_PER_KIND + id);
    }
    this.kv.delete(name);
  }

  /**
   * Make everything written so far the checkpoint, together with `record`. The caller waits for
   * `sync` before it relies on it.
   */
  commit<T>(name: string, record: T): void {
    this.epochs.committed = this.epochs.current;
    this.epochs.current++;
    this.kv.put(name, record);
    this.kv.put("epochs", this.epochs);
  }

  record<T>(name: string): T | undefined {
    return this.kv.get<T>(name);
  }
}

export function isZero(bytes: Uint8Array): boolean {
  if (bytes.byteOffset % 8 === 0 && bytes.length % 8 === 0) {
    const words = new BigUint64Array(bytes.buffer, bytes.byteOffset, bytes.length / 8);
    for (let i = 0; i < words.length; i++) {
      if (words[i] !== 0n) return false;
    }
    return true;
  }
  return bytes.every((byte) => byte === 0);
}
