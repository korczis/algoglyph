// The Algorithm Contract of breadth-first search on a grid: the shared graph suite, and what only this
// one can say: the way back costs the same, and a new wall never makes a way shorter.
import { describe, expect, it } from 'vitest';
import { rng } from '../../../scripts/lib/mcp-certificates-core.mjs';
import { MAX_SIDE } from '../../../src/contract/breadth-first-search.mjs';
import { graphContractSuite } from '../../../test/support/graph-contract';

const seeded = (seed: number) => {
  const r = rng(seed), width = 1 + Math.floor(r() * 9), height = 1 + Math.floor(r() * 9);
  const cell = () => [Math.floor(r() * width), Math.floor(r() * height)];
  const start = cell(), goal = cell();
  const walls = Array.from({ length: Math.floor(r() * width * height * 0.5) }, cell).filter((c) => `${c}` !== `${start}` && `${c}` !== `${goal}`);
  return { grid: { width, height, walls }, start, goal };
};
/** Walls that leave one corridor, turning at every other row: the longest way there is. */
const snake = Array.from({ length: MAX_SIDE / 2 - 1 }, (_, k) => Array.from({ length: MAX_SIDE - 1 }, (_, x) => [k % 2 ? x + 1 : x, 2 * k + 1])).flat();

describe('breadth-first search under its contract', () => {
  const { run } = graphContractSuite({
    id: 'breadth-first-search',
    seeded,
    bounds: [
      { grid: { width: MAX_SIDE, height: MAX_SIDE, walls: [] }, start: [0, 0], goal: [MAX_SIDE - 1, MAX_SIDE - 1] },
      { grid: { width: MAX_SIDE, height: MAX_SIDE, walls: snake }, start: [0, 0], goal: [MAX_SIDE - 1, MAX_SIDE - 1] },
    ],
    doctored: [
      { name: 'one cell more processed', edit: (g) => ({ ...g, processed: g.processed + 1 }), names: ['search-ring-by-ring'] },
    ],
    drawn: [],
  });

  it('costs the same both ways, and never less with one more wall', async () => {
    let ways = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const g = seeded(seed), { cost, path } = (await run(g)).output!;
      expect((await run({ ...g, start: g.goal, goal: g.start })).output!.cost, `seed ${seed} back`).toBe(cost);
      if (path.length < 3) continue;
      ways++;
      const walled = (await run({ ...g, grid: { ...g.grid, walls: [...g.grid.walls, path[1]] } })).output!.cost;
      expect(walled === -1 || walled >= cost, `seed ${seed} walled`).toBe(true);
    }
    expect(ways).toBeGreaterThan(20);
  });
});
