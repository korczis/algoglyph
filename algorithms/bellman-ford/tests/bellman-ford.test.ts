// The bellman-ford package against the cheapest simple path, found by enumerating every one (the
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

describe('bellman-ford (algorithm.rhai)', () => {
  it('has the cost of the cheapest simple path', async () => {
    for (const s of [0, 2]) {
      const r = await run('bellman-ford', { edges: EDGES, vertices: 5, source: s });
      expect(r.status).toBe('ok');
      expect(r.dist).toEqual(cheapest(5, EDGES, s));
    }
  });

  it('reports a negative cycle whose edges are in the input and sum below zero', async () => {
    const edges = [[0, 1, 1], [1, 2, -3], [2, 1, 1], [2, 3, 1]];
    const r = await run('bellman-ford', { edges, vertices: 4, source: 0 });
    expect(r.status).toBe('negative_cycle');
    const c = r.cycle as number[];
    let sum = 0;
    for (let i = 0; i < c.length; i++) {
      const e = edges.find(([u, v]) => u === c[i] && v === c[(i + 1) % c.length]);
      expect(e).toBeDefined();
      sum += e![2];
    }
    expect(sum).toBeLessThan(0);
  });
});
