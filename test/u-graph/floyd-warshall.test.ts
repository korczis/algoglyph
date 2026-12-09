// U-graph: Floyd–Warshall on a reader's edge list, signed weights and all, checked against
// Bellman–Ford written here and run from every vertex, which shares no code with the kernel.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'floyd-warshall';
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

/** Bellman–Ford from every vertex over the directed rows: the distance matrix, and whether a negative cycle exists. */
function reference(rows: number[][]): { d: number[][]; negative: boolean } {
  const ids = idsOf(rows);
  const at = new Map(ids.map((v, i) => [v, i]));
  const n = ids.length;
  let negative = false;
  const d = ids.map((_, s) => {
    const dist = ids.map((__, v) => (v === s ? 0 : Infinity));
    for (let round = 0; round < n; round++) {
      for (const [u, v, w] of rows) if (dist[at.get(u)!] + w < dist[at.get(v)!]) dist[at.get(v)!] = dist[at.get(u)!] + w;
    }
    // one more round that still improves means a cycle of negative length
    for (const [u, v, w] of rows) if (dist[at.get(u)!] + w < dist[at.get(v)!]) negative = true;
    return dist;
  });
  return { d, negative };
}

function potentialRows(seed: number, n: number, m: number): number[][] {
  const rnd = mulberry32(seed);
  const p = Array.from({ length: n }, () => Math.floor(rnd() * 50));
  return Array.from({ length: m }, () => {
    const u = Math.floor(rnd() * n); const v = Math.floor(rnd() * n);
    return [11 * u, 11 * v, Math.floor(rnd() * 20) + p[u] - p[v]];
  });
}

describe('U-graph: Floyd–Warshall on a reader\'s edges', () => {
  it('signed weights, no negative cycle: the finite pairs, the longest and the sum are Bellman–Ford\'s', async () => {
    for (const seed of [1, 2, 3]) {
      const rows = potentialRows(seed, 30, 70);
      const { d, negative } = reference(rows);
      expect(negative).toBe(false);
      const fin = d.flat().filter(Number.isFinite);
      const r = await readouts(rows);
      expect(r['Finite distances']).toBe(`${fin.length} of ${d.length * d.length} pairs`);
      expect(r['Longest finite distance']).toBe(Math.max(0, ...fin).toLocaleString('en'));
      expect(r['Sum of finite distances']).toBe(fin.reduce((a, b) => a + b, 0).toLocaleString('en'));
      expect(r['Negative cycle']).toBe('none');
    }
  }, 120_000);

  it('a negative cycle is found, and with the weights read as lengths only', async () => {
    const rows = [...potentialRows(5, 20, 40), [0, 11, 3], [11, 22, -10], [22, 0, 2]];
    expect(reference(rows).negative).toBe(true);
    expect((await readouts(rows))['Negative cycle']).toBe('yes');
    expect((await readouts(rows.map(([u, v, w]) => [u, v, Math.abs(w)])))['Negative cycle']).toBe('none');
  }, 120_000);

  it('edges are directed, not two-way: a chain has 6 finite pairs of 9, and one negative edge is no cycle', async () => {
    const r = await readouts([[1, 2, 1], [2, 3, -10]]);
    expect(r['Finite distances']).toBe('6 of 9 pairs');
    expect(r['Negative cycle']).toBe('none');
    expect(r['Sum of finite distances']).toBe('-18');
  }, 120_000);

  it('past 60 ids only the edges among the first 60 are kept, and the readout says so', async () => {
    const rows = Array.from({ length: 70 }, (_, i) => [i, i + 1, 1]);
    const r = await readouts(rows);
    expect(r.Input).toBe('your data, 60 vertices and 59 directed edges; the first 60 ids of 71 kept, 11 edges to the rest left out');
    expect(r['Longest finite distance']).toBe('59');
  }, 120_000);
});
