// Writes papers/ and blog/ into the build (ADR 0041): one static page per contracted algorithm and
// per post, with their indexes, before the sitemap and the offline list are derived from the output.
// Production builds only. A post or a paper the gate would refuse fails the build.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { blogIndex, BLOG_DIR, paperPage, papersIndex, postPage } from './papers-html.mjs';
import { facts, posts } from './blog.mjs';
import { loadCatalogue } from './catalogue.mjs';
import { documents, FONT, fontCovers, formulaFindings } from './formulas.mjs';
import { findings, judge, papers, PAPERS_DIR, readBaseline } from './papers.mjs';

/** `{ files, errors }`: every page by its path, and why the build may not have them. */
export function paperFiles(root, model, css) {
  const all = papers(root, model);
  const hooks = readdirSync(join(root, 'hooks')).filter((f) => f.endsWith('.rhai')).length;
  const blog = posts(root, facts(all, hooks));
  const errors = [...findings(all, readBaseline(root)), ...blog.errors, ...formulaFindings(documents(root), fontCovers(readFileSync(join(root, FONT))))];
  if (errors.length) return { files: {}, errors, papers: all, posts: blog.posts };
  const files = { [`${PAPERS_DIR}/index.html`]: papersIndex(all, css), [`${BLOG_DIR}/index.html`]: blogIndex(blog.posts, css) };
  for (const p of all) files[`${PAPERS_DIR}/${p.id}/index.html`] = paperPage(p, judge(p), css);
  for (const p of blog.posts) files[`${BLOG_DIR}/${p.slug}/index.html`] = postPage(p, css);
  return { files, errors, papers: all, posts: blog.posts };
}

export function papersPlugin() {
  let root = process.cwd();
  return {
    name: 'algoglyph-papers',
    apply: 'build',
    configResolved(c) { root = c.root; },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const css = Object.keys(bundle).find((f) => /^assets\/index-[^/]*\.css$/.test(f));
        if (!css) this.error('papers: the build has no assets/index-*.css for the pages');
        const { errors, model } = loadCatalogue(root);
        if (errors.length) this.error(`papers: the catalogue has ${errors.length} error(s)`);
        const made = paperFiles(root, model, css);
        if (made.errors.length) this.error(`papers: ${made.errors.length} finding(s)\n  ${made.errors.join('\n  ')}`);
        for (const [fileName, source] of Object.entries(made.files)) this.emitFile({ type: 'asset', fileName, source });
      },
    },
  };
}
