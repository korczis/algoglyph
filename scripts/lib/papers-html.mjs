// The HTML of the papers and of the blog (ADR 0041): static pages a crawler reads without running
// anything, in the site's own stylesheet and Flowbite Pro classes. Pure: the model of
// scripts/lib/papers.mjs and scripts/lib/blog.mjs in, text out. Every fact is escaped text or
// Markdown rendered with raw HTML shown as text.
import { Marked } from 'marked';
import { SITE } from '../../src/core/site.ts';
import { markAlone } from '../../src/ide/alone.ts';
import { typeset } from './formulas.mjs';
import { blockFor, COPY_SCRIPT } from './highlight.mjs';
import { PAPERS_DIR, SECTIONS } from './papers.mjs';

export const BLOG_DIR = 'blog';
/** The frame's own words in each language of the site (rule project.bilingual-site). */
const WORDS = {
  en: { skip: 'Skip to content', main: 'Main', collection: 'Collection', papers: 'Papers', blog: 'Blog', source: 'Source', crumbs: 'Breadcrumb', language: 'Language', foot: 'algoglyph: algorithms drawn, tested and proved in the open.' },
  cs: { skip: 'Přeskočit na obsah', main: 'Hlavní navigace', collection: 'Sbírka', papers: 'Články', blog: 'Blog', source: 'Zdrojový kód', crumbs: 'Drobečková navigace', language: 'Jazyk', foot: 'algoglyph: algoritmy kreslené, testované a dokazované veřejně.' },
};
const OG = { en: 'en_US', cs: 'cs_CZ' };
const REPO = 'https://github.com/korczis/algoglyph/blob/main/';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const line = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
/** JSON inside a script element: `<` escaped, so no text can close it. */
const jsonLd = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;

const { formulas } = await import('../../src/ui/formula.ts');

/**
 * Markdown whose links stay inside the site or open the repository, and whose HTML is text. `count`
 * numbers the formulas on through a page made of several texts.
 */
export function markdown(md, { up, from, lang: ui = 'en', count = { n: 0 } }) {
  const m = new Marked({ gfm: true });
  m.use({ renderer: {
    html: ({ text }) => esc(text),
    // a block wider than a phone scrolls on its own, and a keyboard can reach it (WCAG 2.1.1)
    code: ({ text, lang }) => blockFor(ui)(text, lang),
    link({ href, tokens }) {
      const to = /^[a-z]+:/i.test(href) ? href : href.startsWith('#/') ? `${up}${href}` : href.startsWith('#') || href.startsWith(up) ? href : new URL(href, `${REPO}${from}`).href;
      return `<a href="${esc(to)}">${this.parser.parseInline(tokens)}</a>`;
    },
    table(t) {
      const row = (cells, tag) => `<tr>${cells.map((c) => `<${tag}>${this.parser.parseInline(c.tokens)}</${tag}>`).join('')}</tr>`;
      return `<div class="ag-table" tabindex="0"><table><thead>${row(t.header, 'th')}</thead><tbody>${t.rows.map((r) => row(r, 'td')).join('')}</tbody></table></div>`;
    },
  } });
  m.use(formulas({ count, typeset, lang: ui }));
  return markAlone(m.parse(md));
}

const BADGE = 'inline-flex items-center px-2.5 py-0.5 text-xs font-medium rounded-sm';
const GREEN = `${BADGE} bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300`;
const YELLOW = `${BADGE} bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300`;
const GRAY = `${BADGE} bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300`;
const NAV = 'inline-flex items-center min-h-11 px-3 text-base font-medium text-gray-900 rounded-lg hover:bg-gray-100 dark:text-white dark:hover:bg-gray-700';

/** One page: the head a crawler reads, the navbar, the breadcrumb, the article and the footer. */
// `lang` and `alternates` ({ en: path, cs: path }) name the page's language and its twin; `image` is its own card.
export function shell({ path, title, description, css, crumbs, ld, body, type = 'article', lang = 'en', alternates = null, image = 'og.jpg', imageAlt = title, script = '' }) {
  const w = WORDS[lang];
  const app = lang === 'en' ? '' : `${lang}/`;
  const url = SITE + path;
  const up = '../'.repeat(path.split('/').filter(Boolean).length);
  const trail = [{ name: 'algoglyph', path: app }, ...crumbs, { name: title, path }];
  return `<!doctype html>
<html lang="${lang}" class="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${esc(title)} · algoglyph</title>
<meta name="description" content="${esc(line(description))}">
<link rel="canonical" href="${esc(url)}">
${alternates ? [...Object.entries(alternates), ['x-default', alternates.en]].map(([l, p]) => `<link rel="alternate" hreflang="${l}" href="${esc(SITE + p)}">`).join('\n') : ''}
<meta property="og:locale" content="${OG[lang]}">
${alternates ? Object.keys(alternates).filter((l) => l !== lang).map((l) => `<meta property="og:locale:alternate" content="${OG[l]}">`).join('\n') : ''}
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="algoglyph">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(line(description))}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(SITE + image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(imageAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(line(description))}">
<meta name="twitter:image" content="${esc(SITE + image)}">
<meta name="twitter:image:alt" content="${esc(imageAlt)}">
<link rel="icon" href="${up}favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${up}${esc(css)}">
<script>try{const s=localStorage.getItem('color-theme');document.documentElement.classList.toggle('dark',s?s==='dark':matchMedia('(prefers-color-scheme: dark)').matches)}catch(e){}</script>
${ld ? jsonLd({ '@context': 'https://schema.org', url, ...ld }) : ''}
${jsonLd({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: trail.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: SITE + c.path })) })}
${script}
${body.includes('data-shell-copy') ? COPY_SCRIPT : ''}
</head>
<body class="antialiased bg-gray-50 dark:bg-gray-900">
<a href="#main" class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-white focus:text-gray-900 focus:rounded-lg">${w.skip}</a>
<header class="bg-white border-b border-gray-200 dark:bg-gray-800 dark:border-gray-700">
<nav class="flex flex-wrap items-center justify-between max-w-screen-xl px-4 py-2 mx-auto" aria-label="${w.main}">
<a href="${up}${app}" class="inline-flex items-center text-xl font-semibold text-gray-900 min-h-11 dark:text-white"><img src="${up}favicon.svg" class="w-8 h-8 mr-3" alt="" width="32" height="32">algoglyph</a>
<div class="flex flex-wrap items-center"><a class="${NAV}" href="${up}${app}#/collection">${w.collection}</a><a class="${NAV}" href="${up}${PAPERS_DIR}/">${w.papers}</a><a class="${NAV}" href="${up}${BLOG_DIR}/">${w.blog}</a>${alternates ? `<span class="btn-group ms-2" role="group" aria-label="${w.language}" data-lang-switch>${Object.entries(alternates).map(([l, p]) => `<a class="btn-segment min-h-11" href="${up}${esc(p)}" hreflang="${l}" lang="${l}"${l === lang ? ' aria-current="true"' : ''}>${l.toUpperCase()}</a>`).join('')}</span>` : ''}</div>
</nav>
</header>
<main id="main" class="max-w-screen-xl px-4 py-6 mx-auto lg:py-10">
<nav class="mb-5 overflow-x-auto" aria-label="${w.crumbs}"><ol class="inline-flex items-center gap-2 text-sm whitespace-nowrap">
${trail.map((c, i) => (i === trail.length - 1 ? `<li aria-current="page" class="text-gray-600 dark:text-gray-300">${esc(c.name)}</li>`
    : `<li><a class="inline-flex items-center min-w-11 text-gray-700 min-h-11 hover:text-primary-700 dark:text-gray-300 dark:hover:text-white" href="${up}${esc(c.path)}">${esc(c.name)}</a></li><li aria-hidden="true" class="text-gray-500">/</li>`)).join('\n')}
</ol></nav>
${body}
</main>
<footer class="bg-white border-t border-gray-200 dark:bg-gray-800 dark:border-gray-700">
<div class="flex flex-wrap items-center justify-between max-w-screen-xl gap-2 px-4 py-6 mx-auto text-sm text-gray-600 dark:text-gray-300"><span>${w.foot}</span><span class="flex flex-wrap gap-x-4"><a class="inline-flex items-center justify-center min-w-11 min-h-11 hover:underline" href="${up}${PAPERS_DIR}/">${w.papers}</a><a class="inline-flex items-center justify-center min-w-11 min-h-11 hover:underline" href="${up}${BLOG_DIR}/">Blog</a><a class="inline-flex items-center justify-center min-w-11 min-h-11 hover:underline" href="https://github.com/korczis/algoglyph">${w.source}</a></span></div>
</footer>
</body>
</html>
`;
}

/** The article's frame: a numbered table of contents beside the text from lg up, above it on a phone. */
export function article({ kicker, title, byline, actions = '', sections }) {
  const toc = sections.map((s, i) => `<li><a class="inline-flex items-center min-h-11 lg:min-h-0 lg:py-1 text-gray-700 hover:text-primary-700 dark:text-gray-300 dark:hover:text-white" href="#${s.id}">${i ? `${i}. ` : ''}${esc(s.title)}</a></li>`).join('');
  return `<div class="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
<nav aria-label="Contents" class="text-sm lg:sticky lg:top-6 lg:self-start"><details open class="card"><summary class="font-semibold text-gray-900 cursor-pointer dark:text-white">Contents</summary><ol class="mt-2">${toc}</ol></details></nav>
<article class="min-w-0 card" data-paper>
<header class="pb-6 mb-6 border-b border-gray-200 dark:border-gray-700">
<p class="mb-2 text-sm text-gray-600 dark:text-gray-300">${kicker}</p>
<h1 class="mb-3 text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl dark:text-white">${esc(title)}</h1>
<p class="text-sm text-gray-600 dark:text-gray-300">${byline}</p>
${actions}</header>
<div class="ag-markdown">
${sections.map((s, i) => `<section id="${s.id}" data-paper-section="${s.id}" class="scroll-mt-6"><h2>${i ? `${i}. ` : ''}${esc(s.title)}</h2>\n${s.html}\n</section>`).join('\n')}
</div>
</article>
</div>`;
}

const cite = (r) => [r.author, r.year ? `(${r.year})` : '', `<cite>${esc(r.title)}</cite>`].map((x, i) => (i < 2 ? esc(x) : x)).filter(Boolean).join(' ')
  + [r.publisher, r.where].filter(Boolean).map((x) => `. ${esc(x)}`).join('') + '.'
  + (r.url || r.doi ? ` <a href="${esc(r.url ?? `https://doi.org/${r.doi}`)}">${esc(r.doi ?? 'link')}</a>` : '');

/** A numbered reference list; the numbers are what `[1]` in the text leads to. */
export const references = (refs) => `<ol>${refs.map((r, i) => `<li id="ref-${i + 1}">${cite(r)}</li>`).join('')}</ol>`;
export const missing = (what) => `<p><strong>Not here yet.</strong> ${esc(what)}</p>`;

function theorem(p, t, n) {
  const says = t.says ? markdown(t.says, { up: '../../', from: p.proofs.file }) : '';
  return `<div class="p-4 my-4 border border-gray-200 rounded-lg dark:border-gray-700" id="${esc(t.name)}" data-theorem="${esc(t.name)}">
<p class="flex flex-wrap items-center gap-2 !mt-0"><strong>Theorem ${n}</strong> <a class="link-alone" href="${REPO}${p.proofs.file}#L${t.line}"><code>${esc(t.name)}</code></a> <span class="${t.open ? YELLOW : GREEN}">${t.open ? 'open goal' : 'proved in Lean'}</span></p>
${says}${blockFor('en')(t.statement, 'lean', { numbers: false })}
</div>`;
}

/** The sections of one algorithm's paper, in the order of SECTIONS. `lacks`: what judge() found. */
export function paperSections(p, lacks) {
  const at = { up: '../../', from: `algorithms/${p.id}/README.md`, count: { n: 0 } };
  const md = (s) => (s ? markdown(s, at) : '');
  const rows = (head, body) => markdown(`| ${head.join(' | ')} |\n|${head.map(() => '---').join('|')}|\n${body.map((r) => `| ${r.map((c) => line(c).replaceAll('|', '\\|')).join(' | ')} |`).join('\n')}`, at);
  const list = (xs) => md(xs.map((x) => `- ${line(x)}`).join('\n'));
  const pr = p.proofs;
  const html = {
    abstract: md(p.abstract),
    introduction: md(p.introduction),
    definitions: `<h3>Input</h3>${rows(['Name', 'Type', 'Meaning'], p.definitions.inputs.map((x) => [`\`${x.name}\``, x.type, x.meaning]))}`
      + `<h3>Output</h3>${rows(['Name', 'Type'], p.definitions.outputs.map((x) => [`\`${x.name}\``, x.type]))}`
      + (p.definitions.assumptions.length ? `<h3>Assumptions</h3>${list(p.definitions.assumptions)}` : ''),
    method: `${md(p.method.explanation)}<h3>Steps</h3>${md(p.method.steps)}`
      + `<h3>Listing</h3><p>The script that runs on the site, on the command line and as an MCP tool is one file, <a href="${REPO}algorithms/${p.id}/algorithm.rhai"><code>algorithm.rhai</code></a>.</p><details><summary>Show its ${p.listing.split('\n').length - 1} lines</summary>${blockFor('en')(p.listing, 'rhai')}</details>`
      + (p.hooks.length ? `<h3>Extend it</h3><p>These functions are called on a run's own events, without a rebuild. The oracle judges the answer they cannot change.</p>${p.hooks.map((k) => `<details><summary><code>${esc(k.file)}</code></summary>${blockFor('en')(k.source, 'rhai')}<p><a class="link-alone" href="../../#/ide/${p.id}?hooks=${k.name}">Run ${esc(k.name)} on ${esc(p.title)}</a></p></details>`).join('')}` : ''),
    complexity: `<p><span class="bound" translate="no">${esc(p.complexity.bound)}</span></p>${md(p.complexity.reading)}`,
    theorems: pr ? `<p>Stated and proved in <a href="${REPO}${pr.file}"><code>${esc(pr.file)}</code></a>, compiled by the pinned Lean 4 in every build. The theorems are about a model of the algorithm; the limitations below say what that leaves open.</p>`
      + pr.main.map((t, i) => theorem(p, t, i + 1)).join('')
      + (pr.lemmas.length ? `<details><summary>Lemmas on the way: ${pr.lemmas.length}</summary><ul>${pr.lemmas.map((t) => `<li><a class="link-alone" href="${REPO}${pr.file}#L${t.line}"><code>${esc(t.name)}</code></a></li>`).join('')}</ul></details>` : '')
      + (pr.cases ? `<p><span class="${GREEN}">case by case</span> Lean also proves the model's answer on each of ${pr.cases} reference cases, in <a href="${REPO}${pr.caseFile}"><code>${esc(pr.caseFile)}</code></a>.</p>` : '') : '',
    evaluation: `<p>The script runs on ${p.evaluation.cases.length} reference cases, and an oracle that shares no code with it judges every answer${p.evaluation.refused ? `; ${p.evaluation.refused} more requests must be refused` : ''}.</p>`
      + `<h3>What the oracle checks</h3>${list(p.evaluation.properties.map((x) => `\`${x.id}\`: ${x.says}`))}`
      + `<details><summary>Reference cases: ${p.evaluation.cases.length}</summary>${rows(['Case', 'Why it is there'], p.evaluation.cases.map((c) => [`\`${c.id}\``, c.why]))}</details>`
      + `<h3>Experiment</h3>${md(p.evaluation.experiment)}`,
    limitations: (pr?.notProved.length ? `<h3>Not proved</h3>${list(pr.notProved)}` : '') + (p.misconceptions.length ? `<h3>Common misreadings</h3>${list(p.misconceptions)}` : ''),
    reproducibility: p.contract ? rows(['What', 'Value'], [
      ['Contract', `version ${p.contract.version}, \`${p.contract.digest}\``],
      ['Lean level', p.contract.level ? `${p.contract.level.level}: ${p.contract.level.name}` : 'none'],
      ['What that means', p.contract.statement],
      ['Run it', `\`just capabilities invoke ${p.capability} -\` with a JSON request on standard input`],
      ['Tests', p.contract.tests.map((t) => `\`${t}\``).join(', ')],
    ]) : '',
    references: references(p.references),
  };
  return SECTIONS.map((s) => {
    const gaps = lacks.filter((l) => l.section === s.id);
    return { ...s, html: `${html[s.id]}${gaps.map((g) => missing(`${g.message}.`)).join('')}` };
  });
}

/** One algorithm's paper as a page. */
export function paperPage(p, lacks, css) {
  const up = '../../';
  const path = `${PAPERS_DIR}/${p.id}/`;
  const proved = p.proofs?.main.filter((t) => !t.open).length ?? 0;
  return shell({
    path, title: p.title, description: p.abstract.slice(0, 300), css, crumbs: [{ name: 'Papers', path: `${PAPERS_DIR}/` }],
    ld: { '@type': 'ScholarlyArticle', headline: p.title, abstract: line(p.abstract), keywords: p.tags.join(', '), isAccessibleForFree: true, inLanguage: 'en',
      author: { '@type': 'Organization', name: 'algoglyph', url: SITE }, citation: p.references.map((r) => line(`${r.author ?? ''} ${r.title}`)) },
    body: article({
      kicker: `<span class="${proved ? GREEN : GRAY}">${proved ? `${proved} theorems proved` : 'no theorem yet'}</span> <span class="${GRAY}">${p.evaluation.cases.length} reference cases</span>`,
      title: p.title,
      byline: `Text by ${esc(p.authoredBy ?? 'the algoglyph project')}; ${p.review === 'reviewed' ? 'reviewed' : 'not yet reviewed by a person'}. Keywords: ${esc(p.tags.join(', '))}.`,
      actions: `<p class="flex flex-wrap gap-2 mt-4"><a class="btn-primary" href="${up}#/p/${p.id}">See it run</a><a class="btn-secondary" href="${up}#/ide/${p.id}?hooks=count-events">Hook into it with Rhai</a></p>`,
      sections: paperSections(p, lacks),
    }),
  });
}

const cards = (items) => `<ul class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">${items.map((x) => `<li class="flex flex-col card"><h2 class="mb-2 text-lg font-semibold"><a class="inline-flex items-center text-gray-900 min-h-11 hover:underline dark:text-white" href="${esc(x.href)}">${esc(x.title)}</a></h2><p class="mb-3 text-sm text-gray-600 dark:text-gray-300">${esc(line(x.text))}</p><p class="mt-auto">${x.foot}</p></li>`).join('')}</ul>`;
const lead = (title, text) => `<h1 class="mb-3 text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl dark:text-white">${esc(title)}</h1><p class="max-w-3xl mb-6 text-lg text-gray-600 dark:text-gray-300">${esc(text)}</p>`;

/** papers/: every paper, with what is proved in each. */
export function papersIndex(all, css) {
  const text = 'One paper per algorithm: the problem, the method, theorems with their Lean proofs, an evaluation by an independent oracle, the limits of what is proved, and the references.';
  return shell({ path: `${PAPERS_DIR}/`, title: 'Papers', description: text, css, crumbs: [], type: 'website', ld: { '@type': 'CollectionPage', name: 'Papers' },
    body: lead('Papers', text) + cards(all.map((p) => {
      const n = p.proofs?.main.filter((t) => !t.open).length ?? 0;
      return { href: `${p.id}/`, title: p.title, text: p.abstract, foot: `<span class="${n ? GREEN : GRAY}">${n ? `${n} theorems` : 'no theorem yet'}</span>${p.proofs?.cases ? ` <span class="${GREEN}">${p.proofs.cases} cases proved</span>` : ''}` };
    })) });
}

/** A blog post as a page: the same frame, and the same parts a paper owes. */
export function postPage(post, css) {
  const path = `${BLOG_DIR}/${post.slug}/`;
  return shell({
    path, title: post.title, description: post.description, css, crumbs: [{ name: 'Blog', path: `${BLOG_DIR}/` }],
    ld: { '@type': 'BlogPosting', headline: post.title, abstract: post.description, datePublished: post.date, keywords: post.tags.join(', '), author: { '@type': 'Organization', name: 'algoglyph', url: SITE } },
    body: article({
      kicker: `<time datetime="${esc(post.date)}">${esc(post.date)}</time>`, title: post.title, byline: `Text by ${esc(post.authored_by)}. Keywords: ${esc(post.tags.join(', '))}.`,
      sections: [...post.sections.map((s) => ({ id: s.id, title: s.title, html: markdown(s.md, { up: '../../', from: post.file }) })),
        { id: 'references', title: 'References', html: references(post.references) }],
    }),
  });
}

/** blog/: every post, newest first. */
export function blogIndex(posts, css) {
  const text = 'How the collection is built: what is proved, what is only tested, and how to change it yourself.';
  return shell({ path: `${BLOG_DIR}/`, title: 'Blog', description: text, css, crumbs: [], type: 'website', ld: { '@type': 'Blog', name: 'algoglyph blog' },
    body: lead('Blog', text) + cards(posts.map((p) => ({ href: `${p.slug}/`, title: p.title, text: p.description, foot: `<time class="text-sm text-gray-600 dark:text-gray-300" datetime="${esc(p.date)}">${esc(p.date)}</time>` }))) });
}
