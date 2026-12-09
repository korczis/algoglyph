// U-graph: effective-ownership on a reader's edge list (ADR 0010).
// Effective ownership on a reader's holdings, checked against one linear solve written here
// (Gaussian elimination of e = W e + e_t, the target owning all of itself), which sums the
// products along every path of holdings at once; holdings with no finite answer must be said so.
// The kernel gained that readout (and stops when a value passes every float), so its seeded runs
// are compared whole with the kernel as it was (test/fixtures/u-graph-before), at the defaults,
// every option and both ends of every range, and a planted change must fail the comparison.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateCode, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';
import { makeGraph } from '../../src/engines/graph/graph';
import { engine, graphInput } from '../../src/engines/graph/index';
import { defaultParams, trace, type GraphKernel } from '../../src/engines/graph/trace';
import { kernel as now } from '../../src/kernels/graph/effective-ownership';
import { kernel as before } from '../fixtures/u-graph-before/src/kernels/graph/effective-ownership';
import { firstDifference, record, type Recording } from '../support/identity';

installBrowserStubs();

const ID = 'effective-ownership';
const decl = ENTRIES.find((e) => e.id === ID)!.data[0];
const table = (rows: number[][]): DataTable => {
  const r = parseData(decl, ['from,to,weight', ...rows.map((x) => x.join(','))].join('\n'));
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.table;
};

/** The plate on the rows, run to the end of its first run: its last readouts. */
async function readouts(rows: number[][], over: Params = {}): Promise<Record<string, string>> {
  const plate = (await loadPlate(ID))!;
  const pace = plate.params.find((p) => p.key === 'pace');
  const params: Params = { ...defaults(plate), shape: optionValue('edges'), loop: false,
    ...(pace?.kind === 'range' ? { pace: pace.max } : {}), ...over };
  const t = table(rows);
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
  // a few frames past the end, so the readouts of the finished run are published
  for (let i = 0; i < 12; i++) sim.draw();
  return Object.fromEntries(out.map((r) => [r.label, r.value]));
}

/** The distinct ids in ascending order: vertex k is the k-th of them (the entry's note). */
const idsOf = (rows: number[][]) => [...new Set(rows.flatMap((r) => [r[0], r[1]]))].sort((a, b) => a - b);
/** The rows with their ids replaced by vertex numbers. */
const indexed = (rows: number[][]) => {
  const at = new Map(idsOf(rows).map((id, i) => [id, i]));
  return rows.map(([u, v, w]) => [at.get(u)!, at.get(v)!, w]);
};
/** m random rows over the ids 10·0 … 10·(n − 1) (gaps in the ids), no self-loop unless asked. */
function randomRows(seed: number, n: number, m: number, weight: (rnd: () => number) => number, loops = false): number[][] {
  const rnd = mulberry32(seed);
  const rows: number[][] = [];
  while (rows.length < m) {
    const u = Math.floor(rnd() * n); const v = Math.floor(rnd() * n);
    if (u === v && !loops) continue;
    rows.push([10 * u, 10 * v, weight(rnd)]);
  }
  return rows;
}

function solve(M: number[][], b: number[]): number[] {
  const n = b.length;
  const a = M.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    [a[c], a[p]] = [a[p], a[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = a[r][c] / a[c][c];
      for (let k = c; k <= n; k++) a[r][k] -= f * a[c][k];
    }
  }
  return a.map((row, i) => row[n] / row[i]);
}
/** The effective shares in the target t over directed holdings (vertex numbers): (I − W) e = e_t. */
function shares(rows: number[][], n: number, t: number): number[] {
  const M = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  for (const [u, v, w] of rows) if (u !== t) M[u][v] -= w;
  return solve(M, Array.from({ length: n }, (_, v) => (v === t ? 1 : 0)));
}

/** The whole seeded run: every event, the counts, the result and the readouts of the report. */
function whole(k: GraphKernel, n: number, seed: number, over: Params): string {
  const p = { ...defaultParams(k), ...over };
  const g = makeGraph('ownership', n, seed, 16 / 9, graphInput(k, p));
  const tr = trace(k, g, { s: g.s, t: g.t, p }, seed);
  const r = tr.result as { eff: number[]; rounds: number; converged?: boolean };
  return JSON.stringify({ events: Array.from(tr.events.subarray(0, 5 * tr.length)), counts: tr.counts,
    result: { eff: r.eff, rounds: r.rounds }, report: k.report!(r, g, tr.opts) });
}
let clock = 0;
const frames = (plate: PlateCode, over: Params, f = 30): Recording => { clock = 0; return record(plate, over, f); };

describe(`U-graph: ${ID} on a reader's edges`, () => {
  it('the Input select offers your edges beside the seeded shapes', async () => {
    const sel = (await loadPlate(ID))!.params.find((p) => p.key === 'shape');
    expect(sel?.kind).toBe('select');
    expect(sel?.kind === 'select' ? sel.options.map((o) => o.value) : []).toContain(optionValue('edges'));
  });
  it('random holdings with cross-holdings: the largest owner and its share are the linear solve\'s', async () => {
    for (const seed of [1, 2, 3, 4]) {
      // every company's holders together hold at most 90 % of it, so the solve is finite
      const raw = randomRows(seed, 30, 70, (r) => r());
      const into = new Map<number, number>();
      for (const [, v, w] of raw) into.set(v, (into.get(v) ?? 0) + w);
      const rows = raw.map(([u, v, w]) => [u, v, (0.9 * w) / Math.max(1, into.get(v)!)]);
      const n = idsOf(rows).length;
      const e = shares(indexed(rows), n, n - 1);
      const top = e.reduce((b, x, i) => (i !== n - 1 && (b < 0 || x > e[b]) ? i : b), -1);
      const r = await readouts(rows);
      expect(r.Input).toBe(`your data, ${n} vertices and 70 directed edges`);
      expect(r['Largest effective owner'], `seed ${seed}`).toBe(`vertex ${top}: ${(100 * e[top]).toFixed(1)} % of vertex ${n - 1}`);
      expect(r['Not converged']).toBeUndefined();
    }
  }, 120_000);

  it('holdings run from the holder to the held: 1 owns 62 % of 3, directly and through 2', async () => {
    const rows = [[1, 3, 0.5], [2, 3, 0.3], [1, 2, 0.4]];
    expect((await readouts(rows))['Largest effective owner']).toBe('vertex 0: 62.0 % of vertex 2');
    // read backwards, 3 holds the others and nobody holds 3's target, the largest id
    expect((await readouts(rows.map(([u, v, w]) => [v, u, w])))['Largest effective owner']).toBe('vertex 0: 0.0 % of vertex 2');
  }, 120_000);

  it('holdings that pass on 100 % round a cycle have no finite answer, and the plate says so', async () => {
    // 1 and 2 hold all of each other: 1's share of 3 grows by a half every two rounds
    const linear = await readouts([[1, 2, 1], [2, 1, 1], [1, 3, 0.5]]);
    expect(linear['Not converged']).toBe('still moving after 5000 rounds, so the shares shown are not final: holdings that pass on 100 % or more round a cycle have no finite answer');
    // 1 holds 2 twice over: the shares double every two rounds until they pass every float
    const doubling = await readouts([[1, 2, 1], [1, 2, 1], [2, 1, 1], [1, 3, 0.5]]);
    expect(doubling['Not converged']).toMatch(/^still moving after \d+ rounds/);
    expect(Number(doubling['Not converged'].match(/\d+/)![0])).toBeLessThan(5000);
  }, 120_000);

  it('the vertex count and cross-holdings change nothing on your edges', async () => {
    const rows = randomRows(5, 20, 40, (r) => 0.2 * r());
    expect(await readouts(rows, { n: 4, crossHoldings: 12 })).toEqual(await readouts(rows));
  }, 120_000);
});

describe('U-graph: effective-ownership\'s seeded runs are the runs they were', () => {
  beforeEach(() => { vi.spyOn(performance, 'now').mockImplementation(() => (clock += 0.05)); });
  afterEach(() => { vi.restoreAllMocks(); });
  const info = { id: ID, title: ID, group: 'u-graph' };

  it('the whole run, at the defaults, both ends of every range and three seeds', () => {
    const corners: Params[] = [{}];
    for (const d of before.params ?? []) if (d.kind === 'range') corners.push({ [d.key]: d.min }, { [d.key]: d.max });
    for (const seed of [4242, 7, 1]) {
      for (const n of [before.n!.min, before.n!.value, before.n!.max]) {
        for (const c of corners) {
          expect(whole(now, n, seed, c) === whole(before, n, seed, c), `seed ${seed} n ${n} ${JSON.stringify(c)}`).toBe(true);
        }
      }
    }
  }, 120_000);

  it('the plate draws and reads exactly as before, at the defaults and every option', () => {
    const a = engine.plate(info, now); const b = engine.plate(info, before);
    const corners: Params[] = [{}];
    for (const d of a.params) if (d.kind === 'select' && !d.cosmetic) for (const o of d.options) corners.push({ [d.key]: o.value });
    for (const d of b.params) if (d.kind === 'range' && d.key !== 'pace') corners.push({ [d.key]: d.min }, { [d.key]: d.max });
    for (const c of corners) expect(firstDifference(frames(a, c), frames(b, c)), JSON.stringify(c)).toBe(-1);
  }, 120_000);

  it('a planted change (cross-holdings a step off on one side) fails both comparisons', () => {
    expect(whole(now, 50, 4242, { crossHoldings: 2 }) === whole(before, 50, 4242, { crossHoldings: 1 })).toBe(false);
    const a = engine.plate(info, now); const b = engine.plate(info, before);
    expect(firstDifference(frames(a, { crossHoldings: 2 }, 120), frames(b, { crossHoldings: 1 }, 120))).toBeGreaterThanOrEqual(0);
  }, 120_000);
});
