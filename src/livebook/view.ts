// The livebook pages (ADR 0015), mounted by main.ts on #/book routes:
//   #/book                              the index: shipped livebooks and runbooks, every capability
//                                       as a Smart Cell, a gist import, this browser's drafts
//   #/book/<id>                         a shipped document (livebooks/<id>.livemd), with this
//                                       browser's edited copy when there is one
//   #/book/cell/<capability id>         a one-cell livebook on a capability's reference request
//   #/book/new                          a blank livebook, kept as a draft
//   #/book/gist/<id>/<revision>?digest  one revision of a public gist, refused unless its text has
//                                       that digest; a preview until its reader trusts it
// The page is a projection of a Session: each cell is built once and only its state and output
// are redrawn when the session says so, so an editor keeps its focus while evaluations land.
import { BTN, BTN_PRIMARY, CARD, h, INPUT, LABEL } from '../core/dom';
import type { Theme } from '../core/plate';
import { BOOKS, book } from './books';
import { workerClient, type LabClient, type LabState } from './client';
import { renderDiagrams } from '../ide/diagrams';
import { rhaiAssist } from '../ide/rhai-assist';
import { cells, FormatError, parse, pretty, serialize, slug, type Cell, type Doc, type Section } from './format';
import { addFlow, flowRef } from './flow';
import { digestText, fetchGist, gistRoute, parseGistRef } from './gist';
import type { Envelope } from './lab';
import { find, lessonHref, lessons } from './lessons';
import { buildManifest, staticManifest } from './manifest';
import { prose } from './prose';
import { reportMarkdown, runRunbook, type RunbookReport } from './runbook';
import { lockOf, otherLab, Session, STATUS_WORDS, type CapabilityCard, type CellState, type Manifest, type Status } from './session';
import { smartForm } from './smart';
import { drafts, dropDraft, idbCache, loadDraft, saveDraft } from './store';
import { renderResult } from './views';
import { JsonView } from '../ui/json-view';
import { cellEditor } from './editor';

const HASH = import.meta.glob<string>('../wasm/algoglyph_lab.wasm.sha256', { query: '?raw', import: 'default', eager: true });
/** The lab module's digest: the environment every result is computed in, part of its fingerprint. */
export const LAB_DIGEST = `sha256:${(Object.values(HASH)[0] ?? 'unbuilt').trim()}`;
const REPO = 'https://github.com/korczis/algoglyph';

export interface BookOptions {
  key: string;
  query: string;
  theme: () => Theme;
  go: (hash: string) => void;
  /** Digests of the function blocks' code this reader wrote or allowed in the flow studio. */
  flowAllowed: () => string[];
}
export interface BookPage { unmount(): void }

const BADGE: Record<Status, string> = {
  not_evaluated: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
  ready: 'bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-300',
  running: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-300',
  evaluated: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
  stale: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
  blocked: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300',
  failed: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
  cancelled: 'bg-gray-200 text-gray-900 dark:bg-gray-600 dark:text-gray-100',
};
/** The lab beside its digest, and what a cell that has no result says of it until it can compute. */
const LAB: Record<LabState, { badge: string; words: string; cell: string }> = {
  starting: { badge: BADGE.running, words: 'Lab starting', cell: 'the lab is starting' },
  ready: { badge: BADGE.evaluated, words: 'Lab ready', cell: '' },
  failed: { badge: BADGE.failed, words: 'Lab did not start', cell: 'the lab did not start' },
  stopped: { badge: BADGE.cancelled, words: 'Lab stopped', cell: 'the lab starts with the next evaluation' },
};
const PILL = 'inline-flex items-center px-2.5 py-0.5 text-xs font-medium rounded';
const ALERT: Record<'info' | 'warn' | 'error' | 'ok', string> = {
  info: 'text-primary-800 bg-primary-50 dark:bg-gray-800 dark:text-primary-400 border border-primary-200 dark:border-primary-800',
  warn: 'text-yellow-800 bg-yellow-50 dark:bg-gray-800 dark:text-yellow-300 border border-yellow-200 dark:border-yellow-800',
  error: 'text-red-800 bg-red-50 dark:bg-gray-800 dark:text-red-400 border border-red-200 dark:border-red-800',
  ok: 'text-green-800 bg-green-50 dark:bg-gray-800 dark:text-green-400 border border-green-200 dark:border-green-800',
};
const alert = (kind: keyof typeof ALERT, ...kids: (Node | string | null)[]) => h('div', { class: `p-4 mb-4 text-sm rounded-lg ${ALERT[kind]}`, role: kind === 'error' ? 'alert' : 'status' }, ...kids);
const KIND_WORDS: Record<Cell['kind'], string> = {
  input: 'Input', smart: 'Smart Cell', rhai: 'Rhai', assert: 'Assertions', package: 'Algorithm package', notebook: 'Livebook run', flow: 'Flow workflow', foreign: 'Elixir',
};

function download(name: string, type: string, text: string) {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function copy(text: string, button: HTMLElement) {
  const was = button.textContent;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = 'Copied';
  } catch {
    button.textContent = 'Copy refused by the browser';
  }
  setTimeout(() => { button.textContent = was; }, 1500);
}

function shell(crumbs: [string, string?][]): { root: HTMLElement; body: HTMLElement } {
  const nav = h('nav', { class: 'flex mb-5 overflow-x-auto', 'aria-label': 'Breadcrumb' }, h('ol', { class: 'inline-flex items-center space-x-1 md:space-x-2 whitespace-nowrap' },
    ...crumbs.map(([text, href], i) => h('li', { ...(i === crumbs.length - 1 ? { 'aria-current': 'page' } : {}), class: 'inline-flex items-center' },
      i ? h('span', { class: 'mx-1 text-gray-400', 'aria-hidden': 'true' }, '/') : null,
      href ? h('a', { href, class: 'text-sm font-medium text-gray-700 hover:text-primary-600 dark:text-gray-300 dark:hover:text-white' }, text)
        : h('span', { class: 'text-sm font-medium text-gray-500 dark:text-gray-400' }, text)))));
  const body = h('div', {});
  return { root: h('div', { 'data-book-page': '' }, nav, body), body };
}

/** A one-cell livebook on a capability's reference request. */
export function cellDoc(c: CapabilityCard): Doc {
  const id = c.id.replace(/^algoglyph\./, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'cell';
  const cellId = /^[a-z]/.test(id) ? id : `c_${id}`;
  return {
    schema: 'algoglyph.livebook/v1', id: `cell-${slug(c.id)}`, kind: 'livebook', title: c.title,
    intro: `${c.summary}\n\nA Smart Cell of \`${c.id}\`, version ${c.contract_version}: its controls are derived from the capability's contract and start at its reference request. Change them and evaluate.`,
    sections: [{ id: 'run-it', title: 'Run it', blocks: [{ type: 'cell', id: cellId, kind: 'smart', lang: 'json', source: pretty(c.examples[0]?.input ?? {}), capability: c.id, version: c.contract_version }] }],
    lock: { capabilities: {} },
  };
}

const BLANK = `<!-- algoglyph:{"schema":"algoglyph.livebook/v1","id":"new","kind":"livebook"} -->

# A new livebook

Write prose here; every cell below runs in this browser.

## First section

<!-- algoglyph:{"cell":"numbers","kind":"input"} -->

\`\`\`json
{
  "a": 1071,
  "b": 462
}
\`\`\`

<!-- algoglyph:{"cell":"gcd","kind":"smart","capability":"algoglyph.euclid-gcd","version":1,"bind":{"a":"numbers.a","b":"numbers.b"}} -->

\`\`\`json
{}
\`\`\`

<!-- algoglyph:{"cell":"holds","kind":"assert"} -->

\`\`\`rhai
#{ divides_both: numbers.a % gcd.gcd == 0 && numbers.b % gcd.gcd == 0 }
\`\`\`
`;

/** The Academy: each idea in a sentence or two, and the place in a shipped document that shows it
 * working. The audit opens every link and refuses one whose section does not exist. */
export const ACADEMY: { id: string; title: string; text: string; book: string; section?: string }[] = [
  { id: 'tutorial', title: 'Tutorial: what waits for what', text: 'A plan in plain words becomes a graph. One package says what can be done together, another what waits for itself, and two cells outside both check them. Change the plan and see.', book: 'what-waits-for-what', section: 'waves' },
  { id: 'livebooks', title: 'Livebooks and their execution model', text: 'Prose and cells in one Markdown file. Every cell runs in a worker of this tab, on the same WebAssembly the plates, the CLI, HTTP and MCP run.', book: 'pathfinding-laboratory' },
  { id: 'smart-cells', title: 'Smart Cells', text: 'A cell that calls a capability. Its controls come from the capability\'s contract and its views from the shape of its result: nothing is drawn per algorithm.', book: 'pathfinding-laboratory', section: 'both-searches' },
  { id: 'reactive', title: 'Reactive evaluation', text: 'A cell reads the cells it names. Evaluating it evaluates them first, and a result whose fingerprint is current is never computed again.', book: 'pathfinding-laboratory', section: 'comparison-metrics' },
  { id: 'stale', title: 'Stale-state tracking', text: 'Edit the map: exactly the cells that read it turn stale and keep their old result, labelled, until evaluated again. The rest stay current.', book: 'pathfinding-laboratory', section: 'the-map' },
  { id: 'branches', title: 'Branching sections', text: 'A branch reads the main line and runs in its own worker; nothing outside it sees its cells, and its failure stays inside it.', book: 'pathfinding-laboratory', section: 'what-if-the-opening-closes' },
  { id: 'assertions', title: 'Independent assertions', text: 'Breadth-first search, an algorithm package written apart from the kernel, checks every cost and path the kernel returns.', book: 'pathfinding-laboratory', section: 'an-independent-check' },
  { id: 'reproducibility', title: 'Reproducibility and provenance', text: 'Every result names its capability, contract digest, source digest, input and output digests and the lab build; the document\'s lock pins the contracts.', book: 'pathfinding-laboratory', section: 'provenance' },
  { id: 'gists', title: 'Sharing through a gist', text: 'Share copies the document; the link is pinned to the gist\'s revision and the SHA-256 of its text, and opens as a preview that runs nothing until trusted.', book: 'pathfinding-laboratory', section: 'provenance' },
  { id: 'packages', title: 'Algorithm packages in WebAssembly', text: 'One Rhai file is one algorithm: contract, controls, views and README follow from it. Open one as a Smart Cell and change its request. A package cell shows what it declares before you install it.', book: 'cell/algoglyph.euclid-gcd' },
  { id: 'flows', title: 'Flow workflows in a livebook', text: 'A cell names a workflow of the flow studio and pins the digest of what it computes. Other cells set its parameters and read its results, and an exported document carries it.', book: 'count-a-sort', section: 'the-keys-and-the-workflow' },
  { id: 'runbooks', title: 'Runbooks', text: 'Steps with preconditions, an action and postconditions, an approval given only in this tab, bounded retries and a report with the evidence.', book: 'pathfinding-verification', section: 'run-the-experiment' },
  { id: 'privacy', title: 'Privacy and security', text: 'Nothing leaves the browser: drafts and results stay in IndexedDB, a shared document carries no session, a package installs only into this tab\'s workers, and a cell can call only shipped capabilities, packages and Rhai.', book: 'new' },
];

// ---------------------------------------------------------------------------------------------
// The index

/** How many lessons the index shows before its reader asks for all or searches. */
const FIRST_LESSONS = 6;

/** A lesson per algorithm package, derived from its contract (lessons.ts), with a search over their texts. */
function lessonSection(card: (kids: (Node | string | null)[], attrs?: Record<string, string>) => HTMLElement): HTMLElement[] {
  const all = lessons();
  const link = 'inline-block py-2.5 text-sm font-medium text-primary-700 hover:underline dark:text-primary-400';
  const list = h('div', { class: 'grid gap-4 mb-3 sm:grid-cols-2 xl:grid-cols-3', 'data-lessons': '' });
  const count = h('p', { class: 'text-sm text-gray-700 dark:text-gray-300', role: 'status', 'data-lesson-count': '' });
  const search = h('input', { id: 'lesson-search', type: 'search', class: INPUT, placeholder: 'heap, invariant, median…', autocomplete: 'off' }) as HTMLInputElement;
  const more = h('button', { type: 'button', class: `${BTN} mb-8`, 'data-lessons-all': '', onclick: () => { open = true; draw(); } }, `Show all ${all.length} lessons`);
  let open = false;
  const lessonCard = (l: (typeof all)[number]) => card([
    h('p', { class: 'mb-1 text-xs text-gray-600 dark:text-gray-400' }, l.wing),
    h('h3', { class: 'mb-2 font-semibold text-gray-900 dark:text-white' }, h('a', { href: lessonHref(l.id), class: 'hover:underline', 'data-lesson-link': l.id }, l.title)),
    h('ul', { class: 'mb-3 space-y-1 text-sm list-disc ps-4 text-gray-700 dark:text-gray-300' }, ...l.objectives.map((o) => h('li', {}, o))),
    h('details', { class: 'mb-3 text-sm text-gray-700 dark:text-gray-300', 'data-lesson-exercises': l.id },
      h('summary', { class: 'py-1 font-medium cursor-pointer select-none' }, `Exercises (${l.exercises.length})`),
      h('ul', { class: 'mt-2 space-y-3' }, ...l.exercises.map((x) => h('li', {},
        h('p', {}, x.prompt),
        h('a', { href: lessonHref(l.id, x.id), class: link, 'data-exercise-link': `${l.id}/${x.id}` }, 'Open this exercise'))))),
    l.misconceptions.length ? h('details', { class: 'mb-3 text-sm text-gray-700 dark:text-gray-300' },
      h('summary', { class: 'py-1 font-medium cursor-pointer select-none' }, 'What often goes wrong'),
      h('ul', { class: 'mt-2 space-y-1 list-disc ps-4' }, ...l.misconceptions.map((m) => h('li', {}, m)))) : null,
    h('p', { class: 'flex flex-wrap gap-x-4 gap-y-1' },
      h('a', { href: `#/p/${l.id}`, class: link }, 'Its picture'),
      ...l.books.map((b) => h('a', { href: `#/book/${b.id}`, class: link, 'data-lesson-book': b.id }, `Used in: ${b.title}`))),
  ], { 'data-lesson': l.id });
  const draw = () => {
    const found = find(all, search.value);
    const whole = open || search.value.trim() !== '';
    const shown = whole ? found : found.slice(0, FIRST_LESSONS);
    list.replaceChildren(...shown.map(lessonCard));
    count.textContent = found.length ? `${shown.length} of ${all.length} lessons` : 'No lesson says that. Try one word of it.';
    more.hidden = whole;
  };
  search.addEventListener('input', draw);
  draw();
  return [
    h('h2', { class: 'mb-1 text-xl font-semibold text-gray-900 dark:text-white' }, 'Learn an algorithm'),
    h('p', { class: 'mb-3 max-w-3xl text-sm text-gray-700 dark:text-gray-300' }, 'Each lesson says what to look for and gives you something to break. An exercise opens in the editor with the change already made; run it, and a judge that never saw the script names the property that no longer holds.'),
    h('div', { class: 'flex flex-col gap-2 mb-3 sm:flex-row sm:items-end' },
      h('div', { class: 'w-full sm:max-w-sm' }, h('label', { for: 'lesson-search', class: LABEL }, 'Search the lessons'), search), count),
    list, more,
  ];
}

function mountIndex(host: HTMLElement, opts: BookOptions): BookPage {
  const { root, body } = shell([['Collection', '#/'], ['Livebooks']]);
  host.replaceChildren(root);
  const card = (kids: (Node | string | null)[], attrs: Record<string, string> = {}) => h('div', { class: `${CARD} p-5`, ...attrs }, ...kids);
  body.append(
    h('h1', { id: 'book-title', class: 'mb-2 text-2xl font-bold text-gray-900 sm:text-3xl dark:text-white' }, 'Livebooks'),
    h('p', { class: 'mb-6 max-w-3xl text-gray-700 dark:text-gray-300' }, 'Live documents that compute in your browser. Prose and cells in one Markdown file; every cell runs a verified capability (a Rust kernel or an algorithm package compiled to WebAssembly) or a Rhai script, knows what it reads, and says whether its result is current. Share one as a GitHub Gist; it opens as a preview and runs only once its reader trusts it.'),
  );
  body.append(h('h2', { class: 'mb-3 text-xl font-semibold text-gray-900 dark:text-white' }, 'Academy'),
    h('div', { class: 'grid gap-4 mb-8 sm:grid-cols-2 xl:grid-cols-3', 'data-academy': '' }, ...ACADEMY.map((x) => card([
      h('h3', { class: 'mb-1 font-semibold text-gray-900 dark:text-white' }, x.title),
      h('p', { class: 'mb-3 text-sm text-gray-700 dark:text-gray-300' }, x.text),
      h('a', { href: `#/book/${x.book}${x.section ? `?section=${x.section}` : ''}`, class: 'text-sm font-medium text-primary-700 hover:underline dark:text-primary-400', 'data-academy-link': x.id }, 'See it working'),
    ], { 'data-academy-topic': x.id }))));
  body.append(...lessonSection(card));
  const docs = h('div', { class: 'grid gap-4 mb-8 md:grid-cols-2', 'data-book-list': '' }, ...BOOKS.map((b) => {
    const cs = cells(b.doc);
    const caps = [...new Set(cs.map((x) => x.cell.capability).filter(Boolean))];
    return card([
      h('div', { class: 'flex items-center gap-2 mb-2' }, h('span', { class: `${PILL} ${b.doc.kind === 'runbook' ? BADGE.blocked : BADGE.ready}` }, b.doc.kind === 'runbook' ? 'Runbook' : 'Livebook'),
        h('span', { class: 'text-xs text-gray-600 dark:text-gray-400' }, `${cs.length} cells · ${b.doc.sections.length} sections`)),
      h('h2', { class: 'mb-2 text-lg font-semibold text-gray-900 dark:text-white' }, h('a', { href: `#/book/${b.id}`, class: 'hover:underline', 'data-book-link': b.id }, b.doc.title)),
      h('p', { class: 'mb-3 text-sm text-gray-700 dark:text-gray-300' }, b.doc.intro.split('\n\n')[0].replace(/[*`]/g, '')),
      caps.length ? h('p', { class: 'text-xs text-gray-600 dark:text-gray-400' }, `Capabilities: ${caps.join(', ')}`) : null,
    ]);
  }));
  body.append(h('h2', { class: 'mb-3 text-xl font-semibold text-gray-900 dark:text-white' }, 'Livebooks and runbooks'), docs);

  const cellsGrid = h('div', { class: 'grid gap-4 mb-8 sm:grid-cols-2 xl:grid-cols-3', 'data-smart-cells': '' }, h('p', { class: 'text-sm text-gray-600 dark:text-gray-400' }, 'Reading the capability manifest…'));
  body.append(
    h('h2', { class: 'mb-1 text-xl font-semibold text-gray-900 dark:text-white' }, 'Every capability as a Smart Cell'),
    h('p', { class: 'mb-3 max-w-3xl text-sm text-gray-700 dark:text-gray-300' }, 'Derived from the capability manifest: controls from each contract, views from the shape of its reference result. An algorithm package is one Rhai file in algorithms/<name>/; its README, its Smart Cell and its place here follow from that file.'),
    cellsGrid,
  );
  void staticManifest().then((m) => {
    cellsGrid.replaceChildren(...m.capabilities.map((c) => card([
      h('div', { class: 'flex flex-wrap items-center gap-2 mb-2' },
        h('span', { class: `${PILL} ${c.cell.origin.kind === 'rhai' ? BADGE.evaluated : BADGE.ready}` }, c.cell.origin.kind === 'rhai' ? 'Algorithm package' : 'Rust kernel'),
        h('code', { class: 'text-xs text-gray-600 dark:text-gray-400' }, `${c.id}@${c.contract_version}`)),
      h('h3', { class: 'mb-1 font-semibold text-gray-900 dark:text-white' }, c.title),
      h('p', { class: 'mb-3 text-sm text-gray-700 dark:text-gray-300' }, c.summary),
      h('div', { class: 'flex flex-wrap gap-2' },
        h('a', { href: `#/book/cell/${c.id}`, class: BTN_PRIMARY, 'data-open-cell': c.id }, 'Open as Smart Cell'),
        ...c.catalogue.map((e) => h('a', { href: `#/p/${e}`, class: BTN }, 'Its plate')),
        c.cell.origin.package ? h('a', { href: `${REPO}/tree/main/algorithms/${c.cell.origin.package}`, class: BTN, rel: 'noopener noreferrer', target: '_blank' }, 'Source and README') : null),
    ], { 'data-capability': c.id })));
  }).catch((e: Error) => cellsGrid.replaceChildren(alert('error', `The capability manifest could not be read: ${e.message}`)));

  const gistIn = h('input', { id: 'gist-import', type: 'text', class: INPUT, placeholder: 'https://gist.github.com/<user>/<id>', autocomplete: 'off' }) as HTMLInputElement;
  const gistMsg = h('p', { class: 'mt-2 text-sm text-gray-700 dark:text-gray-300', role: 'status' });
  const importGist = async () => {
    const ref = parseGistRef(gistIn.value);
    if (!ref) { gistMsg.textContent = 'That is no gist address or id.'; return; }
    gistMsg.textContent = 'Reading the gist…';
    try {
      const g = await fetchGist(ref);
      opts.go(gistRoute(g));
    } catch (e) {
      gistMsg.textContent = (e as Error).message;
    }
  };
  body.append(
    h('h2', { class: 'mb-3 text-xl font-semibold text-gray-900 dark:text-white' }, 'Import from a GitHub Gist'),
    card([
      h('form', { class: 'flex flex-col gap-2 sm:flex-row sm:items-end', onsubmit: (e: Event) => { e.preventDefault(); void importGist(); } },
        h('div', { class: 'flex-1' }, h('label', { for: 'gist-import', class: LABEL }, 'Gist address, API address or id'), gistIn),
        h('button', { type: 'submit', class: BTN_PRIMARY }, 'Preview')),
      gistMsg,
      h('p', { class: 'mt-2 text-xs text-gray-600 dark:text-gray-400' }, 'No account needed: the page reads a public gist from GitHub\'s API, pins the link to the revision it read and to the SHA-256 of its text, and runs nothing until you trust it.'),
    ], { class: `${CARD} p-5 mb-8` }),
  );

  const draftList = h('div', { 'data-drafts': '' });
  body.append(h('h2', { class: 'mb-3 text-xl font-semibold text-gray-900 dark:text-white' }, 'In this browser'), draftList);
  const listDrafts = async () => {
    const all = await drafts();
    draftList.replaceChildren(
      h('div', { class: 'flex flex-wrap gap-2 mb-3' }, h('a', { href: '#/book/new', class: BTN, 'data-new-book': '' }, 'New livebook')),
      all.length ? h('ul', { class: `${CARD} divide-y divide-gray-200 dark:divide-gray-700` }, ...all.map((d) => h('li', { class: 'flex items-center justify-between gap-3 p-3' },
        h('div', { class: 'min-w-0' }, h('a', { href: `#/book/${d.key}`, class: 'font-medium text-gray-900 hover:underline dark:text-white' }, d.title),
          h('p', { class: 'text-xs text-gray-600 dark:text-gray-400' }, `Edited copy, saved ${new Date(d.saved).toLocaleString()}`)),
        h('button', { type: 'button', class: BTN, onclick: async () => { await dropDraft(d.key); void listDrafts(); } }, 'Discard'))))
        : h('p', { class: 'text-sm text-gray-600 dark:text-gray-400' }, 'No edited copies yet: an edit to any livebook is kept here, in IndexedDB, and never leaves this browser.'),
    );
  };
  void listDrafts();
  return { unmount() { host.replaceChildren(); } };
}

// ---------------------------------------------------------------------------------------------
// A document

interface Opened { doc: Doc; key: string; draftKey?: string; trusted: boolean; origin: string[]; shipped?: string }

async function open(key: string, query: string): Promise<Opened> {
  const parts = key.split('/');
  if (parts[0] === 'gist') {
    const [id, revision] = [parts[1], parts[2]];
    if (!id || !revision) throw new Error('a gist link names its id and its revision');
    const want = new URLSearchParams(query).get('digest');
    // a link names the bytes it opens: without a digest it pins nothing, and is refused
    if (!want) throw new Error('refused: the link names no digest of the text it opens; import the gist from the Livebooks page to get a pinned link');
    const g = await fetchGist({ id, revision });
    if (want !== g.digest) {
      throw new Error(`refused: revision ${revision.slice(0, 12)} of the gist holds text with digest ${g.digest.slice(7, 19)}, not ${want.slice(7, 19)} as the link says`);
    }
    const doc = parse(g.text);
    return {
      doc, key, trusted: false,
      origin: [`Imported from gist ${g.id}${g.owner ? ` by ${g.owner}` : ''}, revision ${g.revision.slice(0, 12)}, text digest ${g.digest.slice(7, 19)} (matches the link). `],
    };
  }
  if (parts[0] === 'cell' && parts[1]) {
    const m = await staticManifest();
    const c = m.capabilities.find((x) => x.id === parts[1]);
    if (!c) throw new Error(`this build has no capability ${parts[1]}`);
    const draftKey = `cell/${c.id}`;
    const d = await loadDraft(draftKey);
    const shipped = serialize(cellDoc(c));
    return { doc: d ? parse(d.text) : cellDoc(c), key, draftKey, trusted: true, origin: [], shipped };
  }
  if (parts[0] === 'new') {
    const d = await loadDraft('new');
    return { doc: parse(d ? d.text : BLANK), key, draftKey: 'new', trusted: true, origin: [], shipped: BLANK };
  }
  const b = book(parts[0]);
  if (!b) throw new Error(`no livebook '${parts[0]}'`);
  const d = await loadDraft(b.id);
  return { doc: d ? parse(d.text) : b.doc, key, draftKey: b.id, trusted: true, origin: [], shipped: b.text };
}

function mountDoc(host: HTMLElement, opts: BookOptions): BookPage {
  let session: Session | null = null;
  let closed = false;
  /** Reads the cells as they are typed, beside the lanes that evaluate them. */
  let assistant: LabClient | null = null;
  let offTheme = () => {};
  // the lab starts while the document is read; only an evaluation waits for it. Once one worker
  // has answered, the module is known to work, and a later worker's start is not news
  let lab: LabState = 'starting';
  let labWhy = '';
  let onLab = () => {};
  const client = () => workerClient((state, why) => {
    if (lab === 'ready') return;
    lab = state;
    labWhy = why;
    onLab();
  });
  /** The worker started with the page, until the session takes it for its first lane. */
  let spare: LabClient | null = null;
  const { root, body } = shell([['Collection', '#/'], ['Livebooks', '#/book'], ['…']]);
  host.replaceChildren(root);
  body.append(h('p', { class: 'text-gray-600 dark:text-gray-400', role: 'status' }, 'Opening…'));
  void (async () => {
    let o: Opened;
    try {
      o = await open(opts.key, opts.query);
    } catch (e) {
      body.replaceChildren(h('h1', { id: 'book-title', class: 'mb-3 text-2xl font-bold text-gray-900 dark:text-white' }, 'This document cannot be opened'),
        alert('error', e instanceof FormatError ? `It is not AlgoGlyph Live Markdown: ${e.message}` : (e as Error).message),
        h('a', { href: '#/book', class: BTN }, 'All livebooks'));
      return;
    }
    if (closed) return;
    const first = client();
    spare = first;
    void first.ready();
    let manifest = await buildManifest();
    if (closed) return;
    if (!manifest) {
      const env = await first.ask({ op: 'manifest' });
      if (closed) return;
      if (!env.ok) {
        body.replaceChildren(alert('error', `The lab did not start: ${env.error.message}`));
        return;
      }
      manifest = env.result as Manifest;
    }
    session = new Session(o.doc, {
      lab: () => { const c = spare ?? client(); spare = null; return c; },
      manifest, labDigest: LAB_DIGEST, cache: idbCache, trusted: o.trusted,
      books: (id) => book(id)?.text, flowAllowed: opts.flowAllowed,
    });
    render(o, session);
    await session.restore();
  })();

  function render(o: Opened, s: Session) {
    let theme = opts.theme();
    const crumb = root.querySelector('[aria-current="page"] span:last-child');
    if (crumb) crumb.textContent = s.doc.title;
    document.title = `${s.doc.title} · algoglyph`;
    const doc = () => s.doc;
    const status = h('p', { class: 'text-sm text-gray-700 dark:text-gray-300', role: 'status', 'data-book-status': '' });
    const banners = h('div', {});
    const labBadge = h('span', { role: 'status' });
    const labNote = h('div', { 'data-lab-note': '' });
    const showLab = () => {
      labBadge.className = `${PILL} ${LAB[lab].badge}`;
      labBadge.textContent = LAB[lab].words;
      labBadge.dataset.labState = lab;
      labNote.replaceChildren(...(lab === 'failed' ? [alert('error', h('strong', {}, 'The lab did not start: '), `${labWhy}. The document can be read; evaluating a cell starts the lab again.`)] : []));
    };
    const draftNote = h('div', {});
    const cellViews = new Map<string, { badge: HTMLElement; origin: HTMLElement; reason: HTMLElement; out: HTMLElement; prov: HTMLElement; card: HTMLElement; editors: HTMLElement[] }>();

    // the draft is written on every change (editors debounce their own input), so a reload never
    // races a pending save
    let latest = '';
    const keep = () => {
      if (!o.draftKey) return;
      const text = serialize(s.doc);
      latest = text;
      if (text === o.shipped) {
        void dropDraft(o.draftKey);
        showDraft(false);
      } else {
        void saveDraft({ key: o.draftKey, text, saved: new Date().toISOString(), title: s.doc.title })
          .then((kept) => { if (text === latest) showDraft(true, kept); });
      }
    };
    const change = (next: Doc) => {
      s.setDoc(next);
      keep();
    };
    const setSource = (id: string, source: string) => {
      const d = structuredClone(doc());
      for (const { cell } of cells(d)) if (cell.id === id) cell.source = source;
      change(d);
    };
    const showDraft = (edited: boolean, kept = true) => {
      draftNote.replaceChildren(...(edited && o.shipped !== undefined ? [alert(kept ? 'info' : 'warn', kept ? 'This is your edited copy, kept in this browser. ' : 'This is your edited copy, and this browser could not keep it: its storage is full or turned off. Export it before you leave. ',
        h('button', { type: 'button', class: 'font-medium underline', 'data-revert': '', onclick: () => { void dropDraft(o.draftKey!).then(() => { session?.close(); mountAgain(); }); } }, 'Revert to the shipped version'))] : []));
    };
    showDraft(o.shipped !== undefined && serialize(s.doc) !== o.shipped);

    const trustBanner = () => {
      banners.replaceChildren();
      if (doc().foreign) banners.append(alert('info', 'An Elixir Livebook, opened read-only: its sections and prose are shown, and its Elixir cells run in Elixir Livebook, not here.'));
      if (!s.trusted) {
        banners.append(alert('warn', ...o.origin, 'Nothing in it has run. Read it first: it can only call the capabilities this site ships and Rhai, inside this tab, but it is not yours. ',
          h('button', { type: 'button', class: `${BTN_PRIMARY} mt-2`, 'data-trust': '', onclick: () => { s.trust(); trustBanner(); redrawAll(true); void s.restore(); } }, 'Trust and enable evaluation')));
      }
    };

    // the lock names another build of the lab: the document runs, and says so until it is updated
    const lockNote = h('div', {});
    let noted = '';
    const updateLock = () => {
      s.updateLock();
      keep();
    };
    const showLock = () => {
      const other = otherLab(doc().lock, LAB_DIGEST);
      if (noted === (other?.locked ?? '')) return;
      noted = other?.locked ?? '';
      const row = (k: string, digest: string, name: string) => h('div', {}, h('dt', { class: 'font-medium' }, k), h('dd', { class: 'font-mono text-xs break-all', [name]: '' }, digest));
      lockNote.replaceChildren(...(other ? [h('div', { 'data-lock-notice': '' }, alert('warn',
        h('p', { class: 'mb-2' }, h('strong', {}, 'Written against another build of the lab. '), 'Its cells run on this build, so a result can differ from the one its author saw. Update the lock to accept this build.'),
        h('dl', { class: 'mb-3 space-y-1' }, row('The document\'s lab', other.locked, 'data-lock-lab'), row('This build\'s lab', other.build, 'data-build-lab')),
        h('button', { type: 'button', class: `${BTN} min-h-11!`, 'data-accept-lab': '', onclick: () => {
          updateLock();
          // the button leaves with its notice: the focus goes to the same action in the toolbar
          tools.querySelector<HTMLElement>('[data-update-lock]')?.focus();
        } }, 'Update lock')))] : []));
    };

    // the toolbar
    const tb = (label: string, fn: () => void, primary = false, attrs: Record<string, string> = {}) => h('button', { type: 'button', class: primary ? BTN_PRIMARY : BTN, onclick: fn, ...attrs }, label);
    let report: RunbookReport | null = null;
    const reportBox = h('div', { 'data-runbook-report': '' });
    const runRb = async () => {
      reportBox.replaceChildren(h('p', { class: 'text-sm', role: 'status' }, 'Running…'));
      report = await runRunbook(s, () => drawReport());
      drawReport();
    };
    const drawReport = () => {
      if (!report) return;
      const r = report;
      const tone = r.outcome === 'passed' ? 'ok' : r.outcome === 'failed' ? 'error' : 'warn';
      reportBox.replaceChildren(alert(tone, h('strong', {}, `Runbook ${r.outcome.replace('_', ' ')}. `),
        ...r.steps.map((st) => h('span', { class: 'block', 'data-step': st.id, 'data-step-status': st.status }, `${st.title}: ${st.status.replace('_', ' ')}${st.attempts > 1 ? ` after ${st.attempts} attempts` : ''}${st.reason ? ` (${st.reason})` : ''}`))));
    };
    const shareBox = h('div', { class: 'hidden', 'data-share': '' });
    const sourceBox = h('div', { class: 'hidden', 'data-source': '' });
    /** The text that leaves the page: with its lock, and with every workflow its cells name (ADR 0043). */
    const exported = async () => serialize({ ...(doc().flows || cells(doc()).some((x) => x.cell.kind === 'flow') ? (await import('./flow-run')).withFlows(doc()) : doc()), lock: { lab: LAB_DIGEST, capabilities: { ...lockOf(doc(), s.manifest).capabilities, ...doc().lock.capabilities } } });
    const tools = h('div', { class: 'flex flex-wrap gap-2 mb-4', role: 'toolbar', 'aria-label': 'Document' },
      doc().kind === 'runbook' ? tb('Run runbook', () => void runRb(), true, { 'data-run-runbook': '' }) : tb('Evaluate all', () => void s.evaluateAll(), true, { 'data-evaluate-all': '' }),
      tb('Evaluate stale', () => void s.evaluateStale(), false, { 'data-evaluate-stale': '' }),
      tb('Cancel', () => s.cancel(), false, { 'data-cancel': '' }),
      tb('Reset', () => s.reset(), false, { 'data-reset': '' }),
      tb('Export', () => void exported().then((text) => download(`${doc().id}.livemd`, 'text/markdown', text)), false, { 'data-export': '' }),
      tb('Evidence', () => download(`${doc().id}.evidence.json`, 'application/json', `${JSON.stringify(s.evidence(), null, 2)}\n`), false, { 'data-evidence': '' }),
      doc().kind === 'runbook' ? tb('Report', () => report && download(`${doc().id}.report.md`, 'text/markdown', reportMarkdown(report)), false, { 'data-report': '' }) : null,
      tb('Share', () => shareBox.classList.toggle('hidden'), false, { 'data-share-toggle': '' }),
      doc().foreign ? null : tb('Add a flow', () => void openFlows(), false, { 'data-flow-toggle': '' }),
      tb('Source', () => { sourceBox.classList.toggle('hidden'); fillSource(); }, false, { 'data-source-toggle': '' }),
      tb('Update lock', updateLock, false, { 'data-update-lock': '', title: 'Accept the contracts this build has as the document\'s pins' }),
    );

    // share through a gist: manual, no token
    const gistAt = h('input', { id: 'gist-made', type: 'text', class: INPUT, placeholder: 'https://gist.github.com/<user>/<id>' }) as HTMLInputElement;
    const shareOut = h('div', { class: 'mt-3 text-sm', role: 'status' });
    const copyBtn = h('button', { type: 'button', class: BTN, onclick: () => void exported().then((text) => copy(text, copyBtn)) }, 'Copy the document');
    shareBox.append(h('div', { class: `${CARD} p-5 mb-4` },
      h('h2', { class: 'mb-2 text-lg font-semibold text-gray-900 dark:text-white' }, 'Share as a GitHub Gist'),
      h('ol', { class: 'mb-3 space-y-1 text-sm list-decimal ps-5 text-gray-700 dark:text-gray-300' },
        h('li', {}, 'Copy the document (it carries its lock: the contract and source digests it ran with).'),
        h('li', {}, 'Create a gist with it, file name ', h('code', {}, `${doc().id}.livemd`), ', on ', h('a', { href: 'https://gist.github.com/', class: 'font-medium underline text-primary-700 dark:text-primary-400', rel: 'noopener noreferrer', target: '_blank' }, 'gist.github.com'), '.'),
        h('li', {}, 'Paste its address here: the page reads it back and makes a link pinned to that revision and that text.')),
      h('div', { class: 'flex flex-wrap gap-2 mb-3' }, copyBtn, tb('Download', () => void exported().then((text) => download(`${doc().id}.livemd`, 'text/markdown', text)))),
      h('form', { class: 'flex flex-col gap-2 sm:flex-row sm:items-end', onsubmit: async (e: Event) => {
        e.preventDefault();
        const ref = parseGistRef(gistAt.value);
        if (!ref) { shareOut.textContent = 'That is no gist address.'; return; }
        shareOut.textContent = 'Reading it back…';
        try {
          const g = await fetchGist(ref);
          const link = `${location.origin}${location.pathname}${gistRoute(g)}`;
          const same = g.digest === digestText(await exported());
          const lc = h('button', { type: 'button', class: BTN, onclick: () => void copy(link, lc) }, 'Copy link');
          shareOut.replaceChildren(same ? '' : alert('warn', 'The gist holds other text than this document now; the link opens what the gist holds.'),
            h('a', { href: gistRoute(g), class: 'font-mono break-all text-primary-700 underline dark:text-primary-400', 'data-pinned-link': '' }, link), ' ', lc);
        } catch (err) {
          shareOut.textContent = (err as Error).message;
        }
      } }, h('div', { class: 'flex-1' }, h('label', { for: 'gist-made', class: LABEL }, 'The gist you made'), gistAt), h('button', { type: 'submit', class: BTN_PRIMARY }, 'Make the link')),
      shareOut));

    // a flow cell: one of the studio's starting graphs, or any workflow by its link (ADR 0043)
    const flowBox = h('div', { class: 'hidden', 'data-flow-add': '' });
    const openFlows = async () => {
      if (!flowBox.classList.toggle('hidden') && !flowBox.childElementCount) {
        const { linkedFlow, startingFlows } = await import('./flow-run');
        const all = startingFlows();
        const pick = h('select', { id: 'flow-start', class: INPUT }, ...all.map((f) => h('option', { value: f.flow }, `${f.title}: ${f.summary}`))) as HTMLSelectElement;
        const link = h('input', { id: 'flow-link', type: 'text', class: INPUT, placeholder: '…#/flow?g=ag2…', autocomplete: 'off' }) as HTMLInputElement;
        const name = h('input', { id: 'flow-name', type: 'text', class: INPUT, value: 'my-flow', autocomplete: 'off' }) as HTMLInputElement;
        const msg = h('p', { class: 'mt-3 text-sm text-gray-700 dark:text-gray-300', role: 'status' });
        const add = (ref: { flow: string; digest: string }, carried?: string) => {
          if (!s.trusted) { msg.textContent = 'Trust the document before you change it.'; return; }
          const bad = flowRef(JSON.stringify(ref));
          if (typeof bad === 'string') { msg.textContent = `Not added: ${bad}.`; return; }
          const next = addFlow(doc(), ref, carried);
          change(next.doc);
          mountCells();
          msg.textContent = `Added the cell ${next.id}.`;
          document.getElementById(`cell-${next.id}`)?.scrollIntoView({ block: 'center' });
        };
        flowBox.append(h('div', { class: `${CARD} p-5 mb-4` },
          h('h2', { class: 'mb-2 text-lg font-semibold text-gray-900 dark:text-white' }, 'Add a flow workflow'),
          h('p', { class: 'mb-3 max-w-3xl text-sm text-gray-700 dark:text-gray-300' }, 'The cell names the workflow and pins the digest of what it computes. It runs in the engine of the ',
            h('a', { href: '#/flow', class: 'font-medium underline text-primary-700 dark:text-primary-400' }, 'flow studio'), '. An exported document carries the workflow with it.'),
          h('form', { class: 'flex flex-col gap-2 mb-4 sm:flex-row sm:items-end', 'data-flow-start': '', onsubmit: (e: Event) => { e.preventDefault(); add(all.find((f) => f.flow === pick.value)!); } },
            h('div', { class: 'flex-1 min-w-0' }, h('label', { for: 'flow-start', class: LABEL }, 'A starting graph'), pick), h('button', { type: 'submit', class: BTN_PRIMARY }, 'Add the graph')),
          h('form', { class: 'flex flex-col gap-2 sm:flex-row sm:items-end', 'data-flow-linked': '', onsubmit: (e: Event) => {
            e.preventDefault();
            const r = linkedFlow(link.value);
            if (r.ok) add({ flow: name.value.trim(), digest: r.digest }, r.link);
            else msg.textContent = `Not added: ${r.message}.`;
          } },
            h('div', { class: 'flex-1 min-w-0' }, h('label', { for: 'flow-link', class: LABEL }, 'Or your own, by its link'), link),
            h('div', { class: 'sm:w-40' }, h('label', { for: 'flow-name', class: LABEL }, 'Its name here'), name),
            h('button', { type: 'submit', class: BTN }, 'Add from the link')),
          msg));
      }
    };

    // the whole document as text
    const srcArea = h('textarea', { rows: 18, spellcheck: 'false', class: `${INPUT} font-mono text-xs`, 'aria-label': 'The document as Live Markdown' }) as HTMLTextAreaElement;
    const srcMsg = h('p', { class: 'mt-2 text-sm', role: 'status' });
    const fillSource = () => { srcArea.value = serialize(doc()); srcMsg.textContent = ''; };
    sourceBox.append(h('div', { class: `${CARD} p-5 mb-4` },
      h('h2', { class: 'mb-2 text-lg font-semibold text-gray-900 dark:text-white' }, 'AlgoGlyph Live Markdown'),
      srcArea, srcMsg,
      h('div', { class: 'flex gap-2 mt-2' }, tb('Apply', () => {
        try {
          const next = parse(srcArea.value);
          if (!s.trusted && serialize(next) !== serialize(doc())) { srcMsg.textContent = 'Trust the document before you change it.'; return; }
          change(next);
          mountCells();
          srcMsg.textContent = 'Applied: only what changed is stale.';
        } catch (e) {
          srcMsg.textContent = (e as Error).message;
        }
      }, true))));

    // the cells
    const sectionsBox = h('div', { class: 'space-y-8' });
    const outline = h('nav', { class: 'hidden xl:block sticky top-20 self-start w-56 shrink-0 text-sm', 'aria-label': 'Sections' });
    const live: { destroy(): void }[] = [];
    const visibleNames = (id: string) => {
      const me = s.g.nodes.get(id);
      const out: { label: string; detail: string }[] = [];
      for (const other of s.g.order) {
        if (other === id) break;
        const n = s.g.nodes.get(other)!;
        if (n.lane === '' || n.lane === me?.lane) out.push({ label: other, detail: KIND_WORDS[n.cell.kind] });
      }
      return out;
    };
    const mountCells = () => {
      for (const e of live.splice(0)) e.destroy();
      cellViews.clear();
      const d = doc();
      sectionsBox.replaceChildren(...d.sections.map((sec) => sectionView(sec)));
      outline.replaceChildren(h('p', { class: 'mb-2 font-semibold text-gray-900 dark:text-white' }, 'Sections'),
        h('ul', { class: 'space-y-1' }, ...d.sections.map((sec) => h('li', {}, h('a', { href: `#/book/${o.key}`, class: 'text-gray-700 hover:text-primary-700 dark:text-gray-300 dark:hover:text-white', onclick: (e: Event) => { e.preventDefault(); document.getElementById(`sec-${sec.id}`)?.scrollIntoView({ behavior: 'smooth' }); } },
          sec.branch ? `↳ ${sec.title}` : sec.title)))));
      redrawAll(false);
    };
    const sectionView = (sec: Section): HTMLElement => {
      const parent = sec.branch ? doc().sections.find((x) => x.id === sec.branch) : undefined;
      const head = h('div', { class: 'flex flex-wrap items-center gap-2 mb-3' },
        h('h2', { class: 'text-xl font-semibold text-gray-900 dark:text-white' }, sec.title),
        parent ? h('span', { class: `${PILL} ${BADGE.blocked}`, title: 'Runs in its own worker; nothing outside it sees its cells' }, `Branch of ${parent.title}`) : null,
        sec.step?.approval ? approvalButton(sec) : null,
        sec.step?.retries ? h('span', { class: `${PILL} ${BADGE.not_evaluated}` }, `retries ${sec.step.retries}`) : null,
        sec.blocks.some((b) => b.type === 'cell') ? h('button', { type: 'button', class: 'ms-auto text-sm font-medium text-primary-700 hover:underline dark:text-primary-400', 'data-evaluate-section': sec.id, onclick: () => void s.evaluateSection(sec.id) }, 'Evaluate section') : null);
      return h('section', { id: `sec-${sec.id}`, class: sec.branch ? 'ps-4 border-s-4 border-purple-200 dark:border-purple-800' : '', 'data-section': sec.id },
        head, ...sec.blocks.map((b) => (b.type === 'markdown' ? prose(b.text) : cellView(b))));
    };
    const approvalButton = (sec: Section) => {
      const b = h('button', { type: 'button', class: `${PILL} ${s.approved.has(sec.id) ? BADGE.evaluated : BADGE.stale}`, 'data-approve': sec.id }, s.approved.has(sec.id) ? 'Approved in this tab' : `Approve: ${sec.step!.approval}`);
      b.addEventListener('click', () => {
        if (!s.trusted) return;
        s.approve(sec.id);
        b.className = `${PILL} ${BADGE.evaluated}`;
        b.textContent = 'Approved in this tab';
      });
      return b;
    };
    /** What a flow cell runs, and the way to the studio with that workflow open. */
    const flowNote = (c: Cell): HTMLElement => {
      const p = h('p', { class: 'mb-3 text-sm text-gray-700 dark:text-gray-300', 'data-flow-note': c.id });
      const ref = flowRef(c.source);
      if (typeof ref === 'string') return p;
      void import('./flow-run').then(({ studioHref }) => {
        const href = studioHref(ref, doc().flows);
        p.replaceChildren('Runs the workflow ', href ? h('a', { href, class: 'font-medium underline text-primary-700 dark:text-primary-400', 'data-flow-open': c.id }, ref.flow) : ref.flow,
          href ? ' in the flow studio\'s engine, on this page.' : ', which is not found here under that digest.');
      });
      return p;
    };
    const cellView = (c: Cell): HTMLElement => {
      const badge = h('span', { class: PILL, 'data-cell-status': '' });
      const origin = h('span', { class: 'text-xs text-gray-600 dark:text-gray-400', 'data-cell-origin': '' });
      const reason = h('div', {});
      const out = h('div', { class: 'mt-3' });
      const prov = h('details', { class: 'mt-3 text-xs text-gray-600 dark:text-gray-400' });
      const editors: HTMLElement[] = [];
      const card = s.card(c.capability ?? '');
      const node = s.g.nodes.get(c.id);
      const reads = node?.deps ?? [];
      const header = h('div', { class: 'flex flex-wrap items-center gap-2 mb-3' },
        h('code', { class: 'text-sm font-semibold text-gray-900 dark:text-white' }, c.id),
        h('span', { class: `${PILL} ${BADGE.not_evaluated}` }, KIND_WORDS[c.kind]),
        c.role ? h('span', { class: `${PILL} ${BADGE.not_evaluated}` }, c.role === 'pre' ? 'precondition' : c.role === 'post' ? 'postcondition' : 'action') : null,
        c.capability ? h('code', { class: 'text-xs text-gray-600 dark:text-gray-400' }, `${c.capability}@${c.version}`) : null,
        badge, origin,
        h('div', { class: 'flex gap-2 ms-auto' },
          c.kind !== 'foreign' ? h('button', { type: 'button', class: BTN, 'data-evaluate': c.id, onclick: () => void s.evaluate([c.id]) }, c.kind === 'package' ? 'Install' : 'Evaluate') : null,
          c.kind === 'package' ? h('button', { type: 'button', class: BTN, 'data-preview': c.id, 'aria-expanded': 'false', 'aria-controls': `preview-${c.id}`, title: 'What the package declares, read without installing it', onclick: (e: Event) => void preview(e.currentTarget as HTMLElement) }, 'Preview') : null,
          c.kind !== 'foreign' ? h('button', { type: 'button', class: BTN, 'data-reevaluate': c.id, title: 'Run it again even with a current result', onclick: () => void s.evaluate([c.id], true) }, 'Re-evaluate') : null,
          reads.length ? h('button', { type: 'button', class: BTN, 'data-evaluate-deps': c.id, title: `Evaluate only what it reads: ${reads.join(', ')}`, onclick: () => void s.evaluateDeps(c.id) }, 'Inputs') : null));
      const parts: (Node | null)[] = [header];
      const shownPackage = h('div', { id: `preview-${c.id}`, class: 'hidden mb-3', role: 'status', 'data-package-preview': c.id });
      if (c.kind === 'package') parts.push(shownPackage);
      // optional, and before the install (ADR 0043): the lab reads the source and registers nothing
      const preview = async (button: HTMLElement) => {
        const open = !shownPackage.classList.toggle('hidden');
        button.setAttribute('aria-expanded', String(open));
        if (!open) return;
        if (!s.trusted) { shownPackage.replaceChildren(alert('warn', 'An imported document: nothing of it runs, a preview included, until you trust it.')); return; }
        shownPackage.replaceChildren(alert('info', 'Reading the package…'));
        const source = (s.g.nodes.get(c.id)?.cell ?? c).source;
        shownPackage.replaceChildren(packagePreview(await (assistant ??= workerClient()).ask({ op: 'describe', name: c.id, source })));
      };
      if (reads.length) parts.push(h('p', { class: 'mb-2 text-xs text-gray-600 dark:text-gray-400' }, 'Reads ', ...reads.flatMap((d, i) => [i ? ', ' : '', h('a', { href: `#cell-${d}`, class: 'font-mono underline', onclick: (e: Event) => { e.preventDefault(); document.getElementById(`cell-${d}`)?.scrollIntoView({ behavior: 'smooth' }); } }, d)])));
      const readonly = !s.trusted || c.kind === 'foreign' || !!doc().foreign;
      if (c.kind === 'smart' && card) {
        let t = 0;
        // the request is a JSON view: Compact, Pretty or Tree, still the cell's input when it is the reader's
        const json = new JsonView({
          text: c.source, editable: !readonly, title: `${c.id}: request as JSON`, attrs: { 'data-cell-source': c.id },
          onChange: (text) => { clearTimeout(t); t = window.setTimeout(() => setSource(c.id, text), 400); },
          onRun: () => { clearTimeout(t); setSource(c.id, json.text()); void s.evaluate([c.id]); },
        });
        live.push(json);
        const form = smartForm(c, card, (src) => { json.setText(src); clearTimeout(t); setSource(c.id, src); }, readonly);
        editors.push(form, json.root);
        parts.push(h('p', { class: 'mb-3 text-sm text-gray-700 dark:text-gray-300' }, card.summary), form,
          h('details', { class: 'mt-3' }, h('summary', { class: 'mb-2 text-sm font-medium text-gray-900 cursor-pointer dark:text-white' }, 'Request as JSON'), json.root));
      } else if (c.kind === 'notebook') {
        const b = book(c.source.trim());
        parts.push(h('p', { class: 'text-sm text-gray-700 dark:text-gray-300' }, 'Runs the livebook ', b ? h('a', { href: `#/book/${b.id}`, class: 'font-medium underline text-primary-700 dark:text-primary-400' }, b.doc.title) : c.source.trim(), ' whole, in a session of its own.'));
      } else {
        if (c.kind === 'flow') parts.push(flowNote(c));
        let t = 0;
        const onChange = (text: string) => { clearTimeout(t); t = window.setTimeout(() => setSource(c.id, text), 400); };
        const onRun = () => { clearTimeout(t); setSource(c.id, ed.view.state.doc.toString()); void s.evaluate([c.id]); };
        const label = `${c.id}: ${KIND_WORDS[c.kind]} source`;
        // a JSON cell is a JSON view (Compact, Pretty, Tree); a Rhai cell the editor with completion
        const ed = c.lang === 'json' || c.kind === 'input'
          ? new JsonView({ text: c.source, editable: !readonly, title: label, attrs: { 'data-cell-source': c.id }, onChange, onRun })
          : cellEditor({ doc: c.source, lang: 'rhai', label, readonly, names: () => visibleNames(c.id), onChange, onRun, extensions: readonly ? [] : [rhaiAssist({ ask: (r) => (assistant ??= workerClient()).ask(r), onFocus: true })] });
        const el = ed instanceof JsonView ? ed.root : ed.el;
        el.dataset.cellSource = c.id;
        live.push(ed);
        editors.push(el);
        parts.push(el, readonly ? null : h('p', { class: 'mt-1 text-xs text-gray-600 dark:text-gray-400' }, 'Ctrl/Cmd + Enter evaluates; Ctrl + Space completes the cells it may read; Shift + Alt + F formats.'));
      }
      parts.push(reason, out, prov);
      const el = h('article', { id: `cell-${c.id}`, class: `${CARD} p-4 sm:p-5`, 'data-cell': c.id, 'data-kind': c.kind }, ...parts);
      cellViews.set(c.id, { badge, origin, reason, out, prov, card: el, editors });
      return el;
    };

    const shown = new Map<string, unknown>();
    const redraw = (id: string, force: boolean) => {
      const v = cellViews.get(id);
      if (!v) return;
      const st: CellState = s.states.get(id) ?? { status: 'not_evaluated' };
      v.card.dataset.status = st.status;
      v.badge.className = `${PILL} ${BADGE[st.status]}`;
      v.badge.textContent = STATUS_WORDS[st.status];
      const waits = st.status === 'running' || (!st.result && ['ready', 'not_evaluated'].includes(st.status));
      v.origin.textContent = waits && LAB[lab].cell ? LAB[lab].cell
        : st.result && st.origin ? `${st.origin === 'cache' ? 'cached' : 'computed'} · ${st.result.ran.ms} ms` : '';
      // a result for another fingerprint is labelled whatever the state (blocked, running, cancelled)
      const old = !!st.result && st.result.fp !== s.fps.get(id);
      const why = st.status === 'stale' || (old && st.status !== 'failed') ? alert('warn', `${st.status === 'stale' ? 'Stale' : `${STATUS_WORDS[st.status]}, with a stale result`}: the result below is for an earlier definition or input. It is not evidence until evaluated again.${st.reason && st.status !== 'stale' ? ` (${st.reason})` : ''}`)
        : st.status === 'failed' && st.error ? alert('error', h('strong', {}, `${st.error.reason}: `), st.error.message)
          : (st.status === 'blocked' || st.status === 'cancelled') && st.reason ? alert(st.status === 'blocked' ? 'warn' : 'info', `${STATUS_WORDS[st.status]}: ${st.reason}`)
            : null;
      v.reason.replaceChildren(...(why ? [why] : []));
      const r = st.result;
      if (force || shown.get(id) !== r) {
        shown.set(id, r);
        v.out.replaceChildren(...(r ? [renderResult(r, theme)] : []));
        const c = s.g.nodes.get(id);
        const row = (k: string, val: unknown) => (val === undefined || val === null || val === '' ? null : h('div', { class: 'flex gap-2' }, h('dt', { class: 'w-32 shrink-0 font-medium' }, k), h('dd', { class: 'font-mono break-all' }, String(val))));
        const origin = c?.cell.capability ? s.card(c.cell.capability)?.cell.origin : undefined;
        v.prov.replaceChildren(h('summary', { class: 'cursor-pointer' }, 'Provenance'), h('dl', { class: 'mt-2 space-y-1' },
          row('fingerprint', s.fps.get(id)),
          row('reads', c?.deps.join(', ')),
          row('capability', r?.ran.capability ? `${r.ran.capability} v${r.ran.version}` : undefined),
          row('implemented by', origin ? (origin.kind === 'rhai' ? `algorithms/${origin.package}/algorithm.rhai` : `Rust, algoglyph-kernels ${origin.version ?? ''}`) : undefined),
          row('contract', r?.ran.contract_digest),
          row('source', r?.ran.origin_digest),
          row('input', r?.ran.input_digest),
          row('output', r?.output_digest),
          row('own check', r ? (r.check === null ? undefined : r.check ? 'holds' : 'fails') : undefined),
          row('lab', r?.ran.lab),
          row('ran', r ? `${r.ran.at}, ${r.ran.ms} ms, ${st.origin === 'cache' ? 'read from this browser\'s cache' : 'computed in this tab'}` : undefined)));
      }
    };
    const summarize = () => {
      const e = s.evidence().summary;
      status.textContent = `${e.evaluated} of ${e.cells} cells evaluated (${e.computed} computed, ${e.cached} cached)`
        + `${e.stale ? `, ${e.stale} stale` : ''}${e.failed ? `, ${e.failed} failed` : ''}${e.blocked ? `, ${e.blocked} blocked` : ''}`
        + `; assertions ${e.assertions_passed} hold, ${e.assertions_failed} fail.`;
    };
    const redrawAll = (force: boolean) => {
      for (const id of cellViews.keys()) redraw(id, force);
      summarize();
    };
    s.on((id) => {
      if (closed) return;
      if (id) {
        redraw(id, false);
        summarize();
      } else {
        showLock();
        redrawAll(false);
      }
    });

    const d0 = doc();
    body.replaceChildren(
      h('div', { class: 'flex flex-wrap items-center gap-2 mb-2' },
        h('span', { class: `${PILL} ${d0.kind === 'runbook' ? BADGE.blocked : BADGE.ready}` }, d0.kind === 'runbook' ? 'Runbook' : 'Livebook'),
        h('code', { class: 'text-xs text-gray-600 dark:text-gray-400' }, `lab ${LAB_DIGEST.slice(7, 19)}`), labBadge),
      h('h1', { id: 'book-title', class: 'mb-3 text-2xl font-bold text-gray-900 sm:text-3xl dark:text-white' }, d0.title),
      labNote, banners, lockNote, draftNote, tools, flowBox, shareBox, sourceBox, reportBox, status,
      h('div', { class: 'flex gap-8 mt-4' }, outline, h('div', { class: 'flex-1 min-w-0 space-y-6' }, prose(d0.intro), sectionsBox)),
    );
    trustBanner();
    showLock();
    showLab();
    mountCells();
    onLab = () => { showLab(); redrawAll(false); };
    const target = new URLSearchParams(opts.query).get('section');
    if (target) requestAnimationFrame(() => document.getElementById(`sec-${target}`)?.scrollIntoView());
    const onTheme = () => { theme = opts.theme(); redrawAll(true); void renderDiagrams(body); };
    document.addEventListener('dark-mode', onTheme);
    offTheme = () => document.removeEventListener('dark-mode', onTheme);
  }

  function mountAgain() {
    // the reader left while the draft was being dropped: the host belongs to another page now
    if (closed) return;
    page.unmount();
    page = mountDoc(host, opts);
  }
  let page: BookPage = {
    unmount() {
      closed = true;
      offTheme();
      session?.close();
      session = null;
      spare?.close();
      assistant?.close();
      host.replaceChildren();
    },
  };
  return { unmount: () => page.unmount() };
}

/** What the lab read of a package: what it declares, or the refusal an install would give. */
export function packagePreview(env: Envelope<unknown>): HTMLElement {
  if (!env.ok) return alert('error', h('strong', {}, `${env.error.reason}: `), env.error.message);
  const { descriptor: d, cell } = env.result as { descriptor: { id: string; title: string; summary: string; contract_version: number }; cell: CapabilityCard['cell'] };
  const row = (k: string, v: string) => h('div', { class: 'flex flex-col gap-1 sm:flex-row sm:gap-2' }, h('dt', { class: 'w-32 shrink-0 font-medium text-gray-900 dark:text-white' }, k), h('dd', { class: 'min-w-0 break-words' }, v));
  return h('div', { class: 'p-4 text-sm text-gray-700 rounded-lg bg-gray-50 dark:bg-gray-700 dark:text-gray-300', 'data-preview-id': d.id },
    h('p', { class: 'mb-1 font-semibold text-gray-900 dark:text-white' }, d.title), h('p', { class: 'mb-3' }, d.summary),
    h('dl', { class: 'space-y-1' },
      row('installs as', `${d.id}, version ${d.contract_version}`),
      row('parameters', cell.params.map((p) => `${p.path} = ${JSON.stringify(p.default)}`).join(', ') || 'none'),
      row('views', cell.views.map((v) => v.kind).join(', ') || 'none'),
      row('own check', cell.origin.check ? 'yes' : 'no'),
      row('contract', cell.contract_digest), row('source', cell.origin.digest ?? '')));
}

export function mountBook(host: HTMLElement, opts: BookOptions): BookPage {
  return opts.key ? mountDoc(host, opts) : mountIndex(host, opts);
}
