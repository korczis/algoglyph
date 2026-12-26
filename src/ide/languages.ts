// The languages the IDE and the terminal shell (src/ui/shell.ts) highlight (ADR 0019, ADR 0024):
// Rhai (the cell editor's grammar, src/livebook/editor.ts), JSON (Lezer's), and TypeScript, Rust,
// the wasm text format, YAML, Markdown, Lean 4 and the POSIX shell as small line tokenizers. The C-family ones come from one tokenizer made per language
// by its words, so a fix to strings or comments fixes them all. The same parsers highlight the
// code blocks of a rendered document (highlightToHtml), so a block and a tab look alike. Tokens
// carry the `tok-*` classes app.css styles for light and dark.
import { jsonLanguage } from '@codemirror/lang-json';
import { StreamLanguage, type StringStream } from '@codemirror/language';
import { highlightCode } from '@lezer/highlight';
import type { Parser } from '@lezer/common';
import { rhai } from '../livebook/editor';
import { siteHighlighter } from './highlighter';
import type { Lang } from './sources';

export interface CLikeSpec {
  name: string;
  keywords: readonly string[];
  types?: readonly string[];
  atoms: readonly string[];
  /** Quotes a string opens with; a backtick may span lines (template, raw). */
  quotes: readonly string[];
  /** Rust: `'a` lifetimes, `'x'` chars, `name!` macros, `#[attr]`, nested block comments, r#"raw"#. */
  rust?: boolean;
  /** TypeScript: `@decorator`. */
  decorators?: boolean;
}

export interface CLikeState { comment: number; str: string | null; raw: number }

/** A line tokenizer for a C-family language described by `spec`. */
export function clikeToken(spec: CLikeSpec): (stream: StringStream, st: CLikeState) => string | null {
  const keywords = new Set(spec.keywords);
  const types = new Set(spec.types ?? []);
  const atoms = new Set(spec.atoms);
  const token = (stream: StringStream, st: CLikeState): string | null => {
    if (st.comment > 0) {
      while (!stream.eol()) {
        if (spec.rust && stream.match('/*')) st.comment++;
        else if (stream.match('*/')) { st.comment--; if (st.comment === 0) break; } else stream.next();
      }
      return 'comment';
    }
    if (st.raw > 0) {
      const close = `"${'#'.repeat(st.raw - 1)}`;
      if (stream.skipTo(close)) { stream.match(close); st.raw = 0; } else stream.skipToEnd();
      return 'string';
    }
    if (st.str) {
      let esc = false;
      let ch: string | void;
      while ((ch = stream.next()) !== undefined) {
        if (ch === st.str && !esc) { st.str = null; break; }
        esc = !esc && ch === '\\';
      }
      // a quote other than a backtick does not span lines (Rust strings do, with a backslash)
      if (st.str && st.str !== '`' && !spec.rust && !esc) st.str = null;
      return 'string';
    }
    if (stream.eatSpace()) return null;
    if (stream.match('//')) { stream.skipToEnd(); return 'comment'; }
    if (stream.match('/*')) { st.comment = 1; return token(stream, st); }
    if (spec.rust) {
      if (stream.match(/^#!?\[[^\]]*\]?/)) return 'meta';
      const raw = stream.match(/^b?r(#*)"/) as RegExpMatchArray | null;
      if (raw) { st.raw = raw[1].length + 1; return token(stream, st); }
      if (stream.match(/^b?'(\\.|[^'\\])'/)) return 'string';
      if (stream.match(/^'[A-Za-z_]\w*/)) return 'labelName';
    }
    if (spec.decorators && stream.match(/^@[A-Za-z_]\w*/)) return 'meta';
    const ch = stream.peek()!;
    if (spec.quotes.includes(ch)) { stream.next(); st.str = ch; return token(stream, st); }
    if (stream.match(/^0x[0-9a-fA-F_]+|^0b[01_]+|^0o[0-7_]+|^\d[\d_]*(\.\d[\d_]*)?([eE][+-]?\d+)?(_?[iuf](8|16|32|64|128|size))?n?/)) return 'number';
    if (stream.match(/^[A-Za-z_$][\w$]*/)) {
      const w = stream.current();
      if (keywords.has(w)) return 'keyword';
      if (atoms.has(w)) return 'atom';
      if (types.has(w)) return 'typeName';
      if (spec.rust && stream.peek() === '!' && !stream.match('!=', false)) { stream.next(); return 'macroName'; }
      if (stream.peek() === '(' || (spec.rust && stream.match('::<', false))) return 'variableName.function';
      if (/^[A-Z]/.test(w)) return 'typeName';
      return 'variableName';
    }
    if (stream.match(/^(===|!==|==|!=|<=|>=|=>|->|&&|\|\||\?\?|\?\.|::|\.\.\.?|[-+*/%<>=!&|^~?:])/)) return 'operator';
    stream.next();
    return /[{}()[\]]/.test(ch) ? 'bracket' : 'punctuation';
  };
  return token;
}

export const TYPESCRIPT: CLikeSpec = {
  name: 'typescript',
  keywords: ['abstract', 'as', 'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'declare',
    'default', 'delete', 'do', 'else', 'enum', 'export', 'extends', 'finally', 'for', 'from', 'function', 'get', 'if',
    'implements', 'import', 'in', 'instanceof', 'interface', 'keyof', 'let', 'new', 'of', 'private', 'protected',
    'public', 'readonly', 'return', 'satisfies', 'set', 'static', 'super', 'switch', 'this', 'throw', 'try', 'type',
    'typeof', 'var', 'void', 'while', 'yield'],
  types: ['number', 'string', 'boolean', 'unknown', 'never', 'any', 'object', 'bigint', 'symbol'],
  atoms: ['true', 'false', 'null', 'undefined', 'NaN', 'Infinity'],
  quotes: ['"', "'", '`'],
  decorators: true,
};

export const RUST: CLikeSpec = {
  name: 'rust',
  keywords: ['as', 'async', 'await', 'break', 'const', 'continue', 'crate', 'dyn', 'else', 'enum', 'extern', 'fn', 'for',
    'if', 'impl', 'in', 'let', 'loop', 'match', 'mod', 'move', 'mut', 'pub', 'ref', 'return', 'self', 'Self', 'static',
    'struct', 'super', 'trait', 'type', 'unsafe', 'use', 'where', 'while'],
  types: ['i8', 'i16', 'i32', 'i64', 'i128', 'isize', 'u8', 'u16', 'u32', 'u64', 'u128', 'usize', 'f32', 'f64', 'bool',
    'char', 'str', 'String', 'Vec', 'Option', 'Result', 'Box'],
  atoms: ['true', 'false', 'None', 'Some', 'Ok', 'Err'],
  quotes: ['"'],
  rust: true,
};

export const WAT: CLikeSpec = {
  name: 'wat',
  keywords: ['module', 'func', 'param', 'result', 'export', 'import', 'memory', 'table', 'global', 'type', 'local'],
  types: ['i32', 'i64', 'f32', 'f64', 'v128', 'funcref', 'externref'],
  atoms: [],
  quotes: ['"'],
};

const clikeLanguage = (spec: CLikeSpec) => StreamLanguage.define<CLikeState>({
  name: spec.name,
  startState: () => ({ comment: 0, str: null, raw: 0 }),
  token: clikeToken(spec),
  languageData: { commentTokens: { line: '//', block: { open: '/*', close: '*/' } } },
});

/** The wasm text format's `;;` comments before the C-family rules. */
const watToken = (() => {
  const base = clikeToken(WAT);
  return (stream: StringStream, st: CLikeState): string | null => {
    if (!st.str && stream.match(';;')) { stream.skipToEnd(); return 'comment'; }
    if (!st.str && stream.match(/^\$[\w.]+/)) return 'variableName.function';
    return base(stream, st);
  };
})();

export interface LineState { fence: boolean; front: boolean; line: number }

export interface LeanState { comment: number; str: boolean }

/**
 * Lean 4's command and term keywords; `sorry` and `admit` are marked invalid: the gate refuses
 * them outside the open goals config/lean-open-goals.yaml lists.
 */
export const LEAN_KEYWORDS: readonly string[] = ['abbrev', 'at', 'axiom', 'by', 'calc', 'class',
  'decreasing_by', 'def', 'deriving', 'do', 'else', 'end', 'example', 'for', 'from', 'fun', 'have',
  'if', 'import', 'in', 'induction', 'inductive', 'instance', 'lemma', 'let', 'match', 'mutual',
  'namespace', 'noncomputable', 'open', 'partial', 'private', 'protected', 'return', 'section',
  'set_option', 'show', 'structure', 'suffices', 'termination_by', 'then', 'theorem', 'universe',
  'variable', 'where', 'with'];
/** Tactics a proof reads by. */
export const LEAN_TACTICS: readonly string[] = ['aesop', 'apply', 'assumption', 'cases',
  'constructor', 'contradiction', 'decide', 'exact', 'exact_mod_cast', 'exfalso', 'exists', 'ext',
  'funext', 'generalizing', 'grind', 'intro', 'intros', 'linarith', 'next', 'norm_num', 'obtain',
  'omega', 'push_cast', 'rcases', 'refine', 'rename_i', 'rfl', 'rintro', 'rw', 'simp', 'simp_all',
  'simp_arith', 'simpa', 'specialize', 'split', 'subst', 'trivial', 'unfold', 'use', 'using'];

/** Lean 4: nested `/- -/` comments, `--` lines, strings, `@[attributes]`, «names», `quoted names, unicode operators. */
export function leanToken(stream: StringStream, st: LeanState): string | null {
  if (st.comment > 0) {
    while (!stream.eol()) {
      if (stream.match('/-')) st.comment++;
      else if (stream.match('-/')) { st.comment--; if (st.comment === 0) break; } else stream.next();
    }
    return 'comment';
  }
  if (st.str) {
    let esc = false;
    let ch: string | void;
    while ((ch = stream.next()) !== undefined) {
      if (ch === '"' && !esc) { st.str = false; break; }
      esc = !esc && ch === '\\';
    }
    return 'string';
  }
  if (stream.eatSpace()) return null;
  if (stream.match('--')) { stream.skipToEnd(); return 'comment'; }
  if (stream.match('/-')) { st.comment = 1; return leanToken(stream, st); }
  if (stream.match(/^@\[[^\]]*\]?/)) return 'meta';
  if (stream.match(/^«[^»]*»?/)) return 'variableName';
  if (stream.peek() === '"') { stream.next(); st.str = true; return leanToken(stream, st); }
  if (stream.match(/^'(\\.|[^'\\])'/)) return 'string';
  if (stream.match(/^`+[\p{L}_][\p{L}\p{N}_'.]*/u)) return 'atom';
  if (stream.match(/^0x[0-9a-fA-F]+|^\d+(\.\d+)?/)) return 'number';
  if (stream.match(/^[λ∀∃¬∧∨→←↔≤≥≠∣·⟨⟩∘×∈∉⊆∪∩]|^(:=|=>|->|<-|<->|\|>|<\||[-+*/%<>=!&|^~?:])/)) {
    return /^[⟨⟩]$/.test(stream.current()) ? 'bracket' : 'operator';
  }
  if (stream.match(/^[\p{L}_][\p{L}\p{N}_'!?]*(\.[\p{L}_][\p{L}\p{N}_'!?]*)*/u)) {
    const w = stream.current();
    if (w === 'sorry' || w === 'admit') return 'invalid';
    if (LEAN_KEYWORDS.includes(w)) return 'keyword';
    if (LEAN_TACTICS.includes(w)) return 'macroName';
    if (['True', 'False', 'true', 'false'].includes(w)) return 'atom';
    const last = w.split('.').at(-1)!;
    return /^[A-Z]/.test(last) ? 'typeName' : 'variableName';
  }
  const ch = stream.next()!;
  return /[{}()[\]]/.test(ch) ? 'bracket' : 'punctuation';
}

/** YAML: comments, keys, strings, numbers, atoms. */
export function yamlToken(stream: StringStream): string | null {
  if (stream.sol() && stream.match(/^---\s*$/)) return 'meta';
  if (stream.eatSpace()) return null;
  if (stream.match(/^#.*/)) return 'comment';
  if (stream.match(/^-(?=\s)/)) return 'punctuation';
  if (stream.match(/^[\w.-]+(?=\s*:(\s|$))/)) return 'propertyName';
  if (stream.match(/^"(\\.|[^"\\])*"?|^'([^']|'')*'?/)) return 'string';
  if (stream.match(/^-?\d[\d_.]*(e[+-]?\d+)?(?=[\s,\]}]|$)/i)) return 'number';
  if (stream.match(/^(true|false|null|~)(?=[\s,\]}]|$)/)) return 'atom';
  if (stream.match(/^[:,[\]{}|>]/)) return 'punctuation';
  stream.match(/^[^\s:,[\]{}#]+/) || stream.next();
  return 'string';
}

/** Markdown: front matter, headings, fences, quotes, lists, emphasis, code spans and links. */
export function markdownToken(stream: StringStream, st: LineState): string | null {
  if (stream.sol()) {
    st.line++;
    if (st.line === 1 && stream.match(/^---\s*$/)) { st.front = true; return 'meta'; }
    if (st.front) {
      if (stream.match(/^---\s*$/)) { st.front = false; return 'meta'; }
      return yamlToken(stream);
    }
    if (stream.match(/^(```|~~~)/)) { st.fence = !st.fence; stream.skipToEnd(); return 'meta'; }
    if (st.fence) { stream.skipToEnd(); return 'literal'; }
    if (stream.match(/^#{1,6}\s.*/)) return 'heading';
    if (stream.match(/^>\s?/)) return 'quote';
    if (stream.match(/^\s*([-*+]|\d+[.)])\s/)) return 'keyword';
    if (stream.match(/^\|/)) return 'punctuation';
  }
  if (st.front) return yamlToken(stream);
  if (st.fence) { stream.skipToEnd(); return 'literal'; }
  if (stream.match(/^`[^`]*`/)) return 'literal';
  if (stream.match(/^\*\*[^*]+\*\*|^__[^_]+__/)) return 'strong';
  if (stream.match(/^\*[^*\s][^*]*\*|^_[^_\s][^_]*_/)) return 'emphasis';
  if (stream.match(/^!?\[[^\]]*\]\([^)]*\)/)) return 'link';
  if (stream.match(/^https?:\/\/\S+/)) return 'url';
  if (stream.match('|')) return 'punctuation';
  stream.next();
  while (!stream.eol() && !/[`*_[!|h]/.test(stream.peek()!)) stream.next();
  return null;
}

export interface ShellState { str: string | null; command: boolean }

const SHELL_KEYWORDS = new Set(['if', 'then', 'else', 'elif', 'fi', 'for', 'while', 'until', 'do', 'done', 'case', 'esac',
  'in', 'function', 'select', 'time', 'export', 'local', 'readonly', 'return', 'exit']);

/** The POSIX shell: a `$ ` prompt, comments, quotes, `$VAR` and `${…}`, flags, operators, and each command's name. */
export function shellToken(stream: StringStream, st: ShellState): string | null {
  if (stream.sol()) {
    st.command = true;
    if (!st.str && stream.match(/^[$%#>] (?=\S)/)) return 'meta';
  }
  if (st.str) {
    let esc = false;
    let ch: string | void;
    while ((ch = stream.next()) !== undefined) {
      if (ch === st.str && !esc) { st.str = null; break; }
      esc = st.str === '"' && !esc && ch === '\\';
    }
    return 'string';
  }
  if (stream.eatSpace()) return null;
  if (stream.match(/^#.*/)) return 'comment';
  const ch = stream.peek()!;
  if (ch === '"' || ch === "'") { stream.next(); st.str = ch; st.command = false; return shellToken(stream, st); }
  if (stream.match(/^\$(\{[^}]*\}?|\(\(?|[A-Za-z_]\w*|[0-9@#?$!*-])/)) return 'variableName.special';
  if (stream.match(/^(\|\||&&|;;|[|;&]|>>|[<>]&?\d?)/)) { st.command = /[|;&]/.test(stream.current()); return 'operator'; }
  if (stream.match(/^--?[A-Za-z0-9][\w-]*(=)?/)) return 'propertyName';
  if (stream.match(/^\d+(?=\s|$|[;|&)])/)) return 'number';
  if (stream.match(/^[^\s"'|;&<>$()]+/)) {
    const w = stream.current();
    if (SHELL_KEYWORDS.has(w)) { st.command = !['in'].includes(w); return 'keyword'; }
    if (st.command) {
      st.command = false;
      if (/^[A-Za-z_]\w*=/.test(w)) { st.command = true; return 'propertyName'; }
      return 'variableName.function';
    }
    return null;
  }
  stream.next();
  return /[()]/.test(ch) ? 'bracket' : 'punctuation';
}

export const typescript = clikeLanguage(TYPESCRIPT);
export const rust = clikeLanguage(RUST);
export const wat = StreamLanguage.define<CLikeState>({
  name: 'wat', startState: () => ({ comment: 0, str: null, raw: 0 }), token: watToken,
  languageData: { commentTokens: { line: ';;' } },
});
export const yaml = StreamLanguage.define<Record<string, never>>({ name: 'yaml', startState: () => ({}), token: (s) => yamlToken(s) });
export const lean4 = StreamLanguage.define<LeanState>({
  name: 'lean4', startState: () => ({ comment: 0, str: false }), token: leanToken,
  languageData: { commentTokens: { line: '--', block: { open: '/-', close: '-/' } } },
});
export const shell = StreamLanguage.define<ShellState>({
  name: 'shell', startState: () => ({ str: null, command: true }), token: shellToken,
  languageData: { commentTokens: { line: '#' } },
});
export const markdown = StreamLanguage.define<LineState>({
  name: 'markdown', startState: () => ({ fence: false, front: false, line: 0 }), token: markdownToken,
});

/** The CodeMirror language of a file's language; null for plain text. */
export function languageOf(lang: Lang): StreamLanguage<unknown> | typeof jsonLanguage | null {
  switch (lang) {
    case 'typescript': return typescript as StreamLanguage<unknown>;
    case 'rust': return rust as StreamLanguage<unknown>;
    case 'rhai': return rhai as StreamLanguage<unknown>;
    case 'wat': return wat as StreamLanguage<unknown>;
    case 'yaml': return yaml as StreamLanguage<unknown>;
    case 'markdown': return markdown as StreamLanguage<unknown>;
    case 'lean4': return lean4 as StreamLanguage<unknown>;
    case 'shell': return shell as StreamLanguage<unknown>;
    case 'json': return jsonLanguage;
    default: return null;
  }
}

/** A fenced block's info string as a language (```ts, ```rust, ```rhai, ```json …). */
export function fenceLang(info: string): Lang {
  const w = info.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  if (['ts', 'typescript', 'js', 'javascript', 'mjs', 'tsx'].includes(w)) return 'typescript';
  if (['rs', 'rust'].includes(w)) return 'rust';
  if (w === 'rhai') return 'rhai';
  if (['json', 'jsonc'].includes(w)) return 'json';
  if (['yaml', 'yml'].includes(w)) return 'yaml';
  if (['md', 'markdown'].includes(w)) return 'markdown';
  if (['wat', 'wasm'].includes(w)) return 'wat';
  if (['lean', 'lean4'].includes(w)) return 'lean4';
  if (['sh', 'bash', 'shell', 'zsh', 'console', 'shell-session'].includes(w)) return 'shell';
  return 'text';
}

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => ESC[c]);

/** `code` as HTML: escaped text in spans with the `tok-*` classes the editor uses. */
export function highlightToHtml(code: string, lang: Lang): string {
  const language = languageOf(lang);
  if (!language) return escapeHtml(code);
  const parser = (language as { parser: Parser }).parser;
  let html = '';
  highlightCode(code, parser.parse(code), siteHighlighter,
    (text, classes) => { html += classes ? `<span class="${classes}">${escapeHtml(text)}</span>` : escapeHtml(text); },
    () => { html += '\n'; });
  return html;
}
