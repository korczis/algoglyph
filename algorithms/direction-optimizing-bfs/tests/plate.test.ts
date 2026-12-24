// The plate's kernel against distances found by relaxing every link, on every input shape it offers,
// at several sizes, seeds, alphas and betas; the same answer and work as the package's script on the
// same graph; and the plate as the page loads it.
import { describe, expect, it } from 'vitest';
import { hopsByRelaxation } from '../../../scripts/lib/mcp-certificates-core.mjs';
import { makeGraph, other, type Graph } from '../../../src/engines/graph/graph';
import { defaultParams, trace, work } from '../../../src/engines/graph/trace';
import { loadPlate } from '../../../src/registry';
import { installBrowserStubs } from '../../../test/support/p5-stub';
import { run } from '../../../test/support/package';
import { kernel, type DirectionResult } from '../plate/kernel';

installBrowserStubs();
const linksOf = (g: Graph) => g.out.map((l, u) => l.map((e) => other(g, e, u)));
const runOn = (g: Graph, p = {}) => {
  const t = trace(kernel, g, { s: g.s, t: g.t, p: { ...defaultParams(kernel), ...p } }, 1);
  expect(t.truncated).toBe(false);
  expect(work(t.counts)).toBeGreaterThan(0);
  expect(t.counts.scans).toBe((t.result as DirectionResult).examined);
  return t.result as DirectionResult;
};

describe('direction-optimizing-bfs (the plate)', () => {
  for (const shape of kernel.inputs) {
    it(`gives the fewest links on ${shape} inputs, from either side`, () => {
      for (const n of [kernel.n!.min, kernel.n!.value, kernel.n!.max]) {
        const g = makeGraph(shape, n, 11 + n);
        const links = linksOf(g), want = hopsByRelaxation({ links, source: g.s });
        for (const [alpha, beta] of [[0, 1], [14, 24], [30, 2]]) {
          const r = runOn(g, { alpha, beta });
          expect(r.dist, `${shape} ${n} ${alpha}`).toEqual(want);
          r.parent.forEach((u, v) => { if (want[v] > 0) expect([links[u].includes(v), want[u]]).toEqual([true, want[v] - 1]); else expect(u).toBe(-1); });
        }
      }
    });
  }

  it('answers as the package\'s script does on the same graph: distances, sides and work', async () => {
    for (const [shape, alpha, beta] of [['small-world', 14, 24], ['digraph', 30, 3], ['random', 0, 24]] as const) {
      const g = makeGraph(shape, 140, 51);
      const r = runOn(g, { alpha, beta });
      const out = await run('direction-optimizing-bfs', { links: linksOf(g), source: g.s, alpha, beta });
      const sides = (out.events as { event: string; direction: string }[]).filter((e) => e.event === 'level').map((e) => e.direction);
      expect([out.distance, sides, out.top_down_edges], shape).toEqual([r.dist, r.sides, r.plain]);
      // the graph lists the links into a vertex in its own order, so a bottom-up look may be longer or shorter
      if (alpha === 0) expect(out.edges_examined).toBe(r.examined);
    }
  });

  it('reports what it reached, the sides and the work beside a plain search', () => {
    const r: DirectionResult = { dist: [0, 1, -1], parent: [-1, 0, -1], sides: ['down', 'up'], examined: 3, plain: 5 };
    const lines = (x: DirectionResult) => kernel.report!(x, {} as Graph, { s: 0, t: 0, p: {} }).map((l) => l.value);
    expect(lines(r)).toEqual(['2 vertices', 'down, up', '3; a plain search 5, 2 more']);
    expect(lines({ ...r, examined: 9 })[2]).toBe('9; a plain search 5, 4 fewer');
  });

  it('is what the page loads: the graph engine\'s plate with the source to tap and both numbers to set', async () => {
    const plate = await loadPlate('direction-optimizing-bfs');
    expect(plate?.params.map((p) => p.key)).toEqual(expect.arrayContaining(['shape', 'n', 'alpha', 'beta']));
  });
});
