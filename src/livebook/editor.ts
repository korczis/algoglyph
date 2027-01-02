// The cell editor: CodeMirror 6 with Rhai and JSON highlighting, line numbers, bracket matching
// and closing, history, search, indentation, and completion of what a cell may read (the cells
// before it, the capability functions, Rhai's own words). Ctrl/Cmd-Enter evaluates the cell.
// Tokens carry classes (`tok-*`), styled in app.css for light and dark, so a theme switch needs
// no editor rebuilt. Loaded with the first document opened, never with the catalogue.
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap, snippet, type CompletionContext } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { json } from '@codemirror/lang-json';
import { bracketMatching, indentOnInput, StreamLanguage, syntaxHighlighting, type StringStream } from '@codemirror/language';
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search';
import { EditorState, type Extension } from '@codemirror/state';
import { drawSelection, EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers, placeholder } from '@codemirror/view';
import { siteHighlighter } from '../ide/highlighter';
import { reachableChoices } from '../ui/choice-list';
import { inside } from './rhai-lex';

export const RHAI_KEYWORDS = ['let', 'const', 'fn', 'if', 'else', 'switch', 'while', 'loop', 'for', 'in', 'do', 'until', 'break',
  'continue', 'return', 'throw', 'try', 'catch', 'import', 'export', 'as', 'private', 'this', 'global', 'is_def_var', 'is_def_fn'];
const ATOMS = new Set(['true', 'false', '()']);
const KEYWORDS = new Set(RHAI_KEYWORDS);
const BUILTINS = ['print', 'debug', 'type_of', 'len', 'push', 'pop', 'contains', 'keys', 'values', 'map', 'filter', 'reduce',
  'sort', 'reverse', 'abs', 'sqrt', 'floor', 'ceiling', 'round', 'to_float', 'to_int', 'to_string', 'min', 'max', 'range',
  'sum', 'all', 'some', 'index_of', 'split', 'trim', 'parse_int', 'parse_float', 'capabilities'];

interface RhaiState { comment: boolean; str: '"' | '`' | null }

/** One Rhai token: comments (line, doc, block), strings, numbers, keywords, map literals. */
export function rhaiToken(stream: StringStream, st: RhaiState): string | null {
  if (st.comment) {
    if (stream.skipTo('*/')) { stream.next(); stream.next(); st.comment = false; } else stream.skipToEnd();
    return 'comment';
  }
  if (st.str) {
    let esc = false;
    let ch: string | void;
    while ((ch = stream.next()) !== undefined) {
      if (ch === st.str && !esc) { st.str = null; break; }
      esc = !esc && ch === '\\';
    }
    return 'string';
  }
  if (stream.eatSpace()) return null;
  if (stream.match('//')) { stream.skipToEnd(); return 'comment'; }
  if (stream.match('/*')) { st.comment = true; return rhaiToken(stream, st); }
  if (stream.match('#{')) return 'bracket';
  const ch = stream.peek()!;
  if (ch === '"' || ch === '`') { stream.next(); st.str = ch; return rhaiToken(stream, st); }
  if (stream.match(/^'(\\.|[^'])'/)) return 'string';
  if (stream.match(/^0x[0-9a-fA-F_]+|^0b[01_]+|^\d[\d_]*(\.\d[\d_]*)?(e[+-]?\d+)?/)) return 'number';
  if (stream.match(/^[A-Za-z_][\w]*/)) {
    const w = stream.current();
    if (KEYWORDS.has(w)) return 'keyword';
    if (ATOMS.has(w)) return 'atom';
    if (stream.peek() === '(') return 'variableName.function';
    if (stream.peek() === ':' && !stream.match('::', false)) return 'propertyName';
    return 'variableName';
  }
  if (stream.match(/^(==|!=|<=|>=|&&|\|\||\+=|-=|\*=|\/=|\?\?|\?\.|\.\.=?|=>|[-+*\/%<>=!&|^])/)) return 'operator';
stream.next();
return /[{}()[\]]/.test(ch) ? 'bracket' : 'punctuation';
}

/** Rhai, tokenized line by line. */
export const rhai = StreamLanguage.define<RhaiState>({
  name: 'rhai',
  startState: () => ({ comment: false, str: null }),
  token: rhaiToken,
  languageData: { commentTokens: { line: '//', block: { open: '/*', close: '*/' } }, closeBrackets: { brackets: ['(', '[', '{', '"', '`'] } },
});

export interface EditorOptions {
  doc: string;
  lang: 'rhai' | 'json';
  label: string;
  readonly?: boolean;
  /** Names a cell may read here, offered first; `apply` is what choosing one writes. */
  names?: () => { label: string; detail?: string; apply?: string; boost?: number }[];
  /** What may stand at the caret inside a call of a known function, and the text it replaces; null where it is in none. */
  call?: (text: string, pos: number) => { from: number; to: number; options: { label: string; detail?: string; info?: string; apply?: string }[] } | null;
  /** More of the editor: the Rhai assistance (src/ide/rhai-assist.ts), attributes. */
  extensions?: Extension[];
  placeholder?: string;
  onChange?: (text: string) => void;
  onRun?: () => void;
}

export interface CellEditor { el: HTMLElement; view: EditorView; set(text: string): void; destroy(): void }

/** What choosing an entry writes; the caret waits inside an empty map it opens. */
const written = (apply?: string) => (apply?.includes('#{ }') ? snippet(apply.replace('#{ }', '#\\{ ${} \\}')) : apply);

export function cellEditor(o: EditorOptions): CellEditor {
  const complete = (ctx: CompletionContext) => {
    const text = ctx.state.doc.toString();
    // a comment and a text are the reader's own words; only a call's schema names what a text may be
    const quoted = inside(text, ctx.pos);
    const word = ctx.matchBefore(/[\w.]*/);
    if (!word || quoted?.kind === 'comment' || (!quoted && word.from === word.to && !ctx.explicit)) return null;
    const call = o.call?.(text, quoted ? ctx.pos : word.from);
    if (call?.options.length) {
      // asked for on a finished value, its alternatives are offered, not only what begins like it
      const whole = ctx.explicit && !!quoted && call.options.some((c) => c.label === quoted.text);
      return { from: call.from, to: Math.max(call.to, ctx.pos), options: call.options.map((c, i) => ({ ...c, apply: written(c.apply), type: 'property', boost: -i })), ...(whole ? { filter: false } : { validFor: quoted ? /^"[^"]*$/ : /^\w*$/ }) };
    }
    if (quoted) return null;
    const names = (o.names?.() ?? []).map((n) => ({ label: n.label, detail: n.detail ?? 'cell', apply: written(n.apply), type: 'variable', boost: n.boost ?? 2 }));
    return {
      from: word.from,
      options: [...names, ...RHAI_KEYWORDS.map((k) => ({ label: k, type: 'keyword' })), ...BUILTINS.map((b) => ({ label: b, type: 'function' }))],
      validFor: /^[\w]*$/,
    };
  };
  const exts: Extension[] = [
    lineNumbers(), highlightActiveLineGutter(), history(), drawSelection(), indentOnInput(), bracketMatching(), closeBrackets(),
    highlightActiveLine(), highlightSelectionMatches(), syntaxHighlighting(siteHighlighter),
    o.lang === 'json' ? json() : rhai,
    keymap.of([
      // Ctrl-Enter everywhere, Cmd-Enter on macOS too
      { key: 'Ctrl-Enter', run: () => { o.onRun?.(); return true; } },
      { key: 'Mod-Enter', run: () => { o.onRun?.(); return true; } },
      ...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap, ...completionKeymap, indentWithTab,
    ]),
    EditorView.contentAttributes.of({ 'aria-label': o.label, 'aria-multiline': 'true' }),
    EditorView.lineWrapping,
    placeholder(o.placeholder ?? (o.lang === 'json' ? '{ }' : '// Rhai: earlier cells are variables')),
    ...(o.extensions ?? []),
  ];
  if (o.lang === 'rhai') exts.push(autocompletion({ override: [complete], icons: false }), reachableChoices);
  if (o.readonly) exts.push(EditorState.readOnly.of(true), EditorView.editable.of(false));
  if (o.onChange) exts.push(EditorView.updateListener.of((u) => { if (u.docChanged) o.onChange!(u.state.doc.toString()); }));
  const el = document.createElement('div');
  el.className = 'ag-editor rounded-lg border border-gray overflow-hidden text-sm';
  el.dataset.editor = o.lang;
  const view = new EditorView({ state: EditorState.create({ doc: o.doc, extensions: exts }), parent: el });
  return {
    el, view,
    set(text) {
      if (text === view.state.doc.toString()) return;
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
    },
    destroy: () => view.destroy(),
  };
}
