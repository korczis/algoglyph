// Shellsort with Sedgewick's increments against oracles of its own: the reference cases (counts
// tallied apart from the script by a direct gapped insertion sort in Python), the independent
// contract oracle (the closed form of the increments, every pass predicted from its h-chains and the
// rows replayed), the closed form Σ (n − h) on sorted input, and planted mutations of the script
// that the oracle must name. The script is read from algorithm.rhai on every run, so a broken run()
// fails here.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { passOf } from '../../../src/contract/shellsort-knuth.mjs';
import { predict, sedgewickGaps } from '../../../src/contract/shellsort-sedgewick.mjs';
import { viewFor } from '../../../src/contract/views';
import { testClient } from '../../../test/support/lab';
import { ascending, ints, run } from '../../../test/support/package';

const ID = 'shellsort-sedgewick';
const DIR = resolve(__dirname, '..');
const text = (p: string) => readFileSync(resolve(DIR, p), 'utf8');
const source = () => text('algorithm.rhai');
const contract = JSON.parse(text('contract.json')) as Contract;
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: { keys: number[] }; expect: Record<string, unknown> }[];
const oracle = ORACLES[`${ID}-reference`];
const PROPS = contract.registry.properties;
const lab = testClient();
const P = (name: string) => `${ID}-${name}`;

/** The script on disk (or a mutation of it) run in the lab runtime and judged by the oracle. */
const judged = (src: string, input: unknown) => evaluate(lab, contract, src, input);
/** The counts of an output, as the oracle predicts them. */
const counts = (o: Record<string, unknown>) => ({ n: o.n, gaps: o.gaps, comparisons: o.comparisons, shifts: o.shifts, writes: o.writes });

describe('shellsort-sedgewick (algorithm.rhai)', () => {
  it('sorts, and on sorted input compares n − h times per increment and writes nothing', async () => {
    for (const keys of [ints(60, 100, 5), [3, 2, 1], ints(300, 7, 9)]) {
      const r = await run(ID, { keys });
      expect(r.sorted).toEqual(ascending(keys));
    }
    const sorted = Array.from({ length: 100 }, (_, i) => i);
    const r = await run(ID, { keys: sorted });
    expect(r.writes).toBe(0);
    expect(r.comparisons).toBe(sedgewickGaps(100).reduce((s, h) => s + 100 - h, 0));
  });

  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the reference answer and the oracle holds`, async () => {
      const e = await judged(source(), c.input);
      expect(e.status, e.message ?? '').toBe('ok');
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      expect(e.ownCheck).toBe(true);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(sedgewickGaps(c.input.keys.length).filter((h) => h < c.input.keys.length).length);
    });
  }

  it('reports what the oracle predicts on seeded inputs, negative and repeated keys and the 1024-key limit included', async () => {
    for (const [n, max, seed] of [[200, 1000, 3], [1024, 50, 7], [1024, 100000, 2], [40, 40, 11], [2, 2, 1]]) {
      const keys = ints(n, max, seed).map((k) => k - Math.floor(max / 2));
      const e = await judged(source(), { keys });
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      const { passes: _, ...p } = predict(keys);
      expect(counts(e.output!)).toEqual(p);
    }
    const reversed = Array.from({ length: 1024 }, (_, i) => 1024 - i);
    const e = await judged(source(), { keys: reversed });
    expect(e.verdict).toEqual({ ok: true, violations: [] });
    expect(e.output!.gaps).toEqual([281, 77, 23, 8, 1]);
  });

  it('the oracle\'s helpers agree with the recurrence and with a direct h-sort', () => {
    // the closed form 4^k + 3·2^(k − 1) + 1 is the running products the script builds, then 1
    const rec: number[] = [1];
    for (let four = 4, two = 1; four + 3 * two + 1 < 5000; four *= 4, two *= 2) rec.unshift(four + 3 * two + 1);
    expect(sedgewickGaps(5000)).toEqual(rec);
    expect(sedgewickGaps(5000)).toEqual([4193, 1073, 281, 77, 23, 8, 1]);
    expect(sedgewickGaps(0)).toEqual([1]);
    expect(sedgewickGaps(8)).toEqual([1]);
    expect(sedgewickGaps(9)).toEqual([8, 1]);
    // one pass predicted from its chains equals a direct gapped insertion sort, counted step by step
    for (const [keys, h] of [[ints(30, 9, 3), 4], [ints(50, 1000, 8), 13], [[5, 4, 3, 2, 1], 1]] as [number[], number][]) {
      const a = [...keys];
      let c = 0;
      let s = 0;
      let w = 0;
      for (let i = h; i < a.length; i++) {
        const v = a[i];
        let j = i;
        while (j >= h) {
          c++;
          if (!(v < a[j - h])) break;
          a[j] = a[j - h];
          s++;
          w++;
          j -= h;
        }
        if (j !== i) { a[j] = v; w++; }
      }
      const p = passOf(keys, h);
      expect({ comparisons: p.comparisons, shifts: p.shifts, writes: p.writes, after: p.after }).toEqual({ comparisons: c, shifts: s, writes: w, after: a });
    }
  });

  it('emits one row per increment below n, in the order used', async () => {
    const e = await judged(source(), { keys: Array.from({ length: 24 }, (_, i) => 24 - i) });
    const rows = (e.output as { steps: { gap: number; step: number }[] }).steps;
    expect(rows.map((r) => r.gap)).toEqual([23, 8, 1]);
    expect(rows.map((r) => r.step)).toEqual([1, 2, 3]);
    expect(rows[0]).toEqual({ step: 1, gap: 23, comparisons: 1, shifts: 1, writes: 2 });
  });

  it('refuses what its precondition and its runtime limit refuse', async () => {
    const pre = (input: unknown) => preconditionFailures(contract.registry.validators, input).map((f) => f.validator);
    const V = P('keys-are-integers-1024');
    expect(pre({ keys: Array.from({ length: 1025 }, (_, i) => i) })).toEqual([V]);
    expect(pre({ keys: [1, 2.5] })).toEqual([V]);
    expect(pre({ keys: 'abc' })).toEqual([V]);
    expect(pre({})).toEqual([V]);
    expect(pre({ keys: Array.from({ length: 1024 }, (_, i) => -i) })).toEqual([]);
    expect((await judged(source(), { keys: [1, 2.5] })).status).toBe('precondition');
    await expect(run(ID, { keys: Array.from({ length: 1025 }, (_, i) => i) })).rejects.toThrow();
  });

  it('the trace adapter refuses an untyped row instead of drawing it', () => {
    const row = { step: 1, gap: 8, comparisons: 4, shifts: 2, writes: 4 };
    const A = ADAPTERS[P('rows')];
    expect(A.frames([row])).toHaveLength(1);
    expect(() => A.frames([{ ...row, gap: '4' }])).toThrow(/gap/);
    expect(() => A.frames([{ ...row, writes: 1.5 }])).toThrow(/writes/);
    expect(() => A.frames('steps')).toThrow(/not a list/);
  });

  it('the view draws each pass and captions it in words', async () => {
    const input = { keys: [9, 8, 7, 6, 5, 4, 3, 2, 1] };
    const e = await judged(source(), input);
    const v = viewFor(P('rows'));
    const svg = v.svg(input, e.frames, 2);
    expect(svg.match(/data-pass="/g)).toHaveLength(2);
    expect(svg).toContain('h = 8');
    expect(svg).toContain('fill-amber-400');
    expect(v.svg(input, e.frames, 0)).not.toContain('data-pass=');
    expect(v.svg({}, [], 0)).toContain('<svg');
    expect(v.caption(e.frames, 1, 'step')).toBe('Pass 1 of 2: increment 8, 1 comparison, 1 shift, 2 writes');
    expect(v.caption(e.frames, 2, 'step')).toMatch(/^Pass 2 of 2: increment 1, \d+ comparisons, \d+ shifts, \d+ writes$/);
    expect(v.caption([], 0, 'step')).toBe('No pass yet.');
    expect(v.caption(e.frames, 2, 'run')).toBe('2 passes in the trace the script emitted.');
    expect(v.caption(e.frames.slice(0, 1), 1, 'run')).toBe('1 pass in the trace the script emitted.');
  });

  it('the oracle refuses doctored outputs, each by the property that was broken', async () => {
    const input = { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] };
    const good = (await judged(source(), input)).output as Record<string, any>;
    const named = (out: Record<string, unknown>) => oracle.judge(input, out, PROPS).violations.map((v) => v.property);
    expect(named(good)).toEqual([]);
    expect(named({ ...good, comparisons: good.comparisons - 1 })).toEqual([P('comparisons-predicted'), P('rows-consistent')]);
    expect(named({ ...good, shifts: good.shifts + 1 })).toEqual([P('shifts-equal-chain-inversions'), P('rows-consistent')]);
    expect(named({ ...good, writes: good.writes - 1 })).toEqual([P('writes-are-shifts-plus-moved'), P('rows-consistent')]);
    expect(named({ ...good, gaps: [7, 3, 1] })).toEqual([P('gaps-are-sequence')]);
    const gap = good.steps.map((r: Record<string, unknown>, i: number) => (i === 0 ? { ...r, gap: 3 } : r));
    expect(named({ ...good, steps: gap })).toEqual([P('rows-consistent')]);
    const moved = good.steps.map((r: Record<string, unknown>, i: number) => (i === 1 ? { ...r, shifts: r.shifts as number + 1, comparisons: r.comparisons as number - 1 } : r));
    expect(named({ ...good, steps: moved })).toEqual([P('rows-consistent')]);
    expect(named({ ...good, steps: good.steps.slice(1) })).toEqual([P('rows-consistent')]);
    expect(named({ ...good, steps: undefined })).toEqual([P('rows-consistent')]);
    expect(named({ ...good, n: 11 })).toEqual([P('rows-consistent')]);
    expect(named({ ...good, sorted: [...good.sorted].reverse() })).toEqual(['sorted-is-ascending', 'agrees-with-reference-sort']);
  });

  it('the oracle refuses a reference case the prediction contradicts', () => {
    const c = cases.find((x) => x.id === 'reference-request')!;
    expect(oracle.caseError(c)).toBeNull();
    expect(oracle.caseError({ ...c, expect: { ...c.expect, shifts: 0 } })).toMatch(/shifts/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, gaps: [1] } })).toMatch(/gaps/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, sorted: [1] } })).toMatch(/reference sort/);
    expect(oracle.caseError({ ...c, input: { keys: [0.5] } })).toMatch(/no valid keys/);
    expect(oracle.matchesCase(c, { ...c.expect, writes: 0 })).toMatch(/writes/);
    expect(oracle.matchesCase(c, { ...c.expect, gaps: [1] })).toMatch(/gaps/);
    expect(oracle.matchesCase(oracle.contradict(c), c.expect)).toMatch(/sorted/);
  });

  // Planted mutations of run(): each must be named by the oracle. The exercises' own broken
  // variants come from the contract; the others are mutations a reader could plausibly make.
  const planted: { name: string; mutations: { find: string; replace: string }[]; input: unknown; violates: string[] }[] = [
    ...contract.declarations.pedagogy.exercises.filter((x) => x.mutations?.length)
      .map((x) => ({ name: `exercise ${x.id}`, mutations: x.mutations!, input: x.input, violates: x.violates! })),
    { name: 'the increments one too small', mutations: [{ find: 'let h = four + 3 * two + 1;', replace: 'let h = four + 3 * two;' }],
      input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }, violates: [P('gaps-are-sequence'), P('rows-consistent')] },
    { name: 'a comparison counted twice', mutations: [{ find: 'c += 1;\n                if !(v < u) {', replace: 'c += 2;\n                if !(v < u) {' }], input: { keys: [3, 1, 2] },
      violates: [P('comparisons-predicted'), P('rows-consistent')] },
    { name: 'the drop not counted as a write', mutations: [{ find: 'd += 1;', replace: 'd += 0;' }],
      input: { keys: [2, 1] }, violates: [P('writes-are-shifts-plus-moved'), P('rows-consistent')] },
    { name: 'the largest increment skipped', mutations: [{ find: 'if h >= n {\n            continue;', replace: 'if h >= n || h > 1 && h == gaps[0] {\n            continue;' }],
      input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }, violates: [P('rows-consistent')] },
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
