// The kosaraju-scc package, run from its file, held to the kernel the plate draws: the same component
// for every vertex, numbered alike, on every shape.
import { describe, expect, it } from 'vitest';
import { makeGraph } from '../../../src/engines/graph/graph';
import { defaultParams, trace } from '../../../src/engines/graph/trace';
import { kernel } from '../../../src/kernels/graph/kosaraju-scc';
import { runFile } from '../../../test/support/package';

describe('kosaraju-scc (algorithm.rhai)', () => {
  for (const shape of kernel.inputs) it(`agrees with the plate's kernel on ${shape}`, async () => {
    for (const n of [6, 30, 70]) {
      const g = makeGraph(shape, n, 5);
      const { comp } = trace(kernel, g, { s: 0, t: 0, p: defaultParams(kernel) }).result!;
      const edges = Array.from({ length: g.m }, (_, e) => [g.eu[e], g.ev[e]]);
      const { output, check } = await runFile('kosaraju-scc', { vertices: g.n, edges });
      expect(check, `its own check, ${n} vertices`).toBe(true);
      expect(output.component).toEqual(comp);
    }
  });
});
