// U-graph: a depth-first topological sort on a reader's edge list, checked here against the edges
// themselves: on a DAG every listed vertex follows all of its predecessors and no edge points
// backward; on a table of disjoint directed cycles exactly one edge of each points backward.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'topological-sort';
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

function dagRows(seed: number, n: number, m: number): number[][] {
  const rnd = mulberry32(seed);
  const order = Array.from({ length: n }, (_, i) => 3 * i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return Array.from({ length: m }, () => {
    const a = Math.floor(rnd() * n); const b = Math.floor(rnd() * n);
    return [order[Math.min(a, b)], order[Math.max(a, b)], 1];
  }).filter(([u, v]) => u !== v);
}

describe('U-graph: topological sort on a reader\'s edges', () => {
  it('random DAGs in a shuffled id order: the order shown is a valid start and no edge points backward', async () => {
    for (const seed of [1, 2, 3]) {
      const rows = dagRows(seed, 60, 120);
      const ids = idsOf(rows);
      const r = await readouts(rows);
      expect(r.Input).toBe(`your data, ${ids.length} vertices and ${rows.length} directed edges`);
      // each edge is examined once, from its tail, whatever order the search takes
      expect(r['Edges examined']).toBe(String(rows.length));
      expect(r['Edges pointing backward']).toBe('0');
      const shown = r.Order.replace(', ...', '').split(', ').map((x) => ids[Number(x)]);
      expect(shown.length).toBe(Math.min(6, ids.length));
      // each shown vertex has every predecessor shown before it
      shown.forEach((v, i) => {
        for (const [a, b] of rows) if (b === v) expect(shown.slice(0, i), `${a} → ${v}`).toContain(a);
      });
    }
  }, 120_000);

  it('a table with cycles has no order: one backward edge per disjoint cycle, and a self-loop is not counted', async () => {
    expect((await readouts([[1, 2, 1], [2, 3, 1], [3, 1, 1]]))['Edges pointing backward']).toBe('1');
    expect((await readouts([[1, 2, 1], [2, 1, 1], [5, 6, 1], [6, 7, 1], [7, 8, 1], [8, 5, 1], [9, 9, 1]]))['Edges pointing backward']).toBe('2');
    expect((await readouts([[1, 1, 1], [1, 2, 1]]))['Edges pointing backward']).toBe('0');
  }, 120_000);

  it('edges are directed: a chain comes out in its own order, reversed in the reverse one', async () => {
    const chain = [[1, 2, 1], [2, 3, 1]];
    expect((await readouts(chain)).Order).toBe('0, 1, 2');
    expect((await readouts(chain.map(([u, v, w]) => [v, u, w]))).Order).toBe('2, 1, 0');
  }, 120_000);
});
