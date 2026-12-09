import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import {
  CACHE_PREFIX, cacheName, FALLBACK, precache, precacheList, prune, registerOffline, respond,
  staleCaches, strategy, SW_FILE, type CacheLike, type Offline, type StorageLike,
} from '../src/core/offline';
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
    const register = vi.fn(async () => ({}));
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
