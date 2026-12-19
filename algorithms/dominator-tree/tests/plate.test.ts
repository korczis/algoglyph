// The plate's kernel against dominance by its definition (a vertex taken out cuts the source off),
// on every input shape it offers, at several sizes and seeds; the same answer as the package's
// script on the same graph; and the plate as the page loads it.
import { describe, expect, it } from 'vitest';
import { makeGraph, type Graph } from '../../../src/engines/graph/graph';
import { defaultParams, trace, work } from '../../../src/engines/graph/trace';
import { loadPlate } from '../../../src/registry';
import { installBrowserStubs } from '../../../test/support/p5-stub';
import { run } from '../../../test/support/package';
import { kernel, type DominatorResult } from '../plate/kernel';

installBrowserStubs();
const SEEDS = [11, 29];

/** What the source reaches with `gone` taken out (-1: nothing taken out). */
function reach(g: Graph, gone: number): boolean[] {
  const seen = new Array<boolean>(g.n).fill(false);
  if (gone === g.s) return seen;
  seen[g.s] = true;
  for (const todo = [g.s]; todo.length;) {
    const u = todo.pop()!;
    for (let e = 0; e < g.m; e++) if (g.eu[e] === u && g.ev[e] !== gone && !seen[g.ev[e]]) { seen[g.ev[e]] = true; todo.push(g.ev[e]); }
  }
  return seen;
}

const runOn = (g: Graph, seed: number) => {
  const t = trace(kernel, g, { s: g.s, t: g.t, p: defaultParams(kernel) }, seed);
  expect(t.truncated).toBe(false);
  expect(work(t.counts)).toBeGreaterThan(0);
  return t.result as DominatorResult;
};

describe('dominator-tree (the plate)', () => {
  for (const shape of kernel.inputs) {
    it(`gives each vertex the dominator found by taking vertices out, on ${shape} inputs`, () => {
      for (const n of [kernel.n!.min, kernel.n!.value, kernel.n!.max]) {
        for (const seed of SEEDS) {
          const g = makeGraph(shape, n, seed + n);
          const r = runOn(g, seed);
          const all = reach(g, -1);
          const without = Array.from({ length: g.n }, (_, d) => reach(g, d));
          const strict = Array.from({ length: g.n }, (_, w) => (w === g.s || !all[w] ? []
            : Array.from({ length: g.n }, (_, d) => d).filter((d) => d !== w && !without[d][w])));
          for (let w = 0; w < g.n; w++) {
            // the immediate dominator is the strict dominator every other one dominates
            const want = strict[w].reduce((a, d) => (a < 0 || strict[d].length > strict[a].length ? d : a), -1);
            expect(r.idom[w], `${shape} n=${n} seed=${seed}: idom of ${w}`).toBe(want);
            expect(r.depth[w]).toBe(all[w] ? strict[w].length : -1);
            if (r.semi[w] >= 0) expect(r.order.indexOf(r.semi[w])).toBeLessThan(r.order.indexOf(w));
          }
          expect(r.order.length).toBe(all.filter(Boolean).length);
        }
      }
    }, 120_000);
  }

  it('answers as the package\'s script does on the same graph', async () => {
    const g = makeGraph('digraph', 40, 51);
    const r = runOn(g, 3);
    const edges = Array.from({ length: g.m }, (_, e) => [g.eu[e], g.ev[e]]);
    // the script follows each vertex's edges in input order, as the plate follows g.out
    const ordered = Array.from({ length: g.n }, (_, u) => g.out[u].map((e) => [g.eu[e], g.ev[e]])).flat();
    expect(ordered).toHaveLength(edges.length);
    const out = await run('dominator-tree', { vertices: g.n, root: g.s, edges: ordered });
    expect([out.idom, out.order]).toEqual([r.idom, r.order]);
  });

  it('reports what it reached and its deepest chain', () => {
    const g = makeGraph('dag', 20, 7);
    const r = runOn(g, 1);
    const [reached, chain] = kernel.report!(r, g, { s: g.s, t: g.t, p: {} } as never);
    expect(reached.value).toBe(`${r.order.length} of ${g.n} vertices`);
    const path = chain.value.split(' → ').map(Number);
    expect(path[0]).toBe(g.s);
    path.slice(1).forEach((v, i) => expect(r.idom[v]).toBe(path[i]));
  });

  it('is what the page loads: the graph engine\'s plate with the source to tap', async () => {
    const plate = await loadPlate('dominator-tree');
    expect(plate?.params.map((p) => p.key)).toEqual(expect.arrayContaining(['shape', 'n', 'pace', 'loop']));
    expect(plate?.params.find((p) => p.key === 'shape')).toBeDefined();
  });
});
