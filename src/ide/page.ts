// The IDE of a plate (#/ide/<plate>, ADR 0019): the plate's real sources, as the build found them
// (sources/plates/<id>.json, src/ide/sources.ts), in a full-viewport editor. Left, the file tree
// with each file's provenance; centre, tabs over a CodeMirror editor with every language
// highlighted (src/ide/languages.ts) and each Markdown file rendered (src/ide/markdown.ts);
// right, the outline and the inspector (why the file belongs to the plate, what wrote it, whether
// its bytes match the build's record); bottom, the run panel, where the plate's Rhai package is
// edited and run in the lab module (the Rust runtime compiled to wasm, src/livebook/worker.ts)
// with the real output and the real errors, beside the command that runs it natively. Dark by
// default; the file, the theme, the view and the maximised editor live in the URL; Escape steps
// back. Flowbite Pro classes throughout. Text from a file or a reply is set as text, never markup;
// the rendered documents are the renderer's own escaped output. The run's output, the rendered
// documents' code blocks and their front matter are the terminal shell's (src/ui/shell.ts, ADR
// 0024): the run panel's terminal is a shell whose prompt runs the edited package too.
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap, type CompletionContext } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { bracketMatching, foldGutter, foldKeymap, indentOnInput, syntaxHighlighting } from '@codemirror/language';
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search';
import { EditorState, type Extension } from '@codemirror/state';
import { drawSelection, EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from '@codemirror/view';
import { siteHighlighter } from './highlighter';
import { faultRange, formatEditor, rhaiAssist, type Analysis, type Ask } from './rhai-assist';
import codeDocs from 'virtual:code-docs';
import { LANG } from '../core/base';
import { CATALOGUE, entry } from '../core/catalogue';
import { ANSWER_MS, heard } from '../core/offline';
import { readInReach } from '../core/reach';
import { RHAI_KEYWORDS } from '../livebook/editor';
import { loadContract } from '../contract/load';
import { workerClient, type LabClient } from '../livebook/client';
import { siteBase } from '../mcp/card';
import { mountContractPanel, type ContractPanel } from './contract-panel';
import { renderDiagrams } from './diagrams';
import { renderFigures } from './figures';
import { languageOf } from './languages';
import { diagramHtml, relationsDiagram } from './markdown';
import { anchor, docsFile, linker, nameIndex, NO_TOOL, REPO, toolHref, type Name } from './links';
import { docLang, ideQueryString, localeDocs, NAMES_FILE_PATH, outline, parseIdeQuery, provenanceNote, rhaiDriver, runCommands, type Symbol } from './model';
import { plateFile, type PlateSources, type Provenance, type SourceFile } from './sources';
import { AWAY, LOST } from './try';
import { mountJsonView, type JsonView } from '../ui/json-view';
import { codeBlock, mountShell, renderDoc, rhaiRunner, type Shell } from '../ui/shell';
import { BADGE, PROVENANCE, type RunOutcome } from '../ui/shell-model';

import { BTN, BTN_PRIMARY, h, LINK, MUTED, NOTE, PANEL_H, type Attrs } from './ui';

const NO_PROOF = { label: 'no proof yet', cls: 'bg-neutral-primary-medium text-body-strong border border-gray' };

const badge = (p: Provenance, extra: Attrs = {}) => h('span', { class: `${BADGE} ${PROVENANCE[p].cls}`, 'data-provenance': p, ...extra }, PROVENANCE[p].label);

export interface IdeOptions {
  id: string;
  query: string;
  writeLink(query: string): void;
  /** Leave the IDE (Escape, the back link): the plate's own page. */
  leave(): void;
}

export interface IdePage {
  /** The route changed inside the IDE (a document's heading link, a file link). */
  update(query: string): void;
  unmount(): void;
}

interface Tab { path: string; state: EditorState | null; text: string; original: string; record: SourceFile | null }

/** The virtual file of the plate as it runs: computed in the browser when its tab opens. */
const runtimePath = (id: string) => `runtime/${id}.plate.json`;

export function mountIde(host: HTMLElement, opts: IdeOptions): IdePage {
  const base = siteBase();
  const e = entry(opts.id);
  let st = parseIdeQuery(opts.query);
  let data: PlateSources | null = null;
  let names: Name[] = [];
  const tabs: Tab[] = [];
  let active: Tab | null = null;
  let lab: LabClient | null = null;
  let contract: ContractPanel | null = null;
  const sourceListeners: (() => void)[] = [];
  const alive = new AbortController();
  const wasDark = document.documentElement.classList.contains('dark');
  const wasOverflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = 'hidden';

  const write = () => opts.writeLink(ideQueryString(st));
  const applyTheme = () => {
    document.documentElement.classList.toggle('dark', st.theme === 'dark');
    root.dataset.ideTheme = st.theme;
    themeBtn.setAttribute('aria-label', st.theme === 'dark' ? 'Switch the IDE to light' : 'Switch the IDE to dark');
    themeBtn.textContent = st.theme === 'dark' ? 'Light' : 'Dark';
  };

  // the shell: toolbar, three columns, the run panel and a status bar
  const title = h('span', { class: 'font-semibold text-heading truncate', 'data-ide-title': '' }, ...(e ? [h('span', {}, `PL. ${e.no}`), ` ${e.title}`] : [opts.id]));
  const back = h('a', { href: `#/p/${encodeURIComponent(opts.id)}`, class: BTN, 'data-ide-back': '', title: 'Back to the plate (Escape)' }, '← Plate');
  const treeBtn = h('button', { type: 'button', class: `${BTN} lg:hidden`, 'data-ide-toggle': 'tree', 'aria-expanded': 'false', 'aria-controls': 'ide-tree', onclick: () => toggleSide('tree') }, 'Files');
  const inspBtn = h('button', { type: 'button', class: `${BTN} lg:hidden`, 'data-ide-toggle': 'inspector', 'aria-expanded': 'false', 'aria-controls': 'ide-inspector', onclick: () => toggleSide('inspector') }, 'Inspect');
  const maxBtn = h('button', { type: 'button', class: BTN, 'data-ide-max': '', 'aria-pressed': 'false', onclick: () => { st.max = !st.max; applyMax(); write(); } }, 'Maximize');
  const themeBtn = h('button', { type: 'button', class: BTN, 'data-ide-theme-toggle': '', onclick: () => { st.theme = st.theme === 'dark' ? 'light' : 'dark'; applyTheme(); write(); void renderDiagrams(preview); } });
  const fullBtn = h('button', { type: 'button', class: `${BTN} max-sm:hidden`, 'data-ide-fullscreen': '', onclick: () => void fullscreen() }, 'Full screen');
  // the documents' language (rule project.bilingual-algorithm-docs): shown when the package has its
  // documents in more than one language; switching opens the other document and leaves the run,
  // the input, the mode and the step where they are (nothing is remounted)
  const langGroup = h('div', { class: 'hidden inline-flex rounded-lg shadow-xs', role: 'group', 'aria-label': 'Language of the documents', 'data-ide-lang-switch': '' });
  // one row from sm up; on a phone the title keeps the first row and the actions wrap below it
  const toolbar = h('header', { class: 'flex flex-wrap items-center gap-2 px-3 py-2 bg-neutral-primary-medium border-b border-default-medium' },
    back, h('div', { class: 'flex flex-col min-w-0 flex-1' }, title,
      h('span', { class: `${MUTED} truncate`, 'data-ide-subtitle': '' }, 'Code and docs · loading the sources…')),
    h('div', { class: 'flex flex-wrap items-center w-full gap-2 sm:w-auto', 'data-ide-actions': '' }, treeBtn, inspBtn, langGroup, maxBtn, themeBtn, fullBtn));

  const tree = h('nav', { id: 'ide-tree', class: 'ag-ide-side ag-ide-left flex-col w-64 shrink-0 overflow-y-auto bg-neutral-primary-medium border-r border-default-medium', 'aria-label': 'Files of the plate', 'data-ide-tree': '' });
  const tablist = h('div', { role: 'group', 'aria-label': 'Open files', class: 'flex shrink-0 overflow-x-auto bg-neutral-tertiary-soft border-b border-default-medium', 'data-ide-tabs': '' });
  const pathBar = h('div', { class: 'flex shrink-0 flex-wrap items-center gap-2 px-3 py-1.5 text-xs bg-neutral-primary-medium border-b border-default-medium', 'data-ide-pathbar': '' });
  const editorHost = h('div', { class: 'ag-editor ag-ide-editor flex-1 min-h-32 overflow-hidden', 'data-ide-editor': '' });
  const preview = h('article', { class: 'ag-markdown flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-8 bg-neutral-primary-soft hidden', 'data-ide-preview': '', tabindex: 0, 'aria-label': 'Rendered document' });
  // a JSON file, shown as the JSON view (Compact, Pretty, Tree); Source is the editor over its bytes
  const jsonPane = h('div', { class: 'flex flex-col flex-1 min-h-0 p-2 bg-neutral-primary-soft hidden', 'data-ide-json': '' });
  let jsonView: JsonView | null = null;
  const notice = h('div', { class: 'hidden p-3 m-3 text-sm text-red-800 rounded-lg bg-red-50 dark:bg-neutral-secondary-medium dark:text-red-400', role: 'alert', 'data-ide-error-notice': '' });
  // what an unread record or file waits for without a network, in place of the document
  const away = h('p', { class: `hidden flex-1 p-4 ${MUTED}`, role: 'status', 'data-ide-away': '' });
  const runPanel = h('section', { class: 'ag-ide-run flex flex-col max-lg:flex-1 max-lg:min-h-0 lg:h-60 lg:shrink-0 overflow-y-auto bg-neutral-primary-medium border-t border-default-medium', 'aria-label': 'Run', 'data-ide-run': '' });
  const contractHost = h('div', { class: 'contents', 'data-ide-contract-host': '' });
  // below lg one area has the screen: the document, its contract or its run (app.css reads data-area)
  const areaBtns = ([['document', 'Document'], ['contract', 'Contract'], ['run', 'Run']] as const).map(([area, label]) =>
    h('button', { type: 'button', class: 'btn-segment flex-1', 'data-ide-area': area, 'aria-pressed': String(area === 'document'), ...(area === 'contract' ? { hidden: true } : {}), onclick: () => showArea(area) }, label));
  const areas = h('div', { class: 'btn-group p-2 lg:hidden bg-neutral-primary-medium border-b border-default-medium', role: 'group', 'aria-label': 'Area' }, ...areaBtns);
  const documentArea = h('div', { class: 'ag-ide-document flex flex-col flex-1 min-h-0 lg:min-h-52' }, tablist, pathBar, notice, away, editorHost, preview, jsonPane);
  const centre = h('div', { class: 'flex flex-col flex-1 min-w-0 min-h-0' }, areas, documentArea, contractHost, runPanel);
  const outlineList = h('ul', { class: 'px-2 pb-2 space-y-0.5 sentence', 'data-ide-outline': '' });
  const inspector = h('div', { class: 'px-3 pb-3 space-y-2 text-xs text-body-strong', 'data-ide-inspector-body': '' });
  const aside = h('aside', { id: 'ide-inspector', class: 'ag-ide-side ag-ide-right flex-col w-72 shrink-0 overflow-y-auto bg-neutral-primary-medium border-l border-default-medium', 'aria-label': 'Outline and inspector', 'data-ide-inspector': '' },
    h('h2', { class: PANEL_H }, 'Inspector'), inspector, h('h2', { class: PANEL_H }, 'Outline'), outlineList);
  const status = h('footer', { class: 'flex items-center gap-3 px-3 py-1 font-mono text-xs text-body-muted bg-neutral-tertiary-soft border-t border-default-medium', 'data-ide-status': '', 'aria-live': 'polite' });
  const body = h('div', { class: 'relative flex flex-1 min-h-0' }, tree, centre, aside);
  const root = h('div', { class: 'ag-ide fixed inset-0 z-[60] flex flex-col bg-neutral-secondary-soft text-heading', 'data-ide': '', 'data-area': 'document', 'data-ide-plate': opts.id, role: 'application', 'aria-label': `Code and docs of ${e?.title ?? opts.id}` }, toolbar, body, status);
  host.replaceChildren(root);
  applyTheme();

  // named from its first paint: each file's own state renames it once its text has arrived
  const view = new EditorView({ parent: editorHost, extensions: EditorView.contentAttributes.of({ 'aria-label': `Code of ${e?.title ?? opts.id}` }) });
  // the editor scrolls inside its pane: its scroller takes the focus too, so keys can scroll it
  view.scrollDOM.tabIndex = 0;

  function showArea(area: string) {
    root.dataset.area = area;
    for (const b of areaBtns) b.setAttribute('aria-pressed', String(b.dataset.ideArea === area));
    view.requestMeasure();
  }
  function toggleSide(which: 'tree' | 'inspector') {
    const el = which === 'tree' ? tree : aside;
    const btn = which === 'tree' ? treeBtn : inspBtn;
    const open = !el.hasAttribute('data-open');
    for (const [x, b] of [[tree, treeBtn], [aside, inspBtn]] as const) { x.removeAttribute('data-open'); b.setAttribute('aria-expanded', 'false'); }
    if (open) { el.setAttribute('data-open', ''); btn.setAttribute('aria-expanded', 'true'); }
  }
  const closeSides = () => { for (const [x, b] of [[tree, treeBtn], [aside, inspBtn]] as const) { x.removeAttribute('data-open'); b.setAttribute('aria-expanded', 'false'); } };
  const applyMax = () => {
    root.toggleAttribute('data-max', st.max);
    maxBtn.setAttribute('aria-pressed', String(st.max));
    maxBtn.textContent = st.max ? 'Restore' : 'Maximize';
  };
  applyMax();
  async function fullscreen() {
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined);
    else await root.requestFullscreen?.().catch(() => undefined);
  }

  const onKey = (ev: KeyboardEvent) => {
    if (ev.key !== 'Escape' || ev.defaultPrevented) return;
    if (document.fullscreenElement) return;
    if (tree.hasAttribute('data-open') || aside.hasAttribute('data-open')) { closeSides(); ev.preventDefault(); return; }
    if (contract?.maximised()) { contract.restore(); ev.preventDefault(); return; }
    if (st.max) { st.max = false; applyMax(); write(); ev.preventDefault(); return; }
    ev.preventDefault();
    opts.leave();
  };
  window.addEventListener('keydown', onKey);

  const fail = (text: string) => { notice.textContent = text; notice.classList.remove('hidden'); };
  /** What could not be read, and a button that reads it again. */
  const failRead = (kind: 'record' | 'file', what: string, err: unknown, again: () => void) => {
    const why = err instanceof Error ? err.message : String(err);
    fail(LOST[LANG][kind](what, /^no answer in /.test(why) ? LOST[LANG].silent : why));
    notice.append(' ', h('button', { type: 'button', class: `${BTN} min-h-11! ml-2`, 'data-ide-again': '', onclick: () => { notice.classList.add('hidden'); again(); } }, LOST[LANG].again));
  };
  const sayAway = (why: 'record' | 'file' | null) => { away.textContent = why ? AWAY[LANG][why] : ''; away.classList.toggle('hidden', !why); };

  // ---------- the editor ----------
  const cursor = h('span', { 'data-ide-cursor': '' }, 'Ln 1, Col 1');
  const statusLang = h('span', { 'data-ide-lang': '' });
  const statusRev = h('span', { class: 'ml-auto truncate', 'data-ide-revision': '' });
  // hidden until the script is analysed: until then it has nothing to say, and so no name
  const statusFault = h('button', { type: 'button', class: 'truncate enabled:underline disabled:cursor-default', 'data-ide-fault': 'unknown', disabled: true, hidden: true }) as HTMLButtonElement;
  status.append(cursor, statusLang, statusFault, statusRev);

  const completeRhai = (ctx: CompletionContext) => {
    const word = ctx.matchBefore(/\w*/);
    if (!word || (word.from === word.to && !ctx.explicit)) return null;
    const fns = [...ctx.state.doc.toString().matchAll(/\bfn\s+(\w+)/g)].map((m) => m[1]);
    return { from: word.from, options: [...new Set(fns)].map((f) => ({ label: f, type: 'function', boost: 2 })).concat(RHAI_KEYWORDS.map((k) => ({ label: k, type: 'keyword', boost: 0 }))) };
  };
  const askLab: Ask = (req) => (lab ??= workerClient()).ask(req);
  /** The edited script's first error in the status line; choosing it goes there. */
  function showFault(a: Analysis | null) {
    const fault = a?.fault;
    statusFault.dataset.ideFault = !a ? 'unknown' : fault ? 'error' : 'none';
    statusFault.textContent = !a ? '' : fault ? `Line ${fault.line}: ${fault.message}` : 'No problems';
    statusFault.disabled = !fault;
    statusFault.hidden = !a;
    statusFault.onclick = () => {
      if (!fault) return;
      showArea('document');
      view.dispatch({ selection: { anchor: faultRange(view.state.doc.toString(), fault).from }, scrollIntoView: true });
      view.focus();
    };
  }
  function extensions(t: Tab): Extension[] {
    const editable = t.path === data?.plate.rhai;
    const lang = languageOf(t.record?.lang ?? 'json');
    const exts: Extension[] = [
      lineNumbers(), foldGutter(), highlightActiveLineGutter(), history(), drawSelection(), indentOnInput(), bracketMatching(),
      highlightActiveLine(), highlightSelectionMatches(), syntaxHighlighting(siteHighlighter),
      keymap.of([
        { key: 'Mod-Enter', run: () => { void run(); return true; } },
        ...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap, ...foldKeymap, ...completionKeymap, indentWithTab,
      ]),
      EditorView.contentAttributes.of({ 'aria-label': `${t.path}${editable ? '' : ' (read only)'}` }),
      EditorView.updateListener.of((u) => {
        if (u.selectionSet || u.docChanged) {
          const pos = u.state.selection.main.head;
          const line = u.state.doc.lineAt(pos);
          cursor.textContent = `Ln ${line.number}, Col ${pos - line.from + 1}`;
        }
        if (u.docChanged && active === t) { t.text = u.state.doc.toString(); markTab(t); renderOutline(); if (t.path === data?.plate.rhai) for (const f of sourceListeners) f(); }
      }),
    ];
    if (lang) exts.push(lang);
    if (editable) exts.push(closeBrackets(), autocompletion({ override: [completeRhai] }), rhaiAssist({ ask: askLab, onAnalysis: showFault }));
    else exts.push(EditorState.readOnly.of(true));
    return exts;
  }

  // ---------- the tree ----------
  function renderTree() {
    if (!data) return;
    const groups = new Map<string, SourceFile[]>();
    for (const path of data.plate.files) {
      const f = data.files[path];
      const dir = path.split('/').slice(0, -1).join('/');
      groups.set(dir, [...(groups.get(dir) ?? []), f]);
    }
    const dirs = [...groups.keys()].sort();
    const list = h('ul', { class: 'pb-3 sentence' });
    for (const dir of dirs) {
      const files = groups.get(dir)!;
      const items = h('ul', { class: 'mb-1' });
      for (const f of files) items.append(treeItem(f));
      list.append(h('li', {}, h('details', { open: true, class: 'group' },
        h('summary', { class: 'px-3 py-1 font-mono text-xs text-body-muted truncate cursor-pointer select-none hover:bg-neutral-tertiary-medium', title: dir }, `${dir}/`),
        items)));
    }
    // the plate as it runs, computed when its tab opens
    const rt = runtimePath(opts.id);
    list.append(h('li', {}, h('details', { open: true },
      h('summary', { class: 'px-3 py-1 font-mono text-xs text-body-muted cursor-pointer select-none hover:bg-neutral-tertiary-medium' }, 'runtime/'),
      h('ul', {}, treeItem({ path: rt, url: '', lang: 'json', provenance: 'dynamic', role: 'plate', why: 'computed in this tab: the plate module loaded, its parameters and declarations as the page runs them', plates: 1 })))));
    // a proof, or the honest absence of one
    const proof = data.plate.lean4;
    list.append(h('li', { class: 'px-3 pt-2' }, proof
      ? h('span', { class: MUTED }, 'Lean 4 proof listed above')
      : h('div', { class: 'flex items-center justify-between gap-2', 'data-ide-lean4': 'none' },
        h('span', { class: 'font-mono text-xs text-body-muted' }, 'proofs/ (Lean 4)'),
        h('span', { class: `${BADGE} ${NO_PROOF.cls}`, 'data-provenance': 'lean4' }, NO_PROOF.label))));
    tree.replaceChildren(h('h2', { class: PANEL_H }, 'Files'), list, legend());
  }
  function treeItem(f: SourceFile) {
    const name = f.path.split('/').at(-1)!;
    return h('li', {}, h('button', {
      type: 'button', class: 'flex items-center w-full gap-2 py-1 pl-5 pr-2 text-left touch:min-h-11 hover:bg-neutral-tertiary-medium focus:outline-none focus:ring-2 focus:ring-primary-500 aria-[current=true]:bg-primary-50 dark:aria-[current=true]:bg-gray-700',
      'data-ide-file': f.path, 'data-provenance': f.provenance, title: `${f.path}: ${f.why}`,
      onclick: () => { void open(f.path); closeSides(); },
    }, h('span', { class: 'flex-1 min-w-0 font-mono text-xs truncate text-heading' }, name), badge(f.provenance)));
  }
  function legend() {
    const used = new Set(Object.values(data?.files ?? {}).map((f) => f.provenance));
    used.add('dynamic');
    return h('div', { class: 'px-3 py-3 mt-auto border-t border-default-medium', 'data-ide-legend': '' },
      h('p', { class: `${MUTED} mb-2` }, 'Provenance, derived from each file:'),
      h('ul', { class: 'space-y-1' }, ...(Object.keys(PROVENANCE) as Provenance[]).filter((p) => used.has(p))
        .map((p) => h('li', { class: 'flex items-start gap-2' }, badge(p), h('span', { class: MUTED }, provenanceNote(p))))));
  }
  const markTree = () => {
    for (const b of tree.querySelectorAll<HTMLElement>('[data-ide-file]')) b.setAttribute('aria-current', String(b.dataset.ideFile === active?.path));
  };

  // ---------- tabs ----------
  function renderTabs() {
    tablist.replaceChildren(...tabs.map((t) => {
      const name = t.path.split('/').at(-1)!;
      const sel = t === active;
      // a tab is two buttons side by side, never one inside the other (WCAG 4.1.2): open, close
      const close = h('button', { type: 'button', class: 'inline-flex items-center justify-center w-6 h-6 rounded touch:min-w-11 touch:min-h-11 hover:bg-neutral-quaternary-medium', 'aria-label': `Close ${name}`, 'data-ide-tab-close': t.path, onclick: () => closeTab(t) }, '×');
      const openBtn = h('button', {
        type: 'button', 'aria-current': sel ? 'true' : 'false', title: t.path, class: 'inline-flex items-center gap-1 py-1.5 pl-3 font-mono text-xs touch:min-h-11',
        onclick: () => void open(t.path),
      }, h('span', { 'data-ide-tab-name': '' }, name), h('span', { class: 'text-primary-600', 'data-ide-modified': t.text !== t.original ? 'true' : 'false' }, t.text !== t.original ? '●' : ''));
      return h('div', {
        'data-ide-tab': t.path,
        class: `flex items-center shrink-0 gap-1 pr-1.5 border-r border-default-medium ${sel ? 'bg-neutral-primary-medium text-heading' : 'text-body-muted hover:bg-neutral-quaternary'}`,
      }, openBtn, close);
    }));
  }
  const markTab = (t: Tab) => {
    const dot = tablist.querySelector<HTMLElement>(`[data-ide-tab="${CSS.escape(t.path)}"] [data-ide-modified]`);
    if (dot) { const m = t.text !== t.original; dot.dataset.ideModified = String(m); dot.textContent = m ? '●' : ''; }
  };
  function closeTab(t: Tab) {
    const i = tabs.indexOf(t);
    tabs.splice(i, 1);
    if (active === t) {
      active = null;
      const next = tabs[Math.max(0, i - 1)];
      if (next) void open(next.path); else { sayAway(null); st.file = ''; write(); renderTabs(); }
    } else renderTabs();
  }

  // ---------- opening a file ----------
  async function fetchText(f: SourceFile, waiting: () => void): Promise<string> {
    const r = await readInReach(new URL(f.url, base).href, alive.signal, waiting);
    if (!r.ok) throw new Error(`${f.url}: HTTP ${r.status}`);
    return r.text();
  }
  async function runtimeText(): Promise<string> {
    const { loadPlate } = await import('../registry');
    const p = await loadPlate(opts.id);
    if (!p) return JSON.stringify({ id: opts.id, note: 'not a live plate: nothing runs' }, null, 2);
    return `${JSON.stringify(p, (_k, v) => (typeof v === 'function' ? undefined : v), 2)}\n`;
  }
  /** The tabs being read, each once however often it is shown meanwhile, and whether it waits for the network. */
  const reading = new Map<Tab, { waits: boolean; done: Promise<void> }>();
  function read(t: Tab): Promise<void> {
    if (t.state) return Promise.resolve();
    const now = reading.get(t);
    if (now) return now.done;
    const it = { waits: false, done: Promise.resolve() };
    it.done = (async () => {
      const text = await (t.record ? fetchText(t.record, () => { it.waits = true; if (active === t) waitFor(t); }) : runtimeText());
      t.text = text;
      t.original = text;
      const sum = t.record?.sha256;
      t.record ??= { path: t.path, url: '', lang: 'json', provenance: 'dynamic', role: 'plate', why: 'computed in this tab from the plate module the page loads', plates: 1 };
      t.state = EditorState.create({ doc: text, extensions: extensions(t) });
      if (sum) void verify(t, text);
    })().finally(() => reading.delete(t));
    reading.set(t, it);
    return it.done;
  }
  /** The open tab waits: nothing of the tab shown before stands under its name. */
  function waitFor(t: Tab) {
    for (const pane of [editorHost, preview, jsonPane]) pane.classList.add('hidden');
    for (const part of [pathBar, outlineList, statusLang]) part.replaceChildren();
    renderInspector(t);
    sayAway('file');
  }
  async function open(path: string) {
    if (!data) return;
    // a tab whose text has not arrived has no state to keep: the view still holds the tab before it
    if (active?.state) active.state = view.state;
    let t = tabs.find((x) => x.path === path);
    const isRuntime = path === runtimePath(opts.id);
    const record = isRuntime ? null : data.files[path] ?? null;
    if (!record && !isRuntime) { fail(`${path} is not one of this plate's sources`); return; }
    if (!t) {
      t = { path, state: null, text: '', original: '', record };
      tabs.push(t);
    }
    active = t;
    showArea('document');
    st.file = path;
    const lang = docLang(path);
    if (lang) { st.lang = lang; markLang(); }
    if (!st.h) write();
    renderTabs();
    markTree();
    notice.classList.add('hidden');
    sayAway(null);
    if (!t.state) {
      const done = read(t);
      if (reading.get(t)?.waits) waitFor(t);
      try {
        await done;
      } catch (err) {
        if (alive.signal.aborted || active !== t) return;
        sayAway(null);
        failRead('file', path, err, () => void open(path));
        return;
      }
    }
    if (active !== t) return;
    sayAway(null);
    view.setState(t.state!);
    renderPathBar(t);
    renderInspector(t);
    renderOutline();
    renderRun();
    const md = t.record?.lang === 'markdown' && st.view === 'preview';
    const js = t.record?.lang === 'json' && st.view === 'preview';
    editorHost.classList.toggle('hidden', md || js);
    preview.classList.toggle('hidden', !md);
    jsonPane.classList.toggle('hidden', !js);
    jsonView?.destroy();
    jsonView = js ? mountJsonView(jsonPane, { text: t.text, title: t.path, fill: true }) : null;
    if (md) renderPreview(t);
    if (lang) preview.setAttribute('lang', lang);
    else preview.removeAttribute('lang');
    statusLang.textContent = t.record?.lang ?? '';
    statusFault.classList.toggle('hidden', t.path !== data?.plate.rhai);
    root.dataset.ideLoaded = t.path;
    if (t.path === data.plate.rhai) void mountScript();
  }

  // ---------- the documents' language ----------
  function renderLang() {
    const docs = localeDocs(data?.plate.files ?? []);
    langGroup.classList.toggle('hidden', docs.length < 2);
    langGroup.replaceChildren(...docs.map((d) => h('button', {
      type: 'button', lang: d.lang, 'data-ide-lang': d.lang, 'aria-pressed': 'false',
      class: 'btn-segment btn-xs',
      title: `The documents in ${d.lang === 'cs' ? 'Czech' : d.lang === 'en' ? 'English' : d.lang}`,
      onclick: () => { st.lang = d.lang; st.h = ''; void open(d.path); },
    }, d.lang.toUpperCase())));
    markLang();
  }
  function markLang() {
    langGroup.querySelectorAll<HTMLButtonElement>('[data-ide-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ideLang === st.lang)));
  }

  const integrity = new Map<string, 'match' | 'mismatch'>();
  async function verify(t: Tab, text: string) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
    integrity.set(t.path, hex === t.record?.sha256 ? 'match' : 'mismatch');
    if (active === t) renderInspector(t);
  }

  function renderPathBar(t: Tab) {
    const f = t.record!;
    const copy = h('button', { type: 'button', class: BTN, 'data-ide-copy-file': '', onclick: () => void copyText(t.text, copy, 'Copy') }, 'Copy');
    const format = t.path === data?.plate.rhai ? h('button', { type: 'button', class: BTN, 'data-ide-format': '', title: 'Format the script (Shift-Alt-F)', onclick: () => void formatEditor(view, askLab) }, 'Format') : null;
    const raw = f.url ? h('a', { href: new URL(f.url, base).href, class: `${LINK} link-tap`, target: '_blank', rel: 'noopener', 'data-ide-raw': '' }, 'Raw') : null;
    const gh = f.url.startsWith('sources/files/') ? h('a', { href: `${REPO}${f.path}`, class: `${LINK} link-tap`, target: '_blank', rel: 'noopener', 'data-ide-github': '' }, 'GitHub') : null;
    const toggle = f.lang === 'markdown' || f.lang === 'json' ? h('div', { class: 'inline-flex rounded-lg shadow-sm', role: 'group', 'aria-label': 'Show the document as' },
      ...(['preview', 'source'] as const).map((v) => h('button', {
        type: 'button', 'data-ide-view': v, 'aria-pressed': String(st.view === v),
        class: 'btn-segment btn-xs',
        onclick: () => { st.view = v; void open(t.path); write(); },
      }, v === 'source' ? 'Source' : f.lang === 'json' ? 'JSON view' : 'Rendered'))) : null;
    pathBar.replaceChildren(...[
      h('span', { class: 'font-mono text-heading break-all', 'data-ide-path': '' }, f.path),
      badge(f.provenance, { 'data-ide-badge': '' }),
      f.generator ? h('span', { class: MUTED, 'data-ide-generator': '' }, `by ${f.generator}`) : null,
      h('span', { class: 'flex-1' }), toggle, format, copy, raw, gh].filter((x): x is HTMLElement => x !== null));
  }

  function renderInspector(t: Tab) {
    const f = t.record!;
    const rows: [string, Node | string][] = [
      ['Provenance', h('span', { class: 'flex flex-wrap items-center gap-1' }, badge(f.provenance), provenanceNote(f.provenance))],
      ['Why it is here', f.why],
    ];
    if (f.generator) rows.push(['Written by', f.generator]);
    if (f.bytes !== undefined) rows.push(['Size', `${f.bytes.toLocaleString('en')} bytes`]);
    if (f.sha256) {
      const v = integrity.get(t.path);
      rows.push(['SHA-256', h('span', { class: 'font-mono break-all', 'data-ide-integrity': v ?? 'pending' },
        v === 'match' ? `${f.sha256.slice(0, 16)}… matches the build's record` : v === 'mismatch' ? 'differs from the build\'s record' : 'checking…')]);
    }
    if (f.plates > 1) rows.push(['Shared', `by ${f.plates.toLocaleString('en')} plates`]);
    if (f.role === 'mcp-tool') {
      const name = f.path.split('/').at(-1)!.replace(/\.json$/, '');
      rows.push(['Call it', h('a', { href: toolHref(name), class: LINK, 'data-ide-tool-link': name }, `#/mcp?tool=${name}`)]);
    }
    if (t.text !== t.original) rows.push(['Edited', 'in this tab only; the repository is unchanged']);
    inspector.replaceChildren(h('dl', { class: 'space-y-2' }, ...rows.map(([k, v]) => h('div', {},
      h('dt', { class: 'font-medium text-heading' }, k), h('dd', { class: 'break-words' }, v)))));
  }

  function renderOutline() {
    if (!active?.record) return;
    const md = active.record.lang === 'markdown' && st.view === 'preview';
    const syms: Symbol[] = outline(active.text, active.record.lang);
    outlineList.replaceChildren(...(syms.length ? syms.map((s) => h('li', {},
      h('button', {
        type: 'button', 'data-ide-symbol': s.name, class: 'w-full px-2 py-0.5 touch:min-h-11 text-left font-mono truncate rounded hover:bg-neutral-tertiary-medium',
        style: `padding-left:${0.5 + s.depth * 0.75}rem`, title: `${s.kind} ${s.name}, line ${s.line}`,
        onclick: () => (md && s.kind === 'heading' ? scrollHeading(s.name) : goLine(s.line)),
      }, h('span', { class: 'text-body-subtle' }, `${s.kind} `), s.name))) : [h('li', { class: `${MUTED} px-2` }, 'No symbols in this file')]));
  }
  function goLine(n: number) {
    if (!view.state.doc.lines) return;
    showArea('document');
    const line = view.state.doc.line(Math.min(Math.max(1, n), view.state.doc.lines));
    view.dispatch({ selection: { anchor: line.from }, effects: EditorView.scrollIntoView(line.from, { y: 'center' }) });
    view.focus();
  }
  function scrollHeading(text: string) {
    const el = [...preview.querySelectorAll<HTMLElement>('[data-heading]')].find((x) => x.textContent?.replace(/\s*#$/, '') === text);
    el?.scrollIntoView({ block: 'start' });
  }

  // ---------- rendered Markdown ----------
  function renderPreview(t: Tab) {
    const self = `#/p/${opts.id}`;
    const link = linker(names, { self, ids: CATALOGUE.entries.map((x) => x.id) });
    // a file is shown in the language it is written in
    const doc = h('div', { 'data-ide-doc': '', lang: /\bcs\.md$/.test(t.path) ? 'cs' : 'en', translate: 'no' });
    doc.innerHTML = renderDoc(t.text, { path: t.path, linker: link, anchorHref: (hid) => `#/ide/${encodeURIComponent(opts.id)}?${ideQueryString({ ...st, file: t.path, h: hid })}` }).html;
    preview.replaceChildren(doc, ...(t.path === data?.plate.docs ? [citedSection()] : [])); // what the page adds is in the page's language
    void renderFigures(preview);
    preview.querySelectorAll<HTMLAnchorElement>('[data-heading-link]').forEach((a) => a.addEventListener('click', (ev) => {
      ev.preventDefault();
      st.h = a.dataset.headingLink ?? '';
      write();
      document.getElementById(st.h)?.scrollIntoView({ block: 'start' });
    }));
    if (st.h) requestAnimationFrame(() => document.getElementById(st.h)?.scrollIntoView({ block: 'start' }));
  }
  /** The entry's cited sources and its related plates, derived from the catalogue. */
  function citedSection(): HTMLElement {
    const out = h('section', { 'data-ide-cited': '', class: 'pt-4 mt-6 border-t border-default-medium' },
      h('h2', {}, 'Cited sources and related plates'),
      h('p', { class: NOTE }, 'Derived from the plate\'s catalogue entry (the README.md of its folder or catalogue/entries, and catalogue/sources.yaml).'));
    if (!e) return out;
    const srcs = (CATALOGUE as unknown as { sources: { id: string; title: string; author?: string; year?: number; url?: string }[] }).sources;
    const cited = e.sources.map((c) => ({ c, s: srcs.find((x) => x.id === c.id) })).filter((x) => x.s);
    if (cited.length) {
      out.append(h('ul', {}, ...cited.map(({ c, s }) => {
        const label = `${s!.author ? `${s!.author}, ` : ''}${s!.title}${s!.year ? ` (${s!.year})` : ''}${c.ref ? `, ${c.ref}` : ''}`;
        return h('li', { 'data-ide-source': c.id, lang: 'en', translate: 'no' }, s!.url ? h('a', { href: s!.url, target: '_blank', rel: 'noopener' }, label) : label);
      })));
    }
    const rel = e.links.filter((l) => entry(l.to));
    if (rel.length) {
      const ul = h('ul', {});
      for (const l of rel) {
        const li = h('li', {});
        li.innerHTML = `${anchor({ href: `#/p/${l.to}`, title: l.reason || l.title, kind: 'plate' }, entry(l.to)!.title.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`))} <span class="${MUTED}">${l.title.toLowerCase()}</span>`;
        ul.append(li);
      }
      // the relations as a derived figure, each related plate a node that leads to its page
      const fig = relationsDiagram({ id: opts.id, title: e.title }, rel.map((l) => ({ to: l.to, relation: l.title.toLowerCase(), title: entry(l.to)!.title })));
      const drawn = h('div', { 'data-ide-relations': '' });
      drawn.innerHTML = diagramHtml(fig.src, { label: 'Mermaid · derived from the catalogue', links: fig.links, caption: `${e.title} and its related plates, derived from its catalogue entry` });
      out.append(h('h3', {}, 'Related plates'), drawn, ul);
    }
    return out;
  }

  // ---------- the run panel ----------
  const examples: { name: string; input: unknown }[] = [];
  let input = '';
  let inputView: JsonView | null = null;
  const runState = h('span', { class: `${BADGE} bg-neutral-tertiary-medium text-body-strong`, 'data-ide-run-status': 'idle' }, 'idle');
  // the terminal: a shell whose prompt runs the package as edited, beside the Run button
  const termHost = h('div', { class: 'min-w-0', 'data-ide-output': '' });
  let term: Shell | null = null;
  const editedRhai = () => tabs.find((x) => x.path === data?.plate.rhai)?.text ?? '';
  function terminal(): Shell {
    const pkg = data!.plate.rhai!.split('/').at(-2) ?? opts.id;
    term ??= mountShell(termHost, {
      id: 'ide', title: `algoglyph.${pkg} · the edited package`, files: [], height: 'h-64',
      runner: rhaiRunner(opts.id, `algoglyph.${pkg}`, editedRhai, () => (lab ??= workerClient())),
      state: st.shell, onState: (v) => { st.shell = v; write(); },
      greeting: ['Runs the package as edited, in the lab module. Type JSON, example or help.'],
    });
    return term;
  }
  const errorBox = h('div', { class: 'hidden p-2 text-xs text-red-800 rounded-lg bg-red-50 font-mono whitespace-pre-wrap dark:bg-neutral-secondary-soft dark:text-red-400', role: 'alert', 'data-ide-error': '' });

  function renderRun() {
    const rhaiPath = data?.plate.rhai;
    if (!active || !data) return;
    if (!rhaiPath || active.path !== rhaiPath) {
      runPanel.replaceChildren(h('h2', { class: PANEL_H }, 'Run'), h('div', { class: 'px-3 pb-3 space-y-2 text-xs text-body-strong', 'data-ide-run-help': '' }, ...runHelp()));
      return;
    }
    const cmds = runCommands(opts.id, rhaiPath, input || '{}');
    const runBtn = h('button', { type: 'button', class: BTN_PRIMARY, 'data-ide-run-button': '', onclick: () => void run(), title: 'Run (Ctrl/Cmd-Enter)' }, '▶ Run in the browser');
    const resetBtn = h('button', { type: 'button', class: BTN, 'data-ide-reset': '', onclick: () => resetRhai() }, 'Reset to the repository');
    const exBtns = examples.map((x, i) => h('button', { type: 'button', class: BTN, 'data-ide-example': x.name, onclick: () => setInput(JSON.stringify(x.input), i) }, x.name));
    // the input is an editable JSON view: Compact and Pretty reformat it, Ctrl/Cmd-Enter runs
    const inputHost = h('div', { class: 'min-w-0', 'data-ide-input': '' });
    inputView?.destroy();
    inputView = mountJsonView(inputHost, {
      text: input, editable: true, title: 'Input', maxHeight: '12rem', onRun: () => void run(),
      onChange: (text) => { input = text; cliHost.replaceChildren(command(runCommands(opts.id, rhaiPath, input).native, 'data-ide-cli')); },
    });
    const command = (text: string, hook: string) => codeBlock(text, 'shell', { label: 'Terminal', numbers: false, wrap: true, attrs: { [hook]: '' } });
    const cliHost = h('div', {}, command(cmds.native, 'data-ide-cli'));
    const copyScript = h('button', { type: 'button', class: BTN, 'data-ide-copy-script': '', onclick: () => void copyText(`${active!.text}\n${rhaiDriver(hasCheck)}`, copyScript, 'Copy script') }, 'Copy script');
    runPanel.replaceChildren(
      h('div', { class: 'flex flex-wrap items-center gap-2 px-3 pt-2' }, h('h2', { class: 'text-xs font-semibold tracking-wide text-body-muted uppercase' }, 'Run'), runBtn, resetBtn, runState),
      h('div', { class: 'grid gap-3 p-3 lg:grid-cols-2' },
        h('div', { class: 'min-w-0 space-y-2' },
          h('div', { class: 'flex flex-wrap items-center gap-1.5' }, h('span', { class: MUTED }, 'Input'), ...exBtns), inputHost,
          h('p', { class: NOTE }, 'Runs here: the edited script in the lab module (the Rust runtime compiled to wasm), op eval with input bound, as the native command below does.'),
          cliHost, h('div', { class: 'flex flex-wrap gap-2' }, copyScript),
          h('p', { class: NOTE }, 'Save the copied script as ', h('code', {}, cmds.file), ' first. The registered package, unedited: '),
          command(cmds.invoke, 'data-ide-cli-invoke')),
        h('div', { class: 'min-w-0 space-y-2' }, h('span', { class: MUTED }, 'Output'), errorBox, termHost)));
    terminal();
  }
  function runHelp(): (Node | string)[] {
    const f = active!.record!;
    const out: (Node | string)[] = [];
    const say = (...kids: (Node | string)[]) => out.push(h('p', {}, ...kids));
    if (f.role === 'mcp-tool') {
      const name = f.path.split('/').at(-1)!.replace(/\.json$/, '');
      say('This file is the tool as the MCP routes serve it. Call it live: ', h('a', { href: toolHref(name), class: LINK, 'data-ide-run-link': 'mcp' }, `#/mcp?tool=${name}`));
    } else if (f.lang === 'rust' || f.lang === 'wat') {
      say('Compiled to WebAssembly and run by the plate in this browser: ', h('a', { href: `#/p/${opts.id}`, class: LINK, 'data-ide-run-link': 'plate' }, 'open the plate'), '.');
    } else {
      say('This code runs in the page: ', h('a', { href: `#/p/${opts.id}`, class: LINK, 'data-ide-run-link': 'plate' }, 'open the plate'), '.');
    }
    if (data?.plate.rhai) say('The plate\'s Rhai package runs here, editable: ', h('button', { type: 'button', class: LINK, 'data-ide-open-rhai': '', onclick: () => void open(data!.plate.rhai!) }, data.plate.rhai), '.');
    for (const t of data?.plate.tools ?? []) say('MCP: ', h('a', { href: toolHref(t.name), class: LINK }, t.name), ` (${t.why}).`);
    if (!data?.plate.tools.length) out.push(h('p', { 'data-ide-no-tool': '' }, h('span', { class: `${BADGE} ${NO_PROOF.cls}` }, NO_TOOL), ' no MCP tool computes this plate yet: it is seen and run here, not called.'));
    return out;
  }
  let hasCheck = true;
  function setInput(text: string, at = -1) {
    input = text;
    inputView?.setText(text);
    for (const b of runPanel.querySelectorAll<HTMLElement>('[data-ide-example]')) b.setAttribute('aria-pressed', String(examples[at]?.name === b.dataset.ideExample));
  }
  function resetRhai() {
    const t = tabs.find((x) => x.path === data?.plate.rhai);
    if (!t || !t.state) return;
    t.text = t.original;
    if (active === t) view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: t.original } });
    markTab(t);
  }
  const setRun = (s: 'idle' | 'running' | 'ok' | 'error', text: string) => {
    runState.dataset.ideRunStatus = s;
    runState.textContent = text;
    const cls = s === 'ok' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300' : s === 'error' ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300' : s === 'running' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300' : 'bg-neutral-tertiary-medium text-body-strong';
    runState.className = `${BADGE} ${cls}`;
  };
  async function describe(source: string) {
    lab ??= workerClient();
    return lab.ask({ op: 'describe', name: opts.id, source });
  }
  async function loadExamples() {
    const t = tabs.find((x) => x.path === data?.plate.rhai);
    if (!t) return;
    const env = await describe(t.original);
    if (!env.ok) return;
    const d = (env.result as { descriptor: { examples?: { name: string; input: unknown }[]; check?: boolean } }).descriptor;
    examples.splice(0, examples.length, ...(d.examples ?? []));
    hasCheck = d.check !== false;
    if (!input && examples[0]) input = JSON.stringify(examples[0].input);
    if (active === t) renderRun();
  }
  async function run() {
    const rhaiPath = data?.plate.rhai;
    const t = tabs.find((x) => x.path === rhaiPath);
    if (!t || active !== t) return;
    void contract?.run();
    let parsed: unknown;
    try { parsed = JSON.parse(input || 'null'); } catch (err) {
      setRun('error', 'input is not JSON');
      errorBox.textContent = `The input is not JSON: ${err instanceof Error ? err.message : String(err)}`;
      errorBox.classList.remove('hidden');
      return;
    }
    setRun('running', 'running…');
    errorBox.classList.add('hidden');
    // the run, in the terminal: the package read as the runtime reads one (its contract, its
    // examples, its own check), then the script with `input` bound, as `capabilities rhai` runs it
    const o = await terminal().exec(`run ${JSON.stringify(parsed)}`);
    if (!o) return;
    if (!o.ok) return showError(o);
    setRun('ok', `ok · check ${o.check === true ? 'passed' : o.check === false ? 'FAILED' : 'none'} · ${o.ms.toFixed(0)} ms`);
  }
  function showError(o: RunOutcome) {
    const reason = o.error?.reason ?? 'failed';
    setRun('error', `${reason} · ${o.ms.toFixed(0)} ms`);
    errorBox.textContent = o.error?.message ?? reason;
    errorBox.dataset.reason = reason;
    errorBox.classList.remove('hidden');
    const m = /line (\d+)/.exec(o.error?.message ?? '');
    if (m) {
      errorBox.append(' ', h('button', { type: 'button', class: LINK, 'data-ide-error-line': m[1], onclick: () => goLine(Number(m[1])) }, `Go to line ${m[1]}`));
    }
  }

  async function copyText(text: string, btn: HTMLElement, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = 'Copied';
    } catch {
      btn.textContent = 'Copy refused';
    }
    setTimeout(() => { btn.textContent = label; }, 1500);
  }

  // ---------- load ----------
  async function load() {
    try {
      const r = await readInReach(new URL(plateFile(opts.id), base).href, alive.signal, () => sayAway('record'));
      if (!r.ok) throw new Error(`${plateFile(opts.id)}: HTTP ${r.status}`);
      data = await r.json() as PlateSources;
    } catch (err) {
      if (alive.signal.aborted) return;
      sayAway(null);
      failRead('record', opts.id, err, () => void load());
      return;
    }
    const n = await heard((silent) => fetch(new URL(NAMES_FILE_PATH, base).href, { signal: AbortSignal.any([alive.signal, silent]) })).then((x) => x.json()).catch(() => ({ adrs: [], rules: [] }));
    // every tool the server publishes has its page on #/mcp; without the file, those of the plates
    const tools: string[] = n.tools ?? [...new Set(Object.values(codeDocs.tools).flat())];
    names = nameIndex({ entries: CATALOGUE.entries, tools, adrs: n.adrs ?? [], rules: n.rules ?? [] });
    sayAway(null);
    root.dataset.ideReady = 'true';
    const subtitle = root.querySelector('[data-ide-subtitle]')!;
    subtitle.textContent = `Code and docs · ${data.plate.files.length} files · ${data.plate.engine === 'custom' ? 'bespoke plate' : `${data.plate.engine} engine`}`;
    statusRev.textContent = `built from ${data.revision.slice(0, 12)}`;
    renderTree();
    if (data.plate.rhai) {
      tabs.push({ path: data.plate.rhai, state: null, text: '', original: '', record: data.files[data.plate.rhai] });
    }
    renderLang();
    const chosen = localeDocs(data.plate.files).find((d) => d.lang === st.lang)?.path;
    const first = st.file && (data.files[st.file] || st.file === runtimePath(opts.id)) ? st.file
      // an exercise changes the script, so its link shows the script
      : st.ex && data.plate.rhai ? data.plate.rhai : chosen ?? docsFile(opts.id, codeDocs);
    // the Rhai tab is open beside the first file, ready to run once it is read, whichever arrives first
    const rt = tabs[0];
    void open(first);
    // a script that cannot be read is named where its tab is opened, and read again there
    if (data.plate.rhai) void read(rt).then(mountScript, () => undefined);
  }

  // ---------- the contract (ADR 0031) ----------
  /** The Rhai tab, its text as the editor holds it, readable whether or not it is the open tab. */
  const rhaiTab = () => tabs.find((x) => x.path === data?.plate.rhai);
  function setRhai(text: string) {
    const t = rhaiTab();
    if (!t) return;
    t.text = text;
    if (active === t) view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
    else if (t.state) t.state = EditorState.create({ doc: text, extensions: extensions(t) });
    markTab(t);
    for (const f of sourceListeners) f();
  }
  /** What needs the script, once it is there: its examples and its contract. What cannot be read is named, and read again with the script's tab. */
  const SILENT = new Error(LOST[LANG].silent);
  let mounting = false;
  let mounted = false;
  async function mountScript() {
    if (mounting || mounted || alive.signal.aborted) return;
    mounting = true;
    void loadExamples();
    await mountContract().then(() => { mounted = true; }, (err: unknown) => {
      // the browser does not ask again for a module it still waits for: only the page opened anew does
      if (!alive.signal.aborted) failRead('file', `algorithms/${opts.id}/contract.json`, err, err === SILENT ? () => location.reload() : () => void mountScript());
    });
    mounting = false;
  }
  async function mountContract() {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_, no) => { timer = setTimeout(() => no(SILENT), 2 * ANSWER_MS); });
    const c = await Promise.race([loadContract(opts.id), late]).finally(() => clearTimeout(timer));
    if (!c || alive.signal.aborted) return;
    contract = mountContractPanel({
      contract: c,
      source: () => rhaiTab()?.text ?? '',
      original: () => rhaiTab()?.original ?? '',
      setSource: setRhai,
      lab: () => (lab ??= workerClient()),
      state: { mode: st.mode, step: st.step, max: st.cmax, hooks: st.hooks },
      exercise: st.ex,
      onExercise: (id) => { st.ex = id; write(); },
      onState: (s) => { st.mode = s.mode; st.step = s.step; st.cmax = s.max; st.hooks = s.hooks; write(); },
      onSource: (f) => sourceListeners.push(f),
    });
    contractHost.replaceChildren(contract.el);
    areaBtns[1].hidden = false;
    // a link to an exercise or to hooks is a link to the contract
    if (st.ex || st.hooks) showArea('contract');
  }
  void load();

  return {
    update(query: string) {
      const next = parseIdeQuery(query);
      const langDoc = next.lang && next.lang !== st.lang && !(next.file && next.file !== st.file)
        ? localeDocs(data?.plate.files ?? []).find((d) => d.lang === next.lang)?.path : undefined;
      if (langDoc) next.file = langDoc;
      const fileChanged = next.file && next.file !== st.file;
      const viewChanged = next.view !== st.view;
      const exercise = next.ex !== st.ex ? next.ex : '';
      st = next;
      applyTheme();
      applyMax();
      term?.setState(st.shell);
      contract?.setState({ mode: st.mode, step: st.step, max: st.cmax, hooks: st.hooks });
      if (exercise) { contract?.openExercise(exercise); if (!next.file && data?.plate.rhai) void open(data.plate.rhai); }
      if (fileChanged || viewChanged) void open(st.file);
      else if (st.h) document.getElementById(st.h)?.scrollIntoView({ block: 'start' });
    },
    unmount() {
      alive.abort();
      window.removeEventListener('keydown', onKey);
      term?.destroy();
      contract?.destroy();
      lab?.close();
      inputView?.destroy();
      jsonView?.destroy();
      view.destroy();
      host.replaceChildren();
      document.documentElement.classList.toggle('dark', wasDark);
      document.documentElement.style.overflow = wasOverflow;
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    },
  };
}
