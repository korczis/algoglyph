// U-graph: Yen's k shortest loopless paths on a reader's edge list, checked against every simple
// path from the smallest id to the largest, enumerated here by brute force and sorted by cost.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'yen-k-shortest';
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

/** Every simple path's cost from the smallest id to the largest, over directed rows (parallel rows are different paths). */
function allCosts(rows: number[][]): number[] {
  const ids = idsOf(rows);
  const s = ids[0]; const t = ids[ids.length - 1];
  const costs: number[] = [];
  const on = new Set([s]);
  const walk = (u: number, c: number) => {
    if (u === t) { costs.push(c); return; }
    for (const [a, b, w] of rows) {
      if (a !== u || on.has(b)) continue;
      on.add(b); walk(b, c + w); on.delete(b);
    }
  };
  walk(s, 0);
  return costs.sort((a, b) => a - b);
}

function smallRows(seed: number, n: number, m: number): number[][] {
  const rnd = mulberry32(seed);
  return Array.from({ length: m }, () => [Math.floor(rnd() * n) * 2 + 1, Math.floor(rnd() * n) * 2 + 1, Math.floor(rnd() * 9)]);
}

describe('U-graph: Yen\'s k shortest paths on a reader\'s edges', () => {
  it('random small digraphs: the k costs are the k smallest of every simple path, at k 3 and 8', async () => {
    for (const seed of [1, 2, 3, 4]) {
      const rows = smallRows(seed, 8, 26);
      const costs = allCosts(rows);
      for (const k of [3, 8]) {
        const r = await readouts(rows, { k });
        if (!costs.length) { expect(r['Paths found']).toBe('0 (target not reachable)'); continue; }
        const want = costs.slice(0, k);
        expect(r['Paths found'], `seed ${seed} k ${k}`).toBe(`${want.length} of ${k} asked`);
        expect(r['Path costs'], `seed ${seed} k ${k}`).toBe(want.join(', '));
      }
    }
  }, 120_000);

  it('edges are directed and weighted: a reversed chain has no path, and the cheap long way comes first', async () => {
    const chain = [[1, 2, 1], [2, 3, 1]];
    expect((await readouts(chain))['Path costs']).toBe('2');
    expect((await readouts(chain.map(([u, v, w]) => [v, u, w])))['Paths found']).toBe('0 (target not reachable)');
    // the direct edge costs 10, the three-edge way 3: weights read as 1 would put the direct edge first
    const r = await readouts([[1, 9, 10], [1, 2, 1], [2, 3, 1], [3, 9, 1]]);
    expect(r['Path costs']).toBe('3, 10');
    expect(r['Paths found']).toBe('2 of 3 asked');
  }, 120_000);

  it('the vertex count changes nothing on your edges', async () => {
    const rows = smallRows(7, 8, 24);
    expect(await readouts(rows, { n: 4 })).toEqual(await readouts(rows));
  }, 120_000);
});
