// What a machine may read from the bucket: the images. The engine of a machine gets this as
// its IMAGES binding (src/engine/media.ts).

import { WorkerEntrypoint } from "cloudflare:workers";
import type { ImageBucket } from "../engine/media";
import type { Env } from "./env";

const PREFIX = "images/";

export class Images extends WorkerEntrypoint<Env> implements ImageBucket {
  async size(key: string): Promise<number> {
    const object = key.startsWith(PREFIX) ? await this.env.BUCKET.head(key) : null;
    if (!object) throw new Error(`There is no image ${key}`);
    return object.size;
  }

  async read(key: string, offset: number, length: number): Promise<ArrayBuffer> {
    const object = key.startsWith(PREFIX) ? await this.env.BUCKET.get(key, { range: { offset, length } }) : null;
    if (!object) throw new Error(`There is no image ${key}`);
    return object.arrayBuffer();
  }
}
