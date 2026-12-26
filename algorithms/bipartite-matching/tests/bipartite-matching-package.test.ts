// The bipartite-matching package, run from its file, held to the kernel the plate draws: the same
// partner for every left vertex, and the same König cover, on the plate's own graphs.
import { describe, expect, it } from 'vitest';
import { makeGraph } from '../../../src/engines/graph/graph';
import { defaultParams, trace } from '../../../src/engines/graph/trace';
import { kernel, konigCover } from '../../../src/kernels/graph/bipartite-matching';
import { runFile } from '../../../test/support/package';

describe('bipartite-matching (algorithm.rhai)', () => {
  it.each([4, 21, 40, 90])('agrees with the plate\'s kernel on %i vertices', async (n) => {
    for (const seed of [1, 7]) {
      const g = makeGraph('bipartite', n, seed);
      const { mate } = trace(kernel, g, { s: 0, t: 0, p: defaultParams(kernel) }).result!;
      const all = Array.from({ length: g.n }, (_, v) => v);
      const left = all.filter((v) => g.truth[v] === 0), right = all.filter((v) => g.truth[v] !== 0);
      // each left vertex's edges in the order the kernel takes them
      const edges = left.flatMap((u, i) => g.out[u].map((e) => [i, right.indexOf(g.eu[e] === u ? g.ev[e] : g.eu[e])]));
      const { output, check } = await runFile('bipartite-matching', { left: left.length, right: right.length, edges });
      expect(check, `its own check, seed ${seed}`).toBe(true);
      expect(output.pairs).toEqual(left.flatMap((u, i) => (mate[u] < 0 ? [] : [[i, right.indexOf(mate[u])]])));
      const cover = konigCover(g, mate);
      expect(output.cover_left).toEqual(left.flatMap((u, i) => (cover[u] ? [i] : [])));
      expect(output.cover_right).toEqual(right.flatMap((r, i) => (cover[r] ? [i] : [])));
    }
  });
});
