// What the IDE derives without a browser (src/ide/model.ts, ADR 0019): outlines, provenance notes,
// the Rhai driver, the native commands and the IDE's state in the URL.
import { describe, expect, it } from 'vitest';
import {
  docLang, ideQueryString, localeDocs, NAMES_FILE_PATH, outline, parseIdeQuery, provenanceNote, rhaiDriver, runCommands,
} from '../src/ide/model';
import type { Provenance } from '../src/ide/sources';

describe('the outline of a file', () => {
  it('lists TypeScript\'s top-level declarations', () => {
    const ts = 'import x from "y";\nexport default async function main() {}\nexport class Stage {}\ninterface P {}\nexport type T = 1;\nconst a = 1;\n  let inner = 2;';
    expect(outline(ts, 'typescript')).toEqual([
      { name: 'main', kind: 'function', line: 2, depth: 0 }, { name: 'Stage', kind: 'class', line: 3, depth: 0 },
      { name: 'P', kind: 'interface', line: 4, depth: 0 }, { name: 'T', kind: 'type', line: 5, depth: 0 },
      { name: 'a', kind: 'const', line: 6, depth: 0 },
    ]);
  });

  it('lists Rust items with their nesting', () => {
    const rs = 'pub(crate) struct Grid<T> {}\nimpl<T> Trait for Grid {\n    pub unsafe extern "C" fn ag_x_run() {}\n}\nmod tests;';
    expect(outline(rs, 'rust')).toEqual([
      { name: 'Grid<T>', kind: 'struct', line: 1, depth: 0 }, { name: 'Trait for Grid', kind: 'impl', line: 2, depth: 0 },
      { name: 'ag_x_run', kind: 'fn', line: 3, depth: 1 }, { name: 'tests', kind: 'mod', line: 5, depth: 0 },
    ]);
  });

  it('lists Rhai functions, wasm functions and top-level YAML keys', () => {
    expect(outline('fn run(input) {}\nprivate fn helper() {}', 'rhai').map((s) => s.name)).toEqual(['run', 'helper']);
    expect(outline('(module\n  (func $ag_x_run (export "x"))', 'wat')).toEqual([{ name: 'ag_x_run', kind: 'func', line: 2, depth: 1 }]);
    expect(outline('namespace A.B\n\n@[simp] theorem t_t (a : Nat) : a = a := rfl\ndef f := 1\nprivate lemma g\' : True := trivial', 'lean4'))
      .toEqual([
        { name: 'A.B', kind: 'namespace', line: 1, depth: 0 },
        { name: 't_t', kind: 'theorem', line: 3, depth: 0 },
        { name: 'f', kind: 'def', line: 4, depth: 0 },
        { name: "g'", kind: 'lemma', line: 5, depth: 0 },
      ]);
    expect(outline('id: 1\nlist:\n  nested: 2\n', 'yaml')).toEqual([{ name: 'id', kind: 'key', line: 1, depth: 0 }, { name: 'list', kind: 'key', line: 2, depth: 0 }]);
  });

  it('lists Markdown headings outside front matter and fences', () => {
    const md = '---\n# not: a heading\n---\n# Title\n```\n# code\n```\n### Deep ###';
    expect(outline(md, 'markdown')).toEqual([{ name: 'Title', kind: 'heading', line: 4, depth: 0 }, { name: 'Deep', kind: 'heading', line: 8, depth: 2 }]);
  });

  it('lists a JSON object\'s keys and nothing for an array, broken JSON or plain text', () => {
    expect(outline('{\n  "name": "x",\n  "tools": []\n}', 'json')).toEqual([{ name: 'name', kind: 'key', line: 2, depth: 0 }, { name: 'tools', kind: 'key', line: 3, depth: 0 }]);
    expect(outline('[1]', 'json')).toEqual([]);
    expect(outline('{', 'json')).toEqual([]);
    expect(outline('anything', 'text')).toEqual([]);
  });
});

describe('what the IDE says and runs', () => {
  it('says what every provenance means', () => {
    const all: Provenance[] = ['hand-written', 'derived', 'dynamic', 'generic', 'wasm', 'lean4'];
    const notes = all.map(provenanceNote);
    expect(new Set(notes).size).toBe(all.length);
    expect(provenanceNote('derived')).toContain('generator');
    expect(NAMES_FILE_PATH).toBe('sources/names.json');
  });

  it('drives a package the way the registry does, with and without its check', () => {
    expect(rhaiDriver(true)).toContain('#{ output: ide_output, check: check(input, ide_output) }');
    expect(rhaiDriver(false)).toContain('check: () }');
    expect(rhaiDriver(true)).toContain('let ide_output = run(input);');
  });

  it('writes the native commands with the input compacted and quoted for a shell', () => {
    expect(runCommands('quicksort', 'algorithms/quicksort/algorithm.rhai', '{ "keys": [3, 1] }')).toEqual({
      file: 'ide-quicksort.rhai',
      native: 'echo \'{"keys":[3,1]}\' | just capabilities rhai ide-quicksort.rhai --input -',
      invoke: 'echo \'{"keys":[3,1]}\' | just capabilities invoke algoglyph.quicksort -',
    });
    expect(runCommands('x', '', " it's ").native).toBe("echo 'it'\\''s' | just capabilities rhai ide-x.rhai --input -");
    expect(runCommands('x', '', '1').invoke).toContain('algoglyph.x');
  });

  it('keeps the IDE\'s state in the URL and leaves defaults out', () => {
    expect(parseIdeQuery('')).toEqual({ file: '', theme: 'dark', view: 'preview', max: false, h: '', shell: '', mode: 'run', step: 0, cmax: false, hooks: '', lang: '', ex: '' });
    const q = parseIdeQuery('file=a%2Fb.md&theme=light&view=source&max=1&h=run-it&shell=light.max');
    expect(q).toEqual({ file: 'a/b.md', theme: 'light', view: 'source', max: true, h: 'run-it', shell: 'light.max', mode: 'run', step: 0, cmax: false, hooks: '', lang: '', ex: '' });
    const c = parseIdeQuery('mode=step&step=3&cmax=1');
    expect(c).toMatchObject({ mode: 'step', step: 3, cmax: true });
    expect(ideQueryString(c)).toBe('mode=step&step=3&cmax=1');
    expect(ideQueryString(parseIdeQuery('hooks=count-events'))).toBe('hooks=count-events');
    expect(parseIdeQuery('hooks=../x').hooks).toBe('');
    expect(parseIdeQuery('mode=live').mode).toBe('live');
    expect(parseIdeQuery('mode=bogus&step=x').mode).toBe('run');
    expect(ideQueryString(parseIdeQuery('mode=live'))).toBe('mode=live');
    expect(ideQueryString(q)).toBe('file=a%2Fb.md&theme=light&view=source&max=1&h=run-it&shell=light.max');
    expect(ideQueryString(parseIdeQuery('theme=dark&view=preview'))).toBe('');
  });

  it('keeps the documents\' language in the URL beside the run state, and finds each language\'s document', () => {
    const q = parseIdeQuery('lang=cs&mode=step&step=2');
    expect(q).toMatchObject({ lang: 'cs', mode: 'step', step: 2 });
    expect(ideQueryString(q)).toBe('mode=step&step=2&lang=cs');
    expect(parseIdeQuery('lang=czech').lang).toBe('');
    expect(parseIdeQuery('lang=<b>').lang).toBe('');
    const e = parseIdeQuery('ex=max-heap');
    expect(e.ex).toBe('max-heap');
    expect(ideQueryString(e)).toBe('ex=max-heap');
    expect(parseIdeQuery('ex=<b>').ex).toBe('');
    expect(docLang('algorithms/binary-search/i18n/README.cs.md')).toBe('cs');
    expect(docLang('algorithms/binary-search/i18n/cs.md')).toBeNull();
    expect(docLang('algorithms/binary-search/README.md')).toBeNull();
    expect(localeDocs(['algorithms/x/README.md', 'algorithms/x/i18n/README.cs.md', 'algorithms/x/i18n/en.md', 'algorithms/x/i18n/README.en.md']))
      .toEqual([{ lang: 'cs', path: 'algorithms/x/i18n/README.cs.md' }, { lang: 'en', path: 'algorithms/x/i18n/README.en.md' }]);
  });
});
