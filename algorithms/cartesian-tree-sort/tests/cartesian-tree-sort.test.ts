// Cartesian tree sort's package against oracles of its own: the reference cases (counts tallied
// apart from the script in Python, the tree from nearest smaller values), the independent contract
// oracle (the tree by recursive splits, the stack's comparisons in closed form, the queue held to
// the tree, a second heap and the rows replayed), the documented closed forms on a path, and
// planted mutations of the script that the oracle must name. The script is read from algorithm.rhai
// on every run, so a broken run() fails here.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { buildComparisons, cartesianTree, heapReplay, predict } from '../../../src/contract/cartesian-tree-sort.mjs';
import { viewFor } from '../../../src/contract/views';
import { testClient } from '../../../test/support/lab';
import { ascending, ints, run } from '../../../test/support/package';

const DIR = resolve(__dirname, '..');
const text = (p: string) => readFileSync(resolve(DIR, p), 'utf8');
const source = () => text('algorithm.rhai');
const contract = JSON.parse(text('contract.json')) as Contract;
const cases = JSON.parse(text('cases.json')).cases as { id: string; input: { keys: number[] }; expect: Record<string, unknown> }[];
const oracle = ORACLES['cartesian-tree-sort-reference'];
const PROPS = contract.registry.properties;
const lab = testClient();

/** The script on disk (or a mutation of it) run in the lab runtime and judged by the oracle. */
const judged = (src: string, input: unknown) => evaluate(lab, contract, src, input);

describe('cartesian-tree-sort (algorithm.rhai)', () => {
  it('sorts, and on a path (sorted, reversed, all equal) makes n − 1 comparisons and 2n − 1 auxiliary writes', async () => {
    for (const n of [2, 8, 100]) {
      for (const keys of [Array.from({ length: n }, (_, i) => i), Array.from({ length: n }, (_, i) => n - i), new Array(n).fill(3)]) {
        const r = await run('cartesian-tree-sort', { keys });
        expect(r.sorted).toEqual(ascending(keys));
        expect(r.comparisons).toBe(n - 1);
        expect(r.aux_writes).toBe(2 * n - 1);
        expect(r.widest_queue).toBe(1);
      }
    }
    for (const keys of [ints(60, 100, 5), ints(200, 7, 9)]) {
      expect((await run('cartesian-tree-sort', { keys })).sorted).toEqual(ascending(keys));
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
      expect({ n: o.n, comparisons: o.comparisons, widest_queue: o.widest_queue, writes: o.writes, aux_writes: o.aux_writes }).toEqual(p);
    }
  });

  it('the oracle\'s helpers agree with direct counts', () => {
    // the first of the equal smallest keys is the root; a later equal key hangs below it on the right
    expect(cartesianTree([3, 1, 3, 1])).toEqual({ root: 1, parent: [1, -1, 3, 1], children: [[], [0, 3], [], [2]] });
    // the stack's comparisons, counted by running a stack, equal the closed form
    for (const keys of [ints(80, 10, 2), ints(80, 1000, 3), [5, 4, 3, 3, 4, 5], [1]]) {
      const st: number[] = [];
      let c = 0;
      for (let i = 0; i < keys.length; i++) {
        while (st.length) { c++; if (keys[st[st.length - 1]] > keys[i]) st.pop(); else break; }
        st.push(i);
      }
      expect(buildComparisons(keys)).toBe(keys.length < 2 ? 0 : c);
    }
    expect(heapReplay([7])).toEqual({ rows: [], aux: 0 });
    expect(predict([])).toEqual({ n: 0, comparisons: 0, widest_queue: 0, writes: 0, aux_writes: 0 });
  });

  it('writes the root first and then the smallest queued node', async () => {
    const e = await judged(source(), { keys: [2, 3, 1] });
    const rows = (e.output as { steps: Record<string, unknown>[] }).steps;
    expect(rows).toEqual([
      { step: 1, node: 2, key: 1, queue: 1, comparisons: 0 },
      { step: 2, node: 0, key: 2, queue: 1, comparisons: 0 },
      { step: 3, node: 1, key: 3, queue: 0, comparisons: 0 },
    ]);
  });

  it('refuses what its precondition and its runtime limit refuse', async () => {
    const pre = (input: unknown) => preconditionFailures(contract.registry.validators, input).map((f) => f.validator);
    expect(pre({ keys: Array.from({ length: 513 }, (_, i) => i) })).toEqual(['cartesian-keys-are-integers-512']);
    expect(pre({ keys: [1, 2.5] })).toEqual(['cartesian-keys-are-integers-512']);
    expect(pre({ keys: 'abc' })).toEqual(['cartesian-keys-are-integers-512']);
    expect(pre({})).toEqual(['cartesian-keys-are-integers-512']);
    expect(pre({ keys: Array.from({ length: 512 }, (_, i) => -i) })).toEqual([]);
    expect((await judged(source(), { keys: [1, 2.5] })).status).toBe('precondition');
    await expect(run('cartesian-tree-sort', { keys: Array.from({ length: 513 }, (_, i) => i) })).rejects.toThrow();
  });

  it('the trace adapter refuses an untyped row instead of drawing it', () => {
    const row = { step: 1, node: 0, key: 1, queue: 1, comparisons: 0 };
    expect(ADAPTERS['cartesian-output-rows'].frames([row])).toHaveLength(1);
    expect(() => ADAPTERS['cartesian-output-rows'].frames([{ ...row, queue: '1' }])).toThrow(/queue/);
    expect(() => ADAPTERS['cartesian-output-rows'].frames([{ ...row, node: 0.5 }])).toThrow(/node/);
    expect(() => ADAPTERS['cartesian-output-rows'].frames('steps')).toThrow(/not a list/);
  });

  it('the view draws each output step and captions it in words', async () => {
    const input = { keys: [3, 1, 2] };
    const e = await judged(source(), input);
    const v = viewFor('cartesian-output-rows');
    const svg = v.svg(input, e.frames, 3);
    expect(svg.match(/data-output="/g)).toHaveLength(3);
    expect(svg).toContain('fill-amber-400');
    expect(svg).toContain('class="fill-gray"');
    expect(v.svg(input, e.frames, 0)).not.toContain('data-output=');
    expect(v.svg({}, [], 0)).toContain('<svg');
    expect(v.caption(e.frames, 1, 'step')).toBe('Output 1 of 3: key 1 from position 1, 1 heap comparison, 2 nodes left in the queue');
    expect(v.caption(e.frames, 3, 'step')).toBe('Output 3 of 3: key 3 from position 0, 0 heap comparisons, 0 nodes left in the queue');
    expect(v.caption([], 0, 'step')).toBe('No key written yet.');
    expect(v.caption(e.frames, 3, 'run')).toBe('3 keys written in the trace the script emitted.');
  });

  it('the oracle refuses doctored outputs, each by the property that was broken', async () => {
    const input = { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] };
    const good = (await judged(source(), input)).output as Record<string, any>;
    const named = (out: Record<string, unknown>) => oracle.judge(input, out, PROPS).violations.map((v) => v.property);
    expect(named(good)).toEqual([]);
    expect(named({ ...good, comparisons: good.comparisons - 1 })).toEqual(['cartesian-build-comparisons-closed-form']);
    expect(named({ ...good, widest_queue: good.widest_queue + 1 })).toEqual(['cartesian-queue-follows-tree']);
    expect(named({ ...good, aux_writes: good.aux_writes + 1 })).toEqual(['cartesian-heap-replayed']);
    expect(named({ ...good, writes: 11 })).toEqual(['cartesian-writes-are-output']);
    const heap = good.steps.map((r: Record<string, unknown>, i: number) => (i === 2 ? { ...r, comparisons: (r.comparisons as number) + 1 } : r));
    expect(named({ ...good, steps: heap })).toEqual(['cartesian-build-comparisons-closed-form', 'cartesian-heap-replayed']);
    const queue = good.steps.map((r: Record<string, unknown>, i: number) => (i === 1 ? { ...r, queue: (r.queue as number) + 1 } : r));
    expect(named({ ...good, steps: queue })).toEqual(['cartesian-queue-follows-tree']);
    const swapped = [...good.steps];
    [swapped[1], swapped[2]] = [{ ...swapped[2], step: 2 }, { ...swapped[1], step: 3 }];
    expect(named({ ...good, steps: swapped })).toEqual(expect.arrayContaining(['cartesian-queue-follows-tree']));
    const key = good.steps.map((r: Record<string, unknown>, i: number) => (i === 3 ? { ...r, key: 0 } : r));
    expect(named({ ...good, steps: key })).toEqual(['cartesian-rows-consistent']);
    expect(named({ ...good, steps: good.steps.slice(0, -1) })).toEqual(expect.arrayContaining(['cartesian-rows-consistent']));
    expect(named({ ...good, steps: undefined })).toEqual(['cartesian-build-comparisons-closed-form', 'cartesian-queue-follows-tree', 'cartesian-heap-replayed', 'cartesian-rows-consistent']);
    expect(named({ ...good, n: 11 })).toEqual(['cartesian-rows-consistent']);
    expect(named({ ...good, sorted: [...good.sorted].reverse() })).toEqual(['sorted-is-ascending', 'agrees-with-reference-sort']);
    // below two keys no queue is used
    expect(oracle.judge({ keys: [4] }, { n: 1, sorted: [4], comparisons: 0, widest_queue: 1, writes: 0, aux_writes: 0, steps: [] }, PROPS).violations.map((v) => v.property)).toEqual(['cartesian-queue-follows-tree']);
  });

  it('the oracle refuses a reference case the prediction contradicts', () => {
    const c = cases.find((x) => x.id === 'reference-request')!;
    expect(oracle.caseError(c)).toBeNull();
    expect(oracle.caseError({ ...c, expect: { ...c.expect, widest_queue: 1 } })).toMatch(/widest_queue/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, sorted: [1] } })).toMatch(/reference sort/);
    expect(oracle.caseError({ ...c, input: { keys: [0.5] } })).toMatch(/no valid keys/);
    expect(oracle.matchesCase(c, { ...c.expect, aux_writes: 0 })).toMatch(/aux_writes/);
    expect(oracle.matchesCase(oracle.contradict(c), c.expect)).toMatch(/sorted/);
  });

  // Planted mutations of run(): each must be named by the oracle. The exercises' own broken
  // variants come from the contract; the others are mutations a reader could plausibly make.
  const ref = { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] };
  const planted: { name: string; mutations: { find: string; replace: string }[]; input: unknown; violates: string[] }[] = [
    ...contract.declarations.pedagogy.exercises.filter((x) => x.mutations?.length)
      .map((x) => ({ name: `exercise ${x.id}`, mutations: x.mutations!, input: x.input, violates: x.violates! })),
    { name: 'a stack comparison counted twice', mutations: [{ find: 'comparisons += 1;\n                if nodes[top] > nodes[i] {', replace: 'comparisons += 2;\n                if nodes[top] > nodes[i] {' }],
      input: { keys: [3, 1, 2] }, violates: ['cartesian-build-comparisons-closed-form'] },
    { name: 'a sift-down comparison counted twice', mutations: [{ find: 'comparisons += 1;\n                        if nodes[heap[r]] < nodes[heap[l]] {', replace: 'comparisons += 2;\n                        if nodes[heap[r]] < nodes[heap[l]] {' }],
      input: ref, violates: ['cartesian-heap-replayed'] },
    { name: 'the right child queued first', mutations: [{ find: 'for child in [left[m], right[m]] {', replace: 'for child in [right[m], left[m]] {' }],
      input: ref, violates: ['cartesian-heap-replayed'] },
    { name: 'the widest queue never grows past one', mutations: [{ find: 'widest = heap.len();', replace: 'widest = 1;' }],
      input: ref, violates: ['cartesian-queue-follows-tree'] },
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
