// U-graph: Tarjan's strong components on a reader's edge list, checked against strong components found here by
// mutual reachability (a queue from every vertex), which shares no code with the kernel.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'tarjan-scc';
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

/** Strong components by mutual reachability, each id's reach found by a queue: [count, largest]. */
function reference(rows: number[][]): [number, number] {
  const ids = idsOf(rows);
  const reach = new Map<number, Set<number>>();
  for (const v of ids) {
    const seen = new Set([v]); const queue = [v];
    for (let h = 0; h < queue.length; h++) for (const [a, b] of rows) if (a === queue[h] && !seen.has(b)) { seen.add(b); queue.push(b); }
    reach.set(v, seen);
  }
  const placed = new Set<number>(); const sizes: number[] = [];
  for (const v of ids) {
    if (placed.has(v)) continue;
    const comp = ids.filter((w) => reach.get(v)!.has(w) && reach.get(w)!.has(v));
    for (const w of comp) placed.add(w);
    sizes.push(comp.length);
  }
  return [sizes.length, Math.max(...sizes)];
}

function digraphRows(seed: number, n: number, m: number): number[][] {
  const rnd = mulberry32(seed);
  // mostly forward, some backward, so that the components are of many sizes
  return Array.from({ length: m }, () => {
    const a = Math.floor(rnd() * n); const b = Math.floor(rnd() * n);
    return rnd() < 0.8 ? [Math.min(a, b) * 2, Math.max(a, b) * 2, 1] : [Math.max(a, b) * 2, Math.min(a, b) * 2, 1];
  });
}

describe('U-graph: Tarjan\'s strong components on a reader\'s edges', () => {
  it('random digraphs: the strong components and the largest are mutual reachability\'s', async () => {
    for (const seed of [1, 2, 3, 4]) {
      const rows = digraphRows(seed, 70, 110);
      const [k, largest] = reference(rows);
      const r = await readouts(rows);
      expect(r.Input).toBe(`your data, ${idsOf(rows).length} vertices and 110 directed edges`);
      expect(r['Strong components'], `seed ${seed}`).toBe(String(k));
      expect(r.Largest, `seed ${seed}`).toBe(`${largest} vertices`);
      expect(r['Edges into a later-popped component']).toBe('0');
    }
  }, 120_000);

  it('edges are directed, not two-way: a chain is three components, closed into a cycle one', async () => {
    const chain = [[1, 2, 1], [2, 3, 1]];
    expect((await readouts(chain))['Strong components']).toBe('3');
    expect((await readouts([...chain, [3, 1, 1]]))['Strong components']).toBe('1');
    // the same three edges with the last one turned round close no cycle
    expect((await readouts([...chain, [1, 3, 1]]))['Strong components']).toBe('3');
  }, 120_000);

  it('the two-way share and the vertex count change nothing on your edges', async () => {
    const rows = digraphRows(9, 20, 30);
    expect(await readouts(rows, { n: 6, reciprocity: 1 })).toEqual(await readouts(rows));
  }, 120_000);
});
