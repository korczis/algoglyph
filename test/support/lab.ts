// The lab module in a test: instantiated from the built file, behind the page's LabClient
// interface. Cancelling makes a fresh instance, as ending a worker does in the page.
import { readFileSync } from 'node:fs';
import type { LabClient } from '../../src/livebook/client';
import { labOf, type LabRequest } from '../../src/livebook/lab';

const bytes = readFileSync('src/wasm/algoglyph_lab.wasm');
const module = new WebAssembly.Module(bytes);
export const LAB_DIGEST = `sha256:${readFileSync('src/wasm/algoglyph_lab.wasm.sha256', 'utf8').trim()}`;

/** Every request a client was asked, for the incremental tests. */
export interface SpyClient extends LabClient { log: LabRequest[] }

export function testClient(log: LabRequest[] = []): SpyClient {
  let ask = labOf(new WebAssembly.Instance(module, {}));
  let asked = 0;
  return {
    log,
    get asked() { return asked; },
    async ask(req) {
      log.push(req);
      asked++;
      return ask(req);
    },
    ready: async () => ({ ok: true, result: null }),
    cancel() { ask = labOf(new WebAssembly.Instance(module, {})); },
    close() {},
  };
}

/** The manifest the lab serves. */
export async function manifest() {
  const env = await testClient().ask({ op: 'manifest' });
  if (!env.ok) throw new Error(env.error.message);
  return env.result as import('../../src/livebook/session').Manifest;
}
