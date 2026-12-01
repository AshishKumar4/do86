// Objects of the bucket that are written once: an image, a part of a snapshot, a version of a
// JIT pack. Every machine of a kind reads the same ones, so they are read through the cache of
// the data centre. The bucket is asked only for what no machine here has read before.

import { retried } from "../shared/retry";

/** A name for the cache. Nothing answers at it. */
const CACHE_ORIGIN = "https://bucket.do86.internal/";
const FOREVER = "public, max-age=31536000, immutable";

/**
 * The object `key`, or `range` of it, or null if there is none. `later` keeps the worker alive
 * until the cache has taken what the bucket gave.
 */
export async function readUnchanging(
  bucket: R2Bucket,
  key: string,
  later: (work: Promise<unknown>) => void,
  range?: { offset: number; length: number },
): Promise<ArrayBuffer | null> {
  const url = new URL(encodeURIComponent(key), CACHE_ORIGIN);
  if (range) url.search = `?offset=${range.offset}&length=${range.length}`;
  const cached = await caches.default.match(url);
  if (cached) return cached.arrayBuffer();

  const data = await retried(async () => (await bucket.get(key, range ? { range } : undefined))?.arrayBuffer());
  if (!data) return null;
  // A copy: the caller may hand its buffer on before the cache has read this one
  later(caches.default.put(url, new Response(data.slice(0), { headers: { "Cache-Control": FOREVER } })));
  return data;
}
