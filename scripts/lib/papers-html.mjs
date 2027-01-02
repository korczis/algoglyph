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
  en: { skip: 'Skip to content', main: 'Main', collection: 'Collection', papers: 'Papers', blog: 'Blog', docs: 'Docs', source: 'Source', crumbs: 'Breadcrumb', language: 'Language', theme: 'Dark theme', foot: 'algoglyph: algorithms drawn, tested and proved in the open.' },
  cs: { skip: 'Přeskočit na obsah', main: 'Hlavní navigace', collection: 'Sbírka', papers: 'Články', blog: 'Blog', docs: 'Dokumentace', source: 'Zdrojový kód', crumbs: 'Drobečková navigace', language: 'Jazyk', theme: 'Tmavý motiv', foot: 'algoglyph: algoritmy kreslené, testované a dokazované veřejně.' },
};
/** The words of a paper, a post and their indexes; what a value needs is a function of it. */
const PAGE = {
  en: {
    contents: 'Contents', input: 'Input', output: 'Output', name: 'Name', type: 'Type', meaning: 'Meaning', assumptions: 'Assumptions', steps: 'Steps', listing: 'Listing',
    script: (file) => `The script that runs on the site, on the command line and as an MCP tool is one file, ${file}.`, lines: (n) => `Show its ${n} lines`,
    extend: 'Extend it', hooks: "These functions are called on a run's own events, without a rebuild. The oracle judges the answer they cannot change.", runHook: (hook, on) => `Run ${hook} on ${on}`,
    proved: (file) => `Stated and proved in ${file}, compiled by the pinned Lean 4 in every build. The theorems are about a model of the algorithm; the limitations below say what that leaves open.`,
    theorem: (n) => `Theorem ${n}`, open: 'open goal', inLean: 'proved in Lean', lemmas: (n) => `Lemmas on the way: ${n}`,
    cases: (n, file) => `<span class="${GREEN}">case by case</span> Lean also proves the model's answer on each of ${n} reference cases, in ${file}.`,
    oracle: (n, refused) => `The script runs on ${n} reference cases, and an oracle that shares no code with it judges every answer${refused ? `; ${refused} more requests must be refused` : ''}.`,
    checks: 'What the oracle checks', caseList: (n) => `Reference cases: ${n}`, case: 'Case', why: 'Why it is there', experiment: 'Experiment', notProved: 'Not proved', misreadings: 'Common misreadings',
    what: 'What', value: 'Value', contract: 'Contract', version: (v) => `version ${v}`, level: 'Lean level', none: 'none', levels: {}, statement: {}, means: 'What that means', run: 'Run it',
    runWith: (c) => `\`just capabilities invoke ${c} -\` with a JSON request on standard input`, tests: 'Tests', link: 'link', notYet: 'Not here yet.',
    theorems: (n) => (n ? `${n} theorems proved` : 'no theorem yet'), short: (n) => (n ? `${n} theorems` : 'no theorem yet'), refCases: (n) => `${n} reference cases`, casesProved: (n) => `${n} cases proved`,
    by: (who, tags, reviewed) => `Text by ${who}${reviewed === undefined ? '' : reviewed ? '; reviewed' : '; not yet reviewed by a person'}. Keywords: ${tags}.`, project: 'the algoglyph project',
    see: 'See it run', hook: 'Hook into it with Rhai', papers: 'Papers', blog: 'Blog', references: 'References',
    papersLead: 'One paper per algorithm: the problem, the method, theorems with their Lean proofs, an evaluation by an independent oracle, the limits of what is proved, and the references.',
    blogLead: 'How the collection is built: what is proved, what is only tested, and how to change it yourself.', section: {},
  },
  cs: {
    contents: 'Obsah', input: 'Vstup', output: 'Výstup', name: 'Jméno', type: 'Typ', meaning: 'Význam', assumptions: 'Předpoklady', steps: 'Kroky', listing: 'Výpis',
    script: (file) => `Skript, který běží na webu, v příkazovém řádku i jako nástroj MCP, je jediný soubor ${file}.`, lines: (n) => `Zobrazit skript (řádků: ${n})`,
    extend: 'Rozšiřte ho', hooks: 'Tyto funkce se volají při událostech běhu, bez nového sestavení. Odpověď změnit nemohou a posuzuje ji orákulum.', runHook: (hook, on) => `Spustit ${hook}: ${on}`,
    proved: (file) => `Vysloveno a dokázáno v souboru ${file}, který při každém sestavení překládá připnutý Lean 4. Věty mluví o modelu algoritmu; co tím zůstává otevřené, říkají meze níže. Tvrzení vět a poznámky k nim jsou anglicky, tak jak stojí ve zdroji.`,
    theorem: (n) => `Věta ${n}`, open: 'otevřený cíl', inLean: 'dokázáno v Leanu', lemmas: (n) => `Pomocná tvrzení: ${n}`,
    cases: (n, file) => `<span class="${GREEN}">případ po případu</span> Lean dokazuje i odpověď modelu na každém referenčním případu (celkem ${n}) v souboru ${file}.`,
    oracle: (n, refused) => `Skript běží na referenčních případech (celkem ${n}) a každou odpověď posuzuje orákulum, které s ním nesdílí žádný kód${refused ? `; požadavků, které musí být odmítnuty, je ${refused}` : ''}.`,
    checks: 'Co orákulum ověřuje', caseList: (n) => `Referenční případy: ${n}`, case: 'Případ', why: 'Proč tu je', experiment: 'Pokus', notProved: 'Co dokázáno není', misreadings: 'Časté omyly',
    what: 'Co', value: 'Hodnota', contract: 'Kontrakt', version: (v) => `verze ${v}`, level: 'Úroveň v Leanu', none: 'žádná', levels: { none: 'nic', definition: 'definice', 'compiled-properties': 'přeložené vlastnosti', 'output-correspondence': 'shoda výstupu', 'implementation-correspondence': 'shoda implementace' }, statement: { 'Lean proves a model, not this Rhai; the Rhai is conformance-tested by the independent oracle and the reference cases': 'Lean dokazuje model, ne tento Rhai; Rhai se ověřuje shodou s nezávislým orákulem a s referenčními případy' }, means: 'Co to znamená', run: 'Spuštění',
    runWith: (c) => `\`just capabilities invoke ${c} -\` s požadavkem JSON na standardním vstupu`, tests: 'Testy', link: 'odkaz', notYet: 'Zatím chybí.',
    theorems: (n) => (n ? `dokázané věty: ${n}` : 'zatím bez věty'), short: (n) => (n ? `věty: ${n}` : 'zatím bez věty'), refCases: (n) => `referenční případy: ${n}`, casesProved: (n) => `dokázané případy: ${n}`,
    by: (who, tags, reviewed) => `Text: ${who}${reviewed === undefined ? '' : reviewed ? '; zkontrolováno' : '; člověk ho zatím nezkontroloval'}. Klíčová slova: ${tags}.`, project: 'projekt algoglyph',
    see: 'Podívat se, jak běží', hook: 'Napojit se v Rhai', papers: 'Články', blog: 'Blog', references: 'Literatura',
    papersLead: 'Jeden článek na algoritmus: úloha, metoda, věty s důkazy v Leanu, vyhodnocení nezávislým orákulem, meze toho, co je dokázáno, a literatura.',
    blogLead: 'Jak sbírka vzniká: co je dokázané, co jen otestované a jak ji sami změnit.',
    section: { abstract: 'Abstrakt', introduction: 'Úvod', definitions: 'Úloha a definice', method: 'Algoritmus', complexity: 'Složitost', theorems: 'Věty a důkazy', evaluation: 'Vyhodnocení', limitations: 'Meze', reproducibility: 'Reprodukovatelnost', references: 'Literatura' },
  },
};
/** What a source says only in English, told so to a screen reader and to a translator. */
const foreign = (lang, html, tag = 'div') => (lang === 'en' || !html ? html : `<${tag} lang="en">${html}</${tag}>`);
const upOf = (path) => '../'.repeat(path.split('/').filter(Boolean).length);
/** A page's path in a language, and both paths of its two languages. */
export const pathIn = (lang, path) => `${lang === 'en' ? '' : `${lang}/`}${path}`;
/** Where the app of a page's language lies, seen from the page. */
const appOf = (path, lang) => `${upOf(path)}${pathIn(lang, '')}`;
export const twins = (path) => ({ en: path, cs: pathIn('cs', path) });
const OG = { en: 'en_US', cs: 'cs_CZ' };
const REPO = 'https://github.com/korczis/algoglyph/blob/main/';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const line = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
/** JSON inside a script element: `<` escaped, so no text can close it. */
const jsonLd = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;

const { formulas } = await import('../../src/ui/formula.ts');
const { diagramHtml } = await import('../../src/ide/markdown.ts');
const { anchor, resolveDocLink } = await import('../../src/ide/links.ts');

/** What the build hands to every page: the names it links (./page-names.mjs) and the script that draws its diagrams. */
const PLAIN = { names: null, diagrams: '' };
/** The words of a block as its reader meets them, for the names in it. */
const words = (tokens) => (tokens ?? []).map((t) => (t.tokens ? words(t.tokens) : unbroken(t.text ?? ''))).join(' ');
/** A name broken over two lines of its source stands on one line of the page. */
const unbroken = (text) => text.replace(/\s*\n\s*/g, ' ');

/**
 * Markdown whose links stay inside the site or open the repository, and whose HTML is text. `count`
 * numbers the formulas on through a page made of several texts. `link` makes the linker of one block
 * (pageNames): every name that has a page is linked where a paragraph, an item, a cell or a caption first says it,
 * never in a heading, in code or in a link; a tool or a rule alone in a code span is a name.
 */
export function markdown(md, { up, from, app = up, lang: ui = 'en', count = { n: 0 }, link = null }) {
  const m = new Marked({ gfm: true });
  let names = null;
  const within = (next, render) => { const was = names; names = next; const html = render(); names = was; return html; };
  const block = (tokens, render) => within(link?.(words(tokens)) ?? null, render);
  m.use({ renderer: {
    heading({ tokens, depth }) { return `<h${depth}>${within(null, () => this.parser.parseInline(tokens))}</h${depth}>\n`; },
    paragraph({ tokens }) { return `<p>${block(tokens, () => this.parser.parseInline(tokens))}</p>\n`; },
    listitem({ tokens }) { return `<li>${block(tokens, () => this.parser.parse(tokens))}</li>\n`; },
    text({ type, text, tokens, escaped }) {
      if (tokens) return this.parser.parseInline(tokens);
      if (type === 'escape' || escaped || !names) return esc(text);
      return names.text(unbroken(text));
    },
    codespan({ text }) {
      const n = names?.code(text);
      const code = `<code>${esc(text)}</code>`;
      return n ? anchor(n, code) : code;
    },
    html: ({ text }) => esc(text),
    // a block wider than a phone scrolls on its own, and a keyboard can reach it (WCAG 2.1.1)
    code: ({ text, lang }) => (/^mermaid\b/i.test((lang ?? '').trim()) ? diagramHtml(text, { ui }) : blockFor(ui)(text, lang)),
    link({ href, tokens }) {
      // a document of the repository is read on its own page (./records.mjs)
      const file = resolveDocLink(href, from).href;
      const to = file.startsWith('./') ? app + file.slice(2) : /^[a-z]+:/i.test(href) ? href : href.startsWith('#/') ? `${app}${href}` : href.startsWith('#') || href.startsWith(up) || href.startsWith('../../') ? href : file;
      return `<a href="${esc(to)}">${within(null, () => this.parser.parseInline(tokens))}</a>`;
    },
    table(t) {
      const row = (cells, tag) => `<tr>${cells.map((c) => `<${tag}>${tag === 'th' ? within(null, () => this.parser.parseInline(c.tokens)) : block(c.tokens, () => this.parser.parseInline(c.tokens))}</${tag}>`).join('')}</tr>`;
      return `<div class="ag-table" tabindex="0"><table><thead>${row(t.header, 'th')}</thead><tbody>${t.rows.map((r) => row(r, 'td')).join('')}</tbody></table></div>`;
    },
  } });
  // the sentence below a formula is a block as well
  const formula = formulas({ count, typeset, lang: ui });
  const [{ renderer }] = formula.extensions;
  formula.extensions[0].renderer = function caption(t) { return block(t.tokens, () => renderer.call(this, t)); };
  m.use(formula);
  return markAlone(m.parse(md));
}

const BADGE = 'inline-flex items-center px-2.5 py-0.5 text-xs font-medium rounded-sm';
const GREEN = `${BADGE} bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300`;
const YELLOW = `${BADGE} bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300`;
const GRAY = `${BADGE} bg-neutral-tertiary-medium text-gray-800 dark:text-gray-300`;
const NAV = 'inline-flex items-center min-h-11 px-3 text-base font-medium text-heading rounded-lg hover:bg-neutral-tertiary-medium';

/** The app's own switch on a page without the app: the same key in the browser's store, so both keep one choice. */
const themeSwitch = (name) => `<button type="button" class="btn-icon" data-theme-switch aria-label="${name}" aria-pressed="true"><svg class="w-5 h-5 dark:hidden" aria-hidden="true" fill="currentColor" viewBox="0 0 20 20"><path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z"></path></svg><svg class="hidden w-5 h-5 dark:block" aria-hidden="true" fill="currentColor" viewBox="0 0 20 20"><path d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z" fill-rule="evenodd" clip-rule="evenodd"></path></svg></button><script>{const b=document.querySelector('[data-theme-switch]'),r=document.documentElement,say=()=>b.setAttribute('aria-pressed',r.classList.contains('dark'));say();b.onclick=()=>{const d=r.classList.toggle('dark');try{localStorage.setItem('color-theme',d?'dark':'light')}catch(e){}say()}}</script>`;

/** One page: the head a crawler reads, the navbar, the breadcrumb, the article and the footer. */
// `crumb` is the title as the trail shows it, in `titleLang`, where the head says more.
// `lang` and `alternates` ({ en: path, cs: path }) name the page's language and its twin; `image` is its own card.
export function shell({ path, title, description, css, crumbs, ld, body, type = 'article', lang = 'en', alternates = null, image = 'og.jpg', imageAlt = title, script = '', diagrams = '', titleLang = lang, crumb = title }) {
  const w = WORDS[lang];
  const app = lang === 'en' ? '' : `${lang}/`;
  const url = SITE + path;
  const up = upOf(path);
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
${body.includes('data-mermaid=') ? `<script type="module" src="${up}${esc(diagrams)}"></script>` : ''}
</head>
<body class="antialiased bg-neutral-secondary-soft">
<a href="#main" class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-white focus:text-gray-900 focus:rounded-lg">${w.skip}</a>
<header class="bg-neutral-primary-medium border-b border-default-medium">
<nav class="flex flex-wrap items-center justify-between max-w-screen-xl px-4 py-2 mx-auto" aria-label="${w.main}">
<a href="${up}${app}" class="inline-flex items-center text-xl font-semibold text-heading min-h-11"><img src="${up}favicon.svg" class="w-8 h-8 mr-3" alt="" width="32" height="32">algoglyph</a>
<div class="flex flex-wrap items-center order-last w-full -mx-3 sm:order-none sm:w-auto sm:mx-0 sm:ms-auto"><a class="${NAV}" href="${up}${app}#/collection">${w.collection}</a><a class="${NAV}" href="${up}${app}${PAPERS_DIR}/">${w.papers}</a><a class="${NAV}" href="${up}${app}${BLOG_DIR}/">${w.blog}</a><a class="${NAV}" href="${up}${app}docs/">${w.docs}</a></div>
<div class="flex items-center">${alternates ? `<span class="btn-group ms-2" role="group" aria-label="${w.language}" data-lang-switch>${Object.entries(alternates).map(([l, p]) => `<a class="btn-segment min-h-11" href="${up}${esc(p)}" hreflang="${l}" lang="${l}" data-lang="${l}"${l === lang ? ' aria-current="true"' : ''}>${l.toUpperCase()}</a>`).join('')}</span>` : ''}${themeSwitch(w.theme)}</div>
</nav>
</header>
<main id="main" class="max-w-screen-xl px-4 py-6 mx-auto lg:py-10">
<nav class="crumbs" aria-label="${w.crumbs}"><ol>
${trail.map((c, i) => (i === trail.length - 1 ? `<li aria-current="page"${titleLang === lang ? '' : ` lang="${titleLang}"`}>${esc(crumb)}</li>` : `<li><a class="crumb" href="${up}${esc(c.path)}">${esc(c.name)}</a></li>`)).join('\n')}
</ol></nav>
${body}
</main>
<footer class="bg-neutral-primary-medium border-t border-default-medium">
<div class="flex flex-wrap items-center justify-between max-w-screen-xl gap-2 px-4 py-6 mx-auto text-sm text-body"><span>${w.foot}</span><span class="flex flex-wrap gap-x-4"><a class="inline-flex items-center justify-center min-w-11 min-h-11 hover:underline" href="${up}${app}${PAPERS_DIR}/">${w.papers}</a><a class="inline-flex items-center justify-center min-w-11 min-h-11 hover:underline" href="${up}${app}${BLOG_DIR}/">Blog</a><a class="inline-flex items-center justify-center min-w-11 min-h-11 hover:underline" href="${up}${app}docs/">${w.docs}</a><a class="inline-flex items-center justify-center min-w-11 min-h-11 hover:underline" href="https://github.com/korczis/algoglyph">${w.source}</a></span></div>
</footer>
</body>
</html>
`;
}

/** The article's frame: a numbered table of contents beside the text from lg up, above it on a phone. */
export function article({ kicker, title, byline, actions = '', sections, lang = 'en' }) {
  const toc = sections.map((s, i) => `<li><a class="inline-flex items-center min-h-11 lg:min-h-0 lg:py-1 text-body-strong hover:text-primary-700 dark:hover:text-white" href="#${s.id}">${i ? `${i}. ` : ''}${esc(s.title)}</a></li>`).join('');
  return `<div class="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
<nav aria-label="${PAGE[lang].contents}" class="text-sm lg:sticky lg:top-6 lg:self-start"><details open class="card" data-contents><summary class="font-semibold text-heading cursor-pointer">${PAGE[lang].contents}</summary><ol class="mt-2">${toc}</ol></details><script>if(matchMedia('(width < 64rem)').matches)document.querySelector('[data-contents]').open=false</script></nav>
<article class="min-w-0 card" data-paper>
<header class="pb-6 mb-6 border-b border-default-medium">
<p class="mb-2 text-sm text-body">${kicker}</p>
<h1 class="mb-3 page-title">${esc(title)}</h1>
<p class="sentence text-body">${byline}</p>
${actions}</header>
<div class="ag-markdown">
${sections.map((s, i) => `<section id="${s.id}" data-paper-section="${s.id}" class="scroll-mt-6"><h2>${i ? `${i}. ` : ''}${esc(s.title)}</h2>\n${s.html}\n</section>`).join('\n')}
</div>
</article>
</div>`;
}

const cite = (r, lang) => [r.author, r.year ? `(${r.year})` : '', `<cite${lang === 'en' ? '' : ' lang="en"'} translate="no">${esc(r.title)}</cite>`].map((x, i) => (i < 2 ? esc(x) : x)).filter(Boolean).join(' ')
  + [r.publisher, r.where].filter(Boolean).map((x) => `. ${esc(x)}`).join('') + '.'
  + (r.url || r.doi ? ` <a href="${esc(r.url ?? `https://doi.org/${r.doi}`)}">${esc(r.doi ?? PAGE[lang].link)}</a>` : '');

/** A numbered reference list; the numbers are what `[1]` in the text leads to. */
export const references = (refs, lang = 'en') => `<ol>${refs.map((r, i) => `<li id="ref-${i + 1}"${lang === 'en' ? '' : ' lang="en" translate="no"'}>${cite(r, lang)}</li>`).join('')}</ol>`;
export const missing = (what, lang = 'en') => `<p><strong>${PAGE[lang].notYet}</strong> ${foreign(lang, esc(what), 'span')}</p>`;

function theorem(p, t, n, lang, at) {
  const w = PAGE[lang];
  const says = t.says ? foreign(lang, markdown(t.says, { ...at, lang: 'en', count: undefined, from: p.proofs.file })) : '';
  return `<div class="p-4 my-4 border border-default-medium rounded-lg" id="${esc(t.name)}" data-theorem="${esc(t.name)}">
<p class="flex flex-wrap items-center gap-2 !mt-0"><strong>${w.theorem(n)}</strong> <a class="link-alone" href="${REPO}${p.proofs.file}#L${t.line}"><code>${esc(t.name)}</code></a> <span class="${t.open ? YELLOW : GREEN}">${t.open ? w.open : w.inLean}</span></p>
${says}${blockFor(lang)(t.statement, 'lean', { numbers: false })}
</div>`;
}

/** The sections of one algorithm's paper, in the order of SECTIONS. `lacks`: what judge() found. */
export function paperSections(p, lacks, lang = 'en', site = PLAIN) {
  const w = PAGE[lang];
  const up = upOf(pathIn(lang, `${PAPERS_DIR}/${p.id}/`));
  const app = `${up}${pathIn(lang, '')}`;
  const file = (path) => `<a href="${REPO}${path}"><code>${esc(path)}</code></a>`;
  const at = { up, app, from: `algorithms/${p.id}/README.md`, lang, count: { n: 0 }, link: site.names?.(lang, app, `#/p/${p.id}`) };
  const md = (s) => (s ? markdown(s, at) : '');
  const rows = (head, body) => markdown(`| ${head.join(' | ')} |\n|${head.map(() => '---').join('|')}|\n${body.map((r) => `| ${r.map((c) => line(c).replaceAll('|', '\\|')).join(' | ')} |`).join('\n')}`, at);
  const list = (xs) => md(xs.map((x) => `- ${line(x)}`).join('\n'));
  const pr = p.proofs;
  const html = {
    abstract: md(p.abstract),
    introduction: md(p.introduction),
    definitions: `<h3>${w.input}</h3>${rows([w.name, w.type, w.meaning], p.definitions.inputs.map((x) => [`\`${x.name}\``, `\`${x.type}\``, x.meaning]))}`
      + `<h3>${w.output}</h3>${rows([w.name, w.type], p.definitions.outputs.map((x) => [`\`${x.name}\``, `\`${x.type}\``]))}`
      + (p.definitions.assumptions.length ? `<h3>${w.assumptions}</h3>${list(p.definitions.assumptions)}` : ''),
    method: `${md(p.method.explanation)}<h3>${w.steps}</h3>${md(p.method.steps)}`
      + `<h3>${w.listing}</h3><p>${w.script(`<a href="${REPO}algorithms/${p.id}/algorithm.rhai"><code>algorithm.rhai</code></a>`)}</p><details><summary>${w.lines(p.listing.split('\n').length - 1)}</summary>${blockFor(lang)(p.listing, 'rhai')}</details>`
      + (p.hooks.length ? `<h3>${w.extend}</h3><p>${w.hooks}</p>${p.hooks.map((k) => `<details><summary><code>${esc(k.file)}</code></summary>${blockFor(lang)(k.source, 'rhai')}<p><a class="link-alone" href="${app}#/ide/${p.id}?hooks=${k.name}">${w.runHook(esc(k.name), esc(p.title))}</a></p></details>`).join('')}` : ''),
    complexity: `<p><span class="bound" translate="no">${at.link ? at.link(p.complexity.bound).text(p.complexity.bound) : esc(p.complexity.bound)}</span></p>${md(p.complexity.reading)}`,
    theorems: pr ? `<p>${w.proved(file(pr.file))}</p>`
      + pr.main.map((t, i) => theorem(p, t, i + 1, lang, at)).join('')
      + (pr.lemmas.length ? `<details><summary>${w.lemmas(pr.lemmas.length)}</summary><ul>${pr.lemmas.map((t) => `<li><a class="link-alone" href="${REPO}${pr.file}#L${t.line}"><code>${esc(t.name)}</code></a></li>`).join('')}</ul></details>` : '')
      + (pr.cases ? `<p>${w.cases(pr.cases, file(pr.caseFile))}</p>` : '') : '',
    evaluation: `<p>${w.oracle(p.evaluation.cases.length, p.evaluation.refused)}</p>`
      + `<h3>${w.checks}</h3>${list(p.evaluation.properties.map((x) => `\`${x.id}\`: ${x.says}`))}`
      + `<details><summary>${w.caseList(p.evaluation.cases.length)}</summary>${foreign(lang, rows([w.case, w.why], p.evaluation.cases.map((c) => [`\`${c.id}\``, c.why])))}</details>`
      + `<h3>${w.experiment}</h3>${md(p.evaluation.experiment)}`,
    limitations: (pr?.notProved.length ? `<h3>${w.notProved}</h3>${foreign(lang, list(pr.notProved))}` : '') + (p.misconceptions.length ? `<h3>${w.misreadings}</h3>${list(p.misconceptions)}` : ''),
    reproducibility: p.contract ? rows([w.what, w.value], [
      [w.contract, `${w.version(p.contract.version)}, \`${p.contract.digest}\``],
      [w.level, p.contract.level ? `${p.contract.level.level}: ${w.levels[p.contract.level.name] ?? p.contract.level.name}` : w.none],
      [w.means, w.statement[p.contract.statement] ?? p.contract.statement],
      [w.run, w.runWith(p.capability)],
      [w.tests, p.contract.tests.map((t) => `\`${t}\``).join(', ')],
    ]) : '',
    references: references(p.references, lang),
  };
  return SECTIONS.map((s) => {
    const gaps = lacks.filter((l) => l.section === s.id);
    return { ...s, title: w.section[s.id] ?? s.title, html: `${html[s.id]}${gaps.map((g) => missing(`${g.message}.`, lang)).join('')}` };
  });
}

/** One algorithm's paper as a page. */
export function paperPage(p, lacks, css, lang = 'en', site = PLAIN) {
  const w = PAGE[lang];
  const path = pathIn(lang, `${PAPERS_DIR}/${p.id}/`);
  const app = `${upOf(path)}${pathIn(lang, '')}`;
  const proved = p.proofs?.main.filter((t) => !t.open).length ?? 0;
  return shell({
    path, title: p.title, description: p.abstract.slice(0, 300), css, lang, diagrams: site.diagrams, alternates: twins(`${PAPERS_DIR}/${p.id}/`), crumbs: [{ name: w.papers, path: pathIn(lang, `${PAPERS_DIR}/`) }],
    ld: { '@type': 'ScholarlyArticle', headline: p.title, abstract: line(p.abstract), keywords: p.tags.join(', '), isAccessibleForFree: true, inLanguage: lang,
      author: { '@type': 'Organization', name: 'algoglyph', url: SITE }, citation: p.references.map((r) => line(`${r.author ?? ''} ${r.title}`)) },
    body: article({ lang,
      kicker: `<span class="${proved ? GREEN : GRAY}">${w.theorems(proved)}</span> <span class="${GRAY}">${w.refCases(p.evaluation.cases.length)}</span>`,
      title: p.title,
      byline: w.by(esc(p.authoredBy ?? w.project), esc(p.tags.join(', ')), p.review === 'reviewed'),
      actions: `<p class="flex flex-wrap gap-2 mt-4"><a class="btn-primary" href="${app}#/p/${p.id}">${w.see}</a><a class="btn-secondary" href="${app}#/ide/${p.id}?hooks=count-events">${w.hook}</a></p>`,
      sections: paperSections(p, lacks, lang, site),
    }),
  });
}

/** A card's text, its names linked as a paper's are; a link among words is underlined. */
const named = (text, link) => (link ? link(text).text(text).replaceAll('<a href', '<a class="underline" href') : esc(text));
const cards = (items) => `<ul class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">${items.map((x) => `<li class="flex flex-col card"${x.self ? ` data-names-self="${esc(x.self)}"` : ''}><h2 class="mb-2 text-lg font-semibold"><a class="inline-flex items-center text-heading min-h-11 hover:underline" href="${esc(x.href)}">${esc(x.title)}</a></h2><p class="mb-3 sentence text-body" data-names>${named(line(x.text), x.link)}</p><p class="mt-auto">${x.foot}</p></li>`).join('')}</ul>`;
const lead = (title, text) => `<h1 class="mb-3 page-title">${esc(title)}</h1><p class="max-w-3xl mb-6 text-lg text-body">${esc(text)}</p>`;

/** papers/: every paper, with what is proved in each. */
export function papersIndex(all, css, lang = 'en', site = PLAIN) {
  const w = PAGE[lang];
  const app = appOf(pathIn(lang, `${PAPERS_DIR}/`), lang);
  return shell({ path: pathIn(lang, `${PAPERS_DIR}/`), lang, alternates: twins(`${PAPERS_DIR}/`), title: w.papers, description: w.papersLead, css, crumbs: [], type: 'website', ld: { '@type': 'CollectionPage', name: w.papers },
    body: lead(w.papers, w.papersLead) + cards(all.map((p) => {
      const n = p.proofs?.main.filter((t) => !t.open).length ?? 0;
      return { href: `${p.id}/`, title: p.title, text: p.abstract, self: `${app}#/p/${p.id}`, link: site.names?.(lang, app, `#/p/${p.id}`), foot: `<span class="${n ? GREEN : GRAY}">${w.short(n)}</span>${p.proofs?.cases ? ` <span class="${GREEN}">${w.casesProved(p.proofs.cases)}</span>` : ''}` };
    })) });
}

/** A blog post as a page: the same frame, and the same parts a paper owes. */
export function postPage(post, css, lang = 'en', site = PLAIN) {
  const w = PAGE[lang];
  const path = pathIn(lang, `${BLOG_DIR}/${post.slug}/`);
  const app = appOf(path, lang);
  const at = { up: upOf(path), app, from: post.file, lang, count: { n: 0 }, link: site.names?.(lang, app) };
  return shell({
    path, title: post.title, description: post.description, css, lang, diagrams: site.diagrams, alternates: twins(`${BLOG_DIR}/${post.slug}/`), crumbs: [{ name: w.blog, path: pathIn(lang, `${BLOG_DIR}/`) }],
    ld: { '@type': 'BlogPosting', headline: post.title, abstract: post.description, datePublished: post.date, keywords: post.tags.join(', '), author: { '@type': 'Organization', name: 'algoglyph', url: SITE } },
    body: article({ lang,
      kicker: `<time datetime="${esc(post.date)}">${esc(post.date)}</time>`, title: post.title, byline: w.by(esc(post.authored_by), esc(post.tags.join(', '))),
      sections: [...post.sections.map((s) => ({ id: s.id, title: s.title, html: markdown(s.md, at) })),
        { id: 'references', title: w.references, html: references(post.references, lang) }],
    }),
  });
}

/** blog/: every post, newest first. */
export function blogIndex(posts, css, lang = 'en', site = PLAIN) {
  const w = PAGE[lang];
  const link = site.names?.(lang, appOf(pathIn(lang, `${BLOG_DIR}/`), lang));
  return shell({ path: pathIn(lang, `${BLOG_DIR}/`), lang, alternates: twins(`${BLOG_DIR}/`), title: w.blog, description: w.blogLead, css, crumbs: [], type: 'website', ld: { '@type': 'Blog', name: lang === 'en' ? 'algoglyph blog' : 'blog algoglyph' },
    body: lead(w.blog, w.blogLead) + cards(posts.map((p) => ({ href: `${p.slug}/`, title: p.title, text: p.description, link, foot: `<time class="text-sm text-body" datetime="${esc(p.date)}">${esc(p.date)}</time>` }))) });
}
