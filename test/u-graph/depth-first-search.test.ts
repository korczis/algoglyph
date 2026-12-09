// U-graph: depth-first search on a reader's edge list, checked against reachability found here by a
// queue from every vertex, which shares no code with the kernel's stack: a vertex roots a tree of
// the forest exactly when no earlier root reaches it, and back edges exist exactly when a vertex
// reaches itself.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'depth-first-search';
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

/** The ids each id reaches by one edge or more, by a queue from each one. */
function reaches(rows: number[][]): Map<number, Set<number>> {
  const out = new Map<number, Set<number>>();
  for (const v of idsOf(rows)) {
    const seen = new Set<number>(); const queue = [v];
    for (let h = 0; h < queue.length; h++) for (const [a, b] of rows) if (a === queue[h] && !seen.has(b)) { seen.add(b); queue.push(b); }
    out.set(v, seen);
  }
  return out;
}

/** [trees of the forest grown from the ids in ascending order, whether some directed cycle exists]. */
function reference(rows: number[][]): [number, boolean] {
  const ids = idsOf(rows);
  const r = reaches(rows);
  const visited = new Set<number>();
  let trees = 0;
  for (const v of ids) {
    if (visited.has(v)) continue;
    trees++;
    visited.add(v);
    for (const x of r.get(v)!) visited.add(x);
  }
  return [trees, ids.some((v) => r.get(v)!.has(v))];
}

describe('U-graph: depth-first search on a reader\'s edges', () => {
  it('random digraphs: the trees of the forest, and whether any back edge exists, are the reachability\'s', async () => {
    for (const seed of [1, 2, 3, 4]) {
      const rnd = mulberry32(seed);
      // sparse, and some with forward edges only (no cycle at all)
      const acyclic = seed % 2 === 0;
      const rows = Array.from({ length: 70 }, () => {
        const a = Math.floor(rnd() * 80); const b = Math.floor(rnd() * 80);
        return acyclic ? [Math.min(a, b), Math.max(a, b) + 1, 1] : [a, b, 1];
      });
      const [trees, cyclic] = reference(rows);
      const r = await readouts(rows);
      expect(r['Trees in the forest'], `seed ${seed}`).toBe(String(trees));
      expect(r['Back edges'] !== '0', `seed ${seed}`).toBe(cyclic);
    }
  }, 120_000);

  it('hand-counted back edges: one per directed cycle, a self-loop one, none on a DAG', async () => {
    expect((await readouts([[1, 2, 1], [2, 3, 1], [3, 4, 1], [4, 1, 1]]))['Back edges']).toBe('1');
    expect((await readouts([[1, 2, 1], [2, 1, 1], [5, 6, 1], [6, 7, 1], [7, 5, 1]]))['Back edges']).toBe('2');
    expect((await readouts([[1, 1, 1], [1, 2, 1]]))['Back edges']).toBe('1');
    expect((await readouts([[1, 2, 1], [1, 3, 1], [2, 3, 1]]))['Back edges']).toBe('0');
  }, 120_000);

  it('edges are directed: a chain is one tree one way and three trees reversed', async () => {
    const chain = [[1, 2, 1], [2, 3, 1]];
    expect((await readouts(chain))['Trees in the forest']).toBe('1');
    expect((await readouts(chain.map(([u, v, w]) => [v, u, w])))['Trees in the forest']).toBe('3');
  }, 120_000);
});
