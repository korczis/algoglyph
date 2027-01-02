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
 * diagram reads, and so is the camera's pose model (src/core/pose/files.ts POSE_DIR, ADR 0037), which
 * only a press of a camera button reads, and so are the papers, the blog (ADR 0041) and the docs, pages of their
 * own that this document never opens, and so are the Czech tables of the wings, screens and packages
 * (ADR 0057), which only a Czech page reads, and the font of the formulas (ADR 0056), which only a page
 * with a formula reads; a visit pays for the files it opens and a file once opened works offline
 * (cache-first).
 */
export const LAZY: readonly string[] = ['sources/', 'assets/diagrams/', 'pose/', 'papers/', 'blog/', 'docs/', 'og/', 'fonts/',
  'p/', 'c/', 'lab/', 's/', 'cs/papers/', 'cs/blog/', 'cs/docs/', 'cs/texts/', 'cs/p/', 'cs/c/', 'cs/lab/', 'cs/s/'];
/**
 * The one small file of a LAZY folder that is precached all the same: the names a rendered document
 * links (src/ide/model.ts NAMES_FILE_PATH). Every livebook reads it (src/livebook/prose.ts), and a
 * livebook opens without a network on a visit that never opened one with it.
 */
export const KEPT: readonly string[] = ['sources/names.json'];
/** The LAZY folders that are pages for a reader (ADR 0041), so the sitemap lists them. */
export const PAGE_DIRS: readonly string[] = ['papers/', 'blog/', 'docs/', 'p/', 'c/', 'lab/', 's/', 'cs/papers/', 'cs/blog/', 'cs/docs/', 'cs/p/', 'cs/c/', 'cs/lab/', 'cs/s/'];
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
 * worker itself, source maps, dot files and the LAZY folders without their KEPT files, sorted. A build without the
 * fallback page is refused.
 */
export function precacheList(files: readonly string[]): string[] {
  const keep = files
    .map((f) => f.replaceAll('\\', '/').replace(/^\.?\//, ''))
    .filter((f) => f && f !== SW_FILE && !f.endsWith('.map')
      && !f.split('/').some((s) => s.startsWith('.')) && (KEPT.includes(f) || !LAZY.some((d) => f.startsWith(d))));
  if (!keep.includes(FALLBACK)) throw new Error(`offline: the build has no ${FALLBACK}`);
  return [...new Set(keep)].sort();
}

/**
 * What the worker must hold before it takes over: the page, the scripts and styles its document
 * loads by itself (`document`, from the bundle's entry), the files that say what is served, and
 * `named` (what POST /mcp answers from). The rest of the precache follows once the worker is
 * active (fill): installing all of it kept a first visit without a worker for as long as the
 * whole build took to download, longer with every algorithm added. A file the build lacks is
 * refused.
 */
export function shellList(all: readonly string[], document: readonly string[], named: readonly string[] = []): string[] {
  const shell = [...new Set([FALLBACK, ...NETWORK_FIRST, ...document, ...named])].sort();
  const lost = shell.filter((f) => !all.includes(f));
  if (lost.length) throw new Error(`offline: the build has no ${lost.join(', ')}`);
  return shell;
}

/** What the install may weigh (config/offline.yaml). */
export interface InstallLimit { files: number; bytes: number }
/** Why an install is too heavy, or null: the build refuses it (scripts/lib/vite-offline.mjs). */
export function installTooHeavy(files: number, bytes: number, limit: InstallLimit): string | null {
  const over = [
    ...(files > limit.files ? [`${files} files, at most ${limit.files}`] : []),
    ...(bytes > limit.bytes ? [`${bytes} bytes, at most ${limit.bytes}`] : []),
  ];
  return over.length ? `offline: a first visit would install ${over.join(' and ')} (config/offline.yaml)` : null;
}

/**
 * Where a navigation lands without a network, best first, each relative to the scope: `file` is the
 * cached document and `at` its address. A page of a route (`p/quicksort/`) is that route of the
 * app, and a Czech address falls back to the English app while the fill has not brought the Czech one.
 */
export function offlinePages(url: string, scope: string): { file: string; at: string }[] {
  const to = new URL(url);
  const path = to.pathname.slice(new URL(scope).pathname.length);
  const rest = path.replace(/^cs\//, '').replace(/(^|\/)index\.html$/, '$1').replace(/\/$/, '');
  const route = /^(p|c|lab|s)\/./.test(rest) ? `#/${rest}${to.search}` : '';
  return (path.startsWith('cs/') ? ['cs/', ''] : ['']).map((dir) => ({ file: `${dir}${FALLBACK}`, at: `${dir}${route || to.search}` }));
}

/**
 * The cached answer to a navigation. The document finds its files from its own address, so one of
 * another address is reached by a redirect: answered in place it would ask for `p/quicksort/assets/`
 * and stay empty.
 */
async function offlinePage(cache: CacheLike, url: string, scope: string): Promise<Response | undefined> {
  for (const p of offlinePages(url, scope)) {
    const hit = await cache.match(new URL(p.file, scope).href);
    if (!hit) continue;
    const here = new URL(url).pathname.replace(/index\.html$/, '');
    const to = new URL(p.at, scope);
    return here === to.pathname ? hit : Response.redirect(to.href);
  }
  return undefined;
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
  keys(): Promise<readonly Pick<Request, 'url'>[]>;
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
  /** how long a file's request may stay without an answer; ANSWER_MS by default */
  answer?: number;
  /** the wait before the first repeat of a failed download; RETRY_PAUSE_MS by default */
  pause?: number;
}

/**
 * How long a network-first request or a navigation may take before the copy this build installed
 * answers it: a reader whose network hangs (a captive portal, a dead link that never refuses) is
 * not left with an empty page. On a slow network the installed build answers; the next fast load
 * brings the new one (the worker installs a new revision on its own).
 */
export const NETWORK_TIMEOUT_MS = 4000;

/** How often a download is tried in all, and the wait before the second try; it triples after. */
export const TRIES = 3;
export const RETRY_PAUSE_MS = 1000;
/** How long a try may wait for the answer to begin; the body then takes what it takes. */
export const ANSWER_MS = 15_000;

/**
 * The answer of `ask`, tried again when the network fails, says nothing for ANSWER_MS, or answers
 * that it is busy or broken (408, 429, 5xx). One such answer among the files of an install left the
 * site without a worker until its next load. Any other status is an answer and is returned; after
 * `tries` of them the last answer is returned or the last failure thrown.
 */
export async function steady(ask: (signal: AbortSignal) => Promise<Response>, pause = RETRY_PAUSE_MS, answer = ANSWER_MS, tries = TRIES): Promise<Response> {
  for (let n = 1; ; n += 1) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(new Error(`no answer in ${answer} ms`)), answer);
    try {
      const res = await ask(stop.signal);
      if (n === tries || !(res.status === 408 || res.status === 429 || res.status >= 500)) return res;
    } catch (e) {
      if (n === tries) throw e;
    } finally {
      clearTimeout(timer);
    }
    await new Promise((r) => { setTimeout(r, pause * 3 ** (n - 1)); });
  }
}

/**
 * The answer of `ask`, asked again only when nothing begins to come for ANSWER_MS: a failure is told at
 * once, so a page without a network knows at once. One request that was never answered held a page for
 * good, and every later page that asked for the same file with it.
 */
export async function heard(ask: (signal: AbortSignal) => Promise<Response>, answer = ANSWER_MS): Promise<Response> {
  for (let n = 1; ; n += 1) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(new Error(`no answer in ${answer} ms`)), answer);
    try {
      return await ask(stop.signal);
    } catch (e) {
      if (n === TRIES || !stop.signal.aborted) throw e;
    } finally {
      clearTimeout(timer);
    }
  }
}

/** The server answered, and not with the file: the network itself is there. */
class Refused extends Error {}

/** `file` of this build from the network, past the HTTP cache, into `cache`. */
async function keep(o: Offline, cache: CacheLike, file: string, init: RequestInit = {}): Promise<void> {
  const url = new URL(file, o.scope).href;
  const res = await steady((signal) => o.fetch(new Request(url, { ...init, cache: 'reload', signal })), o.pause);
  if (!res.ok) throw new Refused(`offline: ${file} answered HTTP ${res.status}`);
  await cache.put(url, res);
}

/** Install: `files` (shellList) into this build's cache; a file that stays away fails it, by name. */
export async function precache(o: Offline, files: readonly string[]): Promise<void> {
  const cache = await o.caches.open(o.cache);
  await Promise.all(files.map((f) => keep(o, cache, f)));
}

/** The message a page posts to its active worker: fetch what the install left out (src/sw.ts). */
export const FILL = 'fill';
/** How many files fill fetches at once, so that what the reader opens is not queued behind them. */
export const FILL_WIDTH = 4;

/**
 * After the install: every file of `files` this build's cache does not hold yet, a few at a time
 * and at low priority. A file the server refuses is left for the next visit's fill, or for the
 * reader who opens it, and stops no other; without a network the run ends, and the next visit goes
 * on where it was. Every page asks for this at its start, so what is held is read once, as one
 * list. Returns the files still missing.
 */
export async function fill(o: Offline, files: readonly string[]): Promise<string[]> {
  const cache = await o.caches.open(o.cache);
  const held = new Set((await cache.keys()).map((r) => r.url));
  const queue = files.filter((f) => !held.has(new URL(f, o.scope).href));
  const lost: string[] = [];
  const work = async () => {
    for (let f = queue.shift(); f !== undefined; f = queue.shift()) {
      try {
        await keep(o, cache, f, { priority: 'low' });
      } catch (e) {
        lost.push(f);
        if (!(e instanceof Refused)) lost.push(...queue.splice(0));
      }
    }
  };
  await Promise.all(Array.from({ length: FILL_WIDTH }, work));
  return lost.sort();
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
    // a navigation is the app's document (offlinePages); the network-first files are
    // answered from the copy this build installed, so the cache never mixes two builds
    const cached = () => (s === 'navigate'
      ? offlinePage(cache, req.url, o.scope)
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
  const res = await heard((signal) => o.fetch(new Request(req, { signal: AbortSignal.any([req.signal, signal]) })), o.answer);
  // a hashed name never changes its content, so a file fetched later is kept as well
  if (res.ok) await cache.put(req, res.clone()).catch(() => undefined);
  return res;
}

/** The message a page posts to a waiting worker of its own build: take over now (src/sw.ts). */
export const SKIP_WAITING = 'skip-waiting';

/** The part of a registration the page reads at start (a test passes a stand-in). */
export interface Registration {
  readonly waiting: Pick<ServiceWorker, 'postMessage'> | null;
  readonly installing: Pick<ServiceWorker, 'postMessage' | 'state' | 'addEventListener'> | null;
  update(): Promise<unknown>;
}

/** The part of the page's worker container adoptUpdate reads (a test passes a stand-in). */
export type Container = Pick<ServiceWorkerContainer, 'controller' | 'addEventListener'>;

/**
 * At page start, a worker that is waiting or installing is the build this page was just loaded
 * from (the documents and scripts come from the network), so it is told to take over now rather
 * than when the last tab of the old build closes (issue #108): its activation prunes the old
 * build's cache and claims every open page, and the MCP route is answered by this build's lab.
 * The update check this load starts is awaited first, so a new worker the check finds counts.
 * Only here: a worker found later in the session (`updatefound`) is a build newer than the page,
 * and it keeps waiting, so a running page never loses its own build's cache under it.
 * A page the old build's worker controlled reloads once the new worker takes over, so nothing it
 * showed meanwhile (an MCP answer of the old lab, or its failure) outlives the switch.
 */
export async function adoptUpdate(
  reg: Registration,
  container?: Container,
  reload: () => void = () => globalThis.location.reload(),
): Promise<void> {
  const controlled = Boolean(container?.controller);
  await reg.update().catch(() => undefined);
  const waiting = reg.waiting;
  const next = reg.installing;
  if (!waiting && !next) return;
  if (controlled) container?.addEventListener('controllerchange', () => reload(), { once: true });
  if (waiting) waiting.postMessage(SKIP_WAITING);
  next?.addEventListener('statechange', () => {
    if (next.state === 'installed') next.postMessage(SKIP_WAITING);
  });
}

/** When the page last reloaded for a chunk it could not load (sessionStorage, per tab). */
export const STALE_CHUNK_KEY = 'algoglyph-stale-chunk-reload';
/** A second lost chunk within this long of the reload is an error, not another reload. */
export const STALE_CHUNK_GUARD_MS = 60_000;

/**
 * A tab of an older build asks for a lazily loaded chunk that is gone: the new build's worker
 * pruned the old cache and the server serves the new build only. Vite reports it as
 * `vite:preloadError`; the tab reloads once into the new build. A second failure within
 * STALE_CHUNK_GUARD_MS (the chunk is missing from the new build too) is left to surface as the
 * error it is, so a broken build never reloads in a loop; without sessionStorage nothing reloads.
 */
export function reloadOnStaleChunk(
  win: Pick<Window, 'addEventListener' | 'location' | 'sessionStorage'> = window,
  now: () => number = Date.now,
): void {
  // without sessionStorage (it throws) the listener throws before preventDefault: no reload,
  // and Vite rethrows the chunk's error
  win.addEventListener('vite:preloadError', (e: Event) => {
    const last = Number(win.sessionStorage.getItem(STALE_CHUNK_KEY)) || 0;
    if (now() - last < STALE_CHUNK_GUARD_MS) return;
    win.sessionStorage.setItem(STALE_CHUNK_KEY, String(now()));
    e.preventDefault();
    win.location.reload();
  });
}

/**
 * Registers the worker for the site's base (Vite's `base`); production builds only call it. Then
 * adopts a new build's worker found at page start (adoptUpdate).
 */
export function registerOffline(
  nav: Pick<Navigator, 'serviceWorker'> | undefined = globalThis.navigator,
  base: string = import.meta.env.BASE_URL,
  href: string = globalThis.location?.href ?? '',
): Promise<boolean> {
  if (!nav || !('serviceWorker' in nav) || !nav.serviceWorker) return Promise.resolve(false);
  const scope = new URL(base, href);
  return nav.serviceWorker.register(new URL(SW_FILE, scope).href, { scope: scope.href }).then(
    async (reg: ServiceWorkerRegistration | undefined) => {
      // a browser that blocks workers (an automation context) resolves with no registration
      if (reg) {
        await adoptUpdate(reg, nav.serviceWorker).catch(() => undefined);
        // not awaited: the worker may still be installing, and the page needs nothing of this
        void nav.serviceWorker.ready.then((r) => r.active?.postMessage(FILL)).catch(() => undefined);
      }
      return true;
    },
    (err: unknown) => {
      console.warn(`offline: no service worker (${String(err)}); the site needs the network`);
      return false;
    },
  );
}
