// The Sources page (#/sources, #/sources/<id>, ADR 0028): every cited work, and one work's
// chapters and sections with each algorithm linked to its entry, its labs, its MCP tool and its
// related entries. Everything is derived (src/core/sources.ts); the state is the URL (the
// chapter and the lifecycle filter are links), text is only ever set as text. Flowbite Pro cards,
// badges, tables and breadcrumb, as the MCP page.
import { h, CARD } from '../core/dom';
import { sourceView, sourceViews, sourcesHref, type Algorithm, type ChapterView, type SourceView } from '../core/sources';
import { source } from '../core/catalogue';

/** A work is cited in its own language: the lookup leaves it alone, a screen reader reads it as English. */
const WORK = { lang: 'en', translate: 'no' };
const LINK = 'font-medium underline text-primary-700 hover:no-underline dark:text-primary-400';
const BADGE = 'inline-flex items-center text-xs font-medium px-2.5 py-0.5 rounded-sm';
const LIVE = `${BADGE} bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300`;
const PLANNED = `${BADGE} bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300`;
const CHIP = 'inline-flex items-center px-2.5 py-1 text-xs font-medium rounded-lg text-primary-700 bg-primary-50 hover:bg-primary-100 dark:bg-gray-700 dark:text-primary-300 dark:hover:bg-gray-600 dark:hover:text-white';
const CHIP_ON = 'inline-flex items-center px-2.5 py-1 text-xs font-medium rounded-lg text-white bg-primary-700 hover:bg-primary-800 dark:bg-primary-700 dark:hover:bg-primary-800';
const MUTED = 'text-sm text-gray-600 dark:text-gray-300';

export interface Filter { chapter: number | null; status: 'live' | 'planned' | 'all' }

export function parseFilter(query: string): Filter {
  const p = new URLSearchParams(query);
  const ch = Number(p.get('chapter'));
  const st = p.get('status');
  return { chapter: Number.isInteger(ch) && ch > 0 ? ch : null, status: st === 'live' || st === 'planned' ? st : 'all' };
}

export function filterQuery(f: Filter): string {
  const p = new URLSearchParams();
  if (f.chapter) p.set('chapter', String(f.chapter));
  if (f.status !== 'all') p.set('status', f.status);
  return p.toString();
}

const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);

function bar(live: number, total: number, label: string): HTMLElement {
  return h('div', { class: 'w-full' },
    h('div', { class: 'w-full h-2 bg-gray-200 rounded-full dark:bg-gray-700', role: 'img', 'aria-label': `${label}: ${live} of ${total} live` },
      h('div', { class: 'h-2 rounded-full bg-primary-700 dark:bg-primary-500', style: `width:${pct(live, total)}%` })));
}

function algoRow(a: Algorithm): HTMLElement {
  const l = a.links;
  const tags: HTMLElement[] = [];
  for (const x of l.labs) tags.push(h('a', { href: x.href, class: CHIP, 'data-lab-link': x.id }, `Lab: ${x.title}`));
  if (l.tool) tags.push(h('a', { href: l.tool.href, class: CHIP, 'data-tool-link': l.tool.name }, `MCP: ${l.tool.name}`));
  for (const r of l.related.slice(0, 4)) tags.push(h('a', { href: r.href, class: CHIP, 'data-related-link': r.id, title: r.type }, r.title));
  return h('tr', { class: 'border-b dark:border-gray-700', 'data-algorithm': a.entry.id },
    h('td', { class: 'px-4 py-3 font-mono text-sm text-gray-900 dark:text-white whitespace-nowrap' }, a.section ? `§${a.section}` : 'chapter'),
    h('td', { class: 'px-4 py-3 text-sm text-gray-700 dark:text-gray-300' }, a.name),
    h('td', { class: 'px-4 py-3 text-sm' }, h('a', { href: l.entry, class: LINK, 'data-entry-link': a.entry.id }, a.entry.title)),
    h('td', { class: 'px-4 py-3' }, h('span', { class: a.entry.status === 'live' ? LIVE : PLANNED, 'data-status': a.entry.status }, a.entry.status)),
    h('td', { class: 'px-4 py-3' }, h('div', { class: 'flex flex-wrap gap-1.5' }, ...tags)));
}

function chapterCard(v: SourceView, ch: ChapterView, f: Filter): HTMLElement {
  const rows = ch.algorithms.filter((a) => f.status === 'all' || a.entry.status === f.status);
  const id = `chapter-${ch.n}`;
  return h('section', { class: `${CARD} min-w-0 p-4 sm:p-6`, 'aria-labelledby': `${id}-title`, id, 'data-chapter': ch.n },
    h('div', { class: 'flex flex-wrap items-baseline justify-between gap-2 mb-2' },
      h('h2', { id: `${id}-title`, class: 'text-lg font-semibold text-gray-900 dark:text-white' },
        v.inventoried ? `Chapter ${ch.n}: ${ch.title}` : ch.title),
      h('p', { class: MUTED, 'data-coverage': ch.n }, `${ch.total} algorithm${ch.total === 1 ? '' : 's'}: ${ch.live} live, ${ch.planned} planned`)),
    bar(ch.live, ch.total, `Chapter ${ch.n}`),
    ch.labs.length ? h('div', { class: 'flex flex-wrap items-center gap-1.5 mt-3', 'data-chapter-labs': ch.n },
      h('span', { class: MUTED }, 'Labs that compare these:'),
      ...ch.labs.map((x) => h('a', { href: x.href, class: CHIP, 'data-lab-link': x.lab.id }, `${x.lab.title} (${x.count})`))) : null,
    h('div', { class: 'mt-3 overflow-x-auto' },
      h('table', { class: 'w-full text-left' },
        h('caption', { class: 'sr-only' }, `Algorithms of ${v.inventoried ? `chapter ${ch.n}, ${ch.title}` : ch.title}`),
        h('thead', { class: 'text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-300' },
          h('tr', {}, ...['Section', 'Named there', 'Catalogue entry', 'Status', 'Connected'].map((t) => h('th', { scope: 'col', class: 'px-4 py-3' }, t)))),
        h('tbody', {}, ...rows.map(algoRow)))));
}

function crumbs(...parts: [string, string?][]): HTMLElement {
  const items = [['Collection', '#/collection'], ...parts] as [string, string?][];
  return h('nav', { class: 'flex mb-5 overflow-x-auto', 'aria-label': 'Breadcrumb' },
    h('ol', { class: 'inline-flex items-center space-x-1 md:space-x-2 whitespace-nowrap' },
      ...items.map(([t, href], i) => h('li', { class: 'inline-flex items-center', ...(i === items.length - 1 ? { 'aria-current': 'page' } : {}) },
        i ? h('span', { class: 'mx-1 text-gray-500', 'aria-hidden': 'true' }, '/') : null,
        href && i < items.length - 1 ? h('a', { href, class: 'text-gray-700 hover:text-primary-600 dark:text-gray-300 dark:hover:text-white' }, t)
          : h('span', { class: 'text-gray-600 dark:text-gray-300' }, t)))));
}

function list(): HTMLElement {
  const views = sourceViews();
  return h('div', { class: 'min-w-0 wrap-anywhere', 'data-sources-list': '' },
    crumbs(['Sources']),
    h('h1', { class: 'mb-2 text-xl font-semibold text-gray-900 sm:text-2xl dark:text-white' }, 'Sources'),
    h('p', { class: 'mb-4 max-w-3xl text-sm text-gray-700 dark:text-gray-300' },
      `The ${views.length} works the catalogue cites, from its own citations. A work whose algorithms are inventoried chapter by chapter shows its chapters and how much of each is live; the others list what cites them.`),
    h('div', { class: 'grid gap-4 md:grid-cols-2 xl:grid-cols-3' }, ...views.map((v) => h('a', {
      href: v.href, class: `${CARD} block p-4 hover:bg-gray-50 dark:hover:bg-gray-700`, 'data-source-card': v.source.id },
      h('h2', { class: 'mb-1 text-base font-semibold text-gray-900 dark:text-white', ...WORK }, v.source.title),
      h('p', { class: MUTED, ...WORK }, [v.source.author, v.source.publisher, v.source.year].filter(Boolean).join(' · ')),
      h('p', { class: 'mt-2 text-sm text-gray-900 dark:text-white' }, `${v.cited} entr${v.cited === 1 ? 'y' : 'ies'}: ${v.live} live, ${v.planned} planned`),
      v.inventoried ? h('p', { class: MUTED }, `${v.chapters.length} chapters inventoried, ${v.coveredChapters} with a live algorithm`) : null,
      h('div', { class: 'mt-2' }, bar(v.live, v.cited, v.source.title))))));
}

function detail(id: string, f: Filter): HTMLElement {
  const v = sourceView(id) as SourceView;
  const s = v.source;
  const chip = (text: string, next: Filter, on: boolean, attr: string) =>
    h('a', { href: sourcesHref(id, filterQuery(next)), class: on ? CHIP_ON : CHIP, 'aria-current': on ? 'true' : undefined, [attr]: '' }, text);
  const chapters = v.chapters.filter((c) => !f.chapter || c.n === f.chapter);
  return h('div', { class: 'min-w-0 wrap-anywhere', 'data-source-page': id },
    crumbs(['Sources', '#/sources'], [s.title]),
    h('h1', { class: 'mb-1 text-xl font-semibold text-gray-900 sm:text-2xl dark:text-white', ...WORK }, s.title),
    h('p', { class: 'mb-2 text-sm text-gray-700 dark:text-gray-300' },
      h('span', WORK, [s.author, s.publisher, s.year, s.kind].filter(Boolean).join(' · ')), ' ',
      s.url ? h('a', { href: s.url, class: LINK, rel: 'noopener' }, 'Publisher page') : null),
    v.inventoried ? h('p', { class: 'mb-2 text-sm text-gray-600 dark:text-gray-300', 'data-inventory-note': '' },
      'An inventory lists the work\'s algorithms by chapter and section, each one a catalogue entry; the citations, counts and links here are derived from it.') : null,
    h('p', { class: 'mb-4 text-sm text-gray-900 dark:text-white', 'data-source-totals': '' },
      `${v.cited} catalogue entr${v.cited === 1 ? 'y cites' : 'ies cite'} it: ${v.live} live, ${v.planned} planned.`,
      v.inventoried ? ` ${v.chapters.length} chapters are inventoried; ${v.coveredChapters} have a live algorithm.` : ''),
    h('div', { class: 'mb-2 flex flex-wrap items-center gap-1.5', role: 'group', 'aria-label': 'Lifecycle' },
      chip('All', { ...f, status: 'all' }, f.status === 'all', 'data-status-filter'),
      chip('Live', { ...f, status: 'live' }, f.status === 'live', 'data-status-filter'),
      chip('Planned', { ...f, status: 'planned' }, f.status === 'planned', 'data-status-filter')),
    v.chapters.length > 1 ? h('nav', { class: 'mb-4 flex flex-wrap items-center gap-1.5', 'aria-label': 'Chapters' },
      chip('All parts', { ...f, chapter: null }, !f.chapter, 'data-chapter-filter'),
      ...v.chapters.map((c) => chip(v.inventoried ? `${c.n}. ${c.title} (${c.live}/${c.total})` : `${c.title} (${c.total})`,
        { ...f, chapter: c.n }, f.chapter === c.n, 'data-chapter-filter'))) : null,
    h('div', { class: 'grid grid-cols-1 gap-4' }, ...chapters.map((c) => chapterCard(v, c, f))));
}

export interface SourcesPage { unmount(): void }

export function mountSources(host: HTMLElement, id: string, query: string): SourcesPage {
  host.replaceChildren(id && source(id) ? detail(id, parseFilter(query)) : list());
  return { unmount: () => host.replaceChildren() };
}
