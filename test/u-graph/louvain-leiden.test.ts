// U-graph: louvain-leiden on a reader's edge list (ADR 0010).
// Louvain and Leiden checked on planted communities, with the modularity worked out here from its
// definition, Σ l_c / m − (d_c / 2m)²: a ring of six five-cliques, each joined to the next by one
// edge, whose best partition is the cliques (a ring of r cliques of k splits into them while
// r ≤ k(k − 1) + 2, Fortunato and Barthélemy 2007), and three disjoint cliques.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'louvain-leiden';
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

function ringOfCliques(r: number, k: number): number[][] {
  const rows: number[][] = [];
  for (let c = 0; c < r; c++) {
    for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) rows.push([100 * c + i, 100 * c + j, 1]);
    rows.push([100 * c + k - 1, 100 * ((c + 1) % r), 1]);
  }
  return rows;
}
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

describe(`U-graph: ${ID} on a reader's edges`, () => {
  it('the Input select offers your edges beside the seeded shapes', async () => {
    const sel = (await loadPlate(ID))!.params.find((p) => p.key === 'shape');
    expect(sel?.kind).toBe('select');
    expect(sel?.kind === 'select' ? sel.options.map((o) => o.value) : []).toContain(optionValue('edges'));
  });
  it('a ring of six five-cliques: both methods find the cliques, at their modularity', async () => {
    const rows = ringOfCliques(6, 5);
    const q = modularity(indexed(rows), Array.from({ length: 30 }, (_, v) => Math.floor(v / 5)));
    for (const method of ['louvain', 'leiden']) {
      const r = await readouts(rows, { method });
      expect(r.Input).toBe('your data, 30 vertices and 66 edges');
      expect(r.Communities, method).toBe('6');
      expect(r['Modularity Q'], method).toBe(q.toFixed(3));
    }
  }, 120_000);

  it('edges are undirected: three cliques listed either way round are three communities', async () => {
    const rows: number[][] = [];
    for (let c = 0; c < 3; c++) for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) rows.push([10 * c + i, 10 * c + j, 1]);
    const q = modularity(indexed(rows), Array.from({ length: 15 }, (_, v) => Math.floor(v / 5)));
    for (const list of [rows, rows.map(([u, v, w]) => [v, u, w])]) {
      const r = await readouts(list);
      expect(r.Communities).toBe('3');
      expect(r['Modularity Q']).toBe(q.toFixed(3));
    }
  }, 120_000);

  it('the weight is not used, and the vertex count changes nothing on your edges', async () => {
    const rows = randomRows(5, 20, 40, (r) => Math.floor(r() * 100));
    const base = await readouts(rows);
    expect(await readouts(rows.map(([u, v]) => [u, v, 1]), { n: 4 })).toEqual(base);
  }, 120_000);
});
