// U-graph: Dijkstra on a reader's edge list, checked against Bellman–Ford written here (n − 1
// rounds of relaxing every edge), which shares no code with the kernel or its heap.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const decl = ENTRIES.find((e) => e.id === 'dijkstra')!.data[0];
const table = (rows: number[][]): DataTable => {
  const r = parseData(decl, ['from,to,weight', ...rows.map((x) => x.join(','))].join('\n'));
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.table;
};

/** The plate on the table, run to the end of its first run: its last readouts. */
async function readouts(t: DataTable, over: Params = {}): Promise<Record<string, string>> {
  const plate = (await loadPlate('dijkstra'))!;
  const pace = plate.params.find((p) => p.key === 'pace');
  const params: Params = { ...defaults(plate), shape: optionValue('edges'), loop: false,
    ...(pace?.kind === 'range' ? { pace: pace.max } : {}), ...over };
  let rows: Stat[] = [];
  const ground = GROUNDS.dark;
  const ctx: PlateContext = {
    width: 800, height: 500, params, seed: 3, rnd: mulberry32(3), theme: 'dark', bg: ground.bg, fg: ground.fg,
    thumbnail: false, palette: () => lookupPalette('spectral'), stats(r) { rows = r; }, chart() {},
    data: (id) => (id === 'edges' ? t : null),
  };
  const sim = plate.create(p5Stub(), ctx);
  sim.setup();
  for (let i = 0; i < 20000 && !sim.pace?.().done; i++) sim.draw();
  // one more frame past the end, so the readouts of the finished run are published
  for (let i = 0; i < 12; i++) sim.draw();
  return Object.fromEntries(rows.map((r) => [r.label, r.value]));
}

/** Bellman–Ford from the smallest id over directed edges: [farthest finite distance, vertices reached]. */
function reference(rows: number[][]): [number, number] {
  const ids = [...new Set(rows.flatMap((r) => [r[0], r[1]]))].sort((a, b) => a - b);
  const dist = new Map(ids.map((v) => [v, Infinity]));
  dist.set(ids[0], 0);
  for (let round = 1; round < ids.length; round++) {
    for (const [u, v, w] of rows) if (dist.get(u)! + w < dist.get(v)!) dist.set(v, dist.get(u)! + w);
  }
  const fin = [...dist.values()].filter(Number.isFinite);
  return [Math.max(...fin), fin.length];
}

describe('U-graph: Dijkstra on a reader\'s edges', () => {
  it('a random directed graph: the farthest distance and the reach equal Bellman–Ford\'s', async () => {
    const rnd = mulberry32(17);
    // ids with gaps and out of order, some unreachable from the smallest
    const rows = Array.from({ length: 160 }, () => [10 * Math.floor(rnd() * 50), 10 * Math.floor(rnd() * 50), Math.floor(rnd() * 20)]);
    const [far, reached] = reference(rows);
    const r = await readouts(table(rows));
    expect(r.Input).toMatch(/^your data, \d+ vertices and 160 directed edges$/);
    expect(r['Farthest settled']).toBe(`distance ${far}, ${reached} reached`);
  }, 120_000);

  it('edges are directed: a chain listed one way reaches every vertex, reversed only the source', async () => {
    const chain = [[1, 2, 1], [2, 3, 1], [3, 4, 1]];
    expect((await readouts(table(chain)))['Farthest settled']).toBe('distance 3, 4 reached');
    expect((await readouts(table(chain.map(([u, v, w]) => [v, u, w]))))['Farthest settled']).toBe('distance 0, 1 reached');
  }, 120_000);

  it('past 400 ids only the edges among the first 400 are kept, and the readout says so', async () => {
    const rows = Array.from({ length: 450 }, (_, i) => [i, i + 1, 1]);
    const r = await readouts(table(rows));
    expect(r.Input).toBe('your data, 400 vertices and 399 directed edges; the first 400 ids of 451 kept, 51 edges to the rest left out');
    expect(r['Farthest settled']).toBe('distance 399, 400 reached');
  }, 120_000);

  it('the weight control and the vertex count change nothing on your edges', async () => {
    const rows = [[0, 1, 4], [0, 2, 1], [2, 1, 1], [1, 3, 5]];
    const base = await readouts(table(rows));
    expect(base['Farthest settled']).toBe('distance 7, 4 reached');
    expect(await readouts(table(rows), { n: 4, maxWeight: 1 })).toEqual(base);
  }, 120_000);
});
