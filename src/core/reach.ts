// A file the site keeps out of the offline install (LAZY, src/core/offline.ts) is there without a
// network only when it was read before. Asked for all the same, it fails and logs an error, so a page
// asks here first and waits for the network where it has to (issue #215). With a network, a request that
// is lost or never answered is asked for again (steady): one such request left the IDE without its contract.
import { ANSWER_MS, RETRY_PAUSE_MS, steady } from './offline';

/** What the wait needs of the browser (a test passes a stand-in). */
export interface Reach {
  readonly online: () => boolean;
  /** Whether a cache of this site holds the address. */
  readonly held: (url: string) => Promise<boolean>;
  readonly events: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;
  readonly fetch: (url: string, init: { signal: AbortSignal }) => Promise<Response>;
  readonly pause: (ms: number, signal: AbortSignal) => Promise<void>;
}

/** How often a page asks for a file before it says that it cannot be read: a reader waits for the answer. */
const ASKS = 2;

export const browserReach: Reach = {
  online: () => navigator.onLine,
  held: async (url) => typeof caches !== 'undefined' && !!(await caches.match(url)),
  events: globalThis,
  fetch: (url, { signal }) => steady((silent) => fetch(url, { signal: AbortSignal.any([signal, silent]) }), RETRY_PAUSE_MS, ANSWER_MS, ASKS),
  pause: (ms, signal) => until(signal, (done) => {
    const timer = setTimeout(done, ms);
    return () => clearTimeout(timer);
  }),
};

/** The wait after the network is said to be back; it doubles with each read that fails, up to the longest. */
export const SETTLE_MS = 1000;
export const LONGEST_MS = 30_000;

/** Resolves when what `listen` starts is done, and stops it; rejects when `signal` aborts. */
function until(signal: AbortSignal, listen: (done: () => void) => () => void): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    let stop = () => {};
    const end = () => {
      stop();
      signal.removeEventListener('abort', end);
      if (signal.aborted) reject(signal.reason); else resolve();
    };
    // listening to the end first: a page left while the wait begins ends it as well
    signal.addEventListener('abort', end);
    stop = listen(end);
  });
}

/**
 * Read `url`: at once with a network or a cached copy, otherwise when the network is back. `waiting` is
 * called once when it has to wait. A browser says "online" a moment before a request gets through, so
 * the read then waits a little and, where it fails, is repeated with longer pauses until it succeeds or
 * `signal` aborts. A read that never had to wait fails once the browser's fetch has given up (ASKS).
 */
export async function readInReach(url: string, signal: AbortSignal, waiting: () => void = () => {}, reach: Reach = browserReach): Promise<Response> {
  signal.throwIfAborted();
  let pause = 0;
  while (!reach.online() && !(await reach.held(url))) {
    signal.throwIfAborted();
    // the network may have come back while the cache was asked
    if (reach.online()) break;
    await until(signal, (done) => {
      reach.events.addEventListener('online', done);
      if (!pause) waiting();
      return () => reach.events.removeEventListener('online', done);
    });
    pause = SETTLE_MS;
    await reach.pause(pause, signal);
  }
  for (;;) {
    signal.throwIfAborted();
    try {
      return await reach.fetch(url, { signal });
    } catch (err) {
      if (!pause || signal.aborted) throw err;
      pause = Math.min(2 * pause, LONGEST_MS);
      await reach.pause(pause, signal);
    }
  }
}
