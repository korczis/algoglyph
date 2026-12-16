// Knuth–Morris–Pratt's package against oracles of its own: a naive scan of every shift, the
// reference cases (borders tried by length and a reference KMP, apart from the script), the
// independent contract oracle, the documented comparison bounds, and planted mutations of the
// script that the oracle must name. The script is read from algorithm.rhai on every run, so a broken
// run() fails here.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { borders, naiveMatches, reference } from '../../../src/contract/knuth-morris-pratt.mjs';
import { view } from '../../../src/contract/views/kmp-slides';
import { testClient } from '../../../test/support/lab';
import { ints, run } from '../../../test/support/package';

const naive = (text: string, p: string) => Array.from({ length: Math.max(0, text.length - p.length + 1) }, (_, i) => i).filter((i) => text.startsWith(p, i));

const DIR = resolve(__dirname, '..');
const text = (p: string) => readFileSync(resolve(DIR, p), 'utf8');
const source = () => text('algorithm.rhai');
const contract = JSON.parse(text('contract.json')) as Contract;
type Req = { text: string; pattern: string };
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: Req; expect: Record<string, unknown> }[];
const oracle = ORACLES['kmp-reference'];
const PROPS = contract.registry.properties;
const lab = testClient();
const EX: Req = { text: 'abababcabababcababcababababc', pattern: 'ababc' };

/** The script on disk (or a mutation of it) run in the lab runtime and judged by the oracle. */
const judged = (src: string, input: unknown) => evaluate(lab, contract, src, input);

describe('knuth-morris-pratt (algorithm.rhai)', () => {
  it('finds every match a naive scan finds', async () => {
    for (const [t, pattern] of [['abababcabababcababcababababc', 'ababc'], ['aaaaaa', 'aa'], ['the cat sat', 'dog'], ['abc', 'abc']]) {
      const r = await run('knuth-morris-pratt', { text: t, pattern });
      expect(r.matches).toEqual(naive(t, pattern));
      expect(r.count).toBe(naive(t, pattern).length);
    }
  });

  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the reference answer and the oracle holds`, async () => {
      const e = await judged(source(), c.input);
      expect(e.status, e.message ?? '').toBe('ok');
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      expect(e.ownCheck).toBe(true);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength((e.output!.slides as unknown[]).length);
    });
  }

  it('reports what the reference KMP reports on seeded texts, and stays within n to 2n and 2m', async () => {
    for (const [n, m, alphabet, seed] of [[2048, 64, 2, 3], [500, 8, 4, 7], [300, 12, 1, 11], [40, 5, 3, 1]]) {
      const t = ints(n, alphabet, seed).map((k) => 'abcd'[k]).join('');
      const p = t.slice(n >> 1, (n >> 1) + m);
      const e = await judged(source(), { text: t, pattern: p });
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      const ref = reference(t, p);
      expect(e.output).toEqual(ref);
      expect(ref.search_comparisons).toBeGreaterThanOrEqual(n);
      expect(ref.search_comparisons).toBeLessThanOrEqual(2 * n);
      expect(ref.prefix_comparisons).toBeLessThanOrEqual(2 * m);
    }
  });

  it('the borders are found by length, characters outside ASCII included', () => {
    expect(borders('aabaab')).toEqual([0, 1, 0, 1, 2, 3]);
    expect(borders('ůůů')).toEqual([0, 1, 2]);
    expect(naiveMatches('kůň kůň', 'kůň')).toEqual([0, 4]);
  });

  it('refuses what its precondition and its runtime limits refuse', async () => {
    const pre = (input: unknown) => preconditionFailures(contract.registry.validators, input).map((f) => f.message);
    expect(pre(EX)).toEqual([]);
    expect(pre({ ...EX, text: 0 })).toEqual(['text must be a string']);
    expect(pre({ ...EX, pattern: 7 })).toEqual(['pattern must be a string']);
    expect(pre({ ...EX, text: 'x'.repeat(2049) })).toEqual(['text has 2049 characters, at most 2048']);
    expect(pre({ ...EX, pattern: '' })).toEqual(['pattern has 0 characters, it needs 1 to 64']);
    expect(pre({ ...EX, pattern: 'y'.repeat(65) })).toEqual(['pattern has 65 characters, it needs 1 to 64']);
    expect(pre({ text: 'ž'.repeat(2048), pattern: 'ž'.repeat(64) })).toEqual([]);
    expect(pre(undefined)).toEqual(['text must be a string']);
    expect((await judged(source(), { ...EX, pattern: '' })).status).toBe('precondition');
    await expect(run('knuth-morris-pratt', { ...EX, pattern: '' })).rejects.toThrow();
    await expect(run('knuth-morris-pratt', { ...EX, text: 'x'.repeat(2049) })).rejects.toThrow();
  });

  it('the trace adapter refuses an untyped row instead of drawing it', () => {
    expect(() => ADAPTERS['kmp-slides'].frames([{ at: 4, matched: '4', kept: 2 }])).toThrow(/matched/);
    expect(() => ADAPTERS['kmp-slides'].frames('slides')).toThrow(/not a list/);
    expect(ADAPTERS['kmp-slides'].frames([{ at: 4, matched: 4, kept: 2 }])).toEqual([{ step: 1, at: 4, matched: 4, kept: 2 }]);
  });

  it('the contract view draws one row per shown slide and captions each step in words', async () => {
    const frames = ADAPTERS['kmp-slides'].frames((await run('knuth-morris-pratt', EX)).slides);
    const svg = view.svg(EX, frames, 2);
    expect(svg.match(/data-slide="/g)).toHaveLength(2);
    expect(svg).toContain('fill-green-600');
    expect(view.svg({}, [{ step: 1, at: 1, matched: 1, kept: 0 }], 1)).not.toContain('fill-green-600');
    expect(view.svg({}, [], 0)).not.toContain('data-slide');
    expect(view.caption(frames, 0, 'run')).toBe(`${frames.length} slides in the trace the script emitted.`);
    expect(view.caption(frames, 1, 'step')).toBe('Slide 1 of 4: a mismatch at text position 4 after 4 matched characters, 2 kept');
    expect(view.caption([], 0, 'step')).toBe('No slide yet.');
    expect(view.caption(frames.slice(0, 1), 1, 'run')).toBe('1 slide in the trace the script emitted.');
  });

  it('the oracle refuses doctored outputs, each by the property that was broken', async () => {
    const good = (await judged(source(), EX)).output as Record<string, any>;
    const named = (out: Record<string, unknown>) => oracle.judge(EX, out, PROPS).violations.map((v) => v.property);
    expect(named(good)).toEqual([]);
    expect(named({ ...good, matches: [2, 9] })).toEqual(['kmp-matches-naive']);
    expect(named({ ...good, count: 3 })).toEqual(['kmp-matches-naive']);
    expect(named({ ...good, pi: [0, 0, 1, 2] })).toEqual(['kmp-prefix-function-is-borders']);
    expect(named({ ...good, pi: [0, 0, 1, 1, 0] })).toEqual(['kmp-prefix-function-is-borders']);
    expect(named({ ...good, pi: undefined })).toEqual(['kmp-prefix-function-is-borders']);
    const row = (k: string, v: unknown, i = 0) => ({ ...good, slides: good.slides.map((r: Record<string, unknown>, j: number) => (j === i ? { ...r, [k]: v } : r)) });
    expect(named(row('kept', '2'))).toEqual(['kmp-slides-replay']);
    expect(named(row('at', 99))).toEqual(['kmp-slides-replay']);
    expect(named(row('matched', 0))).toEqual(['kmp-slides-replay']);
    expect(named(row('matched', 3))).toEqual(['kmp-slides-replay']);
    expect(named(row('at', 6))).toEqual(['kmp-slides-replay']);
    expect(named(row('at', 5, 0))).toEqual(['kmp-slides-replay']);
    expect(named(row('kept', 1))).toEqual(['kmp-slides-replay']);
    expect(named(row('at', 4, 1))).toEqual(['kmp-slides-replay']);
    expect(named({ ...good, slides: good.slides.slice(0, 2) })).toEqual(['kmp-slides-replay']);
    expect(named({ ...good, slides: [...good.slides.slice(0, 1), good.slides[2], good.slides[1], ...good.slides.slice(3)] })).toEqual(['kmp-slides-replay']);
    expect(named({ ...good, slides: undefined })).toEqual(['kmp-slides-replay']);
    expect(named({ ...good, prefix_comparisons: good.prefix_comparisons + 1, comparisons: good.comparisons + 1 })).toEqual(['kmp-comparisons-match-reference']);
    expect(named({ ...good, search_comparisons: good.search_comparisons + 1, comparisons: good.comparisons + 1 })).toEqual(['kmp-comparisons-match-reference']);
    expect(named({ ...good, comparisons: good.comparisons + 1 })).toEqual(['kmp-comparisons-match-reference']);
    expect(named({ ...good, search_comparisons: 99, comparisons: good.prefix_comparisons + 99 })).toEqual(['kmp-comparisons-match-reference', 'kmp-comparisons-within-bounds']);
    expect(named({ ...good, prefix_comparisons: 11, comparisons: 11 + good.search_comparisons })).toEqual(['kmp-comparisons-match-reference', 'kmp-comparisons-within-bounds']);
    expect(named({ ...good, n: 3 })).toEqual(['kmp-comparisons-within-bounds']);
  });

  it('the oracle refuses a case its reference contradicts, and a run that differs from a case', () => {
    const c = cases.find((x) => x.id === 'border-rich-pattern')!;
    expect(oracle.caseError(c)).toBeNull();
    expect(oracle.caseError(oracle.contradict(c))).toMatch(/expects matches/);
    expect(oracle.caseError({ ...c, input: { ...c.input, pattern: '' } })).toMatch(/no valid request/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, pi: [0, 0, 0, 0, 0, 0] } })).toMatch(/expects pi/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, comparisons: 1 } })).toMatch(/expects comparisons 1, the reference gives/);
    const out = { ...c.expect };
    expect(oracle.matchesCase(c, out)).toBeNull();
    expect(oracle.matchesCase(c, { ...out, matches: [] })).toMatch(/matches/);
    expect(oracle.matchesCase(c, { ...out, pi: [] })).toMatch(/^pi/);
    expect(oracle.matchesCase(c, { ...out, search_comparisons: 0 })).toMatch(/search_comparisons 0/);
  });

  // Planted mutations of run(): each must be named by the oracle. The exercises' own broken
  // variants come from the contract; the others are mutations a reader could plausibly make.
  const planted: { name: string; mutations: { find: string; replace: string }[]; input: unknown; violates: string[] }[] = [
    ...contract.declarations.pedagogy.exercises.filter((x) => x.mutations?.length)
      .map((x) => ({ name: `exercise ${x.id}`, mutations: x.mutations!, input: x.input, violates: x.violates! })),
    { name: 'the walk edit', mutations: [contract.declarations.contract.walk!.edit], input: cases[0].input, violates: [contract.declarations.contract.walk!.editViolates] },
    { name: 'a match not reset to its border', mutations: [{ find: 'matches.push(i + 1 - m);\n            q = pi[q - 1];', replace: 'matches.push(i + 1 - m);\n            q = 0;' }],
      input: { text: 'aaaaaa', pattern: 'aa' }, violates: ['kmp-matches-naive'] },
    { name: 'a prefix comparison not counted', mutations: [{ find: 'pc += 1;', replace: 'pc += 0;' }], input: EX,
      violates: ['kmp-comparisons-match-reference'] },
  ];
  for (const m of planted) {
    it(`a planted mutation is named by the oracle: ${m.name}`, async () => {
      const e = await judged(mutate(source(), m.mutations), m.input);
      expect(e.status, e.message ?? '').toBe('ok');
      expect(e.verdict!.ok).toBe(false);
      expect(e.verdict!.violations.map((v) => v.property)).toEqual(expect.arrayContaining(m.violates));
    });
  }
});
