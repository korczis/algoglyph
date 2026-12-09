// U-graph: Kahn's waves on a reader's edge list, checked against each vertex's depth (the most edges
// on a path into it) found here by memoised recursion, which shares no code with the kernel's
// in-degree counts; on a table with a cycle, against the vertices a cycle reaches. The kernel's
// report changed for such a table, so its seeded runs are compared whole with the kernel as it was.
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
import { kernel as kNow } from '../../src/kernels/graph/kahn-waves';
import { engine as before } from '../fixtures/u-graph-before/src/engines/graph/index';
import { kernel as kBefore } from '../fixtures/u-graph-before/src/kernels/graph/kahn-waves';
import { firstDifference, record } from '../support/identity';

installBrowserStubs();

const ID = 'kahn-waves';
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

/** The ids a directed cycle reaches (those on one included). */
function behindCycles(rows: number[][]): Set<number> {
  const out = new Set<number>();
  for (const v of idsOf(rows)) {
    const seen = new Set<number>(); const stack = [v];
    while (stack.length) { const u = stack.pop()!; for (const [a, b] of rows) if (a === u && !seen.has(b)) { seen.add(b); stack.push(b); } }
    if (seen.has(v)) for (const x of seen) out.add(x);
  }
  return out;
}

/** Over the ids no cycle reaches: [waves, widest wave, vertices on the longest chain]. */
function reference(rows: number[][]): [number, number, number] {
  const bad = behindCycles(rows);
  const keep = idsOf(rows).filter((v) => !bad.has(v));
  const depth = new Map<number, number>();
  const of = (v: number): number => {
    if (depth.has(v)) return depth.get(v)!;
    let d = 0;
    for (const [a, b] of rows) if (b === v) d = Math.max(d, of(a) + 1);
    depth.set(v, d);
    return d;
  };
  const count = new Map<number, number>();
  for (const v of keep) count.set(of(v), (count.get(of(v)) ?? 0) + 1);
  const waves = keep.length ? Math.max(...keep.map(of)) + 1 : 0;
  return [waves, Math.max(0, ...count.values()), waves];
}

function dagRows(seed: number, n: number, m: number): number[][] {
  const rnd = mulberry32(seed);
  const order = Array.from({ length: n }, (_, i) => 7 * i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return Array.from({ length: m }, () => {
    const a = Math.floor(rnd() * n); const b = Math.floor(rnd() * n);
    return [order[Math.min(a, b)], order[Math.max(a, b)], 1];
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

const rowsOf = ([w, widest, chain]: [number, number, number]) => [String(w), `${widest} vertices`, `${chain} vertices`];

describe('U-graph: Kahn\'s waves on a reader\'s edges', () => {
  it('random DAGs in a shuffled id order: the waves, the widest and the longest chain are the depths\'', async () => {
    for (const seed of [1, 2, 3]) {
      const rows = dagRows(seed, 60, 110);
      const r = await readouts(rows);
      expect([r.Waves, r['Widest wave'], r['Longest dependency chain']], `seed ${seed}`).toEqual(rowsOf(reference(rows)));
      expect(r['Not a DAG']).toBeUndefined();
    }
  }, 120_000);

  it('a cycle is reported, not followed: the vertices it holds back are counted, the waves of the rest exact', async () => {
    const rows = [...dagRows(4, 50, 90), [70, 77, 1], [77, 84, 1], [84, 70, 1]];
    const bad = behindCycles(rows);
    expect(bad.size).toBeGreaterThan(2);
    const r = await readouts(rows);
    expect(r['Not a DAG']).toBe(`${bad.size} of ${idsOf(rows).length} vertices on a cycle or behind one, never removed`);
    expect([r.Waves, r['Widest wave'], r['Longest dependency chain']]).toEqual(rowsOf(reference(rows)));
    for (const v of namedCycle(rows, r['A cycle'])) expect(bad.has(v)).toBe(true);
    const all = await readouts([[1, 2, 1], [2, 1, 1]]);
    expect([all.Waves, all['Widest wave'], all['Not a DAG'], all['A cycle']])
      .toEqual(['0', '0 vertices', '2 of 2 vertices on a cycle or behind one, never removed', '2 vertices: 0 → 1 → 0']);
    // a long cycle is shown by its first twelve vertices
    const ring = Array.from({ length: 20 }, (_, i) => [i, (i + 1) % 20, 1]);
    expect((await readouts(ring))['A cycle']).toBe('20 vertices: 0 → 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10 → 11 → ...');
  }, 120_000);

  it('edges are directed: a table and its reverse have different widest waves', async () => {
    const rows = [[1, 2, 1], [1, 3, 1], [2, 4, 1], [3, 4, 1], [1, 5, 1]];
    expect((await readouts(rows))['Widest wave']).toBe('3 vertices');
    expect((await readouts(rows.map(([u, v, w]) => [v, u, w])))['Widest wave']).toBe('2 vertices');
  }, 120_000);
});

// The kernel changed for a reader's table (its report, and only where the input breaks what the
// algorithm assumes), so every seeded run is compared with the kernel as it was before U-graph
// (test/fixtures/u-graph-before/src/kernels/graph/kahn-waves.ts) run by the engine as it was.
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
