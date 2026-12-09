import { other } from '../../engines/graph/graph';
import { E, type GraphKernel } from '../../engines/graph/trace';

export interface EulerResult { tour: number[]; edges: number[] }

// Hierholzer's algorithm with a stack: walk unused edges until stuck (which can only happen back
// at the start of the current cycle), then back up, emitting vertices; each back-up splices the
// next cycle into the tour. Every edge is walked once and emitted once. A vertex is exhausted
// when its last place on the stack is popped: a count of its places answers that in O(1), where
// a scan would read the stack, which grows with every edge walked, on every pop.
export const kernel: GraphKernel<EulerResult> = {
  goal: 'euler',
  inputs: ['eulerian'],
  // a reader's edge list (ADR 0010), each row an edge between `from` and `to`, either way; odd
  // degrees are reported
  reads: { directed: false },
  n: { min: 6, max: 200, value: 50 },
  pick: 's',
  endpoints: 's',
  names: { frontier: 'On the stack', done: 'Exhausted', tree: 'Walked, not yet in the tour', marked: 'In the tour' },
  readouts: ['scans', 'tree', 'frontier', 'done'],
  chart: { title: 'Edges walked and edges in the tour', y: 'edges', series: ['tree'] },
  *steps(ops, { s }) {
    const g = ops.g;
    const used = new Array<boolean>(g.m).fill(false);
    const next = new Array<number>(g.n).fill(0);
    const stack = [s]; const via = [-1];
    const onStack = new Array<number>(g.n).fill(0);
    onStack[s] = 1;
    const tour: number[] = []; const edges: number[] = [];
    ops.discover(s);
    while (stack.length) {
      const v = stack[stack.length - 1];
      let e = -1;
      while (next[v] < g.out[v].length) {
        const f = g.out[v][next[v]++];
        ops.scan(f);
        if (!used[f]) { e = f; break; }
      }
      if (e >= 0) {
        used[e] = true;
        ops.edge(e, E.tree);
        const w = other(g, e, v);
        stack.push(w); via.push(e);
        onStack[w]++;
        ops.discover(w);
      } else {
        stack.pop();
        const f = via.pop() as number;
        tour.push(v);
        if (f >= 0) { edges.push(f); ops.edge(f, E.mark); }
        if (--onStack[v] === 0) ops.settle(v);
        yield;
      }
    }
    tour.reverse(); edges.reverse();
    return { tour, edges };
  },
  report(r, g) {
    const rows = [{ label: 'Tour', value: `${r.edges.length} of ${g.m} edges, ${r.tour[0] === r.tour[r.tour.length - 1] ? 'closed' : 'open'}` }];
    // a reader's graph may have odd degrees, where no closed tour exists: the walk is then an
    // Euler path only from one of exactly two odd vertices, and checked edge by edge here
    const deg = new Array<number>(g.n).fill(0);
    for (let e = 0; e < g.m; e++) { deg[g.eu[e]]++; deg[g.ev[e]]++; }
    const odd = deg.filter((d) => d % 2).length;
    if (odd) {
      const trail = r.edges.every((e, i) => (g.eu[e] === r.tour[i] && g.ev[e] === r.tour[i + 1])
        || (g.ev[e] === r.tour[i] && g.eu[e] === r.tour[i + 1]));
      rows.push({ label: 'Odd degrees', value: `${odd} vertices, so no closed tour of every edge; ${trail
        ? 'the walk is one trail, an Euler path through every edge it reached'
        : 'the walk is not one trail: no Euler path starts at the source'}` });
    }
    return rows;
  },
};
