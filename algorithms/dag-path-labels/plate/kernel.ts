import type { Graph } from '../../../src/engines/graph/graph';
import type { GraphKernel } from '../../../src/engines/graph/trace';

/** Where a count stops, as in algorithm.rhai: the largest whole number JavaScript keeps exactly. */
export const CAP = Number.MAX_SAFE_INTEGER;

export interface PathLabelResult {
  acyclic: boolean;
  /** The reached vertices in topological order; empty when a cycle is reached. */
  order: number[];
  /** A reached cycle's vertices in edge order; empty when there is none. */
  cycle: number[];
  /** For each vertex, [labels, paths] in increasing labels. */
  paths: [number, number][][];
  total: number[];
  saturated: boolean;
}

/**
 * The label of edge e when the plate has `flags` flags (1 to 8): every third edge carries one
 * flag, the flags taken in turn, so each flag marks a share of the routes; the others carry none.
 * The same rule gives the tests and the request sent to algorithm.rhai.
 */
export const labelOf = (e: number, flags: number): number => (e % 3 === 0 ? 1 << ((e / 3) % Math.max(1, flags)) : 0);

/** The plate's graph as the package's request: each edge [from, to, label]. */
export function request(g: Graph, s: number, flags: number): { vertices: number; source: number; edges: number[][] } {
  return { vertices: g.n, source: s, edges: Array.from({ length: g.m }, (_, e) => [g.eu[e], g.ev[e], labelOf(e, flags)]) };
}

// The paths of algorithms/dag-path-labels on the plate's graph: the same search (depth first from
// the source, each vertex's edges in their order), the same carrying in the reverse of its
// finishing order and the same cap as its algorithm.rhai, drawn as it goes. The search scans each
// edge and enters each vertex; then each vertex in topological order is settled and carries its
// paths along its edges, and every vertex's colour becomes the number of its paths, on a log
// scale. Every third edge carries a flag; the readouts say how many paths reach each flag.
export const kernel: GraphKernel<PathLabelResult> = {
  goal: 'path-labels',
  inputs: ['dag', 'reasoning'],
  // a reader's edge list (ADR 0010), each row an edge from `from` to `to`: paths start at the source
  reads: { directed: true },
  n: { min: 6, max: 200, value: 30 },
  params: [
    {
      kind: 'range', key: 'flags', label: 'Flags', min: 1, max: 8, step: 1, value: 2,
      hint: 'Every third edge carries one flag, the flags taken in turn; a path\'s labels are the flags of all its edges.',
    },
  ],
  pick: 's',
  endpoints: 's',
  view: { colour: 'value' },
  names: { frontier: 'Entered', done: 'Carried', tree: 'Search tree edges', value: 'Paths from the source (log scale)' },
  readouts: ['scans', 'frontier', 'done', 'rounds'],
  chart: { title: 'Vertices entered and carried', y: 'vertices', series: ['frontier', 'done'] },
  *steps(ops, { s, p }) {
    const g = ops.g;
    const n = g.n;
    const flags = Number(p?.flags ?? 2);
    // 1. the search: the reached vertices in topological order, or a cycle
    const state = new Array<number>(n).fill(0);
    const finished: number[] = [];
    let cycle: number[] = [];
    state[s] = 1; ops.discover(s);
    const stack: [number, number][] = [[s, 0]];
    while (stack.length && !cycle.length) {
      const top = stack[stack.length - 1];
      const u = top[0];
      if (top[1] === g.out[u].length) { stack.pop(); state[u] = 2; finished.push(u); continue; }
      const e = g.out[u][top[1]++];
      ops.scan(e);
      const v = g.ev[e];
      if (state[v] === 0) { state[v] = 1; ops.parent(v, e); ops.discover(v); stack.push([v, 0]); yield; } else if (state[v] === 1) {
        cycle = stack.slice(stack.findIndex((f) => f[0] === v)).map((f) => f[0]);
      }
    }
    ops.round();
    yield;
    const order = cycle.length ? [] : finished.reverse();
    // 2. each vertex's paths by labels, carried forward in that order
    const count: number[][] = Array.from({ length: n }, () => []);
    let saturated = false;
    for (const v of order) count[v] = new Array<number>(256).fill(0);
    if (order.length) count[s][0] = 1;
    const total = (v: number) => Math.min(CAP, count[v].reduce((t, c) => t + c, 0));
    for (const u of order) {
      ops.settle(u);
      ops.value(u, Math.log2(1 + total(u)));
      for (const e of g.out[u]) {
        const w = g.ev[e], l = labelOf(e, flags);
        for (let f = 0; f < 256; f++) {
          const c = count[u][f];
          if (c === 0) continue;
          const sum = count[w][f | l] + c;
          if (sum > CAP) saturated = true;
          count[w][f | l] = Math.min(sum, CAP);
        }
      }
      yield;
    }
    ops.round();
    const paths = count.map((row) => row.flatMap((c, f) => (c > 0 ? [[f, c] as [number, number]] : [])));
    return { acyclic: !cycle.length, order, cycle, paths, total: count.map((row, v) => (row.length ? total(v) : 0)), saturated };
  },
  report(r, g, opts) {
    if (!r.acyclic) return [{ label: 'Cycle', value: `${r.cycle.join(' → ')} → ${r.cycle[0]}: infinitely many paths` }];
    const flags = Number(opts.p?.flags ?? 2);
    const all = r.order.reduce((t, v) => Math.min(CAP, t + r.total[v]), 0);
    const marked = Array.from({ length: flags }, (_, b) => r.order.reduce((t, v) => Math.min(CAP, t + r.paths[v].filter(([f]) => f & (1 << b)).reduce((a, [, c]) => a + c, 0)), 0));
    return [
      { label: 'Reached', value: `${r.order.length} of ${g.n} vertices` },
      { label: 'Paths from the source', value: `${all}${r.saturated ? ' or more' : ''}` },
      { label: 'Paths through each flag', value: marked.map((c, b) => `flag ${b + 1}: ${c}`).join(', ') },
    ];
  },
};
