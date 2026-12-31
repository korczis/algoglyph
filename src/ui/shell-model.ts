// What the terminal shell (src/ui/shell.ts, ADR 0024) derives without a browser: the one HTML of
// a highlighted code block (every code surface of the site, the rendered Markdown's fences too),
// each provenance's badge, the links a file leads to (its MCP tool, its API route, its docs, the
// IDE, its Smart Cell, GitHub), the prompt's grammar and history, and the shell's state in a URL.
// Pure: test/ui-shell-model.test.ts.
import { LANG as PAGE_LANG } from '../core/base';
import { escapeHtml, highlightToHtml } from '../ide/languages';
import { ideHref, NO_TOOL, REPO, toolHref } from '../ide/links';
import type { Lang, Provenance } from '../ide/sources';

/** `auto` follows the page; `dark` and `light` are the reader's own choice for this shell. */
export type ShellTheme = 'auto' | 'dark' | 'light';

/** The shell's state a link carries: the tab shown, the theme, whether it fills the viewport. */
export interface ShellState { tab: string; theme: ShellTheme; max: boolean }

/** The query key every host gives the shell's state (`#/p/<id>?shell=…`, `#/mcp?shell=…`). */
export const SHELL_PARAM = 'shell';

/** A state from its link form, `<tab>.<theme>.max` with every default part left out. */
export function parseShellState(raw: string | null | undefined, defaults: ShellState, tabs: readonly string[]): ShellState {
  const st = { ...defaults };
  for (const part of (raw ?? '').split('.').filter(Boolean)) {
    if (part === 'dark' || part === 'light' || part === 'auto') st.theme = part;
    else if (part === 'max') st.max = true;
    else if (tabs.includes(part)) st.tab = part;
  }
  return st;
}

/** The link form of a state: '' when everything is the default. */
export function shellStateString(st: ShellState, defaults: ShellState): string {
  const parts: string[] = [];
  if (st.tab !== defaults.tab) parts.push(st.tab);
  if (st.theme !== defaults.theme) parts.push(st.theme);
  if (st.max) parts.push('max');
  return parts.join('.');
}

/** `query` with the shell's state set, or removed when it is the default. */
export function withShellParam(query: string, value: string): string {
  const q = new URLSearchParams(query);
  if (value) q.set(SHELL_PARAM, value); else q.delete(SHELL_PARAM);
  return q.toString();
}

/** The theme a toggle leads to from the one in effect (`auto` resolved against the page). */
export const nextTheme = (st: ShellTheme, pageDark: boolean): 'dark' | 'light' =>
  (st === 'auto' ? pageDark : st === 'dark') ? 'light' : 'dark';

/** What each language is called on a block's bar. */
export const LANG_LABEL: Record<Lang, string> = {
  typescript: 'TypeScript', rust: 'Rust', rhai: 'Rhai', json: 'JSON', markdown: 'Markdown', yaml: 'YAML',
  wat: 'WAT', lean4: 'Lean 4', shell: 'shell', text: 'text',
};

/** Each provenance's badge: its label and its Flowbite badge colours, light and dark. */
export const PROVENANCE: Record<Provenance, { label: string; cls: string }> = {
  'hand-written': { label: 'hand-written', cls: 'bg-neutral-tertiary-medium text-gray-800 dark:text-gray-200' },
  derived: { label: 'derived', cls: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' },
  dynamic: { label: 'dynamic', cls: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200' },
  generic: { label: 'generic', cls: 'bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200' },
  wasm: { label: 'WASM', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200' },
  lean4: { label: 'Lean 4', cls: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' },
};
export const BADGE = 'inline-flex items-center text-xs font-medium px-2 py-0.5 rounded-md whitespace-nowrap';

/** Highlighted code, one `ag-shell-line` span per line (the line numbers are CSS counters). */
export function codeLinesHtml(text: string, lang: Lang): string {
  const body = text.endsWith('\n') ? text.slice(0, -1) : text;
  return highlightToHtml(body, lang).split('\n').map((l) => `<span class="ag-shell-line">${l}</span>`).join('\n');
}

export interface BlockOptions {
  /** The bar's label; the language's name by default. */
  label?: string;
  /** Attributes of the `<pre>` (data hooks, an aria-label), values escaped here. */
  attrs?: Record<string, string>;
  /** Number the lines (the default); a one-line command reads better without. */
  numbers?: boolean;
  /** Break a long line instead of scrolling it: a command is read whole. */
  wrap?: boolean;
  /** The language of the block's own words; the page's by default (a page written by the build says it). */
  ui?: 'en' | 'cs';
}

/** The block's own words in each language of the site (rule project.bilingual-site). */
const COPY = { en: { copy: 'Copy', title: 'Copy the code' }, cs: { copy: 'Kopírovat', title: 'Zkopírovat kód' } };

/**
 * A static code block in the shell's frame: the traffic-light bar with the language, and the
 * highlighted lines in a focusable `<pre>`, and Copy with the place that says what came of it
 * (src/ui/copy.ts answers it). The one HTML every code surface of the site uses: the app, the
 * rendered Markdown, the papers, the blog and the tools' index.
 */
export function codeBlockHtml(text: string, lang: Lang, opts: BlockOptions = {}): string {
  const attrs = Object.entries(opts.attrs ?? {}).map(([k, v]) => ` ${k}="${escapeHtml(v)}"`).join('');
  const w = COPY[opts.ui ?? PAGE_LANG];
  const numbered = `${opts.numbers === false ? '' : ' data-shell-numbers'}${opts.wrap ? ' data-shell-wrap' : ''}`;
  return `<figure class="ag-shell ag-shell-block" data-shell-block data-shell-theme="auto" data-code-lang="${lang}">`
    + `<figcaption class="ag-shell-bar"><span class="ag-shell-dots" aria-hidden="true"><i></i><i></i><i></i></span>`
    + `<span class="ag-shell-label">${escapeHtml(opts.label ?? LANG_LABEL[lang])}</span>`
    + `<span class="ag-shell-said" role="status" data-shell-said></span>`
    + `<button type="button" class="ag-shell-copy" data-shell-copy title="${w.title}">${w.copy}</button></figcaption>`
    + `<pre class="ag-shell-code" tabindex="0" data-code-lang="${lang}"${numbered}${attrs}><code>${codeLinesHtml(text, lang)}</code></pre></figure>\n`;
}

/** Where a file leads: its tools (the page and the API route), its docs, the IDE, its cell, GitHub. */
export interface ShellLink {
  kind: 'mcp' | 'mcp-none' | 'api' | 'docs' | 'ide' | 'cell' | 'github';
  label: string;
  /** '' for `mcp-none`, a statement, never a link. */
  href: string;
  title: string;
}

export interface LinkFacts {
  /** The plate the file belongs to. */
  plate: string;
  /** The file's repository path. */
  path: string;
  /** The MCP tools that compute the plate (virtual:code-docs, the plate's record). */
  tools: readonly string[];
  /** The plate's docs file. */
  docs: string;
  /** The Rhai package's name, when the file is one (its Smart Cell is algoglyph.<pkg>). */
  pkg?: string | null;
  /** True for a file of the repository (it has a page on GitHub). */
  repository: boolean;
  /** The site's base, for the tool routes' files. */
  base: string;
}

/** Every link a file in the shell shows, derived from the plate's facts; nothing typed per plate. */
export function fileLinks(f: LinkFacts): ShellLink[] {
  const out: ShellLink[] = [];
  if (f.tools.length) {
    for (const t of f.tools) {
      out.push({ kind: 'mcp', label: f.tools.length > 1 ? `MCP ${t}` : 'MCP tool', href: toolHref(t), title: `Call the MCP tool ${t} on #/mcp` });
      out.push({ kind: 'api', label: f.tools.length > 1 ? `API ${t}` : 'API', href: `${f.base}mcp/tools/${t}.json`, title: `The tool's route file: schema, examples and their responses (${t}.json)` });
    }
  } else {
    out.push({ kind: 'mcp-none', label: NO_TOOL, href: '', title: 'No MCP tool computes this plate yet' });
  }
  if (f.path !== f.docs) out.push({ kind: 'docs', label: 'Docs', href: ideHref(f.plate, f.docs), title: `Read ${f.docs}, rendered` });
  out.push({ kind: 'ide', label: 'IDE', href: ideHref(f.plate, f.path), title: `Open ${f.path} in the IDE` });
  if (f.pkg) out.push({ kind: 'cell', label: 'Smart Cell', href: `#/book/cell/algoglyph.${f.pkg}`, title: `The package as a livebook cell, algoglyph.${f.pkg}` });
  if (f.repository) out.push({ kind: 'github', label: 'GitHub', href: `${REPO}${f.path}`, title: `${f.path} on GitHub` });
  return out;
}

/** What the reader typed at the prompt. */
export type Command =
  | { kind: 'noop' }
  | { kind: 'help' }
  | { kind: 'clear' }
  | { kind: 'examples' }
  | { kind: 'example'; name: string }
  | { kind: 'run'; input: unknown; given: boolean }
  | { kind: 'open'; tab: string }
  | { kind: 'theme'; theme: 'dark' | 'light' | null }
  | { kind: 'max' }
  | { kind: 'error'; message: string };

/** The prompt's commands, as `help` lists them. */
export const HELP: readonly [string, string][] = [
  ['<json>', 'run on this input, e.g. {"values": [3, 1, 2]}'],
  ['run [json]', 'run on the input given, or on the last one'],
  ['example [name]', 'run an example of the package (the first by default)'],
  ['examples', 'list the examples'],
  ['open <tab>', 'show a tab (a file, the docs, the terminal)'],
  ['theme [dark|light]', 'switch the shell\'s theme'],
  ['max', 'fill the window (Escape restores)'],
  ['clear', 'clear the terminal'],
  ['help', 'this list; ArrowUp and ArrowDown walk the history'],
];

const JSON_START = /^(\{|\[|"|-?\d|true\b|false\b|null\b)/;

function json(text: string): Command {
  try {
    return { kind: 'run', input: JSON.parse(text), given: true };
  } catch (e) {
    return { kind: 'error', message: `not JSON: ${e instanceof Error ? e.message : String(e)}` };
  }
}

/** A prompt line as a command. */
export function parseCommand(line: string): Command {
  const text = line.trim();
  if (!text) return { kind: 'noop' };
  if (JSON_START.test(text)) return json(text);
  const [word, ...rest] = text.split(/\s+/);
  const arg = text.slice(word.length).trim();
  switch (word.toLowerCase()) {
    case 'help': case '?': return { kind: 'help' };
    case 'clear': case 'cls': return { kind: 'clear' };
    case 'examples': case 'ls': return { kind: 'examples' };
    case 'example': return { kind: 'example', name: arg };
    case 'run': return arg ? json(arg) : { kind: 'run', input: undefined, given: false };
    case 'open': case 'cat': return arg ? { kind: 'open', tab: rest[0] } : { kind: 'error', message: 'open which tab? e.g. open docs' };
    case 'theme': return arg === 'dark' || arg === 'light' || !arg ? { kind: 'theme', theme: (arg || null) as 'dark' | 'light' | null } : { kind: 'error', message: 'theme dark or theme light' };
    case 'max': return { kind: 'max' };
    default: return { kind: 'error', message: `${word}: no such command; type help` };
  }
}

/** The prompt's history: ArrowUp walks back, ArrowDown forward and then to the line being typed. */
export class History {
  private entries: string[] = [];
  private at = 0;
  private draft = '';

  private readonly max: number;

  // a field, not a parameter property: Node reads this file as it is (scripts/lib/highlight.mjs)
  constructor(max = 100) { this.max = max; }

  get list(): readonly string[] { return this.entries; }

  push(line: string): void {
    const t = line.trim();
    if (t && this.entries.at(-1) !== t) this.entries.push(t);
    if (this.entries.length > this.max) this.entries.shift();
    this.at = this.entries.length;
    this.draft = '';
  }

  /** The entry before the one shown; `current` is kept as the draft when leaving it. */
  up(current: string): string {
    if (!this.entries.length) return current;
    if (this.at === this.entries.length) this.draft = current;
    this.at = Math.max(0, this.at - 1);
    return this.entries[this.at];
  }

  down(): string {
    if (this.at >= this.entries.length) return this.draft;
    this.at++;
    return this.at === this.entries.length ? this.draft : this.entries[this.at];
  }
}

/** What a run returned, from any runner (a Rhai package in the lab module, an MCP tool call). */
export interface RunOutcome {
  ok: boolean;
  output?: unknown;
  /** The package's own check: true passed, false failed, null when it has none. */
  check?: boolean | null;
  error?: { reason: string; message: string };
  prints?: readonly string[];
  ms: number;
}

/** The status line of a run, as the terminal prints it. */
export function outcomeLine(o: RunOutcome): string {
  const ms = `${o.ms.toFixed(0)} ms`;
  if (!o.ok) return `error · ${o.error?.reason ?? 'failed'} · ${ms}`;
  const check = o.check === true ? 'check passed' : o.check === false ? 'check FAILED' : 'no check';
  return `ok · ${check} · ${ms}`;
}

/** The check's key for the page and the gate: passed, failed or none. */
export const checkKey = (o: RunOutcome): 'passed' | 'failed' | 'none' =>
  (o.check === true ? 'passed' : o.check === false ? 'failed' : 'none');
