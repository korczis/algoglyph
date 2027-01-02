// Writes papers/, blog/ and docs/ into the build (ADR 0041, #55): one static page per contracted
// algorithm, per post and per document of the repository (./records.mjs), with their indexes, before the sitemap and the offline list are derived from the output.
// Production builds only. A post or a paper the gate would refuse fails the build.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { blogIndex, BLOG_DIR, paperPage, papersIndex, postPage } from './papers-html.mjs';
import { facts, judgeTwin, posts } from './blog.mjs';
import { loadCatalogue } from './catalogue.mjs';
import { documents, FONT, fontCovers, formulaFindings } from './formulas.mjs';
import { findings, judge, papers, PAPERS_DIR, readBaseline } from './papers.mjs';
import { pictureFindings, recordFiles, records as documentsOf } from './records.mjs';
import { namesIn, pageNames, recordsOf } from './page-names.mjs';
import { LOCALE_DIR, LOCALES, PIVOT, readLocale } from './site-i18n.mjs';
import { sayModel } from './site-twins.mjs';

/** What draws the diagrams of a page without the bundle: a chunk of its own, asked for only by a page that has one. */
const DIAGRAMS = 'src/ide/diagrams-page.ts';

/** `{ files, errors, names }`: every page by its path, why the build may not have them, and the names they link. */
export function paperFiles(root, model, css, diagrams = 'assets/diagrams-page.js') {
  const all = papers(root, model);
  const records = recordsOf(root);
  const hooks = readdirSync(join(root, 'hooks')).filter((f) => f.endsWith('.rhai')).length;
  const blog = posts(root, facts(all, hooks));
  const errors = [...findings(all, readBaseline(root)), ...blog.errors, ...formulaFindings(documents(root), fontCovers(readFileSync(join(root, FONT))))];
  // every page in every language (rule project.bilingual-site): a post without its translation is refused
  const names = { [PIVOT]: namesIn(PIVOT, [model], records) };
  const others = LOCALES.filter((l) => l !== PIVOT).map((lang) => {
    const said = posts(root, facts(all, hooks), lang);
    errors.push(...said.errors, ...blog.posts.flatMap((p) => judgeTwin(p, said.posts.find((x) => x.slug === p.slug && x.date === p.date))),
      ...said.posts.filter((x) => !blog.posts.some((p) => p.slug === x.slug)).map((x) => `${x.file}: translates no post`));
    const own = sayModel(root, lang, model, readLocale(root, lang));
    names[lang] = namesIn(lang, [own, model], records);
    return { lang, all: papers(root, own, lang), posts: said.posts };
  });
  if (errors.length) return { files: {}, errors, papers: all, posts: blog.posts, names };
  const files = {};
  const site = { names: pageNames(names), diagrams };
  for (const x of [{ lang: PIVOT, all, posts: blog.posts }, ...others]) {
    const dir = LOCALE_DIR[x.lang];
    files[`${dir}${PAPERS_DIR}/index.html`] = papersIndex(x.all, css, x.lang, site);
    files[`${dir}${BLOG_DIR}/index.html`] = blogIndex(x.posts, css, x.lang, site);
    for (const p of x.all) files[`${dir}${PAPERS_DIR}/${p.id}/index.html`] = paperPage(p, judge(p), css, x.lang, site);
    for (const p of x.posts) files[`${dir}${BLOG_DIR}/${p.slug}/index.html`] = postPage(p, css, x.lang, site);
  }
  // the repository's own documents, in the frame of every language
  const docs = recordFiles(documentsOf(root), css, LOCALES, site);
  errors.push(...pictureFindings(root, docs.images));
  return { files: { ...files, ...docs.files }, images: docs.images, errors, papers: all, posts: blog.posts, names };
}

export function papersPlugin() {
  let root = process.cwd();
  let chunk = '';
  return {
    name: 'algoglyph-papers',
    apply: 'build',
    configResolved(c) { root = c.root; },
    buildStart() { chunk = this.emitFile({ type: 'chunk', id: join(root, DIAGRAMS), name: 'diagrams-page' }); },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const css = Object.keys(bundle).find((f) => /^assets\/index-[^/]*\.css$/.test(f));
        if (!css) this.error('papers: the build has no assets/index-*.css for the pages');
        const { errors, model } = loadCatalogue(root);
        if (errors.length) this.error(`papers: the catalogue has ${errors.length} error(s)`);
        const made = paperFiles(root, model, css, this.getFileName(chunk));
        if (made.errors.length) this.error(`papers: ${made.errors.length} finding(s)\n  ${made.errors.join('\n  ')}`);
        for (const [fileName, source] of Object.entries(made.files)) this.emitFile({ type: 'asset', fileName, source });
        for (const fileName of made.images) this.emitFile({ type: 'asset', fileName, source: readFileSync(join(root, fileName)) });
      },
    },
  };
}
