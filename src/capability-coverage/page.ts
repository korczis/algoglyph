// The capability coverage page (#/coverage, issue #75): the matrix of public/capability-coverage.json
// (scripts/capability-matrix.mjs, rule project.capability-coverage) as Flowbite Pro tables, one per
// row kind, with each column's count against its ceiling. Every filter and the open cell are in the
// URL (src/capability-coverage/model.ts); a cell opens its evidence in a modal that Escape closes. Text is only
// ever set as text. Built like the Sources page (src/sources/page.ts) from the shared DOM helpers.
import { BASE } from '../core/base';
import { h, CARD } from '../core/dom';
import data from '../../public/capability-coverage.json';
import {
  cellText, columnsOf, coverageHref, evidenceHref, HEADINGS, kindsOf, parseCoverage, rowHref, summary, visibleRows,
  type Coverage, type CoverageState, type Kind, type Row,
} from './model';

const COVERAGE = data as unknown as Coverage;
const LINK = 'font-medium underline text-primary-700 hover:no-underline dark:text-primary-400';
const BADGE = 'inline-flex items-center text-xs font-medium px-2.5 py-0.5 rounded-sm';
const HOLD = `${BADGE} bg-green-100 text-green-800 hover:bg-green-200 dark:bg-green-900 dark:text-green-300`;
const GAP = `${BADGE} bg-red-100 text-red-800 hover:bg-red-200 dark:bg-red-900 dark:text-red-300`;
const NA = `${BADGE} bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300`;
const STATE = `${BADGE} bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-300`;
const CHIP = 'inline-flex items-center px-2.5 py-1 text-xs font-medium rounded-lg text-primary-700 bg-primary-50 hover:bg-primary-100 dark:bg-gray-700 dark:text-primary-300 dark:hover:bg-gray-600 dark:hover:text-white';
const CHIP_ON = 'inline-flex items-center px-2.5 py-1 text-xs font-medium rounded-lg text-white bg-primary-700 hover:bg-primary-800 dark:bg-primary-700 dark:hover:bg-primary-800';
const TH = 'px-4 py-3';
const TD = 'px-4 py-2 text-sm text-gray-700 dark:text-gray-300';
const MUTED = 'text-sm text-gray-600 dark:text-gray-300';
const DOC = 'https://github.com/korczis/algoglyph/blob/main/docs/CAPABILITY-COVERAGE.md';

function bar(held: number, of: number, label: string): HTMLElement {
  return h('div', { class: 'w-full h-2 bg-gray-200 rounded-full dark:bg-gray-700', role: 'img', 'aria-label': `${label}: ${held} of ${of} hold` },
    h('div', { class: 'h-2 rounded-full bg-green-600 dark:bg-green-500', style: `width:${of ? Math.round((100 * held) / of) : 0}%` }));
}

function chip(text: string, s: CoverageState, on: boolean, attr: string): HTMLElement {
  return h('a', { href: coverageHref({ ...s, row: '', col: '' }), class: on ? CHIP_ON : CHIP, 'aria-current': on ? 'true' : undefined, [attr]: '' }, text);
}

function columns(c: Coverage, s: CoverageState): HTMLElement {
  return h('section', { class: `${CARD} p-4 mb-4 sm:p-6`, 'aria-labelledby': 'coverage-columns-title', 'data-coverage-columns': '' },
    h('h2', { id: 'coverage-columns-title', class: 'mb-3 text-lg font-semibold text-gray-900 dark:text-white' }, 'Columns'),
    // a region that scrolls sideways on a phone is focusable, so a keyboard can scroll it (WCAG 2.1.1)
    h('div', { class: 'overflow-x-auto', tabindex: 0, role: 'region', 'aria-label': 'Columns' },
      h('table', { class: 'w-full text-left' },
        h('caption', { class: 'sr-only' }, 'Each column: the state it proves, how many rows it holds for, its gaps and their ceiling'),
        h('thead', { class: 'text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-300' },
          h('tr', {}, ...['Column', 'State', 'Holds for', 'Gaps', 'Ceiling', 'A cell holds when'].map((t) => h('th', { scope: 'col', class: TH }, t)))),
        h('tbody', {}, ...summary(c).map((m) => h('tr', { class: 'border-b dark:border-gray-700', 'data-coverage-column': m.col },
          h('th', { scope: 'row', class: `${TD} font-mono text-gray-900 dark:text-white whitespace-nowrap` }, m.col),
          h('td', { class: TD }, h('span', { class: STATE }, m.state)),
          h('td', { class: `${TD} min-w-40` }, h('p', { class: 'mb-1', 'data-coverage-held': m.col }, `${m.held} of ${m.applicable}`), bar(m.held, m.applicable, m.col)),
          // a column without gaps has nothing to filter by, so its count is plain text
          h('td', { class: TD }, m.gaps ? h('a', { href: coverageHref({ ...s, gaps: m.col, row: '', col: '' }), class: LINK, 'data-coverage-gaps': m.col }, String(m.gaps)) : h('span', { 'data-coverage-gaps': m.col }, '0')),
          h('td', { class: TD, title: m.reason }, String(m.max)),
          h('td', { class: TD }, m.holds)))))));
}

function cell(r: Row, col: string, s: CoverageState): HTMLElement {
  const v = r.cells[col];
  if (v.ok === null) return h('td', { class: TD }, h('span', { class: NA }, 'n/a'));
  return h('td', { class: TD },
    h('a', {
      href: coverageHref({ ...s, row: r.id, col }), class: v.ok ? HOLD : GAP, 'data-coverage-cell': `${r.id} ${col}`,
      'aria-label': `${r.id} ${col}: ${v.ok ? 'holds' : 'gap'}, ${cellText(v, col)}`,
    }, v.ok ? cellText(v, col) : `gap ${cellText(v, col)}`));
}

function table(c: Coverage, kind: Kind, rows: Row[], s: CoverageState): HTMLElement {
  const cols = columnsOf(c, kind);
  const na = c.not_applicable.filter((n) => n.rows.includes(kind));
  return h('section', { class: `${CARD} min-w-0 p-4 mb-4 sm:p-6`, 'aria-labelledby': `coverage-${kind}-title`, 'data-coverage-kind': kind },
    h('h2', { id: `coverage-${kind}-title`, class: 'mb-2 text-lg font-semibold text-gray-900 dark:text-white' }, `${HEADINGS[kind]} (${rows.length})`),
    ...na.map((n) => h('p', { class: `mb-2 ${MUTED}` }, `Not applicable here: ${n.columns.join(', ')}, because ${n.reason}.`)),
    h('div', { class: 'overflow-x-auto', tabindex: 0, role: 'region', 'aria-label': HEADINGS[kind] },
      h('table', { class: 'w-full text-left' },
        h('caption', { class: 'sr-only' }, `${HEADINGS[kind]}: one row each, one cell per column`),
        h('thead', { class: 'text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-300' },
          h('tr', {}, h('th', { scope: 'col', class: TH }, 'Row'), ...cols.map((col) => h('th', { scope: 'col', class: TH }, col)))),
        h('tbody', {}, ...rows.map((r) => h('tr', { class: 'border-b dark:border-gray-700', 'data-coverage-row': r.id },
          h('th', { scope: 'row', class: `${TD} font-mono whitespace-nowrap` }, h('a', { href: rowHref(r), class: LINK, title: r.title }, r.id)),
          ...cols.map((col) => cell(r, col, s))))))));
}

function modal(c: Coverage, s: CoverageState): HTMLElement {
  const r = c.rows.find((x) => x.id === s.row) as Row;
  const v = r.cells[s.col];
  const close = coverageHref({ ...s, row: '', col: '' });
  return h('div', { class: 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 dark:bg-gray-900/80', 'data-coverage-modal': '' },
    h('div', { class: 'relative w-full max-w-2xl bg-white rounded-lg shadow dark:bg-gray-800', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'coverage-modal-title' },
      h('div', { class: 'flex items-center justify-between p-4 border-b rounded-t md:p-5 dark:border-gray-600' },
        h('h3', { id: 'coverage-modal-title', class: 'text-lg font-semibold text-gray-900 dark:text-white' }, `${r.id}: ${s.col}`),
        h('a', { href: close, class: 'inline-flex items-center justify-center w-8 h-8 text-sm text-gray-400 bg-transparent rounded-lg hover:bg-gray-200 hover:text-gray-900 dark:hover:bg-gray-600 dark:hover:text-white', 'aria-label': 'Close', 'data-coverage-close': '' }, '✕')),
      h('div', { class: 'p-4 space-y-3 md:p-5' },
        h('p', { class: MUTED }, r.title),
        h('p', { class: 'text-sm text-gray-900 dark:text-white', 'data-coverage-verdict': v.ok ? 'holds' : 'gap' },
          h('span', { class: v.ok ? HOLD : GAP }, v.ok ? 'holds' : 'gap'), ' ', cellText(v, s.col), ', proving ', c.columns[s.col].state, ': ', c.columns[s.col].holds, '.'),
        v.note ? h('p', { class: MUTED, 'data-coverage-note': '' }, v.note) : null,
        h('ul', { class: 'space-y-1 list-disc list-inside', 'data-coverage-evidence': '' },
          ...(v.evidence ?? []).map((p) => h('li', { class: TD }, h('a', { href: evidenceHref(p), class: LINK, rel: 'noopener' }, p)))),
        v.ok ? null : h('p', { class: MUTED }, `Why the column still has gaps: ${c.ceilings[s.col].reason}.`))));
}

export function render(c: Coverage, query: string): HTMLElement {
  const s = parseCoverage(query, c);
  const shown = visibleRows(c, s);
  const kinds = kindsOf(c).filter((k) => s.kind === 'all' || k === s.kind);
  return h('div', { class: 'min-w-0', 'data-coverage-view': '' },
    h('p', { class: 'mb-4 max-w-3xl text-sm text-gray-700 dark:text-gray-300' },
      `One row per capability of the registry, per lab and per algorithm folder (${c.rows.length} rows); one column per thing every capability owes. `
      + `Each column proves one state (${c.states.join(', ')}); a cell holds, is a gap, or does not apply to its row's kind for a written reason, and a column's gaps never exceed its ceiling. `
      + 'Every cell is derived from the repository when the site is built; open one to see its evidence. ',
      h('a', { href: DOC, class: LINK }, 'The matrix as Markdown'), ' · ',
      h('a', { href: `${BASE}capability-coverage.json`, class: LINK, 'data-coverage-json': '' }, 'as JSON')),
    columns(c, s),
    h('div', { class: 'mb-2 flex flex-wrap items-center gap-1.5', role: 'group', 'aria-label': 'Row kind' },
      chip('All rows', { ...s, kind: 'all' }, s.kind === 'all', 'data-coverage-kind-filter'),
      ...kindsOf(c).map((k) => chip(HEADINGS[k], { ...s, kind: k }, s.kind === k, 'data-coverage-kind-filter'))),
    h('div', { class: 'mb-4 flex flex-wrap items-center gap-1.5', role: 'group', 'aria-label': 'Gaps' },
      chip('Every row', { ...s, gaps: '' }, !s.gaps, 'data-coverage-gaps-filter'),
      chip('Rows with a gap', { ...s, gaps: 'any' }, s.gaps === 'any', 'data-coverage-gaps-filter'),
      ...Object.keys(c.columns).map((col) => chip(`Gaps in ${col}`, { ...s, gaps: col }, s.gaps === col, 'data-coverage-gaps-filter'))),
    ...kinds.map((k) => table(c, k, shown.filter((r) => r.kind === k), s)),
    s.row ? modal(c, s) : null);
}

export interface CoveragePage { unmount(): void }

/** Render the page for a route's query; Escape closes an open cell by going to the address without it. */
export function mountCoverage(host: HTMLElement, query: string): CoveragePage {
  const s = parseCoverage(query, COVERAGE);
  host.replaceChildren(render(COVERAGE, query));
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && s.row) location.hash = coverageHref({ ...s, row: '', col: '' });
  };
  document.addEventListener('keydown', key);
  host.querySelector<HTMLElement>('[data-coverage-close]')?.focus();
  return { unmount: () => { document.removeEventListener('keydown', key); host.replaceChildren(); } };
}
