// U-graph: fibonacci-sphere on a reader's edge list (ADR 0010).
// The Fibonacci sphere checked against its definition, written here: point i of n at height
// 1 − (2i + 1)/n turned by i golden angles π(3 − √5), the vertices taking the points in the order a
// breadth-first search from the smallest id (its edges in row order, either way round) meets them,
// a vertex it misses starting a new search in id order; the mean edge chord over the rows that join two different ids follows, and the
// random baseline is the mean chord over every pair of points.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'fibonacci-sphere';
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

function sphere(rows: number[][], n: number, s: number): [number, number] {
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const [u, v] of rows) { adj[u].push(v); if (u !== v) adj[v].push(u); }
  const slot = new Array<number>(n).fill(-1);
  let next = 0;
  for (const root of [s, ...Array.from({ length: n }, (_, i) => i).filter((i) => i !== s)]) {
    if (slot[root] >= 0) continue;
    slot[root] = next++;
    const q = [root];
    for (let h = 0; h < q.length; h++) for (const w of adj[q[h]]) if (slot[w] < 0) { slot[w] = next++; q.push(w); }
  }
  const p = (i: number) => {
    const y = 1 - (2 * i + 1) / n; const r = Math.sqrt(Math.max(0, 1 - y * y)); const a = i * Math.PI * (3 - Math.sqrt(5));
    return [r * Math.cos(a), y, r * Math.sin(a)];
  };
  const at = slot.map(p);
  const chord = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  let sum = 0;
  for (const [u, v] of rows) sum += chord(at[u], at[v]);
  let all = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) all += chord(p(i), p(j));
  return [sum / rows.filter(([u, v]) => u !== v).length, all / ((n * (n - 1)) / 2)];
}

describe(`U-graph: ${ID} on a reader's edges`, () => {
  it('the Input select offers your edges beside the seeded shapes', async () => {
    const sel = (await loadPlate(ID))!.params.find((p) => p.key === 'shape');
    expect(sel?.kind).toBe('select');
    expect(sel?.kind === 'select' ? sel.options.map((o) => o.value) : []).toContain(optionValue('edges'));
  });
  it('random graphs in pieces: the mean edge chord and the random baseline are the definition\'s', async () => {
    for (const seed of [1, 2, 3]) {
      const rows = randomRows(seed, 90, 100, () => 1, true);
      const n = idsOf(rows).length;
      const [mean, random] = sphere(indexed(rows), n, 0);
      const r = await readouts(rows);
      expect(r.Input).toBe(`your data, ${n} vertices and 100 edges`);
      expect(r['Mean edge chord'], `seed ${seed}`).toBe(mean.toFixed(3));
      expect(r['Mean chord of a random assignment'], `seed ${seed}`).toBe(random.toFixed(3));
    }
  }, 120_000);

  it('edges are undirected: a star listed into its centre is placed as one listed out of it', async () => {
    // from the leaf 1 the search reaches the centre 9 next, then the other leaves round it
    const star = [[1, 9, 1], [2, 9, 1], [3, 9, 1], [4, 9, 1], [5, 9, 1]];
    const want = sphere(indexed(star), 6, 0)[0].toFixed(3);
    expect((await readouts(star))['Mean edge chord']).toBe(want);
    expect((await readouts(star.map(([u, v, w]) => [v, u, w])))['Mean edge chord']).toBe(want);
  }, 120_000);

  it('the weight is not used, and the vertex count changes nothing on your edges', async () => {
    const rows = randomRows(5, 20, 40, (r) => Math.floor(r() * 100));
    const base = await readouts(rows);
    expect(await readouts(rows.map(([u, v]) => [u, v, 1]), { n: 4 })).toEqual(base);
  }, 120_000);
});
