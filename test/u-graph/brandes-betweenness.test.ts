// U-graph: brandes-betweenness on a reader's edge list (ADR 0010).
// Betweenness checked against its definition, summed here pair by pair: for every pair s < t and
// every other v, the share σ(s, v) · σ(v, t) / σ(s, t) of the shortest s–t paths through v, with
// breadth-first path counts per source. No dependency accumulation, so no code shared with Brandes.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'brandes-betweenness';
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

/** Hop distances and shortest-path counts from s over undirected rows (parallel rows count apart). */
function bfs(rows: number[][], n: number, s: number): [number[], number[]] {
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const [u, v] of rows) if (u !== v) { adj[u].push(v); adj[v].push(u); }
  const d = new Array<number>(n).fill(-1); const sigma = new Array<number>(n).fill(0);
  d[s] = 0; sigma[s] = 1;
  const q = [s];
  for (let h = 0; h < q.length; h++) {
    const u = q[h];
    for (const w of adj[u]) {
      if (d[w] < 0) { d[w] = d[u] + 1; q.push(w); }
      if (d[w] === d[u] + 1) sigma[w] += sigma[u];
    }
  }
  return [d, sigma];
}

function betweenness(rows: number[][], n: number): number[] {
  const all = Array.from({ length: n }, (_, s) => bfs(rows, n, s));
  const cb = new Array<number>(n).fill(0);
  for (let s = 0; s < n; s++) {
    for (let t = s + 1; t < n; t++) {
      const [ds, ss] = all[s]; const [dt, st] = all[t];
      if (ds[t] < 0) continue;
      for (let v = 0; v < n; v++) if (v !== s && v !== t && ds[v] >= 0 && ds[v] + dt[v] === ds[t]) cb[v] += (ss[v] * st[v]) / ss[t];
    }
  }
  return cb;
}

describe(`U-graph: ${ID} on a reader's edges`, () => {
  it('the Input select offers your edges beside the seeded shapes', async () => {
    const sel = (await loadPlate(ID))!.params.find((p) => p.key === 'shape');
    expect(sel?.kind).toBe('select');
    expect(sel?.kind === 'select' ? sel.options.map((o) => o.value) : []).toContain(optionValue('edges'));
  });
  it('random graphs, in pieces and with parallel rows: the top broker and the sum are the definition\'s', async () => {
    for (const seed of [1, 2, 3, 4]) {
      const rows = randomRows(seed, 40, 55, () => 1);
      rows.push(rows[0], rows[1]);
      const n = idsOf(rows).length;
      const cb = betweenness(indexed(rows), n);
      const top = cb.reduce((b, x, i) => (x > cb[b] ? i : b), 0);
      const r = await readouts(rows);
      expect(r.Input).toBe(`your data, ${n} vertices and 57 edges`);
      expect(r['Top broker'], `seed ${seed}`).toBe(`vertex ${top}, betweenness ${cb[top].toFixed(1)}`);
      expect(r['Sum of betweenness'], `seed ${seed}`).toBe(cb.reduce((a, x) => a + x, 0).toPrecision(4));
    }
  }, 120_000);

  it('edges are undirected: a chain listed either way puts one pair through its middle', async () => {
    const chain = [[1, 2, 1], [2, 3, 1]];
    expect((await readouts(chain))['Top broker']).toBe('vertex 1, betweenness 1.0');
    expect((await readouts(chain.map(([u, v, w]) => [v, u, w])))['Top broker']).toBe('vertex 1, betweenness 1.0');
  }, 120_000);

  it('the weight is not used, and the vertex count changes nothing on your edges', async () => {
    const rows = randomRows(5, 20, 40, (r) => Math.floor(r() * 100));
    const base = await readouts(rows);
    expect(await readouts(rows.map(([u, v]) => [u, v, 1]), { n: 4 })).toEqual(base);
  }, 120_000);
});
