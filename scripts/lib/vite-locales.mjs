// Writes the app's page in every other language (rule project.bilingual-site): <locale>/index.html,
// derived from the built index.html, and assets/catalogue-<locale>.js, the catalogue's titles and
// summaries in it. Same bundle, same routes: only the texts, the head and the way to the root differ.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SITE } from '../../src/core/site.ts';
import { mapHtml } from './html-i18n.mjs';
import { LOCALE_DIR, LOCALES, OG_LOCALE, overlay, PIVOT, readLocale, readUi } from './site-i18n.mjs';

export const overlayFile = (locale) => `assets/catalogue-${locale}.js`;
export const overlayScript = (map) => `globalThis.__ALGOGLYPH_OVERLAY__=${JSON.stringify(overlay(map))};\n`;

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
  // the page lies one folder down: its own files are one folder up
  out = out.replace(/\b(src|href)="\.\/(?!\/)/g, '$1="../');
  const at = out.indexOf('<script type="module"');
  if (at < 0) throw new Error('locales: index.html has no module script');
  return `${out.slice(0, at)}<script defer src="../${overlayFile(locale)}"></script>\n  ${out.slice(at)}`;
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
        for (const locale of LOCALES.filter((l) => l !== PIVOT)) {
          mkdirSync(join(outDir, LOCALE_DIR[locale]), { recursive: true });
          writeFileSync(join(outDir, LOCALE_DIR[locale], 'index.html'), localePage(html, locale, readUi(root, locale)));
          writeFileSync(join(outDir, overlayFile(locale)), overlayScript(readLocale(root, locale)));
        }
      },
    },
  };
}
