// Selection sort's package against oracles of its own: the reference cases (counts tallied by hand,
// apart from the script), the independent contract oracle (the reference sort placed from an index
// of positions by value, and the rows replayed), a permutation-cycle count for distinct keys, and
// planted mutations of the script that the oracle must name. The script is read from
// algorithm.rhai on every run, so a broken run() fails here.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { predict } from '../../../src/contract/selection-sort.mjs';
import { testClient } from '../../../test/support/lab';
import { ascending, ints, run } from '../../../test/support/package';

const DIR = resolve(__dirname, '..');
const text = (p: string) => readFileSync(resolve(DIR, p), 'utf8');
const source = () => text('algorithm.rhai');
const contract = JSON.parse(text('contract.json')) as Contract;
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: { keys: number[] }; expect: Record<string, unknown> }[];
const oracle = ORACLES['selection-sort-reference'];
const PROPS = contract.registry.properties;
const lab = testClient();

/**
 * Selection sort's exchanges on distinct keys by a third method: each exchange splits one cycle of
 * the permutation from positions to ranks into a fixed point and the rest, so it makes n minus
 * the number of cycles.
 */
const cycleExchanges = (a: number[]) => {
  const rank = new Map([...a].sort((x, y) => x - y).map((k, i) => [k, i]));
  const seen = new Array(a.length).fill(false);
  let cycles = 0;
  for (let i = 0; i < a.length; i++) {
    if (seen[i]) continue;
    cycles++;
    for (let j = i; !seen[j]; j = rank.get(a[j])!) seen[j] = true;
  }
  return a.length - cycles;
};

/** A permutation of 0..n - 1, shuffled by a seeded linear congruential generator. */
const shuffled = (n: number, seed: number) => {
  const a = Array.from({ length: n }, (_, i) => i);
  let s = seed;
  for (let i = n - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) % 2147483648;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** The script on disk (or a mutation of it) run in the lab runtime and judged by the oracle. */
const judged = (src: string, input: unknown) => evaluate(lab, contract, src, input);

describe('selection-sort (algorithm.rhai)', () => {
  it('sorts, and compares every pair once whatever the input', async () => {
    for (const keys of [ints(60, 100, 5), [3, 2, 1], [1, 2, 3]]) {
      const r = await run('selection-sort', { keys });
      expect(r.sorted).toEqual(ascending(keys));
      expect(r.comparisons).toBe((keys.length * (keys.length - 1)) / 2);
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
      expect({ n: e.output!.n, comparisons: e.output!.comparisons, exchanges: e.output!.exchanges, writes: e.output!.writes }).toEqual(p);
    }
  });

  it('on distinct keys the exchanges are n minus the cycles of the permutation', async () => {
    for (const [n, seed] of [[256, 1], [97, 5], [10, 9], [3, 2]]) {
      const keys = shuffled(n, seed);
      const want = cycleExchanges(keys);
      expect(predict(keys).exchanges).toBe(want);
      const e = await judged(source(), { keys });
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      expect(e.output!.exchanges).toBe(want);
    }
  });

  it('is unstable: a long exchange carries a key past an equal one', async () => {
    const e = await judged(source(), { keys: [2, 2, 1] });
    const rows = (e.output as { steps: Record<string, unknown>[] }).steps;
    // the first pass takes the 1 from position 2 and leaves the first 2 there, behind the second
    expect(rows[0]).toEqual({ step: 1, position: 0, min: 2, key: 1, comparisons: 2, exchanged: true });
    expect(rows[1]).toEqual({ step: 2, position: 1, min: 1, key: 2, comparisons: 1, exchanged: false });
  });

  it('refuses what its precondition and its runtime limit refuse', async () => {
    const pre = (input: unknown) => preconditionFailures(contract.registry.validators, input).map((f) => f.validator);
    expect(pre({ keys: Array.from({ length: 257 }, (_, i) => i) })).toEqual(['selection-keys-are-integers-256']);
    expect(pre({ keys: [1, 2.5] })).toEqual(['selection-keys-are-integers-256']);
    expect(pre({ keys: 'abc' })).toEqual(['selection-keys-are-integers-256']);
    expect(pre({})).toEqual(['selection-keys-are-integers-256']);
    expect(pre({ keys: Array.from({ length: 256 }, (_, i) => -i) })).toEqual([]);
    expect((await judged(source(), { keys: [1, 2.5] })).status).toBe('precondition');
    await expect(run('selection-sort', { keys: Array.from({ length: 257 }, (_, i) => i) })).rejects.toThrow();
  });

  it('the trace adapter refuses an untyped row instead of drawing it', () => {
    const row = { step: 1, position: 0, min: 2, key: 1, comparisons: 2, exchanged: true };
    expect(ADAPTERS['selection-rows'].frames([row])).toHaveLength(1);
    expect(() => ADAPTERS['selection-rows'].frames([{ ...row, exchanged: 1 }])).toThrow(/exchanged/);
    expect(() => ADAPTERS['selection-rows'].frames([{ ...row, min: '2' }])).toThrow(/min/);
    expect(() => ADAPTERS['selection-rows'].frames('steps')).toThrow(/not a list/);
  });

  it('the oracle refuses doctored outputs, each by the property that was broken', async () => {
    const input = { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] };
    const good = (await judged(source(), input)).output as Record<string, any>;
    const named = (out: Record<string, unknown>) => oracle.judge(input, out, PROPS).violations.map((v) => v.property);
    expect(named(good)).toEqual([]);
    expect(named({ ...good, comparisons: good.comparisons - 1 })).toEqual(['comparisons-are-all-pairs', 'selection-rows-consistent']);
    expect(named({ ...good, exchanges: good.exchanges + 1 })).toEqual(['exchanges-equal-misplaced-positions', 'selection-rows-consistent']);
    expect(named({ ...good, writes: good.writes - 2 })).toEqual(['writes-are-two-per-exchange']);
    const later = good.steps.map((r: Record<string, unknown>, i: number) => (i === 2 ? { ...r, min: 11 } : r));
    expect(named({ ...good, steps: later })).toEqual(['selection-rows-consistent']);
    const kept = good.steps.map((r: Record<string, unknown>, i: number) => (i === 4 ? { ...r, exchanged: true } : r));
    expect(named({ ...good, steps: kept })).toEqual(['selection-rows-consistent']);
    expect(named({ ...good, steps: good.steps.slice(1) })).toEqual(['selection-rows-consistent']);
    expect(named({ ...good, sorted: [...good.sorted].reverse() })).toEqual(['sorted-is-ascending', 'agrees-with-reference-sort']);
  });

  // Planted mutations of run(): each must be named by the oracle. The exercises' own broken
  // variants come from the contract; the others are mutations a reader could plausibly make.
  const planted: { name: string; mutations: { find: string; replace: string }[]; input: unknown; violates: string[] }[] = [
    ...contract.declarations.pedagogy.exercises.filter((x) => x.mutations?.length)
      .map((x) => ({ name: `exercise ${x.id}`, mutations: x.mutations!, input: x.input, violates: x.violates! })),
    { name: 'a comparison counted twice', mutations: [{ find: 'c += 1;', replace: 'c += 2;' }], input: { keys: [3, 1, 2] },
      violates: ['comparisons-are-all-pairs', 'selection-rows-consistent'] },
    { name: 'an exchange counted as one write', mutations: [{ find: 'writes: 2 * exchanges,', replace: 'writes: exchanges,' }],
      input: { keys: [2, 1] }, violates: ['writes-are-two-per-exchange'] },
    { name: 'an exchange made even when the minimum is in place', mutations: [{ find: 'if exchanged {', replace: 'if true {' }],
      input: { keys: [1, 3, 2] }, violates: ['exchanges-equal-misplaced-positions', 'selection-rows-consistent'] },
    { name: 'the scan stops one key early', mutations: [{ find: 'for j in (i + 1)..n {', replace: 'for j in (i + 1)..(n - 1) {' }],
      input: { keys: [2, 3, 1] }, violates: ['sorted-is-ascending', 'agrees-with-reference-sort'] },
    { name: 'the last position before the end never filled', mutations: [{ find: 'for i in 0..last {', replace: 'for i in 0..(last - 1) {' }],
      input: { keys: [1, 3, 2] }, violates: ['sorted-is-ascending', 'selection-rows-consistent'] },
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
