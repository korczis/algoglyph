// Two-way insertion sort's package against oracles of its own: the reference cases (counts tallied
// apart from the script on a Python list), the independent contract oracle (each key's rank, the
// probes to it and the shorter side, and the rows replayed), the closed-form bounds of the probes,
// and planted mutations of the script that the oracle must name. The script is read from
// algorithm.rhai on every run, so a broken run() fails here.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { insertion, predict, probes, rankOf } from '../../../src/contract/two-way-insertion-sort.mjs';
import { viewFor } from '../../../src/contract/views';
import { testClient } from '../../../test/support/lab';
import { ascending, ints, run } from '../../../test/support/package';

const DIR = resolve(__dirname, '..');
const text = (p: string) => readFileSync(resolve(DIR, p), 'utf8');
const source = () => text('algorithm.rhai');
const contract = JSON.parse(text('contract.json')) as Contract;
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: { keys: number[] }; expect: Record<string, unknown> }[];
const oracle = ORACLES['two-way-insertion-sort-reference'];
const PROPS = contract.registry.properties;
const lab = testClient();
const lg = (i: number) => Math.floor(Math.log2(i));
const sum = (n: number, f: (i: number) => number) => Array.from({ length: Math.max(0, n - 1) }, (_, k) => f(k + 1)).reduce((a, b) => a + b, 0);
const COUNTS = ['n', 'comparisons', 'left_shifts', 'right_shifts', 'writes', 'aux_writes'] as const;

/** The script on disk (or a mutation of it) run in the lab runtime and judged by the oracle. */
const judged = (src: string, input: unknown) => evaluate(lab, contract, src, input);

describe('two-way-insertion-sort (algorithm.rhai)', () => {
  it('sorts, and its probes stay between Σ⌊lg i⌋ and Σ(⌊lg i⌋ + 1) whatever the input', async () => {
    for (const keys of [ints(60, 100, 5), [3, 2, 1], [1, 2, 3], ints(200, 7, 9)]) {
      const r = await run('two-way-insertion-sort', { keys });
      expect(r.sorted).toEqual(ascending(keys));
      expect(r.comparisons).toBeGreaterThanOrEqual(sum(keys.length, lg));
      expect(r.comparisons).toBeLessThanOrEqual(sum(keys.length, (i) => lg(i) + 1));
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

  it('reports what the oracle predicts on seeded inputs, negative and repeated keys included', async () => {
    for (const [n, max, seed] of [[200, 1000, 3], [256, 4, 7], [40, 40, 11], [2, 2, 1]]) {
      const keys = ints(n, max, seed).map((k) => k - Math.floor(max / 2));
      const e = await judged(source(), { keys });
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      const got = Object.fromEntries(COUNTS.map((k) => [k, e.output![k]]));
      expect(got).toEqual(predict(keys));
    }
  });

  it('the oracle\'s helpers agree with direct counts', () => {
    const keys = [5, 1, 9, 3, 4];
    expect([1, 2, 3, 4].map((i) => rankOf(keys, i))).toEqual([0, 2, 1, 2]);
    // 4 has two keys of the block on each side of its slot: the tie opens the right side
    expect(insertion(keys, 4)).toEqual({ step: 4, key: 4, slot: 2, comparisons: 2, side: 'right', shifted: 2 });
    expect(insertion(keys, 3)).toEqual({ step: 3, key: 3, slot: 1, comparisons: 2, side: 'left', shifted: 1 });
    expect(probes(7, 7)).toBe(3);
    expect(probes(0, 0)).toBe(0);
    // every shift is a changed cell, and so is every new key
    const p = predict(ints(100, 50, 2));
    expect(p.aux_writes).toBe(100 + p.left_shifts + p.right_shifts);
    expect(predict([7])).toEqual({ n: 1, comparisons: 0, left_shifts: 0, right_shifts: 0, writes: 0, aux_writes: 0 });
  });

  it('is stable: an equal key lands after the one already placed', async () => {
    const e = await judged(source(), { keys: [2, 2, 1] });
    const rows = (e.output as { steps: Record<string, unknown>[] }).steps;
    expect(rows[0]).toEqual({ step: 1, key: 2, slot: 1, comparisons: 1, side: 'right', shifted: 0 });
    expect(rows[1]).toEqual({ step: 2, key: 1, slot: 0, comparisons: 2, side: 'left', shifted: 0 });
  });

  it('refuses what its precondition and its runtime limit refuse', async () => {
    const pre = (input: unknown) => preconditionFailures(contract.registry.validators, input).map((f) => f.validator);
    expect(pre({ keys: Array.from({ length: 257 }, (_, i) => i) })).toEqual(['two-way-keys-are-integers-256']);
    expect(pre({ keys: [1, 2.5] })).toEqual(['two-way-keys-are-integers-256']);
    expect(pre({ keys: 'abc' })).toEqual(['two-way-keys-are-integers-256']);
    expect(pre({})).toEqual(['two-way-keys-are-integers-256']);
    expect(pre({ keys: Array.from({ length: 256 }, (_, i) => -i) })).toEqual([]);
    expect((await judged(source(), { keys: [1, 2.5] })).status).toBe('precondition');
    await expect(run('two-way-insertion-sort', { keys: Array.from({ length: 257 }, (_, i) => i) })).rejects.toThrow();
  });

  it('the trace adapter refuses an untyped row instead of drawing it', () => {
    const row = { step: 1, key: 1, slot: 0, comparisons: 1, side: 'left', shifted: 0 };
    expect(ADAPTERS['two-way-rows'].frames([row])).toHaveLength(1);
    expect(() => ADAPTERS['two-way-rows'].frames([{ ...row, side: 'up' }])).toThrow(/side/);
    expect(() => ADAPTERS['two-way-rows'].frames([{ ...row, shifted: 1.5 }])).toThrow(/shifted/);
    expect(() => ADAPTERS['two-way-rows'].frames('steps')).toThrow(/not a list/);
  });

  it('the view draws each insertion and its side and captions it in words', async () => {
    const input = { keys: [5, 1, 9, 3, 4] };
    const e = await judged(source(), input);
    const v = viewFor('two-way-rows');
    const svg = v.svg(input, e.frames, 4);
    expect(svg.match(/data-insertion="/g)).toHaveLength(4);
    expect(svg).toContain('data-side="left"');
    expect(svg).toContain('data-side="right"');
    expect(svg).toContain('fill-amber-400');
    expect(v.svg(input, e.frames, 0)).not.toContain('data-insertion=');
    expect(v.svg({}, [], 0)).toContain('<svg');
    expect(v.caption(e.frames, 1, 'step')).toBe('Insertion 1 of 4: key 1 goes into slot 0 after 1 probe; the left side shifts 0 keys');
    expect(v.caption(e.frames, 4, 'step')).toBe('Insertion 4 of 4: key 4 goes into slot 2 after 2 probes; the right side shifts 2 keys');
    expect(v.caption([], 0, 'step')).toBe('No insertion yet.');
    expect(v.caption(e.frames, 2, 'run')).toBe('4 insertions in the trace the script emitted.');
  });

  it('the oracle refuses doctored outputs, each by the property that was broken', async () => {
    const input = { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] };
    const good = (await judged(source(), input)).output as Record<string, any>;
    const named = (out: Record<string, unknown>) => oracle.judge(input, out, PROPS).violations.map((v) => v.property);
    expect(named(good)).toEqual([]);
    expect(named({ ...good, comparisons: good.comparisons - 1 })).toEqual(['two-way-comparisons-are-probes', 'two-way-rows-consistent']);
    expect(named({ ...good, left_shifts: good.left_shifts + 1 })).toEqual(['two-way-shifts-take-the-shorter-side', 'two-way-aux-writes-are-changed-cells', 'two-way-rows-consistent']);
    expect(named({ ...good, right_shifts: good.right_shifts - 1 })).toEqual(['two-way-shifts-take-the-shorter-side', 'two-way-aux-writes-are-changed-cells', 'two-way-rows-consistent']);
    expect(named({ ...good, aux_writes: good.aux_writes + 1 })).toEqual(['two-way-aux-writes-are-changed-cells']);
    expect(named({ ...good, writes: good.writes - 1 })).toEqual(['two-way-writes-are-the-copy-back']);
    const flip = good.steps.map((r: Record<string, unknown>, i: number) => (i === 2 ? { ...r, side: r.side === 'left' ? 'right' : 'left' } : r));
    expect(named({ ...good, steps: flip })).toEqual(['two-way-rows-consistent']);
    const slot = good.steps.map((r: Record<string, unknown>, i: number) => (i === 2 ? { ...r, slot: 0 } : r));
    expect(named({ ...good, steps: slot })).toEqual(['two-way-rows-consistent']);
    expect(named({ ...good, steps: good.steps.slice(1) })).toEqual(['two-way-rows-consistent']);
    expect(named({ ...good, steps: undefined })).toEqual(['two-way-rows-consistent']);
    expect(named({ ...good, n: 11 })).toEqual(['two-way-rows-consistent']);
    expect(named({ ...good, sorted: [...good.sorted].reverse() })).toEqual(['sorted-is-ascending', 'agrees-with-reference-sort']);
  });

  it('the oracle refuses a reference case the prediction contradicts', () => {
    const c = cases.find((x) => x.id === 'reference-request')!;
    expect(oracle.caseError(c)).toBeNull();
    expect(oracle.caseError({ ...c, expect: { ...c.expect, left_shifts: 0 } })).toMatch(/left_shifts/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, sorted: [1] } })).toMatch(/reference sort/);
    expect(oracle.caseError({ ...c, input: { keys: [0.5] } })).toMatch(/no valid keys/);
    expect(oracle.matchesCase(c, { ...c.expect, aux_writes: 0 })).toMatch(/aux_writes/);
    expect(oracle.matchesCase(oracle.contradict(c), c.expect)).toMatch(/sorted/);
  });

  // Planted mutations of run(): each must be named by the oracle. The exercises' own broken
  // variants come from the contract; the others are mutations a reader could plausibly make.
  const planted: { name: string; mutations: { find: string; replace: string }[]; input: unknown; violates: string[] }[] = [
    ...contract.declarations.pedagogy.exercises.filter((x) => x.mutations?.length)
      .map((x) => ({ name: `exercise ${x.id}`, mutations: x.mutations!, input: x.input, violates: x.violates! })),
    { name: 'a probe counted twice', mutations: [{ find: 'c += 1;\n                if x < key[m] {', replace: 'c += 2;\n                if x < key[m] {' }], input: { keys: [3, 1, 2] },
      violates: ['two-way-comparisons-are-probes', 'two-way-rows-consistent'] },
    { name: 'the left shifts not counted', mutations: [{ find: 'left_shifts += pos - lo;', replace: 'left_shifts += 0;' }],
      input: { keys: [5, 1, 9, 3, 4] }, violates: ['two-way-shifts-take-the-shorter-side', 'two-way-rows-consistent'] },
    { name: 'the search starts one slot right', mutations: [{ find: 'let l = lo;', replace: 'let l = lo + 1;' }],
      input: { keys: [3, 2, 1] }, violates: ['two-way-rows-consistent'] },
    { name: 'the search misses the last slot of the block', mutations: [{ find: 'let r = hi;', replace: 'let r = hi - 1;' }],
      input: { keys: [1, 2, 3] }, violates: ['two-way-rows-consistent'] },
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
