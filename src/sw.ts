// The service worker (docs/ARCHITECTURE.md#offline). Built by scripts/lib/vite-offline.mjs after
// the site, with the precache list and the revision it derived from the build output; the policy
// is src/core/offline.ts. It also answers the dynamic MCP route (`<base>/mcp`, ADR 0018,
// src/mcp-routes/serve.ts) with the lab module the precache holds, before the offline policy
// sees the request; every other request is the offline policy's, unchanged.
import { CapabilityHost } from './core/capability-host';
import { cacheName, FILL, fill, precache, prune, respond, SKIP_WAITING, type Offline } from './core/offline';
import { SERVER_FILE } from './mcp-routes/routes';
import { mcpRoute, serveMcp, type McpServe } from './mcp-routes/serve';

/** Every file kept for a visit without a network, and those of them the install waits for. */
declare const __PRECACHE__: readonly string[];
declare const __SHELL__: readonly string[];
declare const __REVISION__: string;

// the worker's own events, which the DOM library the project type-checks against does not declare
interface LifecycleEvent extends Event { waitUntil(p: Promise<unknown>): void }
interface FetchRequestEvent extends LifecycleEvent {
  readonly request: Request;
  respondWith(r: Promise<Response>): void;
}
interface MessageFromPage extends LifecycleEvent { readonly data: unknown }
interface WorkerScope {
  registration: { scope: string };
  clients: { claim(): Promise<void> };
  skipWaiting(): Promise<void>;
  addEventListener(type: 'install' | 'activate', fn: (e: LifecycleEvent) => void): void;
  addEventListener(type: 'fetch', fn: (e: FetchRequestEvent) => void): void;
  addEventListener(type: 'message', fn: (e: MessageFromPage) => void): void;
}

const sw = self as unknown as WorkerScope;
const offline: Offline = {
  caches,
  fetch: (req) => fetch(req),
  cache: cacheName(__REVISION__),
  scope: sw.registration.scope,
};

// the lab module this build emitted (the livebooks' and the install channel's file), from this
// build's cache first; loaded on the first MCP request and kept, or dropped when it fails
const LAB = __PRECACHE__.find((f) => /(^|\/)algoglyph_lab[^/]*\.wasm$/.test(f)) ?? '';
const fromBuild = async (file: string): Promise<Response> => {
  const url = new URL(file, offline.scope).href;
  return (await (await caches.open(offline.cache)).match(url)) ?? fetch(url);
};
let lab: Promise<CapabilityHost> | null = null;
const mcp: McpServe = {
  server: () => {
    lab ??= (async () => {
      if (!LAB) throw new Error('this build has no lab module');
      const res = await fromBuild(LAB);
      if (!res.ok) throw new Error(`${LAB}: HTTP ${res.status}`);
      const { instance } = await WebAssembly.instantiate(await res.arrayBuffer(), {});
      return new CapabilityHost(instance.exports);
    })();
    lab.catch(() => { lab = null; });
    return lab;
  },
  reset: () => { lab = null; },
  card: () => fromBuild(SERVER_FILE),
  by: `service-worker; lab=${LAB}; revision=${__REVISION__}`,
};

sw.addEventListener('install', (e) => e.waitUntil(precache(offline, __SHELL__)));
sw.addEventListener('activate', (e) => e.waitUntil(prune(offline).then(() => sw.clients.claim())));
let filling: Promise<unknown> | null = null;
// a page of this build, at its start, asks this worker to stop waiting for the old build's last
// tab (src/core/offline.ts adoptUpdate, issue #108); activate above then prunes and claims
sw.addEventListener('message', (e) => {
  if (e.data === SKIP_WAITING) e.waitUntil(sw.skipWaiting());
  // the rest of the build, once this worker serves the page: two tabs share one run
  if (e.data === FILL) e.waitUntil(filling ??= fill(offline, __PRECACHE__).finally(() => { filling = null; }));
});
sw.addEventListener('fetch', (e) => {
  const route = mcpRoute(e.request, offline.scope);
  if (route) {
    e.respondWith(serveMcp(mcp, route, e.request));
    return;
  }
  const answer = respond(offline, e.request);
  if (answer) e.respondWith(answer);
});
