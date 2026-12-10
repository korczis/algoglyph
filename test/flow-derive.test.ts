// The generic connection of the catalogue to the flow (RFC §5, rule project.typed-flow): every
// live entry is accounted for at exactly one level, the family nodes' choices are the catalogue's
// own entries (not a list typed here), an inferred entry is never runnable, adding an adapter
// promotes an engine's entries, and every derived kernel runs through its node and reports the
// same measurement its engine computes for the same instance.
import { describe, expect, it } from 'vitest';
import { ENTRIES, type Entry } from '../src/core/catalogue';
import { makeGraph } from '../src/engines/graph/graph';
import { defaultParams, EVENT_CAP, trace as graphTrace, work as graphWork, type GraphKernel } from '../src/engines/graph/trace';
import { run as gridRun, type GridKernel } from '../src/engines/grid/trace';
import { trace as hashTrace, type HashKernel } from '../src/engines/hash/table';
import { Meter as SignalMeter, type SignalKernel } from '../src/engines/signal/trace';
import { trace as stochasticTrace, type StochasticKernel } from '../src/engines/stochastic/trace';
import type { NumericKernel } from '../src/engines/numeric/trace';
import { DEFAULT_SHAPES, makeInput } from '../src/engines/geometry/input';
import { DEFAULT_N, record as recordGeometry, type GeometryKernel } from '../src/engines/geometry/trace';
import { defaultParams as systemsDefaults, simulate, total as systemsTotal, type SystemsKernel } from '../src/engines/systems/sim';
import { PLATE as HASH_PLATE, workload as hashWorkload } from '../src/engines/hash/workload';
import { input as stringInput, KINDS as STRING_KINDS } from '../src/engines/string/inputs';
import { trace as stringTrace, type StringKernel } from '../src/engines/string/trace';
import { SHAPES as TREE_SHAPES, SIZE as TREE_SIZE, trace as treeTrace, workload, type TreeKernel } from '../src/engines/tree/trace';
import { gridAdapter } from '../src/flow/adapters';
import { coverage, deriveNodes, headless, tally, type Adapter } from '../src/flow/derive';
import type { NodeDef } from '../src/flow/node';
import { ADAPTERS, DECLARED, library, REGISTRY } from '../src/flow/nodes';
import type { PointsValue, RecordValue, SeriesValue } from '../src/flow/types';
import { kernelLoader } from '../src/registry';

const live = ENTRIES.filter((e) => e.status === 'live');
const ctl = () => new AbortController().signal;
const rec = (v: unknown) => Object.fromEntries((v as RecordValue).rows.map((r) => [r.label, r.value]));
const runNode = (d: NodeDef, params: Record<string, string | number | boolean>, seed = 7) =>
  d.run({ nodeId: 'x', params, state: undefined, inputs: {}, seed, signal: ctl() });

describe('derivation from the catalogue', () => {
  const rows = coverage(DECLARED, ADAPTERS);

  it('accounts for every live entry exactly once, and for no planned one', () => {
    expect(rows.map((r) => r.id).sort()).toEqual(live.map((e) => e.id).sort());
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
    const t = tally(rows);
    expect(t.declared + t.derived + t.inferred).toBe(live.length);
    for (const r of rows) expect(r.reason.length, r.id).toBeGreaterThan(10);
  });

  it('derives each family node\'s choices from the catalogue, not from a list in the code', () => {
    for (const a of ADAPTERS) {
      const d = REGISTRY.get(a.type)!;
      const want = live.filter((e) => e.engine === a.engine && a.refuse(e) === null).map((e) => e.id).sort();
      expect([...d.origin!.entries].sort(), a.type).toEqual(want);
      const sel = d.params.find((p) => p.key === d.origin!.param);
      expect(sel?.kind === 'select' && sel.options.map((o) => o.value).sort(), a.type).toEqual(want);
      // derived, unless a declared node also names it (declared is the more specific contract)
      for (const id of d.origin!.entries) expect(['derived', 'declared'], id).toContain(rows.find((r) => r.id === id)?.level);
    }
  });

  it('follows the catalogue: an entry that goes live joins its family node, one that is planned leaves it', () => {
    const grid = live.filter((e) => e.engine === 'grid');
    const added: Entry = { ...grid[0], id: 'a-new-kernel', title: 'A new kernel' };
    const parked: Entry = { ...grid[1], status: 'planned' };
    const entries = [...ENTRIES.filter((e) => e.id !== grid[1].id), added, parked];
    const [node] = deriveNodes([gridAdapter], async () => ({}), entries);
    expect(node.origin!.entries).toContain('a-new-kernel');
    expect(node.origin!.entries).not.toContain(grid[1].id);
  });

  it('never makes a node of an inferred entry, and says why it is not one', () => {
    const runnable = new Set([...REGISTRY.values()].flatMap((d) => [...(d.origin?.entries ?? []), ...(d.entry ? [d.entry] : [])]));
    for (const r of rows.filter((x) => x.level === 'inferred')) expect(runnable.has(r.id), r.id).toBe(false);
    const custom = rows.find((r) => r.engine === 'custom');
    expect(custom?.level).toBe('inferred');
    expect(custom?.reason).toMatch(/lifted out/);
    // the array engine's two adapters partition it: a selection kernel is the select node's
    expect(rows.find((r) => r.id === 'quickselect')).toMatchObject({ level: 'derived', node: 'select' });
  });

  it('reads which engines run without drawing from the source tree, and proposes a node only for those', () => {
    for (const a of ADAPTERS) expect(headless(a.engine), a.engine).toBe(true);
    expect(headless('custom')).toBe(false);
    // an engine with an adapter states its refusal instead of a proposal
    const adapted = new Set(ADAPTERS.map((a) => a.engine));
    for (const r of rows.filter((x) => x.level === 'inferred' && !adapted.has(x.engine))) {
      expect(Boolean(r.proposal), r.id).toBe(headless(r.engine));
    }
  });

  it('promotes an engine\'s entries from inferred to derived when an adapter for it is added', () => {
    const engine = rows.find((r) => r.level === 'inferred')!.engine;
    const probe: Adapter = {
      engine, type: `probe-${engine}`, signature: 'a probe adapter', refuse: () => null,
      node: () => ({ type: `probe-${engine}`, title: 'Probe', category: 'provider', summary: 'probe', params: [], inputs: [], outputs: [], run: () => ({}) }),
    };
    // an entry a declared node names (a hand node or an algorithm package's block) stays declared;
    // every other entry of the engine is promoted, and at least one is
    const before = new Map(coverage(DECLARED, ADAPTERS).map((r) => [r.id, r.level]));
    const after = coverage(DECLARED, [...ADAPTERS, probe]).filter((x) => x.engine === engine);
    for (const r of after) expect(r.level, r.id).toBe(before.get(r.id) === 'declared' ? 'declared' : 'derived');
    expect(after.filter((r) => before.get(r.id) === 'inferred').length).toBeGreaterThan(0);
    expect(library([...ADAPTERS, probe]).some((d) => d.type === `probe-${engine}`)).toBe(true);
  });

  it('refuses two adapters that accept one entry or derive one type, and an adapter whose node is not its type', () => {
    expect(() => deriveNodes([gridAdapter, gridAdapter], async () => ({}))).toThrow(/two adapters derive the node type grid/);
    expect(() => deriveNodes([gridAdapter, { ...gridAdapter, type: 'grid2', node: (es, l) => ({ ...gridAdapter.node(es, l), type: 'grid2' }) }], async () => ({})))
      .toThrow(/accepted by both the grid and the grid2 adapter/);
    const liar: Adapter = { ...gridAdapter, type: 'not-grid' };
    expect(() => deriveNodes([liar], async () => ({}))).toThrow(/derived grid, not not-grid/);
  });
});

describe('derived kernels run through their engines', () => {
  const load = (id: string) => kernelLoader(live.find((e) => e.id === id)!)();

  it('every grid kernel reports its engine\'s own readouts for the same seeded instance', async () => {
    const d = REGISTRY.get('grid')!;
    for (const id of d.origin!.entries) {
      const k = (await load(id)) as GridKernel;
      const out = await runNode(d, { kernel: id, size: 'small' }, 7);
      const t = gridRun(k, k.size.min, 7);
      const r = rec(out.readouts);
      for (const m of k.readouts) expect(r[m.name], `${id} ${m.name}`).toBe(m.of(t.tally));
      expect(r.Work, id).toBe(t.tally.work);
      expect(Array.from((out.rows as SeriesValue).values), id).toEqual(Array.from(t.tally.computedByRow));
      // the same seed gives the same run
      expect(rec((await runNode(d, { kernel: id, size: 'small' }, 7)).readouts), id).toEqual(r);
    }
  });

  it('every graph kernel reports its engine\'s own counts for the same seeded graph', async () => {
    const d = REGISTRY.get('graph')!;
    for (const id of d.origin!.entries) {
      const k = (await load(id)) as GraphKernel;
      const n = k.n?.min ?? 6;
      const g = makeGraph(k.inputs[0], n, 7, 4 / 3);
      const t = graphTrace(k, g, { s: g.s, t: g.t, p: defaultParams(k) }, 7, k.cap ?? EVENT_CAP, false);
      const run = runNode(d, { kernel: id, size: 'small' }, 7);
      if (t.truncated) { await expect(run, id).rejects.toThrow(/event cap/); continue; }
      const r = rec((await run).counts);
      expect(r.Vertices, id).toBe(g.n);
      expect(r.Edges, id).toBe(g.m);
      expect(r.Work, id).toBe(graphWork(t.counts));
      if (t.counts.relaxations > 0) expect(r.Relaxations, id).toBe(t.counts.relaxations);
    }
  });

  it('refuses a kernel that is not one of the node\'s derived choices', async () => {
    await expect(runNode(REGISTRY.get('grid')!, { kernel: 'quicksort', size: 'small' })).rejects.toThrow(/not a kernel this node runs/);
  });
});

describe('tree and string kernels run through their engines', () => {
  const load = (id: string) => kernelLoader(live.find((e) => e.id === id)!)();

  it('every tree kernel reports its engine\'s own counts for the same seeded workload', async () => {
    const d = REGISTRY.get('tree')!;
    for (const id of d.origin!.entries) {
      const k = (await load(id)) as TreeKernel;
      const n = TREE_SIZE[k.input].min;
      const opts = Object.fromEntries((k.params ?? []).map((p) => [p.key, Number(p.value)]));
      const t = treeTrace(k, workload(k.input, TREE_SHAPES[k.input][0].value, n, 7, opts), false);
      const run = runNode(d, { kernel: id, size: 'small' }, 7);
      if (t.truncated) { await expect(run, id).rejects.toThrow(/event cap/); continue; }
      const r = rec((await run).counts);
      expect(r[TREE_SIZE[k.input].label], id).toBe(n);
      if (t.counts.compares > 0) expect(r['Key comparisons'], id).toBe(t.counts.compares);
      if (t.counts.writes > 0) expect(r['Array writes'], id).toBe(t.counts.writes);
    }
  });

  it('every string kernel reports its own counters for the same seeded input', async () => {
    const d = REGISTRY.get('text')!;
    for (const id of d.origin!.entries) {
      const k = (await load(id)) as StringKernel;
      const def = STRING_KINDS[k.input];
      const opts = Object.fromEntries((k.params ?? []).map((p) => [p.key, p.value]));
      const x = stringInput(k.input, def.size.min, k.shape ?? def.shapes[0]?.value ?? '', 7, opts as never);
      const t = stringTrace(k, x as never, opts);
      const run = runNode(d, { kernel: id, size: 'small' }, 7);
      if (t.truncated) { await expect(run, id).rejects.toThrow(/event cap/); continue; }
      const r = rec((await run).counts);
      t.labels.forEach((label, i) => expect(r[label], `${id} ${label}`).toBe(t.counts[i]));
    }
  });
});

describe('hash kernels run through their engine', () => {
  it('every hash kernel reports its engine\'s own counts for the plate\'s workload', async () => {
    const d = REGISTRY.get('hash')!;
    for (const id of d.origin!.entries) {
      const k = (await kernelLoader(live.find((e) => e.id === id)!)()) as HashKernel;
      const n = HASH_PLATE.nMin;
      const ld = k.maxLoad === undefined ? 100 : Math.min(HASH_PLATE.load, k.maxLoad);
      const opts = Object.fromEntries((k.params ?? []).map((p) => [p.key, p.value]));
      const t = hashTrace(k, hashWorkload('uniform', n, HASH_PLATE.deletes, 7), { n, m: Math.ceil(n / (ld / 100)), pageSize: HASH_PLATE.page, opts });
      const run = runNode(d, { kernel: id, size: 'small' }, 7);
      if (t.truncated) { await expect(run, id).rejects.toThrow(/event cap/); continue; }
      const r = rec((await run).counts);
      expect(r['Keys inserted'], id).toBe(n);
      expect(r.Hashes ?? 0, id).toBe(t.counts.hashes);
      expect(r.Probes ?? 0, id).toBe(t.counts.probes);
      expect(r.Writes ?? 0, id).toBe(t.counts.writes);
    }
  });
});

describe('selection kernels', () => {
  it('select the k-th smallest key like a sorted copy does', async () => {
    const d = REGISTRY.get('select')!;
    const keys = Float64Array.from({ length: 40 }, (_, i) => (i * 17) % 40 + 0.5);
    const sorted = Array.from(keys).sort((a, b) => a - b);
    for (const id of d.origin!.entries) {
      for (const rank of [1, 13, 40]) {
        const r = await d.run({ nodeId: 's', params: { kernel: id, rank }, state: undefined, seed: 1, signal: ctl(),
          inputs: { in: { kind: 'series', values: keys, unit: 'm', index: { unit: '1', start: 0, step: 1 }, label: 'k' } } });
        const sel = (r.selected as RecordValue).rows.find((x) => x.label === 'Selected key')!;
        expect(sel.value, `${id} ${rank}`).toBe(sorted[rank - 1]);
        expect(sel.unit).toBe('m');
      }
      await expect(d.run({ nodeId: 's', params: { kernel: id, rank: 41 }, state: undefined, seed: 1, signal: ctl(),
        inputs: { in: { kind: 'series', values: keys, unit: 'm', index: { unit: '1', start: 0, step: 1 }, label: 'k' } } })).rejects.toThrow(/past the 40 keys/);
    }
  });
});

describe('signal kernels run through their engine', () => {
  it('every signal kernel reports the counts its own meter recorded over the same run', async () => {
    const d = REGISTRY.get('dsp')!;
    for (const id of d.origin!.entries) {
      const k = (await kernelLoader(live.find((e) => e.id === id)!)()) as SignalKernel;
      const m = new SignalMeter();
      let views = 0;
      for (const v of k.run(Object.fromEntries((k.params ?? []).map((p) => [p.key, p.value])), 7, m)) if (v) views++;
      const r = rec((await runNode(d, { kernel: id }, 7)).counts);
      expect(r['Views recorded'], id).toBe(views);
      for (const [label, value] of Object.entries(m.snapshot())) expect(r[label], `${id} ${label}`).toBe(value);
    }
  });
});

describe('stochastic kernels run through their engine', () => {
  it('every stochastic kernel reports its engine\'s draws, evaluations and chart series for the same seed', async () => {
    const d = REGISTRY.get('mc')!;
    for (const id of d.origin!.entries) {
      const k = (await kernelLoader(live.find((e) => e.id === id)!)()) as StochasticKernel;
      const t = stochasticTrace(k, {}, 7);
      const out = await runNode(d, { kernel: id }, 7);
      const r = rec(out.counts);
      expect(r['Uniform draws'], id).toBe(t.draws);
      expect(r['Model evaluations'], id).toBe(t.evals);
      const named = t.frames[t.frames.length - 1].series;
      const pick = named.find(([n]) => n === k.labSeries) ?? named[0];
      expect(Array.from((out.series as PointsValue).ys), id).toEqual(pick ? pick[1].slice(0, pick[2]).map((p) => p[1]) : []);
    }
  });
});

describe('numeric kernels run through their probes', () => {
  const numeric = live.filter((e) => e.engine === 'numeric');
  const load = (e: Entry) => kernelLoader(e)() as Promise<NumericKernel>;

  it('accepts exactly the numeric kernels that declare a probe: those that take part in a lab', async () => {
    for (const e of numeric) expect(Boolean((await load(e)).probe), e.id).toBe(e.labs.length > 0);
  });

  it('every accepted kernel reports its probe\'s own measured series for the same seed', async () => {
    const d = REGISTRY.get('probe')!;
    for (const id of d.origin!.entries) {
      const k = await load(live.find((e) => e.id === id)!);
      const want = k.probe!.measure({ seed: 7, params: Object.fromEntries((k.params ?? []).map((p) => [p.key, p.value])) });
      const out = await runNode(d, { kernel: id }, 7);
      expect(Array.from((out.series as PointsValue).ys), id).toEqual(want[0].points.map((p) => p[1]));
      expect((out.sizes as RecordValue).rows.length, id).toBe(want.length);
    }
  });
});

describe('systems and geometry kernels run through their engines', () => {
  const load = (id: string) => kernelLoader(live.find((e) => e.id === id)!)();

  it('every systems kernel reports its own readouts over the same simulated run', async () => {
    const d = REGISTRY.get('protocol')!;
    for (const id of d.origin!.entries) {
      const k = (await load(id)) as SystemsKernel;
      const run = simulate(k, systemsDefaults(k), 7);
      const r = rec((await runNode(d, { kernel: id }, 7)).readouts);
      for (const ro of k.readouts) if (ro.kind !== 'gauge') expect(r[ro.label], `${id} ${ro.label}`).toBe(systemsTotal(run.net, ro.key));
    }
  });

  it('every geometry kernel reports its own counters for the same seeded input', async () => {
    const d = REGISTRY.get('geometry')!;
    for (const id of d.origin!.entries) {
      const k = (await load(id)) as GeometryKernel;
      const n = (k.n ?? DEFAULT_N).min;
      const own = Object.fromEntries((k.params ?? []).map((p) => [p.key, p.value]));
      const t = recordGeometry(k, makeInput(k.input, (k.shapes ?? DEFAULT_SHAPES[k.input])[0], n, 7, own), own, 7, false);
      const r = rec((await runNode(d, { kernel: id, size: 'small' }, 7)).counts);
      for (const [key, label] of k.counters) expect(r[label], `${id} ${label}`).toBe(t.counts[key] ?? 0);
    }
  });
});
