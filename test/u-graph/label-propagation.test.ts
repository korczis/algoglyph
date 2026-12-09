// U-graph: label-propagation on a reader's edge list (ADR 0010).
// Label propagation checked on planted communities and against properties computed here: on
// disjoint cliques every clique settles on one label (and the modularity of that partition is
// worked out from its definition, Σ l_c / m − (d_c / 2m)²), and on any graph a label never
// crosses from one connected piece to another, so the labels in use are at least the pieces,
// which a union–find written here counts.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'label-propagation';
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

/** Rows of k disjoint cliques of `size` vertices, each pair listed once with the smaller id first. */
function cliques(k: number, size: number): number[][] {
  const rows: number[][] = [];
  for (let c = 0; c < k; c++) for (let i = 0; i < size; i++) for (let j = i + 1; j < size; j++) rows.push([100 * c + i, 100 * c + j, 1]);
  return rows;
}
/** Modularity of the partition `group` over undirected rows, from its definition. */
function modularity(rows: number[][], group: number[]): number {
  const m = rows.length;
  const inside = new Map<number, number>(); const deg = new Map<number, number>();
  for (const [u, v] of rows) {
    if (group[u] === group[v]) inside.set(group[u], (inside.get(group[u]) ?? 0) + 1);
    deg.set(group[u], (deg.get(group[u]) ?? 0) + 1); deg.set(group[v], (deg.get(group[v]) ?? 0) + 1);
  }
  let q = 0;
  for (const [c, d] of deg) q += (inside.get(c) ?? 0) / m - (d / (2 * m)) ** 2;
  return q;
}
function pieces(rows: number[][], n: number): number {
  const p = Array.from({ length: n }, (_, i) => i);
  const find = (x: number): number => (p[x] === x ? x : (p[x] = find(p[x])));
  for (const [u, v] of rows) p[find(u)] = find(v);
  return new Set(p.map(find)).size;
}

describe(`U-graph: ${ID} on a reader's edges`, () => {
  it('the Input select offers your edges beside the seeded shapes', async () => {
    const sel = (await loadPlate(ID))!.params.find((p) => p.key === 'shape');
    expect(sel?.kind).toBe('select');
    expect(sel?.kind === 'select' ? sel.options.map((o) => o.value) : []).toContain(optionValue('edges'));
  });
  it('three disjoint cliques: one label each, at the modularity of the clique partition', async () => {
    const rows = cliques(3, 4);
    const q = modularity(indexed(rows), Array.from({ length: 12 }, (_, v) => Math.floor(v / 4)));
    const r = await readouts(rows);
    expect(r.Input).toBe('your data, 12 vertices and 18 edges');
    expect(r['Labels in use']).toBe('3');
    expect(r['Modularity Q']).toBe(q.toFixed(3));
    expect(r.Settled).toMatch(/^after \d+ rounds$/);
  }, 120_000);

  it('edges are undirected: each clique listed the other way round settles the same', async () => {
    const rows = cliques(3, 4);
    const back = await readouts(rows.map(([u, v, w]) => [v, u, w]));
    expect(back['Labels in use']).toBe('3');
    expect(back['Modularity Q']).toBe((await readouts(rows))['Modularity Q']);
  }, 120_000);

  it('random graphs: no label crosses between pieces, so at least as many labels as pieces', async () => {
    for (const seed of [1, 2, 3]) {
      const rows = randomRows(seed, 60, 45, () => 1);
      const n = idsOf(rows).length;
      const r = await readouts(rows);
      expect(Number(r['Labels in use']), `seed ${seed}`).toBeGreaterThanOrEqual(pieces(indexed(rows), n));
    }
  }, 120_000);

  it('the weight is not used, and the vertex count changes nothing on your edges', async () => {
    const rows = randomRows(5, 20, 40, (r) => Math.floor(r() * 100));
    const base = await readouts(rows);
    expect(await readouts(rows.map(([u, v]) => [u, v, 1]), { n: 4 })).toEqual(base);
  }, 120_000);
});
