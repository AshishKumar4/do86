// Reading the images that machines boot from: objects of the images bucket (through the
// worker that loaded this engine), HTTP servers, and the split images of the v86 image host.

import type { MediaSource } from "../shared/catalog";

/** The binding to the bucket of images, implemented by the worker (src/worker/images.ts). */
export interface ImageBucket {
  size(key: string): Promise<number>;
  read(key: string, offset: number, length: number): Promise<ArrayBuffer>;
}

export type Decompress = (decompressedSize: number, compressed: Uint8Array) => ArrayBuffer;

/**
 * Requests for a piece of an image by URL do not use Cloudflare's cache. For two images of more
 * than 1 GB, a range request from the engine got the whole image (status 200), where the same
 * request from outside Cloudflare got the range (measured 2026-11-30).
 */
const PAST_THE_CACHE: RequestInit = { cache: "no-store" };

/**
 * A read that fails is tried again this many times in all, after 0.3, 0.6 and 1.2 s. The bucket
 * and the image hosts fail now and then: one "We encountered an internal error. Please try
 * again. (10001)" of R2 ended a machine in the middle of its boot (2026-12-01).
 */
const READ_ATTEMPTS = 4;
const RETRY_MS = 300;

/** An answer that asking again does not change. */
class Refused extends Error {}

export async function retried<T>(read: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await read();
    } catch (error) {
      if (error instanceof Refused || attempt === READ_ATTEMPTS) throw error;
      await scheduler.wait(RETRY_MS * 2 ** (attempt - 1));
    }
  }
}

/** A status that says the server could not answer now. */
const mayRecover = (status: number) => status === 429 || status >= 500;

/** The largest piece of an image that is read in one request. */
export const MAX_READ_BYTES = 4 * 1024 * 1024;
/** The largest image that is loaded into memory as a whole: a kernel or its initial ramdisk. */
const MAX_LOADED_BYTES = 64 * 1024 * 1024;

export class Media {
  /** Set once the emulator is loaded; split images may be zstd-compressed. */
  decompress: Decompress | null = null;
  fetchedBytes = 0;

  private readonly sizes = new Map<MediaSource, Promise<number>>();

  constructor(private readonly bucket: ImageBucket) {}

  /** The size of an image in bytes. Asked once. */
  size(source: MediaSource): Promise<number> {
    let size = this.sizes.get(source);
    if (!size) this.sizes.set(source, (size = retried(() => this.askSize(source))));
    return size;
  }

  private async askSize(source: MediaSource): Promise<number> {
    switch (source.kind) {
      case "bucket":
        return this.bucket.size(source.key);
      case "url": {
        const response = await fetch(source.url, { ...PAST_THE_CACHE, headers: { Range: "bytes=0-0" } });
        await response.body?.cancel();
        const total = response.headers.get("Content-Range")?.split("/")[1];
        if (response.status !== 206 || total === undefined || !/^\d+$/.test(total)) {
          const message = `${source.url} does not answer range requests (status ${response.status})`;
          throw mayRecover(response.status) ? new Error(message) : new Refused(message);
        }
        return Number(total);
      }
      case "parts":
      case "blank":
        return source.size;
    }
  }

  /**
   * How reads of this source have to be aligned: a split image is read in whole parts, anything
   * else in any piece.
   */
  readUnit(source: MediaSource): number {
    return source.kind === "parts" ? source.partSize : 1;
  }

  /** A whole image, for a kernel or anything else that is loaded into memory at once. */
  async readAll(source: MediaSource): Promise<ArrayBuffer> {
    const size = await this.size(source);
    if (size > MAX_LOADED_BYTES) throw new Error(`A kernel or ramdisk of ${size} bytes is too large`);
    const step = source.kind === "parts" ? source.partSize : MAX_READ_BYTES;
    const image = new Uint8Array(size);
    for (let offset = 0; offset < size; offset += step) {
      const piece = await this.read(source, offset, source.kind === "parts" ? step : Math.min(step, size - offset));
      image.set(piece.subarray(0, size - offset), offset);
    }
    return image.buffer;
  }

  /**
   * `length` bytes at `offset`; fewer only where the image ends. A source that answers with
   * anything else is an error: its bytes would be kept as the content of the image.
   */
  async read(source: MediaSource, offset: number, length: number): Promise<Uint8Array> {
    const data = await retried(() => this.fetch(source, offset, length));
    const expected = Math.min(length, Math.max(0, (await this.size(source)) - offset));
    if (data.length !== expected) {
      throw new Error(`Read ${data.length} bytes of an image at ${offset} where ${expected} were expected`);
    }
    this.fetchedBytes += data.length;
    return data;
  }

  private async fetch(source: MediaSource, offset: number, length: number): Promise<Uint8Array> {
    switch (source.kind) {
      case "bucket":
        return new Uint8Array(await this.bucket.read(source.key, offset, length));
      case "url": {
        const response = await fetch(source.url, { ...PAST_THE_CACHE, headers: { Range: `bytes=${offset}-${offset + length - 1}` } });
        const range = response.headers.get("Content-Range") ?? "";
        if (response.status !== 206 || !range.startsWith(`bytes ${offset}-`)) {
          await response.body?.cancel();
          const message = `${source.url}: status ${response.status}, range "${range}" for bytes from ${offset}`;
          throw mayRecover(response.status) ? new Error(message) : new Refused(message);
        }
        return new Uint8Array(await response.arrayBuffer());
      }
      case "parts": {
        if (offset % source.partSize !== 0 || length !== source.partSize) {
          throw new Refused("A split image is read one part at a time");
        }
        const url = `${source.base}${offset}-${offset + source.partSize}${source.extension}`;
        const response = await fetch(url);
        if (!response.ok) {
          await response.body?.cancel();
          throw mayRecover(response.status) ? new Error(`${url}: status ${response.status}`) : new Refused(`${url}: status ${response.status}`);
        }
        let part = new Uint8Array(await response.arrayBuffer());
        if (source.extension.endsWith(".zst")) {
          if (!this.decompress) throw new Error("A compressed image was read before the emulator was loaded");
          part = new Uint8Array(this.decompress(source.partSize, part));
        }
        // The last part is as long as the others, whatever the size of the image
        return part.subarray(0, Math.max(0, source.size - offset));
      }
      case "blank":
        return new Uint8Array(length);
    }
  }
}
