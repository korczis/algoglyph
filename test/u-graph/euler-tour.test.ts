// U-graph: an Euler tour on a reader's edge list, read either way round, checked against degrees and
// connectivity counted here: a closed tour of every edge exists exactly when the edges are connected
// and every degree is even, and an Euler path from the source exactly when the source's component
// has two odd vertices and the source is one of them. The kernel's report changed for odd degrees,
// so its seeded runs are compared whole with the kernel as it was.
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
import { kernel as kNow } from '../../src/kernels/graph/euler-tour';
import { engine as before } from '../fixtures/u-graph-before/src/engines/graph/index';
import { kernel as kBefore } from '../fixtures/u-graph-before/src/kernels/graph/euler-tour';
import { firstDifference, record } from '../support/identity';

installBrowserStubs();

const ID = 'euler-tour';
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

/** [edges in the smallest id's component, odd vertices, whether the walk can be one trail]. */
function reference(rows: number[][]): [number, number, boolean] {
  const ids = idsOf(rows);
  const deg = new Map(ids.map((v) => [v, 0]));
  for (const [a, b] of rows) { deg.set(a, deg.get(a)! + 1); deg.set(b, deg.get(b)! + 1); }
  const seen = new Set([ids[0]]); const stack = [ids[0]];
  while (stack.length) {
    const u = stack.pop()!;
    for (const [a, b] of rows) {
      const w = a === u ? b : b === u ? a : NaN;
      if (!Number.isNaN(w) && !seen.has(w)) { seen.add(w); stack.push(w); }
    }
  }
  const odd = ids.filter((v) => deg.get(v)! % 2).length;
  const oddHere = [...seen].filter((v) => deg.get(v)! % 2).length;
  const trail = oddHere === 0 || (oddHere === 2 && deg.get(ids[0])! % 2 === 1);
  return [rows.filter(([a]) => seen.has(a)).length, odd, trail];
}

/** Closed walks through random ids, joined into one by a first walk through them all: every degree even. */
function eulerianRows(seed: number, n: number, walks: number): number[][] {
  const rnd = mulberry32(seed);
  const ids = Array.from({ length: n }, (_, i) => 4 * i + 1);
  const rows: number[][] = ids.map((v, i) => [v, ids[(i + 1) % n], 1]);
  for (let w = 0; w < walks; w++) {
    const len = 2 + Math.floor(rnd() * 5);
    const at = Array.from({ length: len }, () => ids[Math.floor(rnd() * n)]);
    for (let i = 0; i < len; i++) rows.push([at[i], at[(i + 1) % len], 1]);
  }
  return rows;
}

const ODD = (odd: number, trail: boolean) => `${odd} vertices, so no closed tour of every edge; ${trail
  ? 'the walk is one trail, an Euler path through every edge it reached' : 'the walk is not one trail: no Euler path starts at the source'}`;

describe('U-graph: Euler tours on a reader\'s edges', () => {
  it('every degree even and connected: a closed tour of every edge, and no odd-degree row', async () => {
    for (const seed of [1, 2, 3]) {
      const rows = eulerianRows(seed, 30, 12);
      const [reached, odd] = reference(rows);
      expect([reached, odd]).toEqual([rows.length, 0]);
      const r = await readouts(rows);
      expect(r.Tour).toBe(`${rows.length} of ${rows.length} edges, closed`);
      expect(r['Odd degrees']).toBeUndefined();
    }
  }, 120_000);

  it('odd degrees are counted, and whether the walk is still one trail is the degrees\' answer', async () => {
    const cases = [
      [[1, 2, 1], [2, 3, 1]],
      [[1, 2, 1], [2, 3, 1], [3, 1, 1], [3, 4, 1]],
      [[1, 2, 1], [1, 3, 1], [1, 4, 1], [2, 3, 1]],
      [[1, 2, 1], [1, 3, 1], [1, 4, 1], [1, 5, 1]],
      ...[4, 5, 6].map((seed) => { const rows = eulerianRows(seed, 20, 6); rows.pop(); return rows; }),
    ];
    for (const rows of cases) {
      const [reached, odd, trail] = reference(rows);
      expect(odd).toBeGreaterThan(0);
      const r = await readouts(rows);
      expect(r.Tour.startsWith(`${reached} of ${rows.length} edges, `), JSON.stringify(rows)).toBe(true);
      expect(r['Odd degrees'], JSON.stringify(rows)).toBe(ODD(odd, trail));
    }
  }, 120_000);

  it('edges unreachable from the source are left unwalked, and the Tour row counts the walked', async () => {
    const r = await readouts([[1, 2, 1], [2, 3, 1], [3, 1, 1], [7, 8, 1], [8, 9, 1], [9, 7, 1]]);
    expect(r.Tour).toBe('3 of 6 edges, closed');
  }, 120_000);

  it('edges count either way round: a triangle listed with mixed directions is a closed tour', async () => {
    const r = await readouts([[1, 2, 1], [3, 2, 1], [3, 1, 1]]);
    expect(r.Input).toBe('your data, 3 vertices and 3 edges');
    expect(r.Tour).toBe('3 of 3 edges, closed');
  }, 120_000);
});

// The kernel changed for a reader's table (its report, and only where the input breaks what the
// algorithm assumes), so every seeded run is compared with the kernel as it was before U-graph
// (test/fixtures/u-graph-before/src/kernels/graph/euler-tour.ts) run by the engine as it was.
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
