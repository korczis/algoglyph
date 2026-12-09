// U-graph: credible-path on a reader's edge list (ADR 0010).
// The most credible path checked against every simple path between source and target, listed
// here by depth-first enumeration over the rows taken either way round: the cheapest under each
// cost rule, 1 − c summed or −ln c summed (the largest product of confidences).
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'credible-path';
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

function best(rows: number[][], n: number, s: number, t: number, cost: (c: number) => number): [number, number] | null {
  const adj: [number, number][][] = Array.from({ length: n }, () => []);
  for (const [u, v, c] of rows) { adj[u].push([v, c]); adj[v].push([u, c]); }
  let top: [number, number, number] | null = null;
  const on = new Array<boolean>(n).fill(false);
  const walk = (u: number, sum: number, prod: number, links: number) => {
    if (u === t) { if (!top || sum < top[0]) top = [sum, prod, links]; return; }
    on[u] = true;
    for (const [v, c] of adj[u]) if (!on[v]) walk(v, sum + cost(c), prod * c, links + 1);
    on[u] = false;
  };
  walk(s, 0, 1, 0);
  return top ? [top[2], top[1]] : null;
}
const RULES: [string, (c: number) => number][] = [['doubt', (c) => 1 - c], ['log', (c) => -Math.log(c)]];

describe(`U-graph: ${ID} on a reader's edges`, () => {
  it('the Input select offers your edges beside the seeded shapes', async () => {
    const sel = (await loadPlate(ID))!.params.find((p) => p.key === 'shape');
    expect(sel?.kind).toBe('select');
    expect(sel?.kind === 'select' ? sel.options.map((o) => o.value) : []).toContain(optionValue('edges'));
  });
  it('random links: the best path under either rule is the cheapest of every simple path', async () => {
    for (const seed of [1, 2, 3, 4]) {
      const rows = randomRows(seed, 9, 16, (r) => Math.round(1 + 98 * r()) / 100);
      const n = idsOf(rows).length;
      for (const [rule, cost] of RULES) {
        const want = best(indexed(rows), n, 0, n - 1, cost);
        const r = await readouts(rows, { cost: rule });
        expect(r.Input).toBe(`your data, ${n} vertices and 16 edges`);
        if (!want) { expect(r.Path).toBe('target not reachable'); continue; }
        expect(r['Best path'], `seed ${seed} ${rule}`).toBe(`${want[0]} links`);
        expect(r['Product of confidences'], `seed ${seed} ${rule}`).toBe(want[1].toPrecision(3));
      }
    }
  }, 120_000);

  it('the confidences decide: least doubt takes one weak link, the largest product two strong ones', async () => {
    // 1 — 3 at 0.5 (doubt 0.5, product 0.5) against 1 — 2 — 3 at 0.72 each (doubt 0.56, product 0.518)
    const rows = [[1, 3, 0.5], [1, 2, 0.72], [3, 2, 0.72]];
    for (const list of [rows, rows.map(([u, v, w]) => [v, u, w])]) {
      expect((await readouts(list, { cost: 'doubt' }))['Product of confidences']).toBe('0.500');
      expect((await readouts(list, { cost: 'log' }))['Product of confidences']).toBe('0.518');
    }
    // a link of confidence 0: never taken under −ln, and a product of 0 under 1 − c when cheapest
    const zero = [[1, 3, 0], [1, 2, 0.4], [2, 3, 0.4]];
    expect((await readouts(zero, { cost: 'doubt' }))['Product of confidences']).toBe('0.00');
    expect((await readouts(zero, { cost: 'log' }))['Product of confidences']).toBe('0.160');
    expect((await readouts([[1, 2, 0.9], [3, 4, 0.9]])).Path).toBe('target not reachable');
  }, 120_000);

  it('the vertex count and the lowest confidence change nothing on your edges', async () => {
    const rows = randomRows(5, 20, 40, (r) => r());
    expect(await readouts(rows, { n: 4, minConfidence: 0.98 })).toEqual(await readouts(rows));
  }, 120_000);
});
