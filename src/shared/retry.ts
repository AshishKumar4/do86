// The bucket and the hosts of images fail now and then. One "We encountered an internal error.
// Please try again. (10001)" of R2 ended a machine in the middle of its boot, and another kept
// one from starting (2026-12-01). What is read from them is asked for again.
//
// They also stall. The platform sets no time limit on a read; two machines of twelve waited 156 s
// and 212 s for one part of a snapshot that takes a second, and then went on (2026-12-01).

/** A read is tried this many times in all, after 0.3, 0.6 and 1.2 s. */
const ATTEMPTS = 4;
const RETRY_MS = 300;

/** An answer that asking again does not change. */
export class Refused extends Error {}

export async function retried<T>(read: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await read();
    } catch (error) {
      if (error instanceof Refused || attempt === ATTEMPTS) throw error;
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS * 2 ** (attempt - 1)));
    }
  }
}

const SLOW = Symbol("slow");

/**
 * The answer of `read`. If there is none after `ms`, `again` asks a second time, and the first
 * of the two answers counts. A read that is only slow never fails for it.
 */
export async function hedged<T>(read: Promise<T>, ms: number, again: () => Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const slow = new Promise<typeof SLOW>((resolve) => {
    timer = setTimeout(() => resolve(SLOW), ms);
  });
  try {
    const first = await Promise.race([read, slow]);
    if (first !== SLOW) return first;
  } finally {
    clearTimeout(timer);
  }
  return Promise.any([read, again()]).catch((both: AggregateError) => {
    throw both.errors[0];
  });
}
