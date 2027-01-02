// The files a site owes its readers that are not people, and the page a wrong address gets (issue
// #159, rule project.site-files): robots.txt, sitemap.xml, llms.txt and 404.html. Each is derived from the build's own output
// (its files and its index.html), the route layer (RESERVED_ROUTES, the sidebar's links) and the
// catalogue; scripts/lib/vite-site-files.mjs writes them and scripts/site-files-check.mjs refuses a
// build without them or with an address that does not resolve. Pure: everything is passed in.
//
// The decision on the sitemap: it lists every HTML page of the build and no fragment. A fragment
// (`#/p/<id>`) is never sent to a server, so to a crawler it is the root again; each route therefore has
// a static page of its own in every language (scripts/lib/site-pages.mjs), and those are listed.
import { SITE } from '../../src/core/site.ts';
import { LAZY, PAGE_DIRS, SW_FILE } from '../../src/core/offline.ts';
import { INSTALL_SCRIPT } from '../../src/mcp/manifest.ts';
import { CARD_FILE, INDEX_FILE, TOOLS_FILE } from '../../src/mcp-routes/routes.ts';
import { MANIFEST_FILE } from '../../src/ide/sources.ts';
import { PUBLISHED } from './certified-labs-data.mjs';
import { RESERVED_ROUTES } from './catalogue.mjs';
import { LESSONS_FILE } from './lessons.mjs';
import { API_FILE } from './sources-api.mjs';

export const ROBOTS = 'robots.txt';
export const SITEMAP = 'sitemap.xml';
export const LLMS = 'llms.txt';
export const NOT_FOUND = '404.html';
export const SITE_FILES = [ROBOTS, SITEMAP, LLMS, NOT_FOUND];
export const REPOSITORY = 'https://github.com/korczis/algoglyph';

/** What each machine-readable output holds. One the build does not emit is a finding of the gate. */
export const ABOUT = {
  'catalogue.json': 'every entry with its summary, sources, taxonomy, status and links, and the taxonomy itself',
  'graph.json': 'the entries as a graph of typed relations',
  'capabilities.json': 'every capability the runtime computes, with its input and output JSON Schema and examples',
  'capability-coverage.json': 'what each capability, lab and algorithm folder has, with the evidence of every cell',
  'contracts/index.json': 'the algorithm contracts, each with its digest and its file',
  [LESSONS_FILE]: 'the lessons of the Academy: what each algorithm package teaches, and its exercises',
  [PUBLISHED]: 'the certified labs and the evidence they show',
  [API_FILE]: 'the cited works and the entries that cite them',
  [MANIFEST_FILE]: 'the source files that make each plate',
  [CARD_FILE]: 'the MCP server card: transports, protocol version and tools',
  [TOOLS_FILE]: "the MCP server's tools/list result",
  [INDEX_FILE]: 'the MCP routes as a page',
  [INSTALL_SCRIPT]: 'the script that installs the MCP server for a client on this computer',
  'revision.txt': 'the commit this build was made from',
};

const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const line = (s) => s.replace(/\s+/g, ' ').trim();
const lazy = (f) => LAZY.some((d) => !PAGE_DIRS.includes(d) && f.startsWith(d));

/** The address of an HTML file as Pages serves it: a folder's index.html is the folder. */
export const pageAddress = (file) => file.replace(/(^|\/)index\.html$/, '$1');

/** The HTML pages of a build: not the 404 page, and not the repository's files copied as sources. */
export const pages = (files) => files.filter((f) => f.endsWith('.html') && f !== NOT_FOUND && !lazy(f))
  .map(pageAddress).sort();

/** The figure collections with a routed page (src/core/catalogue.ts liveCollections): the others open the home page. */
const collections = (model) => model.collections.filter((c) => model.chapters.some((h) => h.collection === c.id && h.figures.some((f) => f.routed)));

/** First segments of every route the site resolves: the reserved ones, the facets, the collections. */
export const routeHeads = (model) => [...RESERVED_ROUTES, ...model.facets.map((f) => f.id), ...collections(model).map((c) => c.id)];

/** The sidebar's own links in index.html, as { route, title }: the site's main routes. */
export function mainRoutes(html) {
  const aside = /<aside id="sidebar"[\s\S]*?<\/aside>/.exec(html)?.[0] ?? '';
  const routes = [...aside.matchAll(/<a\s(?:[^>"]|"[^"]*")*?(?<!:)\bhref="(#\/[^"]*)"(?:[^>"]|"[^"]*")*>([\s\S]*?)<\/a>/g)]
    .map(([, route, inner]) => ({ route, title: line(inner.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&')) }));
  if (!routes.length || routes.some((r) => !r.title)) throw new Error('site-files: index.html has no sidebar whose links carry a route and a title');
  return routes;
}

/** Whether a fragment route (`#/…`) names something the site shows. */
export function routeResolves(route, model) {
  const [head = '', ...rest] = route.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
  const key = rest.join('/');
  if (!head) return true;
  if (head === 'p') return model.entries.some((e) => e.id === key);
  if (head === 'ide') return model.entries.some((e) => e.id === key && e.status === 'live');
  if (head === 'c') return model.nodes.some((n) => n.key === key);
  if (head === 'lab') return model.labs.some((l) => l.id === key);
  return !key && routeHeads(model).includes(head);
}

export const robots = (site = SITE) => `# A crawler reads robots.txt only at the root of a host (${new URL('/robots.txt', site).href}), so under
# this project's path the file rules nothing. It says what the project allows, and where its sitemap is.
User-agent: *
Allow: /

Sitemap: ${site}${SITEMAP}
`;

export const sitemap = (files, site = SITE) => `<?xml version="1.0" encoding="UTF-8"?>
<!-- The HTML pages of this build, in every language; each page's head names its twin. -->
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages(files).map((p) => `  <url><loc>${esc(site + p)}</loc></url>`).join('\n')}
</urlset>
`;

/** The folders of pages that have an index: its name and what it lists. */
const SECTION = {
  'papers/': ['Papers', 'one static page per contracted algorithm: definitions, method, theorems with their Lean statements, evaluation, limits, references'],
  'blog/': ['Blog', 'how the collection is proved, judged and extended'],
  'docs/': ['Docs', 'the architecture decisions, the project rules and the guides of the repository, a page each, in English'],
};

export function llms({ files, model, html, site = SITE }) {
  const description = /<meta name="description" content="([^"]*)"/.exec(html)?.[1];
  if (!description) throw new Error('site-files: index.html has no description');
  const item = (title, address, about) => `- [${line(title)}](${site}${address})${about ? `: ${line(about)}` : ''}`;
  const live = model.entries.filter((e) => e.status === 'live').length;
  const nodes = new Map(model.nodes.map((n) => [n.key, n]));
  // a data file at the root that ABOUT does not know yet is still listed, by its name alone
  const data = [...new Set([...Object.keys(ABOUT), ...files.filter((f) => /^[^/]+\.json$/.test(f)).sort()])].filter((f) => files.includes(f));
  return `# algoglyph

> ${line(description)}

The catalogue holds ${model.entries.length} entries, ${live} of them live plates and the rest planned. Every
entry has a page that needs no JavaScript at \`${site}p/<id>/\`, and in Czech at \`${site}cs/p/<id>/\`, with the ids
of \`catalogue.json\`; a live plate runs at \`${site}#/p/<id>\`. The data files below hold the whole catalogue and the
tools.

## Data

${data.map((f) => item(f, pageAddress(f), ABOUT[f])).join('\n')}

## Main routes

${mainRoutes(html).map((r) => item(r.title, r.route)).join('\n')}

## Sections and wings

${[...model.facets.map((f) => item(f.title, `#/${f.id}`, f.summary)), ...collections(model).map((c) => item(c.title, `#/${c.id}`, c.summary)),
    ...model.roots.map((k) => item(nodes.get(k).title, `#/c/${k}`, nodes.get(k).summary))].join('\n')}

## Papers, blog and docs

${PAGE_DIRS.filter((d) => files.includes(`${d}index.html`)).map((d) => item(`${SECTION[d.replace(/^cs\//, '')][0]}${d.startsWith('cs/') ? ' (Czech)' : ''}`, d, SECTION[d.replace(/^cs\//, '')][1])).join('\n')}

## Labs

${model.labs.map((l) => item(l.title, `#/lab/${l.id}`, l.summary)).join('\n')}

## Source

- [Repository](${REPOSITORY}): the code, the tests, the proofs and the decisions
`;
}

/**
 * Where a wrong address was meant to go, run by 404.html before it draws. A path that is a route
 * without its `#/` (p/<id>) and a wrong path that still carries a route in its fragment go to
 * that route on the site root; every other address, a file's included, stays on the 404 page. No
 * loop: the target is always the root, and the root itself (an empty rest) never forwards.
 */
export const FORWARD = `(function (location, base, heads) {
  var rest = location.pathname.indexOf(base) === 0 ? location.pathname.slice(base.length).replace(/\\/+$/, '') : '';
  if (!rest) return;
  // the Czech site keeps its reader: its routes are the same words under its own folder
  if (rest.indexOf('cs/') === 0) { base += 'cs/'; rest = rest.slice(3); }
  if (location.hash.indexOf('#/') === 0) location.replace(base + location.hash);
  else if (!/\\.[a-z0-9]+$/i.test(rest) && heads.indexOf(rest.split('/')[0]) >= 0) location.replace(base + '#/' + rest + location.search);
})`;

/** The page Pages answers a wrong address with, at any depth: so every address in it is absolute. */
export function notFound({ files, model, html, site = SITE }) {
  const base = new URL(site).pathname;
  const css = files.find((f) => /^assets\/index-[^/]*\.css$/.test(f));
  if (!css) throw new Error('site-files: the build has no assets/index-*.css for the 404 page');
  const [home, ...routes] = mainRoutes(html);
  return `<!doctype html>
<html lang="en" class="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="robots" content="noindex">
<title>Page not found · algoglyph</title>
<script>${FORWARD}(location, ${JSON.stringify(base)}, ${JSON.stringify(routeHeads(model))})</script>
<link rel="icon" href="${base}favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${base}${esc(css)}">
<script>try{const s=localStorage.getItem('color-theme');document.documentElement.classList.toggle('dark',s?s==='dark':matchMedia('(prefers-color-scheme: dark)').matches)}catch(e){}</script>
</head>
<body class="bg-neutral-secondary-soft">
<main class="max-w-screen-xl px-4 py-8 mx-auto">
<section class="card">
<p class="mb-2 font-mono text-sm text-body">404</p>
<h1 class="mb-2 page-title">There is no page at this address</h1>
<p class="mb-6 max-w-3xl text-body">The link may be mistyped or old. The home page has the search and every wing of the collection.</p>
<p class="mb-6 max-w-3xl text-gray-600 dark:text-gray-300" lang="cs">Na této adrese nic není: odkaz může mít překlep nebo být starý. <a class="inline-flex items-center min-h-11 underline" href="${base}cs/${esc(home.route)}">Úvod v češtině</a> má hledání i všechna křídla sbírky.</p>
<a class="btn-primary btn-lg" href="${base}${esc(home.route)}">${esc(home.title)}</a>
<nav class="flex flex-wrap gap-2 mt-6" aria-label="Main routes">
${routes.map((r) => `<a class="btn-secondary" href="${base}${esc(r.route)}">${esc(r.title)}</a>`).join('\n')}
</nav>
</section>
</main>
</body>
</html>
`;
}

/** The files as { name: text }. `files`: every path of the build, whether or not these are among them. */
export function siteFiles({ files, model, html, site = SITE }) {
  return {
    [ROBOTS]: robots(site),
    [SITEMAP]: sitemap(files, site),
    [LLMS]: llms({ files, model, html, site }),
    [NOT_FOUND]: notFound({ files, model, html, site }),
  };
}

const FIND = {
  [ROBOTS]: /^Sitemap:\s*(\S+)/gm,
  [SITEMAP]: /<loc>([^<]*)<\/loc>/g,
  [LLMS]: /\]\(([^)\s]+)\)/g,
  [NOT_FOUND]: /\shref="([^"]*)"/g,
};

/** Every address the text of one of the files names, absolute. */
export const addresses = (name, text, site = SITE) => [...text.matchAll(FIND[name])]
  .map((m) => new URL(m[1].replace(/&#(\d+);/g, (_, c) => String.fromCharCode(c)), site).href);

/** The file of the build an address of the site is answered with. */
export function addressFile(address, site = SITE) {
  const path = decodeURIComponent(address.slice(site.length).split(/[?#]/)[0]);
  return path === '' || path.endsWith('/') ? `${path}index.html` : path;
}

/**
 * The gate's verdict on `texts` ({ name: text }) in a build of `files`: the findings, as text.
 * `complete` is false for a deployed site, whose files cannot be listed: then neither the pages the
 * sitemap leaves out nor an output that ABOUT describes and the build lacks can be judged.
 * `unread` names the files the host did not answer for: the caller reports them as that, and nothing
 * is said here about a file nobody saw.
 */
export function judge({ texts, files, model, site = SITE, complete = true, unread = [] }) {
  const found = [];
  const has = new Set([...files, ...unread]);
  for (const name of SITE_FILES) {
    if (unread.includes(name) && texts[name] === undefined) continue;
    if (!texts[name]?.trim()) { found.push(`${name}: the build has none`); continue; }
    const named = addresses(name, texts[name], site);
    if (!named.length) found.push(`${name}: names no address`);
    if (new Set(named).size !== named.length && name === SITEMAP) found.push(`${name}: lists an address twice`);
    for (const a of named) {
      if (!a.startsWith(site)) {
        if (name !== LLMS || a !== REPOSITORY) found.push(`${name}: ${a} is not an address of this site`);
      } else if (!has.has(addressFile(a, site))) found.push(`${name}: ${a} does not resolve: no ${addressFile(a, site)}`);
      else if (a.includes('#') && name === SITEMAP) found.push(`${name}: ${a} is a fragment, which no server sees`);
      else if (a.includes('#') && !routeResolves(a.slice(a.indexOf('#')), model)) found.push(`${name}: ${a} is a route the site does not resolve`);
    }
    if (name === ROBOTS && !named.includes(site + SITEMAP)) found.push(`${name}: does not name ${SITEMAP}`);
    if (name === SITEMAP) {
      for (const p of complete ? pages(files) : ['']) if (!named.includes(site + p)) found.push(`${name}: leaves out ${site}${p}`);
    }
  }
  if (complete) for (const f of Object.keys(ABOUT)) if (!has.has(f)) found.push(`${LLMS}: describes ${f}, which the build does not emit`);
  return found;
}

/**
 * The same verdict on a deployed site at `base`: every address its files name is asked for with `read`
 * (scripts/lib/production-fetch.mjs). An address that is missing does not resolve; one the host did not
 * answer for is a finding with what it answered instead.
 */
export async function judgeServed({ base, model, read, site = SITE }) {
  const texts = {}, files = [], unread = [], found = [];
  const ask = async (file, init) => {
    try {
      const page = await read(base + file.replace(/(^|\/)index\.html$/, '$1'), init);
      return page.missing ? undefined : page;
    } catch (e) { unread.push(file); found.push(e.message); return undefined; }
  };
  for (const n of SITE_FILES) { const page = await ask(n); if (page) { texts[n] = page.text(); files.push(n); } }
  const seen = new Set([...files, ...unread]);
  const named = new Set(SITE_FILES.flatMap((n) => addresses(n, texts[n] ?? '', site)).filter((a) => a.startsWith(site)).map((a) => addressFile(a, site)));
  for (const f of named) if (!seen.has(f) && await ask(f, { method: 'HEAD' })) files.push(f);
  return { asked: named.size, findings: [...found, ...judge({ texts, files, model, site, complete: false, unread })] };
}

/** A build small enough to read, which the negative control plants its defects in. */
export function sample() {
  const model = {
    entries: [{ id: 'first-plate', status: 'live' }, { id: 'later', status: 'planned' }],
    nodes: [{ key: 'sorting', title: 'Sorting', summary: 'Orders.' }], roots: ['sorting'],
    labs: [{ id: 'race', title: 'Race', summary: 'Side by side.' }],
    facets: [{ id: '3d', title: '3D', summary: 'In space.' }],
    collections: [{ id: 'figures', title: 'Figures', summary: 'Of a work.' }, { id: 'unreviewed', title: 'Unreviewed', summary: 'Not routed.' }],
    chapters: [{ collection: 'figures', figures: [{ routed: true }] }, { collection: 'unreviewed', figures: [{ routed: false }] }],
  };
  const html = '<meta name="description" content="Plates."><aside id="sidebar"><a href="#/"><svg></svg><span>Home</span></a>'
    + '<a href="#/mcp" :class="a > b"><span>MCP &amp; routes</span></a></aside>';
  const files = ['index.html', 'cs/index.html', 'favicon.svg', 'assets/index-x.css', SW_FILE, 'sources/files/index.html', ...SITE_FILES, ...Object.keys(ABOUT)];
  return { files, model, html };
}

/** Each planted defect and whether the gate refused it for its own reason; the clean build first. */
export function controls() {
  const { files, model, html } = sample();
  const clean = siteFiles({ files, model, html });
  const swap = (name, from, to) => ({ texts: { ...clean, [name]: clean[name].replace(from, to) } });
  const plants = [
    ...SITE_FILES.map((name) => [`no ${name}`, { texts: { ...clean, [name]: undefined } }, `${name}: the build has none`]),
    ['a sitemap without an address', swap(SITEMAP, /<url>.*<\/url>/g, ''), 'names no address'],
    ['a sitemap that leaves a page out', swap(SITEMAP, `<loc>${SITE}mcp/</loc>`, `<loc>${SITE}favicon.svg</loc>`), 'leaves out'],
    ['a sitemap with an address twice', swap(SITEMAP, `<loc>${SITE}mcp/</loc>`, `<loc>${SITE}</loc>`), 'twice'],
    ['a sitemap with a route', swap(SITEMAP, `<loc>${SITE}</loc>`, `<loc>${SITE}#/flow</loc>`), 'is a fragment'],
    ['a sitemap with a missing page', swap(SITEMAP, `<loc>${SITE}</loc>`, `<loc>${SITE}gone/</loc>`), 'no gone/index.html'],
    ['a robots.txt that names another file', swap(ROBOTS, SITEMAP, 'index.html'), `does not name ${SITEMAP}`],
    ['an llms.txt with a dead route', swap(LLMS, '/lab/race)', '/lab/gone)'), 'a route the site does not resolve'],
    ['an llms.txt that leaves the site', swap(LLMS, `${SITE}catalogue.json)`, 'https://example.com/)'), 'not an address of this site'],
    ['a 404 page with a dead link', swap(NOT_FOUND, 'favicon.svg', 'gone.svg'), 'no gone.svg'],
    ['a build without a described output', { files: files.filter((f) => f !== 'graph.json') }, 'graph.json, which the build does not emit'],
  ];
  return [
    { what: 'the clean build', ok: judge({ texts: clean, files, model }).length === 0 },
    ...plants.map(([what, planted, why]) => ({ what, ok: judge({ texts: clean, files, model, ...planted }).some((f) => f.includes(why)) })),
  ];
}
