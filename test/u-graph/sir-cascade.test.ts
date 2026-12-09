// U-graph: sir-cascade on a reader's edge list (ADR 0010).
// SIR checked where it is certain: at transmission 1 and recovery 1 every contact passes the story
// and every spreader recovers after one step, so the story reaches exactly the piece of the graph
// holding the seed, a ring per step, in eccentricity + 1 steps. A breadth-first search written
// here over the rows taken either way round gives both.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'sir-cascade';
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

function reach(rows: number[][], n: number, s: number): [number, number] {
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const [u, v] of rows) { adj[u].push(v); adj[v].push(u); }
  const d = new Array<number>(n).fill(-1); d[s] = 0;
  const q = [s];
  for (let h = 0; h < q.length; h++) for (const w of adj[q[h]]) if (d[w] < 0) { d[w] = d[q[h]] + 1; q.push(w); }
  return [q.length, Math.max(...d) + 1];
}

describe(`U-graph: ${ID} on a reader's edges`, () => {
  it('the Input select offers your edges beside the seeded shapes', async () => {
    const sel = (await loadPlate(ID))!.params.find((p) => p.key === 'shape');
    expect(sel?.kind).toBe('select');
    expect(sel?.kind === 'select' ? sel.options.map((o) => o.value) : []).toContain(optionValue('edges'));
  });
  it('at beta 1 and gamma 1 the story reaches the seed\'s piece, one ring a step', async () => {
    for (const seed of [1, 2, 3]) {
      const rows = randomRows(seed, 120, 110, () => 1);
      const n = idsOf(rows).length;
      const [reached, steps] = reach(indexed(rows), n, 0);
      const r = await readouts(rows, { beta: 1, gamma: 1 });
      expect(r.Input).toBe(`your data, ${n} vertices and 110 edges`);
      expect(r['Final reach'], `seed ${seed}`).toBe(`${reached} of ${n} (${((100 * reached) / n).toFixed(0)} %) after ${steps} steps`);
    }
  }, 120_000);

  it('edges are undirected: a chain listed either way passes the story to its end', async () => {
    const chain = [[1, 2, 1], [2, 3, 1], [3, 4, 1]];
    for (const rows of [chain, chain.map(([u, v, w]) => [v, u, w])]) {
      expect((await readouts(rows, { beta: 1, gamma: 1 }))['Final reach']).toBe('4 of 4 (100 %) after 4 steps');
    }
  }, 120_000);

  it('the weight is not used, and the vertex count changes nothing on your edges', async () => {
    const rows = randomRows(5, 20, 40, (r) => Math.floor(r() * 100));
    const base = await readouts(rows);
    expect(await readouts(rows.map(([u, v]) => [u, v, 1]), { n: 4 })).toEqual(base);
  }, 120_000);
});
