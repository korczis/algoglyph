// Writes the app's page in every other language (rule project.bilingual-site): <locale>/index.html,
// derived from the built index.html, and assets/catalogue-<locale>.js, the catalogue's titles and
// summaries in it with the texts every page may show, <locale>/texts/<area>.json, the texts of one
// screen, and <locale>/texts/p/<id>.json, the words of one algorithm,
// and <locale>/texts/l/<id>.json, those of one comparison lab (scripts/lib/plate-texts.mjs);
// src/core/say-page.ts loads them with that page. Same bundle, same routes: only the texts, the head and the way to the root differ.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SITE } from '../../src/core/site.ts';
import { mapHtml } from './html-i18n.mjs';
import { loadCatalogue } from './catalogue.mjs';
import { areaFile, catalogueTexts, cellTexts, costs, joined, lessonTexts, packageTexts, readTags, readTexts, tables, TAGS_FILE, tagTexts, TEXTS_DIR, toolTitles } from './say.mjs';
import { labTables, owners, plateTables } from './plate-texts.mjs';
import { LOCALE_DIR, LOCALES, OG_LOCALE, overlay, PIVOT, readLocale, readUi } from './site-i18n.mjs';

export const overlayFile = (locale) => `assets/catalogue-${locale}.js`;
/** What a page starts with: every name; of the summaries only those of sections, labs and shelves. */
const names = (map) => Object.fromEntries(Object.entries(overlay(map)).map(([k, [title, summary]]) => [k, !k.includes(':') && summary ? [title] : [title, summary]]));
export const overlayScript = (map, texts = {}) => `globalThis.__ALGOGLYPH_OVERLAY__=${JSON.stringify(names(map))};\nglobalThis.__ALGOGLYPH_TEXTS__=${JSON.stringify(texts)};\n`;

/** The built page in `locale`; throws on a text without a translation, so no build ships a mix. */
export function localePage(html, locale, ui, site = SITE) {
  const missing = [];
  let out = mapHtml(html, (t) => {
    if (ui.texts[t] !== undefined) return ui.texts[t];
    if (!ui.same.includes(t)) missing.push(t);
    return undefined;
  });
  if (missing.length) throw new Error(`locales: ${missing.length} text(s) of index.html have no ${locale}: ${missing.slice(0, 5).map((t) => JSON.stringify(t)).join(', ')}`);
  const once = (a, b) => {
    if (out.split(a).length !== 2) throw new Error(`locales: index.html holds ${JSON.stringify(a)} ${out.split(a).length - 1} times, not once`);
    out = out.replace(a, () => b);
  };
  const url = site + LOCALE_DIR[locale];
  once('<html lang="en"', `<html lang="${locale}" data-root="../"`);
  once(`<link rel="canonical" href="${site}">`, `<link rel="canonical" href="${url}">`);
  once(`<meta property="og:url" content="${site}">`, `<meta property="og:url" content="${url}">`);
  once(`<meta property="og:locale" content="${OG_LOCALE[PIVOT]}">`, `<meta property="og:locale" content="${OG_LOCALE[locale]}">`);
  once(`<meta property="og:locale:alternate" content="${OG_LOCALE[locale]}">`, `<meta property="og:locale:alternate" content="${OG_LOCALE[PIVOT]}">`);
  // the page lies one folder down: its own files are one folder up, except the pages it has a twin of
  out = out.replace(/\b(src|href)="\.\/(?!\/|papers\/|blog\/|mcp\/)/g, '$1="../');
  const at = out.indexOf('<script type="module"');
  if (at < 0) throw new Error('locales: index.html has no module script');
  return `${out.slice(0, at)}<script defer src="../${overlayFile(locale)}"></script>\n  ${out.slice(at)}`;
}

/** The wing of an algorithm, by its id. */
export function wings(root, model = loadCatalogue(root, { code: false }).model) {
  const of = new Map(model.entries.map((e) => [e.id, e.taxonomy.split('/')[0]]));
  return (id) => of.get(id);
}

/** Every file of a locale beside its page: path -> text, the overlay and the tables of its areas. */
export function localeFiles(root, locale) {
  const { model } = loadCatalogue(root, { code: false });
  const own = packageTexts(root, locale, model);
  const said = readTexts(root, locale);
  const want = catalogueTexts(root, wings(root, model));
  const { shared, ...areas } = tables(want, said);
  const map = readLocale(root, locale);
  for (const [wing, texts] of Object.entries(joined(model, own, said.texts))) areas[wing] = { ...texts, ...areas[wing] };
  for (const [wing, texts] of Object.entries(tagTexts(model, readTags(readFileSync(join(root, TEXTS_DIR(locale), TAGS_FILE), 'utf8'))))) areas[wing] = { ...texts, ...areas[wing] };
  const code = new Map();
  const of = owners(root, model, want, code);
  const plates = plateTables(model, areas, of, own);
  const wingsOnly = Object.fromEntries(Object.entries(areas).filter(([a]) => model.entries.some((e) => e.taxonomy.split('/')[0] === a)));
  const labs = labTables(model, wingsOnly, of, code);
  for (const e of model.entries) delete areas[e.taxonomy.split('/')[0]]; // no page loads a wing whole
  const titles = toolTitles(root, map);
  for (const area of ['home', 'ide']) areas[area] = { ...titles, ...areas[area] };
  // a block that shows an algorithm carries its title
  areas.flow = { ...Object.fromEntries(model.entries.filter((e) => e.status === 'live' && map.get(e.id)?.title).map((e) => [e.title, map.get(e.id).title])), ...areas.flow };
  areas.coverage = { ...titles, ...Object.fromEntries(model.entries.filter((e) => map.get(e.id)?.title && map.get(e.id).title !== e.title).map((e) => [e.title, map.get(e.id).title])), ...Object.fromEntries(model.labs.filter((l) => map.get(`lab:${l.id}`)?.title).map((l) => [l.title, map.get(`lab:${l.id}`).title])), ...areas.coverage }; // a row carries its algorithm's or its lab's title
  areas.browse = { ...costs(model, own, said.texts, locale), ...areas.browse }; // a card says what its algorithm costs
  areas.book = { ...cellTexts(root, own, said.texts), ...lessonTexts(root, model, own), ...areas.book }; // the lessons are the packages' own prose
  // a list of algorithms loads every summary, a plate's page its own (src/core/say-page.ts take)
  const summaries = Object.fromEntries(model.entries.filter((e) => map.get(e.id)?.summary).map((e) => [e.id, overlay(new Map([[e.id, map.get(e.id)]]))[e.id][1]]));
  return new Map([[overlayFile(locale), overlayScript(map, shared)], [areaFile(locale, 'summaries'), JSON.stringify(summaries)],
    ...Object.entries(plates).map(([id, texts]) => [areaFile(locale, `p/${id}`), JSON.stringify(summaries[id] ? { '@summary': summaries[id], ...texts } : texts)]),
    ...Object.entries(labs).map(([id, texts]) => [areaFile(locale, `l/${id}`), JSON.stringify(texts)]),
    ...Object.entries(areas).map(([area, texts]) => [areaFile(locale, area), JSON.stringify(texts)])]);
}

const OTHERS = LOCALES.filter((l) => l !== PIVOT);

/**
 * What the dev server answers for `url` in another language, or null for what is not a locale's: the
 * same page and files as the build's, made on request, so /cs/ is never the English page.
 */
export async function devAnswer(root, url, transform, filesOf = (locale) => localeFiles(root, locale)) {
  const path = decodeURIComponent(url.split(/[?#]/)[0]).replace(/^\//, '');
  for (const locale of OTHERS) {
    const dir = LOCALE_DIR[locale];
    if (path === dir || path === `${dir}index.html`) return { type: 'text/html; charset=utf-8', body: localePage(await transform(readFileSync(join(root, 'index.html'), 'utf8')), locale, readUi(root, locale)) };
    if (path !== overlayFile(locale) && !path.startsWith(`${dir}texts/`)) continue;
    const body = filesOf(locale).get(path);
    // an area without a table has no file, as on Pages
    return body === undefined ? { status: 404, type: 'text/plain', body: '' } : { type: path.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'application/json', body };
  }
  return null;
}

export function localesPlugin() {
  let root = process.cwd();
  let outDir = 'dist';
  return {
    name: 'algoglyph-locales',
    configResolved(c) { root = c.root; outDir = resolve(c.root, c.build.outDir); },
    configureServer(server) {
      // the tables take seconds to read from the sources: kept until a file changes
      const kept = new Map();
      server.watcher.on('all', () => kept.clear());
      const filesOf = (l) => kept.get(l) ?? kept.set(l, localeFiles(root, l)).get(l);
      server.middlewares.use((req, res, next) => {
        devAnswer(root, req.url ?? '/', (html) => server.transformIndexHtml('/index.html', html), filesOf).then((a) => {
          if (!a) { next(); return; }
          res.writeHead(a.status ?? 200, { 'content-type': a.type, 'cache-control': 'no-store' }).end(a.body);
        }).catch(next);
      });
    },
    writeBundle: {
      order: 'post',
      sequential: true,
      handler() {
        const html = readFileSync(join(outDir, 'index.html'), 'utf8');
        for (const locale of OTHERS) {
          for (const d of ['p', 'l']) mkdirSync(join(outDir, LOCALE_DIR[locale], 'texts', d), { recursive: true });
          writeFileSync(join(outDir, LOCALE_DIR[locale], 'index.html'), localePage(html, locale, readUi(root, locale)));
          for (const [path, text] of localeFiles(root, locale)) writeFileSync(join(outDir, path), text);
        }
      },
    },
  };
}
