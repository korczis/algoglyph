// The Algorithm Contract of articulation points: the shared graph suite, and what only this one can
// say: the cut vertices do not depend on the start, and a cut vertex is one that meets two blocks.
import { describe, expect, it } from 'vitest';
import { MAX_EDGES, MAX_VERTICES } from '../../../src/contract/articulation-points.mjs';
import { graphContractSuite, longPath, randomEdges } from '../../../test/support/graph-contract';

const seeded = (seed: number) => { const vertices = 1 + (seed % 12); return { vertices, edges: randomEdges(vertices, seed % 17, seed), start: seed % vertices }; };

describe('articulation points under its contract', () => {
  const { run } = graphContractSuite({
    id: 'articulation-points',
    seeded,
    bounds: [
      { vertices: MAX_VERTICES, edges: randomEdges(MAX_VERTICES, MAX_EDGES, 5), start: 0 },
      { vertices: MAX_VERTICES, edges: longPath(MAX_VERTICES, MAX_EDGES), start: 7 },
      { vertices: MAX_VERTICES, edges: longPath(MAX_VERTICES, MAX_VERTICES - 1), start: 0 },
    ],
    doctored: [
      { name: 'one cut vertex too many in the count', edit: (g) => ({ ...g, count: g.count + 1 }), names: ['cut-counts-recount'] },
      { name: 'one block too many', edit: (g) => ({ ...g, blocks: g.blocks + 1 }), names: ['cut-counts-recount'] },
    ],
    drawn: [['data-state="not entered"', 0], ['data-state="not walked"', 0]],
  });

  it('finds the same cut vertices from every start, each where two blocks or more meet', async () => {
    let found = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const g = seeded(seed);
      const { points, block } = (await run(g)).output!;
      found += points.length;
      for (let start = 0; start < g.vertices; start++) expect((await run({ ...g, start })).output!.points, `seed ${seed} from ${start}`).toEqual(points);
      const meets = (v: number) => new Set(g.edges.flatMap((e, i) => (e.includes(v) && block[i] >= 0 ? [block[i]] : []))).size;
      expect([...Array(g.vertices).keys()].filter((v) => meets(v) > 1), `seed ${seed}`).toEqual(points);
    }
    expect(found).toBeGreaterThan(20);
  });
});
