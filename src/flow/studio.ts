// The flow studio (RFC §8, §9; docs/design/flow/README.md): a full-viewport projection of the
// store, never its owner. A top bar (workflow, undo, share, run), a block library derived from
// the node registry, a canvas of typed cards over one SVG cable layer with a minimap, an inspector
// whose fields are the selected node's parameter schema, and a dock with the run's results and
// the runtime's log. Every gesture becomes an intent the store validates — a connection, a field,
// a dragged point. Ports are buttons, so a connection can be made with the keyboard (focus an
// output, Enter, focus an input, Enter) or from the inspector's per-input menus, which list only
// what canConnect accepts. Text a reader supplies is only ever set as textContent or a value,
// never parsed as markup. Below 1024 px the library and the inspector are drawers.
import { Dropdown, Tabs } from 'flowbite';
import { entry } from '../core/catalogue';
import type { Chart, Theme } from '../core/plate';
import { GROUNDS, palette, ramp } from '../core/palette';
import { sha256Hex, utf8Length } from '../core/data';
import {
  canConnect, check, edgeKey, parseGraph, serialiseGraph,
  type Edge, type GraphDoc, type NodeInstance,
} from './graph';
import { BUILD } from './build';
import { decodeLink, encodeLink, URL_BUDGET, type LinkResult } from './link';
import { assess } from './repro';
import { defOf, type AnyNodeDef, type Category, type PortDecl } from './node';
import { trust, type FunctionState } from './function';
import type { Draft, FunctionPanel } from './function-panel';
import { coverage, tally, type Level } from './derive';
import { ADAPTERS, DECLARED, inferSchema, POINT_BOX, REGISTRY, seriesCsv, type PointSet, type Schema } from './nodes';
import { cardHeight, HEAD_H, layout, NODE_W, PORT_H, PRESETS, instance } from './presets';
import { Runtime, type Execution, type NodeTrace } from './runtime';
import { FlowStore, type Commit, type Intent, type Origin } from './store';
import {
  docSummary, entryOf, fields, glyphOf, library, linkQuery, minimapBox, ports, runLines, signature, subtitle, timeline,
  typeSystem, type Field, type Glyph, type LibraryItem, type LogLine,
} from './studio-model';
import { show, type PointsValue, type PortType, type RecordValue, type SeriesValue, type Value } from './types';
import { BTN, BTN_PRIMARY, fmt, h, LABEL, rgb, s } from '../core/dom';
import { codeBlock } from '../ui/shell';

const reg = REGISTRY;
const HEAD = HEAD_H;
const ROW = PORT_H;
/** The smallest zoom Fit chooses: port rows stay 24 px apart (WCAG 2.5.8 target size). */
const MIN_FIT = 24 / PORT_H + 0.01;
const chartModule = () => import('../core/charts');
/** The code editor, loaded with the first function block opened. */
const codeModule = () => import('./function-panel');
const titleOf = (id: string) => entry(id)?.title;

// ---- the studio's look: Flowbite Pro class lists on the theme's studio tokens (src/styles/app.css)
const PANEL = 'bg-white border-gray-200 dark:bg-studio-panel dark:border-studio-line';
const IBTN = 'inline-flex items-center justify-center shrink-0 w-9 h-9 text-gray-600 rounded-lg hover:text-gray-900 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-40 disabled:pointer-events-none dark:text-gray-300 dark:hover:text-white dark:hover:bg-studio-raised';
const SBTN = 'inline-flex items-center justify-center shrink-0 w-8 h-8 text-gray-600 rounded-md hover:text-gray-900 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-violet-500 dark:text-gray-300 dark:hover:text-white dark:hover:bg-studio-raised';
const RUN = 'inline-flex items-center justify-center gap-1.5 shrink-0 h-9 px-3 text-sm font-semibold rounded-lg text-white bg-cyan-700 hover:bg-cyan-800 focus:outline-none focus:ring-4 focus:ring-cyan-300 dark:text-studio-ground dark:bg-cyan-400 dark:hover:bg-cyan-300 dark:focus:ring-cyan-800';
const GHOST = 'inline-flex items-center justify-center gap-1.5 shrink-0 h-9 px-3 text-sm font-medium rounded-lg border border-gray-300 text-gray-900 bg-white hover:bg-gray-100 focus:outline-none focus:ring-4 focus:ring-gray-100 disabled:opacity-40 dark:bg-transparent dark:text-gray-100 dark:border-studio-line dark:hover:bg-studio-raised dark:focus:ring-studio-line';
const SINPUT = 'block w-full p-2 text-sm text-gray-900 bg-gray-50 border border-gray-300 rounded-lg focus:ring-violet-500 focus:border-violet-500 dark:bg-studio-ground dark:border-studio-line dark:text-white dark:placeholder-gray-400 dark:focus:ring-violet-500 dark:focus:border-violet-500';
const MUTED = 'text-gray-600 dark:text-gray-400';
const H2 = 'text-sm font-semibold text-gray-900 dark:text-white';
const TAB_ON = 'text-violet-700 border-violet-600 dark:text-violet-300 dark:border-violet-400';
const TAB_OFF = 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:border-studio-line';
const TAB = 'inline-block px-3 py-2 text-sm font-medium border-b-2 rounded-t-lg focus:outline-none focus:ring-2 focus:ring-violet-500';
const SELECTED = 'border-violet-500 ring-2 ring-violet-500/60';
const UNSELECTED = 'border-gray-300 dark:border-studio-line';

const BADGE: Record<NodeTrace['status'] | 'idle', string> = {
  done: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
  waiting: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
  blocked: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
  error: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
  idle: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
};
const CAT: Record<Category, string> = { provider: 'Source', processor: 'Processor', sink: 'View' };
/** Badges of the provenance levels (RFC §5); the level is always written out, never colour alone. */
const LEVEL: Record<Level, string> = {
  declared: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300',
  derived: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
  inferred: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
};
const LEVEL_TEXT: Record<Level, string> = {
  declared: 'a node written for it names it',
  derived: 'an engine adapter runs it from the catalogue',
  inferred: 'not runnable yet: the reason, read from the code',
};
/** Cable dash by kind of value, so a cable's type does not rest on colour alone. */
const DASH: Record<PortType['kind'], string> = { series: '', points: '6 4', table: '2 4', record: '10 3 2 3', scalar: '1 5' };
/** Cable and port colour by kind of value; the dash and the port's shape say the same. */
const STROKE: Record<PortType['kind'], string> = {
  series: 'stroke-cyan-600 dark:stroke-cyan-400', points: 'stroke-violet-600 dark:stroke-violet-400',
  table: 'stroke-amber-600 dark:stroke-amber-400', record: 'stroke-emerald-600 dark:stroke-emerald-400',
  scalar: 'stroke-rose-600 dark:stroke-rose-400',
};
const DOT: Record<PortType['kind'], string> = {
  series: 'rounded-full border-cyan-600 dark:border-cyan-400', points: 'rotate-45 border-violet-600 dark:border-violet-400',
  table: 'border-amber-600 dark:border-amber-400', record: 'rounded-sm border-emerald-600 dark:border-emerald-400',
  scalar: 'rounded-full border-rose-600 dark:border-rose-400',
};
const LOG_DOT: Record<LogLine['level'], string> = {
  ok: 'bg-green-500', reused: 'bg-cyan-500', wait: 'bg-yellow-400', error: 'bg-red-500', info: 'bg-violet-400',
};
const LOG_WORD: Record<LogLine['level'], string> = { ok: 'ok', reused: 'reused', wait: 'waits', error: 'error', info: 'info' };

// ---- icons: outline glyphs on a 24 grid, drawn as paths (aria-hidden; every control is labelled)
const PATHS = {
  home: 'M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5',
  flow: 'M4 5h6v5H4zM14 14h6v5h-6zM10 7.5h2.5a1.5 1.5 0 0 1 1.5 1.5v6.5',
  workflow: 'M4 7h9M4 12h13M4 17h7M16 4l4 3-4 3',
  mcp: 'M9 3v5m6-5v5M7 8h10v3a5 5 0 0 1-10 0zM12 16v5',
  library: 'M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v6H4zM14 15h6v6h-6z',
  inspector: 'M4 7h10m4 0h2M4 17h4m4 0h8M14 5v4M8 15v4',
  undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  redo: 'm15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  play: 'M7 4.5v15l12-7.5z',
  stop: 'M6.5 6.5h11v11h-11z',
  share: 'M12 15V4m0 0L8 8m4-4 4 4M5 13v6h14v-6',
  close: 'M6 6l12 12M18 6 6 18',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zm9 2-4-4',
  fit: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  layout: 'M4 5h6v14H4zm10 0h6v5h-6zm0 9h6v5h-6z',
  chevron: 'm9 6 6 6-6 6',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  download: 'M12 4v11m0 0-4-4m4 4 4-4M5 19h14',
  upload: 'M12 16V5m0 0-4 4m4-4 4 4M5 19h14',
  dock: 'M4 5h16v14H4zm0 9h16',
  trash: 'M5 7h14m-9 0V5h4v2M7 7l1 12h8l1-12',
  theme: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
  series: 'M3 14c2-6 4-6 6 0s4 6 6 0 4-6 6 0',
  points: 'M6 17h.01M9.5 10h.01M14 14h.01M18 7h.01',
  table: 'M4 5h16v14H4zm0 5h16M4 15h16M10 5v14',
  record: 'M5 7h.01M9 7h10M5 12h.01M9 12h10M5 17h.01M9 17h10',
  scalar: 'M9 7l3-2v14m-3 0h6',
  chart: 'M4 4v16h16M7 15l4-4 3 3 5-6',
  scatter: 'M4 4v16h16M8 15h.01M11 9h.01M15 12h.01M18 7h.01',
  readout: 'M5 4h14v16H5zm3 4h8m-8 4h8m-8 4h5',
  export: 'M12 4v11m0 0-4-4m4 4 4-4M5 19h14',
  node: 'M5 5h14v14H5z',
  star: 'm12 4 2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z',
  starred: 'm12 4 2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z',
} as const;
type IconName = keyof typeof PATHS;
const FILLED = new Set<IconName>(['play', 'stop', 'starred']);
const DOTTED = new Set<IconName>(['points', 'scatter']);

function icon(name: IconName, cls = 'w-4 h-4'): Node {
  const svg = s('svg', {
    viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': DOTTED.has(name) ? 2.6 : 1.8,
    'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false', class: cls,
  });
  svg.append(s('path', { d: PATHS[name], ...(FILLED.has(name) ? { fill: 'currentColor' } : {}) }));
  return svg as unknown as Node;
}
/** Every glyph a tile can carry has its icon: the record is exhaustive over the derived glyphs. */
const GLYPH: Record<Glyph, IconName> = {
  series: 'series', points: 'points', table: 'table', record: 'record', scalar: 'scalar',
  chart: 'chart', scatter: 'scatter', readout: 'readout', export: 'export', node: 'node',
};
const tile = (g: Glyph, size = 'w-8 h-8') => h('span', {
  class: `${size} inline-flex items-center justify-center shrink-0 rounded-md border border-gray-200 bg-gray-50 text-cyan-700 dark:border-studio-line dark:bg-studio-ground dark:text-cyan-300`,
}, icon(GLYPH[g]));

/** The studio's neighbouring screens, linked from the rail; each is a route of the site. */
const SCREENS: { href: string; label: string; icon: IconName; current?: boolean }[] = [
  { href: '#/', label: 'Collection', icon: 'home' },
  { href: '#/flow', label: 'Flow Manager', icon: 'flow', current: true },
  { href: '#/workflow', label: 'From intent to result', icon: 'workflow' },
  { href: '#/mcp', label: 'MCP routes', icon: 'mcp' },
];

export interface StudioOptions {
  /** The route's query (a link of either version, src/flow/link.ts, or `preset=<id>`), read once at mount. */
  query: string;
  theme(): Theme;
  /** Writes the canonical link of the current graph (the address bar), without navigating. */
  writeLink(query: string): void;
  /** Switches the site's theme (the site's own toggle is out of sight while the studio is open). */
  toggleTheme?(): void;
  /** The reader's favourite blocks (node types), kept by the page (src/main.ts), never by the flow. */
  favorites?: { read(): string[]; write(types: string[]): void };
  /** Digests of function blocks' code the reader wrote or allowed, kept by the page. */
  allowed?: { read(): string[]; add(key: string, instead?: string): void };
}

export interface Studio { unmount(): void }

interface Side { text: string; digest: string; name: string }
type PaneName = 'library' | 'inspector';
interface TabsLike { getActiveTab(): { id: string; triggerEl: HTMLElement }; show(id: string): void }

export function mountStudio(host: HTMLElement, opt: StudioOptions): Studio {
  const q = new URLSearchParams(opt.query);
  let initial: GraphDoc = PRESETS[0].build(reg);
  let notice = '';
  // why the link was refused; while it is set nothing has run and the address bar is the reader's
  let refusal = '';
  /** What the opened link claims about a recorded run, judged once this tab has run the graph. */
  let claim: Extract<LinkResult, { ok: true }> | null = null;
  let docName = '';
  if (q.has('g')) {
    // either link version (src/flow/link.ts); a refused link is said, never opened as something else
    const r = decodeLink(opt.query, reg);
    if (r.ok) {
      initial = r.doc;
      docName = 'Linked graph';
      if (r.reference) claim = r;
      const said: string[] = [];
      if (r.defaulted.length) said.push(`The link does not name ${r.defaulted.join(', ')}: this build's defaults apply there.`);
      if (r.ignored.length) {
        const shown = r.ignored.slice(0, 5).map((k) => (k.length > 40 ? `${k.slice(0, 40)}…` : k)).join(', ');
        const more = r.ignored.length > 5 ? ` and ${r.ignored.length - 5} more` : '';
        said.push(`This build does not read ${shown}${more} of the link: nothing was applied from ${r.ignored.length === 1 ? 'it' : 'them'}. An override is written set.<node>.<parameter>=<value>.`);
      }
      notice = said.join(' ');
    } else refusal = r.errors[0];
  } else {
    const p = PRESETS.find((x) => x.id === q.get('preset'));
    if (p) initial = p.build(reg);
  }
  trust(...(opt.allowed?.read() ?? []));
  const store = new FlowStore(reg, initial);
  // a reader's attached text: this tab's memory only, never in the document, a link or storage
  const sides = new Map<string, Side>();
  const runtime = new Runtime(reg, (id) => sides.get(id));
  let exec: Execution | null = null;
  let runMs = 0;
  let selected: string | null = null;
  let armed: { node: string; port: string } | null = null;
  let zoom = 1;
  let disposed = false;
  let proposal: Record<string, Schema> = {};
  let inspectorTab = 'params';
  /** The open Code tab and the node it edits. */
  let code: { node: string; panel: FunctionPanel } | null = null;
  /** Text left unfinished in a function block's editor, by node: another selection does not lose it. */
  const drafts = new Map<string, Draft>();
  /** Rebuilds the inspector's other tabs, so a contract that changes under the editor leaves it be. */
  let refill: (() => void) | null = null;
  const collapsed = new Set<Category>();
  let favorites = (opt.favorites?.read() ?? []).filter((t) => reg.has(t));
  const wide = window.matchMedia('(min-width: 1024px)');

  // ---- top bar ---------------------------------------------------------------------------------
  const status = h('p', { role: 'status', 'aria-live': 'polite', class: `flex-1 min-w-48 break-words ${MUTED}`, 'data-flow-status': true });
  const runInfo = h('span', { class: `ms-auto shrink-0 font-mono ${MUTED}`, 'data-flow-run': true });
  const undoBtn = h('button', { type: 'button', class: IBTN, 'aria-label': 'Undo', title: 'Undo (⌘Z)', 'data-flow-undo': true, onclick: () => announce(store.undo()) }, icon('undo'));
  const redoBtn = h('button', { type: 'button', class: IBTN, 'aria-label': 'Redo', title: 'Redo (⇧⌘Z)', 'data-flow-redo': true, onclick: () => announce(store.redo()) }, icon('redo'));
  const presetSel = h('select', { id: 'flow-preset', class: `${SINPUT} flex-1 min-w-0 w-auto lg:flex-none lg:max-w-[16rem] py-1.5`, onchange: () => loadPreset(presetSel.value) },
    ...PRESETS.map((p) => h('option', { value: p.id }, p.title)));
  const importInput = h('input', { type: 'file', accept: '.json,application/json', class: 'sr-only', id: 'flow-import', tabindex: -1, 'aria-label': 'Import a graph as JSON', onchange: () => void importFile() });
  const runBtn = h('button', { type: 'button', class: RUN, 'data-flow-run-all': true, title: 'Run every node again', onclick: () => runAll() },
    icon('play', 'w-3.5 h-3.5'), h('span', {}, 'Run'));
  const stopBtn = h('button', { type: 'button', class: `${GHOST} px-2.5`, 'aria-label': 'Stop the run', title: 'Stop the run in flight', 'data-flow-stop': true, disabled: true, onclick: () => stopRun() },
    icon('stop', 'w-3.5 h-3.5'));
  const paneToggle = (name: PaneName, label: string, ic: IconName) => h('button', {
    type: 'button', class: IBTN, 'aria-label': label, title: label, 'aria-controls': `flow-${name}`,
    'data-flow-pane-toggle': name, onclick: () => togglePane(name),
  }, icon(ic));
  const libToggle = paneToggle('library', 'Block library', 'library');
  const inspToggle = paneToggle('inspector', 'Inspector', 'inspector');

  // Restore: a pasted link decoded by the link's own decoder, previewed, opened only on request
  const restoreUrl = h('input', { id: 'flow-restore-url', type: 'url', class: `${SINPUT} font-mono text-xs`, placeholder: '…#/flow?g=ag2…', autocomplete: 'off' });
  const restorePreview = h('div', { class: 'space-y-2', 'data-flow-restore-preview': true });
  // the Share menu (a Flowbite dropdown): the link, copied whole or refused; the document as JSON
  const shareUrl = h('input', { id: 'flow-share-url', type: 'text', readonly: true, class: `${SINPUT} font-mono text-xs`, 'aria-label': 'The link of this graph' });
  const shareMenu = h('div', {
    id: 'flow-share-menu', class: `hidden z-50 w-80 max-w-[calc(100vw-1rem)] p-3 space-y-3 rounded-lg border shadow-lg ${PANEL}`, 'data-flow-share-menu': true,
  },
  h('p', { class: H2 }, 'Share workflow'),
  h('div', { class: 'flex gap-2' }, shareUrl,
    h('button', { type: 'button', class: RUN, 'data-flow-copy-link': true, onclick: () => void copyLink() }, icon('link'), h('span', { class: 'whitespace-nowrap' }, 'Copy link'))),
  h('p', { class: `text-xs ${MUTED}` }, 'The link carries the graph, its parameters and its seed; a table you attached stays in this tab.'),
  h('div', { class: 'flex flex-wrap gap-2' },
    h('button', { type: 'button', class: GHOST, 'data-flow-export': true, onclick: () => exportJson() }, icon('download'), h('span', {}, 'Export JSON')),
    h('label', { for: 'flow-import', class: `${GHOST} cursor-pointer`, 'data-flow-import': true }, icon('upload'), h('span', {}, 'Import JSON'))),
  h('div', { class: 'pt-3 space-y-2 border-t border-gray-200 dark:border-studio-line' },
    h('p', { class: H2 }, 'Restore a workflow'),
    h('label', { for: 'flow-restore-url', class: `block text-xs ${MUTED}` }, 'Paste a link; it is checked and previewed before it opens.'),
    h('div', { class: 'flex gap-2' }, restoreUrl,
      h('button', { type: 'button', class: GHOST, 'data-flow-restore-load': true, onclick: () => previewRestore() }, h('span', {}, 'Load'))),
    restorePreview));
  const shareBtn = h('button', { type: 'button', class: GHOST, 'aria-label': 'Share', 'aria-haspopup': 'true', 'data-flow-share': true },
    icon('share'), h('span', { class: 'hidden md:inline' }, 'Share'));

  // narrow: the brand, the title and Run on the first row, the workflow and its tools on the second
  const tools = h('div', { class: 'flex items-center order-last w-full gap-2 lg:order-none lg:w-auto lg:flex-1' },
    h('span', { class: 'hidden h-6 border-l lg:block border-gray-200 dark:border-studio-line', 'aria-hidden': 'true' }),
    h('label', { for: 'flow-preset', class: 'sr-only' }, 'Workflow'), presetSel,
    undoBtn, redoBtn,
    h('span', { class: 'flex-1 hidden lg:block' }),
    libToggle, inspToggle,
    h('button', { type: 'button', class: IBTN, 'aria-label': 'Switch the theme', title: 'Light or dark (T)', 'data-flow-theme': true, onclick: () => opt.toggleTheme?.() }, icon('theme')),
    shareBtn);
  const topbar = h('header', { class: `relative flex flex-wrap items-center gap-x-2 gap-y-1.5 px-2 py-1.5 border-b ${PANEL}`, 'data-flow-topbar': true },
    h('a', { href: '#/', class: `${IBTN} text-primary-600 dark:text-primary-400`, 'aria-label': 'algoglyph collection', title: 'The collection' }, logo()),
    h('nav', { 'aria-label': 'Breadcrumb', class: 'flex-1 min-w-0 lg:flex-none' },
      h('ol', { class: 'flex items-center gap-1.5 text-sm whitespace-nowrap' },
        h('li', { class: 'hidden md:block' }, h('a', { href: '#/', class: `${MUTED} hover:text-gray-900 dark:hover:text-white` }, 'algoglyph')),
        h('li', { class: `hidden md:block ${MUTED}`, 'aria-hidden': 'true' }, '/'),
        h('li', { class: 'hidden md:block' }, h('span', { class: MUTED }, 'Flow')),
        h('li', { class: `hidden md:block ${MUTED}`, 'aria-hidden': 'true' }, '/'),
        h('li', { class: 'min-w-0' }, h('h1', { id: 'flow-title', class: 'text-sm font-semibold truncate text-gray-900 dark:text-white' }, 'Flow Manager')))),
    tools, shareMenu, importInput,
    runBtn, stopBtn,
    h('button', { type: 'button', class: IBTN, 'aria-label': 'Leave the studio', title: 'Leave the studio (Esc)', 'data-flow-leave': true, onclick: () => leave() }, icon('close')));

  // ---- the block library ---------------------------------------------------------------------------
  const search = h('input', {
    type: 'search', id: 'flow-search', class: `${SINPUT} ps-9 pe-12`, placeholder: 'Search blocks', autocomplete: 'off',
    oninput: () => { renderPalette(); renderTypes(); },
  });
  const paletteList = h('div', { class: 'space-y-3', 'data-flow-library': true });
  // the Types tab (ref-06): the kinds a port carries, and the blocks that make and take each
  const typesList = h('div', { class: 'space-y-2', 'data-flow-types': true });
  const blocksTab = h('button', { type: 'button', role: 'tab', id: 'flow-lib-blocks-tab', 'aria-controls': 'flow-lib-blocks', class: TAB, 'data-flow-tab': 'blocks' }, 'Blocks');
  const typesTab = h('button', { type: 'button', role: 'tab', id: 'flow-lib-types-tab', 'aria-controls': 'flow-lib-types', class: TAB, 'data-flow-tab': 'types' }, 'Types');
  const libTablist = h('div', { role: 'tablist', 'aria-label': 'Library', class: 'flex gap-1 px-3 border-b border-gray-200 dark:border-studio-line', 'data-flow-library-tabs': true }, blocksTab, typesTab);
  const libCount = h('span', { class: `text-xs ${MUTED}`, 'data-flow-library-count': true });
  const coverageCard = coveragePanel();
  const libraryPane = h('aside', { id: 'flow-library', 'aria-labelledby': 'flow-library-title', 'data-flow-pane': 'library', class: paneClass('left') },
    h('div', { class: 'flex items-center gap-2 px-3 pt-3' },
      icon('library', 'w-4 h-4 text-cyan-700 dark:text-cyan-300'),
      h('h2', { id: 'flow-library-title', class: `${H2} flex-1` }, 'Block Library'), libCount,
      h('button', { type: 'button', class: `${SBTN} lg:hidden`, 'aria-label': 'Close the library', onclick: () => closeDrawers() }, icon('close'))),
    h('div', { class: 'relative px-3 py-2' },
      h('label', { for: 'flow-search', class: 'sr-only' }, 'Search blocks'),
      h('span', { class: 'absolute inset-y-0 flex items-center pointer-events-none start-5 text-gray-500 dark:text-gray-400' }, icon('search')),
      search,
      h('kbd', { class: 'absolute hidden px-1.5 text-[11px] font-mono -translate-y-1/2 border rounded sm:block end-5 top-1/2 text-gray-600 border-gray-300 dark:text-gray-400 dark:border-studio-line' }, '⌘K')),
    libTablist,
    h('div', { id: 'flow-lib-blocks', role: 'tabpanel', 'aria-labelledby': 'flow-lib-blocks-tab', class: 'flex-1 min-h-0 px-2 py-3 overflow-y-auto', tabindex: 0 }, paletteList, coverageCard),
    h('div', { id: 'flow-lib-types', role: 'tabpanel', 'aria-labelledby': 'flow-lib-types-tab', class: 'hidden flex-1 min-h-0 px-2 py-3 overflow-y-auto', tabindex: 0 }, typesList));

  // ---- canvas ------------------------------------------------------------------------------------
  const edgesSvg = s('svg', { class: 'absolute inset-0 pointer-events-none', 'aria-hidden': 'true' });
  const nodeLayer = h('div', { class: 'absolute inset-0' });
  const inner = h('div', { class: 'relative origin-top-left' }, edgesSvg as unknown as Node, nodeLayer);
  const canvas = h('div', {
    class: 'flow-canvas absolute inset-0 overflow-auto touch-pan-x touch-pan-y',
    role: 'region', 'aria-label': 'Graph canvas', tabindex: 0, 'data-flow-canvas': true,
  }, inner);
  const zoomOut = h('output', { class: `w-12 text-center text-xs font-mono tabular-nums ${MUTED}`, 'data-flow-zoom': true, 'aria-label': 'Zoom' }, '100%');
  const stats = h('span', { class: `hidden sm:inline text-xs ${MUTED}`, 'data-flow-stats': true });
  const docTab = h('span', { class: 'inline-flex items-center px-2.5 py-1 text-xs font-medium rounded-md truncate max-w-[14rem] bg-gray-100 text-gray-900 dark:bg-studio-raised dark:text-white', 'data-flow-doc': true });
  const canvasHead = h('div', { class: `flex flex-wrap items-center gap-2 px-2 py-1 border-b ${PANEL}` },
    docTab, h('span', { class: `hidden sm:inline text-xs ${MUTED}` }, 'Typed DAG'), stats,
    h('span', { class: 'flex-1' }),
    h('button', { type: 'button', class: SBTN, 'aria-label': 'Auto layout', title: 'Auto layout', 'data-flow-layout': true, onclick: () => dispatch({ type: 'graph.load', doc: layout(store.graph, reg) }, 'editor') }, icon('layout')),
    h('button', { type: 'button', class: SBTN, 'aria-label': 'Zoom out', title: 'Zoom out', 'data-flow-zoom-out': true, onclick: () => setZoom(zoom / 1.25) }, icon('minus')),
    zoomOut,
    h('button', { type: 'button', class: SBTN, 'aria-label': 'Zoom in', title: 'Zoom in', 'data-flow-zoom-in': true, onclick: () => setZoom(zoom * 1.25) }, icon('plus')),
    h('button', { type: 'button', class: SBTN, 'aria-label': 'Fit', title: 'Fit the graph', 'data-flow-fit': true, onclick: () => fit() }, icon('fit')));
  const mini = s('svg', { class: 'w-full h-full', role: 'img', 'aria-label': 'Minimap' });
  const minimap = h('div', {
    class: `absolute hidden md:block bottom-3 end-3 w-44 h-28 rounded-md border shadow-sm overflow-hidden cursor-pointer ${PANEL}`,
    'data-flow-minimap': true, title: 'Minimap: click to move the view there',
  }, mini as unknown as Node);
  // a connection the type system refuses (ref-06): what was asked, what the input expects, and why
  const refusalBox = h('div', { class: 'absolute z-20 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 left-1/2 bottom-4', 'data-flow-connect-box': true });
  const canvasWrap = h('div', { class: 'relative h-[60vh] min-h-80 shrink-0 lg:h-auto lg:min-h-0 lg:flex-1 lg:shrink' }, canvas, minimap, refusalBox);

  // ---- dock: results and log -----------------------------------------------------------------------
  const resultsRow = h('div', { class: 'flex gap-3 p-3 overflow-x-auto', 'data-flow-results': true });
  const logList = h('ol', { class: 'p-2 space-y-0.5 font-mono text-xs', 'data-flow-log-events': true });
  const resultsTab = h('button', { type: 'button', role: 'tab', id: 'flow-dock-results-tab', 'aria-controls': 'flow-dock-results', class: TAB, 'data-flow-tab': 'results' }, 'Results');
  const logTab = h('button', { type: 'button', role: 'tab', id: 'flow-dock-log-tab', 'aria-controls': 'flow-dock-log', class: TAB, 'data-flow-tab': 'log' }, 'Log');
  const runTab = h('button', { type: 'button', role: 'tab', id: 'flow-dock-run-tab', 'aria-controls': 'flow-dock-run', class: TAB, 'data-flow-tab': 'run' }, 'Run');
  const runList = h('ol', { class: 'p-2 space-y-1 text-xs', 'data-flow-timeline': true });
  const runPanel = h('div', { id: 'flow-dock-run', role: 'tabpanel', 'aria-labelledby': 'flow-dock-run-tab', class: 'hidden h-full max-h-72 lg:max-h-none overflow-y-auto', tabindex: 0 }, runList);
  const resultsPanel = h('div', { id: 'flow-dock-results', role: 'tabpanel', 'aria-labelledby': 'flow-dock-results-tab', class: 'h-full overflow-y-auto' }, resultsRow);
  const logPanel = h('div', { id: 'flow-dock-log', role: 'tabpanel', 'aria-labelledby': 'flow-dock-log-tab', class: 'hidden h-full max-h-72 lg:max-h-none overflow-y-auto', tabindex: 0 }, logList);
  const dockBody = h('div', { id: 'flow-dock-body', class: 'lg:flex-1 lg:min-h-0' }, resultsPanel, runPanel, logPanel);
  const dockToggle = h('button', { type: 'button', class: SBTN, 'aria-label': 'Hide the results dock', 'aria-expanded': 'true', 'aria-controls': 'flow-dock-body', 'data-flow-dock-toggle': true, onclick: () => toggleDock() }, icon('dock'));
  const dockTablist = h('div', { role: 'tablist', 'aria-label': 'Dock', class: 'flex flex-1 gap-1', 'data-flow-dock-tabs': true }, resultsTab, runTab, logTab);
  const dock = h('section', { class: `flex flex-col border-t ${PANEL} lg:h-72 shrink-0`, 'aria-label': 'Results and log', 'data-flow-dock': true },
    h('div', { class: 'flex items-center gap-1 px-2 border-b border-gray-200 dark:border-studio-line' }, dockTablist, dockToggle),
    dockBody);

  // ---- inspector -----------------------------------------------------------------------------------
  const inspector = h('div', { class: 'flex-1 min-h-0 p-3 overflow-y-auto', 'data-flow-inspector': true });
  const inspectorPane = h('aside', { id: 'flow-inspector', 'aria-label': 'Inspector', 'data-flow-pane': 'inspector', class: paneClass('right') }, inspector);

  // ---- rail, body, status bar ----------------------------------------------------------------------
  const rail = h('nav', { 'aria-label': 'Studio screens', class: `hidden sm:flex flex-col items-center gap-1 w-12 py-2 border-r shrink-0 ${PANEL}` },
    ...SCREENS.map((sc) => h('a', {
      href: sc.href, title: sc.label, 'aria-label': sc.label, ...(sc.current ? { 'aria-current': 'page' } : {}),
      class: `${IBTN} ${sc.current ? 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300' : ''}`,
    }, icon(sc.icon, 'w-5 h-5'))));
  const backdrop = h('div', { class: 'absolute inset-0 z-20 hidden bg-gray-900/50 lg:hidden', 'aria-hidden': 'true', 'data-flow-backdrop': true, onclick: () => closeDrawers() });
  const center = h('div', { class: 'flex flex-col flex-1 min-w-0 min-h-0 overflow-y-auto lg:overflow-hidden', 'data-flow-center': true }, canvasHead, canvasWrap, dock);
  const body = h('div', { class: 'relative flex flex-1 min-h-0 overflow-hidden' }, rail, libraryPane, center, inspectorPane, backdrop);
  const statusBar = h('footer', { class: `flex flex-wrap items-center gap-x-3 px-3 py-1 min-h-7 text-xs border-t ${PANEL}` }, status, runInfo);

  // A refused link is an alert that stays until the reader dismisses it. Nothing runs and the
  // address bar keeps the link until they act: it is theirs to read, correct or send back.
  const refusedBox: HTMLElement | null = refusal ? h('div', {
    role: 'alert', 'data-flow-refused': true, 'data-refused': 'true',
    class: 'flex flex-wrap items-center gap-3 px-4 py-3 text-sm text-red-800 border-b border-red-300 bg-red-50 dark:bg-studio-panel dark:text-red-300 dark:border-red-800',
  },
  h('p', { class: 'flex-1 min-w-48 break-words' },
    `This link was refused: ${refusal}. Nothing from it was opened or run, and the address bar still holds it. The first example is on the canvas and has not run.`),
  h('button', { type: 'button', class: BTN, 'data-flow-refused-run': true, onclick: () => void execute() }, 'Run the first example'),
  h('button', { type: 'button', class: BTN, 'data-flow-refused-dismiss': true, onclick: () => refusedBox?.remove() }, 'Dismiss')) : null;

  const root = h('div', { class: 'flow-studio flex flex-col h-full min-h-0 text-gray-900 bg-gray-50 dark:text-gray-100 dark:bg-studio-ground', 'data-flow': true },
    topbar, ...(refusedBox ? [refusedBox] : []), body, statusBar);
  host.replaceChildren(root);

  const share = new Dropdown(shareMenu, shareBtn, {
    placement: 'bottom-end', onShow: () => { shareUrl.value = linkUrl(); },
  }, { id: 'flow-share-menu', override: true });
  const dockTabs = new Tabs(dockTablist, [
    { id: 'results', triggerEl: resultsTab, targetEl: resultsPanel },
    { id: 'run', triggerEl: runTab, targetEl: runPanel },
    { id: 'log', triggerEl: logTab, targetEl: logPanel },
  ], { defaultTabId: 'results', activeClasses: TAB_ON, inactiveClasses: TAB_OFF, onShow: (t) => roving(t as unknown as TabsLike) }, { id: 'flow-dock-tabs', override: true });
  arrowKeys(dockTablist, dockTabs as unknown as TabsLike);
  const libTabs = new Tabs(libTablist, [
    { id: 'blocks', triggerEl: blocksTab, targetEl: libraryPane.querySelector<HTMLElement>('#flow-lib-blocks') as HTMLElement },
    { id: 'types', triggerEl: typesTab, targetEl: libraryPane.querySelector<HTMLElement>('#flow-lib-types') as HTMLElement },
  ], { defaultTabId: 'blocks', activeClasses: TAB_ON, inactiveClasses: TAB_OFF, onShow: (t) => roving(t as unknown as TabsLike) }, { id: 'flow-library-tabs', override: true });
  arrowKeys(libTablist, libTabs as unknown as TabsLike);

  function logo(): Node {
    const svg = s('svg', { viewBox: '0 0 32 32', class: 'w-6 h-6', 'aria-hidden': 'true' });
    for (const [x, y, w, hh] of [[6, 18, 3, 8], [11, 12, 3, 14], [16, 15, 3, 11], [21, 7, 3, 19]]) {
      svg.append(s('rect', { x, y, width: w, height: hh, rx: 1, fill: 'currentColor' }));
    }
    return svg as unknown as Node;
  }

  function paneClass(side: 'left' | 'right'): string {
    const edge = side === 'left' ? 'left-0 border-r w-72 -translate-x-full' : 'right-0 border-l w-80 translate-x-full';
    return `absolute inset-y-0 z-30 flex flex-col min-h-0 max-w-[85vw] shadow-xl transition-transform invisible ${edge} ${PANEL} lg:static lg:z-auto lg:translate-x-0 lg:visible lg:shadow-none`;
  }

  // ---- panes: columns from 1024 px, drawers below ------------------------------------------------
  const panes: Record<PaneName, { el: HTMLElement; toggle: HTMLElement; wideOpen: boolean; narrowOpen: boolean }> = {
    library: { el: libraryPane, toggle: libToggle, wideOpen: true, narrowOpen: false },
    inspector: { el: inspectorPane, toggle: inspToggle, wideOpen: true, narrowOpen: false },
  };
  function applyPanes() {
    for (const [name, p] of Object.entries(panes) as [PaneName, typeof panes.library][]) {
      p.el.classList.toggle('lg:hidden', !p.wideOpen);
      p.el.classList.toggle(name === 'library' ? '-translate-x-full' : 'translate-x-full', !p.narrowOpen);
      p.el.classList.toggle('invisible', !p.narrowOpen);
      const open = wide.matches ? p.wideOpen : p.narrowOpen;
      p.toggle.setAttribute('aria-expanded', String(open));
      p.el.dataset.open = String(open);
    }
    backdrop.classList.toggle('hidden', !(panes.library.narrowOpen || panes.inspector.narrowOpen));
  }
  function togglePane(name: PaneName, force?: boolean, focus = true) {
    const p = panes[name];
    if (wide.matches) p.wideOpen = force ?? !p.wideOpen;
    else {
      const open = force ?? !p.narrowOpen;
      for (const o of Object.values(panes)) o.narrowOpen = false;
      p.narrowOpen = open;
    }
    applyPanes();
    if (focus && p.el.dataset.open === 'true' && name === 'library') requestAnimationFrame(() => search.focus());
    requestAnimationFrame(() => renderMinimap());
  }
  function closeDrawers(): boolean {
    const was = panes.library.narrowOpen || panes.inspector.narrowOpen;
    panes.library.narrowOpen = false;
    panes.inspector.narrowOpen = false;
    applyPanes();
    return was;
  }
  const onWide = () => { applyPanes(); renderMinimap(); };
  wide.addEventListener('change', onWide);

  let dockOpen = true;
  function toggleDock() {
    dockOpen = !dockOpen;
    dockBody.classList.toggle('hidden', !dockOpen);
    dock.classList.toggle('lg:h-72', dockOpen);
    dockToggle.setAttribute('aria-expanded', String(dockOpen));
    dockToggle.setAttribute('aria-label', dockOpen ? 'Hide the results dock' : 'Show the results dock');
    requestAnimationFrame(() => renderMinimap());
  }

  /** Roving focus over a Flowbite tablist: only the selected tab is in the tab order. */
  function roving(t: TabsLike) {
    const active = t.getActiveTab();
    for (const b of (active.triggerEl.parentElement as HTMLElement).querySelectorAll<HTMLElement>('[role="tab"]')) {
      b.tabIndex = b === active.triggerEl ? 0 : -1;
    }
  }
  function arrowKeys(list: HTMLElement, t: TabsLike) {
    list.addEventListener('keydown', (e) => {
      const tabs = [...list.querySelectorAll<HTMLElement>('[role="tab"]')];
      const i = tabs.indexOf(document.activeElement as HTMLElement);
      if (i < 0) return;
      const next = e.key === 'ArrowRight' ? (i + 1) % tabs.length : e.key === 'ArrowLeft' ? (i - 1 + tabs.length) % tabs.length
        : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : -1;
      if (next < 0) return;
      e.preventDefault();
      t.show(tabs[next].dataset.flowTab as string);
      tabs[next].focus();
    });
  }

  // ---- catalogue coverage (derived on each open, never stored) ---------------------------------
  function coveragePanel(): HTMLElement {
    const rows = coverage(DECLARED, ADAPTERS);
    const t = tally(rows);
    const list = h('ul', { class: 'space-y-1 text-sm', 'data-flow-coverage-list': true });
    const scroller = h('div', { class: 'mt-3 max-h-80 overflow-y-auto', tabindex: 0, role: 'region', 'aria-label': 'Entries by level' }, list);
    const filter = h('select', { id: 'flow-coverage-level', class: `${SINPUT} w-auto`, onchange: () => fill() },
      ...(['inferred', 'derived', 'declared'] as Level[]).map((l) => h('option', { value: l }, `${l[0].toUpperCase()}${l.slice(1)} (${t[l]})`)));
    function fill() {
      const level = filter.value as Level;
      list.replaceChildren(...rows.filter((r) => r.level === level).map((r) => h('li', { class: 'py-1 border-b border-gray-100 dark:border-studio-line', 'data-flow-coverage': r.level },
        h('a', { href: `#/p/${r.id}`, class: 'font-medium text-violet-700 hover:underline dark:text-violet-300' }, r.title),
        h('span', { class: `ms-2 text-xs ${MUTED}` }, `${r.engine} engine`),
        h('span', { class: 'block text-xs text-gray-700 dark:text-gray-300' }, r.node ? `${r.reason} (node ${r.node})` : r.reason),
        r.proposal ? h('span', { class: `block text-xs ${MUTED}` }, `Proposed: ${r.proposal}`) : '')));
    }
    const details = h('details', { class: 'p-3 mt-4 border rounded-lg border-gray-200 dark:border-studio-line', 'data-flow-coverage-panel': true, ontoggle: () => { if (details.open && !list.childElementCount) fill(); } },
      h('summary', { class: `cursor-pointer ${H2}` }, 'Catalogue coverage'),
      h('p', { class: 'mt-2 text-xs text-gray-700 dark:text-gray-300' },
        'Every live entry of the catalogue, at the level the flow can run it. Nodes are derived from the catalogue by one adapter per engine; an entry no adapter runs is inferred, with the reason.'),
      h('ul', { class: 'flex flex-wrap gap-2 mt-2' }, ...(['declared', 'derived', 'inferred'] as Level[]).map((l) =>
        h('li', { class: `text-xs font-medium px-2 py-0.5 rounded-sm ${LEVEL[l]}`, title: LEVEL_TEXT[l], 'data-flow-tally': l }, `${l}: ${t[l]}`))),
      h('div', { class: 'flex items-center gap-2 mt-3' }, h('label', { for: 'flow-coverage-level', class: 'text-sm font-medium text-gray-900 dark:text-white' }, 'Level'), filter),
      scroller);
    return details;
  }

  // ---- store → view ----------------------------------------------------------------------------
  function announce(r: { ok: true } | { ok: false; reason: string }, ok = '') {
    status.textContent = r.ok ? ok : `Refused: ${r.reason}`;
    status.dataset.refused = r.ok ? '' : 'true';
  }

  function dispatch(it: Intent, origin: Origin, txn?: string, ok = '') {
    const r = store.dispatch(it, { origin, txn });
    announce(r, ok);
    return r;
  }

  let linkTimer = 0;
  const unsubscribe = store.subscribe((c: Commit) => {
    undoBtn.disabled = !store.canUndo;
    redoBtn.disabled = !store.canRedo;
    const structural = !(c.intent.startsWith('node.intent') || c.intent === 'param.set');
    if (structural) renderGraph();
    else { renderEdges(); renderSubtitles(); }
    if (c.intent !== 'node.move') pushLog([{ level: 'info', text: `Change #${c.revision}: ${c.intent} from the ${c.origin}` }]);
    if (store.computeRevision === c.revision) void execute();
    // a field the reader is editing is synced in place, never rebuilt under them
    if (c.intent === 'param.set') syncInspector();
    else if (code && code.node === selected && store.graph.nodes.some((n) => n.id === selected) && refill) { refill(); code.panel.sync(); }
    else renderInspector();
    window.clearTimeout(linkTimer);
    linkTimer = window.setTimeout(() => opt.writeLink(encodeLink(store.graph, reg).query), 300);
  });

  let pending = false;
  let inFlight: Promise<void> | null = null;
  /** Run the latest revision; a run started while one is in flight supersedes it. */
  async function execute() {
    if (inFlight) { pending = true; runtime.cancel(); }
    const t0 = performance.now();
    const doc = store.graph;
    const rev = store.revision;
    stopBtn.disabled = false;
    const job = (async () => {
      const x = await runtime.run(doc);
      if (!x || disposed || doc !== store.graph) return;
      exec = x;
      runMs = performance.now() - t0;
      pushLog(runLines(x, rev, runMs));
      renderResults();
      renderTimeline(x, rev);
      judgeClaim(doc, x);
    })();
    inFlight = job;
    await job;
    if (inFlight === job) { inFlight = null; stopBtn.disabled = true; }
    if (pending && !inFlight) { pending = false; void execute(); }
  }

  /**
   * Run: every node executes again, nothing reused (the runtime forgets its cache first). A refusal
   * still in the status bar (every one is spelled "Refused: ") was about an earlier act; the run is
   * about the graph as it is now, so the status bar lets the refusal go, as an edit does.
   */
  function runAll() {
    runtime.clear();
    if (/^(?:Refused|Odmítnuto): /.test(status.textContent ?? '')) announce({ ok: true });
    pushLog([{ level: 'info', text: `Run requested: every node of revision ${store.revision} runs again` }]);
    void execute();
  }

  function stopRun() {
    if (!inFlight) return;
    pending = false;
    runtime.cancel();
    inFlight = null;
    stopBtn.disabled = true;
    pushLog([{ level: 'wait', text: 'Stopped: the run in flight was cancelled and its results dropped' }]);
    status.textContent = 'Stopped.';
  }

  /**
   * A run link's reference against the run this tab just finished (src/flow/repro.ts): said once
   * for the graph the link opened, and never again after the reader changes it.
   */
  function judgeClaim(doc: GraphDoc, x: Execution) {
    if (!claim || doc !== initial) { if (doc !== initial) claim = null; return; }
    const a = assess({
      doc, reg, execution: x, reference: claim.reference, referenceInputs: claim.inputs, defaulted: claim.defaulted, build: BUILD,
      inputs: Object.fromEntries([...sides].map(([id, v]) => [id, v.digest])),
    });
    const last = a.checks[a.checks.length - 1];
    const first = a.checks.find((c) => c.ok === false) ?? last;
    status.dataset.flowReplay = a.level === 'verified' ? 'verified' : first.ok === null ? 'pending' : 'differs';
    status.textContent = a.level === 'verified' ? `Replay verified. ${last.text}` : `Replay not verified. ${first.text}`;
    if (a.level === 'verified' || first.ok === false && !/not attached/.test(first.text)) claim = null;
  }

  // ---- the log: the runtime's own events -----------------------------------------------------------
  const LOG_CAP = 300;
  function pushLog(lines: LogLine[]) {
    const at = new Date().toLocaleTimeString('en-GB');
    for (const l of lines) {
      logList.append(h('li', { class: 'flex items-start gap-2 px-1 py-0.5 rounded hover:bg-gray-100 dark:hover:bg-studio-raised', 'data-level': l.level, ...(l.node ? { 'data-node-ref': l.node } : {}) },
        h('span', { class: `mt-1 w-2 h-2 shrink-0 rounded-full ${LOG_DOT[l.level]}`, 'aria-hidden': 'true' }),
        h('span', { class: 'sr-only' }, `${LOG_WORD[l.level]}: `),
        h('span', { class: 'flex-1 min-w-0 text-gray-800 break-words dark:text-gray-200' }, l.text),
        h('time', { class: `shrink-0 ${MUTED}` }, at)));
    }
    while (logList.childElementCount > LOG_CAP) logList.firstElementChild?.remove();
    logPanel.scrollTop = logPanel.scrollHeight;
  }

  // ---- the run timeline: each node of the last run on one axis, in the order the runtime ran them ----
  const BAR: Record<NodeTrace['status'], string> = { done: 'bg-cyan-500', waiting: 'bg-yellow-400', blocked: 'bg-gray-400', error: 'bg-red-500' };
  function renderTimeline(x: Execution, rev: number) {
    const tl = timeline(x);
    const span = tl.total || 1;
    runList.replaceChildren(
      h('li', { class: `flex justify-between ${MUTED}`, 'data-flow-timeline-total': tl.total.toFixed(3) },
        h('span', {}, `Revision ${rev}: ${tl.rows.length} node(s), one after another`), h('span', { class: 'font-mono' }, `${tl.total.toFixed(2)} ms`)),
      ...tl.rows.map((r) => {
        const at = store.graph.nodes.find((n) => n.id === r.id);
        const d = at && defOf(reg, at);
        return h('li', {
          class: 'grid items-center grid-cols-[minmax(7rem,12rem)_1fr_4.5rem] gap-2 px-1 py-0.5 rounded cursor-pointer hover:bg-gray-100 dark:hover:bg-studio-raised',
          'data-flow-timeline-row': r.id, 'data-status': r.status, 'data-start': r.start.toFixed(3), 'data-ms': r.ms.toFixed(3), ...(r.cached ? { 'data-reused': 'true' } : {}),
          onclick: () => select(r.id),
        },
        h('button', { type: 'button', class: 'min-w-0 text-left truncate text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500 rounded', 'aria-label': `Select ${r.id}` }, `${d?.title ?? r.id} (${r.id})`),
        h('span', { class: 'relative h-3 rounded bg-gray-100 dark:bg-studio-ground', 'aria-hidden': 'true' },
          h('span', {
            class: `absolute inset-y-0 rounded ${r.cached ? 'border border-cyan-500' : BAR[r.status]}`,
            style: `left:${(100 * r.start / span).toFixed(2)}%;width:${Math.max(0.8, 100 * r.ms / span).toFixed(2)}%`,
          })),
        h('span', { class: 'font-mono text-right tabular-nums text-gray-700 dark:text-gray-300', title: r.reason || undefined },
          r.cached ? 'reused' : r.status === 'done' ? `${r.ms.toFixed(2)} ms` : r.status));
      }));
  }

  // ---- library -------------------------------------------------------------------------------------
  function renderPalette() {
    const term = search.value.trim();
    const lib = library(reg, term, favorites, titleOf);
    libCount.textContent = term ? `${lib.shown} of ${lib.total}` : `${lib.total} blocks`;
    const favs = lib.favorites.length ? h('section', { 'data-flow-favorites': true },
      h('h3', { class: 'flex items-center gap-1.5 px-1 py-1 text-xs font-semibold tracking-wide text-gray-700 uppercase dark:text-gray-300' },
        icon('star', 'w-3 h-3 text-amber-500'), `Favorites (${lib.favorites.length})`),
      h('ul', { class: 'mt-1 space-y-1' }, ...lib.favorites.map((it) => h('li', {}, libraryButton(it, 'favorites'))))) : '';
    paletteList.replaceChildren(favs, ...lib.groups.map((g) => {
      if (!g.items.length) return '';
      const open = !collapsed.has(g.category) || Boolean(term);
      const listId = `flow-group-${g.category}`;
      return h('section', { 'data-flow-group': g.category },
        h('h3', {}, h('button', {
          type: 'button', class: 'flex items-center w-full gap-1.5 px-1 py-1 text-xs font-semibold tracking-wide text-gray-700 uppercase rounded hover:text-gray-900 dark:text-gray-300 dark:hover:text-white focus:outline-none focus:ring-2 focus:ring-violet-500',
          'aria-expanded': String(open), 'aria-controls': listId,
          onclick: () => { if (collapsed.has(g.category)) collapsed.delete(g.category); else collapsed.add(g.category); renderPalette(); },
        }, icon('chevron', `w-3 h-3 transition-transform ${open ? 'rotate-90' : ''}`), `${g.title} (${g.items.length})`)),
        h('ul', { id: listId, class: `mt-1 space-y-1 ${open ? '' : 'hidden'}` }, ...g.items.map((it) => h('li', {}, libraryButton(it, 'group')))));
    }), lib.shown ? '' : h('p', { class: `px-1 text-sm ${MUTED}` }, `No block matches “${term}”.`));
  }

  // The kind chosen in the Types tab: its ports are marked on the canvas until it is cleared.
  let kindSel: PortType['kind'] | null = null;
  function renderTypes() {
    const rows = typeSystem(reg, search.value);
    typesList.replaceChildren(
      h('p', { class: `px-1 text-xs ${MUTED}` }, 'Every port carries one of these kinds, and every quantity in it its unit; units are compared exactly and never converted. Choose a kind to mark its ports on the canvas.'),
      ...rows.map((r) => {
        const on = kindSel === r.kind;
        const listId = `flow-kind-${r.kind}`;
        const blocks = (title: string, types: string[], key: string) => h('div', { 'data-flow-kind-blocks': key },
          h('h4', { class: `px-1 text-xs font-semibold tracking-wide uppercase ${MUTED}` }, `${title} (${types.length})`),
          types.length ? h('ul', { class: 'mt-1 space-y-0.5' }, ...types.map((t) => {
            const d = reg.get(t) as AnyNodeDef;
            return h('li', {}, h('button', {
              type: 'button', 'data-flow-kind-add': t, onclick: () => addNode(d),
              class: 'flex items-center w-full gap-2 px-1.5 py-1 text-sm text-left rounded hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-violet-500 dark:hover:bg-studio-raised',
            }, tile(glyphOf(d), 'w-6 h-6'), h('span', { class: 'truncate' }, h('span', { class: 'sr-only' }, 'Add '), d.title)));
          })) : h('p', { class: `px-1 text-xs ${MUTED}` }, 'None.'));
        return h('section', { class: `rounded-lg border ${on ? SELECTED : UNSELECTED}`, 'data-flow-kind-row': r.kind },
          h('button', {
            type: 'button', 'data-flow-kind': r.kind, 'aria-pressed': String(on), 'aria-controls': listId,
            class: 'flex items-start w-full gap-2.5 p-2 text-left rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-500',
            onclick: () => chooseKind(on ? null : r.kind),
          }, tile(r.kind), h('span', { class: 'min-w-0' },
            h('span', { class: 'block text-sm font-medium text-gray-900 dark:text-white' }, r.title),
            h('span', { class: `block text-xs ${MUTED}` }, r.holds),
            h('span', { class: 'block mt-1 text-xs text-gray-700 dark:text-gray-300', 'data-flow-kind-count': r.kind }, `${r.makes.length} make it · ${r.takes.length} take it`))),
          h('div', { id: listId, class: `px-2 pb-2 space-y-2 ${on ? '' : 'hidden'}` }, blocks('Made by', r.makes, 'makes'), blocks('Taken by', r.takes, 'takes')));
      }));
  }

  /** Mark the ports of one kind on the canvas (null clears the marks). */
  function chooseKind(k: PortType['kind'] | null) {
    kindSel = k;
    renderTypes();
    renderGraph();
    const n = nodeLayer.querySelectorAll('[data-port][data-marked]').length;
    status.textContent = k ? `${n} ${typeSystem(reg).find((r) => r.kind === k)?.title} port(s) marked on the canvas.` : 'Port marks cleared.';
  }

  /** Star or unstar a block: the list is the reader's, written through the page, never in a link. */
  function toggleFavorite(type: string) {
    favorites = favorites.includes(type) ? favorites.filter((t) => t !== type) : [...favorites, type];
    opt.favorites?.write(favorites);
    renderPalette();
    paletteList.querySelector<HTMLElement>(`[data-flow-group] [data-flow-fav="${CSS.escape(type)}"]`)?.focus();
  }

  function libraryButton(it: LibraryItem, where: 'group' | 'favorites'): HTMLElement {
    const d = reg.get(it.type) as AnyNodeDef;
    const star = h('button', {
      type: 'button', class: `${SBTN} shrink-0 ${it.favorite ? 'text-amber-500 dark:text-amber-400' : ''}`,
      'aria-label': `${it.favorite ? 'Unstar' : 'Star'} ${it.title}`, 'aria-pressed': String(it.favorite),
      ...(where === 'group' ? { 'data-flow-fav': it.type } : {}),
      onclick: () => toggleFavorite(it.type),
    }, icon(it.favorite ? 'starred' : 'star'));
    return h('div', { class: 'flex items-start gap-1' }, h('button', {
      type: 'button', draggable: 'true', [where === 'group' ? 'data-flow-add' : 'data-flow-add-favorite']: it.type,
      class: 'flex items-start flex-1 min-w-0 gap-2.5 p-2 text-left border border-transparent rounded-lg hover:bg-gray-100 hover:border-gray-200 focus:outline-none focus:ring-2 focus:ring-violet-500 dark:hover:bg-studio-raised dark:hover:border-studio-line',
      onclick: () => addNode(d),
      ondragstart: (e: Event) => {
        const dt = (e as DragEvent).dataTransfer;
        if (!dt) return;
        dt.setData('application/x-algoglyph-node', it.type);
        dt.setData('text/plain', it.title);
        dt.effectAllowed = 'copy';
      },
    },
    tile(it.glyph),
    h('span', { class: 'min-w-0' },
      h('span', { class: 'block text-sm font-medium text-gray-900 dark:text-white' }, h('span', { class: 'sr-only' }, 'Add '), it.title),
      h('span', { class: `block text-xs line-clamp-2 ${MUTED}` }, it.summary),
      it.kernels ? h('span', { class: `mt-1 inline-block text-xs font-medium px-2 py-0.5 rounded-sm ${LEVEL.derived}`, 'data-flow-derived': it.kernels },
        `Derived from the catalogue: ${it.kernels} kernels`) : '',
      it.match ? h('span', { class: 'block mt-1 text-xs text-violet-700 dark:text-violet-300', 'data-flow-match': true }, `Runs ${it.match}`) : '')), star);
  }

  function addNode(d: AnyNodeDef, at?: [number, number]) {
    let k = 1;
    while (store.graph.nodes.some((n) => n.id === `${d.type}${k === 1 ? '' : `-${k}`}`)) k++;
    const id = `${d.type}${k === 1 ? '' : `-${k}`}`;
    const right = Math.max(24, ...store.graph.nodes.map((n) => n.at[0] + NODE_W + 72));
    const top = Math.min(...store.graph.nodes.map((n) => n.at[1]), 24);
    const pos: [number, number] = at ?? [right, top];
    const n = { ...instance(reg, id, d.type), at: pos };
    if (dispatch({ type: 'node.add', node: n }, 'editor', undefined, `${d.title} added as ${id}.`).ok) {
      if (!wide.matches) closeDrawers();
      select(id);
      if (!at) canvas.scrollTo({ left: pos[0] * zoom - 40, top: 0 });
    }
  }

  // drop a block from the library onto the canvas, where it was dropped
  canvas.addEventListener('dragover', (e) => {
    if (e.dataTransfer?.types.includes('application/x-algoglyph-node')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }
  });
  canvas.addEventListener('drop', (e) => {
    const type = e.dataTransfer?.getData('application/x-algoglyph-node');
    const d = type ? reg.get(type) : undefined;
    if (!d) return;
    e.preventDefault();
    const r = inner.getBoundingClientRect();
    const x = Math.max(0, Math.round((e.clientX - r.left) / zoom - NODE_W / 2));
    const y = Math.max(0, Math.round((e.clientY - r.top) / zoom - HEAD / 2));
    addNode(d, [x, y]);
  });

  // ---- graph -----------------------------------------------------------------------------------
  const portY = (n: NodeInstance, i: number) => n.at[1] + HEAD + i * ROW + ROW / 2;
  const outIndex = (d: AnyNodeDef, port: string) => d.outputs.findIndex((p) => p.id === port);
  const inIndex = (d: AnyNodeDef, port: string) => d.inputs.findIndex((p) => p.id === port);
  const previews = new Map<string, HTMLElement>();
  const badges = new Map<string, HTMLElement>();
  const reasons = new Map<string, HTMLElement>();
  const subtitles = new Map<string, HTMLElement>();

  function bounds(): [number, number] {
    const w = Math.max(800, ...store.graph.nodes.map((n) => n.at[0] + NODE_W + 48));
    const hgt = Math.max(480, ...store.graph.nodes.map((n) => n.at[1] + cardHeight(reg, n) + 48));
    return [w, hgt];
  }

  function setZoom(z: number) {
    zoom = Math.min(1.6, Math.max(0.4, z));
    const [w, hgt] = bounds();
    inner.style.transform = `scale(${zoom})`;
    inner.style.width = `${w}px`;
    inner.style.height = `${hgt}px`;
    // the scroll area follows the scaled size
    inner.style.marginRight = `${w * (zoom - 1)}px`;
    inner.style.marginBottom = `${hgt * (zoom - 1)}px`;
    zoomOut.textContent = `${Math.round(zoom * 100)}%`;
    renderMinimap();
  }

  function fit() {
    const [w, hgt] = bounds();
    // never so small that a port falls under WCAG 2.5.8's 24 px target; the canvas scrolls instead
    setZoom(Math.max(MIN_FIT, Math.min(canvas.clientWidth / w, canvas.clientHeight / hgt, 1)));
    canvas.scrollTo({ left: 0, top: 0 });
  }

  function typeOfOut(node: string, port: string): PortType | undefined {
    return check(store.graph, reg).types.get(node)?.[port];
  }

  function portButton(n: NodeInstance, d: AnyNodeDef, p: PortDecl, dir: 'in' | 'out', i: number): HTMLElement {
    const t = dir === 'out' ? typeOfOut(n.id, p.id) ?? p.type : p.type;
    const isArmed = armed && armed.node === n.id && armed.port === p.id && dir === 'out';
    let compat = '';
    let why = '';
    if (armed && dir === 'in') {
      const r = canConnect(store.graph, { from: armed, to: { node: n.id, port: p.id } }, reg);
      compat = r.ok ? 'ok' : 'no';
      why = r.ok ? 'compatible' : r.reason;
    }
    const label = `${dir === 'in' ? 'Input' : 'Output'} ${p.label} of ${d.title} (${n.id}), ${show(t)}${why ? `: ${why}` : ''}`;
    const marked = kindSel !== null && t.kind === kindSel;
    const ring = compat === 'ok' ? 'ring-2 ring-green-500' : compat === 'no' ? 'opacity-40' : marked ? 'ring-2 ring-cyan-400' : '';
    const dot = h('span', {
      class: `inline-block w-3 h-3 border-2 ${DOT[t.kind]} ${isArmed ? 'bg-violet-500' : 'bg-white dark:bg-studio-ground'}`,
      'aria-hidden': 'true',
    });
    return h('button', {
      type: 'button',
      class: `absolute flex items-center gap-1 h-7 text-[11px] text-gray-700 dark:text-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-violet-500 ${ring} ${dir === 'in' ? 'left-0 -translate-x-1.5 pr-2' : 'right-0 translate-x-1.5 pl-2 flex-row-reverse'}`,
      style: `top:${i * ROW}px`,
      'aria-label': label, title: `${dir}:${p.id} ${show(t)}${why ? ` — ${why}` : ''}`,
      'aria-pressed': dir === 'out' ? String(Boolean(isArmed)) : undefined,
      'data-port': `${n.id}.${p.id}`, 'data-dir': dir, 'data-compat': compat || undefined, 'data-kind': t.kind, 'data-marked': marked ? 'true' : undefined,
      onclick: (e: Event) => { e.stopPropagation(); onPort(n.id, p.id, dir); },
    }, dot, h('span', {}, p.label));
  }

  function onPort(node: string, port: string, dir: 'in' | 'out') {
    if (dir === 'out') {
      armed = armed && armed.node === node && armed.port === port ? null : { node, port };
      status.textContent = armed ? `Connecting from ${node}.${port}: choose an input, or press Escape.` : '';
      renderGraph();
      focusPort(`${node}.${port}`, 'out');
      return;
    }
    if (!armed) {
      const e = store.graph.edges.find((x) => x.to.node === node && x.to.port === port);
      status.textContent = e ? `${node}.${port} is fed by ${e.from.node}.${e.from.port}; remove it in the inspector.` : 'Choose an output first.';
      select(node);
      return;
    }
    const edge: Edge = { from: armed, to: { node, port } };
    const can = canConnect(store.graph, edge, reg);
    const r = dispatch({ type: 'edge.add', edge }, 'editor', undefined, `Connected ${edgeKey(edge)}.`);
    if (r.ok) { armed = null; refusalBox.replaceChildren(); } else showRefusal(edge, can.ok ? r.reason : can.reason);
    renderGraph();
    focusPort(`${node}.${port}`, 'in');
  }

  function showRefusal(edge: Edge, reason: string) {
    const to = store.graph.nodes.find((n) => n.id === edge.to.node);
    const want = to ? defOf(reg, to)?.inputs.find((p) => p.id === edge.to.port)?.type : undefined;
    const got = typeOfOut(edge.from.node, edge.from.port);
    refusalBox.replaceChildren(h('div', {
      role: 'alert', 'data-flow-connect-refused': edgeKey(edge),
      class: 'flex items-start gap-3 p-4 text-sm text-red-800 border border-red-300 rounded-lg shadow-lg bg-red-50 dark:bg-studio-panel dark:text-red-300 dark:border-red-800',
    },
    icon('close', 'w-5 h-5 p-0.5 text-white bg-red-600 rounded-full shrink-0'),
    h('div', { class: 'flex-1 min-w-0 break-words' },
      h('p', { class: 'font-semibold' }, 'Incompatible connection'),
      h('p', {}, `Cannot connect ${edge.from.node}.${edge.from.port} to ${edge.to.node}.${edge.to.port}.`),
      want && got ? h('p', { 'data-flow-connect-types': true }, `Expected: ${show(want)}. Got: ${show(got)}.`) : '',
      h('p', { class: 'mt-1 text-xs', 'data-flow-connect-reason': true }, reason)),
    h('button', { type: 'button', class: SBTN, 'aria-label': 'Dismiss the refused connection', onclick: () => refusalBox.replaceChildren() }, icon('close'))));
  }

  function focusPort(key: string, dir: string) {
    nodeLayer.querySelector<HTMLElement>(`[data-port="${CSS.escape(key)}"][data-dir="${dir}"]`)?.focus();
  }

  /** Select a node (null: the graph). Below 1024 px its inspector opens as a drawer. */
  function select(id: string | null) {
    selected = id;
    if (id && (wide.matches ? !panes.inspector.wideOpen : !panes.inspector.narrowOpen)) togglePane('inspector', true, false);
    renderInspector();
    highlightSelected();
  }

  function renderGraph() {
    if (disposed) return;
    const g = store.graph;
    badges.clear(); reasons.clear(); subtitles.clear();
    stats.textContent = `Nodes: ${g.nodes.length} · Edges: ${g.edges.length}`;
    nodeLayer.replaceChildren(...g.nodes.map((n) => {
      const d = defOf(reg, n) as AnyNodeDef;
      const rows = Math.max(d.inputs.length, d.outputs.length);
      const badge = h('span', { class: `shrink-0 whitespace-nowrap text-[10px] font-medium px-1.5 py-0.5 rounded ${BADGE.idle}`, 'data-flow-badge': true }, 'not run');
      const reason = h('p', { class: 'px-2.5 pb-2 text-[11px] leading-snug text-gray-700 dark:text-gray-300 break-words' });
      const sub = h('span', { class: `block text-[11px] font-mono truncate ${MUTED}` }, subtitle(d, n.params, titleOf));
      badges.set(n.id, badge); reasons.set(n.id, reason); subtitles.set(n.id, sub);
      const head = h('div', {
        class: 'flex items-center gap-2 px-2.5 h-11 border-b border-gray-200 dark:border-studio-line cursor-grab select-none',
        onpointerdown: (e: Event) => startDrag(e as PointerEvent, n.id),
      },
      tile(glyphOf(d), 'w-7 h-7'),
      h('div', { class: 'flex-1 min-w-0' },
        h('h3', { class: 'text-sm font-semibold leading-tight text-gray-900 truncate dark:text-white' },
          h('span', { class: 'sr-only' }, `${CAT[d.category]}: `), d.title),
        sub),
      badge);
      const card = h('section', {
        class: `absolute rounded-lg border shadow-sm bg-white dark:bg-studio-raised ${selected === n.id ? SELECTED : UNSELECTED}`,
        style: `left:${n.at[0]}px;top:${n.at[1]}px;width:${NODE_W}px`,
        'aria-label': `${d.title} (${n.id})`, 'data-node': n.id, ...(selected === n.id ? { 'data-selected': 'true' } : {}),
        onclick: () => select(n.id),
      },
      head,
      h('div', { class: 'relative', style: `height:${rows * ROW + 8}px` },
        ...d.inputs.map((p, i) => portButton(n, d, p, 'in', i)),
        ...d.outputs.map((p, i) => portButton(n, d, p, 'out', i))),
      reason,
      h('button', {
        type: 'button', class: 'sr-only focus:not-sr-only focus:m-2 text-xs underline',
        onclick: (e: Event) => { e.stopPropagation(); select(n.id); inspector.querySelector<HTMLElement>('h2')?.focus(); },
      }, `Inspect node ${n.id}`));
      return card;
    }));
    setZoom(zoom);
    renderEdges();
    renderDock();
    renderResults();
  }

  function highlightSelected() {
    for (const c of nodeLayer.querySelectorAll<HTMLElement>('[data-node]')) {
      const on = c.dataset.node === selected;
      for (const k of SELECTED.split(' ')) c.classList.toggle(k, on);
      for (const k of UNSELECTED.split(' ')) c.classList.toggle(k, !on);
      if (on) c.dataset.selected = 'true'; else delete c.dataset.selected;
    }
    renderMinimap();
  }

  function renderSubtitles() {
    for (const n of store.graph.nodes) {
      const el = subtitles.get(n.id);
      if (el) el.textContent = subtitle(defOf(reg, n) as AnyNodeDef, n.params, titleOf);
    }
  }

  function renderEdges() {
    const g = store.graph;
    const [w, hgt] = bounds();
    edgesSvg.setAttribute('width', String(w));
    edgesSvg.setAttribute('height', String(hgt));
    const byId = new Map(g.nodes.map((n) => [n.id, n]));
    const types = check(g, reg).types;
    edgesSvg.replaceChildren(...g.edges.map((e) => {
      const a = byId.get(e.from.node) as NodeInstance;
      const b = byId.get(e.to.node) as NodeInstance;
      const da = defOf(reg, a) as AnyNodeDef;
      const db = defOf(reg, b) as AnyNodeDef;
      const x1 = a.at[0] + NODE_W + 4; const y1 = portY(a, outIndex(da, e.from.port));
      const x2 = b.at[0] - 4; const y2 = portY(b, inIndex(db, e.to.port));
      const dx = Math.max(40, Math.abs(x2 - x1) / 2);
      const up = exec?.nodes.get(e.from.node)?.status;
      const kind = types.get(e.from.node)?.[e.from.port]?.kind ?? 'series';
      return s('path', {
        d: `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`,
        fill: 'none', 'stroke-width': 2, 'stroke-dasharray': DASH[kind],
        class: up === 'error' || up === 'blocked' ? 'stroke-red-500' : STROKE[kind],
        'data-edge': edgeKey(e),
      });
    }));
  }

  // the minimap: every card as a rectangle and the visible part of the canvas, in graph units
  function renderMinimap() {
    if (disposed || !minimap.isConnected) return;
    const nodes = store.graph.nodes.map((n) => ({ id: n.id, at: n.at, w: NODE_W, h: cardHeight(reg, n) }));
    const view = { x: canvas.scrollLeft / zoom, y: canvas.scrollTop / zoom, w: canvas.clientWidth / zoom, h: canvas.clientHeight / zoom };
    const box = minimapBox(nodes, view);
    const pad = 24;
    mini.setAttribute('viewBox', `${box.x - pad} ${box.y - pad} ${box.w + 2 * pad} ${box.h + 2 * pad}`);
    mini.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    mini.replaceChildren(
      ...nodes.map((n) => s('rect', {
        x: n.at[0], y: n.at[1], width: n.w, height: n.h, rx: 12,
        class: n.id === selected ? 'fill-violet-500' : 'fill-gray-300 dark:fill-slate-600', 'data-mini-node': n.id,
      })),
      s('rect', {
        x: view.x, y: view.y, width: view.w, height: view.h, fill: 'none', 'stroke-width': 8, rx: 8,
        class: 'stroke-cyan-600 dark:stroke-cyan-400', 'data-mini-view': 'true',
      }));
    mini.setAttribute('aria-label', `Minimap of ${nodes.length} node(s); the outlined frame is the part of the canvas in view`);
  }
  minimap.addEventListener('click', (e) => {
    const m = mini.getScreenCTM();
    if (!m) return;
    const g = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    canvas.scrollTo({ left: g.x * zoom - canvas.clientWidth / 2, top: g.y * zoom - canvas.clientHeight / 2 });
  });
  let miniRaf = 0;
  canvas.addEventListener('scroll', () => {
    if (!miniRaf) miniRaf = requestAnimationFrame(() => { miniRaf = 0; renderMinimap(); });
  });

  let drag: { id: string; dx: number; dy: number; el: HTMLElement } | null = null;
  function startDrag(e: PointerEvent, id: string) {
    const el = (e.currentTarget as HTMLElement).parentElement as HTMLElement;
    const n = store.graph.nodes.find((x) => x.id === id);
    if (!n || e.button !== 0) return;
    const r = inner.getBoundingClientRect();
    drag = { id, dx: (e.clientX - r.left) / zoom - n.at[0], dy: (e.clientY - r.top) / zoom - n.at[1], el };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      if (!drag) return;
      const rr = inner.getBoundingClientRect();
      const x = Math.max(0, Math.round((ev.clientX - rr.left) / zoom - drag.dx));
      const y = Math.max(0, Math.round((ev.clientY - rr.top) / zoom - drag.dy));
      drag.el.style.left = `${x}px`;
      drag.el.style.top = `${y}px`;
      drag.el.dataset.x = String(x); drag.el.dataset.y = String(y);
    };
    const up = () => {
      const d = drag;
      drag = null;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      if (d && d.el.dataset.x) dispatch({ type: 'node.move', id: d.id, at: [Number(d.el.dataset.x), Number(d.el.dataset.y)] }, 'editor');
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  // ---- results: badges, reasons and the renderer adapters in the dock -----------------------------
  function inputValue(node: string, port: string): Value | undefined {
    const e = store.graph.edges.find((x) => x.to.node === node && x.to.port === port);
    return e ? exec?.nodes.get(e.from.node)?.outputs[e.from.port] : undefined;
  }

  /** One card per view in the graph, in the order the graph lists them. */
  function renderDock() {
    unmaximise();
    previews.clear();
    const views = store.graph.nodes.filter((n) => defOf(reg, n)?.view);
    resultsRow.replaceChildren(...views.map((n) => {
      const d = defOf(reg, n) as AnyNodeDef;
      const pv = h('div', { class: 'mt-2' });
      previews.set(n.id, pv);
      return h('article', {
        class: `shrink-0 ${d.view === 'chart' ? 'w-80' : 'w-64'} p-3 rounded-lg border ${PANEL} dark:bg-studio-raised`,
        'aria-label': `${d.title} (${n.id})`, 'data-flow-preview': n.id,
      },
      h('header', { class: 'flex items-center gap-2' }, tile(glyphOf(d), 'w-6 h-6'),
        h('h3', { class: `${H2} flex-1 truncate` }, d.title),
        h('button', { type: 'button', class: `text-xs font-mono ${MUTED} hover:underline`, 'aria-label': `Select ${n.id} on the canvas`, onclick: () => select(n.id) }, n.id)),
      pv);
    }), views.length ? '' : h('p', { class: `p-2 text-sm ${MUTED}` }, 'This graph has no view yet: add one from Views in the library to see its result here.'));
  }

  function renderResults() {
    const total = exec ? [...exec.nodes.values()] : [];
    runInfo.textContent = exec
      ? `Revision ${store.revision} · ${total.filter((t) => !t.cached && t.status === 'done').length} ran, ${total.filter((t) => t.cached).length} reused · ${runMs.toFixed(1)} ms`
      : '';
    for (const n of store.graph.nodes) {
      const t = exec?.nodes.get(n.id);
      const badge = badges.get(n.id);
      const reason = reasons.get(n.id);
      if (badge) {
        const st = t?.status ?? 'idle';
        badge.className = `shrink-0 whitespace-nowrap text-[10px] font-medium px-1.5 py-0.5 rounded ${BADGE[st]}`;
        badge.textContent = !t ? 'not run' : t.status === 'done' ? (t.cached ? 'reused' : `ran ${t.ms.toFixed(1)} ms`) : t.status;
        badge.dataset.status = st;
      }
      if (reason) reason.textContent = t?.reason ?? '';
      const d = defOf(reg, n) as AnyNodeDef;
      const pv = previews.get(n.id);
      if (!pv || !d.view) continue;
      if (t?.status !== 'done') { pv.replaceChildren(h('p', { class: `text-xs ${MUTED}`, 'data-flow-pending': true }, t ? `${t.status}: ${t.reason}` : 'Not run yet.')); continue; }
      pv.querySelector('[data-flow-pending]')?.remove();
      if (d.view === 'chart') void drawChart(n, pv);
      else if (d.view === 'scatter') drawScatter(n, pv);
      else if (d.view === 'readout') drawReadout(n, pv);
      else if (d.view === 'export') drawExport(n, pv);
    }
    renderEdges();
    // the inspector's summary follows the run; an open node's controls are never rebuilt under the reader
    if (!selected) renderInspector();
    else {
      const t = exec?.nodes.get(selected);
      const el = inspector.querySelector<HTMLElement>('[data-flow-trace-text]');
      if (el) el.textContent = traceText(selected, t);
    }
  }

  function traceText(id: string, t: NodeTrace | undefined): string {
    return t ? `${t.status}${t.cached ? ', reused' : t.status === 'done' ? `, ${t.ms.toFixed(2)} ms` : ''}, ran ${runtime.runs.get(id) ?? 0} time(s) so far${t.reason ? `. ${t.reason}` : ''}` : 'not run';
  }

  // Full screen through the Fullscreen API. Where a browser has none for an element (Safari on an
  // iPhone) or refuses the request, the element is maximised over the studio instead, with its
  // own exit button; Escape leaves either.
  // While a result is maximised, everything else in the studio is inert: covered, so neither
  // focusable nor a target, as under a modal dialog. The result itself takes the focus order, so
  // a scrolling pane that holds it still holds something to reach by keyboard.
  let maximised: { target: HTMLElement; exit: HTMLElement; button: HTMLElement; inert: HTMLElement[]; tabbed: boolean } | null = null;
  function unmaximise(): boolean {
    if (!maximised) return false;
    const { target, exit, button, inert, tabbed } = maximised;
    maximised = null;
    for (const e of inert) e.inert = false;
    if (tabbed) target.removeAttribute('tabindex');
    delete target.dataset.flowMaximized;
    exit.remove();
    if (button.isConnected) button.focus();
    return true;
  }
  function maximise(target: HTMLElement, button: HTMLElement, label: string) {
    unmaximise();
    target.dataset.flowMaximized = 'true';
    const inert: HTMLElement[] = [];
    for (let el: HTMLElement | null = target; el && el !== root; el = el.parentElement) {
      for (const sib of el.parentElement?.children ?? []) {
        if (sib !== el && sib instanceof HTMLElement && !sib.inert) { sib.inert = true; inert.push(sib); }
      }
    }
    const exit = h('button', {
      type: 'button', class: `${GHOST} fixed top-3 right-3 z-[61] shadow-lg`, 'data-flow-unmaximize': true,
      'aria-label': `Exit full screen: ${label}`, onclick: () => unmaximise(),
    }, icon('close'), h('span', {}, 'Exit full screen'));
    root.append(exit);
    const tabbed = !target.hasAttribute('tabindex');
    if (tabbed) target.tabIndex = 0;
    maximised = { target, exit, button, inert, tabbed };
    exit.focus();
  }
  function expandButton(target: HTMLElement, label: string) {
    const button = h('button', {
      type: 'button', class: 'mt-2 text-xs font-medium text-violet-700 hover:underline dark:text-violet-300',
      'data-flow-fullscreen': label, 'aria-label': `Full screen: ${label}`,
      onclick: (e: Event) => {
        e.stopPropagation();
        if (typeof target.requestFullscreen === 'function') target.requestFullscreen().catch(() => maximise(target, button, label));
        else maximise(target, button, label);
      },
    }, 'Full screen');
    return button;
  }

  async function drawChart(n: NodeInstance, pv: HTMLElement) {
    const a = inputValue(n.id, 'a') as SeriesValue | undefined;
    const b = inputValue(n.id, 'b') as SeriesValue | undefined;
    if (!a) return;
    const pts = (sv: SeriesValue) => Array.from(sv.values, (v, i) => [sv.index.start + i * sv.index.step, v] as [number, number]);
    const c: Chart = {
      title: n.id,
      x: { label: `axis (${a.index.unit})` },
      y: { label: `value (${a.unit})`, log: n.params.logy === true },
      series: [{ name: a.label, points: pts(a) }, ...(b ? [{ name: b.label, points: pts(b) }] : [])],
    };
    let el = pv.querySelector<HTMLElement>('[data-flow-chart]');
    if (!el) {
      el = h('div', { class: 'w-full rounded h-44 bg-white dark:bg-studio-ground', 'data-flow-chart': true, role: 'img', 'aria-label': `Chart of ${a.label}` });
      pv.replaceChildren(el, expandButton(el, `chart ${n.id}`));
    }
    el.setAttribute('aria-label', `Chart of ${c.series.map((x) => x.name).join(' and ')}, ${a.values.length} values in ${a.unit} along ${a.index.unit}`);
    const { renderChart } = await chartModule();
    if (!disposed && el.isConnected) renderChart(el, c, opt.theme());
  }

  function drawReadout(n: NodeInstance, pv: HTMLElement) {
    const r = inputValue(n.id, 'in') as RecordValue | undefined;
    if (!r) return;
    pv.replaceChildren(h('div', { class: 'overflow-y-auto max-h-48', tabindex: 0, role: 'region', 'aria-label': `Readouts of ${n.id}` }, h('table', { class: 'w-full text-xs text-left text-gray-700 dark:text-gray-300', 'data-flow-readout': n.id },
      h('tbody', {}, ...r.rows.map((x) => h('tr', { class: 'border-b border-gray-100 dark:border-studio-line' },
        h('th', { scope: 'row', class: 'py-1 pr-2 font-medium text-gray-900 dark:text-white' }, x.label),
        h('td', { class: 'py-1 font-mono text-right tabular-nums', 'data-value': String(x.value) }, fmt(x.value)),
        h('td', { class: `py-1 pl-1 ${MUTED}` }, x.unit === '1' ? '' : x.unit)))))));
  }

  function drawExport(n: NodeInstance, pv: HTMLElement) {
    const v = inputValue(n.id, 'in') as SeriesValue | undefined;
    if (!v) return;
    pv.replaceChildren(h('button', {
      type: 'button', class: BTN_PRIMARY,
      onclick: (e: Event) => {
        e.stopPropagation();
        const url = URL.createObjectURL(new Blob([seriesCsv(v)], { type: 'text/csv' }));
        const a = h('a', { href: url, download: `${n.id}.csv` });
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        status.textContent = `Saved ${v.values.length} rows as ${n.id}.csv on this device.`;
      },
    }, `Save ${v.values.length} rows as CSV`));
  }

  // The scatter view: a renderer adapter that owns nothing. A drag sends move intents to the
  // node that owns the points (PointsValue.owner); the store validates them; the runtime
  // recomputes the fit; this view redraws from the new values. Arrow keys do the same.
  // hit: the radius of a point's hit circle, in screen px (12.5 makes it 25 px across)
  const SC = { w: 208, h: 180, pad: 10, hit: 12.5 };
  function drawScatter(n: NodeInstance, pv: HTMLElement) {
    const p = inputValue(n.id, 'points') as PointsValue | undefined;
    const curve = inputValue(n.id, 'curve') as PointsValue | undefined;
    if (!p) return;
    const theme = opt.theme();
    const g = GROUNDS[theme];
    const pal = palette('ember');
    const sx = (x: number) => SC.pad + ((x - POINT_BOX.x[0]) / (POINT_BOX.x[1] - POINT_BOX.x[0])) * (SC.w - 2 * SC.pad);
    const sy = (y: number) => SC.h - SC.pad - ((y - POINT_BOX.y[0]) / (POINT_BOX.y[1] - POINT_BOX.y[0])) * (SC.h - 2 * SC.pad);
    const ix = (px: number) => POINT_BOX.x[0] + ((px - SC.pad) / (SC.w - 2 * SC.pad)) * (POINT_BOX.x[1] - POINT_BOX.x[0]);
    const iy = (py: number) => POINT_BOX.y[0] + ((SC.h - SC.pad - py) / (SC.h - 2 * SC.pad)) * (POINT_BOX.y[1] - POINT_BOX.y[0]);
    let svg = pv.querySelector<SVGSVGElement>('svg[data-flow-scatter]');
    if (!svg) {
      svg = s('svg', { viewBox: `0 0 ${SC.w} ${SC.h}`, class: 'w-full rounded touch-none', 'data-flow-scatter': n.id, role: 'group' });
      const hint = h('p', { class: `mt-1 text-xs ${MUTED}` }, p.owner ? 'Drag a point, or focus it and use the arrow keys.' : 'These points are a result; only a source\'s points can be moved.');
      pv.replaceChildren(svg as unknown as Node, hint, expandButton(pv, `scatter ${n.id}`));
      attachScatter(svg, n.id, ix, iy);
    }
    svg.setAttribute('aria-label', `Scatter of ${p.xs.length} points${curve ? ` and ${curve.label}` : ''}`);
    const kids: SVGElement[] = [s('rect', { x: 0, y: 0, width: SC.w, height: SC.h, fill: rgb(g.bg) })];
    kids.push(s('line', { x1: sx(0), x2: sx(0), y1: SC.pad, y2: SC.h - SC.pad, stroke: rgb(g.fg), 'stroke-opacity': 0.2 }));
    kids.push(s('line', { x1: SC.pad, x2: SC.w - SC.pad, y1: sy(0), y2: sy(0), stroke: rgb(g.fg), 'stroke-opacity': 0.2 }));
    if (curve) {
      const d = Array.from(curve.xs, (x, i) => `${i ? 'L' : 'M'}${sx(x).toFixed(1)},${sy(Math.max(POINT_BOX.y[0] * 2, Math.min(POINT_BOX.y[1] * 2, curve.ys[i]))).toFixed(1)}`).join('');
      kids.push(s('path', { d, fill: 'none', stroke: rgb(g.fg), 'stroke-width': 1.5 }));
    }
    // Each point is drawn as a 5-unit dot, and the element that takes the pointer and focus is a
    // transparent circle around it, at least 24 px across on screen (WCAG 2.5.8, issue #91). The
    // dot ignores the pointer, so a press anywhere on the hit circle reaches the point.
    const shown = svg.getBoundingClientRect().width;
    const hitR = Math.max(SC.hit, shown > 0 ? (SC.hit * SC.w) / shown : 0);
    for (let i = 0; i < p.xs.length; i++) {
      const cx = sx(p.xs[i]);
      const cy = sy(p.ys[i]);
      kids.push(s('circle', {
        cx, cy, r: 5, fill: rgb(ramp(pal, 0.35 + (0.5 * i) / Math.max(1, p.xs.length - 1))),
        stroke: rgb(g.fg), 'stroke-width': 1, 'pointer-events': 'none', 'aria-hidden': 'true',
      }));
      kids.push(s('circle', {
        cx, cy, r: hitR, fill: 'transparent', 'data-i': i,
        ...(p.owner ? { tabindex: 0, role: 'button', 'aria-label': `Point ${i + 1} at x ${fmt(p.xs[i])}, y ${fmt(p.ys[i])}; arrow keys move it`, class: 'cursor-grab focus:outline-none' } : {}),
      }));
    }
    const act = document.activeElement;
    const focused = act && svg.contains(act) ? (act as SVGElement).dataset.i : undefined;
    svg.replaceChildren(...kids);
    if (focused !== undefined) svg.querySelector<SVGElement>(`circle[data-i="${focused}"]`)?.focus();
    svg.dataset.owner = p.owner ?? '';
  }

  function attachScatter(svg: SVGSVGElement, viewId: string, ix: (px: number) => number, iy: (py: number) => number) {
    let txn = '';
    let idx = -1;
    let raf = 0;
    let last: [number, number] | null = null;
    const toLocal = (e: PointerEvent): [number, number] => {
      const r = svg.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * SC.w, ((e.clientY - r.top) / r.height) * SC.h];
    };
    const clampBox = (x: number, y: number): [number, number] => [
      Number(Math.min(POINT_BOX.x[1], Math.max(POINT_BOX.x[0], x)).toFixed(3)),
      Number(Math.min(POINT_BOX.y[1], Math.max(POINT_BOX.y[0], y)).toFixed(3)),
    ];
    const send = (i: number, x: number, y: number, t: string) => {
      const owner = svg.dataset.owner;
      if (!owner) return;
      dispatch({ type: 'node.intent', node: owner, name: 'move', payload: { i, x, y } }, 'view', t);
    };
    svg.addEventListener('pointerdown', (e) => {
      const c = (e.target as SVGElement).closest('circle[data-i]') as SVGElement | null;
      if (!c || !svg.dataset.owner) return;
      e.stopPropagation();
      idx = Number(c.dataset.i);
      txn = `drag:${viewId}:${Date.now()}`;
      svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener('pointermove', (e) => {
      if (idx < 0) return;
      const [px, py] = toLocal(e);
      last = clampBox(ix(px), iy(py));
      if (!raf) {
        raf = requestAnimationFrame(() => {
          raf = 0;
          if (last && idx >= 0) send(idx, last[0], last[1], txn);
        });
      }
    });
    const end = () => {
      if (idx >= 0 && last) send(idx, last[0], last[1], txn);
      idx = -1; last = null;
    };
    svg.addEventListener('pointerup', end);
    svg.addEventListener('pointercancel', end);
    svg.addEventListener('keydown', (e) => {
      const c = (e.target as SVGElement).closest('circle[data-i]') as SVGElement | null;
      const owner = svg.dataset.owner;
      if (!c || !owner) return;
      const step = e.shiftKey ? 0.2 : 0.05;
      const dir: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
      const m = dir[e.key];
      if (!m) return;
      e.preventDefault();
      const i = Number(c.dataset.i);
      const node = store.graph.nodes.find((x) => x.id === owner);
      const pt = (node?.state as PointSet | undefined)?.pts[i];
      if (!pt) return;
      const [x, y] = clampBox(pt[0] + m[0], pt[1] + m[1]);
      send(i, x, y, `key:${viewId}:${i}`);
    });
  }

  // ---- inspector: Parameters (the node's schema), I/O (its ports), Info (its catalogue entry) -------
  function fieldControl(n: NodeInstance, f: Field): HTMLElement {
    const id = `flow-p-${n.id}-${f.key}`;
    const set = (value: string | number | boolean) => dispatch({ type: 'param.set', node: n.id, key: f.key, value }, 'control', `p:${n.id}:${f.key}`);
    const wrap = (...kids: (Node | string)[]) => h('div', {
      'data-flow-param': f.key, 'data-kind': f.kind, class: f.shown ? '' : 'hidden',
      ...(f.min !== undefined ? { 'data-min': f.min, 'data-max': f.max, 'data-step': f.step } : {}),
    }, ...kids);
    const hint = f.hint ? h('p', { class: `mt-1 text-xs ${MUTED}` }, f.hint) : '';
    if (f.kind === 'number') {
      const num = h('input', {
        id, type: 'number', min: f.min, max: f.max, step: f.step, value: Number(f.value), inputmode: 'decimal',
        class: `${SINPUT} font-mono tabular-nums ${f.unit ? 'pe-12' : ''}`,
        onchange: () => {
          const v = Number(num.value);
          const r = set(num.value !== '' && Number.isFinite(v) ? v : NaN);
          if (!r.ok) num.value = String(store.graph.nodes.find((x) => x.id === n.id)?.params[f.key] ?? f.value);
          else range.value = num.value;
        },
      });
      const range = h('input', {
        id: `${id}-range`, type: 'range', min: f.min, max: f.max, step: f.step, value: Number(f.value), 'aria-label': `${f.label} slider`, tabindex: -1,
        class: 'w-full h-1.5 mt-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-violet-600 dark:bg-studio-line',
        oninput: () => { num.value = range.value; set(Number(range.value)); },
      });
      return wrap(
        h('label', { for: id, class: LABEL }, f.label),
        h('div', { class: 'relative' }, num, f.unit ? h('span', { class: `absolute inset-y-0 flex items-center text-xs pointer-events-none end-8 ${MUTED}` }, f.unit) : ''),
        range,
        h('p', { class: `mt-0.5 flex justify-between text-[11px] font-mono ${MUTED}` }, h('span', {}, `${f.min}`), h('span', {}, `step ${f.step}`), h('span', {}, `${f.max}`)),
        hint);
    }
    if (f.kind === 'select') {
      const sel = h('select', { id, class: SINPUT, onchange: (e: Event) => set((e.target as HTMLSelectElement).value) },
        ...(f.options ?? []).map((o) => h('option', { value: o.value, selected: o.value === f.value }, o.label)));
      return wrap(h('label', { for: id, class: LABEL }, f.label), sel, hint);
    }
    const box = h('input', { id, type: 'checkbox', checked: f.value === true, class: 'sr-only peer', onchange: (e: Event) => set((e.target as HTMLInputElement).checked) });
    return wrap(h('label', { for: id, class: 'inline-flex items-center gap-3 cursor-pointer' }, box,
      h('span', { class: "relative w-9 h-5 shrink-0 bg-gray-200 rounded-full peer-focus:ring-4 peer-focus:ring-violet-300 dark:peer-focus:ring-violet-800 dark:bg-studio-line peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:start-0.5 after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-violet-600", 'aria-hidden': 'true' }),
      h('span', { class: 'text-sm font-medium text-gray-900 dark:text-white' }, f.label)), hint);
  }

  /** Bring the open node's fields to the document without rebuilding them (a value, a mode's fields). */
  function syncInspector() {
    const n = store.graph.nodes.find((x) => x.id === selected);
    if (!n) return;
    const d = defOf(reg, n) as AnyNodeDef;
    // a derived node's kernel decides the entry it links: the header and Info follow it
    const linked = entryOf(d, n.params);
    const a = inspector.querySelector<HTMLAnchorElement>('[data-flow-entry-link]');
    if (linked && a?.getAttribute('href') !== `#/p/${linked}`) { renderInspector(); return; }
    for (const f of fields(d, n.params)) {
      const wrapEl = inspector.querySelector<HTMLElement>(`[data-flow-param="${CSS.escape(f.key)}"]`);
      if (!wrapEl) continue;
      wrapEl.classList.toggle('hidden', !f.shown);
      for (const input of wrapEl.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select')) {
        if (input === document.activeElement) continue;
        if (input instanceof HTMLInputElement && input.type === 'checkbox') input.checked = f.value === true;
        else input.value = String(f.value);
      }
    }
  }

  /** Every output in the graph that canConnect accepts into this input. */
  function sourcesFor(node: string, port: string): { edge: Edge; ok: boolean; reason: string }[] {
    const g = store.graph;
    const current = g.edges.find((e) => e.to.node === node && e.to.port === port);
    const base: GraphDoc = current ? { ...g, edges: g.edges.filter((e) => e !== current) } : g;
    const out: { edge: Edge; ok: boolean; reason: string }[] = [];
    for (const m of g.nodes) {
      if (m.id === node) continue;
      for (const p of (defOf(reg, m) as AnyNodeDef).outputs) {
        const edge = { from: { node: m.id, port: p.id }, to: { node, port } };
        const r = canConnect(base, edge, reg);
        out.push({ edge, ok: r.ok, reason: r.ok ? '' : r.reason });
      }
    }
    return out;
  }

  function connections(n: NodeInstance, d: AnyNodeDef): HTMLElement {
    const g = store.graph;
    const rows = ports(g, d, n.id, check(g, reg).types.get(n.id) ?? {});
    const inputs = d.inputs.map((p) => {
      const id = `flow-in-${n.id}-${p.id}`;
      const current = g.edges.find((e) => e.to.node === n.id && e.to.port === p.id);
      const opts = sourcesFor(n.id, p.id);
      const row = rows.find((r) => r.dir === 'in' && r.id === p.id);
      const sel = h('select', {
        id, class: SINPUT, 'data-flow-input': `${n.id}.${p.id}`,
        onchange: (e: Event) => {
          const v = (e.target as HTMLSelectElement).value;
          const g2 = store.graph;
          const cur = g2.edges.find((x) => x.to.node === n.id && x.to.port === p.id);
          const next = v ? { from: { node: v.split('.')[0], port: v.split('.')[1] }, to: { node: n.id, port: p.id } } : null;
          // replacing a connection is one change: both edges in one graph, validated whole
          const edges = [...g2.edges.filter((x) => x !== cur), ...(next ? [next] : [])];
          dispatch({ type: 'graph.load', doc: { ...g2, edges } }, 'editor', undefined, next ? `Connected ${edgeKey(next)}.` : `Disconnected ${p.label}.`);
        },
      },
      h('option', { value: '' }, 'Not connected'),
      ...opts.map((o) => h('option', {
        value: `${o.edge.from.node}.${o.edge.from.port}`, disabled: !o.ok,
        selected: Boolean(current && current.from.node === o.edge.from.node && current.from.port === o.edge.from.port),
      }, `${o.edge.from.node}.${o.edge.from.port}${o.ok ? '' : ` — ${o.reason}`}`)));
      return h('li', { class: 'space-y-1', 'data-flow-io': `in:${p.id}` },
        h('label', { for: id, class: 'flex flex-wrap items-center gap-x-2 text-sm font-medium text-gray-900 dark:text-white' },
          h('span', { class: `inline-block w-2.5 h-2.5 border-2 ${DOT[p.type.kind]}`, 'aria-hidden': 'true' }),
          h('span', { class: 'font-mono text-xs' }, `in:${p.id}`), h('span', { class: 'flex-1' }, p.label),
          h('span', { class: `text-xs font-mono ${MUTED}` }, `${row?.type ?? show(p.type)}${p.required ? '' : ' · optional'}`)),
        sel);
    });
    const outs = rows.filter((r) => r.dir === 'out').map((r) => h('li', { class: 'text-sm', 'data-flow-io': `out:${r.id}` },
      h('span', { class: 'flex flex-wrap items-center gap-x-2 font-medium text-gray-900 dark:text-white' },
        h('span', { class: `inline-block w-2.5 h-2.5 border-2 ${DOT[r.kind]}`, 'aria-hidden': 'true' }),
        h('span', { class: 'font-mono text-xs' }, `out:${r.id}`), h('span', { class: 'flex-1' }, r.label),
        h('span', { class: `text-xs font-mono ${MUTED}` }, r.type)),
      h('span', { class: `block ms-4 text-xs ${MUTED}` }, r.peers.length ? `→ ${r.peers.join(', ')}` : '→ nothing yet')));
    return h('div', { class: 'space-y-4' },
      inputs.length ? h('div', {}, h('h3', { class: `mb-2 ${H2}` }, 'Inputs'), h('ul', { class: 'space-y-3' }, ...inputs)) : '',
      outs.length ? h('div', {}, h('h3', { class: `mb-2 ${H2}` }, 'Outputs'), h('ul', { class: 'space-y-2' }, ...outs)) : '');
  }

  function csvPanel(n: NodeInstance): HTMLElement {
    const side = sides.get(n.id);
    const ta = h('textarea', { id: `flow-csv-${n.id}`, rows: 4, class: SINPUT, placeholder: 'time,value\n0,1.5\n1,2.25' });
    const file = h('input', { type: 'file', id: `flow-csv-file-${n.id}`, accept: '.csv,text/csv', class: 'block w-full text-sm text-gray-900 border border-gray-300 rounded-lg cursor-pointer bg-gray-50 dark:text-gray-200 dark:bg-studio-ground dark:border-studio-line' });
    const attach = async (text: string, name: string) => {
      if (utf8Length(text) > 256 * 1024) { status.textContent = 'Refused: the table is over 256 KB.'; return; }
      sides.set(n.id, { text, digest: sha256Hex(text), name });
      const inf = inferSchema(text);
      if (typeof inf === 'string') status.textContent = `Attached, but: ${inf}`;
      else { proposal = { ...proposal, [n.id]: inf }; status.textContent = `Attached ${name}. Check the proposed units, then approve the schema.`; }
      renderInspector();
      void execute();
    };
    file.addEventListener('change', async () => {
      const f = file.files?.[0];
      if (!f) return;
      if (f.size > 256 * 1024) { status.textContent = 'Refused: the file is over 256 KB and was not read.'; return; }
      await attach(await f.text(), f.name);
    });
    const schema = proposal[n.id] ?? (n.state as Schema | null);
    const unitInputs = (schema?.columns ?? []).map((c, i) => {
      const id = `flow-unit-${n.id}-${i}`;
      return h('div', { class: 'flex items-center gap-2' },
        h('label', { for: id, class: 'w-24 text-sm text-gray-900 truncate dark:text-white' }, c.key),
        h('input', { id, class: SINPUT, value: c.unit, 'data-key': c.key, 'aria-label': `Unit of ${c.key}` }));
    });
    const approve = h('button', {
      type: 'button', class: RUN,
      onclick: () => {
        const columns = [...inspector.querySelectorAll<HTMLInputElement>(`input[id^="flow-unit-${CSS.escape(n.id)}-"]`)].map((x) => ({ key: x.dataset.key as string, unit: x.value.trim() }));
        const r = dispatch({ type: 'node.intent', node: n.id, name: 'schema', payload: { columns } }, 'control', undefined, 'Schema approved.');
        if (r.ok) { const { [n.id]: _, ...rest } = proposal; void _; proposal = rest; }
      },
    }, 'Approve schema');
    return h('div', { class: 'space-y-3' },
      h('h3', { class: H2 }, 'Your table'),
      h('p', { class: `text-xs ${MUTED}`, 'data-flow-privacy': true }, 'Read in this tab only, never sent or stored. A copied link carries the graph and the approved schema, not your data.'),
      h('label', { for: `flow-csv-file-${n.id}`, class: LABEL }, 'CSV file'), file,
      h('label', { for: `flow-csv-${n.id}`, class: LABEL }, 'Or paste CSV'), ta,
      h('button', { type: 'button', class: GHOST, onclick: () => void attach(ta.value, 'pasted text') }, 'Attach pasted text'),
      side ? h('p', { class: 'text-xs text-gray-700 dark:text-gray-300' }, `Attached: ${side.name}, digest ${side.digest.slice(0, 12)}`) : '',
      schema ? h('div', { class: 'space-y-2' },
        h('p', { class: 'text-sm text-gray-900 dark:text-white' }, proposal[n.id] ? 'Proposed from the header (inferred; units are yours to declare):' : 'Approved schema:'),
        ...unitInputs, approve) : '');
  }

  function pointsPanel(n: NodeInstance): HTMLElement {
    const st = n.state as PointSet;
    return h('div', { class: 'flex flex-wrap gap-2' },
      h('button', { type: 'button', class: GHOST, onclick: () => dispatch({ type: 'node.intent', node: n.id, name: 'add', payload: { x: 0, y: 0 } }, 'control', undefined, 'Point added at the origin.') }, 'Add a point'),
      h('button', { type: 'button', class: GHOST, onclick: () => dispatch({ type: 'node.intent', node: n.id, name: 'remove', payload: { i: st.pts.length - 1 } }, 'control', undefined, 'Last point removed.') }, 'Remove the last point'));
  }

  function infoPanel(n: NodeInstance, d: AnyNodeDef): HTMLElement {
    const linked = entryOf(d, n.params);
    const e = linked ? entry(linked) : undefined;
    const t = exec?.nodes.get(n.id);
    const dl = (k: string, ...v: (Node | string)[]) => h('div', { class: 'py-2 border-b border-gray-100 dark:border-studio-line' },
      h('dt', { class: `text-xs font-medium uppercase tracking-wide ${MUTED}` }, k), h('dd', { class: 'mt-0.5 text-sm text-gray-900 dark:text-white' }, ...v));
    return h('div', { 'data-flow-info': true },
      h('dl', {},
        dl('Block', `${d.title} · ${CAT[d.category]}`),
        dl('Node type', h('code', { class: 'font-mono text-xs' }, d.type)),
        dl('Level', d.origin
          ? h('span', {}, h('span', { class: `text-xs font-medium px-2 py-0.5 rounded-sm ${LEVEL.derived}` }, 'derived'), ` by the ${d.origin.adapter} adapter from ${d.origin.entries.length} catalogue kernels`)
          : h('span', {}, h('span', { class: `text-xs font-medium px-2 py-0.5 rounded-sm ${LEVEL.declared}` }, 'declared'), d.entry ? ' in nodes.ts, running its entry\'s code' : ' in nodes.ts')),
        e ? dl('Catalogue entry', h('a', { href: `#/p/${e.id}`, class: 'font-medium text-violet-700 hover:underline dark:text-violet-300' }, e.title),
          h('span', { class: `block mt-1 text-xs ${MUTED}` }, e.summary)) : ''),
      h('div', { class: 'py-2 border-b border-gray-100 dark:border-studio-line' },
        h('h3', { class: `mb-1 ${H2}` }, 'Type schema'),
        codeBlock(signature(d, check(store.graph, reg).types.get(n.id) ?? {}).join('\n'), 'text',
          { label: 'type schema', numbers: false, attrs: { 'data-flow-signature': n.id } })),
      h('div', { class: 'py-2 text-xs text-gray-700 dark:text-gray-300', 'data-flow-trace': true },
        h('h3', { class: `mb-1 ${H2}` }, 'Last run'),
        h('p', { 'data-flow-trace-text': true }, traceText(n.id, t))));
  }

  function closeCode() {
    code?.panel.destroy();
    code = null;
  }

  /** The Code tab of a function block: its editor is loaded, then stays while the node is open. */
  async function openCode(n: NodeInstance, tab: HTMLElement) {
    const { mountFunctionPanel } = await codeModule();
    if (disposed || !tab.isConnected) return;
    const panel = mountFunctionPanel({
      state: () => store.graph.nodes.find((x) => x.id === n.id)!.state as FunctionState,
      redefine: (state, session) => dispatch({ type: 'node.redefine', id: n.id, state }, 'editor', `${n.id}-${session}`),
      allowed: (key, instead) => opt.allowed?.add(key, instead),
      run: () => void execute(),
      draft: { read: () => drafts.get(n.id), write: (d) => { if (d) drafts.set(n.id, d); else drafts.delete(n.id); } },
      classes: { button: GHOST, primary: BTN_PRIMARY, muted: MUTED, surface: 'bg-white dark:bg-studio-panel' },
    });
    code = { node: n.id, panel };
    tab.replaceChildren(panel.el, expandButton(panel.el, `code ${n.id}`));
  }

  function renderInspector() {
    if (disposed) return;
    closeCode();
    refill = null;
    inspectorPane.classList.remove('xl:w-[30rem]');
    const focusId = inspector.contains(document.activeElement) ? (document.activeElement as HTMLElement).id : '';
    const n = store.graph.nodes.find((x) => x.id === selected);
    if (!n) {
      const log = store.log.slice(-8).reverse();
      inspector.replaceChildren(
        h('div', { class: 'flex items-center justify-between gap-2 mb-2' },
          h('h2', { id: 'flow-inspector-title', class: H2, tabindex: -1 }, 'Graph'),
          h('button', { type: 'button', class: `${SBTN} lg:hidden`, 'aria-label': 'Close the inspector', onclick: () => closeDrawers() }, icon('close'))),
        h('p', { class: 'text-sm text-gray-700 dark:text-gray-300' }, 'Compose the collection\'s kernels into a typed graph. Every connection is checked, units included: seconds never meet hertz without a conversion. Select a node to set its parameters; choose an output port, then an input port, to connect them; incompatible inputs dim and say why.'),
        h('h3', { class: `mt-4 mb-2 ${H2}` }, 'Order of execution'),
        h('ol', { class: 'text-sm text-gray-700 list-decimal list-inside dark:text-gray-300' }, ...(exec?.order ?? []).map((id) => h('li', {}, id))),
        h('h3', { class: `mt-4 mb-2 ${H2}` }, 'Recent changes'),
        log.length ? h('ul', { class: 'space-y-1 text-xs text-gray-700 dark:text-gray-300', 'data-flow-log': true },
          ...log.map((c) => h('li', {}, `#${c.revision} ${c.intent} (${c.origin})`))) : h('p', { class: `text-xs ${MUTED}` }, 'None yet.'));
      return;
    }
    const d = defOf(reg, n) as AnyNodeDef;
    const linked = entryOf(d, n.params);
    const e = linked ? entry(linked) : undefined;
    const coded = Boolean(d.surface);
    // code is read in lines: its pane is wider where the screen has the room
    if (coded) inspectorPane.classList.add('xl:w-[30rem]');
    const named = [...(coded ? [['code', 'Code']] : []), ['params', 'Parameters'], ['io', 'I/O'], ['info', 'Info']];
    const ids = named.map(([id]) => id);
    const tabs = named.map(([id, label]) =>
      h('button', { type: 'button', role: 'tab', id: `flow-insp-${id}-tab`, 'aria-controls': `flow-insp-${id}`, class: TAB, 'data-flow-tab': id }, label));
    const panel = (id: string, ...kids: (Node | string)[]) => h('div', { id: `flow-insp-${id}`, role: 'tabpanel', 'aria-labelledby': `flow-insp-${id}-tab`, class: 'hidden pt-3', 'data-flow-panel': id }, ...kids);
    const paramFields = (at: NodeInstance, fs = fields(defOf(reg, at) as AnyNodeDef, at.params)) => h('div', { class: 'space-y-4', 'data-flow-fields': n.id },
      ...fs.map((f) => fieldControl(at, f)),
      fs.length ? '' : h('p', { class: `text-sm ${MUTED}` }, 'No parameters: what feeds this node decides what it computes.'),
      n.type === 'csv' ? csvPanel(n) : '',
      n.type === 'points' ? pointsPanel(n) : '');
    const params = panel('params', paramFields(n));
    const codeTab = coded ? panel('code', h('p', { class: `text-sm ${MUTED}` }, 'Opening the editor…')) : null;
    const io = panel('io', connections(n, d));
    const info = panel('info', infoPanel(n, d));
    const tablist = h('div', { role: 'tablist', 'aria-label': 'Inspector', class: 'flex gap-1 border-b border-gray-200 dark:border-studio-line' }, ...tabs);
    inspector.replaceChildren(
      h('div', { class: 'flex items-start gap-2 mb-2' },
        tile(glyphOf(d), 'w-8 h-8'),
        h('div', { class: 'flex-1 min-w-0' },
          h('h2', { id: 'flow-inspector-title', class: `${H2} text-base`, tabindex: -1 }, d.title),
          h('p', { class: `font-mono text-xs ${MUTED}` }, n.id)),
        h('button', { type: 'button', class: SBTN, 'aria-label': 'Close the inspector', title: 'Deselect', onclick: () => { select(null); closeDrawers(); } }, icon('close'))),
      h('p', { class: 'mb-2 text-sm text-gray-700 dark:text-gray-300' }, d.summary),
      e ? h('p', { class: 'mb-3 text-sm' }, 'Runs the code of ', h('a', { href: `#/p/${e.id}`, class: 'font-medium text-violet-700 hover:underline dark:text-violet-300', 'data-flow-entry-link': true }, e.title), '.') : '',
      tablist, codeTab ?? '', params, io, info,
      h('div', { class: 'pt-4 mt-4 border-t border-gray-200 dark:border-studio-line' },
        h('button', {
          type: 'button', class: `${GHOST} text-red-700 dark:text-red-400`, 'data-flow-remove': true,
          onclick: () => { if (dispatch({ type: 'node.remove', id: n.id }, 'editor', undefined, `${n.id} removed.`).ok) select(null); },
        }, icon('trash'), h('span', {}, 'Remove node'))));
    const t = new Tabs(tablist, ids.map((id, i) => ({ id, triggerEl: tabs[i], targetEl: [...(codeTab ? [codeTab] : []), params, io, info][i] })), {
      defaultTabId: codeTab && inspectorTab === 'params' ? 'code' : !codeTab && inspectorTab === 'code' ? 'params' : inspectorTab, activeClasses: TAB_ON, inactiveClasses: TAB_OFF,
      onShow: (x) => { const tl = x as unknown as TabsLike; inspectorTab = tl.getActiveTab().id; roving(tl); },
    }, { id: 'flow-inspector-tabs', override: true });
    arrowKeys(tablist, t as unknown as TabsLike);
    if (codeTab) {
      refill = () => {
        const now = store.graph.nodes.find((x) => x.id === n.id) as NodeInstance;
        const def = defOf(reg, now) as AnyNodeDef;
        params.replaceChildren(paramFields(now));
        io.replaceChildren(connections(now, def));
        info.replaceChildren(infoPanel(now, def));
        (inspector.querySelector('#flow-inspector-title') as HTMLElement).textContent = def.title;
      };
      void openCode(n, codeTab);
    }
    if (focusId) document.getElementById(focusId)?.focus();
  }

  // ---- whole-graph actions -----------------------------------------------------------------------
  function loadPreset(id: string) {
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return;
    selected = null; armed = null;
    docName = p.title;
    docTab.textContent = docName;
    dispatch({ type: 'graph.load', doc: p.build(reg) }, 'editor', undefined, `${p.title}: ${p.summary}`);
    fit();
  }

  const linkUrl = () => `${location.origin}${location.pathname}#/flow?${encodeLink(store.graph, reg).query}`;

  async function copyLink() {
    const url = linkUrl();
    shareUrl.value = url;
    if (url.length > URL_BUDGET) {
      status.textContent = `Not copied: this graph's link is ${url.length} characters, over the ${URL_BUDGET} this site shares as a link, and a cut link is refused. Export JSON carries it whole.`;
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = sides.size ? 'Link copied. It carries the graph, not the table you attached.' : 'Link copied.';
    } catch {
      status.textContent = 'The clipboard is not available here; the address bar holds the link.';
    }
  }

  function exportJson() {
    const url = URL.createObjectURL(new Blob([serialiseGraph(store.graph)], { type: 'application/json' }));
    h('a', { href: url, download: 'graph.algoglyph-flow.json' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = 'Saved the graph as graph.algoglyph-flow.json on this device.';
  }

  async function importFile() {
    const f = importInput.files?.[0];
    importInput.value = '';
    if (!f) return;
    if (f.size > 64 * 1024) { status.textContent = 'Refused: the document is over 64 KB and was not read.'; return; }
    const r = parseGraph(await f.text(), reg);
    if (!r.ok) { status.textContent = `Refused: ${r.errors.slice(0, 3).join('; ')}`; return; }
    selected = null; armed = null;
    docName = f.name;
    docTab.textContent = docName;
    share.hide();
    dispatch({ type: 'graph.load', doc: r.doc }, 'import', undefined, `Imported ${f.name}.`);
    fit();
  }

  function previewRestore() {
    const q = linkQuery(restoreUrl.value);
    const r = q === null ? null : decodeLink(q, reg);
    if (!r || !r.ok) {
      restorePreview.replaceChildren(h('p', { class: 'text-sm text-red-700 dark:text-red-400 break-words', role: 'alert', 'data-flow-restore-refused': true },
        `Refused: ${r ? r.errors[0] : 'this is not a link of the flow (…#/flow?g=…)'}. Nothing was opened.`));
      return;
    }
    const sum = docSummary(r.doc, reg);
    const row = (k: string, v: number, key: string) => h('div', { class: 'flex justify-between py-0.5 border-b border-gray-100 dark:border-studio-line' },
      h('dt', { class: MUTED }, k), h('dd', { class: 'font-mono tabular-nums text-gray-900 dark:text-white', 'data-flow-restore-count': key }, String(v)));
    restorePreview.replaceChildren(
      h('dl', { class: 'text-xs' }, row('Nodes', sum.nodes, 'nodes'), row('Edges', sum.edges, 'edges'), row('Ports', sum.ports, 'ports'), row('Parameters', sum.params, 'params')),
      h('ul', { class: `text-xs ${MUTED}`, 'data-flow-restore-nodes': true }, ...sum.titles.map((t) => h('li', {}, t))),
      h('button', {
        type: 'button', class: RUN, 'data-flow-restore-open': true,
        onclick: () => {
          selected = null; armed = null;
          docName = 'Restored link';
          docTab.textContent = docName;
          share.hide();
          dispatch({ type: 'graph.load', doc: r.doc }, 'import', undefined, `Restored a link of version ${r.version}: ${sum.nodes} nodes, ${sum.edges} edges.`);
          fit();
        },
      }, icon('upload'), h('span', {}, 'Open workflow')));
  }

  function leave() {
    location.hash = '#/';
  }

  // keys: ⌘K or / finds a block, ⌘Z and ⇧⌘Z undo and redo, Delete removes the selected node, and Escape
  // steps back one level at a time: the share menu, a connection, a drawer, the selection, the studio
  const onKey = (e: KeyboardEvent) => {
    if (!root.isConnected || !host.offsetParent) return;
    const target = e.target as HTMLElement;
    const typing = Boolean(target.closest?.('input, select, textarea, [contenteditable]'));
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      togglePane('library', true, false);
      search.focus();
      search.select();
    } else if (mod && e.key.toLowerCase() === 'z' && !typing) {
      e.preventDefault();
      announce(e.shiftKey ? store.redo() : store.undo());
    } else if (e.key === 'Escape') {
      if (document.fullscreenElement && root.contains(document.fullscreenElement)) { void document.exitFullscreen(); return; }
      if (unmaximise()) return;
      if (share.isVisible()) { share.hide(); shareBtn.focus(); return; }
      if (armed) { armed = null; refusalBox.replaceChildren(); status.textContent = 'Connection cancelled.'; renderGraph(); return; }
      if (closeDrawers()) return;
      if (typing) { target.blur(); return; }
      if (kindSel) { chooseKind(null); return; }
      if (selected) { select(null); return; }
      leave();
    } else if (e.key === '/' && !typing && !mod) {
      // the site's own '/' finds a plate; here it finds a block
      e.preventDefault();
      e.stopPropagation();
      togglePane('library', true, false);
      search.focus();
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && selected && !typing && (target === document.body || target.closest?.('[data-flow-canvas]'))) {
      e.preventDefault();
      if (dispatch({ type: 'node.remove', id: selected }, 'editor', undefined, `${selected} removed.`).ok) select(null);
    }
  };
  document.addEventListener('keydown', onKey);
  const onTheme = () => renderGraph();
  document.addEventListener('dark-mode', onTheme);

  // canvas pan by dragging the background
  canvas.addEventListener('pointerdown', (e) => {
    if (e.target !== canvas && e.target !== inner && e.target !== nodeLayer) return;
    const sx = e.clientX; const sy = e.clientY; const l = canvas.scrollLeft; const t = canvas.scrollTop;
    const mv = (ev: PointerEvent) => { canvas.scrollLeft = l - (ev.clientX - sx); canvas.scrollTop = t - (ev.clientY - sy); };
    const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  });

  if (notice) status.textContent = notice;
  undoBtn.disabled = true;
  redoBtn.disabled = true;
  presetSel.value = PRESETS.find((p) => serialiseGraph(p.build(reg)) === serialiseGraph(initial))?.id ?? presetSel.value;
  docName = docName || (PRESETS.find((p) => p.id === presetSel.value)?.title ?? 'Graph');
  docTab.textContent = docName;
  applyPanes();
  renderPalette();
  renderTypes();
  renderGraph();
  renderInspector();
  requestAnimationFrame(() => fit());
  if (!refusal) void execute();

  return {
    unmount() {
      disposed = true;
      closeCode();
      runtime.cancel();
      unsubscribe();
      window.clearTimeout(linkTimer);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('dark-mode', onTheme);
      wide.removeEventListener('change', onWide);
      share.destroyAndRemoveInstance();
      shareMenu.remove();
      sides.clear();
      host.replaceChildren();
    },
  };
}
