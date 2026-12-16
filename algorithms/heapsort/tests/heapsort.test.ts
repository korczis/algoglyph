// Heapsort's package against oracles of its own: the platform's sort and the heap property, the
// reference cases (a reference heapsort with 0-based indices and a recursive sift, apart from the
// script), the independent contract oracle, the documented closed forms and bounds, and planted
// mutations of the script that the oracle must name. The script is read from algorithm.rhai on
// every run, so a broken run() fails here.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { buildBound, floorLg, reference, worstComparisons } from '../../../src/contract/heapsort.mjs';
import { view } from '../../../src/contract/views/heap-removals';
import { testClient } from '../../../test/support/lab';
import { ascending, ints, run } from '../../../test/support/package';

const DIR = resolve(__dirname, '..');
const text = (p: string) => readFileSync(resolve(DIR, p), 'utf8');
const source = () => text('algorithm.rhai');
const contract = JSON.parse(text('contract.json')) as Contract;
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: { keys: number[] }; expect: Record<string, unknown> }[];
const oracle = ORACLES['heapsort-reference'];
const PROPS = contract.registry.properties;
const lab = testClient();

/** The script on disk (or a mutation of it) run in the lab runtime and judged by the oracle. */
const judged = (src: string, input: unknown) => evaluate(lab, contract, src, input);

describe('heapsort (algorithm.rhai)', () => {
  it('sorts as the platform sorts, and builds a max-heap first', async () => {
    for (const keys of [ints(80, 500, 11), ints(33, 3, 2), [7]]) {
      const r = await run('heapsort', { keys });
      expect(r.sorted).toEqual(ascending(keys));
      const heap = r.heap as number[];
      expect(ascending(heap)).toEqual(ascending(keys));
      for (let i = 1; i < heap.length; i++) expect(heap[(i - 1) >> 1]).toBeGreaterThanOrEqual(heap[i]);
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

  it('reports what the reference heapsort reports on seeded inputs, repeated keys included', async () => {
    for (const [n, max, seed] of [[512, 1000, 3], [300, 4, 7], [97, 97, 11], [2, 2, 1]]) {
      const keys = ints(n, max, seed).map((k) => k - Math.floor(max / 2));
      const e = await judged(source(), { keys });
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      const ref = reference(keys);
      const o = e.output!;
      expect({ c: o.comparisons, x: o.exchanges, bc: o.build_comparisons, bx: o.build_exchanges, heap: o.heap, steps: o.steps })
        .toEqual({ c: ref.comparisons, x: ref.exchanges, bc: ref.build_comparisons, bx: ref.build_exchanges, heap: ref.heap, steps: ref.rows });
    }
  });

  it('meets the documented closed forms: reversed is a heap, equal keys cost 3n − 6, the bounds hold', async () => {
    for (const n of [3, 12, 100, 512]) {
      const rev = (await run('heapsort', { keys: Array.from({ length: n }, (_, i) => n - i) }));
      expect([rev.build_comparisons, rev.build_exchanges]).toEqual([n - 1, 0]);
      const eq = await run('heapsort', { keys: Array(n).fill(4) });
      expect([eq.comparisons, eq.writes]).toEqual([3 * n - 6, 2 * (n - 1)]);
    }
    expect([1, 2, 3, 8, 512].map(floorLg)).toEqual([0, 1, 1, 3, 9]);
    expect(worstComparisons(512)).toBe(9216);
    expect([2, 3, 4, 5, 6, 7, 8].map(buildBound)).toEqual([1, 2, 4, 6, 7, 8, 11]);
  });

  it('refuses what its precondition and its runtime limit refuse', async () => {
    const pre = (input: unknown) => preconditionFailures(contract.registry.validators, input).map((f) => f.validator);
    expect(pre({ keys: Array.from({ length: 513 }, (_, i) => i) })).toEqual(['heapsort-keys-integers-512']);
    expect(pre({ keys: [1, 2.5] })).toEqual(['heapsort-keys-integers-512']);
    expect(pre({ keys: 'abc' })).toEqual(['heapsort-keys-integers-512']);
    expect(pre({})).toEqual(['heapsort-keys-integers-512']);
    expect(pre({ keys: Array.from({ length: 512 }, (_, i) => -i) })).toEqual([]);
    expect((await judged(source(), { keys: [1, 2.5] })).status).toBe('precondition');
    await expect(run('heapsort', { keys: Array.from({ length: 513 }, (_, i) => i) })).rejects.toThrow();
  });

  it('the trace adapter refuses an untyped row instead of drawing it', () => {
    expect(() => ADAPTERS['heap-removals'].frames([{ removed: 9, heap_size: '3', comparisons: 2, exchanges: 1 }])).toThrow(/heap_size/);
    expect(() => ADAPTERS['heap-removals'].frames('steps')).toThrow(/not a list/);
    expect(ADAPTERS['heap-removals'].frames([{ removed: 9, heap_size: 3, comparisons: 2, exchanges: 1 }]))
      .toEqual([{ step: 1, removed: 9, heap_size: 3, comparisons: 2, exchanges: 1 }]);
  });

  it('the contract view draws one row per shown removal and captions each step in words', async () => {
    const input = { keys: [9, 4, 7, 1] };
    const frames = ADAPTERS['heap-removals'].frames((await run('heapsort', input)).steps);
    const svg = view.svg(input, frames, 2);
    expect(svg.match(/data-removal="/g)).toHaveLength(2);
    expect(svg).toContain('aria-label="Heapsort removals"');
    expect(view.svg({}, [], 0)).not.toContain('data-removal');
    expect(view.caption(frames, 0, 'run')).toBe('3 removals in the trace the script emitted.');
    expect(view.caption(frames, 1, 'step')).toMatch(/^Removal 1 of 3: maximum 9 placed at slot 3, 3 keys left in the heap/);
    expect(view.caption([], 0, 'step')).toBe('No removal yet.');
    expect(view.caption(frames.slice(0, 1), 1, 'run')).toBe('1 removal in the trace the script emitted.');
  });

  it('the oracle refuses doctored outputs, each by the property that was broken', async () => {
    const input = { keys: [19, 7, 42, 3, 25, 11, 36, 8, 30, 14, 2, 27] };
    const good = (await judged(source(), input)).output as Record<string, any>;
    const named = (out: Record<string, unknown>) => oracle.judge(input, out, PROPS).violations.map((v) => v.property);
    expect(named(good)).toEqual([]);
    expect(named({ ...good, comparisons: good.comparisons + 1 })).toEqual(['heap-removals-replay', 'heap-work-matches-reference']);
    expect(named({ ...good, comparisons: 9999 })).toEqual(expect.arrayContaining(['heap-within-bounds']));
    expect(named({ ...good, writes: good.writes + 2 })).toEqual(['heap-writes-twice-exchanges']);
    expect(named({ ...good, heap: [...good.heap].reverse() })).toEqual(['heap-is-max-heap']);
    expect(named({ ...good, heap: [...good.heap.slice(1), 99] })).toEqual(['heap-is-max-heap']);
    const rows = good.steps.map((r: Record<string, number>, i: number) => (i === 2 ? { ...r, removed: r.removed - 1 } : r));
    expect(named({ ...good, steps: rows })).toEqual(['heap-removals-replay']);
    const size = good.steps.map((r: Record<string, number>, i: number) => (i === 0 ? { ...r, heap_size: 3 } : r));
    expect(named({ ...good, steps: size })).toEqual(['heap-removals-replay']);
    const free = good.steps.map((r: Record<string, number>, i: number) => (i === 0 ? { ...r, exchanges: 0 } : r));
    expect(named({ ...good, steps: free })).toEqual(['heap-removals-replay']);
    const many = good.steps.map((r: Record<string, number>, i: number) => (i === 10 ? { ...r, comparisons: 5 } : r));
    expect(named({ ...good, steps: many })).toEqual(['heap-removals-replay']);
    expect(named({ ...good, steps: good.steps.slice(1) })).toEqual(['heap-removals-replay']);
    expect(named({ ...good, steps: undefined })).toEqual(['heap-removals-replay']);
    expect(named({ ...good, n: 3 })).toEqual(['heap-removals-replay']);
    expect(named({ ...good, build_comparisons: 'x' })).toEqual(expect.arrayContaining(['heap-removals-replay', 'heap-within-bounds']));
    expect(named({ ...good, exchanges: good.exchanges + 1, writes: good.writes + 2 })).toEqual(['heap-removals-replay', 'heap-work-matches-reference']);
    expect(named({ ...good, sorted: [...good.sorted].reverse() })).toEqual(expect.arrayContaining(['sorted-is-ascending', 'agrees-with-reference-sort']));
  });

  it('the oracle refuses a case its reference contradicts, and a run that differs from a case', () => {
    const c = cases.find((x) => x.id === 'reference-request')!;
    expect(oracle.caseError(c)).toBeNull();
    expect(oracle.caseError(oracle.contradict(c))).toMatch(/expects sorted/);
    expect(oracle.caseError({ ...c, input: { keys: [1.5] } })).toMatch(/no valid keys/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, comparisons: 1 } })).toMatch(/reference heapsort makes 48/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, heap: [1] } })).toMatch(/expects heap/);
    const out = { ...c.expect };
    expect(oracle.matchesCase(c, out)).toBeNull();
    expect(oracle.matchesCase(c, { ...out, sorted: [] })).toMatch(/sorted/);
    expect(oracle.matchesCase(c, { ...out, heap: [] })).toMatch(/heap/);
    expect(oracle.matchesCase(c, { ...out, exchanges: 0 })).toMatch(/exchanges/);
  });

  // Planted mutations of run(): each must be named by the oracle. The exercises' own broken
  // variants come from the contract; the others are mutations a reader could plausibly make.
  const planted: { name: string; mutations: { find: string; replace: string }[]; input: unknown; violates: string[] }[] = [
    ...contract.declarations.pedagogy.exercises.filter((x) => x.mutations?.length)
      .map((x) => ({ name: `exercise ${x.id}`, mutations: x.mutations!, input: x.input, violates: x.violates! })),
    { name: 'the walk edit', mutations: [contract.declarations.contract.walk!.edit], input: cases[0].input.keys.length ? cases[0].input : { keys: [3, 1, 4, 1, 5, 9, 2, 6] },
      violates: [contract.declarations.contract.walk!.editViolates] },
    { name: 'a comparison counted twice', mutations: [{ find: '        c += 1;\n        if !(this', replace: '        c += 2;\n        if !(this' }], input: { keys: [3, 1, 2] },
      violates: ['heap-work-matches-reference'] },
    { name: 'the construction starts one parent too low', mutations: [{ find: 'let k = n / 2;', replace: 'let k = n / 2 - 1;' }], input: { keys: [1, 2, 3] },
      violates: ['heap-is-max-heap'] },
    { name: 'the last removal skipped', mutations: [{ find: 'while m > 1 {', replace: 'while m > 2 {' }], input: { keys: [2, 3, 1] },
      violates: ['heap-removals-replay'] },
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
