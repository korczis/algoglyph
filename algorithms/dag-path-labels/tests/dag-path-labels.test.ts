// The paths-by-labels package as a reader's page runs it: every count is checked here by walking
// the paths one by one, not by the package's own check.
import { describe, expect, it } from 'vitest';
import { run } from '../../../test/support/package';

type Edge = [number, number, number];

/** Every path from `s` walked one by one: [labels, count] per vertex, in increasing labels. */
function walked(n: number, s: number, edges: Edge[]): [number, number][][] {
  const by = Array.from({ length: n }, () => new Map<number, number>());
  const walk = (v: number, f: number) => {
    by[v].set(f, (by[v].get(f) ?? 0) + 1);
    for (const [a, b, l] of edges) if (a === v) walk(b, f | l);
  };
  walk(s, 0);
  return by.map((m) => [...m].sort((x, y) => x[0] - y[0]));
}

const REF: Edge[] = [[0, 1, 0], [1, 2, 0], [2, 3, 0], [2, 4, 1], [2, 8, 4], [3, 8, 0], [4, 5, 0], [4, 6, 0], [5, 6, 2], [6, 7, 0], [5, 8, 0], [8, 7, 0]];

describe('dag-path-labels (algorithm.rhai)', () => {
  it('counts every path to every vertex by the flags it passed', async () => {
    const r = await run('dag-path-labels', { vertices: 9, source: 0, edges: REF });
    const [paths, total] = [r.paths as number[][][], r.total as number[]];
    expect(paths).toEqual(walked(9, 0, REF));
    expect(paths[7]).toEqual([[0, 1], [1, 2], [3, 1], [4, 1]]);
    expect([r.acyclic, r.reachable, total[7], r.saturated]).toEqual([true, 9, 5, false]);
  });

  it('names a cycle the source reaches and counts nothing; one it does not reach changes nothing', async () => {
    const cyc = await run('dag-path-labels', { vertices: 4, source: 0, edges: [[0, 1, 0], [1, 2, 0], [2, 1, 4], [2, 3, 0]] });
    expect([cyc.acyclic, cyc.cycle, cyc.order, cyc.total]).toEqual([false, [1, 2], [], [0, 0, 0, 0]]);
    const away: Edge[] = [[0, 1, 0], [1, 2, 1], [3, 4, 0], [4, 3, 0]];
    const r = await run('dag-path-labels', { vertices: 5, source: 0, edges: away });
    expect([r.acyclic, r.paths]).toEqual([true, [[[0, 1]], [[0, 1]], [[1, 1]], [], []]]);
  });

  it('stops a count at 2^53 − 1 and says so', async () => {
    const edges: Edge[] = Array.from({ length: 56 }, (_, v) => [[v, v + 1, 0], [v, v + 1, 1]] as Edge[]).flat();
    const r = await run('dag-path-labels', { vertices: 57, source: 0, edges });
    expect([r.saturated, (r.paths as number[][][])[56], (r.total as number[])[56]]).toEqual([true, [[0, 1], [1, Number.MAX_SAFE_INTEGER]], Number.MAX_SAFE_INTEGER]);
  });
});
