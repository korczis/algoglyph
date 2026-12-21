// Stooge sort's package against oracles of its own: the platform's sort, the reference cases (the
// recurrences C(n) and D(n) computed from n alone and a reference stooge sort written as plain
// recursion, apart from the script), the independent contract oracle, the plate's own recurrence
// and planted mutations of the script that the oracle must name. The script is read from
// algorithm.rhai on every run, so a broken run() fails here.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { inversions, reference, stoogeCalls, stoogeDepth } from '../../../src/contract/stooge-sort.mjs';
import { view } from '../../../src/contract/views/stooge-swaps';
import { stoogeComparisons } from '../plate/stooge';
import { testClient } from '../../../test/support/lab';
import { ascending, ints, run } from '../../../test/support/package';

const DIR = resolve(__dirname, '..');
const text = (p: string) => readFileSync(resolve(DIR, p), 'utf8');
const source = () => text('algorithm.rhai');
const contract = JSON.parse(text('contract.json')) as Contract;
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: { keys: number[] }; expect: Record<string, unknown> }[];
const oracle = ORACLES['stooge-sort-reference'];
const PROPS = contract.registry.properties;
const lab = testClient();

/** The script on disk (or a mutation of it) run in the lab runtime and judged by the oracle. */
const judged = (src: string, input: unknown) => evaluate(lab, contract, src, input);

/** Inversions by brute force over every pair. */
const pairs = (a: number[]) => a.reduce((s, x, i) => s + a.slice(i + 1).filter((y) => y < x).length, 0);

describe('stooge-sort (algorithm.rhai)', () => {
  it('sorts as the platform sorts, with the plate\'s recurrence for its comparisons', async () => {
    for (const keys of [ints(32, 500, 11), ints(17, 3, 2), [7], []]) {
      const r = await run('stooge-sort', { keys });
      expect(r.sorted).toEqual(ascending(keys));
      expect(r.comparisons).toBe(stoogeComparisons(keys.length));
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
      expect(e.frames).toHaveLength(c.expect.swaps as number);
    });
  }

  it('reports what the reference stooge sort reports on seeded inputs, repeated keys included', async () => {
    for (const [n, max, seed] of [[32, 1000, 3], [31, 4, 7], [23, 23, 11], [2, 2, 1]]) {
      const keys = ints(n, max, seed).map((k) => k - Math.floor(max / 2));
      const e = await judged(source(), { keys });
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      const ref = reference(keys);
      const o = e.output!;
      expect({ c: o.comparisons, s: o.swaps, d: o.max_depth, steps: o.steps }).toEqual({ c: ref.comparisons, s: ref.swaps, d: ref.max_depth, steps: ref.rows });
      expect(inversions(keys)).toBe(pairs(keys));
    }
  });

  it('meets the recurrences: the comparisons and the depth depend on n alone', async () => {
    for (let n = 0; n <= 32; n++) expect(stoogeCalls(n)).toBe(stoogeComparisons(n));
    expect([2, 3, 10, 24, 32].map(stoogeCalls)).toEqual([1, 4, 364, 3280, 9841]);
    expect([0, 2, 3, 10, 24, 32].map(stoogeDepth)).toEqual([0, 0, 1, 5, 7, 8]);
    const up = await run('stooge-sort', { keys: Array.from({ length: 32 }, (_, i) => i) });
    const down = await run('stooge-sort', { keys: Array.from({ length: 32 }, (_, i) => 32 - i) });
    expect([up.comparisons, up.swaps, up.max_depth]).toEqual([9841, 0, 8]);
    expect(down.comparisons).toBe(9841);
    expect(down.swaps as number).toBeLessThanOrEqual(32 * 31 / 2);
  });

  it('refuses what its precondition and its runtime limit refuse', async () => {
    const pre = (input: unknown) => preconditionFailures(contract.registry.validators, input).map((f) => f.validator);
    expect(pre({ keys: Array.from({ length: 33 }, (_, i) => i) })).toEqual(['stooge-keys-integers-32']);
    expect(pre({ keys: [1, 2.5] })).toEqual(['stooge-keys-integers-32']);
    expect(pre({ keys: 'abc' })).toEqual(['stooge-keys-integers-32']);
    expect(pre({})).toEqual(['stooge-keys-integers-32']);
    expect(pre({ keys: Array.from({ length: 32 }, (_, i) => -i) })).toEqual([]);
    expect((await judged(source(), { keys: [1, 2.5] })).status).toBe('precondition');
    await expect(run('stooge-sort', { keys: Array.from({ length: 33 }, (_, i) => i) })).rejects.toThrow();
  });

  it('the trace adapter refuses an untyped row instead of drawing it', () => {
    const row = { call_no: 1, lo: 0, hi: 2, depth: 0, low: 1, high: 3 };
    expect(() => ADAPTERS['stooge-swaps'].frames([{ ...row, depth: '0' }])).toThrow(/depth/);
    expect(() => ADAPTERS['stooge-swaps'].frames('steps')).toThrow(/not a list/);
    expect(ADAPTERS['stooge-swaps'].frames([row])).toEqual([{ step: 1, ...row }]);
  });

  it('the contract view draws one row per shown swap and captions each step in words', async () => {
    const input = { keys: [2, 3, 1] };
    const frames = ADAPTERS['stooge-swaps'].frames((await run('stooge-sort', input)).steps);
    expect(frames).toHaveLength(2);
    const svg = view.svg(input, frames, 1);
    expect(svg.match(/data-swap="/g)).toHaveLength(1);
    expect(svg).toContain('aria-label="Stooge sort swaps"');
    expect(view.svg({}, [], 0)).not.toContain('data-swap');
    expect(view.caption(frames, 0, 'run')).toBe('2 swaps in the trace the script emitted.');
    expect(view.caption(frames, 1, 'step')).toBe('Swap 1 of 2: call 1 at depth 0 on 0..2 puts 1 before 2');
    expect(view.caption([], 0, 'step')).toBe('No swap yet.');
    expect(view.caption(frames.slice(0, 1), 1, 'run')).toBe('1 swap in the trace the script emitted.');
  });

  it('the oracle refuses doctored outputs, each by the property that was broken', async () => {
    const input = { keys: [9, 3, 7, 1, 8, 2, 6, 4, 5, 0] };
    const good = (await judged(source(), input)).output as Record<string, any>;
    const named = (out: Record<string, unknown>) => oracle.judge(input, out, PROPS).violations.map((v) => v.property);
    expect(named(good)).toEqual([]);
    expect(named({ ...good, comparisons: good.comparisons + 1 })).toEqual(['stooge-comparisons-recurrence']);
    expect(named({ ...good, n: 9 })).toEqual(['stooge-comparisons-recurrence']);
    expect(named({ ...good, max_depth: 4 })).toEqual(['stooge-depth-recurrence']);
    expect(named({ ...good, swaps: 99 })).toEqual(['stooge-swaps-remove-inversions', 'stooge-swap-rows-replay']);
    expect(named({ ...good, writes: good.writes + 2 })).toEqual(['stooge-swap-rows-replay']);
    const flipped = good.steps.map((r: Record<string, number>, i: number) => (i === 0 ? { ...r, low: r.high, high: r.low } : r));
    expect(named({ ...good, steps: flipped })).toEqual(['stooge-swaps-remove-inversions', 'stooge-swap-rows-replay']);
    const moved = good.steps.map((r: Record<string, number>, i: number) => (i === 3 ? { ...r, call_no: r.call_no + 1 } : r));
    expect(named({ ...good, steps: moved })).toEqual(['stooge-swap-rows-replay']);
    const untyped = good.steps.map((r: Record<string, number>, i: number) => (i === 1 ? { ...r, lo: 'x' } : r));
    expect(named({ ...good, steps: untyped })).toEqual(['stooge-swap-rows-replay']);
    expect(named({ ...good, steps: good.steps.slice(1), swaps: good.swaps - 1, writes: good.writes - 2 })).toEqual(['stooge-swap-rows-replay']);
    expect(named({ ...good, steps: undefined })).toEqual(['stooge-swaps-remove-inversions', 'stooge-swap-rows-replay']);
    expect(named({ ...good, sorted: [...good.sorted].reverse() })).toEqual(expect.arrayContaining(['sorted-is-ascending', 'agrees-with-reference-sort']));
  });

  it('the oracle refuses a case its references contradict, and a run that differs from a case', () => {
    const c = cases.find((x) => x.id === 'reference-request')!;
    expect(oracle.caseError(c)).toBeNull();
    expect(oracle.caseError(oracle.contradict(c))).toMatch(/expects sorted/);
    expect(oracle.caseError({ ...c, input: { keys: [1.5] } })).toMatch(/no valid keys/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, comparisons: 1 } })).toMatch(/recurrence gives 364/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, max_depth: 1 } })).toMatch(/recurrence gives 5/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, swaps: 13 } })).toMatch(/reference stooge sort makes 14/);
    const out = { ...c.expect };
    expect(oracle.matchesCase(c, out)).toBeNull();
    expect(oracle.matchesCase(c, { ...out, sorted: [] })).toMatch(/sorted/);
    expect(oracle.matchesCase(c, { ...out, swaps: 0 })).toMatch(/swaps/);
  });

  // Planted mutations of run(): each must be named by the oracle. The exercises' own broken
  // variants come from the contract; the others are mutations a reader could plausibly make.
  const planted: { name: string; mutations: { find: string; replace: string }[]; input: unknown; violates: string[] }[] = [
    ...contract.declarations.pedagogy.exercises.filter((x) => x.mutations?.length)
      .map((x) => ({ name: `exercise ${x.id}`, mutations: x.mutations!, input: x.input, violates: x.violates! })),
    { name: 'the walk edit', mutations: [contract.declarations.contract.walk!.edit], input: { keys: [2, 3, 1] },
      violates: [contract.declarations.contract.walk!.editViolates, 'sorted-is-ascending'] },
    { name: 'the second call skipped', mutations: [{ find: '            stack.push([lo + third, hi, d + 1]);\n', replace: '' }], input: { keys: [3, 2, 1, 0] },
      violates: ['stooge-comparisons-recurrence', 'sorted-is-ascending'] },
    { name: 'the depth not counted', mutations: [{ find: 'max_depth = d;', replace: 'max_depth = 0;' }], input: { keys: [3, 2, 1] },
      violates: ['stooge-depth-recurrence'] },
    { name: 'a swap left out of the trace', mutations: [{ find: 'steps.push(row);', replace: 'if lo > 0 { steps.push(row); }' }], input: { keys: [2, 1] },
      violates: ['stooge-swap-rows-replay'] },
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
