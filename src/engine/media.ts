// Reading the images that machines boot from: objects of the images bucket (through the
// worker that loaded this engine), HTTP servers, and the split images of the v86 image host.

import type { MediaSource } from "../shared/catalog";

/** The binding to the bucket of images, implemented by the worker (src/worker/images.ts). */
export interface ImageBucket {
  size(key: string): Promise<number>;
  read(key: string, offset: number, length: number): Promise<ArrayBuffer>;
}

export type Decompress = (decompressedSize: number, compressed: Uint8Array) => ArrayBuffer;

/** The largest piece of an image that is read in one request. */
export const MAX_READ_BYTES = 4 * 1024 * 1024;

export class Media {
  /** Set once the emulator is loaded; split images may be zstd-compressed. */
  decompress: Decompress | null = null;
  fetchedBytes = 0;

  constructor(private readonly bucket: ImageBucket) {}

  async size(source: MediaSource): Promise<number> {
    switch (source.kind) {
      case "bucket":
        return this.bucket.size(source.key);
      case "url": {
        const response = await fetch(source.url, { headers: { Range: "bytes=0-0" } });
        await response.body?.cancel();
        const total = response.headers.get("Content-Range")?.split("/")[1];
        if (response.status !== 206 || total === undefined || !/^\d+$/.test(total)) {
          throw new Error(`${source.url} does not answer range requests (status ${response.status})`);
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
    const step = source.kind === "parts" ? source.partSize : MAX_READ_BYTES;
    const image = new Uint8Array(size);
    for (let offset = 0; offset < size; offset += step) {
      const piece = await this.read(source, offset, source.kind === "parts" ? step : Math.min(step, size - offset));
      image.set(piece.subarray(0, size - offset), offset);
    }
    return image.buffer;
  }

  /** `length` bytes at `offset`. Past the end of the image the result is shorter. */
  async read(source: MediaSource, offset: number, length: number): Promise<Uint8Array> {
    const data = await this.fetch(source, offset, length);
    this.fetchedBytes += data.length;
    return data;
  }

  private async fetch(source: MediaSource, offset: number, length: number): Promise<Uint8Array> {
    switch (source.kind) {
      case "bucket":
        return new Uint8Array(await this.bucket.read(source.key, offset, length));
      case "url": {
        const response = await fetch(source.url, { headers: { Range: `bytes=${offset}-${offset + length - 1}` } });
        if (response.status !== 206) {
          await response.body?.cancel();
          throw new Error(`${source.url}: status ${response.status} for a range request`);
        }
        return new Uint8Array(await response.arrayBuffer());
      }
      case "parts": {
        if (offset % source.partSize !== 0 || length !== source.partSize) {
          throw new Error("A split image is read one part at a time");
        }
        const url = `${source.base}${offset}-${offset + source.partSize}${source.extension}`;
        const response = await fetch(url);
        if (!response.ok) {
          await response.body?.cancel();
          throw new Error(`${url}: status ${response.status}`);
        }
        const part = new Uint8Array(await response.arrayBuffer());
        if (!source.extension.endsWith(".zst")) return part;
        if (!this.decompress) throw new Error("A compressed image was read before the emulator was loaded");
        return new Uint8Array(this.decompress(source.partSize, part));
      }
      case "blank":
        return new Uint8Array(length);
    }
  }
}
