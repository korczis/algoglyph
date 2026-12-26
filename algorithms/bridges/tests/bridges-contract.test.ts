// The Algorithm Contract of bridges: the shared graph suite, and what only this one can say: the
// bridges do not depend on where the search starts, and an edge listed twice is never one.
import { describe, expect, it } from 'vitest';
import { MAX_EDGES, MAX_VERTICES } from '../../../src/contract/bridges.mjs';
import { graphContractSuite, longPath, randomEdges } from '../../../test/support/graph-contract';

const seeded = (seed: number) => { const vertices = 1 + (seed % 12); return { vertices, edges: randomEdges(vertices, seed % 17, seed), start: seed % vertices }; };

describe('bridges under its contract', () => {
  const { run } = graphContractSuite({
    id: 'bridges',
    seeded,
    bounds: [
      { vertices: MAX_VERTICES, edges: randomEdges(MAX_VERTICES, MAX_EDGES, 5), start: 0 },
      { vertices: MAX_VERTICES, edges: longPath(MAX_VERTICES, MAX_EDGES), start: 7 },
      { vertices: MAX_VERTICES, edges: longPath(MAX_VERTICES, MAX_VERTICES - 1), start: 0 },
    ],
    doctored: [
      { name: 'one bridge too many in the count', edit: (g) => ({ ...g, count: g.count + 1 }), names: ['bridge-counts-recount'] },
      { name: 'one tree too few', edit: (g) => ({ ...g, roots: g.roots - 1 }), names: ['bridge-counts-recount'] },
    ],
    drawn: [['data-state="not entered"', 0], ['data-state="not walked"', 0]],
  });

  it('finds the same bridges from every start, and none once every edge is doubled', async () => {
    let found = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const g = seeded(seed);
      const { bridges } = (await run(g)).output!;
      found += bridges.length;
      for (let start = 0; start < g.vertices; start++) expect((await run({ ...g, start })).output!.bridges, `seed ${seed} from ${start}`).toEqual(bridges);
      expect((await run({ ...g, edges: [...g.edges, ...g.edges] })).output!.count, `seed ${seed} doubled`).toBe(0);
    }
    expect(found).toBeGreaterThan(20);
  });
});
