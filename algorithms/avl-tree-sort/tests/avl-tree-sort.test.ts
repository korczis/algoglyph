// AVL tree sort's package against oracles of its own: the reference cases (counts tallied apart
// from the script by a third AVL tree in Python), the independent contract oracle (a second AVL
// tree of linked nodes, the AVL height bound and the rows replayed), the closed form of sorted
// input, and planted mutations of the script that the oracle must name. The script is read from
// algorithm.rhai on every run, so a broken run() fails here.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { mostHeight, predict, replay } from '../../../src/contract/avl-tree-sort.mjs';
import { viewFor } from '../../../src/contract/views';
import { testClient } from '../../../test/support/lab';
import { ascending, ints, run } from '../../../test/support/package';

const DIR = resolve(__dirname, '..');
const text = (p: string) => readFileSync(resolve(DIR, p), 'utf8');
const source = () => text('algorithm.rhai');
const contract = JSON.parse(text('contract.json')) as Contract;
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: { keys: number[] }; expect: Record<string, unknown> }[];
const oracle = ORACLES['avl-tree-sort-reference'];
const PROPS = contract.registry.properties;
const lab = testClient();
const lg = (i: number) => Math.floor(Math.log2(i));

/** The script on disk (or a mutation of it) run in the lab runtime and judged by the oracle. */
const judged = (src: string, input: unknown) => evaluate(lab, contract, src, input);

describe('avl-tree-sort (algorithm.rhai)', () => {
  it('sorts, and on sorted input compares Σ(⌊lg m⌋ + 1) times over m = 1..n − 1', async () => {
    for (const n of [2, 8, 64, 200]) {
      const keys = Array.from({ length: n }, (_, i) => i);
      const r = await run('avl-tree-sort', { keys });
      expect(r.sorted).toEqual(keys);
      expect(r.comparisons).toBe(Array.from({ length: n - 1 }, (_, k) => lg(k + 1) + 1).reduce((a, b) => a + b, 0));
    }
    for (const keys of [ints(60, 100, 5), [3, 2, 1], ints(200, 7, 9)]) {
      expect((await run('avl-tree-sort', { keys })).sorted).toEqual(ascending(keys));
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
    for (const [n, max, seed] of [[512, 1000, 3], [256, 4, 7], [40, 40, 11], [2, 2, 1]]) {
      const keys = ints(n, max, seed).map((k) => k - Math.floor(max / 2));
      const e = await judged(source(), { keys });
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      const p = predict(keys);
      const o = e.output!;
      expect({ n: o.n, comparisons: o.comparisons, rotations: o.rotations, height: o.height, writes: o.writes, aux_writes: o.aux_writes }).toEqual(p);
    }
  });

  it('the oracle\'s helpers agree with direct counts', () => {
    // the fewest nodes of heights 0..6 are 0, 1, 2, 4, 7, 12, 20: the greatest height steps up there
    expect([0, 1, 2, 3, 4, 6, 7, 11, 12, 19, 20].map(mostHeight)).toEqual([0, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6]);
    // a double rotation counts two; the third key of [3, 1, 2] lands in the left child's right subtree
    expect(replay([3, 1, 2])).toEqual([
      { comparisons: 0, rotations: 0, height: 1 },
      { comparisons: 1, rotations: 0, height: 2 },
      { comparisons: 2, rotations: 2, height: 2 },
    ]);
    expect(replay([1, 2, 3])[2]).toEqual({ comparisons: 2, rotations: 1, height: 2 });
    expect(predict([7])).toEqual({ n: 1, comparisons: 0, rotations: 0, height: 0, writes: 0, aux_writes: 0 });
  });

  it('is stable: an equal key goes right and is walked after the one already placed', async () => {
    const e = await judged(source(), { keys: [2, 2, 1] });
    const rows = (e.output as { steps: Record<string, unknown>[] }).steps;
    expect(rows).toEqual([
      { step: 1, key: 2, comparisons: 0, rotations: 0, height: 1 },
      { step: 2, key: 2, comparisons: 1, rotations: 0, height: 2 },
      { step: 3, key: 1, comparisons: 1, rotations: 0, height: 2 },
    ]);
  });

  it('refuses what its precondition and its runtime limit refuse', async () => {
    const pre = (input: unknown) => preconditionFailures(contract.registry.validators, input).map((f) => f.validator);
    expect(pre({ keys: Array.from({ length: 513 }, (_, i) => i) })).toEqual(['avl-keys-are-integers-512']);
    expect(pre({ keys: [1, 2.5] })).toEqual(['avl-keys-are-integers-512']);
    expect(pre({ keys: 'abc' })).toEqual(['avl-keys-are-integers-512']);
    expect(pre({})).toEqual(['avl-keys-are-integers-512']);
    expect(pre({ keys: Array.from({ length: 512 }, (_, i) => -i) })).toEqual([]);
    expect((await judged(source(), { keys: [1, 2.5] })).status).toBe('precondition');
    await expect(run('avl-tree-sort', { keys: Array.from({ length: 513 }, (_, i) => i) })).rejects.toThrow();
  });

  it('the trace adapter refuses an untyped row instead of drawing it', () => {
    const row = { step: 1, key: 1, comparisons: 0, rotations: 0, height: 1 };
    expect(ADAPTERS['avl-insertion-rows'].frames([row])).toHaveLength(1);
    expect(() => ADAPTERS['avl-insertion-rows'].frames([{ ...row, height: '1' }])).toThrow(/height/);
    expect(() => ADAPTERS['avl-insertion-rows'].frames([{ ...row, rotations: 0.5 }])).toThrow(/rotations/);
    expect(() => ADAPTERS['avl-insertion-rows'].frames('steps')).toThrow(/not a list/);
  });

  it('the view draws each insertion and captions it in words', async () => {
    const input = { keys: [1, 2, 3] };
    const e = await judged(source(), input);
    const v = viewFor('avl-insertion-rows');
    const svg = v.svg(input, e.frames, 3);
    expect(svg.match(/data-insertion="/g)).toHaveLength(3);
    expect(svg.match(/fill-amber-500/g)).toHaveLength(1);
    expect(v.svg(input, e.frames, 0)).not.toContain('data-insertion=');
    expect(v.svg({}, [], 0)).toContain('<svg');
    expect(v.caption(e.frames, 1, 'step')).toBe('Insertion 1 of 3: key 1 after 0 comparisons, 0 rotations, tree height 1');
    expect(v.caption(e.frames, 3, 'step')).toBe('Insertion 3 of 3: key 3 after 2 comparisons, 1 rotation, tree height 2');
    expect(v.caption([], 0, 'step')).toBe('No insertion yet.');
    expect(v.caption(e.frames, 3, 'run')).toBe('3 insertions in the trace the script emitted.');
  });

  it('the oracle refuses doctored outputs, each by the property that was broken', async () => {
    const input = { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] };
    const good = (await judged(source(), input)).output as Record<string, any>;
    const named = (out: Record<string, unknown>) => oracle.judge(input, out, PROPS).violations.map((v) => v.property);
    expect(named(good)).toEqual([]);
    expect(named({ ...good, comparisons: good.comparisons - 1 })).toEqual(['avl-counts-replayed', 'avl-rows-consistent']);
    expect(named({ ...good, rotations: good.rotations + 1 })).toEqual(['avl-counts-replayed', 'avl-rows-consistent']);
    expect(named({ ...good, height: 7 })).toEqual(['avl-counts-replayed', 'avl-height-within-bound', 'avl-rows-consistent']);
    expect(named({ ...good, writes: 11 })).toEqual(['avl-writes-are-walk-and-nodes']);
    expect(named({ ...good, aux_writes: 13 })).toEqual(['avl-writes-are-walk-and-nodes']);
    const slow = good.steps.map((r: Record<string, unknown>, i: number) => (i === 1 ? { ...r, comparisons: 2 } : r));
    expect(named({ ...good, steps: slow })).toEqual(['avl-rows-consistent']);
    const rot = good.steps.map((r: Record<string, unknown>, i: number) => (i === 2 ? { ...r, rotations: 1 } : r));
    expect(named({ ...good, steps: rot })).toEqual(['avl-rows-consistent']);
    const key = good.steps.map((r: Record<string, unknown>, i: number) => (i === 3 ? { ...r, key: 0 } : r));
    expect(named({ ...good, steps: key })).toEqual(['avl-rows-consistent']);
    expect(named({ ...good, steps: good.steps.slice(1) })).toEqual(['avl-rows-consistent']);
    expect(named({ ...good, steps: undefined })).toEqual(['avl-rows-consistent']);
    expect(named({ ...good, n: 11 })).toEqual(['avl-rows-consistent']);
    expect(named({ ...good, sorted: [...good.sorted].reverse() })).toEqual(['sorted-is-ascending', 'agrees-with-reference-sort']);
  });

  it('the oracle refuses a reference case the prediction contradicts', () => {
    const c = cases.find((x) => x.id === 'reference-request')!;
    expect(oracle.caseError(c)).toBeNull();
    expect(oracle.caseError({ ...c, expect: { ...c.expect, rotations: 0 } })).toMatch(/rotations/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, sorted: [1] } })).toMatch(/reference sort/);
    expect(oracle.caseError({ ...c, input: { keys: [0.5] } })).toMatch(/no valid keys/);
    expect(oracle.matchesCase(c, { ...c.expect, height: 0 })).toMatch(/height/);
    expect(oracle.matchesCase(oracle.contradict(c), c.expect)).toMatch(/sorted/);
  });

  // Planted mutations of run(): each must be named by the oracle. The exercises' own broken
  // variants come from the contract; the others are mutations a reader could plausibly make.
  const planted: { name: string; mutations: { find: string; replace: string }[]; input: unknown; violates: string[] }[] = [
    ...contract.declarations.pedagogy.exercises.filter((x) => x.mutations?.length)
      .map((x) => ({ name: `exercise ${x.id}`, mutations: x.mutations!, input: x.input, violates: x.violates! })),
    { name: 'a comparison counted twice', mutations: [{ find: 'this.comparisons += 1;', replace: 'this.comparisons += 2;' }],
      input: { keys: [3, 1, 2] }, violates: ['avl-counts-replayed', 'avl-rows-consistent'] },
    { name: 'a node not counted as an auxiliary write', mutations: [{ find: 'aux_writes += 1;', replace: 'aux_writes += 0;' }],
      input: { keys: [2, 1] }, violates: ['avl-writes-are-walk-and-nodes'] },
    { name: 'the double rotation never taken on the left', mutations: [{ find: 'if this.height_of(this.left[l]) < this.height_of(this.right[l]) {', replace: 'if false {' }],
      input: { keys: [3, 1, 2] }, violates: ['avl-counts-replayed', 'avl-rows-consistent'] },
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
