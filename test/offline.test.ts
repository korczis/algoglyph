import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import {
  adoptUpdate, CACHE_PREFIX, cacheName, FALLBACK, FILL, fill, FILL_WIDTH, heard, installTooHeavy, KEPT, LAZY, NETWORK_FIRST, NETWORK_TIMEOUT_MS,
  precache, precacheList, prune, registerOffline, reloadOnStaleChunk, respond, shellList, SKIP_WAITING,
  STALE_CHUNK_GUARD_MS, STALE_CHUNK_KEY, staleCaches, steady, strategy, SW_FILE, TRIES,
  type CacheLike, type Container, type Offline, type Registration, type StorageLike,
} from '../src/core/offline';
import { NAMES_FILE_PATH } from '../src/ide/model';
import { DIAGRAMS_DIR } from '../scripts/lib/vite-diagrams.mjs';
import { distFiles, documentFiles } from '../scripts/lib/vite-offline.mjs';

const SCOPE = 'https://korczis.github.io/algoglyph/';
const at = (p: string) => `${SCOPE}${p}`;

/** CacheStorage in memory: a cache maps a URL without its query to a response body. */
function memory(): StorageLike & { store: Map<string, Map<string, string>> } {
  const store = new Map<string, Map<string, string>>();
  const key = (r: Request | string) => (typeof r === 'string' ? r : r.url);
  return {
    store,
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
        async keys() { return [...m.keys()].map((url) => ({ url })); },
      };
      return cache;
    },
    async keys() { return [...store.keys()]; },
    async delete(name) { return store.delete(name); },
  };
}

function offline(fetcher: (req: Request) => Promise<Response>, caches = memory()) {
  const o: Offline = { caches, fetch: fetcher, cache: cacheName('abc123'), scope: SCOPE, pause: 0 };
  return { o, caches };
}
/** This build's cache as an install left it: each file answers `cached <url>`, whatever the network says. */
async function installed(o: Offline, files: readonly string[]): Promise<void> {
  const cache = await o.caches.open(o.cache);
  for (const p of files) await cache.put(at(p), new Response(`cached ${at(p)}`));
}
const down = () => Promise.reject(new TypeError('Failed to fetch'));
// a plain object: the Request constructor refuses mode 'navigate', which only a browser creates
const get = (url: string, mode = 'cors') => (mode === 'cors' ? new Request(url) : { url, method: 'GET', mode } as unknown as Request);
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

describe('a first visit installs the shell, and the rest follows', () => {
  const build = [FALLBACK, ...NETWORK_FIRST, 'assets/index-a.js', 'assets/lab-b.wasm', 'assets/plate-c.js', 'assets/plate-d.js'];

  it('holds the document\'s own files and the named ones, and no plate', () => {
    expect(shellList(build, ['assets/index-a.js'], ['assets/lab-b.wasm']))
      .toEqual(['assets/index-a.js', 'assets/lab-b.wasm', 'capabilities.json', FALLBACK, 'revision.txt'].sort());
  });

  it('refuses a file the build does not have, so a renamed one is not lost in silence', () => {
    expect(() => shellList(build, ['assets/gone.js'])).toThrow('the build has no assets/gone.js');
  });

  it('refuses an install over either limit and names both', () => {
    expect(installTooHeavy(10, 100, { files: 10, bytes: 100 })).toBeNull();
    expect(installTooHeavy(11, 100, { files: 10, bytes: 100 })).toMatch(/11 files, at most 10 \(/);
    expect(installTooHeavy(11, 101, { files: 10, bytes: 100 })).toMatch(/11 files, at most 10 and 101 bytes, at most 100/);
  });

  it('reads the document\'s files from the bundle: static imports, styles and assets, nothing behind import()', () => {
    const chunk = (fileName: string, over: object = {}) => ({ type: 'chunk', fileName, isEntry: false, imports: [], dynamicImports: [], ...over });
    const bundle = Object.fromEntries([
      chunk('index.js', { isEntry: true, imports: ['shared.js'], dynamicImports: ['plate.js'], viteMetadata: { importedCss: new Set(['index.css']), importedAssets: new Set(['font.woff2']) } }),
      chunk('shared.js', { imports: ['index.js'] }), chunk('plate.js'),
      { type: 'asset', fileName: 'index.css' }, { type: 'asset', fileName: 'font.woff2' }, { type: 'asset', fileName: 'other.png' },
    ].map((c) => [c.fileName, c]));
    expect(documentFiles(bundle as never)).toEqual(['font.woff2', 'index.css', 'index.js', 'shared.js']);
  });

  it('fills what is missing past the HTTP cache, a few at a time, and fetches nothing twice', async () => {
    let now = 0;
    let most = 0;
    const asked: string[] = [];
    const { o, caches } = offline(async (req) => {
      asked.push(req.url);
      expect(req.cache).toBe('reload');
      most = Math.max(most, ++now);
      await new Promise((f) => { setTimeout(f, 1); });
      now -= 1;
      return new Response('net');
    });
    await installed(o, [FALLBACK]);
    const plates = Array.from({ length: 12 }, (_, k) => `assets/plate-${k}.js`);
    expect(await fill(o, [FALLBACK, ...plates])).toEqual([]);
    expect(asked.sort()).toEqual(plates.map(at).sort());
    expect(most).toBe(FILL_WIDTH);
    expect(await fill(o, [FALLBACK, ...plates])).toEqual([]);
    expect(asked).toHaveLength(plates.length);
    expect(caches.store.get(o.cache)!.get(at('assets/plate-3.js'))).toBe('net');
  });

  it('installs through a busy answer, and fails by name on a file that stays away', async () => {
    const seen = new Map<string, number>();
    const { o, caches } = offline(async (req) => {
      const n = (seen.get(req.url) ?? 0) + 1;
      seen.set(req.url, n);
      if (req.url.endsWith('gone.js')) return new Response('', { status: 404 });
      return new Response('net', { status: n < TRIES ? 429 : 200 });
    });
    await precache(o, [FALLBACK]);
    expect(seen.get(at(FALLBACK))).toBe(TRIES);
    expect(caches.store.get(o.cache)!.get(at(FALLBACK))).toBe('net');
    await expect(precache(o, ['gone.js'])).rejects.toThrow('gone.js answered HTTP 404');
    expect(seen.get(at('gone.js'))).toBe(1);
  });

  it('asks again after a failure or a silence, and gives the last word after TRIES', async () => {
    let n = 0;
    expect(await (await steady(async () => { if (++n < 2) throw new TypeError('Failed to fetch'); return new Response('ok'); }, 0)).text()).toBe('ok');
    const silent = vi.fn((s: AbortSignal) => new Promise<Response>((_, no) => { s.addEventListener('abort', () => no(s.reason as Error)); }));
    await expect(steady(silent, 0, 5)).rejects.toThrow('no answer in 5 ms');
    expect(silent).toHaveBeenCalledTimes(TRIES);
    expect((await steady(async () => new Response('', { status: 503 }), 0)).status).toBe(503);
  });

  it('asks again only after a silence: a failure is told at once, and the last silence too', async () => {
    const never = (s: AbortSignal) => new Promise<Response>((_, no) => { s.addEventListener('abort', () => no(s.reason as Error)); });
    let n = 0;
    expect(await (await heard((s) => (++n < 2 ? never(s) : Promise.resolve(new Response('ok'))), 5)).text()).toBe('ok');
    const fails = vi.fn(down);
    await expect(heard(fails, 5)).rejects.toThrow('Failed to fetch');
    expect(fails).toHaveBeenCalledTimes(1);
    const silent = vi.fn(never);
    await expect(heard(silent, 5)).rejects.toThrow('no answer in 5 ms');
    expect(silent).toHaveBeenCalledTimes(TRIES);
  });

  it('a file whose first request is never answered reaches the page that asked, and is kept', async () => {
    let n = 0;
    const { o, caches } = offline((req) => (++n < 2
      ? new Promise((_, no) => { req.signal.addEventListener('abort', () => no(req.signal.reason as Error)); })
      : Promise.resolve(new Response('net'))));
    o.answer = 5;
    expect(await text(respond(o, get(at('assets/contract-1a.js'))))).toBe('net');
    expect(caches.store.get(o.cache)!.get(at('assets/contract-1a.js'))).toBe('net');
    expect(n).toBe(2);
  });

  it('names what the server refused, keeps no error page, and goes on to the next file', async () => {
    const { o, caches } = offline(async (req) => new Response('x', { status: req.url.endsWith('c.js') ? 200 : req.url.endsWith('a.js') ? 503 : 404 }));
    expect(await fill(o, ['b.js', 'a.js', 'c.js'])).toEqual(['a.js', 'b.js']);
    expect([...caches.store.get(o.cache)!.keys()]).toEqual([at('c.js')]);
  });

  it('ends without a network, asking for no further file, and the next run goes on', async () => {
    let up = false;
    const asked = new Set<string>();
    const { o } = offline(async (req) => { asked.add(req.url); if (!up) throw new TypeError('Failed to fetch'); return new Response('x'); });
    const files = Array.from({ length: 40 }, (_, k) => `f${String(k).padStart(2, '0')}.js`);
    expect(await fill(o, files)).toEqual(files);
    expect(asked.size).toBe(FILL_WIDTH);
    up = true;
    expect(await fill(o, files)).toEqual([]);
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
    const asked: Request[] = [];
    const { o, caches } = offline(async (r) => { asked.push(r); return new Response('new'); });
    await caches.open(cacheName('old'));
    await caches.open('someone-else');
    await precache(o, ['index.html', 'assets/a.js']);
    expect(asked.map((r) => [r.url, r.cache])).toEqual([[at('index.html'), 'reload'], [at('assets/a.js'), 'reload']]);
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
    await installed(o, ['index.html']);
    expect(await text(respond(o, get(at('#/book'), 'navigate')))).toBe('fresh page');
    const off = offline(down, o.caches as ReturnType<typeof memory>).o;
    expect(await text(respond(off, get(at('index.html?seed=3'), 'navigate')))).toBe(`cached ${at('index.html')}`);
  });

  it('answers the Czech app from its own page, and before the fill brought it leads to the English one', async () => {
    const { o } = offline(down);
    await installed(o, ['index.html']);
    const early = await respond(o, get(at('cs/'), 'navigate'));
    expect([early?.status, early?.headers.get('location')]).toEqual([302, at('')]);
    await installed(o, ['cs/index.html']);
    expect(await text(respond(o, get(at('cs/'), 'navigate')))).toBe(`cached ${at('cs/index.html')}`);
    expect(await text(respond(o, get(at('cs/index.html?seed=3'), 'navigate')))).toBe(`cached ${at('cs/index.html')}`);
  });

  it('leads the page of a route to that route of the app, whose files are found from its own address', async () => {
    const { o } = offline(down);
    await installed(o, ['index.html']);
    const to = async (p: string) => (await respond(o, get(at(p), 'navigate')))?.headers.get('location');
    expect(await to('p/quicksort/')).toBe(at('#/p/quicksort'));
    expect(await to('c/graphs/search/index.html?seed=3')).toBe(at('#/c/graphs/search?seed=3'));
    expect(await to('cs/p/quicksort/')).toBe(at('#/p/quicksort'));
    expect(await to('papers/some-paper/')).toBe(at(''));
    await installed(o, ['cs/index.html']);
    expect(await to('cs/p/quicksort/')).toBe(at('cs/#/p/quicksort'));
  });

  it('fails a navigation offline when nothing was installed', async () => {
    const { o } = offline(down);
    await expect(respond(o, get(at(''), 'navigate'))).rejects.toThrow(/Failed to fetch/);
  });

  it('asks the network first for revision.txt and capabilities.json, without storing the answer', async () => {
    const { o, caches } = offline(async () => new Response('live'));
    await installed(o, ['revision.txt']);
    expect(await text(respond(o, get(at('revision.txt'))))).toBe('live');
    const off = offline(down, caches).o;
    expect(await text(respond(off, get(at('revision.txt?t=1'))))).toBe(`cached ${at('revision.txt')}`);
    await expect(respond(off, get(at('capabilities.json')))).rejects.toThrow(/Failed to fetch/);
  });

  it('answers an error page of the network with the copy this build installed', async () => {
    const { o, caches } = offline(async () => new Response('gone', { status: 503 }));
    await installed(o, ['capabilities.json', 'index.html']);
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
    await installed(o, ['index.html']);
    expect(await respond(o, get(at('docs'), 'navigate'))).toBe(redirect);
  });

  it('answers from the cache when the network hangs, and waits for it when nothing is cached', async () => {
    const never = () => new Promise<Response>(() => undefined);
    const { o } = offline(never);
    o.timeout = 20;
    await installed(o, ['capabilities.json']);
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
    await installed(o, ['assets/a.js']);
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
    const nav = { serviceWorker: { register, ready: new Promise(() => undefined) } } as unknown as Pick<Navigator, 'serviceWorker'>;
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
    const active = worker('activated');
    let ready: (r: unknown) => void = () => undefined;
    const nav = { serviceWorker: {
      register: async () => ({ waiting, installing: null, update: async () => undefined }),
      ready: new Promise((f) => { ready = f; }),
    } };
    expect(await registerOffline(nav as unknown as Pick<Navigator, 'serviceWorker'>, './', SCOPE)).toBe(true);
    expect(waiting.postMessage).toHaveBeenCalledWith(SKIP_WAITING);
    // the rest of the build is asked for once a worker is active, not before
    expect(active.postMessage).not.toHaveBeenCalled();
    ready({ active });
    await vi.waitFor(() => expect(active.postMessage).toHaveBeenCalledWith(FILL));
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
