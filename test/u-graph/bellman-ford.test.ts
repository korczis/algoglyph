// U-graph: Bellman–Ford on a reader's edge list, signed weights and all, checked against
// Floyd–Warshall written here (every pair through every intermediate vertex), which shares no code
// with the kernel: the source's row gives the distances, and a negative diagonal entry the source
// reaches is a negative cycle.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'bellman-ford';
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

/** Floyd–Warshall over the directed rows: [d, ids], d[i][j] the shortest i → j length. */
function allPairs(rows: number[][]): [number[][], number[]] {
  const ids = idsOf(rows);
  const at = new Map(ids.map((v, i) => [v, i]));
  const n = ids.length;
  const d = ids.map((_, i) => ids.map((__, j) => (i === j ? 0 : Infinity)));
  for (const [u, v, w] of rows) d[at.get(u)!][at.get(v)!] = Math.min(d[at.get(u)!][at.get(v)!], w);
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];
  }
  return [d, ids];
}

/** From the smallest id: null when a negative cycle is reachable, else [farthest, reached]. */
function reference(rows: number[][]): [number, number] | null {
  const [d] = allPairs(rows);
  const fin = d[0].map((x, v) => [x, v]).filter(([x]) => Number.isFinite(x));
  if (fin.some(([, v]) => d[v][v] < 0)) return null;
  return [Math.max(...fin.map(([x]) => x)), fin.length];
}

/** Signed weights with no negative cycle: w = c + p(u) − p(v), c ≥ 0, sums to c around any cycle. */
function potentialRows(seed: number, n: number, m: number): number[][] {
  const rnd = mulberry32(seed);
  const p = Array.from({ length: n }, () => Math.floor(rnd() * 40));
  return Array.from({ length: m }, () => {
    const u = Math.floor(rnd() * n); const v = Math.floor(rnd() * n);
    return [3 * u + 7, 3 * v + 7, Math.floor(rnd() * 12) + p[u] - p[v]];
  });
}

describe('U-graph: Bellman–Ford on a reader\'s edges', () => {
  it('signed weights with no negative cycle: the farthest distance and the reach are Floyd–Warshall\'s', async () => {
    for (const seed of [3, 4, 5]) {
      const rows = potentialRows(seed, 40, 90);
      expect(rows.some((r) => r[2] < 0)).toBe(true);
      const ref = reference(rows)!;
      expect(ref).not.toBeNull();
      const r = await readouts(rows);
      expect(r.Input).toBe(`your data, ${idsOf(rows).length} vertices and 90 directed edges`);
      expect(r.Result).toBe(`no negative cycle; ${ref[1]} reached`);
      expect(r.Farthest).toBe(`${ref[0]} from the source`);
      expect(r['Negative cycle']).toBeUndefined();
    }
  }, 120_000);

  it('a reachable negative cycle is named, and its edges in the table weigh less than nothing', async () => {
    const rows = [...potentialRows(8, 30, 60), [7, 10, 2], [10, 13, -9], [13, 7, 3]];
    expect(reference(rows)).toBeNull();
    const r = await readouts(rows);
    expect(r.Result).toBeUndefined();
    const m = /^(\d+) vertices: ([\d → ]+)$/.exec(r['Negative cycle']);
    expect(m).not.toBeNull();
    const ids = idsOf(rows);
    const cyc = m![2].split(' → ').map((x) => ids[Number(x)]);
    expect(cyc.length).toBe(Number(m![1]));
    // around the named cycle, the lightest row from each vertex to the next sums below zero
    let sum = 0;
    for (let i = 0; i < cyc.length; i++) {
      const u = cyc[i]; const v = cyc[(i + 1) % cyc.length];
      const ws = rows.filter((x) => x[0] === u && x[1] === v).map((x) => x[2]);
      expect(ws.length, `${u} → ${v} is an edge of the table`).toBeGreaterThan(0);
      sum += Math.min(...ws);
    }
    expect(sum).toBeLessThan(0);
  }, 120_000);

  it('a negative cycle the source cannot reach changes nothing, as Floyd–Warshall says', async () => {
    const rows = [[1, 2, 4], [2, 3, 1], [20, 21, -5], [21, 20, 1]];
    expect(reference(rows)).toEqual([5, 3]);
    const r = await readouts(rows);
    expect(r.Result).toBe('no negative cycle; 3 reached');
    expect(r.Farthest).toBe('5 from the source');
  }, 120_000);

  it('edges are directed and weighted: a chain reversed reaches only the source; weights read as 1 would hide the cycle', async () => {
    const chain = [[1, 2, 5], [2, 3, 5]];
    expect((await readouts(chain)).Farthest).toBe('10 from the source');
    const back = await readouts(chain.map(([u, v, w]) => [v, u, w]));
    expect(back.Result).toBe('no negative cycle; 1 reached');
    expect(back.Farthest).toBe('0 from the source');
    expect((await readouts([[1, 2, 1], [2, 3, -3], [3, 2, 1]]))['Negative cycle']).toMatch(/^2 vertices: (1 → 2|2 → 1)$/);
  }, 120_000);

  it('the planted cycle\'s weight and the vertex count change nothing on your edges', async () => {
    const rows = potentialRows(11, 20, 40);
    expect(await readouts(rows, { n: 4, cycleWeight: -90 })).toEqual(await readouts(rows));
  }, 120_000);
});
