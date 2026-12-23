// The page's door to the lab: a worker per lane, answering by request id. `cancel()` ends the
// worker, answers everything waiting with a `cancelled` refusal, and the next call starts a fresh
// one; what was installed into the old one is installed again by the session that needs it.
import type { Envelope } from './lab';
import type { LabRequest } from './lab';

export interface LabClient {
  ask(req: LabRequest): Promise<Envelope<unknown>>;
  /** Starts the lab unless it has started, and answers once it can compute; a refusal says why it
   * cannot. */
  ready(): Promise<Envelope<unknown>>;
  cancel(): void;
  close(): void;
  /** Requests answered since this client was made (a fresh worker starts at the same count). */
  readonly asked: number;
}

/** Whether a client's worker can compute: not yet, yes, no (it failed before its first answer), or
 * it was cancelled before its first answer and the next request starts another. */
export type LabState = 'starting' | 'ready' | 'failed' | 'stopped';

type Pending = (env: Envelope<unknown>) => void;

const refusal = (reason: string, message: string): Envelope<unknown> =>
  ({ ok: false, error: { code: 'cancelled', reason, field: null, message } });

/** `onState` hears each worker start, and how that start ended. */
export function workerClient(onState: (state: LabState, why: string) => void = () => {}): LabClient {
  let worker: Worker | null = null;
  let up: Promise<Envelope<unknown>> | null = null;
  let answered = false;
  let next = 1;
  let asked = 0;
  const waiting = new Map<number, Pending>();
  const ended = (state: LabState, why = '') => {
    if (worker && !answered) onState(state, why);
  };
  const start = (): Worker => {
    answered = false;
    onState('starting', '');
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (ev: MessageEvent<{ id: number; envelope?: Envelope<unknown>; failed?: string; trap?: boolean }>) => {
      const done = waiting.get(ev.data.id);
      waiting.delete(ev.data.id);
      asked++;
      done?.(ev.data.envelope ?? { ok: false, error: { code: 'unavailable', reason: 'lab_failed', field: null, message: `the lab stopped: ${ev.data.failed ?? 'unknown failure'}; evaluate again` } });
      if (ev.data.trap) {
        ended('failed', ev.data.failed);
        stop('lab_failed', 'the lab stopped while another request ran; evaluate again');
      } else {
        ended('ready');
        answered = true;
      }
    };
    w.onerror = (ev) => {
      ev.preventDefault();
      ended('failed', 'its worker did not load');
      stop('lab_failed', 'the lab stopped (out of memory, or a trap); evaluate again');
    };
    return w;
  };
  const stop = (reason: string, message: string) => {
    worker?.terminate();
    worker = null;
    up = null;
    const all = [...waiting.values()];
    waiting.clear();
    for (const done of all) done(refusal(reason, message));
  };
  const ask = (req: LabRequest): Promise<Envelope<unknown>> => {
    worker ??= start();
    const id = next++;
    return new Promise((resolve) => {
      waiting.set(id, resolve);
      worker!.postMessage({ id, req });
    });
  };
  return {
    get asked() { return asked; },
    ask,
    // the smallest request there is: its answer is the module's first
    ready: () => (up ??= ask({ op: 'views', value: null })),
    cancel() {
      ended('stopped');
      stop('cancelled', 'cancelled');
    },
    close() { stop('closed', 'closed'); },
  };
}
