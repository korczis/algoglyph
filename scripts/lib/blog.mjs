// The blog (ADR 0041, rule project.pages-are-papers): content/blog/<date>-<slug>.md, front matter
// and `## ` sections. A post is held to the papers' standard: an abstract, an introduction, the
// limits of what it claims, and references the text cites by number. A number about the collection
// is written `{{name}}` and filled from the repository (rule project.derived-facts).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

export const CONTENT = 'content/blog';
/** The sections every post has besides its own. */
export const REQUIRED = Object.freeze(['abstract', 'introduction', 'limitations']);
const slugOf = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** What a post may name as `{{name}}`: counted from the papers and the hook files. */
export const facts = (papers, hooks) => ({
  papers: papers.length,
  theorems: papers.reduce((n, p) => n + (p.proofs?.main.filter((t) => !t.open).length ?? 0), 0),
  case_theorems: papers.reduce((n, p) => n + (p.proofs?.cases ?? 0), 0),
  without_theorem: papers.filter((p) => !p.proofs?.main.some((t) => !t.open)).length,
  hook_files: hooks,
});

/** One post from its file's text, with what is wrong with it. */
export function parsePost(file, text, known) {
  const errors = [];
  const name = /(?:^|\/)(\d{4}-\d{2}-\d{2})-([a-z0-9-]+)\.md$/.exec(file);
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  if (!name || !m) return { file, errors: [`${file}: is not <date>-<slug>.md with front matter`] };
  const fm = parse(m[1]) ?? {};
  const body = m[2].replace(/\{\{(\w+)\}\}/g, (_, k) => {
    if (!(k in known)) errors.push(`${file}: {{${k}}} is no fact (${Object.keys(known).join(', ')})`);
    return String(known[k] ?? '');
  });
  const parts = body.split(/^## /m);
  if (parts[0].trim()) errors.push(`${file}: text before the first section`);
  const sections = parts.slice(1).map((p) => {
    const at = p.indexOf('\n');
    const title = p.slice(0, at).trim();
    return { id: slugOf(title), title, md: p.slice(at + 1).trim() };
  });
  for (const k of ['title', 'description', 'authored_by']) if (!fm[k]) errors.push(`${file}: no ${k}`);
  if (!fm.tags?.length) errors.push(`${file}: no tags`);
  for (const r of REQUIRED) if (!sections.find((s) => s.id === r)?.md) errors.push(`${file}: no ${r}`);
  if (sections[0] && sections[0].id !== 'abstract') errors.push(`${file}: does not open with its abstract`);
  const references = fm.references ?? [];
  if (!references.length) errors.push(`${file}: no reference`);
  references.forEach((r, i) => {
    if (!r.title || !r.author || !r.year) errors.push(`${file}: reference ${i + 1} lacks its author, year or title`);
    if (!body.includes(`[${i + 1}](#ref-${i + 1})`)) errors.push(`${file}: reference ${i + 1} is never cited`);
  });
  for (const [, n] of body.matchAll(/\]\(#ref-(\d+)\)/g)) if (!references[n - 1]) errors.push(`${file}: cites [${n}], which is not in its references`);
  return { file, date: name[1], slug: name[2], title: fm.title, description: fm.description, authored_by: fm.authored_by, tags: fm.tags ?? [], references, sections, errors };
}

/** Every post, newest first, and what is wrong with any of them. */
export function posts(root, known) {
  const dir = join(root, CONTENT);
  const all = (existsSync(dir) ? readdirSync(dir) : []).filter((f) => f.endsWith('.md')).sort().reverse()
    .map((f) => parsePost(`${CONTENT}/${f}`, readFileSync(join(dir, f), 'utf8'), known));
  return { posts: all, errors: all.flatMap((p) => p.errors) };
}
