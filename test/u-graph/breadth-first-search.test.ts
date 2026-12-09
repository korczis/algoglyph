// U-graph: breadth-first search on a reader's edge list, checked against hop counts found here by
// rounds of relaxing every edge by one hop (Bellman–Ford at unit lengths), which shares no code
// with the kernel's queue.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'breadth-first-search';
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

/** Hops from the smallest id over directed rows, by rounds of relaxing every row: [farthest, reached]. */
function reference(rows: number[][]): [number, number] {
  const ids = idsOf(rows);
  const hops = new Map(ids.map((v) => [v, Infinity]));
  hops.set(ids[0], 0);
  for (let round = 0; round < ids.length; round++) for (const [u, v] of rows) if (hops.get(u)! + 1 < hops.get(v)!) hops.set(v, hops.get(u)! + 1);
  const fin = [...hops.values()].filter(Number.isFinite);
  return [Math.max(...fin), fin.length];
}

describe('U-graph: breadth-first search on a reader\'s edges', () => {
  it('a random digraph: the reach and the farthest hop count are the relaxation\'s', async () => {
    for (const seed of [1, 2, 3]) {
      const rnd = mulberry32(seed);
      const rows = Array.from({ length: 150 }, () => [Math.floor(rnd() * 90) * 3, Math.floor(rnd() * 90) * 3, Math.floor(rnd() * 50)]);
      const [far, reached] = reference(rows);
      const r = await readouts(rows);
      expect(r.Input).toBe(`your data, ${idsOf(rows).length} vertices and 150 directed edges`);
      expect(r.Reached).toBe(`${reached} vertices`);
      expect(r.Farthest).toBe(`${far} hops from the source`);
    }
  }, 120_000);

  it('edges are directed: a chain listed one way reaches every vertex, reversed only the source', async () => {
    const chain = [[1, 2, 1], [2, 3, 1]];
    const r = await readouts(chain);
    expect([r.Reached, r.Farthest]).toEqual(['3 vertices', '2 hops from the source']);
    const back = await readouts(chain.map(([u, v, w]) => [v, u, w]));
    expect([back.Reached, back.Farthest]).toEqual(['1 vertices', '0 hops from the source']);
  }, 120_000);

  it('the weights are read but not used: hops stay hops whatever the weights', async () => {
    const rows = [[1, 2, 1], [1, 3, 100], [3, 4, 1], [2, 4, 1000]];
    const a = await readouts(rows);
    const b = await readouts(rows.map(([u, v], i) => [u, v, -7 * i]));
    expect(a.Farthest).toBe('2 hops from the source');
    expect(b).toEqual(a);
  }, 120_000);
});
