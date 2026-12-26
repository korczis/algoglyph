// The update section of the browser gate (scripts/audit-ui.mjs --only update, issue #108): a
// returning reader gets the new build's service worker, not the one their first visit installed.
//
// One server serves build A (the built site) and then build B: the same files under another
// revision, whose sw.js, revision.txt and MCP server card name B and whose card lists one tool
// fewer, so every answer says which build gave it. A page opens A and the worker takes control;
// a second tab of A stays open, as a reader's other tab does; the server switches to B and the
// first tab reloads. Within UPDATE_MS the route `<base>/mcp` in both tabs must answer from B's
// worker with B's card, the first tab must reload itself once (not in a loop) and list B's tools
// with a 200, no worker may be left waiting, B's cache must be there, and the #/mcp page must say
// B answered it. Before that, a planted B whose worker ignores the page's message
// must stay waiting, so the gate is proved to refuse a worker that never takes over.
//
// A lost chunk (src/core/offline.ts reloadOnStaleChunk): a page of the built site whose lazily
// loaded chunks fail to load reloads once on `vite:preloadError`, and a second failure within the
// guard does not reload again.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { headers, request } from './mcp.mjs';
import { cover } from './v8-coverage.mjs';

/** How long a new build's worker may take to install (the whole precache) and take control. */
const UPDATE_MS = 120000;
/** After the takeover, how long the route may take to answer from the new worker. */
const ROUTE_MS = 30000;
/** After a planted worker is waiting, how long it is watched for a takeover that must not come. */
const PLANTED_WATCH_MS = 4000;
/** The message the page posts (src/core/offline.ts SKIP_WAITING); the planted B listens for another. */
const SKIP = 'skip-waiting';

/** Build B's files, derived from A's: only what names the build changes. */
export function buildB(dist, { planted = false } = {}) {
  const revA = readFileSync(join(dist, 'revision.txt'), 'utf8').trim();
  const revB = `${revA}-b`;
  let sw = readFileSync(join(dist, 'sw.js'), 'utf8');
  if (!sw.includes(revA)) throw new Error(`sw.js does not name the revision ${revA}`);
  sw = sw.replaceAll(revA, revB);
  if (planted) sw = sw.replaceAll(SKIP, `${SKIP}-planted`);
  const card = JSON.parse(readFileSync(join(dist, 'mcp/server.json'), 'utf8'));
  const names = card.tools.names.slice(0, -1);
  const cardB = JSON.stringify({ ...card, revision: revB, tools: { ...card.tools, count: names.length, names } });
  return {
    revA, revB, toolsA: card.tools.count, toolsB: names.length,
    files: { 'sw.js': sw, 'revision.txt': `${revB}\n`, 'mcp/server.json': cardB, '.well-known/mcp.json': cardB },
  };
}

/** A server of A until `serveB()`, then of B; `serve` answers every file B does not change. */
async function twoBuilds(serve, b) {
  let onB = false;
  const srv = createServer((req, res) => {
    const path = decodeURIComponent((req.url ?? '/').split('?')[0]).replace(/^\/+/, '');
    if (onB && path in b.files) {
      res.writeHead(200, { 'content-type': path.endsWith('.js') ? 'text/javascript' : path.endsWith('.json') ? 'application/json' : 'text/plain' });
      res.end(b.files[path]);
      return;
    }
    serve(req, res);
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return { srv, url: `http://127.0.0.1:${srv.address().port}/`, serveB: () => { onB = true; } };
}

/** In the page: the worker's answer at the MCP route (who answered, the card's revision and tool count). */
const routeAnswer = (p) => p.evaluate(async () => {
  const r = await fetch('mcp', { cache: 'no-store' });
  const card = await r.json().catch(() => ({}));
  return { by: r.headers.get('x-algoglyph-mcp') ?? '', revision: card.revision ?? '', tools: card.tools?.count ?? -1 };
});

/** In the page: wait until a worker controls it. */
const controlled = (p) => p.evaluate(async (ms) => {
  const timeout = new Promise((r) => setTimeout(() => r(false), ms));
  if (!(await Promise.race([navigator.serviceWorker.ready.then(() => true), timeout]))) return false;
  if (navigator.serviceWorker.controller) return true;
  return Promise.race([new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', () => r(true), { once: true })), timeout]);
}, UPDATE_MS);

/** Poll `fn` until it returns a truthy value or `ms` passes; returns the last value. */
async function poll(fn, ms) {
  const end = Date.now() + ms;
  let v;
  do {
    v = await fn().catch(() => null);
    if (v?.ok) return v;
    await new Promise((r) => setTimeout(r, 500));
  } while (Date.now() < end);
  return v;
}

/** One reader's visit of A, then of B; returns what the first tab's route answered at the end. */
async function visit({ browser, serve, dist, page, fail, where, planted, viewport, theme }) {
  const b = buildB(dist, { planted });
  const { srv, url, serveB } = await twoBuilds(serve, b);
  const ctx = await browser.newContext({ viewport, colorScheme: theme, reducedMotion: 'no-preference' });
  try {
    const p = await page(ctx, where);
    await p.goto(url, { waitUntil: 'load' });
    if (!(await controlled(p))) { fail(where, 'no service worker took control of build A'); return null; }
    const a = await routeAnswer(p);
    if (!a.by.includes(`revision=${b.revA}`) || a.tools !== b.toolsA) fail(where, `build A's route answered ${JSON.stringify(a)}`);
    // the reader's other tab, still on A
    const other = await page(ctx, `${where} other tab`);
    await other.goto(url, { waitUntil: 'load' });
    await controlled(other);
    serveB();
    await p.reload({ waitUntil: 'load' });
    // the reloaded page starts under A's worker; when B's takes over, the page reloads itself once
    let loads = 0;
    p.on('load', () => { loads++; });
    if (planted) {
      const waiting = await poll(() => p.evaluate(async () => ({ ok: Boolean((await navigator.serviceWorker.getRegistration())?.waiting) })), UPDATE_MS);
      if (!waiting?.ok) { fail(where, 'the planted build B never installed'); return null; }
      await new Promise((r) => setTimeout(r, PLANTED_WATCH_MS));
      return { ...(await routeAnswer(p)), revB: b.revB };
    }
    // The takeover is read from the page's own reload, and the route is asked only after it. Asking the
    // route meanwhile keeps A's worker at work, and Chrome lets a replaced worker finish for up to
    // five minutes: asked twice a second, 5 of 143 visits waited those 300 s; not asked, 0 of 328.
    await poll(async () => ({ ok: loads >= 1 }), UPDATE_MS);
    const got = await poll(async () => {
      const x = await routeAnswer(p);
      return { ...x, ok: x.by.includes(`revision=${b.revB}`) };
    }, loads ? ROUTE_MS : 0);
    if (!got?.ok) {
      const reg = await p.evaluate(async () => {
        const r = await navigator.serviceWorker.getRegistration();
        return `active ${r?.active?.state ?? 'none'}, waiting ${r?.waiting?.state ?? 'none'}, installing ${r?.installing?.state ?? 'none'}`;
      }).catch((e) => String(e));
      fail(where, `after a reload on build B the route still answers from ${got?.by ?? 'nothing'} (the new worker never took over; ${reg})`);
      return got;
    }
    if (got.revision !== b.revB || got.tools !== b.toolsB) fail(where, `B's worker answered A's card: revision ${got.revision}, ${got.tools} tools (B: ${b.revB}, ${b.toolsB})`);
    // the page reloads itself once B's worker controls it, then lists B's tools with a 200
    const settled = await poll(async () => ({ ok: loads >= 1 && await p.evaluate(() => document.readyState === 'complete') }), 30000);
    if (!settled?.ok) fail(where, 'the page did not reload itself when B\'s worker took over');
    const message = request(1, 'tools/list');
    const list = await p.evaluate(async ([line, h]) => {
      const r = await fetch('mcp', { method: 'POST', headers: h, body: line });
      const body = await r.json().catch(() => ({}));
      return { status: r.status, by: r.headers.get('x-algoglyph-mcp') ?? '', tools: body.result?.tools?.length ?? -1 };
    }, [JSON.stringify(message), headers(message)]);
    const listed = JSON.parse(readFileSync(join(dist, 'mcp/tools.json'), 'utf8')).tools.length;
    if (list.status !== 200 || !list.by.includes(`revision=${b.revB}`) || list.tools !== listed) {
      fail(where, `tools/list after the update answered ${list.status} from ${list.by} with ${list.tools} tools (B's lab lists ${listed})`);
    }
    if (loads > 2) fail(where, `the page loaded ${loads} times after the reload: it reloads in a loop`);
    const o = await routeAnswer(other);
    if (!o.by.includes(`revision=${b.revB}`)) fail(where, `the other tab is still answered by ${o.by}`);
    const state = await p.evaluate(async () => ({
      waiting: Boolean((await navigator.serviceWorker.getRegistration())?.waiting),
      caches: (await caches.keys()).filter((n) => n.startsWith('algoglyph-offline-')),
    }));
    if (state.waiting) fail(where, 'a worker is still waiting after the update');
    // B's cache answers; A's was pruned when B activated. A request A's worker still held then
    // may open A's cache again, an orphan the next build's activation prunes, so it is not judged.
    if (!state.caches.includes(`algoglyph-offline-${b.revB}`)) fail(where, `B's cache is missing: ${state.caches.join(', ')}`);
    // the reader's #/mcp page says B answered
    await p.goto(`${url}#/mcp`);
    const fact = await p.waitForFunction((rev) => {
      const by = document.querySelector('[data-mcp-fact="answered-by"]')?.textContent ?? '';
      return by.includes(`revision=${rev}`) && by;
    }, b.revB, { timeout: 60000 }).then(() => true, () => false);
    if (!fact) fail(where, `#/mcp does not say build B answered: ${await p.textContent('[data-mcp-fact="answered-by"]').catch(() => 'no fact')}`);
    return got;
  } finally {
    await ctx.close();
    await new Promise((r) => { srv.close(r); srv.closeAllConnections(); });
  }
}

/**
 * A built page whose lazy chunks fail: it asks to reload once, and not again within the guard.
 * The reload it asks for is held by a beforeunload the gate refuses, so the handler's lines are
 * counted before any document goes away (V8 drops a document's counts when it navigates); the
 * gate then reloads the page itself. Every wait is bounded and fails by name.
 */
async function staleChunk({ browser, serve, fail, log, where, viewport, theme }) {
  const srv = createServer(serve);
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${srv.address().port}/`;
  // no worker here: page.route must see every request
  const ctx = await browser.newContext({ viewport, colorScheme: theme, serviceWorkers: 'block' });
  try {
    const p = await ctx.newPage();
    await cover(p);
    p.setDefaultTimeout(30000);
    let loads = 0;
    let asked = 0;
    p.on('load', () => { loads++; });
    p.on('dialog', (d) => {
      if (d.type() === 'beforeunload') asked++;
      d.dismiss().catch(() => undefined);
    });
    const hold = () => p.evaluate(() => {
      window.__holdUnload = (e) => { e.preventDefault(); e.returnValue = ''; };
      addEventListener('beforeunload', window.__holdUnload);
    });
    await p.goto(url, { waitUntil: 'load' });
    await p.waitForTimeout(1500);
    // every chunk the landing page loaded is kept; any other is gone, as an old build's chunk is
    // once the new build's worker pruned its cache and the server serves the new build only
    const kept = new Set(await p.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name)));
    let refused = 0;
    await p.route(/\/assets\/[^/]+\.js$/, (r) => {
      if (kept.has(r.request().url())) return r.continue();
      refused++;
      return r.abort();
    });
    await hold();
    // a key press is the user activation Chrome wants before it shows a beforeunload dialog
    await p.keyboard.press('Shift');
    await p.evaluate(() => { location.hash = '#/mcp'; });
    const first = await poll(async () => ({ ok: asked >= 1 }), 30000);
    const stamped = await p.evaluate(() => sessionStorage.getItem('algoglyph-stale-chunk-reload')).catch(() => null);
    log(`${where}: ${refused} chunk request(s) refused, ${asked} reload(s) asked, ${loads} load(s)`);
    if (!refused) { fail(where, '#/mcp asked for no chunk the landing page had not loaded, so nothing was lost'); return; }
    if (!first?.ok || !stamped) { fail(where, `a lost chunk did not ask to reload the page (asked ${asked}, guard ${stamped ?? 'unset'}, ${loads} load(s))`); return; }
    // the reload it asked for, done by the gate: the same chunk fails again, and the guard keeps
    // the page from reloading in a loop
    await p.evaluate(() => removeEventListener('beforeunload', window.__holdUnload));
    await p.reload({ waitUntil: 'load' });
    const before = loads;
    await p.waitForTimeout(6000);
    if (loads !== before) fail(where, `the second lost chunk within the guard reloaded the page again (${loads - before} more load(s))`);
  } finally {
    await ctx.close();
    await new Promise((r) => { srv.close(r); srv.closeAllConnections(); });
  }
}

/** A step that has not finished in `ms` fails by name instead of holding the gate. */
async function within(ms, where, fail, step) {
  let timer;
  const late = new Promise((r) => { timer = setTimeout(() => r('late'), ms); });
  try {
    const got = await Promise.race([step(), late]);
    if (got === 'late') fail(where, `did not finish in ${ms / 1000} s`);
    return got === 'late' ? null : got;
  } catch (e) {
    fail(where, `stopped: ${String(e?.message ?? e).split('\n')[0]}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** The section: the planted control, the update, the lost chunk. */
export async function auditUpdate({ browser, serve, dist, label, page, fail, log, width, height, theme }) {
  const viewport = { width, height };
  const where = `${label} update`;
  log(where);
  // a visit waits UPDATE_MS for the install at most twice, plus its pages
  const VISIT_MS = 3 * UPDATE_MS + 60000;
  const control = [];
  const planted = await within(VISIT_MS, `${where} (planted)`, fail, () => visit({
    browser, serve, dist, page, fail: (w, what) => control.push(`${w}: ${what}`), where: `${where} (planted)`, planted: true, viewport, theme,
  }));
  if (control.length) for (const c of control) fail(`${where} negative control`, c);
  else if (!planted || planted.by.includes(`revision=${planted.revB}`)) {
    fail(`${where} negative control`, `a build B whose worker ignores the page took over anyway: ${planted?.by ?? 'no answer'}`);
  }
  await within(VISIT_MS, where, fail, () => visit({ browser, serve, dist, page, fail, where, planted: false, viewport, theme }));
  await within(120000, `${where} lost chunk`, fail, () => staleChunk({ browser, serve, fail, log, where: `${where} lost chunk`, viewport, theme }));
}
