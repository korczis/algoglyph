// The workflow's compute off the main thread: the page posts { id, op, request } and gets back
// the kernel's envelope for that request, text for text. The worker loads the wasm module from
// the published build; nothing leaves the browser. The handler is set before the module loads
// (its top-level await): a message that arrives meanwhile waits for it instead of being lost.
import type { Op, Requests } from './api';

export interface Job { id: number; op: Op; request: Requests[Op] }

const api = import('./api');

self.onmessage = async (ev: MessageEvent<Job>) => {
  const { id, op, request } = ev.data;
  const { call } = await api;
  (self as unknown as Worker).postMessage({ id, envelope: call(op, request) });
};
