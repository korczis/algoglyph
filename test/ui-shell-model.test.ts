// What the terminal shell derives without a browser (src/ui/shell-model.ts, ADR 0024): its state in
// a link, the code block every surface uses, the links of a file, the prompt's grammar and history,
// and a run's status line; and the Lean 4 and shell grammars it highlights (src/ide/languages.ts).
import { StringStream } from '@codemirror/language';
import { describe, expect, it } from 'vitest';
import { highlightToHtml, leanToken, shellToken, type LeanState, type ShellState as ShellLexState } from '../src/ide/languages';
import { NO_TOOL } from '../src/ide/links';
import {
  checkKey, codeBlockHtml, codeLinesHtml, fileLinks, HELP, History, LANG_LABEL, nextTheme, outcomeLine, parseCommand,
  parseShellState, PROVENANCE, SHELL_PARAM, shellStateString, withShellParam, type ShellState,
} from '../src/ui/shell-model';

const D: ShellState = { tab: 'terminal', theme: 'auto', max: false };
const TABS = ['source', 'docs', 'terminal'];

describe('the shell\'s state in a link', () => {
  it('reads every part, ignores the unknown, and writes only what differs from the defaults', () => {
    expect(parseShellState(null, D, TABS)).toEqual(D);
    expect(parseShellState('', D, TABS)).toEqual(D);
    const st = parseShellState('docs.light.max.nonsense', D, TABS);
    expect(st).toEqual({ tab: 'docs', theme: 'light', max: true });
    expect(shellStateString(st, D)).toBe('docs.light.max');
    expect(shellStateString(D, D)).toBe('');
    expect(parseShellState('dark', D, TABS).theme).toBe('dark');
    expect(parseShellState('auto', { ...D, theme: 'dark' }, TABS).theme).toBe('auto');
    expect(shellStateString({ ...D, theme: 'dark' }, D)).toBe('dark');
  });

  it('sets and clears its key in a host\'s query, keeping the rest', () => {
    expect(SHELL_PARAM).toBe('shell');
    expect(withShellParam('tool=a', 'docs.max')).toBe('tool=a&shell=docs.max');
    expect(withShellParam('tool=a&shell=docs', '')).toBe('tool=a');
  });

  it('toggles to the theme opposite the one in effect', () => {
    expect(nextTheme('auto', true)).toBe('light');
    expect(nextTheme('auto', false)).toBe('dark');
    expect(nextTheme('dark', false)).toBe('light');
    expect(nextTheme('light', true)).toBe('dark');
  });
});

describe('the code block every surface uses', () => {
  it('frames highlighted lines with the bar, the language and the pre\'s own attributes, escaped', () => {
    const html = codeBlockHtml('fn run(input) {\n  input\n}\n', 'rhai', { attrs: { 'data-x': 'a"b' } });
    expect(html).toMatch(/^<figure class="ag-shell ag-shell-block" data-shell-block data-shell-theme="auto" data-code-lang="rhai">/);
    expect(html).toContain('<span class="ag-shell-dots" aria-hidden="true"><i></i><i></i><i></i></span>');
    expect(html).toContain('<span class="ag-shell-label">Rhai</span>');
    expect(html).toContain('data-shell-numbers data-x="a&quot;b"><code><span class="ag-shell-line"><span class="tok-keyword">fn</span>');
    // one span a line; the final newline is not a line of its own
    expect(html.match(/class="ag-shell-line"/g)).toHaveLength(3);
  });

  it('carries Copy and the place that says what came of it, in the language asked for', () => {
    expect(codeBlockHtml('x', 'text')).toContain('<span class="ag-shell-said" role="status" data-shell-said></span><button type="button" class="ag-shell-copy" data-shell-copy title="Copy the code">Copy</button></figcaption>');
    expect(codeBlockHtml('x', 'text', { ui: 'cs' })).toContain('title="Zkopírovat kód">Kopírovat</button>');
  });

  it('breaks a long line only where it is asked to', () => {
    expect(codeBlockHtml('x', 'shell', { wrap: true })).toContain(' data-shell-numbers data-shell-wrap><code>');
    expect(codeBlockHtml('x', 'shell')).not.toContain('data-shell-wrap');
  });

  it('can leave the numbers out and take its own label', () => {
    const html = codeBlockHtml('$ just build', 'shell', { label: 'run it', numbers: false });
    expect(html).not.toContain('data-shell-numbers');
    expect(html).toContain('<span class="ag-shell-label">run it</span>');
  });

  it('keeps the text: the lines\' text is the source, markup escaped', () => {
    const src = 'a <b> & "c"\n\nlast';
    const text = codeLinesHtml(src, 'text').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"');
    expect(text).toBe(src);
  });

  it('names every language and every provenance', () => {
    expect(Object.keys(LANG_LABEL).sort()).toEqual(['json', 'lean4', 'markdown', 'rhai', 'rust', 'shell', 'text', 'typescript', 'wat', 'yaml']);
    expect(Object.keys(PROVENANCE).sort()).toEqual(['derived', 'dynamic', 'generic', 'hand-written', 'lean4', 'wasm']);
  });
});

describe('where a file leads', () => {
  const base = 'https://x/';
  it('gives a package its tools (page and API), docs, IDE, Smart Cell and GitHub', () => {
    const links = fileLinks({ plate: 'quicksort', path: 'algorithms/quicksort/algorithm.rhai', tools: ['algoglyph_quicksort'], docs: 'algorithms/quicksort/README.md', pkg: 'quicksort', repository: true, base });
    expect(links.map((l) => [l.kind, l.href])).toEqual([
      ['mcp', '#/mcp?tool=algoglyph_quicksort'],
      ['api', 'https://x/mcp/tools/algoglyph_quicksort.json'],
      ['docs', '#/ide/quicksort?file=algorithms%2Fquicksort%2FREADME.md'],
      ['ide', '#/ide/quicksort?file=algorithms%2Fquicksort%2Falgorithm.rhai'],
      ['cell', '#/book/cell/algoglyph.quicksort'],
      ['github', 'https://github.com/korczis/algoglyph/blob/main/algorithms/quicksort/algorithm.rhai'],
    ]);
    expect(links[0].label).toBe('MCP tool');
  });

  it('says plainly that no tool computes a plate, names each of several, and links no docs to themselves', () => {
    const none = fileLinks({ plate: 'p', path: 'catalogue/entries/p.md', tools: [], docs: 'catalogue/entries/p.md', repository: false, base });
    expect(none.map((l) => l.kind)).toEqual(['mcp-none', 'ide']);
    expect(none[0]).toMatchObject({ label: NO_TOOL, href: '' });
    const two = fileLinks({ plate: 'p', path: 'x.ts', tools: ['a', 'b'], docs: 'd.md', repository: true, base });
    expect(two.filter((l) => l.kind === 'mcp').map((l) => l.label)).toEqual(['MCP a', 'MCP b']);
    expect(two.filter((l) => l.kind === 'api').map((l) => l.label)).toEqual(['API a', 'API b']);
  });
});

describe('the prompt', () => {
  it('runs JSON typed bare or after run, and refuses what is not JSON', () => {
    expect(parseCommand('{"a": [1, 2]}')).toEqual({ kind: 'run', input: { a: [1, 2] }, given: true });
    expect(parseCommand('  [3]  ')).toEqual({ kind: 'run', input: [3], given: true });
    expect(parseCommand('42')).toEqual({ kind: 'run', input: 42, given: true });
    expect(parseCommand('null')).toEqual({ kind: 'run', input: null, given: true });
    expect(parseCommand('run {"n": 1}')).toEqual({ kind: 'run', input: { n: 1 }, given: true });
    expect(parseCommand('run')).toEqual({ kind: 'run', input: undefined, given: false });
    expect(parseCommand('{"a":')).toMatchObject({ kind: 'error', message: expect.stringMatching(/^not JSON: /) });
  });

  it('knows its commands and says what it does not know', () => {
    expect(parseCommand('')).toEqual({ kind: 'noop' });
    expect(parseCommand('help')).toEqual({ kind: 'help' });
    expect(parseCommand('?')).toEqual({ kind: 'help' });
    expect(parseCommand('clear')).toEqual({ kind: 'clear' });
    expect(parseCommand('cls')).toEqual({ kind: 'clear' });
    expect(parseCommand('examples')).toEqual({ kind: 'examples' });
    expect(parseCommand('ls')).toEqual({ kind: 'examples' });
    expect(parseCommand('example')).toEqual({ kind: 'example', name: '' });
    expect(parseCommand('example sorted')).toEqual({ kind: 'example', name: 'sorted' });
    expect(parseCommand('open docs')).toEqual({ kind: 'open', tab: 'docs' });
    expect(parseCommand('cat source')).toEqual({ kind: 'open', tab: 'source' });
    expect(parseCommand('open')).toMatchObject({ kind: 'error' });
    expect(parseCommand('theme')).toEqual({ kind: 'theme', theme: null });
    expect(parseCommand('theme light')).toEqual({ kind: 'theme', theme: 'light' });
    expect(parseCommand('theme blue')).toMatchObject({ kind: 'error' });
    expect(parseCommand('max')).toEqual({ kind: 'max' });
    expect(parseCommand('rm -rf /')).toEqual({ kind: 'error', message: 'rm: no such command; type help' });
    expect(HELP.map(([c]) => c.split(' ')[0])).toEqual(['<json>', 'run', 'example', 'examples', 'open', 'theme', 'max', 'clear', 'help']);
  });

  it('walks its history back and forth and comes back to the line being typed', () => {
    const hs = new History(3);
    expect(hs.up('draft')).toBe('draft');
    expect(hs.down()).toBe('');
    for (const l of ['a', 'b', 'b', '  ', 'c', 'd']) hs.push(l);
    expect(hs.list).toEqual(['b', 'c', 'd']);
    expect(hs.up('typing')).toBe('d');
    expect(hs.up('d')).toBe('c');
    expect(hs.up('c')).toBe('b');
    expect(hs.up('b')).toBe('b');
    expect(hs.down()).toBe('c');
    expect(hs.down()).toBe('d');
    expect(hs.down()).toBe('typing');
    expect(hs.down()).toBe('typing');
  });
});

describe('a run\'s status line', () => {
  it('says ok and the check, or the error\'s reason, with the time', () => {
    expect(outcomeLine({ ok: true, check: true, ms: 12.4 })).toBe('ok · check passed · 12 ms');
    expect(outcomeLine({ ok: true, check: false, ms: 1 })).toBe('ok · check FAILED · 1 ms');
    expect(outcomeLine({ ok: true, ms: 0 })).toBe('ok · no check · 0 ms');
    expect(outcomeLine({ ok: false, error: { reason: 'syntax', message: 'x' }, ms: 3 })).toBe('error · syntax · 3 ms');
    expect(outcomeLine({ ok: false, ms: 3 })).toBe('error · failed · 3 ms');
    expect([true, false, null, undefined].map((check) => checkKey({ ok: true, check, ms: 0 }))).toEqual(['passed', 'failed', 'none', 'none']);
  });
});

/** Every non-blank token of `src` as [text, style], the state carried across lines. */
function tokens<S>(src: string, token: (s: StringStream, st: S) => string | null, st: S): [string, string | null][] {
  const out: [string, string | null][] = [];
  for (const line of src.split('\n')) {
    const s = new StringStream(line, 4, 2);
    while (!s.eol()) {
      const style = token(s, st);
      if (s.current().trim()) out.push([s.current(), style]);
      s.start = s.pos;
    }
  }
  return out;
}
const styleOf = (list: [string, string | null][], text: string) => list.find(([t]) => t === text)?.[1];

describe('the Lean 4 grammar', () => {
  it('reads keywords, tactics, types, attributes, operators, strings, chars and nested comments', () => {
    const st: LeanState = { comment: 0, str: false };
    const t = tokens('@[simp] theorem add_zero (n : Nat) : n + 0 = n := by\n  simp -- done\n/- a /- b -/\nc -/ "s\\"t" \'x\' ∀ x, x → x 3.5 ⟨a⟩', leanToken, st);
    expect(styleOf(t, '@[simp]')).toBe('meta');
    expect(styleOf(t, 'theorem')).toBe('keyword');
    expect(styleOf(t, 'add_zero')).toBe('variableName');
    expect(styleOf(t, 'Nat')).toBe('typeName');
    expect(styleOf(t, ':=')).toBe('operator');
    expect(styleOf(t, 'simp')).toBe('macroName');
    expect(styleOf(t, '-- done')).toBe('comment');
    expect(styleOf(t, '/- a /- b -/')).toBe('comment');
    expect(styleOf(t, 'c -/')).toBe('comment');
    expect(styleOf(t, '"s\\"t"')).toBe('string');
    expect(styleOf(t, "'x'")).toBe('string');
    expect(styleOf(t, '∀')).toBe('operator');
    expect(styleOf(t, '→')).toBe('operator');
    expect(styleOf(t, '3.5')).toBe('number');
    expect(styleOf(t, '(')).toBe('bracket');
    expect(styleOf(t, ',')).toBe('punctuation');
    expect(st.comment).toBe(0);
  });

  it('carries a string across lines', () => {
    const st: LeanState = { comment: 0, str: false };
    tokens('"open', leanToken, st);
    expect(st.str).toBe(true);
    tokens('closed" x', leanToken, st);
    expect(st.str).toBe(false);
  });

  it('highlights through the shared highlighter', () => {
    expect(highlightToHtml('def x : Nat := 1', 'lean4')).toContain('<span class="tok-keyword">def</span>');
  });
});

describe('the shell grammar', () => {
  it('reads a prompt, commands, flags, variables, strings, operators, keywords and comments', () => {
    const st: ShellLexState = { str: null, command: true };
    const t = tokens('$ echo "hi $HOME" ${X} --flag=1 -v 2 | grep x && A=1 make # note\nif true; then ls; fi', shellToken, st);
    expect(styleOf(t, '$ ')).toBe('meta');
    expect(styleOf(t, 'echo')).toBe('variableName.function');
    expect(styleOf(t, '"hi $HOME"')).toBe('string');
    expect(styleOf(t, '${X}')).toBe('variableName.special');
    expect(styleOf(t, '--flag=')).toBe('propertyName');
    expect(styleOf(t, '-v')).toBe('propertyName');
    expect(styleOf(t, '2')).toBe('number');
    expect(styleOf(t, '|')).toBe('operator');
    expect(styleOf(t, 'grep')).toBe('variableName.function');
    expect(styleOf(t, '&&')).toBe('operator');
    expect(styleOf(t, 'A=1')).toBe('propertyName');
    expect(styleOf(t, 'make')).toBe('variableName.function');
    expect(styleOf(t, '# note')).toBe('comment');
    expect(styleOf(t, 'if')).toBe('keyword');
    expect(styleOf(t, 'ls')).toBe('variableName.function');
    expect(styleOf(t, 'fi')).toBe('keyword');
  });

  it('keeps a single-quoted string literal and an argument plain', () => {
    const st: ShellLexState = { str: null, command: true };
    const t = tokens("cat 'a\\' file (x)", shellToken, st);
    expect(styleOf(t, "'a\\'")).toBe('string');
    expect(styleOf(t, 'file')).toBeNull();
    expect(styleOf(t, '(')).toBe('bracket');
    expect(highlightToHtml('$ just build', 'shell')).toContain('<span class="tok-meta">$ </span>');
  });
});
