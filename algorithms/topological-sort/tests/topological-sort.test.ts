// The topological sort's package: every edge points forward in its order, and a cycle is refused
// as one (checked here edge by edge, not by the package's own check).
import { describe, expect, it } from 'vitest';
import { run } from '../../../test/support/package';

describe('topological-sort (algorithm.rhai)', () => {
  it('orders every vertex once, every edge forward', async () => {
    const edges = [[2, 3], [0, 6], [0, 1], [2, 0], [11, 12], [9, 12], [9, 10], [9, 11], [3, 5], [8, 7], [5, 4], [0, 5], [6, 4], [6, 9], [7, 6]];
    const r = await run('topological-sort', { edges, vertices: 13 });
    const order = r.order as number[];
    expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: 13 }, (_, i) => i));
    for (const [u, v] of edges) expect(order.indexOf(u)).toBeLessThan(order.indexOf(v));
    expect(r.acyclic).toBe(true);
  });

  it('finds a cycle, every edge of which is in the input', async () => {
    const edges = [[0, 1], [1, 2], [2, 0], [2, 3]];
    const r = await run('topological-sort', { edges, vertices: 4 });
    expect(r.acyclic).toBe(false);
    const c = r.cycle as number[];
    expect(c.length).toBeGreaterThan(1);
    for (let i = 0; i < c.length; i++) expect(edges.some(([u, v]) => u === c[i] && v === c[(i + 1) % c.length])).toBe(true);
  });
});
