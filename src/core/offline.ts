// The offline layer (docs/ARCHITECTURE.md#offline): a cold reload works with the network off.
// Everything here is pure or takes its browser objects as arguments, so the same policy runs in
// the service worker (src/sw.ts), in the build that derives the precache list
// (scripts/lib/vite-offline.mjs) and in test/offline.test.ts.

/** The worker's file, at the root of the build beside index.html. */
export const SW_FILE = 'sw.js';
/** Every cache this layer owns starts with this; a cache of another revision is deleted. */
export const CACHE_PREFIX = 'algoglyph-offline-';
/** The page every navigation falls back to (the routes are hashes of one document). */
export const FALLBACK = 'index.html';
/**
 * Folders the worker caches when they are first read, not when it installs: the sources of every
 * plate (ADR 0019, scripts/lib/vite-sources.mjs) are megabytes that only the IDE reads, and so are
 * Mermaid's chunks (scripts/lib/vite-diagrams.mjs DIAGRAMS_DIR), which only a document with a
 * diagram reads; a visit pays for the files it opens and a file once opened works offline
 * (cache-first).
 */
export const LAZY: readonly string[] = ['sources/', 'assets/diagrams/'];
/** Files that say what production serves now: the network first, the cache only offline. */
export const NETWORK_FIRST: readonly string[] = ['revision.txt', 'capabilities.json'];

export type Strategy = 'passthrough' | 'navigate' | 'network-first' | 'cache-first';

/** The cache of one build, named by the revision it was built from (dist/revision.txt). */
export function cacheName(revision: string): string {
  const r = revision.trim();
  if (!/^[\w.-]+$/.test(r)) throw new Error(`offline: revision "${revision}" is not a token`);
  return `${CACHE_PREFIX}${r}`;
}

/** The caches of this layer that are not `current`: what activation deletes. */
export function staleCaches(names: readonly string[], current: string): string[] {
  return names.filter((n) => n.startsWith(CACHE_PREFIX) && n !== current);
}

/**
 * The precache list from the files of a build (paths relative to its root): every file but the
 * worker itself, source maps, dot files and the LAZY folders, sorted. A build without the
 * fallback page is refused.
 */
export function precacheList(files: readonly string[]): string[] {
  const keep = files
    .map((f) => f.replaceAll('\\', '/').replace(/^\.?\//, ''))
    .filter((f) => f && f !== SW_FILE && !f.endsWith('.map')
      && !f.split('/').some((s) => s.startsWith('.')) && !LAZY.some((d) => f.startsWith(d)));
  if (!keep.includes(FALLBACK)) throw new Error(`offline: the build has no ${FALLBACK}`);
  return [...new Set(keep)].sort();
}

/** How the worker answers a request, given the worker's scope. */
export function strategy(req: { url: string; method: string; mode: string }, scope: string): Strategy {
  if (req.method !== 'GET') return 'passthrough';
  const url = new URL(req.url);
  const root = new URL(scope);
  // never another origin, never a path outside the site
  if (url.origin !== root.origin || !url.pathname.startsWith(root.pathname)) return 'passthrough';
  if (req.mode === 'navigate') return 'navigate';
  return NETWORK_FIRST.includes(url.pathname.slice(root.pathname.length)) ? 'network-first' : 'cache-first';
}

/** The part of the Cache API this layer uses (a test passes an in-memory one). */
export interface CacheLike {
  match(req: Request | string, opts?: { ignoreSearch?: boolean }): Promise<Response | undefined>;
  put(req: Request | string, res: Response): Promise<void>;
  addAll(reqs: Request[]): Promise<void>;
}
export interface StorageLike {
  open(name: string): Promise<CacheLike>;
  keys(): Promise<string[]>;
  delete(name: string): Promise<boolean>;
}
export interface Offline {
  caches: StorageLike;
  fetch: (req: Request) => Promise<Response>;
  /** this build's cache, cacheName(revision) */
  cache: string;
  /** the worker's scope, an absolute URL ending in / */
  scope: string;
  /** how long the network may take before a cached copy answers; NETWORK_TIMEOUT_MS by default */
  timeout?: number;
}

/**
 * How long a network-first request or a navigation may take before the copy this build installed
 * answers it: a reader whose network hangs (a captive portal, a dead link that never refuses) is
 * not left with an empty page. On a slow network the installed build answers; the next fast load
 * brings the new one (the worker installs a new revision on its own).
 */
export const NETWORK_TIMEOUT_MS = 4000;

/** Install: every file of the build into this build's cache, past the HTTP cache. */
export async function precache(o: Offline, files: readonly string[]): Promise<void> {
  const cache = await o.caches.open(o.cache);
  await cache.addAll(files.map((f) => new Request(new URL(f, o.scope).href, { cache: 'reload' })));
}

/** Activate: delete the caches of every other build; returns their names. */
export async function prune(o: Offline): Promise<string[]> {
  const stale = staleCaches(await o.caches.keys(), o.cache);
  await Promise.all(stale.map((n) => o.caches.delete(n)));
  return stale;
}

/** The answer to `req`, or null when the browser should fetch it as if there were no worker. */
export function respond(o: Offline, req: Request): Promise<Response> | null {
  const s = strategy(req, o.scope);
  return s === 'passthrough' ? null : serve(o, s, req);
}

async function serve(o: Offline, s: Strategy, req: Request): Promise<Response> {
  const cache = await o.caches.open(o.cache);
  if (s === 'navigate' || s === 'network-first') {
    // a navigation is the one document whatever its path; the network-first files are
    // answered from the copy this build installed, so the cache never mixes two builds
    const cached = () => (s === 'navigate'
      ? cache.match(new URL(FALLBACK, o.scope).href)
      : cache.match(req, { ignoreSearch: true }));
    const net = o.fetch(req);
    // a late network answer that the cache has already replaced must not surface as an
    // unhandled rejection
    net.catch(() => undefined);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<'late'>((r) => {
      timer = setTimeout(() => r('late'), o.timeout ?? NETWORK_TIMEOUT_MS);
    });
    try {
      const first = await Promise.race([net, late]);
      if (first === 'late') return (await cached()) ?? (await net);
      // a navigation's redirect (Pages adds the slash to a directory) reaches the worker as an
      // opaque redirect with status 0: it is the network's answer, not a failure
      if (first.ok || first.type === 'opaqueredirect') return first;
      // a server error (or whatever else answers where the site was) is worse than this build's
      // own copy. A navigation keeps a 4xx: the page itself is missing, and the shell would
      // hide that; a network-first file falls back on any status. With no copy the network's
      // answer is still the truest one.
      if (s === 'navigate' && first.status < 500) return first;
      return (await cached()) ?? first;
    } catch (err) {
      const hit = await cached();
      if (hit) return hit;
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await o.fetch(req);
  // a hashed name never changes its content, so a file fetched later is kept as well
  if (res.ok) await cache.put(req, res.clone()).catch(() => undefined);
  return res;
}

/** Registers the worker for the site's base (Vite's `base`); production builds only call it. */
export function registerOffline(
  nav: Pick<Navigator, 'serviceWorker'> | undefined = globalThis.navigator,
  base: string = import.meta.env.BASE_URL,
  href: string = globalThis.location?.href ?? '',
): Promise<boolean> {
  if (!nav || !('serviceWorker' in nav) || !nav.serviceWorker) return Promise.resolve(false);
  const scope = new URL(base, href);
  return nav.serviceWorker.register(new URL(SW_FILE, scope).href, { scope: scope.href }).then(
    () => true,
    (err: unknown) => {
      console.warn(`offline: no service worker (${String(err)}); the site needs the network`);
      return false;
    },
  );
}
