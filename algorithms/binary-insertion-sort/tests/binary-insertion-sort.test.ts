// Binary insertion sort's package against oracles of its own: the reference cases (counts tallied
// apart from the script by a recursive bisect), the independent contract oracle (a merge-sort
// inversion count, the probes to each key's rank and the rows replayed), the closed-form bounds of
// the probes, and planted mutations of the script that the oracle must name. The script is read
// from algorithm.rhai on every run, so a broken run() fails here.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { inversions, predict, probes } from '../../../src/contract/binary-insertion-sort.mjs';
import { viewFor } from '../../../src/contract/views';
import { testClient } from '../../../test/support/lab';
import { ascending, ints, run } from '../../../test/support/package';

const DIR = resolve(__dirname, '..');
const text = (p: string) => readFileSync(resolve(DIR, p), 'utf8');
const source = () => text('algorithm.rhai');
const contract = JSON.parse(text('contract.json')) as Contract;
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: { keys: number[] }; expect: Record<string, unknown> }[];
const oracle = ORACLES['binary-insertion-sort-reference'];
const PROPS = contract.registry.properties;
const lab = testClient();
const lg = (i: number) => Math.floor(Math.log2(i));
const sum = (n: number, f: (i: number) => number) => Array.from({ length: Math.max(0, n - 1) }, (_, k) => f(k + 1)).reduce((a, b) => a + b, 0);

/** The script on disk (or a mutation of it) run in the lab runtime and judged by the oracle. */
const judged = (src: string, input: unknown) => evaluate(lab, contract, src, input);

describe('binary-insertion-sort (algorithm.rhai)', () => {
  it('sorts, and its probes stay between Σ⌊lg i⌋ and Σ(⌊lg i⌋ + 1) whatever the input', async () => {
    for (const keys of [ints(60, 100, 5), [3, 2, 1], [1, 2, 3], ints(200, 7, 9)]) {
      const r = await run('binary-insertion-sort', { keys });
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
      const p = predict(keys);
      expect({ n: e.output!.n, comparisons: e.output!.comparisons, shifts: e.output!.shifts, writes: e.output!.writes }).toEqual(p);
    }
  });

  it('the oracle\'s helpers agree with direct counts', () => {
    // inversions pair by pair
    const keys = ints(50, 10, 4);
    let pairs = 0;
    for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) if (keys[i] > keys[j]) pairs++;
    expect(inversions(keys)).toBe(pairs);
    // a search to the last slot of 2^k - 1 slots probes k times, to slot 0 of 7 slots three times
    expect(probes(7, 7)).toBe(3);
    expect(probes(7, 0)).toBe(3);
    expect(probes(0, 0)).toBe(0);
    expect(probes(1, 0)).toBe(1);
  });

  it('is stable: an equal key lands after the one already placed', async () => {
    const e = await judged(source(), { keys: [2, 2, 1] });
    const rows = (e.output as { steps: Record<string, unknown>[] }).steps;
    expect(rows[0]).toEqual({ step: 1, key: 2, slot: 1, comparisons: 1, shifts: 0 });
    expect(rows[1]).toEqual({ step: 2, key: 1, slot: 0, comparisons: 2, shifts: 2 });
  });

  it('refuses what its precondition and its runtime limit refuse', async () => {
    const pre = (input: unknown) => preconditionFailures(contract.registry.validators, input).map((f) => f.validator);
    expect(pre({ keys: Array.from({ length: 257 }, (_, i) => i) })).toEqual(['binary-insertion-keys-are-integers-256']);
    expect(pre({ keys: [1, 2.5] })).toEqual(['binary-insertion-keys-are-integers-256']);
    expect(pre({ keys: 'abc' })).toEqual(['binary-insertion-keys-are-integers-256']);
    expect(pre({})).toEqual(['binary-insertion-keys-are-integers-256']);
    expect(pre({ keys: Array.from({ length: 256 }, (_, i) => -i) })).toEqual([]);
    expect((await judged(source(), { keys: [1, 2.5] })).status).toBe('precondition');
    await expect(run('binary-insertion-sort', { keys: Array.from({ length: 257 }, (_, i) => i) })).rejects.toThrow();
  });

  it('the trace adapter refuses an untyped row instead of drawing it', () => {
    const row = { step: 1, key: 1, slot: 0, comparisons: 1, shifts: 1 };
    expect(ADAPTERS['binary-insertion-rows'].frames([row])).toHaveLength(1);
    expect(() => ADAPTERS['binary-insertion-rows'].frames([{ ...row, slot: '0' }])).toThrow(/slot/);
    expect(() => ADAPTERS['binary-insertion-rows'].frames([{ ...row, shifts: 1.5 }])).toThrow(/shifts/);
    expect(() => ADAPTERS['binary-insertion-rows'].frames('steps')).toThrow(/not a list/);
  });

  it('the view draws each insertion and captions it in words', async () => {
    const input = { keys: [3, 1, 2] };
    const e = await judged(source(), input);
    const v = viewFor('binary-insertion-rows');
    const svg = v.svg(input, e.frames, 2);
    expect(svg.match(/data-insertion="/g)).toHaveLength(2);
    expect(svg).toContain('fill-amber-400');
    expect(v.svg(input, e.frames, 0)).not.toContain('data-insertion=');
    expect(v.svg({}, [], 0)).toContain('<svg');
    expect(v.caption(e.frames, 1, 'step')).toBe('Insertion 1 of 2: key 1 drops into slot 0 after 1 probe, 1 shift');
    expect(v.caption(e.frames, 2, 'step')).toMatch(/^Insertion 2 of 2: key 2 drops into slot 1 after 2 probes, 1 shift$/);
    expect(v.caption([], 0, 'step')).toBe('No insertion yet.');
    expect(v.caption(e.frames, 2, 'run')).toBe('2 insertions in the trace the script emitted.');
  });

  it('the oracle refuses doctored outputs, each by the property that was broken', async () => {
    const input = { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] };
    const good = (await judged(source(), input)).output as Record<string, any>;
    const named = (out: Record<string, unknown>) => oracle.judge(input, out, PROPS).violations.map((v) => v.property);
    expect(named(good)).toEqual([]);
    expect(named({ ...good, comparisons: good.comparisons - 1 })).toEqual(['binary-insertion-comparisons-are-probes', 'binary-insertion-rows-consistent']);
    expect(named({ ...good, shifts: good.shifts + 1 })).toEqual(['binary-insertion-shifts-equal-inversions', 'binary-insertion-rows-consistent']);
    expect(named({ ...good, writes: good.writes - 1 })).toEqual(['binary-insertion-writes-equal-inversions-plus-moved']);
    const slot = good.steps.map((r: Record<string, unknown>, i: number) => (i === 2 ? { ...r, slot: 0 } : r));
    expect(named({ ...good, steps: slot })).toEqual(['binary-insertion-rows-consistent']);
    expect(named({ ...good, steps: good.steps.slice(1) })).toEqual(['binary-insertion-rows-consistent']);
    expect(named({ ...good, steps: undefined })).toEqual(['binary-insertion-rows-consistent']);
    expect(named({ ...good, n: 11 })).toEqual(['binary-insertion-rows-consistent']);
    expect(named({ ...good, sorted: [...good.sorted].reverse() })).toEqual(['sorted-is-ascending', 'agrees-with-reference-sort']);
  });

  it('the oracle refuses a reference case the prediction contradicts', () => {
    const c = cases.find((x) => x.id === 'reference-request')!;
    expect(oracle.caseError(c)).toBeNull();
    expect(oracle.caseError({ ...c, expect: { ...c.expect, shifts: 0 } })).toMatch(/shifts/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, sorted: [1] } })).toMatch(/reference sort/);
    expect(oracle.caseError({ ...c, input: { keys: [0.5] } })).toMatch(/no valid keys/);
    expect(oracle.matchesCase(c, { ...c.expect, writes: 0 })).toMatch(/writes/);
    expect(oracle.matchesCase(oracle.contradict(c), c.expect)).toMatch(/sorted/);
  });

  // Planted mutations of run(): each must be named by the oracle. The exercises' own broken
  // variants come from the contract; the others are mutations a reader could plausibly make.
  const planted: { name: string; mutations: { find: string; replace: string }[]; input: unknown; violates: string[] }[] = [
    ...contract.declarations.pedagogy.exercises.filter((x) => x.mutations?.length)
      .map((x) => ({ name: `exercise ${x.id}`, mutations: x.mutations!, input: x.input, violates: x.violates! })),
    { name: 'a probe counted twice', mutations: [{ find: 'c += 1;\n            if v < a[mid] {', replace: 'c += 2;\n            if v < a[mid] {' }], input: { keys: [3, 1, 2] },
      violates: ['binary-insertion-comparisons-are-probes', 'binary-insertion-rows-consistent'] },
    { name: 'the drop not counted as a write', mutations: [{ find: 'drops += 1;', replace: 'drops += 0;' }],
      input: { keys: [2, 1] }, violates: ['binary-insertion-writes-equal-inversions-plus-moved'] },
    { name: 'the search range one slot short', mutations: [{ find: 'let hi = i;', replace: 'let hi = i - 1;' }],
      input: { keys: [1, 2, 3] }, violates: ['binary-insertion-rows-consistent'] },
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
