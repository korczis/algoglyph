// The path-compression package, run from its file, held to the kernel the plate draws: the same arrays in
// the end and the same number of reads and writes, on every input shape of the plate.
import { describe, expect, it } from 'vitest';
import { SHAPES, trace, workload } from '../../../src/engines/tree/trace';
import { kernel } from '../../../src/kernels/tree/path-compression';
import { runFile } from '../../../test/support/package';

describe('path-compression (algorithm.rhai)', () => {
  it.each(SHAPES.pairs.map((s) => s.value))('agrees with the plate\'s kernel on %s connections', async (shape) => {
    for (const n of [2, 24, 64]) {
      const w = workload('pairs', shape, n, 7, { perSite: 1.5 });
      const { store, counts } = trace(kernel, w);
      const { output, check } = await runFile('path-compression', { sites: n, pairs: w.pairs });
      expect(check, `its own check, ${n} sites`).toBe(true);
      expect(output.parent).toEqual(store.arr.slice(0, n));
      expect(output.size).toEqual(store.arr.slice(n, 2 * n));
      expect(output.accesses).toBe(counts.reads + counts.writes);
    }
  });
});
