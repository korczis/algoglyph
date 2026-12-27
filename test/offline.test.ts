import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import {
  adoptUpdate, CACHE_PREFIX, cacheName, FALLBACK, KEPT, LAZY, NETWORK_TIMEOUT_MS, precache, precacheList, prune, registerOffline,
  reloadOnStaleChunk, respond, SKIP_WAITING, STALE_CHUNK_GUARD_MS, STALE_CHUNK_KEY, staleCaches, strategy, SW_FILE,
  type CacheLike, type Container, type Offline, type Registration, type StorageLike,
} from '../src/core/offline';
import { NAMES_FILE_PATH } from '../src/ide/model';
import { DIAGRAMS_DIR } from '../scripts/lib/vite-diagrams.mjs';
import { distFiles } from '../scripts/lib/vite-offline.mjs';

const SCOPE = 'https://korczis.github.io/algoglyph/';
const at = (p: string) => `${SCOPE}${p}`;

/** CacheStorage in memory: a cache maps a URL without its query to a response body. */
function memory(): StorageLike & { store: Map<string, Map<string, string>>; added: Request[] } {
  const store = new Map<string, Map<string, string>>();
  const added: Request[] = [];
  const key = (r: Request | string) => (typeof r === 'string' ? r : r.url);
  return {
    store,
    added,
    async open(name) {
      if (!store.has(name)) store.set(name, new Map());
      const m = store.get(name)!;
      const cache: CacheLike = {
        async match(r, opts) {
          const k = key(r);
          const found = m.get(k) ?? (opts?.ignoreSearch ? m.get(k.split('?')[0]) : undefined);
          return found === undefined ? undefined : new Response(found);
        },
        async put(r, res) { m.set(key(r), await res.text()); },
        async addAll(reqs) {
          for (const r of reqs) { added.push(r); m.set(r.url, `cached ${r.url}`); }
        },
      };
      return cache;
    },
    async keys() { return [...store.keys()]; },
    async delete(name) { return store.delete(name); },
  };
}

function offline(fetcher: (req: Request) => Promise<Response>, caches = memory()) {
  const o: Offline = { caches, fetch: fetcher, cache: cacheName('abc123'), scope: SCOPE };
  return { o, caches };
}
const down = () => Promise.reject(new TypeError('Failed to fetch'));
// a plain object: the Request constructor refuses mode 'navigate', which only a browser creates
const get = (url: string, mode = 'cors') => ({ url, method: 'GET', mode }) as unknown as Request;
const text = async (p: Promise<Response> | null) => (p ? (await p).text() : null);

describe('the precache list is derived from the build output', () => {
  const dir = mkdtempSync(join(tmpdir(), 'offline-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('lists every file of a build, relative and sorted, without the worker, maps and dot files', () => {
    mkdirSync(join(dir, 'assets'), { recursive: true });
    for (const f of ['index.html', 'sw.js', 'capabilities.json', 'assets/main-1a.js',
      'assets/main-1a.js.map', 'assets/algoglyph_lab-9f.wasm', '.DS_Store']) {
      writeFileSync(join(dir, f), f);
    }
    const files = distFiles(dir);
    expect(files).toContain('assets/main-1a.js');
    expect(precacheList(files)).toEqual([
      'assets/algoglyph_lab-9f.wasm', 'assets/main-1a.js', 'capabilities.json', 'index.html',
    ]);
  });

  it('normalises separators and leading ./, drops duplicates and refuses a build without the page', () => {
    expect(precacheList(['./index.html', 'assets\\a.js', 'index.html', 'revision.txt']))
      .toEqual(['assets/a.js', 'index.html', 'revision.txt']);
    expect(precacheList(['assets/.hidden/x.js', FALLBACK])).toEqual([FALLBACK]);
    expect(() => precacheList(['assets/a.js', SW_FILE])).toThrow(/no index.html/);
  });

  it('leaves the lazy folders (the plates\' sources, ADR 0019) to be cached when first read', () => {
    expect(LAZY).toContain('sources/');
    expect(precacheList([FALLBACK, 'sources/manifest.json', 'sources/files/src/core/plate.ts', 'mcp/tools/x.json']))
      .toEqual([FALLBACK, 'mcp/tools/x.json']);
  });

  it('keeps the names every livebook links, though they lie in a lazy folder', () => {
    expect(KEPT).toEqual([NAMES_FILE_PATH]);
    expect(precacheList([FALLBACK, 'sources/manifest.json', NAMES_FILE_PATH])).toEqual([FALLBACK, NAMES_FILE_PATH]);
  });

  it('leaves Mermaid\'s chunks (scripts/lib/vite-diagrams.mjs) to be cached when first read', () => {
    expect(LAZY).toContain(DIAGRAMS_DIR);
    expect(precacheList([FALLBACK, `${DIAGRAMS_DIR}mermaid.core-x.js`, 'assets/index-y.js'])).toEqual(['assets/index-y.js', FALLBACK]);
  });
});

describe('the cache is named by the revision', () => {
  it('names one cache per build and deletes every other cache of this layer', () => {
    expect(cacheName(' 05bcc9d3\n')).toBe(`${CACHE_PREFIX}05bcc9d3`);
    expect(cacheName('unknown')).toBe(`${CACHE_PREFIX}unknown`);
    expect(() => cacheName('a/b')).toThrow(/not a token/);
    const now = cacheName('new');
    expect(staleCaches([now, cacheName('old'), 'algoglyph:thumb:v3'], now)).toEqual([cacheName('old')]);
  });

  it('precache installs every file past the HTTP cache; prune deletes the old builds', async () => {
    const { o, caches } = offline(down);
    await caches.open(cacheName('old'));
    await caches.open('someone-else');
    await precache(o, ['index.html', 'assets/a.js']);
    expect(caches.added.map((r) => [r.url, r.cache])).toEqual([[at('index.html'), 'reload'], [at('assets/a.js'), 'reload']]);
    expect(await prune(o)).toEqual([cacheName('old')]);
    expect(await caches.keys()).toEqual(['someone-else', o.cache]);
  });
});

describe('the cache policy', () => {
  it('classifies requests by method, origin, scope, mode and file', () => {
    const s = (url: string, mode = 'cors', method = 'GET') => strategy({ url, mode, method }, SCOPE);
    expect(s(at('assets/a.js'), 'cors', 'POST')).toBe('passthrough');
    expect(s('https://api.github.com/gists/1')).toBe('passthrough');
    expect(s('https://korczis.github.io/other/x.js')).toBe('passthrough');
    expect(s(at(''), 'navigate')).toBe('navigate');
    expect(s(at('index.html?x=1'), 'navigate')).toBe('navigate');
    expect(s(at('revision.txt'))).toBe('network-first');
    expect(s(at('capabilities.json?v=2'))).toBe('network-first');
    expect(s(at('assets/main-1a.js'))).toBe('cache-first');
    expect(s(at('assets/algoglyph_lab-9f.wasm'))).toBe('cache-first');
  });

  it('never answers a cross-origin request', () => {
    const fetcher = vi.fn(down);
    const { o } = offline(fetcher);
    expect(respond(o, get('https://api.github.com/gists/1'))).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('serves a navigation from the network, and offline from the cached index.html', async () => {
    const { o } = offline(async () => new Response('fresh page'));
    await precache(o, ['index.html']);
    expect(await text(respond(o, get(at('#/book'), 'navigate')))).toBe('fresh page');
    const off = offline(down, o.caches as ReturnType<typeof memory>).o;
    expect(await text(respond(off, get(at('index.html?seed=3'), 'navigate')))).toBe(`cached ${at('index.html')}`);
  });

  it('fails a navigation offline when nothing was installed', async () => {
    const { o } = offline(down);
    await expect(respond(o, get(at(''), 'navigate'))).rejects.toThrow(/Failed to fetch/);
  });

  it('asks the network first for revision.txt and capabilities.json, without storing the answer', async () => {
    const { o, caches } = offline(async () => new Response('live'));
    await precache(o, ['revision.txt']);
    expect(await text(respond(o, get(at('revision.txt'))))).toBe('live');
    const off = offline(down, caches).o;
    expect(await text(respond(off, get(at('revision.txt?t=1'))))).toBe(`cached ${at('revision.txt')}`);
    await expect(respond(off, get(at('capabilities.json')))).rejects.toThrow(/Failed to fetch/);
  });

  it('answers an error page of the network with the copy this build installed', async () => {
    const { o, caches } = offline(async () => new Response('gone', { status: 503 }));
    await precache(o, ['capabilities.json', 'index.html']);
    expect(await text(respond(o, get(at('capabilities.json'))))).toBe(`cached ${at('capabilities.json')}`);
    expect(await text(respond(o, get(at('#/book'), 'navigate')))).toBe(`cached ${at('index.html')}`);
    // a network-first file falls back on a 4xx as well; a navigation keeps its 404
    const missing = offline(async () => new Response('no such page', { status: 404 }), caches).o;
    expect(await text(respond(missing, get(at('capabilities.json'))))).toBe(`cached ${at('capabilities.json')}`);
    expect((await respond(missing, get(at('docs/nothing'), 'navigate')))?.status).toBe(404);
    // with no copy installed the network's own answer is still the truest one
    const bare = offline(async () => new Response('gone', { status: 404 })).o;
    expect((await respond(bare, get(at('revision.txt'))))?.status).toBe(404);
    expect(caches.store.get(o.cache)?.get(at('capabilities.json'))).toBe(`cached ${at('capabilities.json')}`);
  });

  it('passes the redirect of a navigation through rather than answering it from the cache', async () => {
    // the worker sees a navigation's redirect as an opaque redirect: status 0, not ok
    const redirect = { ok: false, status: 0, type: 'opaqueredirect' } as unknown as Response;
    const { o } = offline(async () => redirect);
    await precache(o, ['index.html']);
    expect(await respond(o, get(at('docs'), 'navigate'))).toBe(redirect);
  });

  it('answers from the cache when the network hangs, and waits for it when nothing is cached', async () => {
    const never = () => new Promise<Response>(() => undefined);
    const { o } = offline(never);
    o.timeout = 20;
    await precache(o, ['capabilities.json']);
    expect(await text(respond(o, get(at('capabilities.json'))))).toBe(`cached ${at('capabilities.json')}`);
    const slow = offline(() => new Promise((r) => setTimeout(() => r(new Response('slow but live')), 60))).o;
    slow.timeout = 20;
    expect(await text(respond(slow, get(at('revision.txt'))))).toBe('slow but live');
    // a network that fails after the timeout, with nothing cached, fails the request
    const late = offline(() => new Promise((_, no) => setTimeout(() => no(new TypeError('Failed to fetch')), 40))).o;
    late.timeout = 10;
    await expect(respond(late, get(at('revision.txt')))).rejects.toThrow(/Failed to fetch/);
  });

  it('waits NETWORK_TIMEOUT_MS by default, a few seconds', () => {
    expect(NETWORK_TIMEOUT_MS).toBeGreaterThanOrEqual(1000);
    expect(NETWORK_TIMEOUT_MS).toBeLessThanOrEqual(10000);
  });

  it('answers hashed assets from the cache first and keeps what it had to fetch', async () => {
    const fetcher = vi.fn(async (req: Request) => (req.url.endsWith('missing.js')
      ? new Response('gone', { status: 404 }) : new Response(`net ${req.url}`)));
    const { o, caches } = offline(fetcher);
    await precache(o, ['assets/a.js']);
    expect(await text(respond(o, get(at('assets/a.js'))))).toBe(`cached ${at('assets/a.js')}`);
    expect(fetcher).not.toHaveBeenCalled();
    expect(await text(respond(o, get(at('assets/b.js'))))).toBe(`net ${at('assets/b.js')}`);
    expect(caches.store.get(o.cache)?.get(at('assets/b.js'))).toBe(`net ${at('assets/b.js')}`);
    expect((await respond(o, get(at('assets/missing.js'))))?.status).toBe(404);
    expect(caches.store.get(o.cache)?.has(at('assets/missing.js'))).toBe(false);
  });
});

describe('registration', () => {
  it('registers sw.js at the base, scoped to it, and reports a browser without workers', async () => {
    const register = vi.fn(async () => ({ waiting: null, installing: null, update: async () => undefined }));
    const nav = { serviceWorker: { register } } as unknown as Pick<Navigator, 'serviceWorker'>;
    expect(await registerOffline(nav, './', 'https://korczis.github.io/algoglyph/#/book')).toBe(true);
    expect(register).toHaveBeenCalledWith(at(SW_FILE), { scope: SCOPE });
    expect(await registerOffline({} as Pick<Navigator, 'serviceWorker'>, './', SCOPE)).toBe(false);
    expect(await registerOffline(undefined, './', SCOPE)).toBe(false);
  });

  it('warns, never throws, when the browser refuses the worker', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const nav = { serviceWorker: { register: () => Promise.reject(new Error('insecure')) } };
    expect(await registerOffline(nav as unknown as Pick<Navigator, 'serviceWorker'>, '/algoglyph/', 'https://x.test/algoglyph/'))
      .toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/insecure/));
    warn.mockRestore();
  });
});

describe('a new build takes over at page start (issue #108)', () => {
  const worker = (state = 'installing') => {
    const listeners: (() => void)[] = [];
    return {
      state, postMessage: vi.fn(),
      addEventListener: (_: string, fn: () => void) => { listeners.push(fn); },
      become(next: string) { this.state = next; for (const fn of listeners) fn(); },
    };
  };

  it('tells a waiting worker to skip waiting, after the update check this load starts', async () => {
    const waiting = worker('installed');
    const order: string[] = [];
    const reg = {
      waiting, installing: null,
      update: async () => { order.push('update'); },
    } as unknown as Registration;
    waiting.postMessage.mockImplementation(() => order.push('post'));
    await adoptUpdate(reg);
    expect(waiting.postMessage).toHaveBeenCalledWith(SKIP_WAITING);
    expect(order).toEqual(['update', 'post']);
  });

  it('tells an installing worker once it is installed, and a failed check changes nothing', async () => {
    const installing = worker();
    const reg = { waiting: null, installing, update: () => Promise.reject(new Error('offline')) };
    await adoptUpdate(reg as unknown as Registration);
    expect(installing.postMessage).not.toHaveBeenCalled();
    installing.become('redundant');
    expect(installing.postMessage).not.toHaveBeenCalled();
    installing.become('installed');
    expect(installing.postMessage).toHaveBeenCalledWith(SKIP_WAITING);
  });

  it('reports a registration a blocking browser resolved with nothing, without throwing', async () => {
    const nav = { serviceWorker: { register: async () => undefined } };
    expect(await registerOffline(nav as unknown as Pick<Navigator, 'serviceWorker'>, './', SCOPE)).toBe(true);
  });

  it('reloads a page the old worker controlled once the new worker takes over, and only then', async () => {
    const page = (controller: unknown) => {
      let change: (() => void) | undefined;
      const container = {
        controller,
        addEventListener: vi.fn((type: string, fn: () => void) => { if (type === 'controllerchange') change = fn; }),
      };
      return { container: container as unknown as Container, change: () => change?.() };
    };
    const reload = vi.fn();
    const old = page({});
    await adoptUpdate({ waiting: worker('installed'), installing: null, update: async () => undefined } as unknown as Registration, old.container, reload);
    expect(reload).not.toHaveBeenCalled();
    old.change();
    expect(reload).toHaveBeenCalledTimes(1);
    // the first visit: no worker controlled the page, so the new one claiming it is no reason to reload
    const first = page(null);
    await adoptUpdate({ waiting: null, installing: worker(), update: async () => undefined } as unknown as Registration, first.container, reload);
    first.change();
    expect(reload).toHaveBeenCalledTimes(1);
    // nothing to adopt: no listener at all
    const idle = page({});
    await adoptUpdate({ waiting: null, installing: null, update: async () => undefined } as unknown as Registration, idle.container, reload);
    expect(idle.container.addEventListener).not.toHaveBeenCalled();
  });

  it('registers, then adopts the update', async () => {
    const waiting = worker('installed');
    const nav = { serviceWorker: { register: async () => ({ waiting, installing: null, update: async () => undefined }) } };
    expect(await registerOffline(nav as unknown as Pick<Navigator, 'serviceWorker'>, './', SCOPE)).toBe(true);
    expect(waiting.postMessage).toHaveBeenCalledWith(SKIP_WAITING);
  });
});

describe('a lost chunk of an older build reloads the tab once (issue #108)', () => {
  const tab = (store: Map<string, string> | null) => {
    let handler: ((e: Event) => void) | undefined;
    const reload = vi.fn();
    const sessionStorage = store
      ? { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } }
      : { getItem: () => { throw new Error('denied'); }, setItem: () => undefined };
    const win = {
      addEventListener: (type: string, fn: (e: Event) => void) => { if (type === 'vite:preloadError') handler = fn; },
      location: { reload }, sessionStorage,
    } as unknown as Pick<Window, 'addEventListener' | 'location' | 'sessionStorage'>;
    const fire = () => { const e = new Event('vite:preloadError', { cancelable: true }); handler?.(e); return e.defaultPrevented; };
    return { win, reload, fire };
  };

  it('reloads on the first failure and lets a second one within the guard surface', () => {
    const store = new Map<string, string>();
    let t = 1_000_000;
    const { win, reload, fire } = tab(store);
    reloadOnStaleChunk(win, () => t);
    expect(fire()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(store.get(STALE_CHUNK_KEY)).toBe(String(t));
    t += STALE_CHUNK_GUARD_MS - 1;
    expect(fire()).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
    t += 1;
    expect(fire()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('never reloads without sessionStorage, so it cannot loop', () => {
    const { win, reload, fire } = tab(null);
    reloadOnStaleChunk(win, () => 5);
    expect(() => fire()).toThrow('denied');
    expect(reload).not.toHaveBeenCalled();
  });
});
