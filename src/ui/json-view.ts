// The JSON view (rule project.code-surfaces-use-the-shell): the one component every place of the
// site that shows JSON mounts. A reader switches it between Compact (one line), Pretty (a short
// container on one line, the rest folded by CodeMirror's gutter) and Tree (an ARIA tree, rendered
// lazily a hundred children at a time, driven by the arrows, Home, End and Enter, searchable by key
// and value). The status line shows the JSON path of the cursor or the selected node; a string that
// holds JSON (MCP's result.content[0].text) opens as a subtree; Maximize opens the value full screen
// in a dialog that Escape closes, the focus returning where it was. The navbar's switch sets every
// view at once and is remembered (src/ui/json-model.ts); a view's own switch wins over it. An
// editable view stays an input: Compact and Pretty reformat it, and JSON that does not parse is
// named while the mode stays. The palette is the terminal shell's (src/ui/shell.ts), so a view
// follows the theme of the shell or page around it; text is set as text, never parsed as markup.
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { json } from '@codemirror/lang-json';
import { bracketMatching, foldAll, foldGutter, foldKeymap, syntaxHighlighting, unfoldAll } from '@codemirror/language';
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search';
import { EditorState, type Extension } from '@codemirror/state';
import { drawSelection, EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from '@codemirror/view';
import { siteHighlighter } from '../ide/highlighter';
import { h } from '../core/dom';
import {
  children, countNodes, embedded, EMBED, EMPTY, formatJson, formatPath, isBranch, MODE_EVENT, MODES, parseJson, parseMode, prettyJson,
  searchJson, segKey, storedMode, valueAt, type JsonMode, type Seg,
} from './json-model';
import { pathAt, rangeOfPath } from './json-paths';

export const MODE_LABEL: Record<JsonMode, string> = { compact: 'Compact', pretty: 'Pretty', tree: 'Tree' };
const SEG = 'px-2.5 py-1 text-xs font-medium text-gray-900 bg-white border border-gray-200 hover:bg-gray-100 focus:z-10 focus:ring-2 focus:ring-primary-300 dark:bg-gray-800 dark:border-gray-600 dark:text-white dark:hover:bg-gray-700 dark:focus:ring-primary-800 aria-pressed:bg-primary-700 aria-pressed:text-white aria-pressed:border-primary-700 dark:aria-pressed:bg-primary-700';
const TOOL = 'inline-flex items-center px-2 py-1 text-xs font-medium text-gray-900 bg-white border border-gray-200 rounded-lg hover:bg-gray-100 hover:text-primary-700 focus:z-10 focus:ring-2 focus:ring-gray-100 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600 dark:hover:text-white dark:hover:bg-gray-700 dark:focus:ring-gray-700 aria-pressed:bg-gray-200 dark:aria-pressed:bg-gray-600';
/** How many children of one node the tree renders before it offers the next page. */
export const PAGE = 100;
/** The longest value the root's data-json carries (the gate reads it; a larger value is not copied). */
const DATA_MAX = 1 << 20;

export interface JsonViewOptions {
  /** The value a read-only view shows. */
  value?: unknown;
  /** A document instead: an editable view's input, or a read-only text kept byte for byte in Compact. */
  text?: string;
  editable?: boolean;
  /** What the JSON is, for its labels and the maximized dialog. */
  title?: string;
  /** The view's own mode, which the global switch does not move. */
  mode?: JsonMode;
  /** Attributes of the root (the page's and the gate's hooks). */
  attrs?: Record<string, string>;
  /** Attributes of the editor's content (an input's hook). */
  contentAttrs?: Record<string, string>;
  onChange?(text: string): void;
  /** Ctrl/Cmd-Enter in the editor. */
  onRun?(): void;
  /** More of the editor for an input (completion and marks: src/ui/schema-editor.ts). */
  extensions?: Extension[];
  /** Offer Maximize (the dialog's own view does not). */
  maximize?: boolean;
  /** The editor's and the tree's height cap (CSS length). */
  maxHeight?: string;
  /** Fill the parent's height (the dialog). */
  fill?: boolean;
}

export class JsonView {
  readonly root: HTMLElement;
  readonly view: EditorView;
  mode: JsonMode;
  value: unknown;
  error: string | null = null;
  depth = 2;
  private own: boolean;
  private raw: string | undefined;
  private writing = false;
  private ready = false;
  private selected: Seg[] = [];
  private query = '';
  private readonly open = new Set<string>();
  private readonly shut = new Set<string>();
  private hits = new Set<string>();
  private matches = new Set<string>();
  private readonly pages = new Map<string, number>();
  private readonly cmBox: HTMLElement;
  private readonly treeBox: HTMLElement;
  private readonly pathEl: HTMLElement;
  private readonly noteEl: HTMLElement;
  private readonly forPretty: HTMLElement;
  private readonly forTree: HTMLElement;
  private readonly onGlobal = (e: Event) => {
    if (!this.root.isConnected) { this.destroy(); return; }
    const m = parseMode((e as CustomEvent).detail);
    if (m) this.setMode(m);
  };

  constructor(readonly o: JsonViewOptions = {}) {
    const title = o.title ?? 'JSON';
    this.mode = o.mode ?? storedMode();
    this.own = Boolean(o.mode);
    const tool = (act: string, label: string, extra: Record<string, string> = {}) => h('button', { type: 'button', class: TOOL, 'data-json-act': act, ...extra }, label);
    const group = h('div', { class: 'inline-flex rounded-lg shadow-xs', role: 'group', 'aria-label': `${title}: show as` },
      ...MODES.map((m, i) => h('button', { type: 'button', class: `${SEG} ${i === 0 ? 'rounded-s-lg' : 'border-s-0'} ${i === MODES.length - 1 ? 'rounded-e-lg' : ''}`, 'data-json-mode-btn': m, 'aria-pressed': 'false' }, MODE_LABEL[m])));
    this.forPretty = h('span', { class: 'inline-flex gap-1' }, tool('fold', 'Fold all'), tool('unfold', 'Unfold all'));
    const search = h('input', {
      type: 'search', class: 'min-w-0 w-36 px-2 py-1 text-xs text-gray-900 border border-gray-300 rounded-lg bg-gray-50 focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white dark:placeholder-gray-300',
      placeholder: 'Search keys, values', 'aria-label': `${title}: search keys and values`, 'data-json-search': '',
    });
    search.addEventListener('input', () => { this.query = search.value; this.renderTree(); });
    this.forTree = h('span', { class: 'inline-flex flex-wrap items-center gap-1' }, h('span', { class: 'text-xs text-gray-700 dark:text-gray-300' }, 'Depth'),
      ...[1, 2, 3, 0].map((d) => tool('depth', d ? String(d) : 'all', { 'data-depth': String(d), 'aria-label': d ? `Open ${d} level${d > 1 ? 's' : ''}` : 'Open all levels', 'aria-pressed': 'false' })), search);
    const bar = h('div', { class: 'ag-json-bar flex flex-wrap items-center gap-1.5 px-2 py-1.5' }, group, this.forPretty, this.forTree,
      h('span', { class: 'inline-flex flex-wrap gap-1 ms-auto' }, tool('copypath', 'Copy path'), tool('copyjson', 'Copy JSON'), o.maximize === false ? null : tool('max', 'Maximize', { title: 'Open full screen (Escape closes)' })));
    this.cmBox = h('div', { class: `ag-json-cm min-w-0 ${o.fill ? 'flex-1 min-h-0' : ''}` });
    this.treeBox = h('div', { class: `ag-json-tree min-w-0 overflow-auto px-1 py-1 font-mono text-xs ${o.fill ? 'flex-1 min-h-0' : ''}`, role: 'tree', 'aria-label': title, 'data-json-tree': '' });
    this.pathEl = h('span', { class: 'min-w-0 truncate', 'data-json-path': '' }, '$');
    this.noteEl = h('span', { class: 'ms-auto shrink-0', 'data-json-note': '' });
    this.root = h('div', {
      class: `ag-json flex flex-col min-w-0 overflow-hidden rounded-lg ${o.fill ? 'h-full' : ''}`, 'data-json-view': '', 'data-json-editable': String(Boolean(o.editable)),
      ...(o.fill ? { 'data-fill': '' } : {}), ...(o.attrs ?? {}),
    }, bar, this.cmBox, this.treeBox,
    h('div', { class: 'ag-json-status flex items-center gap-2 px-2 py-1 font-mono text-[11px]', 'aria-live': 'polite' }, this.pathEl, this.noteEl));
    if (o.maxHeight) this.root.style.setProperty('--jv-max', o.maxHeight);
    const exts: Extension[] = [
      lineNumbers(), foldGutter(), highlightActiveLineGutter(), history(), drawSelection(), bracketMatching(), highlightActiveLine(),
      highlightSelectionMatches(), syntaxHighlighting(siteHighlighter), json(), EditorView.lineWrapping,
      keymap.of([{ key: 'Mod-Enter', run: () => { o.onRun?.(); return Boolean(o.onRun); } }, ...defaultKeymap, ...searchKeymap, ...historyKeymap, ...foldKeymap, indentWithTab]),
      EditorView.contentAttributes.of({ 'aria-label': `${title}${o.editable ? ' (JSON)' : ' (read only)'}`, ...(o.contentAttrs ?? {}) }),
      EditorView.updateListener.of((u) => {
        if (u.docChanged) { if (!this.writing) this.reparse(true); if (this.ready) o.onChange?.(u.state.doc.toString()); }
        if (u.selectionSet || u.docChanged) this.cursorPath();
      }),
      ...(o.extensions ?? []),
    ];
    // a read-only view keeps its caret, so the reader moves through it and sees each value's path
    if (!o.editable) exts.push(EditorState.readOnly.of(true));
    this.view = new EditorView({ parent: this.cmBox, state: EditorState.create({ doc: '', extensions: exts }) });
    // the editor scrolls inside its cap: its scroller takes the focus too, so keys can scroll it
    this.view.scrollDOM.tabIndex = 0;
    this.root.addEventListener('click', (e) => void this.onClick(e));
    this.treeBox.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener(MODE_EVENT, this.onGlobal);
    if (o.text !== undefined) this.setText(o.text); else this.set(o.value);
    // the document it opens with is not a change
    this.ready = true;
  }

  // ---------- content ----------
  /** Show a value; the document is rewritten in the current mode. */
  set(value: unknown): void {
    this.value = value; this.error = null; this.raw = undefined; this.selected = [];
    this.mark(); this.writeDoc(this.display()); this.paint();
  }
  /** Show a document: an editable view keeps it as typed; a read-only one shows it in its mode. */
  setText(text: string): void {
    const p = parseJson(text);
    this.value = p.ok ? p.value : undefined; this.error = p.ok ? null : p.error; this.raw = this.o.editable ? undefined : text; this.selected = [];
    this.mark(); this.writeDoc(this.o.editable ? text : this.display()); this.paint();
  }
  /** The document as the reader sees it (an input's text). */
  text(): string { return this.view.state.doc.toString(); }
  private display(): string {
    if (this.error !== null) return this.raw ?? this.text();
    // a text given byte for byte (the server's own print) stays so in Compact
    return this.mode === 'compact' && this.raw !== undefined && !this.raw.includes('\n') ? this.raw : formatJson(this.value, this.mode);
  }
  private writeDoc(s: string): void {
    if (s === this.text()) return;
    this.writing = true;
    try { this.view.dispatch({ changes: { from: 0, to: this.view.state.doc.length, insert: s } }); } finally { this.writing = false; }
  }
  /** Parse an input as it stands; false (and the reason named) when it is not JSON. */
  private reparse(typed = false): boolean {
    if (!this.o.editable) return this.error === null;
    const p = parseJson(this.text());
    this.error = p.ok ? null : p.error;
    if (p.ok) this.value = p.value;
    this.mark();
    if (typed) this.note(); else this.paintBar();
    return p.ok;
  }
  private mark(): void {
    const d = this.root.dataset;
    const s = this.error === null ? JSON.stringify(this.value) ?? 'null' : '';
    if (this.error === null && s.length <= DATA_MAX) d.json = s; else delete d.json;
    if (this.error === null) delete d.jsonError; else d.jsonError = this.error;
  }

  // ---------- mode ----------
  /** Show the view as `m`; `own` is the reader's choice on this view, which the global switch then leaves. */
  setMode(m: JsonMode, own = false): void {
    if (this.own && !own) return;
    if (own) this.own = true;
    if (this.o.editable && !this.reparse()) { this.note(); return; }
    this.mode = m;
    if (m !== 'tree') this.writeDoc(this.display());
    this.paint();
  }
  private paintBar(): void {
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-json-mode-btn]')) b.setAttribute('aria-pressed', String(b.dataset.jsonModeBtn === this.mode));
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-depth]')) b.setAttribute('aria-pressed', String(Number(b.dataset.depth) === (this.depth > 50 ? 0 : this.depth)));
  }
  private paint(): void {
    this.paintBar();
    const tree = this.mode === 'tree';
    this.root.dataset.jsonMode = this.mode;
    this.cmBox.hidden = tree; this.treeBox.hidden = !tree;
    this.forPretty.hidden = this.mode !== 'pretty'; this.forTree.hidden = !tree;
    if (tree) this.renderTree(); else { this.view.requestMeasure(); this.cursorPath(); }
    this.note();
  }
  private note(): void {
    const bad = this.error !== null && this.error !== EMPTY;
    const n = this.error === EMPTY ? 'empty' : this.error !== null ? `not JSON: ${this.error}` : this.query && this.mode === 'tree' ? `${this.matches.size}${this.matches.size >= 400 ? '+' : ''} matches`
      : `${countNodes(this.value).toLocaleString('en')} nodes · ${(JSON.stringify(this.value) ?? '').length.toLocaleString('en')} bytes`;
    this.noteEl.textContent = n;
    this.noteEl.classList.toggle('text-red-700', bad);
    this.noteEl.classList.toggle('dark:text-red-400', bad);
  }
  private showPath(segs: Seg[]): void { const p = formatPath(segs); this.pathEl.textContent = p; this.pathEl.title = p; }
  private cursorPath(): void {
    if (this.mode === 'tree') return;
    this.selected = this.error === null ? pathAt(this.view.state, this.view.state.selection.main.from) : [];
    this.showPath(this.selected);
  }

  // ---------- the tree ----------
  private expanded(k: string, segs: Seg[]): boolean {
    if (this.hits.has(k) || this.open.has(k)) return true;
    return !this.shut.has(k) && segs.filter((s) => s !== EMBED).length < this.depth;
  }
  /** Render the tree as far as it is open, the selection kept. */
  renderTree(): void {
    if (this.error !== null) { this.treeBox.replaceChildren(h('p', { class: 'p-2' }, this.error === EMPTY ? 'Empty.' : `Not JSON: ${this.error}`)); return; }
    const found = this.query.trim() ? searchJson(this.value, this.query) : [];
    this.hits = new Set(found.flatMap((segs) => segs.map((_, i) => segKey(segs.slice(0, i)))));
    this.matches = new Set(found.map(segKey));
    const group = h('div', { role: 'group' });
    this.treeBox.replaceChildren(group);
    this.node(group, null, this.value, [], 1);
    if (this.mode === 'tree') this.note();
    this.focusRow(this.rowFor(this.selected) ?? this.treeBox.querySelector('[role=treeitem]'), false);
  }
  private rowFor(segs: Seg[]): HTMLElement | null {
    const k = segKey(segs);
    return [...this.treeBox.querySelectorAll<HTMLElement>('[role=treeitem]')].find((r) => r.dataset.k === k) ?? null;
  }
  private node(parent: HTMLElement, key: Seg | null, v: unknown, segs: Seg[], level: number): void {
    const k = segKey(segs);
    const branch = isBranch(v), open = branch && this.expanded(k, segs);
    const item = h('div', { role: 'treeitem', 'aria-level': String(level), 'aria-selected': 'false', tabindex: '-1', 'data-k': k, ...(branch ? { 'aria-expanded': String(open) } : {}) });
    (item as HTMLElement & { segs?: Seg[] }).segs = segs;
    const label = key === EMBED ? h('span', { class: 'px-1 rounded bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-200', 'data-json-embedded': '' }, 'JSON in a string')
      : key === null ? h('span', { class: 'text-gray-700 dark:text-gray-300' }, '$') : typeof key === 'number' ? h('span', { class: 'text-gray-700 dark:text-gray-300' }, String(key))
        : h('span', { class: 'text-sky-800 dark:text-sky-300' }, key);
    item.append(h('div', { class: `jv-row flex items-baseline gap-1 px-1 rounded cursor-pointer whitespace-nowrap ${this.matches.has(k) ? 'jv-hit' : ''}`, style: `padding-inline-start:${(level - 1) * 14 + 4}px` },
      h('span', { class: 'jv-caret inline-block w-3 text-center shrink-0 text-gray-700 dark:text-gray-300', 'aria-hidden': 'true' }, branch ? (open ? '▾' : '▸') : ''),
      label, key === EMBED ? '' : h('span', { class: 'text-gray-700 dark:text-gray-300' }, ':'), this.preview(v, open)));
    parent.append(item);
    if (!open) return;
    const group = h('div', { role: 'group' });
    item.append(group);
    const kids = children(v), page = this.pages.get(k) ?? PAGE;
    for (const [ck, cv] of kids.slice(0, page)) this.node(group, ck, cv, [...segs, ck], level + 1);
    if (kids.length <= page) return;
    const more = h('button', { type: 'button', class: `${TOOL} my-0.5`, style: `margin-inline-start:${level * 14 + 4}px`, 'data-json-more': k }, `Show ${Math.min(PAGE, kids.length - page)} more of ${kids.length - page}`);
    more.addEventListener('click', (e) => { e.stopPropagation(); this.pages.set(k, page + PAGE); this.selected = segs; this.renderTree(); });
    group.append(h('div', { role: 'none' }, more));
  }
  private preview(v: unknown, open: boolean): HTMLElement {
    const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);
    if (embedded(v) !== undefined || typeof v === 'string') return h('span', { class: 'min-w-0 truncate text-green-800 dark:text-green-300' }, JSON.stringify(cut(v as string, embedded(v) ? 60 : 200)));
    if (Array.isArray(v)) return h('span', { class: 'text-gray-700 dark:text-gray-300' }, open ? '[' : `[${v.length}]`);
    if (v !== null && typeof v === 'object') { const ks = Object.keys(v); return h('span', { class: 'min-w-0 truncate text-gray-700 dark:text-gray-300' }, open ? '{' : `{${cut(ks.join(', '), 60)}}`); }
    return h('span', { class: typeof v === 'number' ? 'text-blue-700 dark:text-blue-300' : 'text-red-700 dark:text-red-300' }, JSON.stringify(v) ?? 'null');
  }
  private toggle(item: HTMLElement, want?: boolean): void {
    if (!item.hasAttribute('aria-expanded')) return;
    const k = item.dataset.k!, on = want ?? item.getAttribute('aria-expanded') !== 'true';
    (on ? this.open : this.shut).add(k); (on ? this.shut : this.open).delete(k);
    this.selected = (item as HTMLElement & { segs?: Seg[] }).segs!;
    this.renderTree();
    this.focusRow(this.rowFor(this.selected));
  }
  private focusRow(item: HTMLElement | null, focus = true): void {
    if (!item) return;
    for (const r of this.treeBox.querySelectorAll<HTMLElement>('[role=treeitem]')) {
      const on = r === item;
      r.setAttribute('aria-selected', String(on)); r.tabIndex = on ? 0 : -1;
      r.firstElementChild?.classList.toggle('jv-sel', on);
    }
    this.selected = (item as HTMLElement & { segs?: Seg[] }).segs!;
    this.showPath(this.selected);
    if (focus) { item.focus({ preventScroll: true }); item.firstElementChild?.scrollIntoView({ block: 'nearest' }); }
  }
  private onKey(e: KeyboardEvent): void {
    const rows = [...this.treeBox.querySelectorAll<HTMLElement>('[role=treeitem]')];
    const cur = this.treeBox.querySelector<HTMLElement>('[aria-selected=true]') ?? rows[0];
    const i = rows.indexOf(cur), exp = cur?.getAttribute('aria-expanded');
    const go = (r: HTMLElement | null | undefined) => this.focusRow(r ?? cur);
    const keys: Record<string, () => void> = {
      ArrowDown: () => go(rows[i + 1]), ArrowUp: () => go(rows[i - 1]), Home: () => go(rows[0]), End: () => go(rows[rows.length - 1]),
      ArrowRight: () => (exp === 'false' ? this.toggle(cur, true) : go(exp === 'true' ? rows[i + 1] : cur)),
      ArrowLeft: () => (exp === 'true' ? this.toggle(cur, false) : go(cur.parentElement?.closest<HTMLElement>('[role=treeitem]'))),
      Enter: () => this.reveal(this.selected), ' ': () => this.reveal(this.selected),
    };
    if (!cur || !keys[e.key] || e.target !== cur) return;
    // the page's own keys (the next plate, the theme) never see a key the tree used
    e.preventDefault(); e.stopPropagation();
    keys[e.key]();
  }
  /** Select the node at `segs` in the tree (opened to it) and focus it. */
  focusSelected(segs: Seg[]): void {
    this.selected = segs; this.paintBar(); this.renderTree();
    this.focusRow(this.rowFor(segs) ?? this.treeBox.querySelector<HTMLElement>('[role=treeitem]'));
  }
  /** Show a node in the document: Pretty, with its value selected and its path in the status line. */
  reveal(segs: Seg[]): void {
    this.own = true; this.mode = 'pretty';
    this.writeDoc(this.display()); this.paint();
    const r = rangeOfPath(this.view.state, segs);
    if (r) this.view.dispatch({ selection: { anchor: r.from, head: r.to }, effects: EditorView.scrollIntoView(r.from, { y: 'center' }) });
    this.view.focus();
    this.selected = segs; this.showPath(segs);
  }

  // ---------- the toolbar ----------
  private async onClick(e: MouseEvent): Promise<void> {
    const t = e.target as HTMLElement;
    const row = t.closest<HTMLElement>('.jv-row'), b = t.closest<HTMLElement>('button');
    if (row && this.treeBox.contains(row)) {
      const item = row.parentElement!;
      if (t.closest('.jv-caret') || e.detail === 2) this.toggle(item); else this.focusRow(item);
      return;
    }
    if (!b || !this.root.contains(b) || b.dataset.jsonMore !== undefined) return;
    const m = parseMode(b.dataset.jsonModeBtn), act = b.dataset.jsonAct;
    if (m) this.setMode(m, true);
    else if (act === 'depth') { this.depth = Number(b.dataset.depth) || 99; this.open.clear(); this.shut.clear(); this.paintBar(); this.renderTree(); } else if (act === 'fold') foldAll(this.view);
    else if (act === 'unfold') unfoldAll(this.view);
    else if (act === 'copypath') await copy(b, formatPath(this.selected));
    else if (act === 'copyjson') { const v = this.error === null ? valueAt(this.value, this.selected) : undefined; await copy(b, v === undefined ? this.text() : prettyJson(v)); } else if (act === 'max') maximizeJson(this.error === null ? { value: this.value } : { text: this.text() }, `${this.o.title ?? 'JSON'} · ${formatPath(this.selected)}`, this.selected);
  }

  /** Stop listening and free the editor. */
  destroy(): void {
    window.removeEventListener(MODE_EVENT, this.onGlobal);
    this.view.destroy();
  }
}

async function copy(b: HTMLElement, text: string): Promise<void> {
  const label = b.textContent;
  try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } catch { b.textContent = 'Copy refused'; }
  setTimeout(() => { b.textContent = label; }, 1400);
}

/** Mount a view into `host` (its children replaced). */
export function mountJsonView(host: HTMLElement, o: JsonViewOptions): JsonView {
  const v = new JsonView(o);
  host.replaceChildren(v.root);
  return v;
}

let dialog: HTMLDialogElement | null = null;
let dialogView: JsonView | null = null;
let back: HTMLElement | null = null;

/** Open a value full screen in its own view, as a tree at `segs`; Escape or Close returns the focus. */
export function maximizeJson(src: { value?: unknown; text?: string }, title: string, segs: Seg[] = []): JsonView {
  back = document.activeElement as HTMLElement | null;
  if (!dialog) {
    const close = h('button', { type: 'button', class: TOOL, 'data-json-close': '' }, 'Close');
    const d = h('dialog', { class: 'ag-json-dialog m-0 p-0 w-dvw max-w-none h-dvh max-h-none bg-white text-gray-900 backdrop:bg-gray-900/60 dark:bg-gray-800 dark:text-gray-100', 'aria-labelledby': 'json-dialog-title', 'data-json-dialog': '' },
      h('div', { class: 'flex flex-col h-full' },
        h('div', { class: 'flex items-center gap-2 px-4 py-2 border-b border-gray-200 dark:border-gray-700' },
          h('h2', { id: 'json-dialog-title', class: 'flex-1 min-w-0 m-0 font-mono text-sm font-semibold truncate' }), close),
        h('div', { class: 'flex-1 min-h-0 p-2', 'data-json-dialog-body': '' })));
    close.addEventListener('click', () => d.close());
    // Escape closes the dialog only: the page around it (a maximized shell, the IDE) keeps its state
    d.addEventListener('keydown', (e) => { if (e.key === 'Escape') e.stopPropagation(); });
    d.addEventListener('close', () => { dialogView?.destroy(); dialogView = null; back?.focus(); });
    document.body.append(d);
    dialog = d;
  }
  dialog.querySelector('h2')!.textContent = title;
  dialog.showModal();
  dialogView = mountJsonView(dialog.querySelector<HTMLElement>('[data-json-dialog-body]')!, { ...src, title, mode: 'tree', maximize: false, fill: true });
  dialogView.depth = Math.max(3, segs.length + 1);
  dialogView.focusSelected(segs);
  return dialogView;
}
