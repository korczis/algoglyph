// The dag-shortest-paths package, run from its file, held to the kernel the plate draws: the same
// topological order, distances and tree, from the first vertex and from one in the middle.
import { describe, expect, it } from 'vitest';
import { makeGraph } from '../../../src/engines/graph/graph';
import { defaultParams, trace } from '../../../src/engines/graph/trace';
import { kernel } from '../../../src/kernels/graph/dag-shortest-paths';
import { runFile } from '../../../test/support/package';

describe('dag-shortest-paths (algorithm.rhai)', () => {
  for (const shape of kernel.inputs) it(`agrees with the plate's kernel on ${shape}`, async () => {
    for (const n of [4, 30, 80]) for (const s of [0, n >> 1]) {
      const g = makeGraph(shape, n, 5);
      const { dist, parentEdge, order } = trace(kernel, g, { s, t: 0, p: defaultParams(kernel) }).result!;
      const edges = Array.from({ length: g.m }, (_, e) => [g.eu[e], g.ev[e], g.w[e]]);
      const { output, check } = await runFile('dag-shortest-paths', { vertices: g.n, source: s, edges });
      expect(check, `its own check, ${n} vertices from ${s}`).toBe(true);
      expect(output.order).toEqual(order);
      expect(output.dist).toEqual(dist.map((d) => (Number.isFinite(d) ? d : null)));
      expect(output.parent).toEqual(parentEdge.map((e) => (e < 0 ? -1 : g.eu[e])));
    }
  });
});
