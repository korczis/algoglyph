// The service worker (docs/ARCHITECTURE.md#offline). Built by scripts/lib/vite-offline.mjs after
// the site, with the precache list and the revision it derived from the build output; the policy
// is src/core/offline.ts.
import { cacheName, precache, prune, respond, type Offline } from './core/offline';

declare const __PRECACHE__: readonly string[];
declare const __REVISION__: string;

// the worker's own events, which the DOM library the project type-checks against does not declare
interface LifecycleEvent extends Event { waitUntil(p: Promise<unknown>): void }
interface FetchRequestEvent extends LifecycleEvent {
  readonly request: Request;
  respondWith(r: Promise<Response>): void;
}
interface WorkerScope {
  registration: { scope: string };
  clients: { claim(): Promise<void> };
  addEventListener(type: 'install' | 'activate', fn: (e: LifecycleEvent) => void): void;
  addEventListener(type: 'fetch', fn: (e: FetchRequestEvent) => void): void;
}

const sw = self as unknown as WorkerScope;
const offline: Offline = {
  caches,
  fetch: (req) => fetch(req),
  cache: cacheName(__REVISION__),
  scope: sw.registration.scope,
};

sw.addEventListener('install', (e) => e.waitUntil(precache(offline, __PRECACHE__)));
sw.addEventListener('activate', (e) => e.waitUntil(prune(offline).then(() => sw.clients.claim())));
sw.addEventListener('fetch', (e) => {
  const answer = respond(offline, e.request);
  if (answer) e.respondWith(answer);
});
