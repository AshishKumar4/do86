// What a machine may read from the bucket: the images. The engine of a machine gets this as
// its IMAGES binding (src/engine/media.ts).

import { WorkerEntrypoint } from "cloudflare:workers";
import { z } from "zod";
import type { ImageBucket } from "../engine/media";
import type { SnapshotBucket, SnapshotManifest } from "../engine/snapshot";
import type { Env } from "./env";
import { retried } from "../shared/retry";
import { readUnchanging, type Reader } from "./unchanging";

const PREFIX = "images/";
const SNAPSHOT_NAME = /^[a-z0-9][a-z0-9-]{0,62}$/;
const REVISION = /^[0-9a-f-]{36}$/;

const manifestSchema: z.ZodType<SnapshotManifest> = z.object({
  revision: z.string().regex(REVISION),
  spec: z.string(),
  stateBytes: z.int().positive(),
  format: z.int().positive(),
  clockMs: z.number().nonnegative(),
  parts: z.int().positive(),
  blocks: z.int().positive(),
  bytes: z.int().nonnegative(),
  // A manifest without it is of a snapshot that had to be copied whole: it is not used
  startParts: z.int().positive(),
});

/** Where the manifest of a snapshot is. Snapshots are per format (see `snapshotFormat` of the engine's manifest). */
function snapshotManifestKey(format: string, name: string): string {
  if (!SNAPSHOT_NAME.test(name)) throw new Error(`Not a snapshot name: ${name}`);
  return `snapshots/${format}/${name}/manifest.json`;
}

function snapshotPartKey(format: string, name: string, revision: string, index: number): string {
  if (!SNAPSHOT_NAME.test(name) || !REVISION.test(revision)) throw new Error(`Not a snapshot: ${name}/${revision}`);
  return `snapshots/${format}/${name}/${revision}/${index}.part`;
}

/** The manifest of the snapshot that was published last, or null if there is none that reads as one. */
export async function readSnapshotManifest(bucket: R2Bucket, format: string, name: string): Promise<SnapshotManifest | null> {
  const manifest = await retried(async () => {
    const object = await bucket.get(snapshotManifestKey(format, name));
    return object ? manifestSchema.safeParse(await object.json().catch(() => null)) : null;
  });
  return manifest?.success ? manifest.data : null;
}

/**
 * `snapshotFormat`: the format of the snapshots that this binding reads and writes. `machine`:
 * the machine that reads through it, which keeps the notes about slow reads.
 */
export class Images extends WorkerEntrypoint<Env, { snapshotFormat: string; machine: string }> implements ImageBucket, SnapshotBucket {
  private readonly reader: Reader = {
    later: (work) => this.ctx.waitUntil(work),
    note: (text) => this.ctx.waitUntil(this.env.MACHINES.getByName(this.ctx.props.machine).note([text])),
  };

  snapshotManifest(name: string): Promise<SnapshotManifest | null> {
    return readSnapshotManifest(this.env.BUCKET, this.ctx.props.snapshotFormat, name);
  }

  async snapshotPart(name: string, revision: string, index: number): Promise<ArrayBuffer> {
    const key = snapshotPartKey(this.ctx.props.snapshotFormat, name, revision, index);
    const part = await readUnchanging(this.env.BUCKET, key, this.reader);
    if (!part) throw new Error(`The snapshot ${name} has no part ${index}`);
    return part;
  }

  async putSnapshotPart(name: string, revision: string, index: number, data: Uint8Array): Promise<void> {
    // A part is written once: it is read through a cache that keeps it (see readUnchanging)
    const key = snapshotPartKey(this.ctx.props.snapshotFormat, name, revision, index);
    const put = await this.env.BUCKET.put(key, data, { onlyIf: new Headers({ "If-None-Match": "*" }) });
    if (!put) throw new Error(`The snapshot ${name} has a part ${index} of the revision ${revision} already`);
  }

  async putSnapshotManifest(name: string, manifest: SnapshotManifest): Promise<void> {
    await this.env.BUCKET.put(snapshotManifestKey(this.ctx.props.snapshotFormat, name), JSON.stringify(manifestSchema.parse(manifest)));
  }

  async size(key: string): Promise<number> {
    const object = key.startsWith(PREFIX) ? await retried(() => this.env.BUCKET.head(key)) : null;
    if (!object) throw new Error(`There is no image ${key}`);
    return object.size;
  }

  async read(key: string, offset: number, length: number): Promise<ArrayBuffer> {
    // An image is never written again (see copyImage in index.ts)
    const piece = key.startsWith(PREFIX)
      ? await readUnchanging(this.env.BUCKET, key, this.reader, { offset, length })
      : null;
    if (!piece) throw new Error(`There is no image ${key}`);
    return piece;
  }
}
