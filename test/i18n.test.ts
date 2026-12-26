// The bilingual documentation model and gate (scripts/lib/i18n.mjs, scripts/i18n.mjs, rule
// project.bilingual-algorithm-docs): the repository's opted-in packages hold, every planted defect
// class is refused on a copy, and a fixture package with no contract drives the model's other paths.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  CODES, copyPackage, fp, format, judge, LABELS, ledger, LOCALES, optedIn, packages, parseLocale, render, rhaiDoc,
  schemaErrors, selfTest, sources, unitsDigest, write,
// @ts-expect-error -- plain ESM shared with the node tooling
} from '../scripts/lib/i18n.mjs';
// @ts-expect-error -- plain ESM shared with the node tooling
import { main } from '../scripts/i18n.mjs';

const ROOT = resolve(__dirname, '..');
const tmps: string[] = [];
const tmp = () => { const d = mkdtempSync(join(tmpdir(), 'i18n-test-')); tmps.push(d); return d; };
afterAll(() => { for (const d of tmps) rmSync(d, { recursive: true, force: true }); });
const put = (root: string, p: string, text: string) => { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), text); };
const get = (root: string, p: string) => readFileSync(join(root, p), 'utf8');
type Err = { code: string; where: string; message: string };
const codes = (errors: Err[]) => [...new Set(errors.map((e) => e.code))].sort();

describe('the repository', () => {
  it('judges binary-search whole in both locales, with its derived pages current', () => {
    expect(optedIn(ROOT)).toContain('binary-search');
    const r = judge(ROOT, 'binary-search');
    expect(r.errors.map(format)).toEqual([]);
    for (const loc of LOCALES) expect(get(ROOT, `algorithms/binary-search/i18n/README.${loc}.md`)).toBe(render(r.model, loc));
  });
  it('keys every unit by a semantic id and pins each Czech unit to the English it translates', () => {
    const cs = parseLocale(get(ROOT, 'algorithms/binary-search/i18n/cs.md'), 'cs.md', []);
    const { model } = judge(ROOT, 'binary-search');
    const en = model.locales.en.units as Map<string, string>;
    expect([...en.keys()]).toEqual(expect.arrayContaining(['summary', 'motivation', 'objective.keep-interval', 'exercise.skip-a-key', 'precondition.sorted-ascending', 'property.trace-replays', 'param.keys', 'formal.scope']));
    for (const [k, v] of en) expect(cs.fm.translates[k]).toBe(fp(v));
    expect(cs.fm.provenance).toMatchObject({ authored_by: expect.stringMatching(/agent/), review: 'draft' });
  });
  it('renders Czech labels and Czech text, and says the text is a draft no person has reviewed', () => {
    const cs = get(ROOT, 'algorithms/binary-search/i18n/README.cs.md');
    expect(cs).toMatch(/^# Binární vyhledávání$/m);
    expect(cs).toContain('## Časté omyly');
    expect(cs).toContain('| `keys` | seznam celých čísel | `[2, 3, 5, 7, … 15 položek]` | nejvýše 4096 položek |');
    expect(cs).toContain('zatím jej nezkontroloval žádný člověk');
    expect(cs).not.toContain('Find a key in an ascending list');
    const en = get(ROOT, 'algorithms/binary-search/i18n/README.en.md');
    expect(en).toContain('not yet reviewed by a person');
    expect(en).toContain('[čeština](README.cs.md)');
  });
  it('counts every package in the ledger: the opted-in ones by state, the rest as gaps', () => {
    const l = ledger(ROOT);
    expect(l.packages).toBe(packages(ROOT).length);
    expect(l.optedIn).toBe(optedIn(ROOT).length);
    expect(l.cs.complete + l.cs.incomplete + l.cs.gap).toBe(l.packages);
    expect(l.cs.gap).toBe(l.packages - l.optedIn);
    expect(l.rows.find((r: { id: string }) => r.id === 'binary-search')).toMatchObject({ opted: true, cs: 'complete', en: 'complete' });
    // a package without i18n/ is planted: the repository has none left
    const root = tmp();
    put(root, 'algorithms/plain/algorithm.rhai', '//! # Plain\n');
    expect(ledger(root).rows).toEqual([{ id: 'plain', opted: false, cs: 'gap', en: 'gap', errors: 0 }]);
    expect(ledger(root).cs.gap).toBe(1);
  });
});

describe('the self-test', () => {
  const results = selfTest(ROOT, 'binary-search');
  it('finds the untouched copy clean', () => expect(results[0]).toMatchObject({ code: null, refused: true, errors: [] }));
  it('accepts an underscored parameter key, and refuses an underscore before the dot', () => {
    expect(results.find((r: { name: string }) => r.name === 'underscored param key (accepted)')).toMatchObject({ code: null, refused: true, errors: [] });
    expect(results.find((r: { name: string }) => r.name.startsWith('malformed-body (an underscore'))).toMatchObject({ refused: true });
    const out: Err[] = [];
    const { units } = parseLocale('---\nx: 1\n---\n## param.max_iterations\n\nok\n## param_x.y\n\nno\n', 'f', out);
    expect([...units.keys()]).toEqual(['param.max_iterations']);
    expect(codes(out)).toEqual(['malformed-body']);
  });
  for (const code of CODES as string[]) {
    it(`plants and refuses ${code}`, () => {
      const mine = results.filter((r: { code: string }) => r.code === code);
      expect(mine.length).toBeGreaterThan(0);
      for (const r of mine) expect(r.refused, `${r.name}: ${r.errors.join(' | ')}`).toBe(true);
    });
  }
});

// ---------- a fixture package: no contract, no README, a manifest of its own ----------

const MANIFEST = {
  capabilities: [{
    id: 'algoglyph.toy',
    cell: { origin: { package: 'toy' }, params: [
      { path: 'n', type: 'integer', default: 1, help: 'the number', min: 0, max: 9 },
      { path: 'xs', type: 'json', default: [1, 2, 3, 4, 5, 6, 7, 8], help: 'the numbers', max_items: 8 },
      { path: 'w', type: 'json', default: ['a'], help: 'the words' },
    ] },
    input_schema: { type: 'object', required: ['n', 'xs'], additionalProperties: false, properties: {
      n: { type: 'integer' }, xs: { type: 'array', items: { type: 'number' }, maxItems: 8 }, w: { type: 'array', items: { type: 'string' } },
    } },
    output_schema: { properties: {
      m: { type: 'integer' }, ok: { type: 'boolean' }, s: { type: 'string' }, rows: { type: 'array', items: { type: 'object', properties: { a: {}, b: {} } } },
      flags: { type: 'array', items: { type: 'boolean' } }, odd: { type: 'array', items: { type: 'complex' } }, x: { type: 'number' }, u: {},
    } },
    examples: [],
  }, { id: 'algoglyph.other' }],
};
const ENTRY = `---
id: toy
complexity: O(n)
pedagogy:
  objectives:
  - Count to n.
  misconceptions:
  - Counting starts at zero.
---
Toy.
`;
const EN_UNITS: Record<string, string> = {
  // the fixture's own plate: a route into its catalogue, assembled so the repository's link gate
  // does not read it as a link of this repository
  motivation: `Counting matters. See [the catalogue](../../../catalogue/entries/toy.md) and [the plate](https://korczis.github.io/algoglyph/#/${'p'}/toy).`,
  steps: '1. Start.\n2. Stop.',
  'complexity-interpretation': 'Linear: [anchor](#x), [web](https://example.org).',
  experiment: 'Run this:\n\n```json input\n{"n":3,"xs":[1]}\n```\n\nor call `algoglyph.toy`.',
  teaching: 'Ask why.',
  accessibility: 'Text only.',
  'objective.count': 'Count to n.',
  'misconception.zero': 'Counting starts at zero.',
};
const CS_UNITS: Record<string, string> = {
  title: 'Hračka', summary: 'Přičte jedna.', explanation: 'Poznámky.', complexity: 'O(n) kroků',
  'param.n': 'číslo', 'param.xs': 'čísla', 'param.w': 'slova',
  motivation: 'Na počítání záleží.', steps: '1. Začněte.\n2. Skončete.', 'complexity-interpretation': 'Lineárně.',
  experiment: 'Spusťte toto:\n\n```json input\n{"n":3,"xs":[1]}\n```', teaching: 'Ptejte se proč.', accessibility: 'Jen text.',
  'objective.count': 'Napočítat do n.', 'misconception.zero': 'Počítá se od nuly.',
};
const body = (units: Record<string, string>) => Object.entries(units).map(([k, v]) => `## ${k}\n\n${v}\n`).join('\n');
const head = (loc: string, extra = '') => `---\nschema: algoglyph.i18n/v1\nid: toy\nlocale: ${loc}\nprovenance:\n  authored_by: Jana Nováková\n  method: authored\n  review: draft\n${extra}---\n\n`;

function toy(opts: { cs?: Record<string, string>; csHead?: string; en?: Record<string, string> } = {}): string {
  const root = tmp();
  put(root, 'algorithms/toy/algorithm.rhai', '//! # Toy\n//!\n//! Adds one.\n//!\n//! Notes.\n\nfn run(i) { i }\n');
  put(root, 'algorithms/plain/algorithm.rhai', 'fn run(i) { i }\n');
  put(root, 'catalogue/entries/toy.md', ENTRY);
  put(root, 'public/capabilities.json', JSON.stringify(MANIFEST));
  const en = opts.en ?? EN_UNITS;
  put(root, 'algorithms/toy/i18n/en.md', head('en') + body(en));
  const pivot: Record<string, string> = { title: 'Toy', summary: 'Adds one.', explanation: 'Notes.', complexity: 'O(n)', 'param.n': 'the number', 'param.xs': 'the numbers', 'param.w': 'the words', ...EN_UNITS };
  const pins = Object.entries(pivot).map(([k, v]) => `  ${k}: "${fp(v)}"`).join('\n');
  put(root, 'algorithms/toy/i18n/cs.md', (opts.csHead ?? head('cs', `translates:\n${pins}\n`)) + body(opts.cs ?? CS_UNITS));
  return root;
}

describe('a fixture package', () => {
  it('is whole once its pages are written, and the pages are the model rendered', () => {
    const root = toy();
    expect(codes(judge(root, 'toy').errors)).toEqual(['stale-derived']);
    expect(write(root)).toEqual([]);
    const r = judge(root, 'toy');
    expect(r.errors).toEqual([]);
    const en = get(root, 'algorithms/toy/i18n/README.en.md');
    expect(en).toContain('| `n` | integer | `1` | from 0, to 9 | the number |');
    expect(en).toContain('| `xs` | list of numbers | `[1, 2, 3, 4, … 8 items]` | at most 8 items | the numbers |');
    expect(en).toContain('| `w` | list of texts | `["a"]` |  | the words |');
    expect(en).toContain('| `rows` | list of records (a, b) |');
    expect(en).toContain('| `flags` | list of yes-or-no values |');
    expect(en).toContain('| `odd` | [complex] |');
    expect(en).not.toContain('## Formal verification');
    expect(en).not.toContain('## Exercises');
    expect(en).not.toContain('The reference request');
    expect(en).toContain('Written by Jana Nováková');
    const cs = get(root, 'algorithms/toy/i18n/README.cs.md');
    expect(cs).toContain('| `xs` | seznam čísel | `[1, 2, 3, 4, … 8 položek]` | nejvýše 8 položek | čísla |');
    expect(cs).toContain('| `ok` | ano, nebo ne |');
    expect(cs).toContain('| `s` | text |');
    expect(cs).toContain('| `x` | číslo |');
    expect(ledger(root)).toMatchObject({ packages: 2, optedIn: 1, cs: { complete: 1, gap: 1 }, en: { complete: 1, gap: 1 } });
  });

  it('renders a reviewed and a machine-translated text as what they are', () => {
    const root = toy();
    write(root);
    const { model } = judge(root, 'toy');
    model.locales.cs.provenance = { authored_by: 'a service', method: 'machine-translated', review: 'reviewed', reviewed_by: 'Jana Nováková', reviewed_at: '2026-12-10' };
    const cs = render(model, 'cs');
    expect(cs).toContain('> **Zkontrolováno.** Strojově přeložil a service; zkontroloval Jana Nováková dne 2026-12-10.');
    model.locales.en.provenance = null;
    expect(render(model, 'en')).toContain('review: draft');
    expect(LABELS.en.types.records('a')).toBe('list of records (a)');
    model.locales.en.provenance = { authored_by: 'Jan Novák', method: 'authored', review: 'reviewed', reviewed_by: 'Eva Malá', reviewed_at: '2026-12-11' };
    expect(render(model, 'en')).toContain('> **Reviewed.** Written by Jan Novák; reviewed by Eva Malá on 2026-12-11.');
    // a contract with no evidence yet, a relation the labels do not know, a Lean file with a sorry
    model.ref.contract = { version: 2, digest: 'sha256:x', relation: 'someday' };
    expect(render(model, 'en')).toContain('## Formal verification\n\nsomeday');
    model.ref.contract = { version: 2, digest: 'sha256:x', relation: 'none', evidence: { lean: { file: 'a.lean', sorry_free: false } } };
    const open = render(model, 'cs');
    expect(open).toContain('Formální model chybí.');
    expect(open).toContain('| Model v Leanu | `a.lean`; kontroluje `scripts/lean.mjs` |');
    model.ref.params = [{ path: 'one', default: [1, 2, 3, 4, 5, 6, 7], max_items: 1, schema: {} }];
    expect(render(model, 'cs')).toContain('| `one` |  | `[1, 2, 3, 4, … 7 položek]` | nejvýše 1 položka |');
  });

  it('accepts a review by a named person over the current text, and refuses it once the text changes', () => {
    const root = toy();
    write(root);
    const cs = parseLocale(get(root, 'algorithms/toy/i18n/cs.md'), 'cs.md', []);
    const reviewed = (digest: string) => get(root, 'algorithms/toy/i18n/cs.md').replace('  review: draft\n', `  review: reviewed\n  reviewed_by: Jana Nováková\n  reviewed_at: 2026-12-10\n  reviewed_digest: "${digest}"\n`);
    put(root, 'algorithms/toy/i18n/cs.md', reviewed(unitsDigest(cs.units)));
    expect(write(root)).toEqual([]);
    expect(judge(root, 'toy').errors).toEqual([]);
    put(root, 'algorithms/toy/i18n/cs.md', get(root, 'algorithms/toy/i18n/cs.md').replace('Ptejte se proč.', 'Ptejte se, proč.'));
    expect(codes(judge(root, 'toy').errors)).toEqual(['stale-review']);
    put(root, 'algorithms/toy/i18n/cs.md', get(root, 'algorithms/toy/i18n/cs.md').replace('  reviewed_at: 2026-12-10\n', ''));
    expect(codes(judge(root, 'toy').errors)).toEqual(['reviewed-without-reviewer', 'stale-review']);
  });

  it('names every front-matter defect', () => {
    const bad = `---\nschema: other\nid: nope\nlocale: de\nextra: 1\nidentical: 3\nprovenance:\n  authored_by: ""\n  method: guessed\n  review: maybe\n  colour: red\ntranslates:\n  title: abc\n---\n\n`;
    const msgs = judge(toy({ csHead: bad }), 'toy').errors.filter((e: Err) => e.code === 'bad-frontmatter').map((e: Err) => e.message);
    for (const m of ['unknown key extra', 'schema must be', 'id must be toy', 'locale must be cs', 'unknown provenance key colour', 'authored_by', 'provenance.method', 'provenance.review', 'translates.title is not a fingerprint', 'identical is a list'])
      expect(msgs.some((x: string) => x.includes(m)), m).toBe(true);
    const none = judge(toy({ csHead: '---\nschema: algoglyph.i18n/v1\nid: toy\nlocale: cs\ntranslates: [1]\n---\n\n' }), 'toy').errors.map((e: Err) => e.message);
    expect(none.some((m: string) => m.includes('provenance is required'))).toBe(true);
    const root = toy();
    put(root, 'algorithms/toy/i18n/en.md', get(root, 'algorithms/toy/i18n/en.md').replace('locale: en\n', 'locale: en\ntranslates: {}\n'));
    put(root, 'algorithms/toy/i18n/de.md', 'x');
    put(root, 'algorithms/toy/i18n/notes.txt', 'x');
    const msgs2 = judge(root, 'toy').errors.map(format);
    expect(msgs2.some((m: string) => m.includes('the pivot locale translates nothing'))).toBe(true);
    expect(msgs2.some((m: string) => m.includes('de.md') && m.includes('not one of'))).toBe(true);
    expect(msgs2.some((m: string) => m.includes('notes.txt') && m.includes('not a locale file'))).toBe(true);
  });

  it('parses only front matter that is a YAML map, and units that are semantic ids', () => {
    const out: Err[] = [];
    expect(parseLocale('no front matter\n## a\n\nx', 'f', out).units.get('a')).toBe('x');
    expect(parseLocale('---\n: : :\n  - [\n---\n', 'f', out).fm).toBeNull();
    expect(parseLocale('---\n- a\n---\n## Not An Id\n\ny\n## last', 'f', out).units.get('last')).toBe('');
    expect(codes(out)).toEqual(['bad-frontmatter', 'malformed-body']);
    expect(out.map((e) => e.message)).toEqual(expect.arrayContaining(['no front matter', 'front matter is not a map', expect.stringMatching(/not YAML/), expect.stringMatching(/Not An Id/)]));
  });

  it('refuses missing, orphan, duplicate, untranslated and stale units by id', () => {
    const cs = { ...CS_UNITS, 'objective.ghost': 'Duch.', summary: 'Adds one.' };
    delete (cs as Record<string, string>).teaching;
    delete (cs as Record<string, string>)['param.w'];
    const root = toy({ cs });
    put(root, 'algorithms/toy/i18n/cs.md', get(root, 'algorithms/toy/i18n/cs.md').replace(/^ {2}title: .*$/m, '  title: "sha256:0000000000000000"').replace(/^ {2}steps: .*\n/m, '  nowhere: "sha256:0000000000000000"\n'));
    const e = judge(root, 'toy').errors.map(format);
    expect(e.some((m: string) => m.startsWith('[missing-section]') && m.includes('teaching has no cs text'))).toBe(true);
    expect(e.some((m: string) => m.startsWith('[missing-key]') && m.includes('param.w has no cs text'))).toBe(true);
    expect(e.some((m: string) => m.startsWith('[missing-key]') && m.includes('translates.steps is missing'))).toBe(true);
    expect(e.some((m: string) => m.startsWith('[orphan-key]') && m.includes('objective.ghost translates nothing'))).toBe(true);
    expect(e.some((m: string) => m.startsWith('[orphan-key]') && m.includes('translates.nowhere'))).toBe(true);
    expect(e.some((m: string) => m.startsWith('[stale-fingerprint]') && m.includes('title'))).toBe(true);
    expect(e.some((m: string) => m.startsWith('[untranslated]') && m.includes('summary'))).toBe(true);
    // words that are the same in both languages are declared, not hidden
    const same = toy({ cs: { ...CS_UNITS, complexity: 'O(n)' } });
    put(same, 'algorithms/toy/i18n/cs.md', get(same, 'algorithms/toy/i18n/cs.md').replace('translates:', 'identical: [complexity]\ntranslates:'));
    expect(codes(judge(same, 'toy').errors)).toEqual(['stale-derived']);
  });

  it('keeps en.md and the entry in step: an item with no id, an id the entry lost, prose en.md does not own', () => {
    const en = { ...EN_UNITS, 'objective.count': 'Count to ten.', summary: 'Mine.' };
    delete (en as Record<string, string>).accessibility;
    const e = judge(toy({ en }), 'toy').errors.map(format);
    expect(e.some((m: string) => m.startsWith('[orphan-key]') && m.includes('objective.count matches no pedagogy.objectives'))).toBe(true);
    expect(e.some((m: string) => m.startsWith('[missing-key]') && m.includes('"Count to n.'))).toBe(true);
    expect(e.some((m: string) => m.startsWith('[missing-section]') && m.includes('section accessibility is required'))).toBe(true);
    expect(e.some((m: string) => m.startsWith('[orphan-key]') && m.includes('unit summary is not prose en.md owns'))).toBe(true);
    const root = toy();
    rmSync(join(root, 'algorithms/toy/i18n/cs.md'));
    expect(judge(root, 'toy').errors.map(format).some((m: string) => m.includes('the cs locale file is missing'))).toBe(true);
  });

  it('checks every link and code example against the repository and the manifest', () => {
    const cs = { ...CS_UNITS, motivation: '[a](missing.md) [b](https://korczis.github.io/algoglyph/#/ide/nothing-here) [c](https://korczis.github.io/algoglyph/#/mcp)', experiment: '```json\n{bad\n```\n\n```json input\n{"n":1.5,"xs":"no","extra":true}\n```\n\n```json input\n{"xs":[1,2,3,4,5,6,7,8,9],"w":[1]}\n```\n\n```json input\n[]\n```\n\n`algoglyph.missing` and `algoglyph.other`' };
    const e = judge(toy({ cs }), 'toy').errors.map(format);
    expect(e.filter((m: string) => m.startsWith('[broken-link]'))).toHaveLength(2);
    const ex = e.filter((m: string) => m.startsWith('[broken-code-example]')).join('\n');
    for (const m of ['does not parse', 'input.n is not an integer', 'input.xs is not a list', 'input.extra is not a field', 'input.n is missing', 'has 9 items, at most 8', 'input.w[0] is not text', 'input is not an object', 'algoglyph.missing is not a capability'])
      expect(ex).toContain(m);
    expect(ex).not.toContain('algoglyph.other');
  });

  it('refuses a broken example in the manifest and a package the manifest does not know', () => {
    const root = toy();
    const m = structuredClone(MANIFEST);
    m.capabilities[0].examples = [{ name: 'bad', input: { n: 'x', xs: [] } }] as never;
    put(root, 'public/capabilities.json', JSON.stringify(m));
    expect(judge(root, 'toy').errors.map(format).some((x: string) => x.includes('example bad: input.n is not an integer'))).toBe(true);
    put(root, 'public/capabilities.json', JSON.stringify({ capabilities: [] }));
    const r = sources(root, 'toy', []);
    expect(r.ref.capability).toBe('algoglyph.toy');
    const out: Err[] = [];
    sources(root, 'toy', out);
    expect(out[0].message).toContain('no capability for package toy');
  });
});

describe('the small parts', () => {
  it('reads the Rhai doc block: title, summary and the notes after it', () => {
    expect(rhaiDoc('// no doc\n//! # T\n//!\n//! One\n//! line.\n//!\n//! Two.\n//!\n//! Three.\nfn x() {}\n//! not this')).toEqual({ title: 'T', summary: 'One line.', notes: 'Two.\n\nThree.' });
    expect(rhaiDoc('fn x() {}')).toEqual({ title: '', summary: '', notes: '' });
  });
  it('fingerprints the meaning, not the wrapping', () => {
    expect(fp('a  b\nc')).toBe(fp('a b c'));
    expect(fp('a b c')).not.toBe(fp('a b d'));
    expect(fp('x')).toMatch(/^sha256:[0-9a-f]{16}$/);
  });
  it('judges a request against the schema subset the manifest uses', () => {
    expect(schemaErrors(null, 1)).toEqual([]);
    expect(schemaErrors({ type: 'number' }, 'x')).toEqual(['input is not a number']);
    expect(schemaErrors({ type: 'boolean' }, 1)).toEqual(['input is not a boolean']);
    expect(schemaErrors({ type: 'object', properties: {} }, { a: 1 })).toEqual([]);
  });
  it('finds no packages where there is no algorithms folder', () => {
    expect(packages(tmp())).toEqual([]);
  });
  it('copies only the files a package\'s model reads, skipping what is absent', () => {
    const to = tmp();
    copyPackage(toy(), to, 'toy');
    copyPackage(to, tmp(), 'absent');
    expect(get(to, 'catalogue/entries/toy.md')).toBe(ENTRY);
  });
});

describe('the command line', () => {
  const run = (args: string[], root: string) => {
    const said: string[] = [];
    const code = main(args, root, (m: string) => said.push(m), (m: string) => said.push(`! ${m}`));
    return { code, said: said.join('\n') };
  };
  const repo = () => {
    const root = toy();
    for (const p of ['.ai/repo/rules/project/bilingual-algorithm-docs.v1.md', 'scripts/i18n.mjs', 'scripts/verify-all.sh', '.github/workflows/ci.yml', 'package.json']) {
      mkdirSync(dirname(join(root, p)), { recursive: true });
      cpSync(join(ROOT, p), join(root, p));
    }
    return root;
  };
  it('refuses an unknown argument', () => expect(run(['--nope'], ROOT)).toMatchObject({ code: 2, said: expect.stringContaining('unknown argument --nope') }));
  it('runs as a command with the repository as its root and exits by the code main returns', () => {
    const r = spawnSync(process.execPath, [join(ROOT, 'scripts/i18n.mjs'), '--nope'], { encoding: 'utf8' });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('i18n: unknown argument --nope');
    const ok = spawnSync(process.execPath, [join(ROOT, 'scripts/i18n.mjs')], { encoding: 'utf8' });
    expect(ok.stdout).toContain('i18n: ledger:');
    expect(ok.status).toBe(0);
  });
  it('writes the pages, then judges them whole and prints the ledger', () => {
    const root = repo();
    expect(run([], root)).toMatchObject({ code: 1, said: expect.stringContaining('[stale-derived]') });
    expect(run(['--write'], root)).toMatchObject({ code: 0, said: expect.stringContaining('rendered 2 document(s) for toy') });
    const ok = run([], root);
    expect(ok.code).toBe(0);
    expect(ok.said).toContain(`ledger: ${packages(root).length} algorithm package(s); ${optedIn(root).length} opted in`);
    expect(ok.said).toContain('cs: 1 complete, 0 incomplete, 1 gap');
    expect(ok.said).toContain('hold in every locale: toy');
  });
  it('renders no page from a gap', () => {
    const root = repo();
    put(root, 'algorithms/toy/i18n/cs.md', get(root, 'algorithms/toy/i18n/cs.md').replace('## teaching', '## teaching-gone'));
    expect(run(['--write'], root)).toMatchObject({ code: 1, said: expect.stringContaining('no document is rendered from a gap') });
  });
  it('refuses a rule whose validator is not wired, and prints the ledger as JSON', () => {
    const root = repo();
    run(['--write'], root);
    put(root, 'package.json', '{}');
    expect(run([], root)).toMatchObject({ code: 1, said: expect.stringContaining('package.json never runs it') });
    const log = console.log;
    const lines: string[] = [];
    console.log = (m: string) => lines.push(m);
    try { expect(run(['--json'], root).code).toBe(0); } finally { console.log = log; }
    expect(JSON.parse(lines[0])).toMatchObject({ packages: 2, optedIn: 1 });
    put(root, 'algorithms/toy/i18n/cs.md', 'broken');
    console.log = () => undefined;
    try { expect(run(['--json'], root).code).toBe(1); } finally { console.log = log; }
  });
  it('self-tests on the first opted-in package, and refuses to without one', () => {
    expect(run(['--self-test'], ROOT)).toMatchObject({ code: 0, said: expect.stringContaining(`all ${CODES.length} classes`) });
    expect(run(['--self-test'], tmp())).toMatchObject({ code: 1, said: expect.stringContaining('no opted-in package') });
    // a package the planted defects do not fit: the self-test fails and says which plants passed
    const root = repo();
    run(['--write'], root);
    const r = run(['--self-test'], root);
    expect(r.code).toBe(1);
    expect(r.said).toContain('FAILED');
    expect(r.said).toContain('never saw refused');
  });
});
