// One static page per route and language (rule project.bilingual-site). A route of the app is a
// fragment, which no crawler and no link preview ever sees, so every plate, wing, shelf, lab and
// section also has an address of its own: <locale dir><route>/index.html, with its own title,
// description, canonical, hreflang, Open Graph, Twitter and JSON-LD data and its own preview card.
// The list is derived from the catalogue model; no page is typed. Pure: a model in, text out.
import { esc, shell } from './papers-html.mjs';
import { LOCALE_DIR, LOCALES } from './site-i18n.mjs';

export const CARD_DIR = 'og/';
/** The folders the pages live in, for the offline list and the sitemap. */
export const ROUTE_DIRS = ['p/', 'c/', 'lab/', 's/'];

const W = {
  en: { live: 'live', planned: 'planned', run: 'Run it', open: 'Open the section', lab: 'Open the lab', status: 'This algorithm is catalogued and not running yet.',
    cost: 'Cost', shelf: 'Shelf', also: 'On the same shelf', holds: 'In this section', compared: 'Compared here', tags: 'Tags', read: 'Read the paper', plate: 'plate', wing: 'section', labKind: 'lab',
    why: 'Watch it run on your own input, step by step, with every readout measured.', more: (n) => `and ${n} more` },
  cs: { live: 'živá', planned: 'v plánu', run: 'Spustit', open: 'Otevřít oddíl', lab: 'Otevřít laboratoř', status: 'Tento algoritmus je v katalogu, ale zatím neběží.',
    cost: 'Cena', shelf: 'Police', also: 'Na stejné polici', holds: 'V tomto oddílu', compared: 'Porovnává se tu', tags: 'Štítky', read: 'Přečíst článek', plate: 'tabule', wing: 'oddíl', labKind: 'laboratoř',
    why: 'Sledujte ho krok po kroku na vlastním vstupu, každý údaj je změřený.', more: (n) => `a dalších ${n}` },
};
const line = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
/** A description a search result shows whole: cut at a word, never inside one. */
export function brief(text, max = 200) {
  const t = line(text);
  return t.length <= max ? t : `${t.slice(0, max - 1).replace(/\s+\S*$/, '').replace(/[,;:–-]$/, '')}…`;
}

/** Every page of one language: { path, twin, route, kind, title, description, crumbs, … }. */
export function pagesOf(model, locale, { papers = new Set() } = {}) {
  const w = W[locale];
  const nodes = new Map(model.nodes.map((n) => [n.key, n]));
  const trail = (key) => key.split('/').map((_, i, a) => a.slice(0, i + 1).join('/')).map((k) => ({ name: nodes.get(k).title, path: `c/${k}/` }));
  const under = (key) => model.entries.filter((e) => e.taxonomy === key || e.taxonomy.startsWith(`${key}/`));
  const entry = (e) => ({ title: e.title, path: `p/${e.id}/`, note: e.status === 'live' ? w.live : w.planned });
  const out = [
    ...model.entries.map((e) => ({ key: e.id, kind: w.plate, type: 'LearningResource', route: `#/p/${e.id}`, path: `p/${e.id}/`, title: e.title, text: e.summary,
      crumbs: trail(e.taxonomy), live: e.status === 'live', facts: [[w.cost, e.complexity], [w.tags, e.tags.join(', ')]], paper: papers.has(e.id),
      listTitle: w.also, list: model.entries.filter((x) => x.taxonomy === e.taxonomy && x.id !== e.id).map(entry) })),
    ...model.nodes.map((n) => ({ key: `node:${n.key}`, kind: w.wing, type: 'CollectionPage', route: `#/c/${n.key}`, path: `c/${n.key}/`, title: n.title, text: n.summary,
      crumbs: trail(n.key).slice(0, -1), live: true, facts: [], listTitle: w.holds, list: under(n.key).map(entry) })),
    ...model.labs.map((l) => ({ key: `lab:${l.id}`, kind: w.labKind, type: 'LearningResource', route: `#/lab/${l.id}`, path: `lab/${l.id}/`, title: l.title, text: l.summary,
      crumbs: [], live: true, facts: [], listTitle: w.compared, list: model.entries.filter((e) => l.entries.includes(e.id)).map(entry) })),
    ...model.facets.map((f) => ({ key: `facet:${f.id}`, kind: w.wing, type: 'CollectionPage', route: `#/${f.id}`, path: `s/${f.id}/`, title: f.title, text: f.summary,
      crumbs: [], live: true, facts: [], listTitle: w.holds, list: [] })),
  ];
  // a shelf may share its name with another ("Clustering" of points and of rows): the parent tells them apart
  const count = new Map();
  for (const p of out) count.set(p.title, (count.get(p.title) ?? 0) + 1);
  for (const p of out) {
    const parent = p.crumbs.at(-1)?.name;
    p.headline = count.get(p.title) > 1 ? `${p.title} (${parent && parent !== p.title ? parent : p.kind})` : p.title;
    p.description = brief(line(p.text).length < 60 ? `${line(p.text)} ${w.why}` : p.text);
    p.card = `${CARD_DIR}${locale}/${p.path.slice(0, -1).replaceAll('/', '-')}.png`;
    p.locale = locale;
  }
  return out;
}

const LIST = 60;
// a shared link that carries a seed or parameters is a request for that very picture: the app draws it
const FORWARD = (route, up) => `<script>if(location.search.length>1)location.replace(${JSON.stringify(up)}+${JSON.stringify(route)}+location.search)</script>`;

export function routePage(p, css) {
  const w = W[p.locale];
  const dir = LOCALE_DIR[p.locale];
  const path = dir + p.path;
  const up = '../'.repeat(path.split('/').filter(Boolean).length);
  const app = `${up}${dir}`;
  const action = p.kind === w.labKind ? w.lab : p.kind === w.wing ? w.open : w.run;
  const list = p.list.slice(0, LIST);
  const facts = p.facts.filter(([, v]) => v);
  const body = `<article class="card" data-route-page="${esc(p.key)}">
<p class="mb-2 text-sm text-gray-600 dark:text-gray-300">${esc(p.kind)}${p.live ? '' : ` · ${esc(w.planned)}`}</p>
<h1 class="mb-3 text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl dark:text-white">${esc(p.title)}</h1>
<p class="max-w-3xl mb-6 text-lg text-gray-600 dark:text-gray-300">${esc(line(p.text))}</p>
${p.live ? '' : `<p class="mb-6 text-gray-600 dark:text-gray-300">${esc(w.status)}</p>`}
<p class="flex flex-wrap gap-2 mb-6"><a class="btn-primary btn-lg" href="${app}${esc(p.route)}" data-open-app>${esc(action)}</a>${p.paper ? `<a class="btn-secondary btn-lg" href="${app}papers/${esc(p.key)}/">${esc(w.read)}</a>` : ''}</p>
${facts.length ? `<dl class="grid gap-4 mb-6 sm:grid-cols-2">${facts.map(([k, v]) => `<div><dt class="text-sm text-gray-600 dark:text-gray-300">${esc(k)}</dt><dd class="font-medium text-gray-900 break-words dark:text-white">${esc(v)}</dd></div>`).join('')}</dl>` : ''}
${list.length ? `<h2 class="mb-3 text-xl font-semibold text-gray-900 dark:text-white">${esc(p.listTitle)}</h2>
<ul class="flex flex-wrap gap-2">${list.map((x) => `<li><a class="btn-secondary min-h-11" href="${app}${esc(x.path)}">${esc(x.title)}</a></li>`).join('')}</ul>${p.list.length > LIST ? `<p class="mt-3 text-gray-600 dark:text-gray-300">${esc(w.more(p.list.length - LIST))}</p>` : ''}` : ''}
</article>`;
  return shell({ path, title: p.headline, description: p.description, css, lang: p.locale, body, type: p.type === 'CollectionPage' ? 'website' : 'article',
    crumbs: p.crumbs.map((c) => ({ name: c.name, path: dir + c.path })), image: p.card, imageAlt: `${p.title}: ${brief(p.text, 120)}`,
    alternates: Object.fromEntries(LOCALES.map((l) => [l, LOCALE_DIR[l] + p.path])), script: FORWARD(p.route, app),
    ld: { '@type': p.type, name: p.title, description: p.description, inLanguage: p.locale, image: undefined } });
}

/** What a built head must hold, read back from the page's own text; the findings, as text. */
export function judgeHeads(pages) {
  const found = [];
  const seen = { title: new Map(), description: new Map(), image: new Map() };
  const pick = (html, re) => re.exec(html)?.[1] ?? '';
  for (const [file, html] of pages) {
    const url = pick(html, /<link rel="canonical" href="([^"]*)"/);
    const got = { title: pick(html, /<title>([^<]*)<\/title>/), description: pick(html, /<meta name="description" content="([^"]*)"/), image: pick(html, /<meta property="og:image" content="([^"]*)"/) };
    const lang = pick(html, /<html lang="([a-z-]+)"/);
    for (const [k, v] of Object.entries(got)) {
      if (!v) { found.push(`${file}: no ${k}`); continue; }
      const key = `${lang}\0${v}`;
      if (seen[k].has(key)) found.push(`${file}: the ${k} is also ${seen[k].get(key)}'s`);
      else seen[k].set(key, file);
    }
    for (const [what, re] of [['canonical', /<link rel="canonical"/], ['og:title', /property="og:title"/], ['og:description', /property="og:description"/], ['og:url', /property="og:url"/],
      ['og:locale', /property="og:locale"/], ['og:image:alt', /property="og:image:alt"/], ['twitter:card', /name="twitter:card" content="summary_large_image"/], ['twitter:image', /name="twitter:image"/], ['JSON-LD', /application\/ld\+json/]]) {
      if (!re.test(html)) found.push(`${file}: no ${what}`);
    }
    for (const l of [...LOCALES, 'x-default']) if (!html.includes(`hreflang="${l}" href=`)) found.push(`${file}: no hreflang ${l}`);
    if (!html.includes(`hreflang="${lang}" href="${url}"`)) found.push(`${file}: its own hreflang ${lang} is not its canonical ${url}`);
  }
  return found;
}
