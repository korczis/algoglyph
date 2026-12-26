// The Algorithm Contract of depth-first search: the shared graph suite, and what only this search can
// say: an edge is a back edge exactly when the interval of its far end holds that of its near end.
import { describe, expect, it } from 'vitest';
import { MAX_EDGES, MAX_VERTICES } from '../../../src/contract/depth-first-search.mjs';
import { graphContractSuite, longPath, randomEdges } from '../../../test/support/graph-contract';

const seeded = (seed: number) => { const vertices = 1 + (seed % 12); return { vertices, edges: randomEdges(vertices, seed % 23, seed), start: seed % vertices, directed: seed % 3 > 0 }; };

describe('depth-first search under its contract', () => {
  const { run } = graphContractSuite({
    id: 'depth-first-search',
    seeded,
    bounds: [
      { vertices: MAX_VERTICES, edges: randomEdges(MAX_VERTICES, MAX_EDGES, 5), start: 0, directed: false },
      { vertices: MAX_VERTICES, edges: longPath(MAX_VERTICES, MAX_EDGES), start: 0, directed: true },
      { vertices: MAX_VERTICES, edges: longPath(MAX_VERTICES, MAX_VERTICES - 1), start: MAX_VERTICES - 1, directed: false },
    ],
    doctored: [
      { name: 'one back edge too many', edit: (g) => ({ ...g, back: g.back + 1 }), names: ['dfs-counts-recount'] },
      { name: 'one edge examined too few', edit: (g) => ({ ...g, scans: g.scans - 1 }), names: ['dfs-counts-recount'] },
    ],
    drawn: [['data-state="finished"', 8], ['data-state="open"', 0], ['data-state="not entered"', 0]],
  });

  it('meets as many back edges as there are edges into an open interval, on directed graphs', async () => {
    let met = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const input = { ...seeded(seed), directed: true };
      const { pre, post, back } = (await run(input)).output!;
      const into = input.edges.filter(([u, v]) => pre[v] <= pre[u] && post[u] <= post[v]).length;
      expect(back, `seed ${seed}`).toBe(into);
      met += back;
    }
    expect(met).toBeGreaterThan(50);
  });
});
