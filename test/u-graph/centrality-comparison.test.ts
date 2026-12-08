// U-graph: centrality-comparison on a reader's edge list (ADR 0010).
// The three centralities checked here without the kernel's code: degree by counting rows,
// closeness by a breadth-first search per vertex, and the eigenvector of the largest eigenvalue
// of the adjacency by Jacobi rotations (a different method from the kernel's power iteration).
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'centrality-comparison';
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

/** Eigenvalues and eigenvectors (columns of V) of a symmetric matrix, by cyclic Jacobi. */
function jacobi(A0: number[][]): { values: number[]; V: number[][] } {
  const n = A0.length;
  const A = A0.map((r) => r.slice());
  const V: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += A[p][q] ** 2;
    if (off < 1e-22) break;
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        if (Math.abs(A[p][q]) < 1e-300) continue;
        const theta = (A[q][q] - A[p][p]) / (2 * A[p][q]);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1); const s = t * c;
        for (let k = 0; k < n; k++) {
          const akp = A[k][p]; const akq = A[k][q];
          A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k++) {
          const apk = A[p][k]; const aqk = A[q][k];
          A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk;
        }
        for (let k = 0; k < n; k++) {
          const vkp = V[k][p]; const vkq = V[k][q];
          V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq;
        }
      }
    }
  }
  return { values: A.map((r, i) => r[i]), V };
}

const argmax = (x: number[]) => x.reduce((b, v, i) => (v > x[b] ? i : b), 0);

function centralities(rows: number[][], n: number): { degree: number; closeness: number; eigen: number; lambda: number } {
  const deg = new Array<number>(n).fill(0);
  const adj: number[][] = Array.from({ length: n }, () => []);
  const A = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (const [u, v] of rows) {
    deg[u]++; if (u !== v) deg[v]++;
    adj[u].push(v); adj[v].push(u);
    A[u][v]++; A[v][u]++;
  }
  const close = Array.from({ length: n }, (_, s) => {
    const d = new Array<number>(n).fill(-1); d[s] = 0;
    const q = [s]; let sum = 0;
    for (let h = 0; h < q.length; h++) for (const w of adj[q[h]]) if (d[w] < 0) { d[w] = d[q[h]] + 1; sum += d[w]; q.push(w); }
    return sum ? (q.length - 1) / sum : 0;
  });
  const { values, V } = jacobi(A);
  const k = argmax(values);
  const vec = V.map((row) => Math.abs(row[k]));
  return { degree: argmax(deg), closeness: argmax(close), eigen: argmax(vec), lambda: values[k] };
}

describe(`U-graph: ${ID} on a reader's edges`, () => {
  it('the Input select offers your edges beside the seeded shapes', async () => {
    const sel = (await loadPlate(ID))!.params.find((p) => p.key === 'shape');
    expect(sel?.kind).toBe('select');
    expect(sel?.kind === 'select' ? sel.options.map((o) => o.value) : []).toContain(optionValue('edges'));
  });
  it('random connected graphs: the most central vertices and the eigenvalue are the oracle\'s', async () => {
    for (const seed of [1, 2, 3]) {
      // a ring through every vertex, so the graph is connected, and random chords
      const rows = [...Array.from({ length: 30 }, (_, i) => [i, (i + 1) % 30, 1]), ...randomRows(seed, 30, 25, () => 1).map(([u, v, w]) => [u / 10, v / 10, w])];
      const c = centralities(indexed(rows), 30);
      const r = await readouts(rows);
      expect(r.Input).toBe('your data, 30 vertices and 55 edges');
      expect(r['Most central'], `seed ${seed}`).toBe(`degree ${c.degree}, closeness ${c.closeness}, eigenvector ${c.eigen}`);
      expect(r['Power iteration'], `seed ${seed}`).toMatch(new RegExp(`^converged after \\d+ rounds, eigenvalue ${c.lambda.toFixed(3)}$`));
    }
  }, 120_000);

  it('a star of four leaves, listed either way: its centre leads every score, and the eigenvalue is 2', async () => {
    const star = [[5, 1, 1], [5, 2, 1], [5, 3, 1], [5, 4, 1]];
    for (const rows of [star, star.map(([u, v, w]) => [v, u, w])]) {
      const r = await readouts(rows);
      expect(r['Most central']).toBe('degree 4, closeness 4, eigenvector 4');
      expect(r['Power iteration']).toMatch(/eigenvalue 2\.000$/);
    }
  }, 120_000);

  it('the weight is not used, and the vertex count changes nothing on your edges', async () => {
    const rows = randomRows(5, 20, 40, (r) => Math.floor(r() * 100));
    const base = await readouts(rows);
    expect(await readouts(rows.map(([u, v]) => [u, v, 1]), { n: 4 })).toEqual(base);
  }, 120_000);
});
