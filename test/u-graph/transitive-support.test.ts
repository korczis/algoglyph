// U-graph: transitive-support on a reader's edge list (ADR 0010).
// Transitive support checked here without the kernel's flow: the evidence and the support under
// the conclusion by a search over the rows backwards, and the independent lines by Menger's
// theorem read the other way, as the fewest supporting vertices whose loss cuts every evidence
// item off the conclusion, found by trying every set of them.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'transitive-support';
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

/** [evidence items, supporting vertices, lines] for the conclusion t over directed rows. */
function support(rows: number[][], n: number, t: number): [number, number, number] {
  const under = new Array<boolean>(n).fill(false); under[t] = true;
  const q = [t];
  for (let h = 0; h < q.length; h++) for (const [u, v] of rows) if (v === q[h] && !under[u]) { under[u] = true; q.push(u); }
  const sup = q.slice(1);
  const ev = sup.filter((v) => !rows.some(([, w]) => w === v));
  // the smallest set of supporting vertices meeting every path from evidence to t
  const reaches = (gone: Set<number>) => {
    const seen = new Set(ev.filter((v) => !gone.has(v)));
    const stack = [...seen];
    while (stack.length) {
      const u = stack.pop()!;
      for (const [a, b] of rows) {
        if (a !== u) continue;
        if (b === t) return true;
        if (under[b] && !gone.has(b) && !seen.has(b)) { seen.add(b); stack.push(b); }
      }
    }
    return false;
  };
  let lines = Infinity;
  for (let mask = 0; mask < 1 << sup.length; mask++) {
    const gone = new Set(sup.filter((_, i) => mask >> i & 1));
    if (gone.size < lines && !reaches(gone)) lines = gone.size;
  }
  return [ev.length, sup.length, lines];
}

describe(`U-graph: ${ID} on a reader's edges`, () => {
  it('the Input select offers your edges beside the seeded shapes', async () => {
    const sel = (await loadPlate(ID))!.params.find((p) => p.key === 'shape');
    expect(sel?.kind).toBe('select');
    expect(sel?.kind === 'select' ? sel.options.map((o) => o.value) : []).toContain(optionValue('edges'));
  });
  it('random support graphs: evidence, support and the independent lines are the brute force\'s', async () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      // supports from smaller ids to larger, so the conclusion (the largest id) has much under it
      const rows = randomRows(seed, 12, 22, () => 1).map(([u, v, w]) => (u < v ? [u, v, w] : [v, u, w]));
      const n = idsOf(rows).length;
      const [ev, sup, lines] = support(indexed(rows), n, n - 1);
      const r = await readouts(rows);
      expect(r.Input).toBe(`your data, ${n} vertices and 22 directed edges`);
      expect(r['Evidence under the conclusion'], `seed ${seed}`).toBe(`${ev} items, ${sup} supporting vertices`);
      expect(r['Independent lines of support'], `seed ${seed}`).toBe(String(lines));
    }
  }, 120_000);

  it('edges run from what supports to what is supported: a chain read backwards supports nothing', async () => {
    // the conclusion 9 rests on 0 directly and on 1 through 2 and through 4: two lines, as both
    // routes from 1 share it
    const chain = [[1, 2, 1], [2, 9, 1], [1, 4, 1], [4, 9, 1], [0, 9, 1]];
    const r = await readouts(chain);
    expect(r['Evidence under the conclusion']).toBe('2 items, 4 supporting vertices');
    expect(r['Independent lines of support']).toBe('2');
    const back = await readouts(chain.map(([u, v, w]) => [v, u, w]));
    expect(back['Evidence under the conclusion']).toBe('0 items, 0 supporting vertices');
    expect(back['Independent lines of support']).toBe('0');
  }, 120_000);

  it('cycles, self-loops and parallel rows: no evidence under a cycle, and every run ends', async () => {
    // the conclusion 6: 1 and 2 support each other and 2 supports 6, 4 supports itself and 6, and
    // 5 supports 6 twice; only 5 has nothing under it, and 6 is cut off by losing 5, 2 and 4 alike
    const r = await readouts([[1, 2, 1], [2, 1, 1], [2, 6, 1], [4, 4, 1], [4, 6, 1], [5, 6, 1], [5, 6, 1]]);
    expect(r['Evidence under the conclusion']).toBe('1 items, 4 supporting vertices');
    expect(r['Independent lines of support']).toBe('1');
  }, 120_000);

  it('the weight is not used, and the vertex count and fan-in change nothing on your edges', async () => {
    const rows = randomRows(5, 20, 40, (r) => Math.floor(r() * 100));
    const base = await readouts(rows);
    expect(await readouts(rows.map(([u, v]) => [u, v, 1]), { n: 4, fanIn: 0.05 })).toEqual(base);
  }, 120_000);
});
