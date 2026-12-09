// U-graph: ford-fulkerson on a reader's edge list (ADR 0010).
// The maximum flow, checked against the minimum cut found by brute force over every set of
// vertices holding the source and not the sink (max-flow min-cut), written here.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'ford-fulkerson';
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
const first = (s: string) => Number((s.replace(/[\s,  ]/g, '').match(/-?\d+(\.\d+)?(e[-+]?\d+)?/) ?? ['NaN'])[0]);

/** The capacity of the smallest s–t cut over the rows (vertex numbers), every subset tried. */
function minCut(rows: number[][], n: number, s: number, t: number): number {
  let best = Infinity;
  for (let mask = 0; mask < 1 << n; mask++) {
    if (!(mask >> s & 1) || (mask >> t & 1)) continue;
    let c = 0;
    for (const [u, v, w] of rows) if ((mask >> u & 1) && !(mask >> v & 1)) c += w;
    best = Math.min(best, c);
  }
  return best;
}

describe(`U-graph: ${ID} on a reader's edges`, () => {
  it('the Input select offers your edges beside the seeded shapes', async () => {
    const sel = (await loadPlate(ID))!.params.find((p) => p.key === 'shape');
    expect(sel?.kind).toBe('select');
    expect(sel?.kind === 'select' ? sel.options.map((o) => o.value) : []).toContain(optionValue('edges'));
  });
  it('random directed networks: the maximum flow and the cut equal the brute-force minimum cut', async () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const rows = randomRows(seed, 10, 26, (r) => 1 + Math.floor(r() * 20));
      const ids = idsOf(rows);
      const cut = minCut(indexed(rows), ids.length, 0, ids.length - 1);
      const r = await readouts(rows);
      expect(r.Input).toBe(`your data, ${ids.length} vertices and 26 directed edges`);
      expect(first(r['Maximum flow']), `seed ${seed}`).toBe(cut);
      expect(first(r['Cut capacity']), `seed ${seed}`).toBe(cut);
      expect(r['Flow value']).toBe(String(cut));
    }
  }, 120_000);

  it('edges are directed and weights are capacities: a chain carries its bottleneck one way only', async () => {
    const chain = [[1, 2, 7], [2, 3, 4], [3, 4, 9]];
    expect(first((await readouts(chain))['Maximum flow'])).toBe(4);
    expect(first((await readouts(chain.map(([u, v, w]) => [v, u, w])))['Maximum flow'])).toBe(0);
    // two parallel routes of different capacities: their sum, which unit capacities would miss
    expect(first((await readouts([[0, 1, 3], [1, 9, 3], [0, 2, 5], [2, 9, 8]]))['Maximum flow'])).toBe(8);
  }, 120_000);

  it('a table naming one id: source and sink coincide, and the plate says where it stopped', async () => {
    const r = await readouts([[5, 5, 3]]);
    expect(r.Input).toBe('your data, 1 vertices and 1 directed edges');
    // preflow-push saturates the self-loop and lifts nothing; the augmenting paths find s = t at once
    if ((ID as string) === 'preflow-push') expect(r['Flow value']).toBe('0');
    else expect(r.Progress).toMatch(/stopped at the event cap/);
  }, 120_000);

  it('the capacity control and the vertex count change nothing on your edges', async () => {
    const rows = randomRows(9, 8, 18, (r) => 1 + Math.floor(r() * 9));
    const base = await readouts(rows);
    expect(await readouts(rows, { n: 4, maxCapacity: 1 })).toEqual(base);
  }, 120_000);
});
