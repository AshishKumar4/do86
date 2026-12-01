// The bucket and the hosts of images fail now and then. One "We encountered an internal error.
// Please try again. (10001)" of R2 ended a machine in the middle of its boot, and another kept
// one from starting (2026-12-01). What is read from them is asked for again.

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
