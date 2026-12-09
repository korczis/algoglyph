// U-graph: sugiyama-layout on a reader's edge list (ADR 0010).
// The layered drawing checked on a reader's directed edges against a longest-path layering
// written here (memoised recursion over in-edges): on a DAG the layers are the most vertices on a
// chain, no edge is reversed or runs against the layers, and the dummy nodes are Σ (span − 1) over
// the edges; on a cycle the depth-first search reverses an edge and the layering is still clean.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'sugiyama-layout';
const decl = ENTRIES.find((e) => e.id === ID)!.data[0];
const table = (rows: number[][]): DataTable => {
  const r = parseData(decl, ['from,to,weight', ...rows.map((x) => x.join(','))].join('\n'));
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.table;
};

/** The plate on the rows, run to the end of its first run: its last readouts. */
async function readouts(rows: number[][], over: Params = {}): Promise<Record<string, string>> {
  const plate = (await loadPlate(ID))!;
  const pace = plate.params.find((p) => p.key === 'pace');
  const params: Params = { ...defaults(plate), shape: optionValue('edges'), loop: false,
    ...(pace?.kind === 'range' ? { pace: pace.max } : {}), ...over };
  const t = table(rows);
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
  // a few frames past the end, so the readouts of the finished run are published
  for (let i = 0; i < 12; i++) sim.draw();
  return Object.fromEntries(out.map((r) => [r.label, r.value]));
}

/** The distinct ids in ascending order: vertex k is the k-th of them (the entry's note). */
const idsOf = (rows: number[][]) => [...new Set(rows.flatMap((r) => [r[0], r[1]]))].sort((a, b) => a - b);
/** The rows with their ids replaced by vertex numbers. */
const indexed = (rows: number[][]) => {
  const at = new Map(idsOf(rows).map((id, i) => [id, i]));
  return rows.map(([u, v, w]) => [at.get(u)!, at.get(v)!, w]);
};
/** m random rows over the ids 10·0 … 10·(n − 1) (gaps in the ids), no self-loop unless asked. */
function randomRows(seed: number, n: number, m: number, weight: (rnd: () => number) => number, loops = false): number[][] {
  const rnd = mulberry32(seed);
  const rows: number[][] = [];
  while (rows.length < m) {
    const u = Math.floor(rnd() * n); const v = Math.floor(rnd() * n);
    if (u === v && !loops) continue;
    rows.push([10 * u, 10 * v, weight(rnd)]);
  }
  return rows;
}

/** Layer of every vertex by longest path from the sources over directed rows of a DAG. */
function layers(rows: number[][], n: number): number[] {
  const memo = new Array<number>(n).fill(-1);
  const f = (v: number): number => {
    if (memo[v] >= 0) return memo[v];
    let best = 0;
    for (const [u, w] of rows) if (w === v && u !== v) best = Math.max(best, f(u) + 1);
    return (memo[v] = best);
  };
  return Array.from({ length: n }, (_, v) => f(v));
}
/** m random rows of a DAG: every edge from a smaller id to a larger, so reading them backwards changes the layering. */
function dagRows(seed: number, n: number, m: number): number[][] {
  return randomRows(seed, n, m, () => 1).map(([u, v, w]) => (u < v ? [u, v, w] : [v, u, w]));
}

describe(`U-graph: ${ID} on a reader's edges`, () => {
  it('the Input select offers your edges beside the seeded shapes', async () => {
    const sel = (await loadPlate(ID))!.params.find((p) => p.key === 'shape');
    expect(sel?.kind).toBe('select');
    expect(sel?.kind === 'select' ? sel.options.map((o) => o.value) : []).toContain(optionValue('edges'));
  });
  it('random DAGs: the layers and the dummy nodes are the longest-path layering\'s', async () => {
    for (const seed of [1, 2, 3, 4]) {
      const rows = dagRows(seed, 40, 70);
      const n = idsOf(rows).length;
      const at = indexed(rows);
      const L = layers(at, n);
      const r = await readouts(rows);
      expect(r.Input).toBe(`your data, ${n} vertices and 70 directed edges`);
      expect(r.Layers, `seed ${seed}`).toBe(String(Math.max(...L) + 1));
      expect(r['Dummy nodes'], `seed ${seed}`).toBe(String(at.reduce((a, [u, v]) => a + L[v] - L[u] - 1, 0)));
      expect(r['Edges reversed to break cycles']).toBe('0');
      expect(r['Edges against the layer order']).toBe('0');
      const [before, after] = r.Crossings.match(/\d+/g)!.map(Number);
      expect(after).toBeLessThanOrEqual(before);
    }
  }, 120_000);

  it('edges are directed: a fan read forwards needs no dummy node, read backwards four', async () => {
    // 1 → 2, 3, 4 and 4 → 5 → 6: layers 0, 1, 1, 1, 2, 3, every edge spanning one layer
    const fan = [[1, 2, 1], [1, 3, 1], [1, 4, 1], [4, 5, 1], [5, 6, 1]];
    const r = await readouts(fan);
    expect(r.Layers).toBe('4');
    expect(r['Dummy nodes']).toBe('0');
    // backwards 2 and 3 are sources in layer 0 and 1 sits in layer 3 under 6 → 5 → 4: 2 → 1 and
    // 3 → 1 each span three layers, two dummy nodes apiece
    const back = await readouts(fan.map(([u, v, w]) => [v, u, w]));
    expect(back.Layers).toBe('4');
    expect(back['Dummy nodes']).toBe('4');
  }, 120_000);

  it('a cycle in your edges is broken by reversing an edge, and the layering stays clean', async () => {
    const r = await readouts([[1, 2, 1], [2, 3, 1], [3, 1, 1], [3, 4, 1]]);
    expect(r['Edges reversed to break cycles']).toBe('1');
    expect(r['Edges against the layer order']).toBe('0');
    // a self-loop is a back edge of its own, counted as reversed and left out of the layering
    const loop = await readouts([[1, 2, 1], [2, 3, 1], [3, 1, 1], [3, 4, 1], [5, 5, 1]]);
    expect(loop['Edges reversed to break cycles']).toBe('2');
    expect(loop['Edges against the layer order']).toBe('0');
  }, 120_000);

  it('the weight is not used, and the vertex count and cross-holdings change nothing on your edges', async () => {
    const rows = randomRows(5, 20, 40, (r) => Math.floor(r() * 100));
    const base = await readouts(rows);
    expect(await readouts(rows.map(([u, v]) => [u, v, 1]), { n: 4, crossHoldings: 12 })).toEqual(base);
  }, 120_000);
});
