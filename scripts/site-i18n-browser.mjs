#!/usr/bin/env node
// The bilingual site in a real browser (rule project.bilingual-site), at phone and desktop width:
//   node scripts/site-i18n-browser.mjs --dist dist        the build, served as Pages serves it
//   node scripts/site-i18n-browser.mjs --url <site>/      production
// The switch leads to the other language and keeps the open plate and its seed; the Czech app speaks
// Czech in its frame and its catalogue; a route's page reads without JavaScript, shows its card and
// opens the app; no page scrolls sideways, throws, or loads a file that is not there.
// What a Czech page still says in English is owed by name (catalogue/i18n/cs/texts/owed.txt and
// owed-shown.txt) or refused: the app's screens, one plate of every wing, one lab and one page of every kind
// are read in the document and in the lookup's record of canvas texts; a planted sentence in each
// must be met. Each page is then held against its English twin: a visible text or an accessible name
// that both show letter for letter is refused, also as the rest of a line the page joined, unless a table, its form or shown-names.txt says why. The switch is clicked on each and must reach its twin with the route kept.
// A disclosure without a summary is refused: the browser names it in its own language.
// The tables are then served late: no text may stand in English while they load, on a first page or
// after a link (src/main.ts wordsOf); one served later than the page waits is the control.
//   --plates opens every live plate, not one of every wing, and a livebook cell of every served capability, not of one
// AUDIT_COVERAGE=<folder> records what the pages ran (scripts/coverage.mjs).
//   --waits tries only what happens while the words load
//   --shown judges the texts only: with --url it reads a dev server, which has the app and no static page
// SHOTS=<folder> keeps a screenshot of each step; --owe writes owed-shown.txt from what was met.
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { loadCatalogue } from './lib/catalogue.mjs';
import { productionFile, productionReader } from './lib/production-fetch.mjs';
import { entryProse, judgeAlike, judgeDrawn, judgeJoined, judgeShown, OWED_FILE, packageTexts, readOwed, shape, SHOWN_FILE, TEXTS_DIR } from './lib/say.mjs';
import { settled as still } from './lib/settled.mjs';
import { alikeOf } from './lib/site-twins.mjs';
import { mainRoutes } from './lib/site-files.mjs';
import { readLocale, readUi } from './lib/site-i18n.mjs';
import { cover, flush } from './lib/v8-coverage.mjs';

const args = process.argv.slice(2);
const value = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const DIST = resolve(value('--dist') ?? 'dist');
const SHOTS = process.env.SHOTS;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.txt': 'text/plain' };
const failures = [];

async function serve() {
  const root = '/algoglyph/';
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://host');
    const path = decodeURIComponent(url.pathname);
    let file = join(DIST, path.startsWith(root) ? path.slice(root.length) : 'none');
    if (!path.endsWith('/') && existsSync(join(file, 'index.html'))) { res.writeHead(301, { location: `${path}/${url.search}` }).end(); return; }
    if (path.endsWith('/')) file = join(file, 'index.html');
    const ok = file.startsWith(DIST) && existsSync(file) && statSync(file).isFile();
    res.writeHead(ok ? 200 : 404, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(ok ? readFileSync(file) : '');
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  return { server, site: `http://127.0.0.1:${server.address().port}${root}` };
}

const { server, site } = value('--url') ? { site: value('--url') } : await serve();
const again = productionReader({ log: console.log });
const file = productionFile(site, again);
const table = async (area) => JSON.parse(await file(`cs/texts/${area}.json`));
const channel = process.env.AUDIT_CHANNEL ?? '';
const browser = await chromium.launch({ ...(channel ? { channel } : {}), headless: true });
const h1 = 'See how an algorithm works.';
const cs = readUi(process.cwd(), 'cs').texts;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

async function at(width) {
  const context = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 900 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  await cover(page);
  const check = (ok, what) => { if (!ok) failures.push(`${width} px: ${what}`); };
  page.on('pageerror', (e) => check(false, `${page.url()} threw ${e.message}`));
  // on production an answer that only says the host is busy is asked for again, and judged by what comes then
  const refused = [];
  page.on('response', (r) => { if (r.status() >= 400) refused.push([r.url(), r.status()]); });
  const step = async (name) => {
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(over <= 0, `${name} scrolls sideways by ${over} px`);
    if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}-${width}.png`) });
  };
  const head = async (want, lang) => {
    await page.locator('h1', { hasText: want.slice(0, 24) }).first().waitFor({ timeout: 60000 }).catch(() => check(false, `${page.url()} shows no heading "${want}"`));
    check(await page.evaluate(() => document.documentElement.lang) === lang, `${page.url()} is not in ${lang}`);
  };
  await page.goto(site); await head(h1, 'en'); await step('home-en');
  await page.locator('[data-lang-switch] [data-lang="cs"]').first().click();
  await page.waitForURL(`${site}cs/**`); await head(cs[h1], 'cs'); await step('home-cs');
  await page.goto(`${site}cs/#/p/quicksort?seed=7`);
  await page.getByText('Rozdělí pole podle klíče').first().waitFor({ timeout: 60000 }).catch(() => check(false, 'the Czech plate has no Czech summary'));
  await step('plate-cs');
  await page.locator('[data-lang-switch] [data-lang="en"]').first().click();
  await page.waitForURL(/\/algoglyph\/(?!cs\/).*#\/p\/quicksort\?.*seed=7/, { timeout: 60000, waitUntil: 'commit' }).catch(() => check(false, `the switch lost the plate or its seed: ${page.url()}`));
  for (const [dir, lang] of [['', 'en'], ['cs/', 'cs']]) {
    await page.goto(`${site}${dir}p/quicksort/`); await head('Quicksort', lang); await step(`page-${lang}`);
    const card = await page.evaluate(async (base) => {
      const image = new Image();
      image.src = base + new URL(document.querySelector('meta[property="og:image"]').content).pathname.replace(/^\/algoglyph\//, '');
      await image.decode().catch(() => undefined);
      return [image.naturalWidth, image.naturalHeight].join('x');
    }, site);
    check(card === '1200x630', `the ${lang} page's preview card is ${card}`);
    const low = await page.evaluate(() => [...document.querySelectorAll('[data-lang-switch] a, main a.btn-primary')].filter((a) => a.getBoundingClientRect().height < 44).length);
    check(low === 0, `${low} control(s) of the ${lang} page under 44 px`);
    await page.locator('[data-open-app]').click();
    await page.waitForURL(`${site}${dir}#/p/quicksort**`, { timeout: 60000, waitUntil: 'commit' }).catch(() => check(false, `the ${lang} page's button led to ${page.url()}`));
  }
  await page.goto(`${site}cs/p/quicksort/?seed=9`, { waitUntil: 'commit' }).catch(() => undefined);
  await page.waitForURL(/\/cs\/#\/p\/quicksort\?.*seed=9/, { timeout: 60000, waitUntil: 'commit' }).catch(() => check(false, `an address with a seed stayed at ${page.url()}`));
  for (const [url, status] of refused) {
    const then = value('--url') ? await again(url).catch((e) => ({ missing: true, status: e.message })) : { missing: true, status };
    check(!then.missing, `${url} answered ${then.status}`);
  }
  await context.close();
}

/** The app's screens, one live plate of every wing, one lab, and one static page of every kind that has a Czech twin. */
function pagesToRead(model) {
  const plates = new Map();
  for (const e of model.entries) {
    const key = args.includes('--plates') ? e.id : e.taxonomy.split('/')[0];
    if (e.status === 'live' && !plates.has(key)) plates.set(key, e.id);
  }
  // a livebook opens on any served capability: one of them, or each with --plates
  const served = JSON.parse(readFileSync('public/capabilities.json', 'utf8')).capabilities.map((c) => `#/book/cell/${c.id}`);
  const cells = args.includes('--plates') ? served : served.filter((r) => r.endsWith('.articulation-points'));
  // and a shipped livebook whose form shows where a bound value comes from
  const books = readdirSync('livebooks').filter((f) => f.endsWith('.livemd') && /"kind":"smart".*"bind":/.test(readFileSync(join('livebooks', f), 'utf8'))).sort().map((f) => `#/book/${f.replace(/\.livemd$/, '')}`);
  if (!books.length) failures.push('no shipped livebook has a form with a bound value to read');
  cells.push(...(args.includes('--plates') ? books : books.slice(0, 1)));
  // a lab shows its kernels side by side, each with a line joined from its name and its numbers
  const labs = (args.includes('--plates') ? model.labs : model.labs.slice(0, 1)).map((l) => `#/lab/${l.id}?seed=7`);
  const app = [...new Set([...mainRoutes(readFileSync('index.html', 'utf8')).map((r) => r.route), ...[...plates.values()].map((id) => `#/p/${id}?seed=7`), ...labs, ...cells, '#/ide/dijkstra'])];
  const kinds = [];
  if (existsSync(DIST)) {
    const cs = join(DIST, 'cs');
    for (const kind of readdirSync(cs, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
      if (existsSync(join(cs, kind, 'index.html'))) kinds.push(`${kind}/`);
      const below = readdirSync(join(cs, kind), { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(join(cs, kind, d.name, 'index.html'))).map((d) => d.name).sort();
      if (below.length) kinds.push(`${kind}/${below[0]}/`);
    }
  }
  return [...app, ...kinds];
}

/** In the page: the visible English that is not marked as a work, a name, code or a quotation. */
const readEnglish = () => {
  const words = /\b(the|and|is|are|of|for|with|by|from|each|every|not|its|per|or|as|that|this|when|than|which|your|an|it|in|be|was|were|has|have|at|into|where)\b/i;
  const is = (s) => /\s/.test(s) && words.test(s.replace(/\S*[_{}[\]]\S*/g, '')) && !/[ěščřžýůťďňáéíóú]/i.test(s);
  const leave = 'script,style,noscript,template,code,pre,kbd,samp,textarea,.cm-editor,[translate="no"],[lang="en"]:not([data-say-en])';
  const out = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const el = walk.currentNode.parentElement;
    const text = walk.currentNode.data.replace(/\s+/g, ' ').trim();
    if (is(text) && !el.closest(leave) && el.checkVisibility()) out.push({ text, where: 'dom' });
  }
  return out;
};

/** In the page: the disclosures without a summary, which the browser names itself, in its own language. */
const readUnnamed = () => [...document.querySelectorAll('details')].filter((d) => d.checkVisibility() && !d.querySelector(':scope > summary')?.textContent.trim()).length;

/** In the page: the texts of the forms of a livebook's cells. */
const readForms = () => [...document.querySelectorAll('[data-smart-form]')].flatMap((f) => { const out = []; const walk = document.createTreeWalker(f, NodeFilter.SHOW_TEXT); while (walk.nextNode()) out.push(walk.currentNode.data.replace(/\s+/g, ' ').trim()); return out; });

/** In the page: every text a canvas drew and the lookup had no translation for, a short label too. */
const readDrawn = () => [...globalThis.__ALGOGLYPH_SAY__?.missing ?? []].filter(([, where]) => where === 'canvas').map(([text, where]) => ({ text, where }));

/** In the page: every visible text and accessible name, a single word too. */
const readTold = () => {
  const leave = 'script,style,noscript,template,code,pre,kbd,samp,textarea,.cm-editor,[translate="no"],[lang="en"]:not(html):not([data-say-en])';
  const out = new Map();
  const put = (s, where) => { const text = s.replace(/\s+/g, ' ').trim(); if (/\p{L}{2,}/u.test(text) && !out.has(text)) out.set(text, { text, where }); };
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) { const el = walk.currentNode.parentElement; if (!el.closest(leave) && el.checkVisibility()) put(walk.currentNode.data, el.tagName.toLowerCase()); }
  const told = ['aria-label', 'aria-description', 'aria-roledescription', 'title', 'placeholder', 'alt'];
  for (const el of document.querySelectorAll(told.map((a) => `[${a}]`).join())) if (!el.closest(leave) && el.checkVisibility()) for (const a of told) if (el.hasAttribute(a)) put(el.getAttribute(a), a);
  return [...out.values()];
};
/** What `read` finds once two looks in a row find as much. */
const settled = (page, read) => still(() => page.evaluate(read), () => page.waitForTimeout(1200));

const SEARCH = 'input[type="search"]:visible';
/** Cases of halda (heap): the title of heapsort has another one. */
const CASES = ['halda', 'haldě', 'halde', 'haldami'];
const LATE_MS = 2500;
const OVER_MS = 14_000; // longer than src/main.ts TEXTS_WAIT_MS
/** Opens `from`, and `to` after it, with the tables `late` ms late: what stood in English though the lookup knows its Czech. */
async function early(from, to, late) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await context.route('**/cs/texts/**', async (r) => { await new Promise((done) => { setTimeout(done, late); }); await r.continue().catch(() => undefined); });
  await context.addInitScript(`{ const read = ${readTold}; globalThis.__EARLY__ = new Map(); let looks = 0; setInterval(() => { if (!document.body) return; globalThis.__LOOKS__ = ++looks; for (const x of read()) if (!globalThis.__EARLY__.has(x.text)) globalThis.__EARLY__.set(x.text, x.where); }, 100); }`);
  const page = await context.newPage();
  await cover(page);
  const rest = async () => { await page.waitForFunction(() => globalThis.__ALGOGLYPH_SAY__ && document.querySelector('h1'), undefined, { timeout: 120000 }); await page.waitForTimeout(late + 1500); await page.waitForLoadState('networkidle', { timeout: 60000 }).catch(() => undefined); await settled(page, readTold); };
  await page.goto(`${site}cs/${from}`, { timeout: 120000 });
  await rest();
  if (to) { await page.evaluate((h) => { location.hash = h; }, to); await rest(); }
  const out = await page.evaluate(() => ({ looks: globalThis.__LOOKS__, texts: [...globalThis.__EARLY__].filter(([t]) => { const cs = globalThis.__ALGOGLYPH_SAY__.say(t); return cs !== undefined && cs !== t; }) }));
  await flush(page);
  await context.close();
  return out;
}
async function flash() {
  let looks = 0;
  const pages = [['', '#/p/dijkstra?seed=7'], ['#/p/in-place-merge-sort?seed=7', '#/p/spinning-bodies?seed=7'], ['#/c/sorting', '#/ide/dijkstra']];
  for (const [from, to] of pages) {
    const seen = await early(from, to, LATE_MS);
    looks += seen.looks;
    for (const [text, where] of seen.texts) failures.push(`${from || 'home'} then ${to}: stood in English while its words loaded (${where}): "${text.slice(0, 160)}"`);
  }
  // a word that only a summary says finds its algorithm, from a page that had not loaded the summaries
  const found = await browser.newPage();
  await cover(found);
  const summaries = await table('summaries');
  const words = summaries.heapsort.split(' ').slice(0, 6).join(' ').replace(/[,.:;]/g, '');
  await found.goto(`${site}cs/#/p/dijkstra?seed=7`, { timeout: 120000 });
  await found.waitForFunction(() => document.querySelector('h1'), undefined, { timeout: 120000 });
  await found.locator(SEARCH).first().fill(words);
  await found.locator('a[href*="#/p/heapsort"]').first().waitFor({ timeout: 60000 }).catch(() => failures.push(`the search for ${JSON.stringify(words)}, words of a Czech summary, does not find its algorithm`));
  // a word finds its algorithm in another case, also without its accents, and the form that was typed comes first
  const shown = (want) => found.waitForFunction(([id, w]) => {
    const cards = [...document.querySelectorAll('main [data-gallery-card]')].filter((c) => c.checkVisibility());
    const here = cards.some((c) => c.getAttribute('data-gallery-card') === id);
    return here === w && { first: cards[0]?.innerText ?? '', said: document.querySelector('[data-search-said]')?.innerText ?? '' };
  }, ['heapsort', want], { timeout: 60000 }).then((h) => h.jsonValue(), () => null);
  // what a reader typed is theirs: said back as typed, though the catalogue knows a Czech word for it
  await found.locator(SEARCH).first().fill('heap');
  const typed = await shown(true);
  if (!typed?.said.includes('heap')) failures.push(`the search for "heap" says ${JSON.stringify(typed?.said)}`);
  for (const word of CASES) {
    await found.locator(SEARCH).first().fill('union-find'); // another list, so the one judged is this word's own
    const other = await shown(false);
    if (!other) failures.push('the search for "union-find" shows heapsort');
    else if (!other.said.includes('union-find')) failures.push(`the search for "union-find" says ${JSON.stringify(other.said)}`);
    await found.locator(SEARCH).first().fill(word);
    const list = await shown(true);
    if (!list) failures.push(`the search for "${word}" does not find Řazení haldou`);
    else if (word === CASES[0] && !/halda/i.test(list.first)) failures.push(`the search for "${word}" begins with "${list.first.slice(0, 80)}", another case of the word`);
  }
  await flush(found);
  await found.close();
  if (!(await early('#/p/dijkstra?seed=7', '', OVER_MS)).texts.length) failures.push('the negative control was not refused: words later than the page waits, and no English was seen');
  console.log(`site-i18n-browser: ${pages.length * 2} pages watched while their words were late, ${looks} looks`);
}

/** A reader who goes on while the words load, a table that fails once, and what the page adds to a document. */
async function waits() {
  const open = async (route, on) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
    if (on) await context.route('**/cs/texts/**', on);
    const page = await context.newPage();
    await cover(page);
    await page.goto(`${site}cs/${route}`, { timeout: 120000 });
    await page.waitForFunction(() => globalThis.__ALGOGLYPH_SAY__ && document.querySelector('main h1'), undefined, { timeout: 120000 });
    return { page, close: async () => { await flush(page); await context.close(); } };
  };
  const at = (page) => page.evaluate(() => location.hash.split('?')[0]);
  const still = async (page) => { await page.waitForFunction(() => document.querySelector('main').getAttribute('aria-busy') !== 'true', undefined, { timeout: 60000 }); await page.waitForTimeout(800); };
  // two presses, one after the other has arrived, and two while the words are late: the same plate
  const calm = await open('#/p/dijkstra?seed=7');
  await still(calm.page);
  for (const _ of [1, 2]) { const was = await at(calm.page); await calm.page.keyboard.press('ArrowRight'); await calm.page.waitForFunction((h) => !location.hash.startsWith(`${h}?`) && location.hash !== h, was, { timeout: 30000 }); await still(calm.page); }
  const want = await at(calm.page);
  await calm.close();
  const late = await open('#/p/dijkstra?seed=7', async (r) => { await new Promise((done) => { setTimeout(done, r.request().url().endsWith('/dijkstra.json') ? 0 : LATE_MS); }); await r.continue().catch(() => undefined); });
  await late.page.waitForTimeout(LATE_MS + 1500);
  await still(late.page);
  for (const _ of [1, 2]) { await late.page.keyboard.press('ArrowRight'); await late.page.waitForTimeout(300); }
  const told = await late.page.waitForFunction(() => { const p = document.querySelector('[data-page-loading]'); return p?.checkVisibility({ visibilityProperty: true }) && document.querySelector('main').getAttribute('aria-busy') === 'true' && p.textContent; }, undefined, { timeout: LATE_MS }).then((v) => v.jsonValue(), () => '');
  if (!/[ěščřžýáíéů]/i.test(told)) failures.push(`a page whose words are late does not say in Czech that it loads: "${told}"`);
  await late.page.waitForTimeout(LATE_MS);
  await still(late.page);
  if (await at(late.page) !== want) failures.push(`two presses of the arrow while the words load lead to ${await at(late.page)}, not ${want}`);
  if (await late.page.locator('[data-page-loading]').isVisible()) failures.push('the page still says it loads after it came');
  await late.close();
  // a table the server fails to give once comes with the same visit
  let asked = 0;
  const failing = await open('#/p/heapsort?seed=7', (r) => (r.request().url().endsWith('/p/heapsort.json') && (asked += 1) === 1 ? r.fulfill({ status: 503, body: '' }) : r.continue()));
  const [own, ...others] = await Promise.all(['p/heapsort', 'plates', 'ide'].map(table));
  const key = Object.keys(own).find((k) => !k.startsWith('@') && !k.includes('{') && k.length > 40 && !others.some((o) => k in o)); // a sentence only this table says
  await failing.page.waitForFunction((k) => globalThis.__ALGOGLYPH_SAY__.own(k) !== undefined, key, { timeout: 20000 }).catch(() => failures.push(`a table that answered 503 once was not asked for again (${asked} request)`));
  await failing.close();
  // the document stays in its own language, the section the page adds to it does not
  const ide = await open('#/ide/dijkstra');
  await ide.page.waitForSelector('[data-ide-cited] h2', { timeout: 120000, state: 'attached' }).catch(() => undefined);
  await ide.page.waitForTimeout(1500);
  const heads = await ide.page.evaluate(() => [...document.querySelectorAll('[data-ide-cited] :is(h2, h3)')].map((x) => x.textContent));
  if (heads.length < 2 || heads.some((t) => /^(Cited|Related)/.test(t))) failures.push(`the section of cited sources is headed ${JSON.stringify(heads)}`);
  // what a run established is said in Czech: the badge has its words only after a run
  const area = ide.page.locator('[data-ide-area="contract"]');
  if (await area.isVisible()) await area.click();
  await ide.page.locator('[data-contract-run]').click({ timeout: 60000 }).catch(() => failures.push('the contract has no button to run it'));
  const badge = await ide.page.waitForFunction(() => { const b = document.querySelector('[data-epistemic="conformance-tested"]'); return b?.textContent && b.innerHTML; }, undefined, { timeout: 60000 }).then((v) => v.jsonValue(), () => '');
  if (!/[ěščřžýáíéůú]/i.test(badge)) failures.push(`the badge of what a run established is not in Czech: "${badge}"`);
  await ide.close();
  console.log('site-i18n-browser: arrows while the words load, a table that fails once and the cited section were tried');
}

const PLANTED = 'This sentence was planted by the gate and is owed by nobody.';
async function language() {
  const dir = join(process.cwd(), TEXTS_DIR('cs'));
  const list = (f) => (existsSync(join(dir, f)) ? readOwed(readFileSync(join(dir, f), 'utf8')) : []);
  const { model } = loadCatalogue(process.cwd(), { code: false });
  const own = packageTexts(process.cwd(), 'cs', model);
  // an algorithm whose Czech name is its English one
  const names = [...readLocale(process.cwd(), 'cs').values()].flatMap((u) => u.title ?? []);
  // the catalogue's prose is owed by entry and field (owed-catalogue.txt); a sentence with code in it is shown in pieces
  const prose = model.entries.filter((e) => e.status === 'live').flatMap((e) => Object.values(entryProse(e)).flatMap((l) => (l.every((t) => own[e.id]?.[t]) ? [] : [...l.filter((t) => !own[e.id]?.[t]), l.join(' ')]))).concat(names).join('\n').replace(/[`*]/g, '');
  const lists = { owed: list(OWED_FILE), shown: list(SHOWN_FILE), prose };
  // a title the locale's catalogue keeps in English is a name
  const alike = alikeOf(process.cwd(), 'cs', model);
  const both = new Map();
  const joined = new Map();
  const ui = Object.entries(cs);
  let twins = 0;
  const todo = pagesToRead(model);
  const met = new Map();
  let read = 0;
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  context.setDefaultNavigationTimeout(120000); // a dev server makes each module on its first request
  const judge = async (r) => {
    const page = await context.newPage();
    await cover(page);
    const app = r.startsWith('#');
    await page.goto(`${site}cs/${r}`);
    if (app) await page.waitForFunction(() => globalThis.__ALGOGLYPH_SAY__ && document.querySelector('h1'), undefined, { timeout: 120000 }).catch(() => failures.push(`${r}: the lookup did not start`));
    await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => undefined); // its tables are here
    if (r.startsWith('#/book/cell/')) { // what the editor says of a request its schema refuses is read too
      await page.locator('details:has([data-cell-source]) > summary').first().click();
      await page.locator('[data-cell-source] .cm-content').first().fill('{"nope": 1}');
      await page.locator('[data-schema-problem]').first().waitFor({ timeout: 30000 }).catch(() => failures.push(`${r}: a request with an unknown field shows no problem line`));
    }
    const seenAll = await settled(page, readEnglish);
    const toldAll = await page.evaluate(readTold);
    // a shipped livebook is a document in English: what the page adds to it, its forms, is judged
    const inForms = r.startsWith('#/book/') && !r.startsWith('#/book/cell/') ? new Set(await page.evaluate(readForms)) : null;
    const [seen, told] = [seenAll, toldAll].map((xs) => (inForms ? xs.filter((x) => inForms.has(x.text)) : xs));
    read += 1;
    if (r.startsWith('#/book/') && !r.startsWith('#/book/cell/') && !await page.locator('[data-bound]').count()) failures.push(`${r}: shows no bound value`);
    const unnamed = await page.evaluate(readUnnamed);
    if (unnamed) failures.push(`${r}: ${unnamed} disclosure(s) without a summary, named by the browser in its own language`);
    const drawn = await page.evaluate(readDrawn);
    for (const x of [...judgeShown(seen, lists), ...judgeDrawn(drawn, lists, alike)]) met.set(`${x.where}\0${x.text}`, { ...x, route: r });
    if (r === '#/mcp') { // the control: one planted in the document and one drawn on a canvas are both met
      await page.evaluate((t) => { const p = document.createElement('p'); p.textContent = t; document.body.append(p); document.createElement('canvas').getContext('2d').fillText('Planted label', 0, 0); }, PLANTED);
      await page.waitForTimeout(200);
      await page.evaluate(() => { const b = document.createElement('button'); b.textContent = 'Plantedword'; b.title = 'Plantedname'; const u = document.createElement('sup'); u.textContent = 'Plantedpower'; document.body.append(b, u); });
      const planted = (await page.evaluate(readTold)).filter((x) => x.text.startsWith('Planted'));
      const line = [{ text: 'Zkusit: Planted title', where: 'button' }];
      if (judgeJoined(line, [{ text: 'Try: Planted title', where: 'button' }], ui, alike).length !== 1) failures.push('the negative control was not refused: an English title joined to a Czech word');
      if (judgeAlike(planted, planted, alike).length !== 3) failures.push('the negative control was not refused: an English word, an accessible name and an English exponent on both pages');
      await page.evaluate(() => { document.body.append(document.createElement('details')); });
      if (await page.evaluate(readUnnamed) !== unnamed + 1) failures.push('the negative control was not refused: a disclosure without a summary');
      const ours = (xs) => xs.filter((x) => x.text.startsWith('Planted label') || x.text.startsWith(PLANTED));
      const got = new Set([...judgeShown(ours(await page.evaluate(readEnglish)), lists), ...judgeDrawn(ours(await page.evaluate(readDrawn)), lists, alike)].map((x) => x.where));
      for (const where of ['dom', 'canvas']) if (!got.has(where)) failures.push(`the negative control was not refused: English in the ${where}`);
    }
    const before = new URL(page.url());
    const to = page.locator('[data-lang-switch] [data-lang="en"]').first();
    if (!await to.count()) failures.push(`${r}: no switch to English`);
    else {
      await flush(page); // the switch leaves the document
      await to.dispatchEvent('click');
      const path = before.pathname.replace('/cs/', '/');
      await page.waitForURL((u) => u.pathname === path && (!app || u.hash.split('?')[0] === before.hash.split('?')[0]) && (!r.includes('seed=7') || u.hash.includes('seed=7')), { timeout: 60000, waitUntil: 'commit' })
        .catch(() => failures.push(`${r}: the switch led to ${page.url()}`));
      await page.waitForLoadState('domcontentloaded');
      if (await page.evaluate(() => document.documentElement.lang) !== 'en') failures.push(`${r}: its twin is not in English`);
      else {
        const twin = await settled(page, readTold);
        twins += twin.length ? 1 : 0;
        for (const x of judgeAlike(told, twin, alike)) if (!both.has(x.text)) both.set(x.text, { ...x, route: r });
        for (const x of judgeJoined(told, twin, ui, alike)) if (!joined.has(x.text)) joined.set(x.text, { ...x, route: r });
      }
    }
    await page.close();
  };
  const worker = async () => {
    for (let r = todo.shift(); r; r = todo.shift()) await judge(r).catch((e) => failures.push(`${r}: not judged, ${String(e.message).split('\n')[0]}`));
  };
  await Promise.all([1, 2, 3, 4].map(worker));
  await context.close();
  if (args.includes('--owe')) {
    const shapes = new Set([...lists.shown, ...[...met.values()].flatMap((x) => x.text.split(' · ')).map(shape)]);
    writeFileSync(join(dir, SHOWN_FILE), `# Shown in English on a Czech page and declared nowhere the static gate reads; numbers are #. It may only shrink.\n${[...shapes].sort().join('\n')}\n`);
  } else for (const x of met.values()) failures.push(`${x.route}: shows English nobody owes (${x.where}): "${x.text.slice(0, 160)}"`);
  for (const x of both.values()) failures.push(`${x.route}: reads the same in English (${x.where}): "${x.text.slice(0, 160)}"`);
  for (const x of joined.values()) failures.push(`${x.route}: joins English to Czech words (${x.where}): "${x.text.slice(0, 160)}"`);
  console.log(`site-i18n-browser: ${twins} pages held against their English twin, ${both.size} text(s) alike without a reason`);
  console.log(`site-i18n-browser: ${read} Czech pages read, ${met.size} English text(s) beyond the lists`);
}

try { if (!args.includes('--shown') && !args.includes('--waits')) await Promise.all([390, 1280].map(at)); await waits(); if (!args.includes('--waits')) { await flash(); await language(); } } catch (e) { failures.push(String(e.message).split('\n')[0]); } finally { await browser.close(); server?.close(); server?.closeAllConnections(); }
for (const f of failures) console.error(`FAIL ${f}`);
console.log(`site-i18n-browser: ${failures.length} finding(s)`);
process.exit(failures.length ? 1 : 0);
