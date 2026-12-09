// U-graph: shortest paths in a DAG on a reader's edge list, checked against Bellman–Ford written
// here (rounds of relaxing every edge, no order at all), which shares no code with the kernel; and
// on a table with a cycle, against the vertices a cycle reaches, found here by searching from
// every vertex. The kernel's report changed for such a table, so its seeded runs are compared
// whole with the kernel as it was.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';
import { makeGraph } from '../../src/engines/graph/graph';
import { engine as now } from '../../src/engines/graph/index';
import { defaultParams, trace, type GraphKernel } from '../../src/engines/graph/trace';
import { kernel as kNow } from '../../src/kernels/graph/dag-shortest-paths';
import { engine as before } from '../fixtures/u-graph-before/src/engines/graph/index';
import { kernel as kBefore } from '../fixtures/u-graph-before/src/kernels/graph/dag-shortest-paths';
import { firstDifference, record } from '../support/identity';

installBrowserStubs();

const ID = 'dag-shortest-paths';
const decl = ENTRIES.find((e) => e.id === ID)!.data[0];
const table = (rows: number[][]): DataTable => {
  const r = parseData(decl, ['from,to,weight', ...rows.map((x) => x.join(','))].join('\n'));
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.table;
};

/** The plate on the table, run to the end of its first run: its last readouts. */
async function readouts(rows: number[][], over: Params = {}): Promise<Record<string, string>> {
  const t = table(rows);
  const plate = (await loadPlate(ID))!;
  const pace = plate.params.find((p) => p.key === 'pace');
  const params: Params = { ...defaults(plate), shape: optionValue('edges'), loop: false,
    ...(pace?.kind === 'range' ? { pace: pace.max } : {}), ...over };
  let out: Stat[] = [];
  const ground = GROUNDS.dark;
  const ctx: PlateContext = {
    width: 800, height: 500, params, seed: 3, rnd: mulberry32(3), theme: 'dark', bg: ground.bg, fg: ground.fg,
    thumbnail: false, palette: () => lookupPalette('spectral'), stats(r) { out = r; }, chart() {},
    data: (id) => (id === 'edges' ? t : null),
  };
  const sim = plate.create(p5Stub(), ctx);
  sim.setup();
  for (let i = 0; i < 20000 && !sim.pace?.().done; i++) sim.draw();
  // one more frame past the end, so the readouts of the finished run are published
  for (let i = 0; i < 12; i++) sim.draw();
  return Object.fromEntries(out.map((r) => [r.label, r.value]));
}

/** The distinct ids in ascending order: vertex i of the plate is ids[i]. */
const idsOf = (rows: number[][]) => [...new Set(rows.flatMap((r) => [r[0], r[1]]))].sort((a, b) => a - b);

/** Bellman–Ford from `src` over the directed rows restricted to `keep`: distances by id. */
function bellmanFord(rows: number[][], src: number, keep: Set<number>): Map<number, number> {
  const dist = new Map([...keep].map((v) => [v, Infinity]));
  dist.set(src, 0);
  for (let round = 0; round < keep.size; round++) {
    for (const [u, v, w] of rows) if (keep.has(u) && keep.has(v) && dist.get(u)! + w < dist.get(v)!) dist.set(v, dist.get(u)! + w);
  }
  return dist;
}

/** The ids a directed cycle reaches (those on one included), by a search from every vertex. */
function behindCycles(rows: number[][]): Set<number> {
  const ids = idsOf(rows);
  const reach = (from: number) => {
    const seen = new Set<number>(); const stack = [from];
    while (stack.length) { const u = stack.pop()!; for (const [a, b] of rows) if (a === u && !seen.has(b)) { seen.add(b); stack.push(b); } }
    return seen;
  };
  const out = new Set<number>();
  for (const v of ids) { const r = reach(v); if (r.has(v)) for (const x of r) out.add(x); }
  return out;
}

/** A random DAG: an edge runs from earlier to later in a shuffled order of the ids, not their sort. */
function dagRows(seed: number, n: number, m: number): number[][] {
  const rnd = mulberry32(seed);
  const order = Array.from({ length: n }, (_, i) => 5 * i + 2);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  // the smallest id first, so that the source reaches a good part of the graph
  order.splice(order.indexOf(2), 1); order.unshift(2);
  return Array.from({ length: m }, () => {
    const a = Math.floor(rnd() * n); const b = Math.floor(rnd() * n);
    return [order[Math.min(a, b)], order[Math.max(a, b)], Math.floor(rnd() * 30) - 10];
  }).filter(([u, v]) => u !== v);
}

/** The cycle the A cycle readout names, checked against the table: each vertex has a row to the next. */
function namedCycle(rows: number[][], value: string): number[] {
  const m = /^(\d+) vertices: ([\d → ]+)$/.exec(value);
  expect(m, value).not.toBeNull();
  const ids = idsOf(rows);
  const c = m![2].split(' → ').map((x) => ids[Number(x)]);
  expect(c.length).toBe(Number(m![1]) + 1);
  expect(c[0]).toBe(c[c.length - 1]);
  for (let i = 0; i + 1 < c.length; i++) expect(rows.some(([a, b]) => a === c[i] && b === c[i + 1]), `${c[i]} → ${c[i + 1]}`).toBe(true);
  return c;
}

const expected = (rows: number[][], keep: Set<number>) => {
  const fin = [...bellmanFord(rows, idsOf(rows)[0], keep).values()].filter(Number.isFinite);
  return [`${fin.length} vertices, distances ${Math.min(...fin)} to ${Math.max(...fin)}`, `${Math.max(...fin)} from the source`];
};

describe('U-graph: DAG shortest paths on a reader\'s edges', () => {
  it('a random DAG with negative weights: the reach and the distances are Bellman–Ford\'s', async () => {
    for (const seed of [1, 2, 3]) {
      const rows = dagRows(seed, 50, 140);
      const [reached, far] = expected(rows, new Set(idsOf(rows)));
      const r = await readouts(rows);
      expect(r.Input).toBe(`your data, ${idsOf(rows).length} vertices and ${rows.length} directed edges`);
      expect(r.Reached).toBe(reached);
      expect(r.Farthest).toBe(far);
      expect(r['Not a DAG']).toBeUndefined();
    }
  }, 120_000);

  it('a cycle is reported, not followed: the vertices on or behind it are counted, the rest still exact', async () => {
    const dag = dagRows(4, 40, 100);
    // a cycle through three vertices away from the source
    const rows = [...dag, [52, 57, 1], [57, 62, 1], [62, 52, 1]];
    const bad = behindCycles(rows);
    expect(bad.size).toBeGreaterThan(2);
    const ids = idsOf(rows);
    const r = await readouts(rows);
    expect(r['Not a DAG']).toBe(`${bad.size} of ${ids.length} vertices on a cycle or behind one, never ordered: no distance computed for them`);
    // the named cycle is one of the table's, among the vertices held back
    for (const v of namedCycle(rows, r['A cycle'])) expect(bad.has(v)).toBe(true);
    const [reached, far] = expected(rows, new Set(ids.filter((v) => !bad.has(v))));
    expect(r.Reached).toBe(reached);
    expect(r.Farthest).toBe(far);
  }, 120_000);

  it('a source on a cycle reaches nothing, and the readout says why', async () => {
    const r = await readouts([[1, 2, 1], [2, 1, 1], [2, 3, 1]]);
    expect(r.Reached).toBe('none: the source is on a cycle or behind one');
    expect(r['Not a DAG']).toBe('3 of 3 vertices on a cycle or behind one, never ordered: no distance computed for them');
    expect(r['A cycle']).toBe('2 vertices: 0 → 1 → 0');
    expect(namedCycle([[7, 7, 1]], (await readouts([[7, 7, 1]]))['A cycle'])).toEqual([7, 7]);
  }, 120_000);

  it('edges are directed and weighted: a chain reversed reaches only the source', async () => {
    const chain = [[1, 2, 4], [2, 3, -7]];
    expect((await readouts(chain)).Reached).toBe('3 vertices, distances -3 to 4');
    expect((await readouts(chain.map(([u, v, w]) => [v, u, w]))).Reached).toBe('1 vertices, distances 0 to 0');
  }, 120_000);
});

// The kernel changed for a reader's table (its report, and only where the input breaks what the
// algorithm assumes), so every seeded run is compared with the kernel as it was before U-graph
// (test/fixtures/u-graph-before/src/kernels/graph/dag-shortest-paths.ts) run by the engine as it was.
const KNOW = kNow as GraphKernel; const KBEFORE = kBefore as GraphKernel;
const info = { id: ID, title: ID, group: 'u-graph' };
let clock = 0;
const recorded = (k: GraphKernel, e: typeof now, over: Params, frames = 30) => { clock = 0; return record(e.plate(info, k), over, frames); };

/** The defaults, every option of every select, and both ends of every range. */
function corners(): Params[] {
  const out: Params[] = [{}];
  for (const d of before.plate(info, KBEFORE).params) {
    if (d.kind === 'select' && !d.cosmetic) for (const o of d.options) out.push({ [d.key]: o.value });
    if (d.kind === 'range') out.push({ [d.key]: d.min }, { [d.key]: d.max });
  }
  return out;
}

/** The whole run to its end on one seeded input: every event, the counts, the result and the report. */
function whole(k: GraphKernel, shape: Parameters<typeof makeGraph>[0], n: number, seed: number): string {
  const g = makeGraph(shape, n, seed);
  const opts = { s: g.s, t: g.t, p: defaultParams(k) };
  const t = trace(k, g, opts);
  return JSON.stringify({ events: Array.from(t.events.subarray(0, 5 * t.length)), counts: t.counts,
    truncated: t.truncated, result: t.result, report: t.result === undefined ? null : k.report?.(t.result, g, opts) });
}

/** Every seeded input the plate offers: each shape, at the ends and the default of the vertex count. */
function inputs(): [Parameters<typeof makeGraph>[0], number, number][] {
  const n = KBEFORE.n ?? { min: 8, max: 240, value: 60 };
  const out: [Parameters<typeof makeGraph>[0], number, number][] = [];
  for (const shape of KBEFORE.inputs) for (const size of [n.min, n.value, n.max]) for (const seed of [1, 2, 3]) out.push([shape, size, seed]);
  return out;
}

describe(`U-graph: ${ID}'s every seeded run is the run it was`, () => {
  beforeEach(() => { vi.spyOn(performance, 'now').mockImplementation(() => (clock += 0.05)); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('the plate records what it recorded, at the defaults, every option and both ends of every range', () => {
    for (const c of corners()) expect(firstDifference(recorded(KNOW, now, c), recorded(KBEFORE, before, c)), JSON.stringify(c)).toBe(-1);
  }, 120_000);

  it('the whole run, to its end and its report, on every shape at three sizes and three seeds', () => {
    for (const [shape, n, seed] of inputs()) expect(whole(KNOW, shape, n, seed) === whole(KBEFORE, shape, n, seed), `${shape} n=${n} seed=${seed}`).toBe(true);
  }, 120_000);

  it('a planted change fails both comparisons: the vertex count nudged a step on one side', () => {
    const n = KBEFORE.n!;
    expect(firstDifference(recorded(KNOW, now, { n: n.value + 1 }), recorded(KBEFORE, before, { n: n.value }))).toBeGreaterThanOrEqual(0);
    const [shape] = KBEFORE.inputs;
    expect(whole(KNOW, shape, n.value + 1, 1) === whole(KBEFORE, shape, n.value, 1)).toBe(false);
    // and a report row added on one side, which only the whole-run comparison sees
    const planted: GraphKernel = { ...KBEFORE, report: (r, g, o) => [...(KBEFORE.report?.(r, g, o) ?? []), { label: 'x', value: '' }] };
    expect(whole(KNOW, shape, n.value, 1) === whole(planted, shape, n.value, 1)).toBe(false);
  }, 120_000);
});
