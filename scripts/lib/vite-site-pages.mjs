// Writes the static page of every route in every language and their preview cards (rule
// project.bilingual-site, scripts/lib/site-pages.mjs). In writeBundle, before the sitemap and the
// offline list read the output. A page whose head is not whole or not its own fails the build.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { loadCatalogue } from './catalogue.mjs';
import { distFiles } from './vite-offline.mjs';
import { format, judge, LOCALE_DIR, LOCALES, packageTitle, PIVOT, readLocale } from './site-i18n.mjs';
import { sayModel } from './site-twins.mjs';
import { judgeHeads, pagesOf, routePage } from './site-pages.mjs';

/** Every page and card of the build: { files: Map path -> html, cards, errors }. */
export function sitePages(root, model, css, papers) {
  const files = new Map();
  const cards = [];
  const errors = [];
  for (const locale of LOCALES) {
    const own = [];
    const map = locale === PIVOT ? null : readLocale(root, locale, own);
    if (map) judge(model, map, { titleOf: (k) => (k.includes(':') ? null : packageTitle(root, locale, k)), out: own });
    errors.push(...own.map(format));
    for (const p of pagesOf(map ? sayModel(root, locale, model, map) : model, locale, { papers })) {
      files.set(`${LOCALE_DIR[locale]}${p.path}index.html`, routePage(p, css));
      cards.push({ path: p.card, key: p.key, kicker: [p.kind, p.crumbs[0]?.name].filter(Boolean).join(' · '), title: p.title, text: p.text, foot: 'korczis.github.io/algoglyph' });
    }
  }
  return { files, cards, errors: [...errors, ...judgeHeads(files)] };
}

/** Draws the cards with the Rust renderer (crates/algoglyph-cards), built once per checkout. */
export function drawCards(root, outDir, cards) {
  const target = process.env.CARGO_TARGET_DIR ?? join(root, 'crates/algoglyph-kernels/target');
  let bin = process.env.ALGOGLYPH_CARDS;
  if (!bin) {
    execFileSync('cargo', ['build', '--release', '--quiet', '--locked', '-p', 'algoglyph-cards', '--manifest-path', join(root, 'Cargo.toml')], { stdio: 'inherit', env: { ...process.env, CARGO_TARGET_DIR: target } });
    bin = join(target, 'release/algoglyph-cards');
  }
  if (!existsSync(bin)) throw new Error(`site-pages: no card renderer at ${bin}`);
  return execFileSync(bin, [outDir], { input: cards.map((c) => JSON.stringify(c)).join('\n'), maxBuffer: 1 << 26 }).toString().trim();
}

export function sitePagesPlugin() {
  let root = process.cwd();
  let outDir = 'dist';
  return {
    name: 'algoglyph-site-pages',
    apply: 'build',
    configResolved(c) { root = c.root; outDir = resolve(c.root, c.build.outDir); },
    writeBundle: {
      order: 'post',
      sequential: true,
      handler() {
        const built = distFiles(outDir);
        const css = built.find((f) => /^assets\/index-[^/]*\.css$/.test(f));
        if (!css) this.error('site-pages: the build has no assets/index-*.css for the pages');
        const { errors: bad, model } = loadCatalogue(root);
        if (bad.length) this.error(`site-pages: the catalogue has ${bad.length} error(s)`);
        const papers = new Set(built.map((f) => /^papers\/([^/]+)\/index\.html$/.exec(f)?.[1]).filter(Boolean));
        const { files, cards, errors } = sitePages(root, model, css, papers);
        if (errors.length) this.error(`site-pages: ${errors.length} finding(s)\n  ${errors.slice(0, 40).join('\n  ')}`);
        for (const [f, html] of files) { mkdirSync(dirname(join(outDir, f)), { recursive: true }); writeFileSync(join(outDir, f), html); }
        console.log(`site-pages: ${files.size} pages; ${drawCards(root, outDir, cards)}`);
      },
    },
  };
}
