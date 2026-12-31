#!/usr/bin/env node
// The gate of the bilingual site (rule project.bilingual-site).
//   node scripts/site-i18n.mjs                      every text has its Czech, fresh and whole; every page head is its own
//   node scripts/site-i18n.mjs --negative-control   a planted defect of every class is refused
//   node scripts/site-i18n.mjs --owed <area>        the texts of the code still owed in an area (a wing, a screen), one per line
//   node scripts/site-i18n.mjs --pay                takes what is translated, or said no more, off the owed list
//   node scripts/site-i18n.mjs --dist [dir]         the built files: pages, twins, cards, language switch
//   node scripts/site-i18n.mjs --todo               the units with no or a stale translation, with the pin to write
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadCatalogue } from './lib/catalogue.mjs';
import { mapHtml, texts } from './lib/html-i18n.mjs';
import { CODES, DIR, fingerprint, format, judge, LOCALE_DIR, LOCALES, localise, packageTitle, PIVOT, readLocale, readUi, UI_FILE, units } from './lib/site-i18n.mjs';
import { CATALOGUE_FILE, catalogueDebt, catalogueTexts, declared, judgeDebt, judgeFigures, judgeTags, judgeTexts, OWED_FILE, packageTexts, readDebt, readOwed, readTags, readTexts, SHOWN_FILE, TAGS_FILE, TEXT_CODES, TEXTS_DIR } from './lib/say.mjs';
import { heavyPlates, PLATE_TEXTS_MAX } from './lib/plate-texts.mjs';
import { judgeHeads, pagesOf, routePage } from './lib/site-pages.mjs';
import { alikeOf, judgeTwins, sayModel } from './lib/site-twins.mjs';
import { unfilled, unfilledIn } from './lib/unfilled.mjs';
import { localeFiles, wings } from './lib/vite-locales.mjs';

const root = process.cwd();
const args = process.argv.slice(2);
/** Pages in one language only, each with its reason; every other page has its twin or fails the build's check. */
const ALONE = { '404.html': 'GitHub Pages serves one 404 page for the whole site; it says what happened in both languages' };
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

const heads = (model, map) => new Map(LOCALES.flatMap((l) => pagesOf(l === PIVOT ? model : sayModel(root, l, model, map), l).map((p) => [`${LOCALE_DIR[l]}${p.path}`, routePage(p, 'x.css')])));

/** What the trunk owed where this branch left it; null where git cannot say, and then growth is not judged. */
function owedBefore(locale, file, parse) {
  const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 });
  try { return parse(git('show', `${git('merge-base', 'HEAD', 'origin/main').trim()}:${TEXTS_DIR(locale)}/${file}`)); } catch { return null; }
}

/** The texts the code declares, against a locale's tables and its owed list. */
function checkTexts(model) {
  const want = catalogueTexts(root, wings(root, model));
  return others.flatMap((l) => {
    const t = readTexts(root, l);
    const list = join(root, TEXTS_DIR(l), OWED_FILE);
    if (args.includes('--pay')) {
      t.owed = t.owed.filter((k) => want.has(k) && !t.texts.has(k) && !t.same.has(k));
      writeFileSync(list, `${readFileSync(list, 'utf8').split('\n').filter((x) => x.startsWith('#')).join('\n')}\n${t.owed.join('\n')}\n`);
    }
    if (args.includes('--owed')) for (const k of t.owed) if (want.get(k)?.areas.has(args[args.indexOf('--owed') + 1])) console.log(k);
    const before = owedBefore(l, OWED_FILE, (s) => new Set(readOwed(s)));
    console.log(`site-i18n: ${l}: ${want.size} texts of the code, ${t.texts.size + t.same.size} translated, ${t.owed.length} owed${before ? ` (${before.size} on the trunk)` : '; the trunk has no list to compare with'}`);
    const own = packageTexts(root, l, model);
    const now = catalogueDebt(model, own, new Set([...t.texts.keys(), ...t.same.keys()]));
    const at = join(root, TEXTS_DIR(l), CATALOGUE_FILE);
    if (args.includes('--pay')) writeFileSync(at, `# The catalogue's prose without a translation: <entry>.<field> and how many texts. It may only shrink.\n${Object.entries(now).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, n]) => `${k} ${n}`).join('\n')}\n`);
    const listed = existsSync(at) ? readDebt(readFileSync(at, 'utf8')) : {};
    const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
    console.log(`site-i18n: ${l}: ${Object.values(own).reduce((n, o) => n + Object.keys(o).length, 0)} texts from ${Object.keys(own).length} packages, ${sum(now)} of the catalogue's prose owed`);
    const shown = join(root, TEXTS_DIR(l), SHOWN_FILE);
    const seen = owedBefore(l, SHOWN_FILE, (s) => new Set(readOwed(s)));
    const grew = seen && existsSync(shown) ? readOwed(readFileSync(shown, 'utf8')).filter((k) => !seen.has(k)) : [];
    const kept = Object.entries(own).flatMap(([id, texts]) => Object.entries(texts).flatMap(([en, to]) => judgeFigures(en, to, `algorithms/${id}/i18n/${l}.md`, l)));
    return [...t.errors, ...kept, ...judgeTags(model, readTags(readFileSync(join(root, TEXTS_DIR(l), TAGS_FILE), 'utf8'))), ...judgeTexts(want, t, { locale: l, before }), ...judgeDebt(now, listed, owedBefore(l, CATALOGUE_FILE, readDebt)),
      ...grew.map((k) => ({ code: 'owed-grew', where: `${TEXTS_DIR(l)}/${SHOWN_FILE}`, message: `${JSON.stringify(k)} is new on the list, which may only shrink` }))];
  });
}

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
  found.push(...checkTexts(model).map(format));
  // a text whose template was never filled shows the template to the reader, in either language
  found.push(...unfilledIn(root).map((u) => `[unfilled] ${u.file}:${u.line}: ${u.piece} was left for a template to fill; write what it stands for`));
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
  bad.push(...textControls());
  if (unfilled('at most {verts(300)} of them').join() !== '{verts(300)}' || unfilled('at most ${n} of them').length !== 1) bad.push('a template left unfilled in a text is not found');
  if (unfilled('e^{exp(t)} is \\frac{p(x)}{q(x)}, `${HOME}`').length) bad.push('a formula or quoted code is read as an unfilled template');
  const h = heads(model, good());
  if (judgeHeads(h).length) bad.push(`clean heads are refused: ${judgeHeads(h)[0]}`);
  const [file, text] = [...h][0];
  for (const [what, to] of [['og:image', text.replace(/<meta property="og:image" [^>]*>/, '')], ['hreflang', text.replace(/<link rel="alternate" hreflang="cs"[^>]*>/, '')], ['twitter', text.replace(/<meta name="twitter:card"[^>]*>/, '')], ['a shared description', [...h][1][1]]]) {
    if (!judgeHeads(new Map([...h, [file, to]])).length) bad.push(`a head without ${what} passes`);
  }
  return bad;
}

/** A planted defect of each class of the code's texts. */
function textControls() {
  const code = "const a = { label: 'Heap size' }; const b = `${n} ${n === 1 ? 'step' : 'steps'}`; h('p', { class: 'mt-2 flex' }, 'Pick a start'); throw new Error('no such thing');";
  const keys = declared(code);
  const bad = [];
  if ([...keys].sort().join('|') !== 'Heap size|Pick a start|{0} step|{0} steps') bad.push(`the code's texts are read as ${[...keys].join('|')}`);
  const led = [...declared("const l = open ? 'Close' : 'Open'; b.textContent = l; const tb = (t) => h('button', {}, t); tb('Cancel');")].sort().join('|');
  if (led !== 'Cancel|Close|Open') bad.push(`words that a name leads to the page are read as ${led}`);
  const want = new Map([...keys].map((k) => [k, { areas: new Set(['a']), files: ['x.ts'] }]));
  const clean = () => ({ texts: new Map([['Heap size', { to: 'Velikost haldy', file: 'x' }], ['{0} step', { to: '{0} krok', file: 'x' }], ['{0} steps', { to: '{0} {0?krok|kroky|kroků}', file: 'x' }]]), same: new Map(), owed: ['Pick a start'] });
  if (judgeTexts(want, clean()).length) bad.push('clean texts are refused');
  const plant = { missing: (t) => { t.owed = []; }, orphan: (t) => t.texts.set('Gone now', { to: 'Pryč', file: 'x' }), untranslated: (t) => { t.texts.get('Heap size').to = 'Heap size'; },
    holes: (t) => { t.texts.get('{0} step').to = 'krok'; }, 'owed-paid': (t) => t.owed.push('Heap size'), 'owed-orphan': (t) => t.owed.push('Gone now'), 'owed-grew': () => {},
    figures: (t) => t.texts.set('Heap of 8 keys', { to: 'Halda klíčů', file: 'x' }), 'raw-value': () => {}, uncounted: (t) => { t.texts.get('{0} steps').to = '{0} kroků'; } };
  for (const c of TEXT_CODES) {
    const t = clean();
    plant[c]?.(t);
    const of = c === 'raw-value' ? new Map([...want, ['Heap size', { ...want.get('Heap size'), raw: [['x.ts', 'shape']] }]]) : want;
    const got = judgeTexts(of, t, { before: c === 'owed-grew' ? new Set() : null }).map((e) => e.code);
    if (!got.includes(c)) bad.push(`${c} planted in the code's texts, ${got} found`);
  }
  const raw = new Map();
  declared("const s = str(params, 'shape') as Shape; const c = { label: `a ${s} lens` }; const d = { label: `a ${s === 'x' ? 'round' : 'flat'} lens` };", 'x.ts', raw);
  if ([...raw].join() !== 'a {0} lens,shape') bad.push(`a control's value in a text is read as ${[...raw].join()}`);
  const words = declared("const L = ['Cost']; const o = L.map((c) => ({ label: c })); ops.stat('Codes', n);", 'x.ts');
  if ([...words].sort().join() !== 'Codes,Cost') bad.push(`the one-word labels of a plate are read as ${[...words].join()}`);
  const debt = (now, listed, before) => judgeDebt(now, listed, before).map((e) => e.code).join();
  if (debt({ a: 1 }, { a: 1 }, { a: 1 })) bad.push('a clean list of the catalogue is refused');
  for (const [code, got] of [['missing', debt({ a: 2 }, { a: 1 })], ['owed-paid', debt({}, { a: 1 })], ['owed-grew', debt({ a: 2 }, { a: 2 }, { a: 1 })]]) if (got !== code) bad.push(`${code} planted in the catalogue's list, ${got} found`);
  const tagged = (s) => judgeTags({ entries: [{ status: 'live', tags: ['heap'] }] }, readTags(s)).map((e) => e.code).join();
  if (tagged('heap = halda') || tagged('heap') !== 'missing' || tagged('heap = halda\ngone = pryč') !== 'orphan') bad.push('a tag without its words, or a line without its tag, is not found');
  const left = judgeTwins(new Map([['p/x/index.html', '<dd>worst case, in place</dd>'], ['cs/p/x/index.html', '<dd>worst case, na místě</dd>']]), 'cs/', { same: [], names: new Map() });
  if (left.met.map((x) => x.text).join() !== 'worst case') bad.push(`an English tag among Czech ones on a built page is read as ${JSON.stringify(left.met)}`);
  const files = ['index.html', 'cs/index.html', 'papers/x/index.html', 'cs/blog/index.html'];
  if (loneFiles(files, {}).join() !== 'papers/x/index.html,cs/blog/index.html') bad.push(`pages without a counterpart are read as ${loneFiles(files, {})}`);
  if (loneFiles(files, { 'papers/x/index.html': 'a reason', 'cs/blog/index.html': 'a reason' }).length) bad.push('a page with a written reason is refused');
  return bad;
}

/** The pages of a build in one language only, for which ALONE writes no reason. */
export const loneFiles = (files, alone = ALONE) => {
  const has = new Set(files);
  return files.filter((f) => f.endsWith('.html') && !alone[f] && !has.has(f.startsWith('cs/') ? f.slice(3) : `cs/${f}`));
};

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
  for (const l of others) {
    const files = localeFiles(root, l);
    for (const [f, text] of files) if (read(f) !== text) found.push(`${f}: not built from these sources`);
    found.push(...heavyPlates(files, l, PLATE_TEXTS_MAX).map(([id, n]) => `${l}/texts/p/${id}.json: ${n} bytes of words on its page, over ${PLATE_TEXTS_MAX}`));
  }
  const files = readdirSync(dir, { recursive: true }).map((f) => String(f).replaceAll('\\', '/'));
  found.push(...loneFiles(files).map((f) => `${f}: no page in the other language, and no reason in ALONE`));
  const built = new Map(files.filter((f) => f.endsWith('/index.html') && !/^(cs\/)?index\.html$/.test(f)).map((f) => [f, read(f)]));
  for (const l of others) {
    const { held, met } = judgeTwins(built, LOCALE_DIR[l], alikeOf(root, l, model));
    found.push(...met.map((x) => `${x.file}: reads the same in English (${x.where}${x.pages > 1 ? `, ${x.pages} pages` : ''}): ${JSON.stringify(x.text.slice(0, 160))}`));
    console.log(`site-i18n: ${held} ${l} pages held against their English twin`);
  }
  console.log(`site-i18n: ${pages.size} built pages read`);
  return [...found, ...judgeHeads(pages)];
}

const at = args.indexOf('--dist');
const found = args.includes('--negative-control') ? controls() : at >= 0 ? dist(args[at + 1] ?? 'dist') : check();
for (const f of found.slice(0, 60)) console.error(f);
if (found.length > 60) console.error(`and ${found.length - 60} more`);
console.log(found.length ? `site-i18n: ${found.length} finding(s)` : 'site-i18n: ok');
process.exit(found.length ? 1 : 0);
