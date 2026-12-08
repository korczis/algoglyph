// The page's door to the lab: a worker per lane, answering by request id. `cancel()` ends the
// worker, answers everything waiting with a `cancelled` refusal, and the next call starts a fresh
// one; what was installed into the old one is installed again by the session that needs it.
import type { Envelope } from './lab';
import type { LabRequest } from './lab';

export interface LabClient {
  ask(req: LabRequest): Promise<Envelope<unknown>>;
  cancel(): void;
  close(): void;
  /** Requests answered since this client was made (a fresh worker starts at the same count). */
  readonly asked: number;
}

type Pending = (env: Envelope<unknown>) => void;

const refusal = (reason: string, message: string): Envelope<unknown> =>
  ({ ok: false, error: { code: 'cancelled', reason, field: null, message } });

export function workerClient(): LabClient {
  let worker: Worker | null = null;
  let next = 1;
  let asked = 0;
  const waiting = new Map<number, Pending>();
  const start = (): Worker => {
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (ev: MessageEvent<{ id: number; envelope?: Envelope<unknown>; failed?: string; trap?: boolean }>) => {
      const done = waiting.get(ev.data.id);
      waiting.delete(ev.data.id);
      asked++;
      done?.(ev.data.envelope ?? { ok: false, error: { code: 'unavailable', reason: 'lab_failed', field: null, message: `the lab stopped: ${ev.data.failed ?? 'unknown failure'}; evaluate again` } });
      if (ev.data.trap) stop('lab_failed', 'the lab stopped while another request ran; evaluate again');
    };
    w.onerror = (ev) => {
      ev.preventDefault();
      stop('lab_failed', 'the lab stopped (out of memory, or a trap); evaluate again');
    };
    return w;
  };
  const stop = (reason: string, message: string) => {
    worker?.terminate();
    worker = null;
    const all = [...waiting.values()];
    waiting.clear();
    for (const done of all) done(refusal(reason, message));
  };
  return {
    get asked() { return asked; },
    ask(req) {
      worker ??= start();
      const id = next++;
      return new Promise((resolve) => {
        waiting.set(id, resolve);
        worker!.postMessage({ id, req });
      });
    },
    cancel() { stop('cancelled', 'cancelled'); },
    close() { stop('closed', 'closed'); },
  };
}
