// Objects of the bucket that are written once: an image, a part of a snapshot, a version of a
// JIT pack. Every machine of a kind reads the same ones, so they are read through the cache of
// the data centre. The bucket is asked only for what no machine here has read before.

import { hedged, retried } from "../shared/retry";

/** A name for the cache. Nothing answers at it. */
const CACHE_ORIGIN = "https://bucket.do86.internal/";
const FOREVER = "public, max-age=31536000, immutable";
/**
 * A read without an answer after this long is asked for again, past the cache: the first that
 * answers counts. An answer is there when the object is found, before its content: the cache
 * and the bucket answer in under 0.2 s, whatever the size. But the first read of the bucket
 * after the cache did not have the object gets no answer at all, nearly every time, and a second
 * one for the same object answers in 0.15 s (measured 2026-12-02; before that day it was rare).
 * The cache of a data centre fills node by node, so a snapshot keeps having parts that one node
 * does not have: with 10 s here, Haiku answered 75 to 100 s after it was created and Lubuntu
 * after more than 150; with 1 s, after 17 and 26; with this, after 9 and 13 (six machines at
 * once). The wait is for the answer and not for the content: a pack is 24 MiB and takes longer
 * than this, and a second copy of it does not fit the memory that all machines share.
 */
const HEDGE_MS = 300;
/**
 * Content that has not come this long after its answer is read a second time, and a read that
 * took this long is noted with what it waited for (see shared/retry.ts).
 */
const SLOW_MS = 10_000;

/** What a read needs of the one who asks for it. */
export interface Reader {
  /** Keeps the worker alive until the cache has taken what the bucket gave. */
  later(work: Promise<unknown>): void;
  /** Keeps a text with the machine (MachineDO.note). */
  note(text: string): void;
}

/** The object `key`, or `range` of it, or null if there is none. */
export async function readUnchanging(
  bucket: R2Bucket,
  key: string,
  reader: Reader,
  range?: { offset: number; length: number },
): Promise<ArrayBuffer | null> {
  const url = new URL(encodeURIComponent(key), CACHE_ORIGIN);
  if (range) url.search = `?offset=${range.offset}&length=${range.length}`;
  const startedAt = Date.now();
  const since = () => Date.now() - startedAt;
  // When each of them answered, for the note about a slow read
  const answered: Record<"cache" | "bucket" | "bucket again", number | null> = { cache: null, bucket: null, "bucket again": null };

  const whole = () => retried(async () => (await bucket.get(key, range ? { range } : undefined))?.arrayBuffer());
  /** What answered a read. Its content follows only when it is asked for: a second read is of the answer, never of megabytes. */
  interface Answer {
    content: (() => Promise<ArrayBuffer>) | null;
    cached: boolean;
    discard(): void;
  }
  const fromBucket = async (name: "bucket" | "bucket again"): Promise<Answer> => {
    const object = await retried(() => bucket.get(key, range ? { range } : undefined));
    answered[name] = since();
    return { content: object ? () => object.arrayBuffer() : null, cached: false, discard: () => void object?.body.cancel() };
  };
  const throughCache = async (): Promise<Answer> => {
    const cached = await caches.default.match(url);
    answered.cache = since();
    return cached ? { content: () => cached.arrayBuffer(), cached: true, discard: () => void cached.body?.cancel() } : fromBucket("bucket");
  };
  const first = throughCache();
  let second: Promise<Answer> | null = null;
  const answer = await hedged(first, HEDGE_MS, () => (second = fromBucket("bucket again")));
  for (const other of [first, second]) {
    // The one that answers later is not read
    void other?.then(
      (late) => late !== answer && late.discard(),
      () => {},
    );
  }
  // Content that breaks off is read again in one piece, and so is content that has not come
  // after SLOW_MS: a pack of 24 MiB whose bucket had answered in 19 ms took 213 s to arrive
  const data = answer.content ? ((await hedged(answer.content().catch(whole), SLOW_MS, whole)) ?? null) : null;
  const { cached } = answer;

  if (since() >= SLOW_MS) {
    const waits = Object.entries(answered).map(([name, ms]) => `${name} ${ms === null ? "no answer yet" : `after ${ms} ms`}`);
    reader.note(`reading ${key}${url.search} took ${since()} ms: ${waits.join(", ")}`);
  }
  if (data && !cached) {
    const putAt = Date.now();
    // A copy: the caller may hand its buffer on before the cache has read this one
    const put = caches.default.put(url, new Response(data.slice(0), { headers: { "Cache-Control": FOREVER } })).then(() => {
      if (Date.now() - putAt >= SLOW_MS) reader.note(`the cache took ${Date.now() - putAt} ms to take ${key}${url.search}`);
    });
    reader.later(put);
  }
  return data;
}
