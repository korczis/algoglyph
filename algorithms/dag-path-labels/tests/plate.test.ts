// The plate's kernel against the paths pulled backwards in exact arithmetic (the oracle's method,
// not the kernel's), on every input shape it offers, at several sizes, seeds and numbers of flags;
// the same answer as the package's script on the same graph; and the plate as the page loads it.
import { describe, expect, it } from 'vitest';
import { makeGraph } from '../../../src/engines/graph/graph';
import { trace, work } from '../../../src/engines/graph/trace';
import { exactPaths } from '../../../src/contract/dag-path-labels.mjs';
import { loadPlate } from '../../../src/registry';
import { installBrowserStubs } from '../../../test/support/p5-stub';
import { run } from '../../../test/support/package';
import { CAP, kernel, labelOf, request, type PathLabelResult } from '../plate/kernel';

installBrowserStubs();
const SEEDS = [11, 29];

const runOn = (g: ReturnType<typeof makeGraph>, flags: number, seed: number) => {
  const t = trace(kernel, g, { s: g.s, t: g.t, p: { flags } }, seed);
  expect(t.truncated).toBe(false);
  expect(work(t.counts)).toBeGreaterThan(0);
  return t.result as PathLabelResult;
};

describe('dag-path-labels (the plate)', () => {
  for (const shape of kernel.inputs) {
    it(`counts the paths by labels as pulling them exactly does, on ${shape} inputs`, () => {
      for (const n of [kernel.n!.min, kernel.n!.value, kernel.n!.max]) {
        for (const seed of SEEDS) {
          for (const flags of [1, 2, 8]) {
            const g = makeGraph(shape, n, seed + n);
            const r = runOn(g, flags, seed);
            expect(r.acyclic).toBe(true);
            const exact = exactPaths(request(g, g.s, flags));
            const want = exact.map((l) => l.map(([f, c]) => [f, c > BigInt(CAP) ? CAP : Number(c)]));
            expect(r.paths, `${shape} n=${n} seed=${seed} flags=${flags}`).toEqual(want);
            expect(r.saturated).toBe(exact.some((l) => l.some(([, c]) => c > BigInt(CAP))));
            r.order.forEach((v) => expect(r.total[v]).toBe(Math.min(CAP, r.paths[v].reduce((t, [, c]) => t + c, 0))));
          }
        }
      }
    }, 120_000);
  }

  it('labels every third edge with one flag, the flags in turn', () => {
    expect(Array.from({ length: 10 }, (_, e) => labelOf(e, 2))).toEqual([1, 0, 0, 2, 0, 0, 1, 0, 0, 2]);
    expect(labelOf(9, 8)).toBe(8);
    expect(labelOf(3, 0)).toBe(1);
  });

  it('answers as the package\'s script does on the same graph', async () => {
    const g = makeGraph('dag', 40, 51);
    const r = runOn(g, 3, 3);
    // the script follows each vertex's edges in input order, as the plate follows g.out
    const req = request(g, g.s, 3);
    const ordered = Array.from({ length: g.n }, (_, u) => g.out[u].map((e) => req.edges[e])).flat();
    expect(ordered).toHaveLength(req.edges.length);
    const out = await run('dag-path-labels', { ...req, edges: ordered });
    expect([out.paths, out.order, out.total]).toEqual([r.paths, r.order, r.total]);
  });

  it('reports what it reached, how many paths and how many pass each flag; a cycle by name', () => {
    const g = makeGraph('dag', 20, 7);
    const r = runOn(g, 2, 1);
    const [reached, all, flags] = kernel.report!(r, g, { s: g.s, t: g.t, p: { flags: 2 } } as never);
    expect(reached.value).toBe(`${r.order.length} of ${g.n} vertices`);
    expect(Number(all.value)).toBe(r.order.reduce((t, v) => t + r.total[v], 0));
    expect(flags.value).toMatch(/^flag 1: \d+, flag 2: \d+$/);
    const [cycle] = kernel.report!({ acyclic: false, order: [], cycle: [3, 4], paths: [], total: [], saturated: false }, g, { s: g.s, t: g.t, p: {} } as never);
    expect(cycle).toEqual({ label: 'Cycle', value: '3 → 4 → 3: infinitely many paths' });
  });

  it('is what the page loads: the graph engine\'s plate with its Flags control', async () => {
    const plate = await loadPlate('dag-path-labels');
    expect(plate?.params.map((p) => p.key)).toEqual(expect.arrayContaining(['shape', 'n', 'pace', 'loop', 'flags']));
  });
});
