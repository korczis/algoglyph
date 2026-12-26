// The transitive-closure package, run from its file, held to the kernel the plate draws: the same matrix
// on every shape and size, and the same number of matrix writes, one per pair.
import { describe, expect, it } from 'vitest';
import { makeGraph } from '../../../src/engines/graph/graph';
import { defaultParams, trace } from '../../../src/engines/graph/trace';
import { kernel } from '../../../src/kernels/graph/transitive-closure';
import { runFile } from '../../../test/support/package';

describe('transitive-closure (algorithm.rhai)', () => {
  for (const shape of kernel.inputs) it(`agrees with the plate's kernel on ${shape}`, async () => {
    for (const n of [4, 13, 24]) for (const seed of [1, 7]) {
      const g = makeGraph(shape, n, seed);
      const { reach } = trace(kernel, g, { s: 0, t: 0, p: defaultParams(kernel) }).result!;
      const edges = Array.from({ length: g.m }, (_, e) => [g.eu[e], g.ev[e]]);
      const { output, check } = await runFile('transitive-closure', { vertices: g.n, edges });
      expect(check, `its own check, ${n} vertices, seed ${seed}`).toBe(true);
      const lists = Array.from({ length: g.n }, (_, i) => Array.from({ length: g.n }, (__, j) => j).filter((j) => reach[i * g.n + j]));
      expect(output.reaches).toEqual(lists);
      expect(output.pairs).toBe(lists.flat().length);
    }
  });
});
