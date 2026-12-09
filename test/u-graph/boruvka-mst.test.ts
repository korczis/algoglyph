// U-graph: Borůvka's spanning forest on a reader's edge list, read either way round, checked against the reverse-delete
// algorithm written here (heaviest edges dropped first while the graph stays joined), which shares
// no code with the kernel or the other spanning-tree kernels.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'boruvka-mst';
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

/** Reverse-delete, written here: heaviest rows first, each dropped while its ends stay joined without it. */
function reference(rows: number[][]): [number, number] {
  const keep = rows.map(([a, b]) => a !== b);
  const joined = (a: number, b: number) => {
    const seen = new Set([a]); const stack = [a];
    while (stack.length) {
      const u = stack.pop()!;
      rows.forEach(([x, y], i) => {
        if (!keep[i]) return;
        const w = x === u ? y : y === u ? x : NaN;
        if (!Number.isNaN(w) && !seen.has(w)) { seen.add(w); stack.push(w); }
      });
    }
    return seen.has(b);
  };
  const order = rows.map((_, i) => i).sort((i, j) => rows[j][2] - rows[i][2]);
  for (const i of order) {
    if (!keep[i]) continue;
    keep[i] = false;
    if (!joined(rows[i][0], rows[i][1])) keep[i] = true;
  }
  const tree = rows.filter((_, i) => keep[i]);
  return [tree.length, tree.reduce((s, r) => s + r[2], 0)];
}

function weightedRows(seed: number, n: number, m: number): number[][] {
  const rnd = mulberry32(seed);
  return Array.from({ length: m }, () => [Math.floor(rnd() * n) * 5, Math.floor(rnd() * n) * 5, Math.floor(rnd() * 60) - 20]);
}

describe('U-graph: Borůvka\'s spanning forest on a reader\'s edges', () => {
  it('random tables with signed weights, some in pieces: the forest\'s edges and weight are reverse-delete\'s', async () => {
    for (const [seed, n, m] of [[1, 40, 90], [2, 60, 70], [3, 30, 120]]) {
      const rows = weightedRows(seed, n, m);
      const [edges, weight] = reference(rows);
      const r = await readouts(rows);
      expect(r.Input).toBe(`your data, ${idsOf(rows).length} vertices and ${m} edges`);
      expect(r['Spanning forest'], `seed ${seed}`).toBe(`${edges} edges, weight ${weight}`);
    }
  }, 120_000);

  it('the weights are the costs: a triangle drops its heavy edge, whichever way its rows run', async () => {
    const r = await readouts([[1, 2, 1], [3, 2, 1], [1, 3, 10]]);
    expect(r['Spanning forest']).toBe('2 edges, weight 2');
    expect((await readouts([[1, 2, 10], [3, 2, 1], [1, 3, 1]]))['Spanning forest']).toBe('2 edges, weight 2');
    // a chain listed backwards is still spanned
    expect((await readouts([[2, 1, 4], [3, 2, 5]]))['Spanning forest']).toBe('2 edges, weight 9');
  }, 120_000);

  it('the weight control and the vertex count change nothing on your edges', async () => {
    const rows = weightedRows(5, 12, 30);
    expect(await readouts(rows, { n: 4, maxWeight: 99 })).toEqual(await readouts(rows));
  }, 120_000);
});
