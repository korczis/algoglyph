// U-graph: personalised-pagerank on a reader's edge list (ADR 0010).
// Personalised PageRank checked against the stationary distribution solved exactly here (Gaussian
// elimination of r = A r + (1 − d) e_s, a dangling vertex's score sent back to the subject), which
// shares no code with the kernel's power iteration.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'personalised-pagerank';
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

/** Solve M x = b by Gaussian elimination with partial pivoting. */
function solve(M: number[][], b: number[]): number[] {
  const n = b.length;
  const a = M.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    [a[c], a[p]] = [a[p], a[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = a[r][c] / a[c][c];
      for (let k = c; k <= n; k++) a[r][k] -= f * a[c][k];
    }
  }
  return a.map((row, i) => row[n] / row[i]);
}

/** The scores of the surfer restarting at s on directed rows (vertex numbers). */
function scores(rows: number[][], n: number, d: number, s: number): number[] {
  const tele = Array.from({ length: n }, (_, v) => (v === s ? 1 : 0));
  const out = new Array<number>(n).fill(0);
  for (const [u] of rows) out[u]++;
  const M = Array.from({ length: n }, (_, v) => Array.from({ length: n }, (_, u) => (u === v ? 1 : 0) - (out[u] ? 0 : d * tele[v])));
  for (const [u, v] of rows) M[v][u] -= d / out[u];
  return solve(M, tele.map((t) => (1 - d) * t));
}
const argmax = (x: number[], skip = -1) => x.reduce((b, v, i) => (i !== skip && (b < 0 || v > x[b]) ? i : b), -1);

describe(`U-graph: ${ID} on a reader's edges`, () => {
  it('the Input select offers your edges beside the seeded shapes', async () => {
    const sel = (await loadPlate(ID))!.params.find((p) => p.key === 'shape');
    expect(sel?.kind).toBe('select');
    expect(sel?.kind === 'select' ? sel.options.map((o) => o.value) : []).toContain(optionValue('edges'));
  });
  it('random directed graphs: the subject\'s rank and its closest vertex are the exact solve\'s', async () => {
    for (const [seed, d] of [[1, 0.85], [2, 0.5], [3, 0.95]]) {
      const rows = randomRows(seed, 30, 70, () => 1, true);
      const n = idsOf(rows).length;
      const r = scores(indexed(rows), n, d, 0);
      const top = argmax(r, 0);
      const got = await readouts(rows, { damping: d });
      expect(got.Input).toBe(`your data, ${n} vertices and 70 directed edges`);
      expect(got['Subject\'s rank'], `seed ${seed}`).toBe(r[0].toFixed(4));
      expect(got['Closest to the subject'], `seed ${seed}`).toBe(`vertex ${top}: ${r[top].toFixed(4)}`);
    }
  }, 120_000);

  it('edges are directed: a chain out of the subject reaches it, a chain into it nothing', async () => {
    const chain = [[1, 2, 1], [2, 3, 1]];
    // 0 → 1 → 2 at d 0.85: r1 = d · r0 and r2 = d · r1, and the dangling 2 sends d · r2 back to 0
    const r0 = 0.15 / (1 - 0.85 ** 3);
    const fwd = await readouts(chain);
    expect(fwd['Subject\'s rank']).toBe(r0.toFixed(4));
    expect(fwd['Closest to the subject']).toBe(`vertex 1: ${(0.85 * r0).toFixed(4)}`);
    const back = await readouts(chain.map(([u, v, w]) => [v, u, w]));
    expect(back['Subject\'s rank']).toBe('1.0000');
    expect(back['Closest to the subject']).toBe('vertex 1: 0.0000');
  }, 120_000);

  it('the weight is not used, and the vertex count changes nothing on your edges', async () => {
    const rows = randomRows(5, 12, 30, (r) => Math.floor(r() * 100));
    const base = await readouts(rows);
    expect(await readouts(rows.map(([u, v]) => [u, v, 1]), { n: 3 })).toEqual(base);
  }, 120_000);
});
