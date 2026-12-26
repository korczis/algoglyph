// Pair insertion sort's package against oracles of its own: the reference cases (counts tallied
// apart from the script by walking a Python list), the independent contract oracle (the prefix keys
// each key passes, counted without a walk, and the rows replayed), the documented closed form on
// sorted input, and planted mutations of the script that the oracle must name. The script is read
// from algorithm.rhai on every run, so a broken run() fails here.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { insertions, predict } from '../../../src/contract/pair-insertion-sort.mjs';
import { viewFor } from '../../../src/contract/views';
import { testClient } from '../../../test/support/lab';
import { ascending, ints, run } from '../../../test/support/package';

const DIR = resolve(__dirname, '..');
const text = (p: string) => readFileSync(resolve(DIR, p), 'utf8');
const source = () => text('algorithm.rhai');
const contract = JSON.parse(text('contract.json')) as Contract;
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: { keys: number[] }; expect: Record<string, unknown> }[];
const oracle = ORACLES['pair-insertion-sort-reference'];
const PROPS = contract.registry.properties;
const lab = testClient();
const COUNTS = ['n', 'pairs', 'comparisons', 'writes'] as const;

/** The script on disk (or a mutation of it) run in the lab runtime and judged by the oracle. */
const judged = (src: string, input: unknown) => evaluate(lab, contract, src, input);

/** The inversions of `keys`, pair by pair. */
const inversions = (keys: number[]) => {
  let c = 0;
  for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) if (keys[i] > keys[j]) c++;
  return c;
};

describe('pair-insertion-sort (algorithm.rhai)', () => {
  it('sorts, and on sorted input makes 3⌊(n − 1)/2⌋ comparisons (one more for even n) and 2⌊(n − 1)/2⌋ writes', async () => {
    for (const keys of [ints(60, 100, 5), [3, 2, 1], ints(201, 7, 9)]) {
      const r = await run('pair-insertion-sort', { keys });
      expect(r.sorted).toEqual(ascending(keys));
    }
    for (const n of [2, 3, 8, 9, 128, 255]) {
      const r = await run('pair-insertion-sort', { keys: Array.from({ length: n }, (_, i) => i) });
      const p = Math.floor((n - 1) / 2);
      expect(r.comparisons).toBe(3 * p + (n % 2 === 0 ? 1 : 0));
      expect(r.writes).toBe(2 * p + 0);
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
      expect(e.frames).toHaveLength(insertions(c.input.keys).length);
    });
  }

  it('reports what the oracle predicts on seeded inputs, negative and repeated keys included', async () => {
    for (const [n, max, seed] of [[200, 1000, 3], [256, 4, 7], [41, 40, 11], [2, 2, 1]]) {
      const keys = ints(n, max, seed).map((k) => k - Math.floor(max / 2));
      const e = await judged(source(), { keys });
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      const got = Object.fromEntries(COUNTS.map((k) => [k, e.output![k]]));
      expect(got).toEqual(predict(keys));
    }
  });

  it('the oracle\'s prediction agrees with direct counts', () => {
    // every shift moves a key past at least one larger key before it, so the writes lie between
    // the drops and the inversions plus the drops
    for (const keys of [ints(100, 50, 2), ints(31, 5, 3), [2, 1], [1, 2], [1, 3, 2]]) {
      const rows = insertions(keys);
      const drops = rows.reduce((s, r) => s + (r.single ? (r.writes > 0 ? 1 : 0) : 2), 0);
      expect(predict(keys).writes).toBeGreaterThanOrEqual(drops);
      expect(predict(keys).writes).toBeLessThanOrEqual(inversions(keys) + drops);
    }
    // where the saving comes from, by hand on 5 4 3 2 1 (10 inversions, 4 drops): the pair 4 3 is
    // ordered by its comparison, not by a write (-1), and 4 moves the 5 once past both new keys
    // (-1); the pair 2 1 likewise (-1), and 2 moves 3, 4 and 5 once past both (-3): 8 writes
    expect(predict([5, 4, 3, 2, 1]).writes).toBe(10 + 4 - 1 - 1 - 1 - 3);
    expect(predict([1, 3, 2]).writes).toBe(2);
    expect(insertions([3, 1, 2])).toEqual([{ step: 1, at: 1, big: 2, small: 1, comparisons: 2, writes: 3, single: false }]);
    expect(insertions([2, 1])).toEqual([{ step: 1, at: 1, big: 1, small: 1, comparisons: 1, writes: 2, single: true }]);
    expect(insertions([7])).toEqual([]);
  });

  it('is unstable in the documented way: an equal pair is inserted larger-slot first', async () => {
    const e = await judged(source(), { keys: [1, 2, 2] });
    const rows = (e.output as { steps: Record<string, unknown>[] }).steps;
    expect(rows).toEqual([{ step: 1, at: 1, big: 2, small: 2, comparisons: 3, writes: 2, single: false }]);
  });

  it('refuses what its precondition and its runtime limit refuse', async () => {
    const pre = (input: unknown) => preconditionFailures(contract.registry.validators, input).map((f) => f.validator);
    expect(pre({ keys: Array.from({ length: 257 }, (_, i) => i) })).toEqual(['pair-insertion-keys-are-integers-256']);
    expect(pre({ keys: [1, 2.5] })).toEqual(['pair-insertion-keys-are-integers-256']);
    expect(pre({ keys: 'abc' })).toEqual(['pair-insertion-keys-are-integers-256']);
    expect(pre({})).toEqual(['pair-insertion-keys-are-integers-256']);
    expect(pre({ keys: Array.from({ length: 256 }, (_, i) => -i) })).toEqual([]);
    expect((await judged(source(), { keys: [1, 2.5] })).status).toBe('precondition');
    await expect(run('pair-insertion-sort', { keys: Array.from({ length: 257 }, (_, i) => i) })).rejects.toThrow();
  });

  it('the trace adapter refuses an untyped row instead of drawing it', () => {
    const row = { step: 1, at: 1, big: 2, small: 1, comparisons: 2, writes: 3, single: false };
    expect(ADAPTERS['pair-insertion-rows'].frames([row])).toHaveLength(1);
    expect(() => ADAPTERS['pair-insertion-rows'].frames([{ ...row, single: 0 }])).toThrow(/single/);
    expect(() => ADAPTERS['pair-insertion-rows'].frames([{ ...row, big: '2' }])).toThrow(/big/);
    expect(() => ADAPTERS['pair-insertion-rows'].frames('steps')).toThrow(/not a list/);
  });

  it('the view draws each insertion and captions it in words', async () => {
    const input = { keys: [4, 3, 1, 2] };
    const e = await judged(source(), input);
    const v = viewFor('pair-insertion-rows');
    const svg = v.svg(input, e.frames, 2);
    expect(svg.match(/data-insertion="/g)).toHaveLength(2);
    expect(svg).toContain('data-single="false"');
    expect(svg).toContain('data-single="true"');
    expect(v.svg(input, e.frames, 0)).not.toContain('data-insertion=');
    expect(v.svg({}, [], 0)).toContain('<svg');
    expect(v.caption(e.frames, 1, 'step')).toBe('Insertion 1 of 2: the pair 3 and 1 from position 1, 2 comparisons, 3 writes');
    expect(v.caption(e.frames, 2, 'step')).toBe('Insertion 2 of 2: the last key 2 alone from position 3, 3 comparisons, 3 writes');
    expect(v.caption([], 0, 'step')).toBe('No insertion yet.');
    expect(v.caption(e.frames, 2, 'run')).toBe('2 insertions in the trace the script emitted.');
  });

  it('the oracle refuses doctored outputs, each by the property that was broken', async () => {
    const input = { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] };
    const good = (await judged(source(), input)).output as Record<string, any>;
    const named = (out: Record<string, unknown>) => oracle.judge(input, out, PROPS).violations.map((v) => v.property);
    expect(named(good)).toEqual([]);
    expect(named({ ...good, pairs: good.pairs - 1 })).toEqual(['pair-insertion-pairs-are-half', 'pair-insertion-rows-consistent']);
    expect(named({ ...good, comparisons: good.comparisons - 1 })).toEqual(['pair-insertion-comparisons-predicted', 'pair-insertion-rows-consistent']);
    expect(named({ ...good, writes: good.writes + 1 })).toEqual(['pair-insertion-writes-predicted', 'pair-insertion-rows-consistent']);
    const swapped = good.steps.map((r: Record<string, unknown>, i: number) => (i === 2 ? { ...r, big: r.small, small: r.big } : r));
    expect(named({ ...good, steps: swapped })).toEqual(['pair-insertion-rows-consistent']);
    const single = good.steps.map((r: Record<string, unknown>, i: number) => (i === 5 ? { ...r, single: false } : r));
    expect(named({ ...good, steps: single })).toEqual(['pair-insertion-rows-consistent']);
    expect(named({ ...good, steps: good.steps.slice(1) })).toEqual(['pair-insertion-rows-consistent']);
    expect(named({ ...good, steps: undefined })).toEqual(['pair-insertion-rows-consistent']);
    expect(named({ ...good, n: 11 })).toEqual(['pair-insertion-rows-consistent']);
    expect(named({ ...good, sorted: [...good.sorted].reverse() })).toEqual(['sorted-is-ascending', 'agrees-with-reference-sort']);
  });

  it('the oracle refuses a reference case the prediction contradicts', () => {
    const c = cases.find((x) => x.id === 'reference-request')!;
    expect(oracle.caseError(c)).toBeNull();
    expect(oracle.caseError({ ...c, expect: { ...c.expect, writes: 0 } })).toMatch(/writes/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, sorted: [1] } })).toMatch(/reference sort/);
    expect(oracle.caseError({ ...c, input: { keys: [0.5] } })).toMatch(/no valid keys/);
    expect(oracle.matchesCase(c, { ...c.expect, pairs: 0 })).toMatch(/pairs/);
    expect(oracle.matchesCase(oracle.contradict(c), c.expect)).toMatch(/sorted/);
  });

  // Planted mutations of run(): each must be named by the oracle. The exercises' own broken
  // variants come from the contract; the others are mutations a reader could plausibly make.
  const planted: { name: string; mutations: { find: string; replace: string }[]; input: unknown; violates: string[] }[] = [
    ...contract.declarations.pedagogy.exercises.filter((x) => x.mutations?.length)
      .map((x) => ({ name: `exercise ${x.id}`, mutations: x.mutations!, input: x.input, violates: x.violates! })),
    { name: 'the pair comparison counted twice', mutations: [{ find: 'comparisons += 1;\n            if big < small {', replace: 'comparisons += 2;\n            if big < small {' }],
      input: { keys: [3, 1, 2] }, violates: ['pair-insertion-comparisons-predicted', 'pair-insertion-rows-consistent'] },
    { name: 'the drop of the larger key not counted', mutations: [{ find: 'a[k + 2] = big;\n            writes += 1;', replace: 'a[k + 2] = big;' }],
      input: { keys: [3, 1, 2] }, violates: ['pair-insertion-writes-predicted', 'pair-insertion-rows-consistent'] },
    { name: 'the pair left unordered', mutations: [{ find: 'if big < small {\n                let t = big;', replace: 'if false {\n                let t = big;' }],
      input: { keys: [3, 1, 2] }, violates: ['sorted-is-ascending', 'agrees-with-reference-sort'] },
    { name: 'the pairs not counted', mutations: [{ find: 'pairs += 1;', replace: 'pairs += 0;' }],
      input: { keys: [3, 1, 2] }, violates: ['pair-insertion-pairs-are-half'] },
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
