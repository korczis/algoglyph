// U-graph: force-atlas2 on a reader's edge list (ADR 0010).
// ForceAtlas2 on a reader's edges, checked where its run is certain without re-running it: the
// starting places are the seeded draws ((u − ½) · 20 for x then y, vertex by vertex, from the
// plate's seed), so the layout energy at the start, Σ edges d²/2 − kr Σ pairs (deg u + 1)(deg v + 1)
// ln d + kg Σ (deg + 1)|x|, is computed here from its definition; and a connected graph's edges end
// shorter than the mean distance between its vertices.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'force-atlas2';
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

function startEnergy(rows: number[][], n: number, seed: number, kr: number, kg: number): number {
  const rnd = mulberry32(seed);
  const x: number[] = []; const y: number[] = [];
  for (let v = 0; v < n; v++) { x.push((rnd() - 0.5) * 20); y.push((rnd() - 0.5) * 20); }
  const deg = new Array<number>(n).fill(0);
  for (const [u, v] of rows) { deg[u]++; deg[v]++; }
  let e = 0;
  for (const [u, v] of rows) e += ((x[u] - x[v]) ** 2 + (y[u] - y[v]) ** 2) / 2;
  for (let u = 0; u < n; u++) {
    for (let v = u + 1; v < n; v++) e -= kr * (deg[u] + 1) * (deg[v] + 1) * Math.log(Math.hypot(x[u] - x[v], y[u] - y[v]));
    e += kg * (deg[u] + 1) * Math.hypot(x[u], y[u]);
  }
  return e;
}
const energies = (s: string) => s.replace(/ at the end$/, '').split(' at the start, ')
  .map((p) => Number(p.replace(/\u2212/g, '-').replace(/[^0-9.e+-]/g, '')));

describe(`U-graph: ${ID} on a reader's edges`, () => {
  it('the Input select offers your edges beside the seeded shapes', async () => {
    const sel = (await loadPlate(ID))!.params.find((p) => p.key === 'shape');
    expect(sel?.kind).toBe('select');
    expect(sel?.kind === 'select' ? sel.options.map((o) => o.value) : []).toContain(optionValue('edges'));
  });
  it('the energy at the start is the definition\'s on the seeded places, and edges end short', async () => {
    for (const [seed, kr, kg] of [[1, 2, 1], [2, 0.5, 3], [3, 8, 0.2]]) {
      // a ring through every vertex, so the graph is connected, and random chords
      const rows = [...Array.from({ length: 24 }, (_, i) => [i, (i + 1) % 24, 1]), ...randomRows(seed, 24, 12, () => 1).map(([u, v, w]) => [u / 10, v / 10, w])];
      const r = await readouts(rows, { scaling: kr, gravity: kg });
      expect(r.Input).toBe('your data, 24 vertices and 36 edges');
      const [start, end] = energies(r['Layout energy']);
      const want = startEnergy(indexed(rows), 24, 3, kr, kg);
      expect(Math.abs(start - want), `seed ${seed}: ${start} against ${want}`).toBeLessThanOrEqual(1e-5 * Math.abs(want) + 1);
      expect(Number.isFinite(end)).toBe(true);
      expect(Number(r['Edge length / mean distance']), `seed ${seed}`).toBeLessThan(1);
    }
  }, 120_000);

  it('edges are undirected springs: rows listed the other way round lay out the same', async () => {
    const rows = randomRows(4, 15, 30, () => 1);
    expect(await readouts(rows.map(([u, v, w]) => [v, u, w]))).toEqual(await readouts(rows));
  }, 120_000);

  it('degrees count rows: a parallel row changes the energy at the start', async () => {
    const rows = randomRows(6, 12, 20, () => 1);
    const more = [...rows, rows[0]];
    const [a] = energies((await readouts(rows))['Layout energy']);
    const [b] = energies((await readouts(more))['Layout energy']);
    expect(Math.abs(b - startEnergy(indexed(more), idsOf(more).length, 3, 2, 1))).toBeLessThanOrEqual(1e-5 * Math.abs(b) + 1);
    expect(a).not.toBe(b);
  }, 120_000);

  it('the weight is not used, and the vertex count changes nothing on your edges', async () => {
    const rows = randomRows(5, 20, 40, (r) => Math.floor(r() * 100));
    const base = await readouts(rows);
    expect(await readouts(rows.map(([u, v]) => [u, v, 1]), { n: 4 })).toEqual(base);
  }, 120_000);
});
