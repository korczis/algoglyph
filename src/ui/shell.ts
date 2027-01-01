// The terminal shell (ADR 0024, rule project.code-surfaces-use-the-shell): the one component every
// code or Markdown surface of the site is shown in. A sleek terminal pane on Flowbite Pro classes:
// a title bar with traffic-light dots, tabs over files (highlighted code, or Markdown rendered with
// highlighted fences, each with its provenance badge and the links it leads to: MCP tool, API
// route, docs, IDE, Smart Cell, GitHub), a terminal with a prompt that runs a request on a runner
// (a Rhai package in the lab module, an MCP tool through the routes) with history on the arrow
// keys, a dark and a light theme of its own, maximise with Escape to restore, and its state in the
// host's link (`shell=<tab>.<theme>.max`). Reused by the IDE (#/ide/<id>), the plate page (a
// "try it" shell for every plate with a Rhai package) and the MCP page (#/mcp); the static
// `codeBlock` is the same frame for the livebooks and the workflow screen. Text from a file or a
// reply is set as text or through the highlighter's escaped HTML, never parsed as markup.
import { h } from '../core/dom';
import { rhaiDriver } from '../ide/model';
import { renderDiagrams } from '../ide/diagrams';
import { renderMarkdown, type Rendered, type RenderOptions } from '../ide/markdown';
import type { Lang, Provenance } from '../ide/sources';
import { workerClient, type LabClient } from '../livebook/client';
import { mountJsonView, type JsonView } from './json-view';
import {
  BADGE, checkKey, codeBlockHtml, codeLinesHtml, HELP, History, LANG_LABEL, nextTheme, outcomeLine, parseCommand,
  parseShellState, PROVENANCE, shellStateString, type BlockOptions, type RunOutcome, type ShellLink, type ShellState,
  type ShellTheme,
} from './shell-model';

const BTN = 'inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-gray-900 bg-white border border-gray-200 rounded-lg hover:bg-gray-100 hover:text-primary-700 focus:z-10 focus:ring-4 focus:ring-gray-100 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600 dark:hover:text-white dark:hover:bg-gray-700 dark:focus:ring-gray-700';
const BTN_PRIMARY = 'inline-flex items-center px-3 py-1.5 text-xs font-medium text-center text-white rounded-lg bg-primary-700 hover:bg-primary-800 focus:ring-4 focus:ring-primary-300 disabled:opacity-50 dark:bg-primary-700 dark:hover:bg-primary-800 dark:focus:ring-primary-800';
const LINK = 'font-medium underline text-primary-700 hover:no-underline dark:text-primary-400';
const MUTED = 'text-gray-600 dark:text-gray-400';

/** The terminal's tab: always there when the shell has a runner. */
export const TERMINAL = 'terminal';

export interface ShellFile {
  /** The tab's id: one word, no dot (it is part of the link's state). */
  id: string;
  /** The tab's label, a file name. */
  label: string;
  /** The repository path the file bar shows. */
  path?: string;
  lang: Lang;
  provenance?: Provenance;
  /** Why the file belongs here, as a title. */
  why?: string;
  links?: readonly ShellLink[];
  /** Markdown rendered with these options (its fences highlighted); without them, shown as source. */
  render?: RenderOptions;
  text?: string;
  /** Reads the text when the tab is first shown; while it has to wait, `waiting` says why in place of it. */
  load?: (waiting: (says: string) => void) => Promise<string>;
  /** Attributes of the code's `<pre>` (data hooks, an aria-label). */
  attrs?: Record<string, string>;
}

export interface Example { name: string; input: unknown }

export interface ShellRunner {
  /** The prompt, the thing a request goes to (algoglyph.quicksort, an MCP tool's name). */
  prompt(): string;
  examples(): Promise<Example[]>;
  run(input: unknown): Promise<RunOutcome>;
  close?(): void;
}

export interface ShellOptions {
  /** `data-shell` of the root: which shell this is, for the page and the gate. */
  id: string;
  title: string;
  files: readonly ShellFile[];
  runner?: ShellRunner;
  /** The tab shown by default: the terminal when there is a runner, else the first file. */
  tab?: string;
  /** The theme by default; `auto` follows the page. */
  theme?: ShellTheme;
  /** The state from the host's link (`shell=…`). */
  state?: string | null;
  /** The host writes the state into its link (empty: every part is the default). */
  onState?(value: string): void;
  /** The body's height class when not maximised. */
  height?: string;
  /** Lines the terminal opens with. */
  greeting?: readonly string[];
}

export interface Shell {
  readonly root: HTMLElement;
  /** The state from a link the host received. */
  setState(raw: string | null): void;
  /** Replace a file's text (an MCP request or response). */
  setFile(id: string, text: string): void;
  show(tab: string): void;
  /** Run a prompt line as if typed; the outcome of a run, or null for any other command. */
  exec(line: string): Promise<RunOutcome | null>;
  destroy(): void;
}

const fromHtml = (html: string): HTMLElement => {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild as HTMLElement;
};

/** A static code block in the shell's frame (src/ui/shell-model.ts codeBlockHtml), with Copy. */
export function codeBlock(text: string, lang: Lang, opts: BlockOptions = {}): HTMLElement {
  const fig = fromHtml(codeBlockHtml(text, lang, opts));
  addCopy(fig);
  return fig;
}

/** Replace a block's code (a sample that changes with a choice), highlighted again. */
export function setCode(block: HTMLElement, text: string): void {
  const pre = block.querySelector<HTMLElement>('pre.ag-shell-code')!;
  const code = pre.querySelector('code')!;
  code.innerHTML = codeLinesHtml(text, (pre.dataset.codeLang ?? 'text') as Lang);
}

function addCopy(fig: Element): void {
  const bar = fig.querySelector('.ag-shell-bar');
  const pre = fig.querySelector<HTMLElement>('pre.ag-shell-code');
  if (!bar || !pre) return;
  const btn = h('button', { type: 'button', class: 'ag-shell-copy', 'data-shell-copy': '', title: 'Copy the code' }, 'Copy');
  btn.addEventListener('click', () => void copy(pre.textContent ?? '', btn));
  bar.append(btn);
}

/**
 * Give every static block under `root` (the rendered Markdown's fences) its Copy button, and draw
 * its Mermaid diagrams (src/ide/diagrams.ts).
 */
export function enhanceBlocks(root: ParentNode): void {
  for (const fig of root.querySelectorAll('[data-shell-block]')) if (!fig.querySelector('[data-shell-copy]')) addCopy(fig);
  void renderDiagrams(root);
}

async function copy(text: string, btn: HTMLElement): Promise<void> {
  const label = btn.textContent;
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = 'Copied';
  } catch {
    btn.textContent = 'Copy refused';
  }
  setTimeout(() => { btn.textContent = label; }, 1500);
}

/** A document rendered for a reader: its front matter as a YAML block, then the body. */
export function renderDoc(md: string, opts: RenderOptions): Rendered {
  const r = renderMarkdown(md, opts);
  const front = r.front === null ? '' : `<details class="mb-4" data-shell-front><summary class="text-xs ${MUTED} cursor-pointer">Front matter (YAML)</summary>${codeBlockHtml(r.front, 'yaml')}</details>`;
  return { ...r, html: front + r.html };
}

/**
 * A runner for a Rhai package: the lab module (the native runtime compiled to wasm) in a worker,
 * its own unless the host shares one (`lab`, the IDE's).
 */
export function rhaiRunner(name: string, prompt: string, source: () => string | Promise<string>, shared?: () => LabClient): ShellRunner {
  let own: LabClient | null = null;
  let examples: Promise<Example[]> | null = null;
  const ask = (req: Parameters<LabClient['ask']>[0]) => (shared ? shared() : (own ??= workerClient())).ask(req);
  const failed = (e: { reason: string; message: string; code?: string }, started: number): RunOutcome =>
    ({ ok: false, error: { reason: e.reason, message: `${e.code ? `${e.code} / ` : ''}${e.reason}: ${e.message}` }, ms: performance.now() - started });
  return {
    prompt: () => prompt,
    examples() {
      examples ??= (async () => {
        const d = await ask({ op: 'describe', name, source: await source() });
        return d.ok ? ((d.result as { descriptor: { examples?: Example[] } }).descriptor.examples ?? []) : [];
      })();
      return examples;
    },
    async run(input) {
      const started = performance.now();
      const text = await source();
      // read as the runtime reads a package (its contract, its own check), then run with input bound
      const d = await ask({ op: 'describe', name, source: text });
      if (!d.ok) return failed(d.error, started);
      const check = (d.result as { descriptor: { check?: boolean } }).descriptor.check !== false;
      const env = await ask({ op: 'eval', script: `${text}\n${rhaiDriver(check)}`, scope: { input } });
      if (!env.ok) return failed(env.error, started);
      const r = env.result as { value: { output: unknown; check: unknown }; prints: string[] };
      const c = r.value.check;
      return { ok: true, output: r.value.output, check: c === true ? true : c === false ? false : null, prints: r.prints, ms: performance.now() - started };
    },
    close() { own?.close(); own = null; },
  };
}

const dots = () => h('span', { class: 'ag-shell-dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));

/** Mount a terminal shell into `host`. */
export function mountShell(host: HTMLElement, opts: ShellOptions): Shell {
  const tabs = [...opts.files.map((f) => f.id), ...(opts.runner ? [TERMINAL] : [])];
  const defaults: ShellState = { tab: opts.tab ?? (opts.runner ? TERMINAL : tabs[0] ?? ''), theme: opts.theme ?? 'auto', max: false };
  let st = parseShellState(opts.state, defaults, tabs);
  const texts = new Map<string, string>();
  /** The tabs whose text is being read, and what each says meanwhile (empty: only that it loads). */
  const reading = new Map<string, string>();
  const jsonViews = new Map<string, JsonView>();
  const history = new History();
  const uid = `shell-${opts.id}-${Math.random().toString(36).slice(2, 8)}`;
  let lastInput: unknown;
  let busy = false;
  let closed = false;

  // ---------- the frame ----------
  const themeBtn = h('button', { type: 'button', class: BTN, 'data-shell-theme-toggle': '' });
  const maxBtn = h('button', { type: 'button', class: BTN, 'data-shell-max': '', 'aria-pressed': 'false' });
  const bar = h('div', { class: 'ag-shell-bar flex items-center gap-2 px-3 py-2' }, dots(),
    h('span', { class: 'ag-shell-title flex-1 min-w-0 font-mono text-xs font-semibold truncate text-gray-900 dark:text-gray-100', 'data-shell-title': '' }, opts.title),
    themeBtn, maxBtn);
  const tablist = h('div', { role: 'tablist', 'aria-label': `${opts.title}: tabs`, class: 'ag-shell-tabs flex overflow-x-auto text-xs font-medium text-center border-b border-gray-200 dark:border-gray-700' });
  const body = h('div', { class: `ag-shell-body relative flex flex-col min-h-0 ${opts.height ?? 'h-80'}` });
  const root = h('section', {
    class: 'ag-shell ag-shell-pane flex flex-col overflow-hidden border border-gray-200 rounded-lg shadow-sm dark:border-gray-700',
    'data-shell': opts.id, 'aria-label': opts.title,
  }, bar, tablist, body);

  const tabBtn = new Map<string, HTMLButtonElement>();
  const panels = new Map<string, HTMLElement>();
  for (const id of tabs) {
    const f = opts.files.find((x) => x.id === id);
    const btn = h('button', {
      type: 'button', role: 'tab', id: `${uid}-tab-${id}`, 'aria-controls': `${uid}-panel-${id}`, 'data-shell-tab': id,
      class: 'inline-flex items-center gap-1.5 px-3 py-2 font-mono border-b-2 border-transparent rounded-t-lg whitespace-nowrap hover:text-gray-900 hover:border-gray-300 dark:hover:text-gray-100',
      onclick: () => show(id, true),
    }, id === TERMINAL ? '❯_ terminal' : f!.label, f?.provenance ? h('span', { class: `${BADGE} ${PROVENANCE[f.provenance].cls}`, 'data-provenance': f.provenance }, PROVENANCE[f.provenance].label) : null);
    tabBtn.set(id, btn);
    tablist.append(btn);
    const panel = h('div', { role: 'tabpanel', id: `${uid}-panel-${id}`, 'aria-labelledby': btn.id, 'data-shell-panel': id, class: 'flex flex-col flex-1 min-h-0' });
    panel.hidden = true;
    panels.set(id, panel);
    body.append(panel);
  }
  tablist.addEventListener('keydown', (ev) => {
    const i = tabs.indexOf(st.tab);
    const to = ev.key === 'ArrowRight' ? i + 1 : ev.key === 'ArrowLeft' ? i - 1 : ev.key === 'Home' ? 0 : ev.key === 'End' ? tabs.length - 1 : null;
    if (to === null) return;
    // the page's own arrow keys (the next plate) never see a key meant for the tabs
    ev.preventDefault();
    ev.stopPropagation();
    show(tabs[(to + tabs.length) % tabs.length], true);
    tabBtn.get(st.tab)?.focus();
  });

  // ---------- files ----------
  function fileBar(f: ShellFile, code: () => string): HTMLElement {
    const copyBtn = h('button', { type: 'button', class: BTN, 'data-shell-copy-file': f.id }, 'Copy');
    copyBtn.addEventListener('click', () => void copy(code(), copyBtn));
    return h('div', { class: 'ag-shell-filebar flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 text-xs border-b border-gray-200 dark:border-gray-700', 'data-shell-filebar': f.id },
      h('span', { class: 'font-mono text-gray-900 break-all dark:text-gray-100' }, f.path ?? f.label),
      f.provenance ? h('span', { class: `${BADGE} ${PROVENANCE[f.provenance].cls}`, 'data-provenance': f.provenance, title: f.why ?? '' }, PROVENANCE[f.provenance].label) : null,
      h('span', { class: MUTED }, LANG_LABEL[f.lang]),
      h('span', { class: 'flex-1' }),
      ...(f.links ?? []).map((l) => (l.href
        ? h('a', { href: l.href, class: LINK, title: l.title, 'data-shell-link': l.kind, ...(/^https?:/.test(l.href) ? { target: '_blank', rel: 'noopener' } : {}) }, l.label)
        : h('span', { class: `${BADGE} bg-white text-gray-700 border border-dashed border-gray-300 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600`, title: l.title, 'data-shell-link': l.kind }, l.label))),
      copyBtn);
  }
  function renderFile(f: ShellFile): void {
    const panel = panels.get(f.id)!;
    const text = texts.get(f.id);
    const content = h('div', { class: 'ag-shell-scroll flex-1 min-h-0 overflow-auto' });
    const says = reading.get(f.id);
    if (text === undefined && says) {
      content.append(h('p', { class: `p-3 text-sm ${MUTED}`, role: 'status', 'data-shell-away': '' }, says));
    } else if (text === undefined) {
      content.append(h('p', { class: `p-3 font-mono text-xs ${MUTED}`, 'data-shell-loading': '' }, 'loading…'));
    } else if (f.render && f.lang === 'markdown') {
      const art = h('article', { class: 'ag-markdown px-4 py-3 text-sm', 'data-shell-doc': f.id });
      art.innerHTML = renderDoc(text, f.render).html;
      enhanceBlocks(art);
      content.append(art);
    } else if (f.lang === 'json') {
      // a JSON file is the JSON view: Compact, Pretty or Tree, its paths, Maximize
      content.className = 'flex flex-col flex-1 min-h-0 p-1';
      jsonViews.get(f.id)?.destroy();
      jsonViews.set(f.id, mountJsonView(content, { text, title: f.path ?? f.label, fill: true, attrs: { 'data-shell-json': f.id, ...(f.attrs ?? {}) } }));
    } else {
      const pre = h('pre', { class: 'ag-shell-code ag-shell-file', tabindex: 0, 'data-code-lang': f.lang, 'data-shell-numbers': '', 'aria-label': f.path ?? f.label, ...(f.attrs ?? {}) });
      pre.append(h('code'));
      pre.firstElementChild!.innerHTML = codeLinesHtml(text, f.lang);
      content.append(pre);
    }
    panel.replaceChildren(fileBar(f, () => texts.get(f.id) ?? ''), content);
  }
  for (const f of opts.files) {
    if (f.text !== undefined) texts.set(f.id, f.text);
    renderFile(f);
  }
  async function load(f: ShellFile): Promise<void> {
    // shown again while it is read, a tab is still one read
    if (texts.has(f.id) || reading.has(f.id) || !f.load) return;
    reading.set(f.id, '');
    const text = await f.load((says) => { reading.set(f.id, says); renderFile(f); })
      .catch((e: unknown) => `could not read ${f.path ?? f.label}: ${e instanceof Error ? e.message : String(e)}`);
    reading.delete(f.id);
    // closed, or given another text by the host, meanwhile
    if (closed || texts.has(f.id)) return;
    texts.set(f.id, text);
    renderFile(f);
  }

  // ---------- the terminal ----------
  const log = h('div', { class: 'ag-shell-log flex-1 min-h-0 overflow-auto px-3 py-2 font-mono text-xs space-y-1', role: 'log', 'aria-live': 'polite', 'aria-label': 'Terminal output', tabindex: 0, 'data-shell-log': '' });
  const input = h('input', {
    type: 'text', id: `${uid}-input`, class: 'ag-shell-input flex-1 min-w-24 p-0 font-mono text-xs bg-transparent border-0 focus:ring-0 text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400',
    autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off', 'data-shell-input': '',
    placeholder: 'JSON input, example, or help',
  });
  const runBtn = h('button', { type: 'button', class: BTN_PRIMARY, 'data-shell-run': '' }, 'Run');
  const promptText = h('span', { class: 'ag-shell-prompt min-w-0 truncate font-mono text-xs font-semibold', 'aria-hidden': 'true', 'data-shell-prompt': '' });
  const promptLine = h('div', { class: 'ag-shell-promptline flex items-center gap-2 px-3 py-2 border-t border-gray-200 dark:border-gray-700' },
    h('label', { for: input.id, class: 'sr-only' }, 'Command'), promptText, input, runBtn);
  const promptOf = () => `${opts.runner?.prompt() ?? 'shell'} ❯`;
  if (opts.runner) {
    panels.get(TERMINAL)!.append(log);
    root.append(promptLine);
    promptText.textContent = promptOf();
  }
  const line = (text: string, cls = MUTED, attrs: Record<string, string> = {}) => {
    log.append(h('div', { class: `whitespace-pre-wrap break-words ${cls}`, ...attrs }, text));
  };
  const scroll = () => { log.scrollTop = log.scrollHeight; };
  for (const g of opts.greeting ?? []) line(g, MUTED, { 'data-shell-greeting': '' });

  function result(o: RunOutcome): void {
    const box = h('div', { 'data-shell-result': '', 'data-shell-status': o.ok ? 'ok' : 'error', 'data-shell-check': checkKey(o), class: 'space-y-1' });
    const tone = !o.ok || o.check === false ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300' : 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
    box.append(h('span', { class: `${BADGE} ${tone}`, 'data-shell-outcome': '' }, outcomeLine(o)));
    if (o.prints?.length) box.append(h('pre', { class: 'ag-shell-code ag-shell-out', tabindex: 0, 'data-shell-prints': '', 'aria-label': 'Printed' }, o.prints.join('\n')));
    if (o.ok) {
      // the output is the JSON view, whole however large, in the reader's mode
      const out = h('div', { 'data-shell-output': '', 'data-json': JSON.stringify(o.output) ?? 'null', 'data-check': JSON.stringify(o.check ?? null), 'aria-label': 'Output' });
      mountJsonView(out, { value: o.output, title: 'Output', maxHeight: '16rem' });
      box.append(out);
    } else {
      box.append(h('div', { class: 'text-red-700 dark:text-red-400 whitespace-pre-wrap break-words', 'data-shell-error': '', 'data-reason': o.error?.reason ?? '' }, o.error?.message ?? 'failed'));
    }
    log.append(box);
  }

  async function exec(text: string): Promise<RunOutcome | null> {
    const cmd = parseCommand(text);
    if (cmd.kind === 'noop') return null;
    history.push(text);
    log.append(h('div', { class: 'flex gap-2', 'data-shell-echo': '' }, h('span', { class: 'ag-shell-prompt shrink-0 font-semibold' }, promptOf()), h('span', { class: 'break-all text-gray-900 dark:text-gray-100' }, text.trim())));
    if (st.tab !== TERMINAL && opts.runner && cmd.kind !== 'open') show(TERMINAL, true);
    let out: RunOutcome | null = null;
    switch (cmd.kind) {
      case 'help':
        for (const [c, what] of HELP) line(`${c.padEnd(20)} ${what}`);
        line(`tabs: ${tabs.join(', ')}`);
        break;
      case 'clear':
        log.replaceChildren();
        break;
      case 'theme':
        setTheme(cmd.theme ?? nextTheme(st.theme, pageDark()));
        line(`theme ${st.theme}`);
        break;
      case 'max':
        setMax(!st.max);
        line(st.max ? 'maximised; Escape restores' : 'restored');
        break;
      case 'open':
        if (tabs.includes(cmd.tab)) show(cmd.tab, true); else line(`no tab ${cmd.tab}; tabs: ${tabs.join(', ')}`, 'text-red-700 dark:text-red-400');
        break;
      case 'error':
        line(cmd.message, 'text-red-700 dark:text-red-400', { 'data-shell-command-error': '' });
        break;
      case 'examples': {
        const xs = opts.runner ? await opts.runner.examples() : [];
        if (!xs.length) line('no examples');
        for (const x of xs) line(`example ${x.name.padEnd(14)} ${JSON.stringify(x.input)}`, MUTED, { 'data-shell-example': x.name });
        break;
      }
      case 'example':
      case 'run': {
        if (!opts.runner) { line('nothing runs here'); break; }
        let value: unknown;
        if (cmd.kind === 'example') {
          const xs = await opts.runner.examples();
          const x = cmd.name ? xs.find((e) => e.name === cmd.name) ?? xs[Number(cmd.name) - 1] : xs[0];
          if (!x) { line(`no example ${cmd.name}; type examples`, 'text-red-700 dark:text-red-400'); break; }
          value = x.input;
          line(`input ${JSON.stringify(value)}`);
        } else if (cmd.given) {
          value = cmd.input;
        } else {
          value = lastInput ?? (await opts.runner.examples())[0]?.input;
          line(`input ${JSON.stringify(value ?? null)}`);
        }
        lastInput = value;
        busy = true;
        root.dataset.shellBusy = 'true';
        runBtn.disabled = true;
        try {
          out = await opts.runner.run(value);
        } catch (e) {
          out = { ok: false, error: { reason: 'failed', message: e instanceof Error ? e.message : String(e) }, ms: 0 };
        } finally {
          busy = false;
          delete root.dataset.shellBusy;
          runBtn.disabled = false;
        }
        result(out);
        break;
      }
    }
    scroll();
    return out;
  }

  const submit = () => {
    if (busy) return;
    const text = input.value;
    input.value = '';
    void exec(text);
  };
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); submit(); } else if (ev.key === 'ArrowUp') { ev.preventDefault(); input.value = history.up(input.value); } else if (ev.key === 'ArrowDown') { ev.preventDefault(); input.value = history.down(); }
  });
  // the examples are read when the reader first comes to the prompt, never on a page's load
  input.addEventListener('focus', () => void opts.runner?.examples(), { once: true });
  runBtn.addEventListener('click', submit);

  // ---------- state ----------
  const pageDark = () => document.documentElement.classList.contains('dark') && !root.parentElement?.closest('[data-shell-theme="light"]');
  const write = () => opts.onState?.(shellStateString(st, defaults));
  function applyTheme(): void {
    root.dataset.shellTheme = st.theme;
    const dark = st.theme === 'dark' || (st.theme === 'auto' && pageDark());
    // the shell's own dark: Tailwind's dark variant reads it, and a light shell opts out of the page's
    root.classList.toggle('dark', st.theme === 'dark');
    themeBtn.textContent = dark ? 'Light' : 'Dark';
    themeBtn.setAttribute('aria-label', dark ? 'Switch the shell to light' : 'Switch the shell to dark');
  }
  function setTheme(t: 'dark' | 'light'): void { st.theme = t; applyTheme(); write(); }
  themeBtn.addEventListener('click', () => setTheme(nextTheme(st.theme, pageDark())));

  const onKey = (ev: KeyboardEvent) => {
    // a maximized JSON view's dialog closes first, the shell staying as it is
    if (ev.key !== 'Escape' || !st.max || document.querySelector('dialog[open]')) return;
    // capture, on the window: the host's own Escape (leaving the IDE) waits for the next one
    ev.preventDefault();
    ev.stopPropagation();
    setMax(false);
  };
  function applyMax(): void {
    root.toggleAttribute('data-max', st.max);
    maxBtn.setAttribute('aria-pressed', String(st.max));
    maxBtn.textContent = st.max ? 'Restore' : 'Maximise';
    maxBtn.title = st.max ? 'Restore (Escape)' : 'Fill the window';
    if (st.max) window.addEventListener('keydown', onKey, true); else window.removeEventListener('keydown', onKey, true);
  }
  function setMax(on: boolean): void { st.max = on; applyMax(); write(); }
  maxBtn.addEventListener('click', () => setMax(!st.max));

  function show(id: string, user = false): void {
    if (!tabs.includes(id)) return;
    st.tab = id;
    for (const t of tabs) {
      const on = t === id;
      const b = tabBtn.get(t)!;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      b.classList.toggle('text-primary-700', on);
      b.classList.toggle('border-primary-600', on);
      b.classList.toggle('dark:text-primary-400', on);
      b.classList.toggle('dark:border-primary-400', on);
      b.classList.toggle('text-gray-600', !on);
      b.classList.toggle('dark:text-gray-400', !on);
      panels.get(t)!.hidden = !on;
    }
    root.dataset.shellTab = id;
    const f = opts.files.find((x) => x.id === id);
    if (f) void load(f);
    if (user) write();
  }

  host.replaceChildren(root);
  applyTheme();
  applyMax();
  show(st.tab);

  return {
    root,
    setState(raw) {
      st = parseShellState(raw, defaults, tabs);
      applyTheme();
      applyMax();
      show(st.tab);
    },
    setFile(id, text) {
      const f = opts.files.find((x) => x.id === id);
      if (!f) return;
      texts.set(id, text);
      renderFile(f);
    },
    show: (id) => show(id, true),
    exec,
    destroy() {
      closed = true;
      window.removeEventListener('keydown', onKey, true);
      for (const v of jsonViews.values()) v.destroy();
      opts.runner?.close?.();
      root.remove();
    },
  };
}
