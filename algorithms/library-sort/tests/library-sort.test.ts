// Library sort's package against oracles of its own: the reference cases (the closed forms of the
// rebalances and the copy back, and a shelf tallied in Python apart from the script), the
// independent contract oracle (the closed forms and a replay of the documented shelf in
// JavaScript), and planted mutations of the script that the oracle must name. The script is read
// from algorithm.rhai on every run, so a broken run() fails here.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { predict, rebalancesFor, replay } from '../../../src/contract/library-sort.mjs';
import { viewFor } from '../../../src/contract/views';
import { testClient } from '../../../test/support/lab';
import { ascending, ints, run } from '../../../test/support/package';

const DIR = resolve(__dirname, '..');
const text = (p: string) => readFileSync(resolve(DIR, p), 'utf8');
const source = () => text('algorithm.rhai');
const contract = JSON.parse(text('contract.json')) as Contract;
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: { keys: number[] }; expect: Record<string, unknown> }[];
const oracle = ORACLES['library-sort-reference'];
const PROPS = contract.registry.properties;
const lab = testClient();

/** The script on disk (or a mutation of it) run in the lab runtime and judged by the oracle. */
const judged = (src: string, input: unknown) => evaluate(lab, contract, src, input);

describe('library-sort (algorithm.rhai)', () => {
  it('sorts, rebalances ⌊lg(n − 1)⌋ + 1 times and writes the array only in the copy back', async () => {
    for (const keys of [ints(60, 100, 5), [3, 2, 1], [1, 2, 3], ints(200, 7, 9)]) {
      const r = await run('library-sort', { keys });
      expect(r.sorted).toEqual(ascending(keys));
      expect(r.rebalances).toBe(Math.floor(Math.log2(keys.length - 1)) + 1);
      expect(r.writes).toBe(keys.length);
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
      expect(e.frames).toHaveLength(c.input.keys.length < 2 ? 0 : c.input.keys.length);
    });
  }

  it('reports what the oracle predicts on seeded inputs, negative and repeated keys included', async () => {
    for (const [n, max, seed] of [[200, 1000, 3], [256, 4, 7], [40, 40, 11], [2, 2, 1]]) {
      const keys = ints(n, max, seed).map((k) => k - Math.floor(max / 2));
      const e = await judged(source(), { keys });
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      const o = e.output!;
      expect({ n: o.n, rebalances: o.rebalances, comparisons: o.comparisons, writes: o.writes, aux_writes: o.aux_writes }).toEqual(predict(keys));
      expect(o.steps).toEqual(replay(keys).rows);
    }
  });

  it('the closed forms and the replay agree with what they promise', () => {
    expect([0, 1, 2, 3, 5, 9, 256].map(rebalancesFor)).toEqual([0, 0, 1, 2, 3, 4, 8]);
    const r = replay([5, 1, 4, 2, 3]);
    expect(r.rebalances).toBe(rebalancesFor(5));
    expect(r.orders.at(-1)).toEqual([1, 2, 3, 4, 5]);
    expect(r.rows.map((x) => x.rebalanced)).toEqual([false, true, true, false, true]);
    expect(replay([7])).toMatchObject({ rows: [], comparisons: 0, aux: 0, writes: 0 });
  });

  it('shifts towards the nearest gap: on sorted input nothing moves, on reversed input keys do', async () => {
    const sorted = (await judged(source(), { keys: [1, 2, 3, 4, 5, 6, 7, 8] })).output as { steps: { moved: number }[] };
    expect(sorted.steps.every((s) => s.moved === 0)).toBe(true);
    const reversed = (await judged(source(), { keys: [8, 7, 6, 5, 4, 3, 2, 1] })).output as { steps: { moved: number }[] };
    expect(reversed.steps.some((s) => s.moved > 0)).toBe(true);
  });

  it('refuses what its precondition and its runtime limit refuse', async () => {
    const pre = (input: unknown) => preconditionFailures(contract.registry.validators, input).map((f) => f.validator);
    expect(pre({ keys: Array.from({ length: 257 }, (_, i) => i) })).toEqual(['library-keys-are-integers-256']);
    expect(pre({ keys: [1, 2.5] })).toEqual(['library-keys-are-integers-256']);
    expect(pre({ keys: 'abc' })).toEqual(['library-keys-are-integers-256']);
    expect(pre({})).toEqual(['library-keys-are-integers-256']);
    expect(pre({ keys: Array.from({ length: 256 }, (_, i) => -i) })).toEqual([]);
    expect((await judged(source(), { keys: [1, 2.5] })).status).toBe('precondition');
    await expect(run('library-sort', { keys: Array.from({ length: 257 }, (_, i) => i) })).rejects.toThrow();
  });

  it('the trace adapter refuses an untyped row instead of drawing it', () => {
    const row = { step: 1, key: 1, cell: 0, comparisons: 0, moved: 0, rebalanced: false };
    expect(ADAPTERS['library-shelf-rows'].frames([row])).toHaveLength(1);
    expect(() => ADAPTERS['library-shelf-rows'].frames([{ ...row, rebalanced: 0 }])).toThrow(/rebalanced/);
    expect(() => ADAPTERS['library-shelf-rows'].frames([{ ...row, cell: '0' }])).toThrow(/cell/);
    expect(() => ADAPTERS['library-shelf-rows'].frames('steps')).toThrow(/not a list/);
  });

  it('the view draws each insertion, marks the rebalances and captions it in words', async () => {
    const input = { keys: [3, 2, 1] };
    const e = await judged(source(), input);
    const v = viewFor('library-shelf-rows');
    const svg = v.svg(input, e.frames, 3);
    expect(svg.match(/data-insertion="/g)).toHaveLength(3);
    expect(svg.match(/data-rebalanced="/g)).toHaveLength(2);
    expect(v.svg(input, e.frames, 0)).not.toContain('data-insertion=');
    expect(v.svg({}, [], 0)).toContain('<svg');
    const moved = [{ step: 1, key: 9, cell: 2, comparisons: 2, moved: 1, rebalanced: false }];
    expect(v.svg({ keys: [9] }, moved, 1)).toContain('fill-amber-400');
    expect(v.caption(e.frames, 1, 'step')).toBe('Insertion 1 of 3: key 3 lands in cell 0 after 0 probes, 0 keys shifted');
    expect(v.caption(e.frames, 2, 'step')).toMatch(/^Insertion 2 of 3: after a rebalance, key 2 lands in cell \d+ after 1 probe, \d+ keys? shifted$/);
    expect(v.caption([], 0, 'step')).toBe('No insertion yet.');
    expect(v.caption(e.frames, 3, 'run')).toBe('3 insertions in the trace the script emitted.');
  });

  it('the oracle refuses doctored outputs, each by the property that was broken', async () => {
    const input = { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] };
    const good = (await judged(source(), input)).output as Record<string, any>;
    const named = (out: Record<string, unknown>) => oracle.judge(input, out, PROPS).violations.map((v) => v.property);
    expect(named(good)).toEqual([]);
    expect(named({ ...good, comparisons: good.comparisons - 1 })).toEqual(['library-shelf-replayed', 'library-rows-consistent']);
    expect(named({ ...good, aux_writes: good.aux_writes + 1 })).toEqual(['library-shelf-replayed']);
    expect(named({ ...good, rebalances: 3 })).toEqual(['library-rebalances-are-powers-of-two', 'library-rows-consistent']);
    expect(named({ ...good, writes: 11 })).toEqual(['library-writes-are-the-copy-back']);
    const cell = good.steps.map((r: Record<string, unknown>, i: number) => (i === 2 ? { ...r, cell: (r.cell as number) + 1 } : r));
    expect(named({ ...good, steps: cell })).toEqual(['library-shelf-replayed']);
    const flag = good.steps.map((r: Record<string, unknown>, i: number) => (i === 3 ? { ...r, rebalanced: true } : r));
    expect(named({ ...good, steps: flag })).toEqual(['library-rows-consistent']);
    const off = good.steps.map((r: Record<string, unknown>, i: number) => (i === 3 ? { ...r, cell: 99 } : r));
    expect(named({ ...good, steps: off })).toEqual(['library-shelf-replayed', 'library-rows-consistent']);
    expect(named({ ...good, steps: good.steps.slice(1) })).toEqual(['library-shelf-replayed', 'library-rows-consistent']);
    expect(named({ ...good, steps: undefined })).toEqual(['library-shelf-replayed', 'library-rows-consistent']);
    expect(named({ ...good, n: 11 })).toEqual(['library-rows-consistent']);
    const key = good.steps.map((r: Record<string, unknown>, i: number) => (i === 0 ? { ...r, key: 30 } : r));
    expect(named({ ...good, steps: key })).toEqual(['library-rows-consistent']);
    expect(named({ ...good, sorted: [...good.sorted].reverse() })).toEqual(['sorted-is-ascending', 'agrees-with-reference-sort']);
  });

  it('the oracle refuses a reference case the prediction contradicts', () => {
    const c = cases.find((x) => x.id === 'reference-request')!;
    expect(oracle.caseError(c)).toBeNull();
    expect(oracle.caseError({ ...c, expect: { ...c.expect, aux_writes: 0 } })).toMatch(/aux_writes/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, sorted: [1] } })).toMatch(/reference sort/);
    expect(oracle.caseError({ ...c, input: { keys: [0.5] } })).toMatch(/no valid keys/);
    expect(oracle.matchesCase(c, { ...c.expect, rebalances: 0 })).toMatch(/rebalances/);
    expect(oracle.matchesCase(oracle.contradict(c), c.expect)).toMatch(/sorted/);
  });

  // Planted mutations of run(): each must be named by the oracle. The exercises' own broken
  // variants come from the contract; the others are mutations a reader could plausibly make.
  const planted: { name: string; mutations: { find: string; replace: string }[]; input: unknown; violates: string[] }[] = [
    ...contract.declarations.pedagogy.exercises.filter((x) => x.mutations?.length)
      .map((x) => ({ name: `exercise ${x.id}`, mutations: x.mutations!, input: x.input, violates: x.violates! })),
    { name: 'a probe counted twice', mutations: [{ find: 'probes += 1;', replace: 'probes += 2;' }], input: { keys: [3, 1, 2] },
      violates: ['library-shelf-replayed'] },
    { name: 'a rebalance not counted', mutations: [{ find: 'rebalances += 1;\n                for c in 0..end {', replace: 'rebalances += 0;\n                for c in 0..end {' }],
      input: { keys: [2, 1] }, violates: ['library-rebalances-are-powers-of-two', 'library-rows-consistent'] },
    { name: 'rebalances at the powers of three', mutations: [{ find: 'next *= 2;\n                rebalances += 1;', replace: 'next *= 3;\n                rebalances += 1;' }],
      input: { keys: [5, 1, 4, 2, 3, 9, 7, 8, 6, 0] },
      violates: ['library-rebalances-are-powers-of-two', 'library-shelf-replayed', 'library-rows-consistent'] },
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
