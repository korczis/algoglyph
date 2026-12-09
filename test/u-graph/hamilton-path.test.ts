// U-graph: the Hamilton path search on a reader's edge list, read either way round, checked by brute
// force written here over every order of the vertices.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../src/core/catalogue';
import { optionValue, parseData, type DataTable } from '../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { installBrowserStubs, p5Stub } from '../support/p5-stub';

installBrowserStubs();

const ID = 'hamilton-path';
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

/** Whether some order of the ids visits each once along rows (either way), optionally with fixed ends. */
function hasPath(rows: number[][], ends?: [number, number]): boolean {
  const ids = idsOf(rows);
  const adj = (a: number, b: number) => rows.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  const used = new Set<number>();
  const go = (path: number[]): boolean => {
    if (path.length === ids.length) return !ends || (path[0] === ends[0] && path[path.length - 1] === ends[1]) || (path[0] === ends[1] && path[path.length - 1] === ends[0]);
    for (const v of ids) {
      if (used.has(v) || (path.length && !adj(path[path.length - 1], v))) continue;
      used.add(v); path.push(v);
      if (go(path)) return true;
      used.delete(v); path.pop();
    }
    return false;
  };
  return go([]);
}

describe('U-graph: Hamilton paths on a reader\'s edges', () => {
  it('random small tables: a path is found exactly when one exists, between ends that admit one, pruned or not', async () => {
    let found = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const rnd = mulberry32(seed);
      const n = 5 + (seed % 4);
      const rows = Array.from({ length: n + (seed % 5) }, () => [Math.floor(rnd() * n) * 3, Math.floor(rnd() * n) * 3, 1]);
      const ids = idsOf(rows);
      const exists = hasPath(rows);
      for (const prune of [true, false]) {
        const r = await readouts(rows, { prune });
        if (!exists) { expect(r['Hamilton path'], `seed ${seed}`).toBe('none exists'); continue; }
        const m = /^found, from vertex (\d+) to (\d+)$/.exec(r['Hamilton path']);
        expect(m, `seed ${seed}`).not.toBeNull();
        expect(hasPath(rows, [ids[Number(m![1])], ids[Number(m![2])]]), `seed ${seed}`).toBe(true);
      }
      if (exists) found++;
    }
    // both answers are exercised
    expect(found).toBeGreaterThan(2);
    expect(found).toBeLessThan(12);
  }, 120_000);

  it('edges count either way round: a path listed outwards from its middle is found', async () => {
    expect((await readouts([[2, 1, 1], [2, 3, 1]]))['Hamilton path']).toMatch(/^found, from vertex (0 to 2|2 to 0)$/);
    expect((await readouts([[2, 1, 1], [2, 3, 1], [2, 4, 1]]))['Hamilton path']).toBe('none exists');
  }, 120_000);

  it('the vertex count changes nothing on your edges', async () => {
    const rows = [[1, 2, 1], [2, 3, 1], [3, 4, 1], [4, 1, 1], [1, 3, 1]];
    expect(await readouts(rows, { n: 4 })).toEqual(await readouts(rows));
  }, 120_000);
});
