// U-graph: connected components on a reader's edge list, read either way round, checked against a
// union-find written here, which shares no code with the kernel's depth-first labelling.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'connected-components';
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

/** Union-find over the rows: [components, largest]. */
function reference(rows: number[][]): [number, number] {
  const ids = idsOf(rows);
  const up = new Map(ids.map((v) => [v, v]));
  const find = (v: number): number => { while (up.get(v) !== v) v = up.get(v)!; return v; };
  for (const [a, b] of rows) up.set(find(a), find(b));
  const size = new Map<number, number>();
  for (const v of ids) size.set(find(v), (size.get(find(v)) ?? 0) + 1);
  return [size.size, Math.max(...size.values())];
}

describe('U-graph: connected components on a reader\'s edges', () => {
  it('random sparse tables: the components and the largest are the union-find\'s', async () => {
    for (const seed of [1, 2, 3]) {
      const rnd = mulberry32(seed);
      const rows = Array.from({ length: 90 }, () => [Math.floor(rnd() * 150), Math.floor(rnd() * 150), 1]);
      const [k, largest] = reference(rows);
      const r = await readouts(rows);
      expect(r.Input).toBe(`your data, ${idsOf(rows).length} vertices and 90 edges`);
      expect(r.Components).toBe(String(k));
      expect(r.Largest).toBe(`${largest} vertices`);
    }
  }, 120_000);

  it('edges count either way round: a chain listed backwards is one component, a self-loop alone its own', async () => {
    const r = await readouts([[2, 1, 1], [3, 2, 1], [9, 9, 1]]);
    expect(r.Input).toBe('your data, 4 vertices and 3 edges');
    expect([r.Components, r.Largest]).toEqual(['2', '3 vertices']);
  }, 120_000);

  it('the density control and the vertex count change nothing on your edges', async () => {
    const rows = [[1, 2, 1], [3, 4, 1], [4, 5, 1]];
    expect(await readouts(rows, { n: 8, edgesPerVertex: 3 })).toEqual(await readouts(rows));
  }, 120_000);
});
