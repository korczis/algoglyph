// The page's door to the workflow capabilities: a Web Worker when the browser has one, else the
// same calls on this thread. Either way the answer is the kernel's envelope; a request carries an
// id, so an answer is matched to its own request and never to a later one.
import type { Envelope } from '../core/capability';
import type { Op, Requests, Results } from './api';

export interface Client {
  call<O extends Op>(op: O, request: Requests[O]): Promise<Envelope<Results[O]>>;
  /** Where the kernel runs, for the page to say. */
  readonly where: 'worker' | 'main thread';
  close(): void;
}

type Pending = { resolve: (env: Envelope<unknown>) => void; reject: (e: Error) => void };

function direct(): Client {
  return {
    where: 'main thread',
    async call(op, request) {
      const { call } = await import('./api');
      return call(op, request);
    },
    close() {},
  };
}

/** A client over a worker, or `direct()` when none can start. */
export function createClient(): Client {
  let worker: Worker;
  try {
    if (typeof Worker === 'undefined') return direct();
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  } catch {
    return direct();
  }
  let next = 1;
  const waiting = new Map<number, Pending>();
  const fallback = direct();
  let broken = false;
  worker.onmessage = (ev: MessageEvent<{ id: number; envelope: Envelope<unknown> } | { id: number; failed: string }>) => {
    const done = waiting.get(ev.data.id);
    waiting.delete(ev.data.id);
    if ('failed' in ev.data) done?.reject(new Error(`the kernel failed: ${ev.data.failed}`));
    else done?.resolve(ev.data.envelope);
  };
  worker.onerror = (ev) => {
    // a worker that cannot load its module: answer what waits, and everything after, on this thread
    ev.preventDefault();
    broken = true;
    worker.terminate();
    const all = [...waiting.values()];
    waiting.clear();
    for (const done of all) done.resolve({ ok: false, error: { code: 'unavailable', reason: 'worker_failed', field: null, message: 'the worker stopped; run again' } });
  };
  return {
    get where() { return broken ? 'main thread' as const : 'worker' as const; },
    call(op, request) {
      if (broken) return fallback.call(op, request);
      const id = next++;
      return new Promise((resolve, reject) => {
        waiting.set(id, { resolve: resolve as Pending['resolve'], reject });
        worker.postMessage({ id, op, request });
      });
    },
    close() {
      worker.terminate();
      waiting.clear();
    },
  };
}
