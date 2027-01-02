// Parts of the browser gate's `book` section (issue #28, ADR 0036), in every pass:
//   auditProse   (issue #55) the prose of every shipped livebook is rendered by the one Markdown
//                renderer and judged as the IDE's documents are (./audit-docs.mjs); a document from
//                anyone draws its table and its diagram, links its names, and runs, fetches and
//                links nothing it should not; an author's link stays whole; its diagram follows
//                the theme; the judge refuses the same prose left raw
//   auditReach   (dark desktop) a document from anyone whose diagrams name a picture on another host,
//                each in another of Mermaid's syntaxes, asks that host for nothing, and a sound
//                diagram after them is drawn; without the page's policy every one of them asks
//   auditLeave   Revert and leave at once: the next page is not replaced by the one left
//   auditLock    a document whose lock names another lab build runs and says so, with both digests,
//                in axe and without overflow; a document with no lock, or with this build's, says
//                nothing; Update lock, in the notice or the toolbar, ends it, a reload included
//   auditShipped every document of livebooks/ but the runbooks, found on disk: all its cells
//                evaluate, and evaluated it fits the page and passes axe
//   auditStore   (desktop) on Chromium's own IndexedDB: a write past 50 MB removes the least
//                recently used results, those of an older build first, and no draft; a restore
//                counts as a use; a store that refuses a write breaks no run, gives its results up
//                for a draft, and the page says when a draft could not be kept
//   auditStart   (issue #157) with the lab module held back: the document is shown, says that its
//                lab is starting and evaluates once it has; another build's manifest is not
//                believed; a module that does not start leaves the document readable and says so,
//                and an evaluation starts it again
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { judgeDoc, settled } from './audit-docs.mjs';

const OTHER = `sha256:${'ab12'.repeat(16)}`;
const MB = 1_000_000;
const LIMIT = 50 * MB;

const doc = (lab) => [
  '<!-- algoglyph:{"schema":"algoglyph.livebook/v1","id":"new","kind":"livebook"} -->', '', '# Locked', '', 'Two numbers.', '', '## Sum', '',
  '<!-- algoglyph:{"cell":"numbers","kind":"input"} -->', '', '```json', '{ "a": 1071, "b": 462 }', '```', '',
  '<!-- algoglyph:{"cell":"total","kind":"rhai"} -->', '', '```rhai', 'numbers.a + numbers.b', '```', '',
  ...(lab ? ['<!-- algoglyph:lock', JSON.stringify({ lab, capabilities: {} }), '-->', ''] : []),
].join('\n');

const evaluated = () => {
  const all = [...document.querySelectorAll('[data-cell]')];
  return all.length > 0 && all.every((c) => c.dataset.status === 'evaluated');
};

/** How long a page may take to open. It tells a page that hangs from one that is slow, and judges no
 * speed: on a busy hosted runner, with coverage counted, the site's own scripts take 35 to 41 s to
 * start (run 51651687103), and the lab, where only it can say what this build holds, loads every
 * package and runs its examples first. */
const LAB_START_MS = 120000;

/** Opens the blank livebook, afresh: a goto of the address already open loads nothing. */
async function openNew(p, base, ms = LAB_START_MS) {
  await p.goto(`${base}#/book/new`, { waitUntil: 'load' });
  await p.reload({ waitUntil: 'load' });
  const from = Date.now();
  // with what the page shows and what it had loaded: a bare timeout does not say whether the lab,
  // the manifest or the store hangs, nor whether the page was only slow
  await p.waitForSelector('[data-source-toggle]', { timeout: ms }).catch(async (e) => {
    const [shown, loaded] = await p.evaluate(() => [
      `${location.hash}: ${document.querySelector('#book-host')?.innerText ?? 'no book host'}`,
      performance.getEntriesByType('resource').filter((r) => /capabilities\.json|worker|algoglyph_lab/.test(r.name))
        .map((r) => `${r.name.split('/').pop()} ${Math.round(r.startTime)}-${Math.round(r.responseEnd)} ms`).join(', ') || 'nothing',
    ]);
    const late = await p.waitForSelector('[data-source-toggle]', { timeout: LAB_START_MS }).then(() => `it opened after ${Math.round((Date.now() - from) / 1000)} s`, () => 'it never opened');
    throw new Error(`the blank livebook did not open in ${ms / 1000} s, ${late}; the page showed ${shown.replace(/\s+/g, ' ').slice(0, 200)}; loaded: ${loaded} (${e.message.split('\n')[0]})`);
  });
}

async function apply(p, text) {
  if (!(await p.isVisible('[data-source] textarea'))) await p.click('[data-source-toggle]');
  await p.fill('[data-source] textarea', text);
  await p.click('[data-source] button:has-text("Apply")');
}

const PROSE = '[data-book-prose]';

/** In the page: the livebook called `title` is on it. Going from one livebook to the next loads no
 * page, so until the next one is drawn the last one still stands, and between the two there is none;
 * its title and its prose are drawn at once. */
export const bookShown = (title) => document.querySelector('#book-title')?.textContent === title
  && document.querySelector('[data-book-prose]') !== null;

/** In the page: there is prose, and every block of it is linked from the names file. */
export const proseLinked = () => {
  const blocks = [...document.querySelectorAll('[data-book-prose]')];
  return blocks.length > 0 && blocks.every((b) => b.dataset.bookProse === 'linked');
};

/** The title a shipped livebook shows. */
export const bookTitle = (id, dir = 'livebooks') => /^# (.+)$/m.exec(readFileSync(join(dir, `${id}.livemd`), 'utf8'))[1].trim();
// in a section: Apply redraws the sections, not the text above them
const ANYONES = [
  '<!-- algoglyph:{"schema":"algoglyph.livebook/v1","id":"new","kind":"livebook"} -->', '', '# Anyone\'s', '', '## Drawn', '',
  '[Heapsort on Wikipedia](https://en.wikipedia.org/wiki/Heapsort)', '',
  'Heapsort beside **others**, called as `algoglyph_heapsort`; ADR 0024. <img src=x onerror="window.__ran=1"> [run](javascript:alert(1))', '',
  '### A table', '', '| a | b |', '| - | - |', '| 1 | 2 |', '', '```mermaid', 'flowchart LR', '  a --> b', '```', '',
  '![pixel](https://example.invalid/pixel.png)', '',
].join('\n');

/** A cell whose result holds a table of distances but no map to lay it on: drawn as a grid of its own size, and named so. */
export async function auditGrid(p, { base, where, fail, until }) {
  await p.goto(`${base}#/book/cell/algoglyph.floyd-warshall`, { waitUntil: 'load' });
  await p.click('[data-evaluate-all]', { timeout: LAB_START_MS });
  if (!(await until(() => document.querySelector('[data-view="grid"] canvas'), null, LAB_START_MS))) { fail(`${where} grid`, 'the distances of Floyd-Warshall are not drawn as a grid'); return; }
  const said = await p.evaluate(() => { const f = document.querySelector('[data-view="grid"]'); return [f.querySelector('canvas').getAttribute('aria-label'), f.querySelector('figcaption').textContent]; });
  const [rows, columns] = (/(\d+) by (\d+)/.exec(said[0]) ?? []).slice(1);
  if (!(rows > 1) || rows !== columns || !said[1].includes(`${rows} × ${columns}`)) fail(`${where} grid`, `the grid is named ${JSON.stringify(said)}`);
}

export async function auditProse(p, { base, where, fail, until, axe, overflow, names, shot }) {
  await auditGrid(p, { base, where, fail, until });
  const at = `${where} prose`;
  const judge = () => p.evaluate(judgeDoc, { sel: PROSE, names, self: '' });
  // the names file is read after the first paint: a tool in a code span is linked from it
  const linked = async () => {
    if (!(await until(proseLinked, null, 30000))) fail(at, 'the prose is not linked from the names file');
    await settled(p, PROSE);
  };
  for (const id of readdirSync('livebooks').filter((f) => f.endsWith('.livemd')).map((f) => f.slice(0, -7))) {
    await p.goto(`${base}#/book/${id}`, { waitUntil: 'load' });
    if (!(await until(bookShown, bookTitle(id), LAB_START_MS))) { fail(at, `${id} is not shown with its prose`); continue; }
    await linked();
    for (const f of await judge()) fail(at, `livebooks/${id}.livemd: ${f.check}: ${f.what}`);
  }
  const away = [];
  const watch = (r) => { if (/example\.invalid/.test(r.url())) away.push(r.url()); };
  p.on('request', watch);
  await openNew(p, base);
  await apply(p, ANYONES);
  await until((s) => document.querySelector(`${s} [data-mermaid="drawn"]`), PROSE, 30000);
  await linked();
  for (const f of await judge()) fail(at, `a planted document: ${f.check}: ${f.what}`);
  const seen = await p.evaluate((s) => ({
    names: document.querySelectorAll(`${s} [data-name-link]`).length,
    cells: document.querySelectorAll(`${s} td`).length, imgs: document.querySelectorAll(`${s} img`).length, ran: window.__ran === 1,
    // what the page itself links for a name (an ADR's own page) is no address of the document's
    hrefs: [...document.querySelectorAll(`${s} a`)].filter((a) => !(a.dataset.nameLink && /^\.\/docs\/(adr|rules)\/[\w-]+\/$/.test(a.getAttribute('href')))).map((a) => a.getAttribute('href')).filter((x) => !/^(https?:\/\/|#\/)/.test(x)),
  }), PROSE);
  if (seen.cells !== 2) fail(at, `the planted table has ${seen.cells} cells, not 2`);
  if (seen.imgs || seen.ran || seen.hrefs.length || away.length) fail(at, `a document from anyone reached further than its text: ${JSON.stringify({ ...seen, away })}`);
  const wiki = await p.locator(`${PROSE} a[href="https://en.wikipedia.org/wiki/Heapsort"]`).allTextContents();
  if (wiki.join() !== 'Heapsort on Wikipedia') fail(at, `the author's link reads ${JSON.stringify(wiki)}`);
  // the page's theme changed: the prose's diagram is drawn in it, and back
  for (let i = 0; i < 2; i++) {
    await p.click('#theme-toggle');
    if (!(await until((s) => {
      const figs = [...document.querySelectorAll(`${s} [data-mermaid]`)];
      return figs.length && figs.every((f) => f.dataset.mermaid === 'drawn' && f.dataset.mermaidTheme === (document.documentElement.classList.contains('dark') ? 'dark' : 'default'));
    }, PROSE, 15000))) fail(at, `after ${i + 1} theme change(s) the diagram keeps the other theme`);
  }
  await axe(p, at);
  await overflow(p, at);
  if (seen.names < 3) fail(at, `the planted document shows ${seen.names} linked names, not its plate, tool and ADR`);
  await p.locator(`${PROSE} td`).first().scrollIntoViewIfNeeded();
  if (shot) await p.screenshot({ path: shot('prose') });
  // the control: the same prose with its links and its rendering taken away is refused
  await p.evaluate((s) => { for (const b of document.querySelectorAll(s)) b.textContent = `### Left raw\n${b.textContent}`; }, PROSE);
  const found = new Set((await judge()).map((f) => f.check));
  for (const c of ['raw-markdown', 'unlinked-name']) if (!found.has(c)) fail(at, `the control: prose left raw is not refused by ${c}`);
  p.off('request', watch);
  await p.click('[data-revert]');
}

const AWAY = 'https://reader.invalid';
/** A picture of another host in a diagram, by the syntax that names it; each asks for a path of its own. */
const REACHES = {
  shape: ['flowchart LR', `  A@{ img: "${AWAY}/shape", w: 60, h: 60 }`],
  escaped: ['flowchart LR', '  A@{', '    "img": "https:\\x2f\\x2freader.invalid\\x2fescaped"', '    w: 60', '    h: 60', '  }'],
  label: ['flowchart LR', `  A["<img src='${AWAY}/label'>"]`],
  init: [`%%{init: {"themeCSS": "foreignObject div { background-image: url(${AWAY}/init) }"}}%%`, 'flowchart LR', '  A --> B'],
  front: ['---', 'config:', '  themeCSS: |', `    foreignObject div { background-image: image-set("${AWAY}/front" 1x) }`, '---', 'flowchart LR', '  A --> B'],
  entity: ['flowchart LR', '  A["<img src=\'https:#47;#47;reader.invalid/entity\'>"]'],
};
const REACHING = [
  '<!-- algoglyph:{"schema":"algoglyph.livebook/v1","id":"new","kind":"livebook"} -->', '', '# Reaching', '', '## Drawn', '',
  ...[...Object.values(REACHES), ['flowchart LR', '  last --> drawn']].flatMap((d) => ['```mermaid', ...d, '```', '']),
].join('\n');

/** Diagrams that name another host, with the page's policy and, as the control, without it. */
export async function auditReach(browser, { base, where, fail, cover }) {
  const at = `${where} reach`;
  for (const bypassCSP of [false, true]) {
    // no worker: every request of the page passes this route, unless the page's own policy refused it
    const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', bypassCSP });
    try {
      const asked = new Set();
      await c.route(`${AWAY}/**`, (r) => {
        asked.add(new URL(r.request().url()).pathname.slice(1));
        return r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>' });
      });
      const p = await c.newPage();
      await cover(p);
      const thrown = [];
      p.on('pageerror', (e) => thrown.push(e.message));
      await openNew(p, base);
      await apply(p, REACHING);
      await p.waitForFunction((s) => document.querySelector(`${s} [data-mermaid]`), PROSE, { timeout: 30000 });
      await settled(p, PROSE);
      await p.waitForLoadState('networkidle');
      const states = await p.evaluate((s) => [...document.querySelectorAll(`${s} [data-mermaid]`)].map((f) => f.dataset.mermaid), PROSE);
      if (bypassCSP) {
        const kept = Object.keys(REACHES).filter((k) => !asked.has(k));
        if (kept.length) fail(at, `the control: without the page's policy ${kept} ask no other host, so they prove nothing`);
        continue;
      }
      if (asked.size) fail(at, `a diagram in a document from anyone asked another host: ${[...asked]}`);
      if (states.at(-1) !== 'drawn' || states.some((s) => !['drawn', 'failed'].includes(s))) fail(at, `the diagrams are ${states}, the last one sound`);
      if (thrown.length) fail(at, `uncaught: ${thrown}`);
    } finally {
      await c.close();
    }
  }
}

/** Revert, then leave before the draft is gone: the page the reader went to stays. The delete's
 * commit is reported late, as a busy disk reports it. */
export async function auditLeave(p, { base, where, fail, until }) {
  const at = `${where} leave`;
  await openNew(p, base);
  await apply(p, doc());
  await p.waitForSelector('[data-revert]', { timeout: 10000 });
  await p.evaluate(() => {
    const { transaction } = IDBDatabase.prototype;
    const { set } = Object.getOwnPropertyDescriptor(IDBTransaction.prototype, 'oncomplete');
    window.__late = 0;
    IDBDatabase.prototype.transaction = function (stores, mode, ...rest) {
      const t = transaction.call(this, stores, mode, ...rest);
      if (stores === 'drafts' && mode === 'readwrite') {
        IDBDatabase.prototype.transaction = transaction;
        Object.defineProperty(t, 'oncomplete', { set(f) { set.call(t, (ev) => setTimeout(() => { f(ev); window.__late++; }, 1500)); } });
      }
      return t;
    };
  });
  await p.click('[data-revert]');
  await p.goto(`${base}#/book/pathfinding-verification`, { waitUntil: 'load' });
  if (!(await until(() => window.__late === 1, null, LAB_START_MS))) { fail(at, 'the late delete never reported'); return; }
  if (!(await until(() => document.querySelector('[data-run-runbook]'), null, LAB_START_MS))) fail(at, `the page left by Revert came back over the next one: ${await p.textContent('#book-title').catch(() => 'no title')}`);
}

/** The ids of the shipped documents a reader evaluates as a whole: every one but the runbooks. */
export function shippedBooks(dir = 'livebooks') {
  return readdirSync(dir).filter((f) => f.endsWith('.livemd')).sort()
    .map((f) => JSON.parse(/<!-- algoglyph:(\{.*?\}) -->/.exec(readFileSync(join(dir, f), 'utf8'))[1]))
    .filter((d) => d.kind !== 'runbook').map((d) => d.id);
}

/**
 * Flow cells and the package preview (ADR 0043), as a reader uses them on a new livebook: a starting
 * graph and a workflow by its link are added and run, a name or a link that is none is refused, the
 * export carries both workflows, and a package is read before it is installed, or refused with the
 * reason an install would give.
 */
export async function auditFlowCells(p, { base, where, fail, until, axe, overflow }) {
  const at = `${where} flow cells`;
  const said = () => p.locator('[data-flow-add] [role="status"]').textContent();
  await p.goto(`${base}#/book/count-a-sort`, { waitUntil: 'load' });
  if (!(await until(() => document.querySelector('[data-flow-open="sorting"]'), null, LAB_START_MS))) { fail(at, 'the flow cell links no workflow'); return; }
  const link = `${base}${await p.getAttribute('[data-flow-open="sorting"]', 'href')}`;
  await p.goto(`${base}#/book/new`, { waitUntil: 'load' });
  await until(() => document.querySelector('#book-title')?.textContent === 'A new livebook' && document.querySelector('[data-flow-toggle]'), null, LAB_START_MS);
  await p.click('[data-flow-toggle]');
  if (!(await until(() => document.querySelectorAll('#flow-start option').length > 0, null, LAB_START_MS))) { fail(at, 'the form lists no starting graph'); return; }
  await p.selectOption('#flow-start', 'spectrum');
  await p.click('[data-flow-start] button[type="submit"]');
  for (const [text, name, want] of [['https://example.org/', 'mine', /not a link/], [link, 'No Name', /names no workflow/], [link, 'mine', /Added the cell mine/]]) {
    await p.fill('#flow-link', text);
    await p.fill('#flow-name', name);
    await p.click('[data-flow-linked] button[type="submit"]');
    if (!want.test(await said() ?? '')) fail(at, `the link ${text.slice(0, 40)} named ${name} answers "${await said()}"`);
  }
  await axe(p, at);
  await overflow(p, at);
  await p.click('[data-evaluate="spectrum"]');
  await p.click('[data-evaluate="mine"]');
  if (!(await until(() => ['spectrum', 'mine'].every((id) => document.querySelector(`[data-cell="${id}"]`)?.dataset.status === 'evaluated'), null, LAB_START_MS))) fail(at, 'the added workflows did not run');
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: LAB_START_MS }), p.click('[data-export]')]);
  const text = readFileSync(await dl.path(), 'utf8');
  const carried = JSON.parse(/<!-- algoglyph:flows\n([\s\S]*?)\n-->/.exec(text)?.[1] ?? '{}');
  if (Object.keys(carried).length !== 2) fail(at, `the export carries ${Object.keys(carried).length} workflow(s), not 2`);
  // the package preview: read, not installed; then a broken one
  const source = (body) => ['<!-- algoglyph:{"schema":"algoglyph.livebook/v1","id":"new","kind":"livebook"} -->', '', '# Packaged', '', '## Square', '',
    '<!-- algoglyph:{"cell":"square","kind":"package"} -->', '', '```rhai', '//! # Square', '//!', '//! A number squared.', ...body, '```', ''].join('\n');
  await p.click('[data-source-toggle]');
  for (const [body, want] of [[['fn example() { #{ x: 3 } }', 'fn run(i) { #{ y: i.x * i.x } }', 'fn check(i, o) { o.y == i.x * i.x }'], /user\.square, version 1[\s\S]*x = 3[\s\S]*sha256:/], [['fn run(i) { i }'], /invalid_package/]]) {
    await p.fill('[data-source] textarea', source(body));
    await p.click('[data-source] button:has-text("Apply")');
    await p.click('[data-preview="square"]');
    if (!(await until((re) => new RegExp(re).test(document.querySelector('[data-package-preview="square"]')?.textContent ?? ''), want.source, LAB_START_MS))) {
      fail(at, `the preview says "${await p.textContent('[data-package-preview="square"]')}"`);
    }
    if (await p.getAttribute('[data-cell="square"]', 'data-status') === 'evaluated') fail(at, 'the preview installed the package');
    await axe(p, `${at} preview`);
    await p.click('[data-preview="square"]');
    if (await p.isVisible('[data-package-preview="square"]')) fail(at, 'the preview does not close');
  }
  await p.click('[data-revert]');
}

export async function auditShipped(p, { base, where, fail, until, axe, overflow }) {
  for (const id of shippedBooks()) {
    const at = `${where} ${id}`;
    await p.goto(`${base}#/book/${id}`, { waitUntil: 'load' });
    if (!(await until(bookShown, bookTitle(id), LAB_START_MS)) || !(await until(() => document.querySelector('[data-evaluate-all]') && document.querySelector('[data-cell]'), null, LAB_START_MS))) { fail(at, 'the document is not shown'); continue; }
    await p.click('[data-evaluate-all]');
    if (!(await until(evaluated, null, LAB_START_MS))) {
      const left = await p.$$eval('[data-cell]', (cs) => cs.filter((c) => c.dataset.status !== 'evaluated').map((c) => `${c.dataset.cell} ${c.dataset.status}`));
      fail(at, `not every cell evaluated: ${left.join(', ')}`);
    }
    await overflow(p, at);
    await axe(p, at);
  }
}

export async function auditLock(p, { base, where, fail, until, axe, overflow, shot }) {
  const at = `${where} lock`;
  const notice = () => p.locator('[data-lock-notice]').count();
  await openNew(p, base);
  if (await notice()) fail(at, 'a document with no lock shows the notice');
  await p.click('[data-source-toggle]');
  const shipped = await p.inputValue('[data-source] textarea');
  await apply(p, doc(OTHER));
  if (!(await until(() => document.querySelector('[data-lock-notice]'), null, 10000))) { fail(at, 'a lock of another lab build shows no notice'); return; }
  // read again from the draft: the notice is there from the first paint of the document
  await p.waitForSelector('[data-revert]', { timeout: 10000 });
  await openNew(p, base);
  if (!(await notice())) fail(at, 'the notice is gone after a reload');
  const build = (await p.textContent('[data-build-lab]'))?.trim() ?? '';
  const head = (/lab ([0-9a-f]{12})/.exec(await p.textContent('[data-book-page]') ?? '') ?? [])[1];
  if ((await p.textContent('[data-lock-lab]'))?.trim() !== OTHER) fail(at, 'the notice does not name the document\'s lab');
  if (!/^sha256:[0-9a-f]{64}$/.test(build) || !head || build.slice(7, 19) !== head) fail(at, `the notice names ${build} as this build's lab, the page ${head}`);
  await p.click('[data-evaluate-all]');
  if (!(await until(evaluated))) fail(at, 'a document of another lab build does not run');
  if (!(await notice())) fail(at, 'the notice went away without an updated lock');
  const box = await p.locator('[data-accept-lab]').boundingBox();
  if (!box || box.height < 44 || box.width < 44) fail(at, `Update lock is ${box?.width} by ${box?.height} px, under 44`);
  await overflow(p, at);
  await axe(p, at);
  if (shot) await p.screenshot({ path: shot('lock') });
  await p.click('[data-accept-lab]');
  if (await notice()) fail(at, 'the notice stays after Update lock');
  if (!(await p.evaluate(() => document.activeElement?.hasAttribute('data-update-lock')))) fail(at, 'the focus is lost with the notice');
  await p.waitForSelector('[data-revert]', { timeout: 10000 });
  await openNew(p, base);
  if (await notice()) fail(at, 'the updated lock did not survive a reload');
  await p.click('[data-source-toggle]');
  if (!(await p.inputValue('[data-source] textarea')).includes(`"lab": "${build}"`)) fail(at, 'the updated lock does not name this build');
  // the toolbar's button does the same, and this build's lock says nothing
  await apply(p, doc(OTHER));
  await p.click('[data-update-lock]');
  if (await notice()) fail(at, 'the toolbar\'s Update lock leaves the notice');
  // the shipped text again is no edited copy: its note and its draft go
  await p.waitForSelector('[data-revert]', { timeout: 10000 });
  await apply(p, shipped);
  if (!(await until(() => !document.querySelector('[data-revert]'), null, 10000))) fail(at, 'the shipped text is still called an edited copy');
  await openNew(p, base);
  if (await p.locator('[data-revert]').count()) fail(at, 'the draft of an undone edit was kept');
}

/** The livebooks' database as it is: result sizes, uses and drafts. */
const stored = (p) => p.evaluate(async () => {
  const ask = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const db = await ask(indexedDB.open('algoglyph-livebook'));
  const s = db.transaction('results').objectStore('results');
  const keys = await ask(s.getAllKeys());
  const uses = {};
  const sizes = {};
  for (const k of keys) {
    const v = await ask(s.get(k));
    if (k.startsWith('use:')) uses[k.slice(4)] = v;
    else sizes[k] = new Blob([JSON.stringify(v)]).size;
  }
  const drafts = Object.fromEntries((await ask(db.transaction('drafts').objectStore('drafts').getAll())).map((d) => [d.key, d.text]));
  const out = { version: db.version, uses, sizes, drafts: Object.fromEntries(Object.entries(drafts).map(([k, t]) => [k, t.length > 1000 ? `${t.length} ${t.slice(0, 5)}` : t])) };
  db.close();
  return out;
});

/** Makes this page's writes to a store fail as a full disk does, by aborting their transaction. */
const refuse = (p, store, times) => p.evaluate(([name, n]) => {
  const real = (window.realPut ??= IDBObjectStore.prototype.put);
  let left = n;
  IDBObjectStore.prototype.put = function put(...a) {
    const r = real.apply(this, a);
    if (this.name === name && left-- > 0) this.transaction.abort();
    return r;
  };
}, [store, times]);

export async function auditStore(p, { base, where, fail, until, axe }) {
  const at = `${where} store`;
  await openNew(p, base);
  // a browser as an older build left it: 60 MB of results, two of six with a known use, and a draft
  await p.evaluate(async (mb) => {
    const ask = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const db = await ask(indexedDB.open('algoglyph-livebook'));
    await ask(db.transaction('results', 'readwrite').objectStore('results').clear());
    for (let i = 1; i <= 6; i++) {
      const s = db.transaction('results', 'readwrite').objectStore('results');
      const value = { fp: `old-${i}`, value: 'x'.repeat(10 * mb) };
      await ask(s.put(value, value.fp));
      if (i <= 2) await ask(s.put({ fp: value.fp, size: JSON.stringify(value).length, used: i }, `use:${value.fp}`));
    }
    await ask(db.transaction('drafts', 'readwrite').objectStore('drafts').put({ key: 'kept', text: 'draft'.repeat(12 * mb / 5), saved: '2026-12-01', title: 'Kept' }, 'kept'));
    db.close();
  }, MB);
  await apply(p, doc(''));
  await p.click('[data-evaluate-all]');
  if (!(await until(evaluated))) fail(at, 'the cells did not evaluate over a full store');
  const a = await stored(p);
  const old = Object.keys(a.sizes).filter((k) => k.startsWith('old-')).join(' ');
  const total = Object.values(a.sizes).reduce((n, x) => n + x, 0);
  // the four with no known use go first, by name; two of them make room
  if (old !== 'old-1 old-2 old-5 old-6') fail(at, `kept ${old || 'none'} of the older results, not old-1 old-2 old-5 old-6`);
  if (total > LIMIT) fail(at, `the results take ${total} bytes, over ${LIMIT}`);
  const mine = Object.keys(a.sizes).filter((k) => !k.startsWith('old-'));
  if (mine.length !== 2) fail(at, `${mine.length} of the 2 new results were kept`);
  for (const k of Object.keys(a.sizes)) if (a.uses[k]?.size !== a.sizes[k]) fail(at, `${k} is ${a.sizes[k]} bytes, recorded as ${a.uses[k]?.size}`);
  if (Object.keys(a.uses).length !== Object.keys(a.sizes).length) fail(at, 'a removed result left its use behind');
  if (a.drafts.kept !== `${12 * MB} draft` || a.version !== 1) fail(at, `the draft or the version changed: ${a.drafts.kept}, version ${a.version}`);
  // a restore reads the results, and a read is a use
  await openNew(p, base);
  if (!(await until(evaluated, null, LAB_START_MS))) fail(at, 'a reload did not restore the results');
  const b = await stored(p);
  if (!mine.every((k) => b.uses[k]?.used > a.uses[k]?.used)) fail(at, 'a restored result does not count as used');
  if (b.uses['old-1']?.used !== 1) fail(at, 'a result nobody read counts as used');
  // the store refuses results: the run is whole, and what was kept is still there
  await refuse(p, 'results', 1000);
  await apply(p, doc('').replace('1071', '1072'));
  await p.click('[data-evaluate-all]');
  if (!(await until(evaluated, null, LAB_START_MS))) fail(at, 'a store that refuses results broke the run');
  if (Object.keys((await stored(p)).sizes).length !== Object.keys(b.sizes).length) fail(at, 'a refused write changed what was kept');
  // the store refuses a draft once: the results give way and the draft is kept
  await refuse(p, 'drafts', 1);
  await apply(p, doc('').replace('1071', '1073'));
  await until(() => /kept in this browser/.test(document.querySelector('[data-revert]')?.parentElement?.textContent ?? ''), null, 10000);
  const cleared = () => stored(p).then((s) => Object.keys(s.sizes).length === 0 && s.drafts.new?.includes('1073'));
  let ok = await cleared();
  for (let i = 0; i < 20 && !ok; i++) { await p.waitForTimeout(250); ok = await cleared(); }
  if (!ok) fail(at, 'a full store lost the draft instead of its results');
  // it refuses every draft: the page says so, and the draft kept before is untouched
  await refuse(p, 'drafts', 1000);
  await apply(p, doc('').replace('1071', '1074'));
  if (!(await until(() => /could not keep it/.test(document.querySelector('[data-revert]')?.parentElement?.textContent ?? ''), null, 10000))) fail(at, 'the page claims a draft the browser refused');
  await axe(p, at);
  const c = await stored(p);
  if (!c.drafts.new?.includes('1073') || c.drafts.kept !== a.drafts.kept) fail(at, 'a refused draft replaced the one kept before');
  // leave nothing behind for the checks that follow
  await p.evaluate(async () => {
    const ask = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const db = await ask(indexedDB.open('algoglyph-livebook'));
    for (const s of ['results', 'drafts']) await ask(db.transaction(s, 'readwrite').objectStore(s).clear());
    db.close();
  });
}

const LAB_MODULE = '**/algoglyph_lab*.wasm';
const MANIFEST = '**/capabilities.json';

/** The blank livebook with its lab's module held back, answered and broken, by routes and never by
 * a clock: while the module is held no answer of the lab can have reached the page. */
export async function auditStart(p, { base, where, fail, until, axe, overflow, shot }) {
  const at = `${where} start`;
  const lab = (want) => until((s) => document.querySelector('[data-lab-state]')?.dataset.labState === s, want, LAB_START_MS);
  const cell = () => p.evaluate(() => {
    const c = document.querySelector('[data-cell="numbers"]');
    return `${c?.dataset.status}: ${c?.querySelector('[data-cell-origin]')?.textContent}`;
  });
  const is = async (want, when) => { const got = await cell(); if (got !== want) fail(at, `${when}, the first cell says "${got}", not "${want}"`); };
  const held = [];
  let asked = 0;
  await p.route(LAB_MODULE, (r) => { asked++; held.push(r); });
  try {
    await p.goto(`${base}#/book/new`, { waitUntil: 'load' });
    await p.reload({ waitUntil: 'load' });
    if (!(await until(() => document.querySelector('[data-source-toggle]') && document.querySelectorAll('[data-cell]').length === 3, null, LAB_START_MS))) {
      fail(at, `the document is not shown while its lab is held back; the page says: ${(await p.textContent('[data-book-page]'))?.slice(0, 120)}`);
      return;
    }
    await p.waitForFunction(() => document.querySelector('[data-smart-form]'), null, { timeout: LAB_START_MS });
    for (let i = 0; i < 120 && !asked; i++) await p.waitForTimeout(250);
    if (!asked) { fail(at, 'the page did not ask for the lab module, so nothing was held back'); return; }
    if (!(await lab('starting'))) fail(at, 'the page does not say that its lab is starting');
    await is('ready: the lab is starting', 'with the module held back');
    await overflow(p, at);
    await axe(p, at);
    if (shot) await p.screenshot({ path: shot('start') });
    // a run waits, and Cancel ends the wait; the next one starts another worker
    await p.click('[data-evaluate="numbers"]');
    await until(() => document.querySelector('[data-cell="numbers"]')?.dataset.status === 'running', null, LAB_START_MS);
    await is('running: the lab is starting', 'evaluated before the lab has started');
    await p.click('[data-cancel]');
    if (!(await lab('stopped'))) fail(at, 'a cancelled start is not said');
    const before = asked;
    await p.click('[data-evaluate-all]');
    if (!(await lab('starting'))) fail(at, 'an evaluation after Cancel starts no lab');
    for (let i = 0; i < 120 && asked === before; i++) await p.waitForTimeout(250);
    await p.unroute(LAB_MODULE);
    // the first request died with its worker
    for (const r of held.splice(0)) await r.continue().catch(() => undefined);
    if (!(await until(evaluated))) fail(at, 'the cells that waited for the lab did not evaluate');
    if (!(await lab('ready'))) fail(at, 'the page does not say that its lab is ready');
    if (!/^evaluated: computed/.test(await cell())) fail(at, `after the lab started, the first cell says "${await cell()}"`);

    // a manifest of another build, as a newer deploy serves it to a cached page: the lab is asked
    await p.route(MANIFEST, async (r) => {
      const res = await r.fetch();
      await r.fulfill({ response: res, body: (await res.text()).replaceAll('"contract_version": 1', '"contract_version": 99') });
    });
    await openNew(p, base);
    if (!(await until(evaluated, null, LAB_START_MS))) fail(at, 'the page believed the manifest of another build');

    // a module that does not start: the document stays, with the reason, and evaluating tries again
    const broken = (r) => r.fulfill({ contentType: 'application/wasm', body: 'no module' });
    await p.route(LAB_MODULE, broken);
    await p.goto(`${base}#/book`, { waitUntil: 'load' });
    // the list has to show first: two changes of the address handled at once are none to the page,
    // which then keeps the document it had, with its working lab (job 160004169506)
    if (!(await until(() => !document.querySelector('[data-source-toggle]'), null, LAB_START_MS))) fail(at, 'the list of livebooks did not replace the document');
    await p.goto(`${base}#/book/new`, { waitUntil: 'load' });
    if (!(await until(() => /The lab did not start/.test(document.querySelector('[data-book-page] [role="alert"]')?.textContent ?? ''), null, LAB_START_MS))) fail(at, 'with neither a manifest nor a lab the page does not say so');
    await p.unroute(MANIFEST);
    await openNew(p, base);
    if (!(await lab('failed'))) fail(at, 'the page does not say that its lab did not start');
    if (!/The lab did not start: .+ can be read/.test(await p.textContent('[data-lab-note]') ?? '')) fail(at, 'a failed start gives no reason');
    if (await p.locator('[data-cell]').count() !== 3) fail(at, 'a failed start took the document away');
    await axe(p, `${at} failed`);
    await p.click('[data-reevaluate="numbers"]');
    if (!(await until(() => document.querySelector('[data-cell="numbers"]')?.dataset.status === 'failed', null, LAB_START_MS))) fail(at, 'a cell without a lab does not fail');
    // a worker whose own script does not load reports an error event instead of an answer
    await p.evaluate(() => {
      const Real = window.Worker;
      window.Worker = class extends Real {
        constructor(...a) {
          super(...a);
          window.Worker = Real;
          queueMicrotask(() => this.dispatchEvent(new ErrorEvent('error', { cancelable: true })));
        }
      };
    });
    await p.click('[data-reevaluate="numbers"]');
    if (!(await until(() => /its worker did not load/.test(document.querySelector('[data-lab-note]')?.textContent ?? ''), null, LAB_START_MS))) fail(at, 'a worker that does not load is not said');
    await p.unroute(LAB_MODULE);
    await p.click('[data-reevaluate="numbers"]');
    if (!(await lab('ready')) || !(await until(evaluated, null, LAB_START_MS))) fail(at, 'an evaluation does not start the lab again');
    if (await p.textContent('[data-lab-note]')) fail(at, 'the notice of a failed start stays once the lab runs');
  } finally {
    await p.unroute(LAB_MODULE);
    await p.unroute(MANIFEST);
  }
}

/** Where a screenshot of this pass goes. */
export const shotAt = (dir, theme, w) => (dir ? (name) => join(dir, `book-${name}-${theme}-${w}.png`) : null);
