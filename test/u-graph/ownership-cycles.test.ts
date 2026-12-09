// U-graph: ownership-cycles on a reader's edge list (ADR 0010).
// Circular ownership checked against Kahn's algorithm written here: a directed graph has a cycle
// exactly when repeatedly removing the vertices with no remaining in-edges leaves some behind, a
// test that shares nothing with the kernel's depth-first colouring.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'ownership-cycles';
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

function cyclic(rows: number[][], n: number): boolean {
  const indeg = new Array<number>(n).fill(0);
  for (const [, v] of rows) indeg[v]++;
  const q = Array.from({ length: n }, (_, v) => v).filter((v) => !indeg[v]);
  for (let h = 0; h < q.length; h++) for (const [u, v] of rows) if (u === q[h] && --indeg[v] === 0) q.push(v);
  return q.length < n;
}

describe(`U-graph: ${ID} on a reader's edges`, () => {
  it('the Input select offers your edges beside the seeded shapes', async () => {
    const sel = (await loadPlate(ID))!.params.find((p) => p.key === 'shape');
    expect(sel?.kind).toBe('select');
    expect(sel?.kind === 'select' ? sel.options.map((o) => o.value) : []).toContain(optionValue('edges'));
  });
  it('random holdings, sparse and dense: the verdict is Kahn\'s', async () => {
    let seen = 0;
    for (const [seed, m] of [[1, 20], [2, 30], [3, 40], [4, 60], [5, 25], [6, 35]]) {
      const rows = randomRows(seed, 40, m, () => 0.3);
      const n = idsOf(rows).length;
      const c = cyclic(indexed(rows), n);
      seen |= c ? 1 : 2;
      const r = await readouts(rows);
      expect(r.Input).toBe(`your data, ${n} vertices and ${m} directed edges`);
      expect(r.Verdict, `seed ${seed}`).toBe(c ? 'circular ownership present' : 'acyclic');
      if (!c) expect(r['Cycles closed']).toBe('0');
    }
    expect(seen, 'both verdicts were tried').toBe(3);
  }, 120_000);

  it('edges are directed: a chain with a shortcut is acyclic, one holding back closes a cycle', async () => {
    const rows = [[1, 2, 0.5], [2, 3, 0.5], [1, 3, 0.2]];
    expect((await readouts(rows)).Verdict).toBe('acyclic');
    const back = await readouts([...rows, [3, 1, 0.1]]);
    expect(back.Verdict).toBe('circular ownership present');
    // 1 → 2 → 3 → 1 and 1 → 3 → 1 are both cycles, but one search closes one: 1 → 3 finds 3 finished
    expect(back['Cycles closed']).toBe('1');
    // a company holding itself is a cycle of one
    expect((await readouts([[1, 2, 0.5], [2, 2, 0.1]]))['Cycles closed']).toBe('1');
  }, 120_000);

  it('the weight is not used, and the vertex count and cross-holdings change nothing on your edges', async () => {
    const rows = randomRows(5, 20, 40, (r) => Math.floor(r() * 100));
    const base = await readouts(rows);
    expect(await readouts(rows.map(([u, v]) => [u, v, 1]), { n: 6, crossHoldings: 12 })).toEqual(base);
  }, 120_000);
});
