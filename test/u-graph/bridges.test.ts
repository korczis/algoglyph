// U-graph: bridges on a reader's edge list, read either way round, checked by brute force written
// here: a row is a bridge when taking it out leaves more components.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'bridges';
const decl = ENTRIES.find((e) => e.id === ID)!.data[0];
const table = (rows: number[][]): DataTable => {
  const r = parseData(decl, ['from,to,weight', ...rows.map((x) => x.join(','))].join('\n'));
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.table;
};

/** The plate on the table, run to the end of its first run: its last readouts. */
async function readouts(rows: number[][], over: Params = {}): Promise<Record<string, string>> {
  const t = table(rows);
  const plate = (await loadPlate(ID))!;
  const pace = plate.params.find((p) => p.key === 'pace');
  const params: Params = { ...defaults(plate), shape: optionValue('edges'), loop: false,
    ...(pace?.kind === 'range' ? { pace: pace.max } : {}), ...over };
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
  // one more frame past the end, so the readouts of the finished run are published
  for (let i = 0; i < 12; i++) sim.draw();
  return Object.fromEntries(out.map((r) => [r.label, r.value]));
}

/** The distinct ids in ascending order: vertex i of the plate is ids[i]. */
const idsOf = (rows: number[][]) => [...new Set(rows.flatMap((r) => [r[0], r[1]]))].sort((a, b) => a - b);

/** Components over the ids, leaving out vertex `gone` and row `cut` (−1: none), by a search written here. */
function components(rows: number[][], gone = NaN, cut = -1): number {
  const ids = idsOf(rows).filter((v) => v !== gone);
  const adj = new Map(ids.map((v) => [v, [] as number[]]));
  rows.forEach(([a, b], i) => {
    if (i === cut || a === gone || b === gone || a === b) return;
    adj.get(a)!.push(b); adj.get(b)!.push(a);
  });
  const seen = new Set<number>();
  let k = 0;
  for (const v of ids) {
    if (seen.has(v)) continue;
    k++; seen.add(v);
    const stack = [v];
    while (stack.length) for (const w of adj.get(stack.pop()!)!) if (!seen.has(w)) { seen.add(w); stack.push(w); }
  }
  return k;
}

function sparseRows(seed: number): number[][] {
  const rnd = mulberry32(seed);
  // a few dense clumps joined by single edges, so that cut vertices and bridges are many
  const rows: number[][] = [];
  for (let c = 0; c < 6; c++) {
    const base = 10 * c;
    const size = 2 + Math.floor(rnd() * 4);
    for (let i = 0; i < size * 1.6; i++) rows.push([base + Math.floor(rnd() * size), base + Math.floor(rnd() * size), 1]);
    if (c) rows.push([base - 10 + Math.floor(rnd() * 2), base + Math.floor(rnd() * 2), 1]);
  }
  for (let i = 0; i < 8; i++) rows.push([Math.floor(rnd() * 60), 100 + i, 1]);
  return rows;
}

/** [bridges, vertices less components] by brute force over row removals. */
function reference(rows: number[][]): [number, number] {
  const base = components(rows);
  const bridges = rows.filter((_, i) => components(rows, NaN, i) > base).length;
  return [bridges, idsOf(rows).length - base];
}

describe('U-graph: bridges on a reader\'s edges', () => {
  it('clumps joined by single edges: the bridges and the forest\'s edges are the brute force\'s', async () => {
    for (const seed of [1, 2, 3, 4]) {
      const rows = sparseRows(seed);
      const [bridges, tree] = reference(rows);
      const r = await readouts(rows);
      expect(r.Bridges, `seed ${seed}`).toBe(String(bridges));
      expect(r['DFS tree edges'], `seed ${seed}`).toBe(String(tree));
    }
  }, 120_000);

  it('edges count either way round: a chain listed backwards is two bridges', async () => {
    const r = await readouts([[2, 1, 1], [3, 2, 1]]);
    expect([r.Bridges, r['DFS tree edges']]).toEqual(['2', '2']);
  }, 120_000);

  it('a row listed twice is no bridge, nor is a self-loop', async () => {
    const rows = [[1, 2, 1], [2, 1, 1], [2, 3, 1], [3, 3, 1]];
    expect(reference(rows)).toEqual([1, 2]);
    expect((await readouts(rows)).Bridges).toBe('1');
  }, 120_000);
});
