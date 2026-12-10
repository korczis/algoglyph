// The floyd-warshall package against the cheapest simple path, found by enumerating every one (the
// graphs are small and have no negative cycle, so a shortest walk is a simple path).
import { describe, expect, it } from 'vitest';
import { run } from '../../../test/support/package';

const INF = Number.POSITIVE_INFINITY;
function cheapest(n: number, edges: number[][], s: number): number[] {
  const best = new Array<number>(n).fill(INF);
  const seen = new Array<boolean>(n).fill(false);
  const walk = (u: number, cost: number) => {
    best[u] = Math.min(best[u], cost);
    seen[u] = true;
    for (const [a, b, w] of edges) if (a === u && !seen[b]) walk(b, cost + w);
    seen[u] = false;
  };
  walk(s, 0);
  return best;
}
const EDGES = [[0, 1, 3], [0, 2, 8], [0, 4, -4], [1, 3, 1], [1, 4, 7], [2, 1, 4], [3, 0, 2], [3, 2, -5], [4, 3, 6]];

describe('floyd-warshall (algorithm.rhai)', () => {
  it('has the cost of the cheapest simple path', async () => {
    const r = await run('floyd-warshall', { edges: EDGES, vertices: 5 });
    expect(r.negative_cycle).toBe(false);
    expect(r.dist).toEqual(Array.from({ length: 5 }, (_, s) => cheapest(5, EDGES, s)));
  });

  it('reports a negative cycle', async () => {
    const r = await run('floyd-warshall', { edges: [[0, 1, 1], [1, 0, -2]], vertices: 2 });
    expect(r.negative_cycle).toBe(true);
  });
});
