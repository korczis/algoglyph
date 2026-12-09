// U-graph: spreading-activation on a reader's edge list (ADR 0010).
// Spreading activation at threshold 0, checked against its closed form solved here: the
// activations are x = (I − dW)⁻¹ e_s, W passing a vertex's pulse along its edges in proportion
// to their weights, by Gaussian elimination (no rounds, no pulses), and their sum is 1 / (1 − d).
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'spreading-activation';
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

/** The activations from s over undirected weighted rows (no self-loop), decay d. */
function activations(rows: number[][], n: number, s: number, d: number): number[] {
  const strength = new Array<number>(n).fill(0);
  for (const [u, v, w] of rows) { strength[u] += w; strength[v] += w; }
  const M = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  for (const [u, v, w] of rows) { M[v][u] -= (d * w) / strength[u]; M[u][v] -= (d * w) / strength[v]; }
  return solve(M, Array.from({ length: n }, (_, v) => (v === s ? 1 : 0)));
}
const argmax = (x: number[], skip: number) => x.reduce((b, v, i) => (i !== skip && (b < 0 || v > x[b]) ? i : b), -1);

describe(`U-graph: ${ID} on a reader's edges`, () => {
  it('the Input select offers your edges beside the seeded shapes', async () => {
    const sel = (await loadPlate(ID))!.params.find((p) => p.key === 'shape');
    expect(sel?.kind).toBe('select');
    expect(sel?.kind === 'select' ? sel.options.map((o) => o.value) : []).toContain(optionValue('edges'));
  });
  it('random weighted graphs: the most activated vertex and its activation are the closed form\'s', async () => {
    for (const [seed, d] of [[1, 0.5], [2, 0.7], [3, 0.3]]) {
      const rows = randomRows(seed, 25, 60, (r) => 1 + Math.floor(r() * 9));
      const n = idsOf(rows).length;
      const x = activations(indexed(rows), n, 0, d);
      const top = argmax(x, 0);
      const r = await readouts(rows, { decay: d, threshold: 0 });
      expect(r.Input).toBe(`your data, ${n} vertices and 60 edges`);
      expect(r['Most activated'], `seed ${seed}`).toBe(`vertex ${top}: ${x[top].toPrecision(3)}`);
      expect(r['Total activation'], `seed ${seed}`).toBe((1 / (1 - d)).toPrecision(4));
    }
  }, 120_000);

  it('the weights split the pulse: the heavier edge carries three times the activation', async () => {
    // 1 — 2 of weight 3 and 1 — 3 of weight 1, at decay 0.5: x2 = 3 · x3 by symmetry of the echoes
    const rows = [[1, 2, 3], [1, 3, 1]];
    const x = activations(indexed(rows), 3, 0, 0.5);
    expect(x[1] / x[2]).toBeCloseTo(3, 12);
    for (const list of [rows, rows.map(([u, v, w]) => [v, u, w])]) {
      expect((await readouts(list, { decay: 0.5, threshold: 0 }))['Most activated']).toBe(`vertex 1: ${x[1].toPrecision(3)}`);
    }
  }, 120_000);

  it('the vertex count changes nothing on your edges', async () => {
    const rows = randomRows(5, 20, 40, (r) => Math.floor(r() * 100));
    expect(await readouts(rows, { n: 3 })).toEqual(await readouts(rows));
  }, 120_000);
});
