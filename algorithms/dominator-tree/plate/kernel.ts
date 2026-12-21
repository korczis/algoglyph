import type { GraphKernel } from '../../../src/engines/graph/trace';

export interface DominatorResult { order: number[]; semi: number[]; idom: number[]; depth: number[] }

// Lengauer and Tarjan's simple algorithm, the plate of algorithms/dominator-tree: the same search
// (depth first from the source, each vertex's edges in their order), the same semidominators and
// the same answer as its algorithm.rhai, drawn as it goes. The search's tree edges are drawn as it
// enters each vertex; then, from the last number down, each vertex's semidominator is found (its
// colour shows its number, the lower the nearer the source); last, in increasing number, each
// vertex gets its immediate dominator and its colour turns to its depth in the dominator tree.
// A vertex the source does not reach keeps no colour. -1 marks none in every list.
export const kernel: GraphKernel<DominatorResult> = {
  goal: 'dominators',
  inputs: ['digraph', 'dag', 'reasoning'],
  // a reader's edge list (ADR 0010), each row an edge from `from` to `to`: the source is the root
  reads: { directed: true },
  n: { min: 6, max: 200, value: 40 },
  pick: 's',
  endpoints: 's',
  view: { colour: 'value' },
  names: { frontier: 'Numbered', done: 'Dominator fixed', tree: 'Search tree edges', value: 'Number, then depth in the dominator tree' },
  readouts: ['scans', 'frontier', 'done', 'rounds'],
  chart: { title: 'Vertices numbered and fixed', y: 'vertices', series: ['frontier', 'done'] },
  *steps(ops, { s }) {
    const g = ops.g;
    const n = g.n;
    const number = new Array<number>(n).fill(-1);
    const parent = new Array<number>(n).fill(-1);
    const order: number[] = [];
    // 1. the search: numbered on entry
    number[s] = 0; order.push(s); ops.value(s, 0); ops.discover(s);
    const stack: [number, number][] = [[s, 0]];
    while (stack.length) {
      const top = stack[stack.length - 1];
      const u = top[0];
      if (top[1] === g.out[u].length) { stack.pop(); continue; }
      const e = g.out[u][top[1]++];
      ops.scan(e);
      const v = g.ev[e];
      if (number[v] >= 0) continue;
      number[v] = order.length; parent[v] = u; order.push(v);
      ops.parent(v, e); ops.value(v, number[v]); ops.discover(v);
      stack.push([v, 0]);
      yield;
    }
    ops.round();
    yield;
    const pred: number[][] = Array.from({ length: n }, () => []);
    for (let e = 0; e < g.m; e++) if (number[g.eu[e]] >= 0) pred[g.ev[e]].push(g.eu[e]);
    // 2. semidominators from the last number down, through the forest with path compression
    const semi = number.slice();
    const label = Array.from({ length: n }, (_, v) => v);
    const ancestor = new Array<number>(n).fill(-1);
    const bucket: number[][] = Array.from({ length: n }, () => []);
    const idom = new Array<number>(n).fill(-1);
    const lowest = (v: number): number => {
      if (ancestor[v] < 0) return v;
      const path: number[] = [];
      let x = v;
      while (ancestor[ancestor[x]] >= 0) { path.push(x); x = ancestor[x]; }
      for (let y = path.pop(); y !== undefined; y = path.pop()) {
        const a = ancestor[y];
        if (semi[label[a]] < semi[label[y]]) label[y] = label[a];
        ancestor[y] = ancestor[a];
      }
      return label[v];
    };
    for (let k = order.length - 1; k > 0; k--) {
      const w = order[k];
      for (const u of pred[w]) { const x = lowest(u); if (semi[x] < semi[w]) semi[w] = semi[x]; }
      ops.value(w, semi[w]);
      bucket[order[semi[w]]].push(w);
      const p = parent[w];
      ancestor[w] = p;
      for (const v of bucket[p].splice(0)) { const u = lowest(v); idom[v] = semi[u] < semi[v] ? u : p; }
      yield;
    }
    ops.round();
    yield;
    // 3. the correction, in increasing number; the colour becomes the depth in the dominator tree
    const depth = new Array<number>(n).fill(-1);
    depth[s] = 0; ops.value(s, 0); ops.settle(s);
    for (const w of order.slice(1)) {
      if (idom[w] !== order[semi[w]]) idom[w] = idom[idom[w]];
      depth[w] = depth[idom[w]] + 1;
      ops.value(w, depth[w]); ops.settle(w);
      yield;
    }
    ops.round();
    const semiVertex = semi.map((k, v) => (v === s || k < 0 ? -1 : order[k]));
    return { order, semi: semiVertex, idom, depth };
  },
  report(r, g) {
    const reached = r.order.length;
    const deepest = Math.max(...r.depth);
    const chain: number[] = [];
    for (let v = r.depth.indexOf(deepest); v >= 0; v = r.idom[v]) chain.unshift(v);
    return [
      { label: 'Reached', value: `${reached} of ${g.n} vertices` },
      { label: 'Deepest chain', value: chain.join(' → ') },
    ];
  },
};
