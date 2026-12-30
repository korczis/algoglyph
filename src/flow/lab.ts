// The flow's door to the lab (crates/algoglyph-lab): a worker per lane, started on the first
// request, so a block written in the studio that runs long never holds up a packaged one. What
// answers can be replaced (`useLab`): the command line gives an in-process module, a test its own.
import type { Envelope, LabRequest } from '../livebook/lab';
import { workerClient, type LabClient } from '../livebook/client';

export type Lane = 'packages' | 'functions';

/** How long a request whose run was superseded may still take before its worker is ended, in ms. */
export const GRACE = 200;
/** How often a request ended by another's cancellation is asked again. */
const RETRIES = 3;

let make: () => LabClient = () => {
  if (typeof Worker === 'undefined') throw new Error('this block runs in the page\'s lab worker; this environment has none');
  return workerClient();
};
const lanes = new Map<Lane, LabClient>();

/** Answer the flow's requests with `f`'s clients from now on; the open lanes are closed. */
export function useLab(f: () => LabClient): void {
  for (const c of lanes.values()) c.close();
  lanes.clear();
  make = f;
}

/** One request's envelope, for a caller that shows a refusal itself (the editor's analysis). */
export function envelope(lane: Lane, req: LabRequest): Promise<Envelope<unknown>> {
  let client = lanes.get(lane);
  if (!client) lanes.set(lane, client = make());
  return client.ask(req);
}

/**
 * One request's result, or its refusal thrown as a sentence. A run nobody waits for any more
 * (`signal`) is ended after GRACE by ending its worker; a request that was queued behind it is
 * asked again of the fresh one.
 */
export async function ask<T>(lane: Lane, req: LabRequest, signal?: AbortSignal): Promise<T> {
  for (let left = RETRIES; ; left--) {
    let client = lanes.get(lane);
    if (!client) lanes.set(lane, client = make());
    const mine = client;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const end = () => { timer = setTimeout(() => mine.cancel(), GRACE); };
    if (signal?.aborted) throw new Error('superseded by a newer run');
    signal?.addEventListener('abort', end, { once: true });
    const env = await mine.ask(req);
    signal?.removeEventListener('abort', end);
    clearTimeout(timer);
    if (env.ok) return env.result as T;
    if (env.error.code === 'cancelled' && !signal?.aborted && left > 0) continue;
    throw new Error(env.error.field ? `${env.error.field}: ${env.error.message}` : env.error.message);
  }
}
