#!/usr/bin/env node
// The gate of the bilingual site (rule project.bilingual-site).
//   node scripts/site-i18n.mjs                      every text has its Czech, fresh and whole; every page head is its own
//   node scripts/site-i18n.mjs --negative-control   a planted defect of every class is refused
//   node scripts/site-i18n.mjs --dist [dir]         the built files: pages, twins, cards, language switch
//   node scripts/site-i18n.mjs --todo               the units with no or a stale translation, with the pin to write
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { loadCatalogue } from './lib/catalogue.mjs';
import { mapHtml, texts } from './lib/html-i18n.mjs';
import { CODES, DIR, fingerprint, format, judge, LOCALE_DIR, LOCALES, localise, packageTitle, PIVOT, readLocale, readUi, UI_FILE, units } from './lib/site-i18n.mjs';
import { judgeHeads, pagesOf, routePage } from './lib/site-pages.mjs';

const root = process.cwd();
const args = process.argv.slice(2);
const others = LOCALES.filter((l) => l !== PIVOT);

/** The page's own texts against a locale: one missing, or one the page no longer has. */
export function judgeUi(html, ui, locale) {
  const want = texts(html);
  const at = `${DIR}/${locale}/${UI_FILE}`;
  return [
    // what the build fills in later is no part of a sentence: the built page would hold a text nobody translated
    ...[...want.keys()].filter((t) => /@[A-Z_]+@/.test(t)).map((t) => ({ code: 'filled', where: 'index.html', message: `${JSON.stringify(t)} holds a value the build fills in; put it in an element of its own with translate="no"` })),
    ...[...want.keys()].filter((t) => ui.texts[t] === undefined && !ui.same.includes(t)).map((t) => ({ code: 'missing', where: at, message: `index.html says ${JSON.stringify(t)}, which has no translation` })),
    ...[...Object.keys(ui.texts), ...ui.same].filter((t) => !want.has(t)).map((t) => ({ code: 'orphan', where: at, message: `index.html no longer says ${JSON.stringify(t)}` })),
    ...Object.entries(ui.texts).filter(([a, b]) => a === b).map(([t]) => ({ code: 'untranslated', where: at, message: `${JSON.stringify(t)} is the English text; list it under same if it is the same word` })),
  ];
}

const heads = (model, map) => new Map(LOCALES.flatMap((l) => pagesOf(l === PIVOT ? model : localise(model, map), l).map((p) => [`${LOCALE_DIR[l]}${p.path}`, routePage(p, 'x.css')])));

function check() {
  const { errors, model } = loadCatalogue(root, { code: false });
  const found = errors.map((e) => `[catalogue] ${e}`);
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  for (const l of others) {
    const out = [];
    const map = readLocale(root, l, out);
    judge(model, map, { titleOf: (k) => (k.includes(':') ? null : packageTitle(root, l, k)), out });
    out.push(...judgeUi(html, readUi(root, l), l));
    found.push(...out.map(format));
    if (args.includes('--todo')) for (const [k, en] of units(model)) if (map.get(k)?.of !== fingerprint(en)) console.log(`${k}\n  title: ${en.title}\n  summary: ${en.summary}\n  of: ${fingerprint(en)}`);
    if (!out.length) { const h = heads(model, map); found.push(...judgeHeads(h).map((e) => `[head] ${e}`)); console.log(`site-i18n: ${l}: ${map.size} units, ${texts(html).size} page texts, ${h.size} page heads`); }
  }
  return found;
}

function controls() {
  const en = { title: 'Sort', summary: 'Puts keys in order for a reader.' };
  const model = { entries: [{ id: 'a', status: 'live', taxonomy: 'w', tags: ['t'], complexity: '', ...en }, { id: 'b', status: 'planned', taxonomy: 'w', tags: ['t'], complexity: '', title: 'Search', summary: 'Finds a key among many others.' }],
    nodes: [{ key: 'w', title: 'Wing', summary: 'All of it, in one place.' }], labs: [], facets: [], collections: [] };
  const good = () => new Map(units(model).map(([k, u]) => [k, { title: `Č ${u.title}`, summary: `Česky: ${u.summary}`, of: fingerprint(u), file: 'x.yaml' }]));
  const plant = { missing: (m) => m.delete('a'), orphan: (m) => m.set('gone', { title: 'x', summary: 'y', of: 'z', file: 'x.yaml' }), incomplete: (m) => { m.get('a').summary = ''; },
    untranslated: (m) => { m.get('a').summary = en.summary; }, stale: (m) => { m.get('a').of = 'sha256:0'; } };
  const bad = [];
  if (judge(model, good()).length) bad.push('the clean sample is refused');
  for (const [code, f] of Object.entries(plant)) { const m = good(); f(m); const got = judge(model, m).map((e) => e.code); if (!got.includes(code)) bad.push(`${code} planted, ${got} found`); }
  if (!judge(model, good(), { titleOf: () => 'Jinak' }).some((e) => e.code === 'title-differs')) bad.push('title-differs is not found');
  const proven = new Set([...Object.keys(plant), 'title-differs', 'bad-file', 'duplicate']); // the last two: test/site-i18n.test.ts, on files
  for (const c of CODES) if (!proven.has(c)) bad.push(`${c} has no control`);
  const page = '<p title="Hello there">Some words</p><p x-text="n + \' more words\'"></p>';
  const ui = { texts: { 'Hello there': 'Ahoj', 'Some words': 'Slova', 'more words': 'dalších slov' }, same: [] };
  if (judgeUi(page, ui, 'cs').length) bad.push('a translated page is refused');
  if (judgeUi(`${page}<b>New text</b>`, ui, 'cs')[0]?.code !== 'missing') bad.push('a new text of the page is not found');
  if (judgeUi('<b>Runs in @BROWSER@ today</b>', { texts: { 'Runs in @BROWSER@ today': 'Běží' }, same: [] }, 'cs')[0]?.code !== 'filled') bad.push('a filled value inside a sentence is not found');
  if (judgeUi(`${page}<p translate="no">Chrome 149+</p>`, ui, 'cs').length) bad.push('an element marked translate="no" is read');
  if (mapHtml(page, () => undefined) !== page) bad.push('reading a page changes it');
  const h = heads(model, good());
  if (judgeHeads(h).length) bad.push(`clean heads are refused: ${judgeHeads(h)[0]}`);
  const [file, text] = [...h][0];
  for (const [what, to] of [['og:image', text.replace(/<meta property="og:image" [^>]*>/, '')], ['hreflang', text.replace(/<link rel="alternate" hreflang="cs"[^>]*>/, '')], ['twitter', text.replace(/<meta name="twitter:card"[^>]*>/, '')], ['a shared description', [...h][1][1]]]) {
    if (!judgeHeads(new Map([...h, [file, to]])).length) bad.push(`a head without ${what} passes`);
  }
  return bad;
}

function dist(dir) {
  const { model } = loadCatalogue(root, { code: false });
  const found = [];
  const read = (f) => (existsSync(join(dir, f)) ? readFileSync(join(dir, f), 'utf8') : null);
  const pages = new Map();
  for (const l of LOCALES) {
    const app = read(`${LOCALE_DIR[l]}index.html`);
    if (!app?.includes(`<html lang="${l}"`)) found.push(`${LOCALE_DIR[l]}index.html: no page in ${l}`);
    else for (const to of LOCALES) if (!app.includes(`data-lang="${to}"`)) found.push(`${LOCALE_DIR[l]}index.html: no switch to ${to}`);
    for (const p of pagesOf(model, l)) {
      const f = `${LOCALE_DIR[l]}${p.path}index.html`;
      const text = read(f);
      if (!text) { found.push(`${f}: not built`); continue; }
      pages.set(f, text);
      if (!existsSync(join(dir, p.card)) || statSync(join(dir, p.card)).size < 1000) found.push(`${p.card}: no preview card`);
    }
  }
  console.log(`site-i18n: ${pages.size} built pages read`);
  return [...found, ...judgeHeads(pages)];
}

const at = args.indexOf('--dist');
const found = args.includes('--negative-control') ? controls() : at >= 0 ? dist(args[at + 1] ?? 'dist') : check();
for (const f of found.slice(0, 60)) console.error(f);
console.log(found.length ? `site-i18n: ${found.length} finding(s)` : 'site-i18n: ok');
process.exit(found.length ? 1 : 0);
