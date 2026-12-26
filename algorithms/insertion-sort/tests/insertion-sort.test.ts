// Insertion sort's package against oracles of its own: the reference cases (counts tallied pair by
// pair, apart from the script), the independent contract oracle (a merge-sort inversion count and
// the rows replayed), a brute-force inversion count, and planted mutations of the script that the
// oracle must name. The script is read from algorithm.rhai on every run, so a broken run() fails here.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { inversions as mergeInversions, predict } from '../../../src/contract/insertion-sort.mjs';
import { testClient } from '../../../test/support/lab';
import { ascending, ints, run } from '../../../test/support/package';

const DIR = resolve(__dirname, '..');
const text = (p: string) => readFileSync(resolve(DIR, p), 'utf8');
const source = () => text('algorithm.rhai');
const contract = JSON.parse(text('contract.json')) as Contract;
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: { keys: number[] }; expect: Record<string, unknown> }[];
const oracle = ORACLES['insertion-sort-reference'];
const PROPS = contract.registry.properties;
const lab = testClient();

const inversions = (a: number[]) => a.reduce((s, x, i) => s + a.slice(i + 1).filter((y) => y < x).length, 0);

/** The script on disk (or a mutation of it) run in the lab runtime and judged by the oracle. */
const judged = (src: string, input: unknown) => evaluate(lab, contract, src, input);

describe('insertion-sort (algorithm.rhai)', () => {
  it('sorts, and shifts each key once per larger key before it', async () => {
    for (const keys of [ints(60, 100, 5), [3, 2, 1], [1, 2, 3]]) {
      const r = await run('insertion-sort', { keys });
      expect(r.sorted).toEqual(ascending(keys));
      expect(r.shifts).toBe(inversions(keys));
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
      expect(e.frames).toHaveLength(Math.max(0, c.input.keys.length - 1));
    });
  }

  it('reports what the oracle predicts on seeded inputs, repeated keys included', async () => {
    for (const [n, max, seed] of [[200, 1000, 3], [256, 4, 7], [40, 40, 11], [2, 2, 1]]) {
      const keys = ints(n, max, seed).map((k) => k - Math.floor(max / 2));
      const e = await judged(source(), { keys });
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      const p = predict(keys);
      expect({ n: e.output!.n, shifts: e.output!.shifts, comparisons: e.output!.comparisons, writes: e.output!.writes }).toEqual(p);
      expect(mergeInversions(keys)).toBe(inversions(keys));
    }
  });

  it('refuses what its precondition and its runtime limit refuse', async () => {
    const pre = (input: unknown) => preconditionFailures(contract.registry.validators, input).map((f) => f.validator);
    expect(pre({ keys: Array.from({ length: 257 }, (_, i) => i) })).toEqual(['keys-are-integers-256']);
    expect(pre({ keys: [1, 2.5] })).toEqual(['keys-are-integers-256']);
    expect(pre({ keys: 'abc' })).toEqual(['keys-are-integers-256']);
    expect(pre({})).toEqual(['keys-are-integers-256']);
    expect(pre({ keys: Array.from({ length: 256 }, (_, i) => -i) })).toEqual([]);
    expect((await judged(source(), { keys: [1, 2.5] })).status).toBe('precondition');
    await expect(run('insertion-sort', { keys: Array.from({ length: 257 }, (_, i) => i) })).rejects.toThrow();
  });

  it('the trace adapter refuses an untyped row instead of drawing it', () => {
    expect(() => ADAPTERS['insertion-rows'].frames([{ step: 1, key: 2, comparisons: 1, shifts: '0', slot: 1 }])).toThrow(/shifts/);
    expect(() => ADAPTERS['insertion-rows'].frames('steps')).toThrow(/not a list/);
  });

  it('the oracle refuses doctored outputs, each by the property that was broken', async () => {
    const input = { keys: [5, 2, 9, 1, 5, 6, 3, 8, 7, 4] };
    const good = (await judged(source(), input)).output as Record<string, any>;
    const named = (out: Record<string, unknown>) => oracle.judge(input, out, PROPS).violations.map((v) => v.property);
    expect(named(good)).toEqual([]);
    expect(named({ ...good, shifts: good.shifts + 1 })).toEqual(expect.arrayContaining(['shifts-equal-inversions', 'insertion-rows-consistent']));
    expect(named({ ...good, comparisons: good.comparisons - 1 })).toEqual(expect.arrayContaining(['comparisons-equal-inversions-plus-stops', 'insertion-rows-consistent']));
    expect(named({ ...good, writes: good.writes + 1 })).toEqual(['writes-equal-shifts-plus-moved']);
    const rows = good.steps.map((r: Record<string, number>, i: number) => (i === 2 ? { ...r, slot: r.slot + 1 } : r));
    expect(named({ ...good, steps: rows })).toEqual(['insertion-rows-consistent']);
    expect(named({ ...good, sorted: [...good.sorted].reverse() })).toEqual(expect.arrayContaining(['sorted-is-ascending', 'agrees-with-reference-sort']));
  });

  // Planted mutations of run(): each must be named by the oracle. The exercises' own broken
  // variants come from the contract; the others are mutations a reader could plausibly make.
  const planted: { name: string; mutations: { find: string; replace: string }[]; input: unknown; violates: string[] }[] = [
    ...contract.declarations.pedagogy.exercises.filter((x) => x.mutations?.length)
      .map((x) => ({ name: `exercise ${x.id}`, mutations: x.mutations!, input: x.input, violates: x.violates! })),
    { name: 'a comparison counted twice', mutations: [{ find: 'c += 1;\n            if a[j] <= key {', replace: 'c += 2;\n            if a[j] <= key {' }], input: { keys: [3, 1, 2] },
      violates: ['comparisons-equal-inversions-plus-stops', 'insertion-rows-consistent'] },
    { name: 'the drop always counted as a write', mutations: [{ find: 'writes: shifts + moved,', replace: 'writes: shifts + n - 1,' }],
      input: { keys: [1, 3, 2] }, violates: ['writes-equal-shifts-plus-moved'] },
    { name: 'the slide stops one key early', mutations: [{ find: 'while j >= 0 {', replace: 'while j >= 1 {' }], input: { keys: [2, 1] },
      violates: ['sorted-is-ascending', 'agrees-with-reference-sort'] },
    { name: 'the last key never inserted', mutations: [{ find: 'for i in 1..n {\n        let key', replace: 'for i in 1..(n - 1) {\n        let key' }], input: { keys: [2, 3, 1] },
      violates: ['sorted-is-ascending', 'insertion-rows-consistent'] },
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
