// The IDE's grammars (src/ide/languages.ts, ADR 0019): each tokenizer on lines whose tokens are
// known, and the HTML the rendered documents' code blocks get from them.
import { StringStream } from '@codemirror/language';
import { describe, expect, it } from 'vitest';
import {
  clikeToken, escapeHtml, fenceLang, highlightToHtml, languageOf, leanToken, markdownToken, RUST, TYPESCRIPT, wat,
  yamlToken,
  type CLikeState, type LeanState, type LineState,
} from '../src/ide/languages';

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
const clike = (): CLikeState => ({ comment: 0, str: null, raw: 0 });
const leanState = (): LeanState => ({ comment: 0, str: false });
const styleOf = (list: [string, string | null][], text: string) => list.find(([t]) => t === text)?.[1];

describe('the C-family tokenizer', () => {
  it('reads TypeScript: keywords, types, atoms, decorators, strings across a template, numbers, calls, operators', () => {
    const ts = tokens(
      "@final export const n: number = 0x1F + 2.5e3 ?? null;\nlet s = `a\nb` + 'c' + \"d\";\nfoo(Bar);\n/* x\n y */ x // tail",
      clikeToken(TYPESCRIPT), clike());
    expect(styleOf(ts, '@final')).toBe('meta');
    expect(styleOf(ts, 'export')).toBe('keyword');
    expect(styleOf(ts, 'number')).toBe('typeName');
    expect(styleOf(ts, '0x1F')).toBe('number');
    expect(styleOf(ts, '2.5e3')).toBe('number');
    expect(styleOf(ts, '??')).toBe('operator');
    expect(styleOf(ts, 'null')).toBe('atom');
    expect(styleOf(ts, ';')).toBe('punctuation');
    expect(styleOf(ts, '`a')).toBe('string');
    expect(styleOf(ts, 'b`')).toBe('string');
    expect(styleOf(ts, "'c'")).toBe('string');
    expect(styleOf(ts, 'foo')).toBe('variableName.function');
    expect(styleOf(ts, 'Bar')).toBe('typeName');
    expect(styleOf(ts, '(')).toBe('bracket');
    expect(styleOf(ts, '/* x')).toBe('comment');
    expect(styleOf(ts, ' y */')).toBe('comment');
    expect(styleOf(ts, '// tail')).toBe('comment');
    expect(styleOf(ts, 'x')).toBe('variableName');
  });

  it('ends a plain TypeScript string at the line\'s end', () => {
    const st = clike();
    tokens('"open', clikeToken(TYPESCRIPT), st);
    expect(st.str).toBeNull();
  });

  it('reads Rust: attributes, raw strings, chars, lifetimes, macros, nested comments, turbofish, multi-line strings', () => {
    const rs = tokens(
      "#[no_mangle]\npub fn f<'a>(x: &'a str) -> usize { println!(\"{}\", 'c'); let r = r#\"raw\"#; collect::<Vec<u8>>(); 1_000u32 }\n/* a /* b */ c */ done\nlet s = \"one\\\ntwo\";\nlet q = br##\"two\nlines\"##;",
      clikeToken(RUST), clike());
    expect(styleOf(rs, '#[no_mangle]')).toBe('meta');
    expect(styleOf(rs, 'pub')).toBe('keyword');
    expect(styleOf(rs, "'a")).toBe('labelName');
    expect(styleOf(rs, 'str')).toBe('typeName');
    expect(styleOf(rs, '->')).toBe('operator');
    expect(styleOf(rs, 'println!')).toBe('macroName');
    expect(styleOf(rs, "'c'")).toBe('string');
    expect(styleOf(rs, 'r#"raw"#')).toBe('string');
    expect(styleOf(rs, 'collect')).toBe('variableName.function');
    expect(styleOf(rs, '1_000u32')).toBe('number');
    expect(styleOf(rs, '/* a /* b */ c */')).toBe('comment');
    expect(styleOf(rs, 'done')).toBe('variableName');
    expect(styleOf(rs, '"one\\')).toBe('string');
    expect(styleOf(rs, 'two";')?.startsWith('string') ?? styleOf(rs, 'two"')).toBeTruthy();
    expect(styleOf(rs, 'br##"two')).toBe('string');
    expect(styleOf(rs, 'lines"##')).toBe('string');
  });

  it('reads the wasm text format with its own comments and names', () => {
    const html = highlightToHtml(';; a note\n(func $ag_x_run (export "ag_x_run") (param i32) (result f64))', 'wat');
    expect(html).toContain('<span class="tok-comment">;; a note</span>');
    expect(html).toContain('<span class="tok-keyword">func</span>');
    expect(html).toContain('$ag_x_run</span>');
    expect(html).toContain('<span class="tok-typeName">i32</span>');
    expect(html).toContain('<span class="tok-string">&quot;ag_x_run&quot;</span>');
    expect(wat.name).toBe('wat');
  });
});

describe('the YAML and Markdown tokenizers', () => {
  it('reads YAML: document marks, comments, keys, strings, numbers, atoms, punctuation and plain scalars', () => {
    const y = tokens("---\nid: adr-0019 # the number\nlist:\n  - 'one'\n  - \"two\"\nn: -1.5e3\nok: true\nmap: {a: b}\nblock: |", (s) => yamlToken(s), {});
    expect(styleOf(y, '---')).toBe('meta');
    expect(styleOf(y, 'id')).toBe('propertyName');
    expect(styleOf(y, 'adr-0019')).toBe('string');
    expect(styleOf(y, '# the number')).toBe('comment');
    expect(styleOf(y, '-')).toBe('punctuation');
    expect(styleOf(y, "'one'")).toBe('string');
    expect(styleOf(y, '"two"')).toBe('string');
    expect(styleOf(y, '-1.5e3')).toBe('number');
    expect(styleOf(y, 'true')).toBe('atom');
    expect(styleOf(y, '{')).toBe('punctuation');
    expect(styleOf(y, '|')).toBe('punctuation');
  });

  it('reads Markdown: front matter, headings, fences, quotes, lists, tables, emphasis, code, links and URLs', () => {
    const st: LineState = { fence: false, front: false, line: 0 };
    const md = tokens([
      '---', 'title: x', '---', '# Head', '> said', '- item **bold** and *it* or _it_ and __b__', '```rust', 'let x = 1;', '```',
      '| a | b |', 'see `code` and [a link](x.md) and ![img](i.png) at https://example.org/x', 'plain words only',
    ].join('\n'), markdownToken, st);
    expect(md.filter(([, s]) => s === 'meta').map(([t]) => t)).toEqual(['---', '---', '```rust', '```']);
    expect(styleOf(md, 'title')).toBe('propertyName');
    expect(styleOf(md, '# Head')).toBe('heading');
    expect(styleOf(md, '> ')).toBe('quote');
    expect(styleOf(md, '- ')).toBe('keyword');
    expect(styleOf(md, '**bold**')).toBe('strong');
    expect(styleOf(md, '*it*')).toBe('emphasis');
    expect(styleOf(md, '_it_')).toBe('emphasis');
    expect(styleOf(md, '__b__')).toBe('strong');
    expect(styleOf(md, 'let x = 1;')).toBe('literal');
    expect(styleOf(md, '|')).toBe('punctuation');
    expect(styleOf(md, '`code`')).toBe('literal');
    expect(styleOf(md, '[a link](x.md)')).toBe('link');
    expect(styleOf(md, '![img](i.png)')).toBe('link');
    expect(styleOf(md, 'https://example.org/x')).toBe('url');
    expect(styleOf(md, 'plain words only')).toBeNull();
    expect(st.fence).toBe(false);
  });

  it('keeps a fence and front matter open across a line\'s rest', () => {
    const st: LineState = { fence: true, front: false, line: 3 };
    const s = new StringStream('  code', 4, 2);
    s.pos = 1;
    s.start = 1;
    expect(markdownToken(s, st)).toBe('literal');
    const f: LineState = { fence: false, front: true, line: 2 };
    const t = new StringStream('a: 1', 4, 2);
    t.pos = 1;
    t.start = 1;
    expect(markdownToken(t, f)).toBe('punctuation');
  });
});

describe('the Lean 4 tokenizer', () => {
  it('reads Lean: nested comments, docstrings, keywords, tactics, attributes, names, strings, numbers, operators', () => {
    const src = [
      '/-! # Title',
      '  /- nested -/ still -/',
      '@[simp] theorem euclid_eq_gcd (a b : Nat) : euclid a b = Nat.gcd a b := by',
      '  induction a, b using euclid.induct with -- tail',
      '  | case1 a => simp [euclid]; exact ⟨h, «euclid-gcd»⟩',
      'def s := "a \\" b" ++ `algorithms 42 ∀ x, x ≤ 1 → True',
      'theorem bad : 1 = 2 := by sorry',
    ].join('\n');
    const t = tokens(src, leanToken, leanState());
    expect(styleOf(t, '/-! # Title')).toBe('comment');
    expect(styleOf(t, '  /- nested -/ still -/')).toBe('comment');
    expect(styleOf(t, '@[simp]')).toBe('meta');
    expect(styleOf(t, 'theorem')).toBe('keyword');
    expect(styleOf(t, 'euclid_eq_gcd')).toBe('variableName');
    expect(styleOf(t, 'Nat')).toBe('typeName');
    expect(styleOf(t, 'Nat.gcd')).toBe('variableName');
    expect(styleOf(t, ':=')).toBe('operator');
    expect(styleOf(t, 'induction')).toBe('keyword');
    expect(styleOf(t, 'simp')).toBe('macroName');
    expect(styleOf(t, '-- tail')).toBe('comment');
    expect(styleOf(t, '⟨')).toBe('bracket');
    expect(styleOf(t, '«euclid-gcd»')).toBe('variableName');
    expect(styleOf(t, '"a \\" b"')).toBe('string');
    expect(styleOf(t, '`algorithms')).toBe('atom');
    expect(styleOf(t, '42')).toBe('number');
    expect(styleOf(t, '∀')).toBe('operator');
    expect(styleOf(t, '≤')).toBe('operator');
    expect(styleOf(t, 'True')).toBe('atom');
    expect(styleOf(t, 'sorry')).toBe('invalid');
    expect(styleOf(t, '[')).toBe('bracket');
  });

  it('keeps a block comment open across lines and a string open until its quote', () => {
    const st = leanState();
    tokens('/- a /- b -/', leanToken, st);
    expect(st.comment).toBe(1);
    const s2 = leanState();
    tokens('"open', leanToken, s2);
    expect(s2.str).toBe(true);
  });
});

describe('the languages a file and a fence name', () => {
  it('maps a fence\'s info string to a grammar', () => {
    expect(['ts', 'JS tsx', 'rs', 'rhai', 'jsonc', 'yml', 'md', 'wasm', 'sh', 'lean', 'cobol', ''].map(fenceLang))
      .toEqual(['typescript', 'typescript', 'rust', 'rhai', 'json', 'yaml', 'markdown', 'wat', 'shell', 'lean4', 'text', 'text']);
  });

  it('gives every language a grammar and plain text none', () => {
    for (const l of ['typescript', 'rust', 'rhai', 'wat', 'yaml', 'markdown', 'json', 'lean4', 'shell'] as const) expect(languageOf(l)).not.toBeNull();
    expect(languageOf('text')).toBeNull();
  });

  it('writes highlighted HTML with the editor\'s classes, escaped, and plain text escaped only', () => {
    const ts = highlightToHtml('const a = "<b>";\nfoo();', 'typescript');
    expect(ts).toContain('<span class="tok-keyword">const</span>');
    expect(ts).toContain('<span class="tok-string">&quot;&lt;b&gt;&quot;</span>');
    expect(ts.split('\n')).toHaveLength(2);
    expect(highlightToHtml('fn run(i) { i }', 'rhai')).toContain('<span class="tok-keyword">fn</span>');
    expect(highlightToHtml('{"a": 1}', 'json')).toContain('tok-number');
    expect(highlightToHtml('<x> & y', 'text')).toBe('&lt;x&gt; &amp; y');
    expect(escapeHtml(`'"`)).toBe('&#39;&quot;');
  });
});
