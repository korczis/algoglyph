// The tokens of a Rhai script as far as completion needs them: what is a comment or a text, and where
// each begins and ends. Apart from the editor, so that a test and calls.ts read it without CodeMirror.

export interface Lexed { text: string; from: number; to: number; kind: 'comment' | 'text' | 'code'; closed: boolean }

const TOKEN = /\/\/.*|\/\*[\s\S]*?(?:\*\/|$)|"(?:[^"\\]|\\[\s\S])*(?:"|$)|`[^`]*(?:`|$)|'(?:\\.|[^'\\\n])'|#\{|[\w.]+|[^\s\w]/g;

export function* lex(script: string): Generator<Lexed> {
  for (const m of script.matchAll(TOKEN)) {
    const [text] = m;
    const kind = /^\/[/*]/.test(text) ? 'comment' : /^["`]|^'./.test(text) ? 'text' : 'code';
    const closed = kind === 'text' ? /^(?:"(?:[^"\\]|\\[\s\S])*"|`[^`]*`|'.+')$/s.test(text) : !text.startsWith('//') && (!text.startsWith('/*') || (text.length > 3 && text.endsWith('*/')));
    yield { text, from: m.index, to: m.index + text.length, kind, closed };
  }
}

/** The comment or the text the caret is inside of; null in code. A line comment holds its own end. */
export function inside(script: string, pos: number): Lexed | null {
  for (const t of lex(script)) {
    if (t.from >= pos) return null;
    if (t.kind !== 'code' && (t.closed ? pos < t.to : pos <= t.to)) return t;
  }
  return null;
}
