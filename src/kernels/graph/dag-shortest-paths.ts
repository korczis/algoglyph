import type { Graph } from '../../engines/graph/graph';
import type { GraphKernel } from '../../engines/graph/trace';

export interface DagSpResult { dist: number[]; parentEdge: number[]; order: number[] }

/**
 * One directed cycle among the vertices Kahn never ordered (a reader's table may have one): from
 * the smallest of them, step back along an in-edge from another unordered vertex, which every
 * unordered vertex has, until a vertex repeats; the loop closed is a cycle, given forwards.
 */
function aCycle(g: Graph, ordered: boolean[]): string {
  const at = new Map<number, number>(); const back: number[] = [];
  for (let v = ordered.indexOf(false); v >= 0 && !at.has(v);) {
    at.set(v, back.length); back.push(v);
    const e = g.in[v].find((f) => !ordered[g.eu[f]]);
    v = e === undefined ? -1 : g.eu[e];
    if (v >= 0 && at.has(v)) {
      const c = back.slice(at.get(v));
      const cycle = [c[0], ...c.slice(1).reverse(), c[0]];
      const shown = cycle.length > 13 ? [...cycle.slice(0, 12), '...'] : cycle;
      return `${c.length} vertices: ${shown.join(' → ')}`;
    }
  }
  return 'none found';
}

// A topological order first (Kahn: repeatedly take a vertex with no unprocessed in-edges),
// then each vertex's out-edges are relaxed once, in that order. Every predecessor is final
// before a vertex is reached, so one pass suffices, and negative weights do no harm.
export const kernel: GraphKernel<DagSpResult> = {
  goal: 'sssp',
  inputs: ['signed-dag', 'dag'],
  // a reader's edge list (ADR 0010), each row an edge from `from` to `to`; a cycle is reported, not
  // followed
  reads: { directed: true },
  n: { min: 4, max: 400, value: 80 },
  pick: 's',
  endpoints: 's',
  view: { colour: 'value' },
  names: { frontier: 'Ordered, not relaxed', done: 'Relaxed', tree: 'Shortest-path tree', value: 'Distance' },
  readouts: ['scans', 'relaxations', 'done', 'rounds'],
  chart: { title: 'Ordering, then one relaxation pass', y: 'vertices', series: ['frontier', 'done'] },
  *steps(ops, { s }) {
    const g = ops.g;
    const indeg = new Array<number>(g.n).fill(0);
    for (let e = 0; e < g.m; e++) { ops.scan(e); indeg[g.ev[e]]++; }
    const order: number[] = [];
    for (let v = 0; v < g.n; v++) if (!indeg[v]) { order.push(v); ops.discover(v); }
    for (let h = 0; h < order.length; h++) {
      for (const e of g.out[order[h]]) {
        ops.scan(e);
        if (--indeg[g.ev[e]] === 0) { order.push(g.ev[e]); ops.discover(g.ev[e]); }
      }
    }
    ops.round();
    yield;
    const dist = new Array<number>(g.n).fill(Infinity);
    const parentEdge = new Array<number>(g.n).fill(-1);
    dist[s] = 0;
    ops.value(s, 0);
    for (const u of order) {
      // its predecessors are final, so an infinite distance is final too: the source cannot reach
      // u, its out-edges are skipped and it is never relaxed (it stays ordered, not relaxed)
      if (!Number.isFinite(dist[u])) continue;
      ops.settle(u);
      yield;
      for (const e of g.out[u]) {
        ops.scan(e);
        const v = g.ev[e];
        const d = dist[u] + g.w[e];
        const improved = d < dist[v];
        ops.relax(e, improved);
        if (!improved) continue;
        dist[v] = d; parentEdge[v] = e;
        ops.value(v, d);
        ops.parent(v, e);
      }
    }
    ops.round();
    yield;
    return { dist, parentEdge, order };
  },
  report(r, g) {
    // only an ordered vertex has a final distance: on a DAG that is every vertex, but on a reader's
    // table with a cycle Kahn never orders a vertex on the cycle or behind one, and the readouts
    // leave those out and say how many they are
    const fin = r.order.map((v) => r.dist[v]).filter(Number.isFinite);
    // the farthest distance in a row of its own, so that its first number is the distance
    const rows = fin.length ? [
      { label: 'Reached', value: `${fin.length} vertices, distances ${Math.min(...fin)} to ${Math.max(...fin)}` },
      { label: 'Farthest', value: `${Math.max(...fin)} from the source` },
    ] : [{ label: 'Reached', value: 'none: the source is on a cycle or behind one' }];
    const left = g.n - r.order.length;
    if (left) {
      const ordered = new Array<boolean>(g.n).fill(false);
      for (const v of r.order) ordered[v] = true;
      rows.push({ label: 'Not a DAG', value: `${left} of ${g.n} vertices on a cycle or behind one, never ordered: no distance computed for them` },
        { label: 'A cycle', value: aCycle(g, ordered) });
    }
    return rows;
  },
};
