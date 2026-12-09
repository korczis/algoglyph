// U-graph: Warshall's transitive closure on a reader's edge list, checked against reachability found
// here by a queue from every vertex, which shares no code with the kernel's matrix rounds.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'transitive-closure';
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

/** Ordered pairs (u, v) with v reachable from u, every vertex reaching itself. */
function reference(rows: number[][]): number {
  let pairs = 0;
  for (const v of idsOf(rows)) {
    const seen = new Set([v]); const queue = [v];
    for (let h = 0; h < queue.length; h++) for (const [a, b] of rows) if (a === queue[h] && !seen.has(b)) { seen.add(b); queue.push(b); }
    pairs += seen.size;
  }
  return pairs;
}

describe('U-graph: transitive closure on a reader\'s edges', () => {
  it('random digraphs: the reachable pairs are the queue\'s', async () => {
    for (const seed of [1, 2, 3]) {
      const rnd = mulberry32(seed);
      const rows = Array.from({ length: 70 }, () => {
        const a = Math.floor(rnd() * 50); const b = Math.floor(rnd() * 50);
        return rnd() < 0.85 ? [Math.min(a, b), Math.max(a, b), 1] : [Math.max(a, b), Math.min(a, b), 1];
      });
      const n = idsOf(rows).length;
      expect((await readouts(rows))['Reachable pairs'], `seed ${seed}`).toBe(`${reference(rows)} of ${n * n}`);
    }
  }, 120_000);

  it('edges are directed, not two-way: a chain of three reaches 6 of its 9 pairs', async () => {
    const r = await readouts([[1, 2, 1], [2, 3, 1]]);
    expect(r.Input).toBe('your data, 3 vertices and 2 directed edges');
    expect(r['Reachable pairs']).toBe('6 of 9');
  }, 120_000);

  it('past 64 ids only the edges among the first 64 are kept, and the readout says so', async () => {
    const rows = Array.from({ length: 70 }, (_, i) => [i, i + 1, 1]);
    const r = await readouts(rows);
    expect(r.Input).toBe('your data, 64 vertices and 63 directed edges; the first 64 ids of 71 kept, 7 edges to the rest left out');
    expect(r['Reachable pairs']).toBe(`${(64 * 65) / 2} of ${64 * 64}`);
  }, 120_000);
});
