// The lab off the main thread: one worker per lane (the main line, each branch), so a long run
// never blocks the page, and cancelling a lane is ending its worker. The handler is set before
// the module loads: a message that arrives meanwhile waits for it instead of being lost.
import { steady } from '../core/offline';
import lab from '../wasm/algoglyph_lab.wasm?url';
import { labOf, type LabRequest } from './lab';

// a sign of life before the module is there: without one the page starts another worker (client.ts)
(self as unknown as Worker).postMessage({ up: true });

/** The module, asked for again when its request is lost or never answered. */
async function load(): Promise<WebAssembly.Instance> {
  const res = await steady((signal) => fetch(lab, { signal }));
  if (!res.ok) throw new Error(`the lab module: HTTP ${res.status}`);
  // a server that does not name the type cannot be compiled while it arrives
  const wasm = res.headers.get('content-type')?.startsWith('application/wasm');
  return (wasm ? await WebAssembly.instantiateStreaming(res, {}) : await WebAssembly.instantiate(await res.arrayBuffer(), {})).instance;
}
const ready = load().then(labOf);
// a module that does not start is answered to each request below; it is no uncaught error as well
ready.catch(() => undefined);

self.onmessage = async (ev: MessageEvent<{ id: number; req: LabRequest }>) => {
  const { id, req } = ev.data;
  try {
    const ask = await ready;
    (self as unknown as Worker).postMessage({ id, envelope: ask(req) });
  } catch (e) {
    // a trap (out of memory, unreachable) leaves the instance unusable: say so and end, so the
    // client starts a fresh worker instead of asking a dead one
    (self as unknown as Worker).postMessage({ id, failed: e instanceof Error ? e.message : String(e), trap: true });
    self.close();
  }
};
