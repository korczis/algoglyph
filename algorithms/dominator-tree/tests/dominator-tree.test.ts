// The dominator tree's package as a reader's page runs it: every immediate dominator lies on every
// path from the root, checked here by taking the vertex out and searching again, not by the
// package's own check.
import { describe, expect, it } from 'vitest';
import { run } from '../../../test/support/package';

/** Whether the root reaches w with the vertex `gone` taken out. */
function reaches(edges: number[][], root: number, w: number, gone: number): boolean {
  if (root === gone) return false;
  const seen = new Set([root]);
  for (const todo = [root]; todo.length;) {
    const u = todo.pop()!;
    for (const [a, b] of edges) if (a === u && b !== gone && !seen.has(b)) { seen.add(b); todo.push(b); }
  }
  return seen.has(w);
}

describe('dominator-tree (algorithm.rhai)', () => {
  it('gives each reached vertex a dominator the root cannot get around', async () => {
    const edges = [[0, 1], [0, 2], [0, 3], [1, 4], [2, 1], [2, 4], [2, 5], [3, 6], [3, 7], [4, 12], [5, 8], [6, 9], [7, 9], [7, 10], [8, 5], [8, 11], [9, 11], [10, 9], [11, 0], [11, 9], [12, 8]];
    const r = await run('dominator-tree', { vertices: 13, root: 0, edges });
    const idom = r.idom as number[];
    expect(idom).toEqual([-1, 0, 0, 0, 0, 0, 3, 3, 0, 0, 7, 0, 4]);
    for (let w = 1; w < 13; w++) expect(reaches(edges, 0, w, idom[w]), `vertex ${w}`).toBe(false);
  });

  it('gives no dominator to the root or to what it does not reach', async () => {
    const r = await run('dominator-tree', { vertices: 4, root: 2, edges: [[2, 0], [0, 2]] });
    expect([r.idom, r.reachable, r.depth]).toEqual([[2, -1, -1, -1], 2, [1, -1, 0, -1]]);
  });
});
