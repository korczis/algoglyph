// Counting sort's package against oracles of its own: the platform's sort and a tally, the
// reference cases (a tally, its prefix sums and the slots of a stable comparison sort, apart from
// the script), the independent contract oracle, the closed form of its work, and planted mutations
// of the script that the oracle must name. The script is read from algorithm.rhai on every run, so
// a broken run() fails here.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { prefix, stableSlots, tally } from '../../../src/contract/counting-sort.mjs';
import { view } from '../../../src/contract/views/counting-sort-placements';
import { testClient } from '../../../test/support/lab';
import { ascending, ints, run } from '../../../test/support/package';

const DIR = resolve(__dirname, '..');
const text = (p: string) => readFileSync(resolve(DIR, p), 'utf8');
const source = () => text('algorithm.rhai');
const contract = JSON.parse(text('contract.json')) as Contract;
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: { range: number; keys: number[] }; expect: Record<string, unknown> }[];
const oracle = ORACLES['counting-sort-reference'];
const PROPS = contract.registry.properties;
const lab = testClient();

/** The script on disk (or a mutation of it) run in the lab runtime and judged by the oracle. */
const judged = (src: string, input: unknown) => evaluate(lab, contract, src, input);

describe('counting-sort (algorithm.rhai)', () => {
  it('sorts by counting, with the occurrences of every key and no comparison', async () => {
    const keys = ints(200, 12, 9);
    const r = await run('counting-sort', { keys, range: 12 });
    expect(r.sorted).toEqual(ascending(keys));
    expect(r.counts).toEqual(Array.from({ length: 12 }, (_, v) => keys.filter((k) => k === v).length));
    expect(r.comparisons).toBe(0);
  });

  it('refuses a key outside its range', async () => {
    await expect(run('counting-sort', { keys: [0, 5], range: 3 })).rejects.toThrow();
  });

  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the reference answer and the oracle holds`, async () => {
      const e = await judged(source(), c.input);
      expect(e.status, e.message ?? '').toBe('ok');
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      expect(e.ownCheck).toBe(true);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.keys.length);
    });
  }

  it('reports what the tally, its prefix sums and a stable sort predict on seeded inputs', async () => {
    for (const [n, range, seed] of [[4096, 1024, 3], [300, 2, 7], [97, 97, 11], [1, 1, 1]]) {
      const keys = ints(n, range, seed);
      const e = await judged(source(), { range, keys });
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      const o = e.output!;
      expect(o.counts).toEqual(tally(keys, range));
      expect(o.starts).toEqual(prefix(tally(keys, range)));
      expect((o.placed as { to: number }[]).map((p) => p.to)).toEqual(stableSlots(keys));
      expect([o.comparisons, o.aux_writes, o.array_writes]).toEqual([0, n, n]);
    }
  });

  it('refuses what its precondition and its runtime limits refuse', async () => {
    const pre = (input: unknown) => preconditionFailures(contract.registry.validators, input).map((f) => f.validator);
    const id = ['counting-sort-keys-in-range'];
    expect(pre({ range: 0, keys: [] })).toEqual(id);
    expect(pre({ range: 1025, keys: [] })).toEqual(id);
    expect(pre({ range: 2.5, keys: [] })).toEqual(id);
    expect(pre({ keys: [0] })).toEqual(id);
    expect(pre({ range: 4, keys: 'abc' })).toEqual(id);
    expect(pre({ range: 4, keys: Array(4097).fill(0) })).toEqual(id);
    expect(pre({ range: 4, keys: [0, 4] })).toEqual(id);
    expect(pre({ range: 4, keys: [0, -1] })).toEqual(id);
    expect(pre({ range: 4, keys: [0, 1.5] })).toEqual(id);
    expect(pre({ range: 1024, keys: Array(4096).fill(1023) })).toEqual([]);
    expect((await judged(source(), { range: 3, keys: [0, 5] })).status).toBe('precondition');
    await expect(run('counting-sort', { range: 0, keys: [] })).rejects.toThrow();
    await expect(run('counting-sort', { range: 4, keys: Array(4097).fill(0) })).rejects.toThrow();
  });

  it('the trace adapter refuses an untyped row instead of drawing it', () => {
    expect(() => ADAPTERS['counting-sort-placements'].frames([{ from: 0, key: 2, to: '1' }])).toThrow(/to/);
    expect(() => ADAPTERS['counting-sort-placements'].frames('placed')).toThrow(/not a list/);
    expect(ADAPTERS['counting-sort-placements'].frames([{ from: 0, key: 2, to: 1 }])).toEqual([{ step: 1, from: 0, key: 2, to: 1 }]);
  });

  it('the contract view draws one row per shown placement and captions each step in words', async () => {
    const input = { range: 3, keys: [2, 0, 2, 1] };
    const frames = ADAPTERS['counting-sort-placements'].frames((await run('counting-sort', input)).placed);
    const svg = view.svg(input, frames, 3);
    expect(svg.match(/data-placement="/g)).toHaveLength(3);
    expect(svg).toContain('aria-label="Key-indexed counting placements"');
    expect(view.svg({}, [], 0)).not.toContain('data-placement');
    expect(view.caption(frames, 0, 'run')).toBe('4 placements in the trace the script emitted.');
    expect(view.caption(frames, 1, 'step')).toBe('Placement 1 of 4: key 2 from position 0 written to slot 2 of the auxiliary row');
    expect(view.caption([], 0, 'step')).toBe('No placement yet.');
    expect(view.caption(frames.slice(0, 1), 1, 'run')).toBe('1 placement in the trace the script emitted.');
  });

  it('the oracle refuses doctored outputs, each by the property that was broken', async () => {
    const input = { range: 6, keys: [3, 0, 4, 1, 5, 2, 0, 5, 3, 2, 4, 1, 3, 3] };
    const good = (await judged(source(), input)).output as Record<string, any>;
    const named = (out: Record<string, unknown>) => oracle.judge(input, out, PROPS).violations.map((v) => v.property);
    expect(named(good)).toEqual([]);
    expect(named({ ...good, counts: [...good.counts.slice(1), 0] })).toEqual(['counting-sort-counts-tally']);
    expect(named({ ...good, counts: good.counts.slice(1) })).toEqual(['counting-sort-counts-tally']);
    expect(named({ ...good, starts: good.starts.map((s: number) => s + 1) })).toEqual(['counting-sort-starts-prefix-sums']);
    expect(named({ ...good, starts: undefined })).toEqual(['counting-sort-starts-prefix-sums']);
    const row = (i: number, patch: Record<string, unknown>) => good.placed.map((p: Record<string, number>, k: number) => (k === i ? { ...p, ...patch } : p));
    expect(named({ ...good, placed: row(2, { to: good.placed[2].to + 1 }) })).toEqual(['counting-sort-placements-stable']);
    expect(named({ ...good, placed: row(2, { from: 5 }) })).toEqual(['counting-sort-placements-stable']);
    expect(named({ ...good, placed: row(2, { key: 0 }) })).toEqual(['counting-sort-placements-stable']);
    expect(named({ ...good, placed: row(2, { key: '4' }) })).toEqual(['counting-sort-placements-stable']);
    expect(named({ ...good, placed: good.placed.slice(1) })).toEqual(['counting-sort-placements-stable']);
    expect(named({ ...good, placed: undefined })).toEqual(['counting-sort-placements-stable']);
    expect(named({ ...good, comparisons: 1 })).toEqual(['counting-sort-work-closed-form']);
    expect(named({ ...good, aux_writes: 20 })).toEqual(['counting-sort-work-closed-form']);
    expect(named({ ...good, array_writes: 13 })).toEqual(['counting-sort-work-closed-form']);
    expect(named({ ...good, n: 3 })).toEqual(['counting-sort-work-closed-form']);
    const swapped = [...good.sorted];
    [swapped[0], swapped[13]] = [swapped[13], swapped[0]];
    expect(named({ ...good, sorted: swapped })).toEqual(['sorted-is-ascending', 'agrees-with-reference-sort', 'counting-sort-placements-stable']);
  });

  it('the oracle refuses a case its reference contradicts, and a run that differs from a case', () => {
    const c = cases.find((x) => x.id === 'reference-request')!;
    expect(oracle.caseError(c)).toBeNull();
    expect(oracle.caseError(oracle.contradict(c))).toMatch(/expects sorted/);
    expect(oracle.caseError({ ...c, input: { range: 2, keys: [3] } })).toMatch(/no valid range/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, counts: [1] } })).toMatch(/a tally gives/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, starts: [1] } })).toMatch(/prefix sums/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, slots: [1] } })).toMatch(/stable sort gives/);
    expect(oracle.caseError({ ...c, expect: { sorted: c.expect.sorted } })).toBeNull();
    const out = { ...c.expect, placed: (c.expect.slots as number[]).map((to) => ({ to })) };
    expect(oracle.matchesCase(c, out)).toBeNull();
    expect(oracle.matchesCase(c, { ...out, sorted: [] })).toMatch(/sorted/);
    expect(oracle.matchesCase(c, { ...out, counts: [] })).toMatch(/counts/);
    expect(oracle.matchesCase(c, { ...out, starts: [] })).toMatch(/starts/);
    expect(oracle.matchesCase(c, { ...out, placed: [] })).toMatch(/slots/);
    expect(oracle.matchesCase(c, { ...out, placed: undefined })).toMatch(/slots/);
    expect(oracle.matchesCase({ ...c, expect: { sorted: c.expect.sorted } }, { sorted: c.expect.sorted })).toBeNull();
  });

  // Planted mutations of run(): each must be named by the oracle. The exercises' own broken
  // variants come from the contract; the others are mutations a reader could plausibly make.
  const planted: { name: string; mutations: { find: string; replace: string }[]; input: unknown; violates: string[] }[] = [
    ...contract.declarations.pedagogy.exercises.filter((x) => x.mutations?.length)
      .map((x) => ({ name: `exercise ${x.id}`, mutations: x.mutations!, input: x.input, violates: x.violates! })),
    { name: 'the walk edit', mutations: [contract.declarations.contract.walk!.edit], input: cases[2].input,
      violates: [contract.declarations.contract.walk!.editViolates] },
    { name: 'the copy back reversed', mutations: [{ find: 'a[i] = aux[i];', replace: 'a[i] = aux[n - 1 - i];' }], input: { range: 4, keys: [3, 1, 2] },
      violates: ['sorted-is-ascending', 'agrees-with-reference-sort', 'counting-sort-placements-stable'] },
    { name: 'the counts reported before the first key', mutations: [{ find: 'let counts = count.extract(1, r);', replace: 'let counts = count.extract(0, r);' }],
      input: { range: 3, keys: [0, 2, 2] }, violates: ['counting-sort-counts-tally'] },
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
