// The WebMCP tools off the main thread: the lab module (crates/algoglyph-lab) and the native MCP
// server it runs (src/core/capability-host.ts), so a long call never blocks the page. The handler
// is set before the module loads: a message that arrives meanwhile waits for it.
import init from '../wasm/algoglyph_lab.wasm?init';
import { CapabilityHost } from '../core/capability-host';

const ready = init({}).then((instance) => new CapabilityHost(instance.exports));

type Ask = { id: number } & (
  { op: 'tools' } | { op: 'call'; name: string; args: unknown } | { op: 'reply'; line: string }
);

self.onmessage = async (ev: MessageEvent<Ask>) => {
  const msg = ev.data;
  try {
    const host = await ready;
    const value = msg.op === 'reply' ? host.reply(msg.line)
      : msg.op === 'tools' ? host.tools() : host.call(msg.name, msg.args);
    (self as unknown as Worker).postMessage({ id: msg.id, value });
  } catch (e) {
    (self as unknown as Worker).postMessage({ id: msg.id, failed: e instanceof Error ? e.message : String(e) });
  }
};
