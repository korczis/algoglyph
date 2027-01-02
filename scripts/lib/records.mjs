// The repository's own documents as pages of the site (korczis/algoglyph#55, rule
// project.plate-code-and-docs): every ADR, every project rule and every Markdown file of docs/, found in the
// tracked tree, rendered by the one renderer (src/ide/markdown.ts) inside the frame of the papers
// (./papers-html.mjs). docs/index.html lists them. Where a file's page lies is src/ide/records.ts.
// The frame is in both languages; a document is in English, and its Czech page says so.
import { readFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { DOCS_DIR, recordHref } from '../../src/ide/records.ts';
import { typeset } from './formulas.mjs';
import { esc, pathIn, shell, twins } from './papers-html.mjs';
import { privateDrawing, privateLines } from './private-text.mjs';
import { field, trackedFiles } from './record-names.mjs';

const { renderMarkdown, splitFront } = await import('../../src/ide/markdown.ts');
const { REPO } = await import('../../src/ide/links.ts');

/** The frame's words in each language of the site (rule project.bilingual-site). */
export const SAID = {
  en: {
    docs: 'Docs', lead: 'How algoglyph is built and what holds it: the decisions, the rules every change follows, and the guides. Each page is the file of the repository, rendered.',
    adr: 'Architecture decisions', rule: 'Project rules', doc: 'Guides and reports', contents: 'Contents', source: 'The file on GitHub', english: '',
    is: { accepted: 'accepted', proposed: 'proposed', superseded: 'superseded', active: 'active', blocking: 'blocking', advisory: 'advisory' }, version: (n) => `version ${n}`,
    title: (t) => t, description: (d) => d,
  },
  cs: {
    docs: 'Dokumentace', lead: 'Jak je algoglyph postavený a co ho drží: rozhodnutí, pravidla, kterými se řídí každá změna, a příručky. Každá stránka je vykreslený soubor repozitáře.',
    adr: 'Architektonická rozhodnutí', rule: 'Pravidla projektu', doc: 'Příručky a zprávy', contents: 'Obsah', source: 'Soubor na GitHubu', english: 'Dokumenty repozitáře jsou anglicky. Česky je tu jen rámec stránky.',
    is: { accepted: 'přijato', proposed: 'navrženo', superseded: 'nahrazeno', active: 'platí', blocking: 'závazné', advisory: 'doporučené' }, version: (n) => `verze ${n}`,
    // what a search result or a shared link shows before the page opens: the document is in English
    title: (t) => `${t} (anglicky)`, description: (d) => `Anglicky: ${d}`,
  },
};
const KINDS = ['adr', 'rule', 'doc'];

/** A line of Markdown as plain text: the marks go, a star that is no mark ("A*", a glob in code) stays. */
export const plain = (md) => {
  const code = [];
  return md.replace(/(`+)(.+?)(?<!`)\1(?!`)/gs, (_, marks, c) => `\u0000${code.push(c.trim()) - 1}\u0000`).replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(?<![\w*])(\*{1,2})(?=[^\s*])(.*?[^\s*])\1(?![\w*])/gs, '$2').replace(/\u0000(\d+)\u0000/g, (_, i) => code[i]).replace(/\s+/g, ' ').trim();
};
/** Who asked, when and in what words: the record of a decision, never what a page says it is about. */
const ASKED = /\bverbatim\b|AskUserQuestion|\bsession\s+`?[0-9a-f]{8}/i;
/** The first paragraph of a text that is its own, without its marks, for the head of its page. */
const opening = (body) => plain((body.split(/\n\s*\n/).map((b) => b.trim()).find((b) => /^(?:[\p{L}`*[]|\d+\. |- )/u.test(b) && !ASKED.test(b)) ?? '').replace(/^(?:\d+\.|-)\s+/, '').split(/\n(?:\d+\.|-)\s/)[0]);
/** An ADR says what was decided, in the first sentences of its decision; its context quotes who asked. */
const decided = (body) => {
  const text = opening(body.split(/^## Decision\b.*$/m)[1] ?? body);
  const ends = [...text.matchAll(/[.!?](?=\s+[\p{Lu}`]|$)/gu)].map((m) => m.index + 1);
  return text.slice(0, ends.find((e) => e >= 60) ?? ends.at(-1)).replace(/:$/, '.');
};
/** A rule's statement is a sentence of YAML with code between backticks: a star in it is a star. */
const sentence = (s) => s.split(/(`[^`]*`)/).map((x, i) => (i % 2 ? x : x.replace(/[*_]/g, '\\$&'))).join('');
const cut = (s) => (s.length > 300 ? `${s.slice(0, 297).replace(/\s+\S*$/, '')}…` : s);

/** Every document that has a page, in the order of the index. */
export function records(root, files = trackedFiles(root)) {
  return files.filter((f) => recordHref(f)).map((file) => {
    const source = readFileSync(join(root, file), 'utf8');
    const found = privateLines(source);
    if (found.length) throw new Error(`a document with a page holds what a public page may not (scripts/lib/private-text.mjs): ${found.map((l) => `${file}:${l}`).join(', ')}`);
    const { front, body } = splitFront(source);
    const of = (key) => field(front ?? '', key);
    const kind = file.startsWith('docs/') ? 'doc' : file.includes('/adrs/') ? 'adr' : 'rule';
    const title = (of('title') || /^# (.+)$/m.exec(body)[1]).replace(/`/g, '');
    // the page's own heading is the title: an ADR and a guide open with theirs, a rule has none
    const text = kind === 'rule' ? `${sentence(of('statement'))}\n\n${body}` : body.replace(/^# .+\n/m, '');
    return { file, kind, title, text, path: recordHref(file).slice(2), id: kind === 'rule' ? of('id') : kind === 'adr' ? `ADR ${posix.basename(file).slice(0, 4)}` : '',
      version: of('version'), status: of('status'), class: of('class'), date: of('date'), description: cut(of('description') || (kind === 'adr' ? decided(body) : opening(body.replace(/^# .+\n/m, '')))) };
  }).sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || (a.id || a.title).localeCompare(b.id || b.title));
}

const PILL = 'inline-flex items-center px-2.5 py-0.5 text-xs font-medium rounded-sm bg-neutral-tertiary-medium text-gray-800 dark:text-gray-300';
const facts = (r, w) => [r.id, r.version && w.version(r.version), w.is[r.status] ?? r.status, w.is[r.class] ?? r.class, r.date].filter(Boolean);
const note = (w) => (w.english ? `<p class="mb-4 sentence text-body">${esc(w.english)}</p>` : '');
const upOf = (path) => '../'.repeat(path.split('/').filter(Boolean).length);

/** One document: its frame, its contents, its text, and the pictures it shows by their repository path. */
export function recordPage(r, css, lang, site) {
  const w = SAID[lang];
  const path = pathIn(lang, r.path);
  const app = `${upOf(path)}${pathIn(lang, '')}`;
  const linker = site.names?.(lang, app, `./${r.path}`)(r.text);
  const { html, headings } = renderMarkdown(r.text, { path: r.file, fragment: true, linker, typeset, ui: lang });
  const images = [];
  // a rule's sections are first headings, and the page has one; a link into the site starts at its root
  const text = html.replace(/(<\/?h)([1-5])\b/g, (_, h, n) => `${h}${Number(n) + Number(r.kind === 'rule')}`)
    .replace(/(<a [^>]*?href=")(#\/|\.\/)/g, (_, a, to) => `${a}${app}${to === './' ? '' : to}`)
    .replace(/<img src="(?![a-z]+:)([^"]+)"/g, (_, src) => { const at = posix.join(dirname(r.file), src); images.push(at); return `<img class="max-w-full h-auto" src="${upOf(path)}${at}"`; });
  const top = headings.filter((x) => x.depth === (r.kind === 'rule' ? 1 : 2));
  const toc = top.map((x) => `<li><a class="inline-flex items-center min-w-11 min-h-11 lg:min-h-0 lg:py-1 text-body-strong hover:text-primary-700 dark:hover:text-white" href="#${x.id}">${esc(x.text)}</a></li>`).join('');
  const body = `<div class="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
<nav aria-label="${w.contents}" class="text-sm lg:sticky lg:top-6 lg:self-start lg:max-h-[90vh] lg:overflow-y-auto" tabindex="0"><details class="card" data-contents><summary class="font-semibold text-heading cursor-pointer">${w.contents}</summary><ol class="mt-2"${lang === 'en' ? '' : ' lang="en"'}>${toc}</ol></details><script>if(matchMedia('(width >= 64rem)').matches)document.querySelector('[data-contents]').open=true</script></nav>
<article class="min-w-0 card" data-record="${r.kind}">
<header class="pb-6 mb-6 border-b border-default-medium">
<p class="flex flex-wrap gap-2 mb-2">${facts(r, w).map((f) => `<span class="${PILL}">${esc(f)}</span>`).join('')}</p>
<h1 class="mb-3 page-title"${lang === 'en' ? '' : ' lang="en"'}>${esc(r.title)}</h1>
${note(w)}<p><a class="btn-secondary" href="${esc(REPO + r.file)}">${w.source}</a></p>
</header>
<div class="break-words ag-markdown" data-record-text${lang === 'en' ? '' : ' lang="en"'}>
${text}</div>
</article>
</div>`;
  return { images, html: shell({
    path, title: w.title(r.title), crumb: r.title, titleLang: 'en', description: w.description(r.description), css, lang, diagrams: site.diagrams, alternates: twins(r.path), crumbs: [{ name: w.docs, path: pathIn(lang, `${DOCS_DIR}/`) }],
    ld: { '@type': 'TechArticle', headline: w.title(r.title), description: w.description(r.description), inLanguage: 'en', isAccessibleForFree: true, ...(r.date ? { datePublished: r.date } : {}), author: { '@type': 'Organization', name: 'algoglyph' } }, body,
  }) };
}

/** docs/: every document, by what it is. */
export function recordsIndex(all, css, lang) {
  const w = SAID[lang];
  const group = (kind) => `<section class="mb-8"><h2 id="${kind}" class="mb-3 text-xl font-semibold text-heading">${w[kind]}</h2><ul class="divide-y divide-default-medium card">${all.filter((r) => r.kind === kind)
    .map((r) => `<li class="py-2"><a class="inline-flex items-center min-h-11 font-medium text-heading hover:underline"${lang === 'en' ? '' : ' lang="en"'} href="${upOf(pathIn(lang, `${DOCS_DIR}/`))}${pathIn(lang, r.path)}">${esc(r.title)}</a><p class="flex flex-wrap gap-2">${facts(r, w).map((f) => `<span class="${PILL}">${esc(f)}</span>`).join('')}</p></li>`).join('')}</ul></section>`;
  return shell({ path: pathIn(lang, `${DOCS_DIR}/`), lang, alternates: twins(`${DOCS_DIR}/`), title: w.docs, description: w.lead, css, crumbs: [], type: 'website', ld: { '@type': 'CollectionPage', name: w.docs },
    body: `<h1 class="mb-3 page-title">${w.docs}</h1><p class="max-w-3xl mb-4 text-lg text-body">${esc(w.lead)}</p>${note(w)}${KINDS.map(group).join('')}` });
}

/** Every page of the documents by its path, in every language, and the repository's pictures they show. */
export function recordFiles(all, css, langs, site) {
  const files = {};
  const images = new Set();
  const at = new Map();
  for (const r of all) {
    if (at.has(r.path)) throw new Error(`${r.path}: ${at.get(r.path)} and ${r.file} have one address`);
    at.set(r.path, r.file);
  }
  for (const lang of langs) {
    files[`${pathIn(lang, DOCS_DIR)}/index.html`] = recordsIndex(all, css, lang);
    for (const r of all) {
      const page = recordPage(r, css, lang, site);
      files[`${pathIn(lang, r.path)}index.html`] = page.html;
      page.images.forEach((i) => images.add(i));
    }
  }
  return { files, images: [...images] };
}

/** What a picture the pages show says and a public page may not, as `<file>:<line>: <kind>`. A drawing is text; a photograph is not read. */
export const pictureFindings = (root, images) => images.filter((f) => f.endsWith('.svg')).flatMap((f) => privateDrawing(readFileSync(join(root, f), 'utf8')).map((l) => `${f}:${l}`));
