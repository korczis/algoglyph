// The critical-path package, run from its file, held to the kernel the plate draws: the same starts,
// finishes, slack and length for the durations and dependencies of the plate's own graphs.
import { describe, expect, it } from 'vitest';
import { makeGraph } from '../../../src/engines/graph/graph';
import { defaultParams, trace } from '../../../src/engines/graph/trace';
import { kernel } from '../../../src/kernels/graph/critical-path';
import { runFile } from '../../../test/support/package';

describe('critical-path (algorithm.rhai)', () => {
  it.each([3, 20, 40, 90])('agrees with the plate\'s kernel on %i tasks', async (n) => {
    for (const seed of [1, 7]) {
      const g = makeGraph('dag', n, seed);
      const { es, lf, slack, length } = trace(kernel, g, { s: 0, t: 0, p: defaultParams(kernel) }).result!;
      const edges = Array.from({ length: g.m }, (_, e) => [g.eu[e], g.ev[e]]);
      const { output, check } = await runFile('critical-path', { durations: g.vw, edges });
      expect(check, `its own check, seed ${seed}`).toBe(true);
      expect(output).toMatchObject({ earliest: es, latest: lf, slack, length });
    }
  });
});
