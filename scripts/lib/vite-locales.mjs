// Writes the app's page in every other language (rule project.bilingual-site): <locale>/index.html,
// derived from the built index.html, and assets/catalogue-<locale>.js, the catalogue's titles and
// summaries in it with the texts every page may show, and <locale>/texts/<area>.json, the
// texts of one wing or screen (src/core/say-page.ts loads it with that page). Same bundle, same routes: only the texts, the head and the way to the root differ.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SITE } from '../../src/core/site.ts';
import { mapHtml } from './html-i18n.mjs';
import { loadCatalogue } from './catalogue.mjs';
import { areaFile, catalogueTexts, costs, joined, lessonTexts, packageTexts, readTexts, tables, toolTitles } from './say.mjs';
import { LOCALE_DIR, LOCALES, OG_LOCALE, overlay, PIVOT, readLocale, readUi } from './site-i18n.mjs';

export const overlayFile = (locale) => `assets/catalogue-${locale}.js`;
export const overlayScript = (map, texts = {}, own = []) => `globalThis.__ALGOGLYPH_OVERLAY__=${JSON.stringify(overlay(map))};\nglobalThis.__ALGOGLYPH_TEXTS__=${JSON.stringify(texts)};\nglobalThis.__ALGOGLYPH_OWN__=${JSON.stringify(own)};\n`;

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

export function localesPlugin() {
  let root = process.cwd();
  let outDir = 'dist';
  return {
    name: 'algoglyph-locales',
    apply: 'build',
    configResolved(c) { root = c.root; outDir = resolve(c.root, c.build.outDir); },
    writeBundle: {
      order: 'post',
      sequential: true,
      handler() {
        const html = readFileSync(join(outDir, 'index.html'), 'utf8');
        let said;
        const { model } = loadCatalogue(root, { code: false });
        for (const locale of LOCALES.filter((l) => l !== PIVOT)) {
          mkdirSync(join(outDir, LOCALE_DIR[locale]), { recursive: true });
          writeFileSync(join(outDir, LOCALE_DIR[locale], 'index.html'), localePage(html, locale, readUi(root, locale)));
          const own = packageTexts(root, locale, model);
          const { shared, ...areas } = tables(said ??= catalogueTexts(root, wings(root)), readTexts(root, locale));
          const map = readLocale(root, locale);
          for (const [wing, texts] of Object.entries(joined(model, own, readTexts(root, locale).texts))) areas[wing] = { ...texts, ...areas[wing] };
          const titles = toolTitles(root, map);
          for (const area of ['home', 'ide']) areas[area] = { ...titles, ...areas[area] };
          // a block that shows an algorithm carries its title
          areas.flow = { ...Object.fromEntries(model.entries.filter((e) => e.status === 'live' && map.get(e.id)?.title).map((e) => [e.title, map.get(e.id).title])), ...areas.flow };
          areas.browse = { ...costs(model, own, readTexts(root, locale).texts, locale), ...areas.browse }; // a card says what its algorithm costs
          areas.book = { ...lessonTexts(root, model, own), ...areas.book }; // the lessons are the packages' own prose
          writeFileSync(join(outDir, overlayFile(locale)), overlayScript(map, shared, Object.keys(own)));
          mkdirSync(join(outDir, LOCALE_DIR[locale], 'texts/p'), { recursive: true });
          for (const [id, texts] of Object.entries(own)) writeFileSync(join(outDir, areaFile(locale, `p/${id}`)), JSON.stringify(texts));
          for (const [area, texts] of Object.entries(areas)) writeFileSync(join(outDir, areaFile(locale, area)), JSON.stringify(texts));
        }
      },
    },
  };
}
