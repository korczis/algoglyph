// The workflow's compute off the main thread: the page posts { id, op, request } and gets back
// the kernel's envelope for that request, text for text. The worker loads the wasm module from
// the published build; nothing leaves the browser. The handler is set before the module loads
// (its top-level await): a message that arrives meanwhile waits for it instead of being lost.
import type { Op, Requests } from './api';

export interface Job { id: number; op: Op; request: Requests[Op] }

const api = import('./api');

/** What the worker answers: the kernel's envelope, or why it could not give one (a trap). */
export type Reply = { id: number; envelope: unknown } | { id: number; failed: string };

self.onmessage = async (ev: MessageEvent<Job>) => {
  const { id, op, request } = ev.data;
  let reply: Reply;
  try {
    const { call } = await api;
    reply = { id, envelope: call(op, request) };
  } catch (e) {
    // a trap in the module, or a module that did not load: the request is answered, never left waiting
    reply = { id, failed: e instanceof Error ? e.message : String(e) };
  }
  (self as unknown as Worker).postMessage(reply);
};
