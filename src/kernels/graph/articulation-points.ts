import { V, type GraphKernel } from '../../engines/graph/trace';
import { lowLink } from './_lowlink';
import { EDGES_PER_VERTEX_PARAM } from './_density';

export interface ArticulationResult { cut: boolean[]; block: number[] }

// One DFS with low points. A non-root vertex u separates its child v's subtree when no back
// edge from that subtree climbs above u (low[v] >= disc[u]); a root separates when it has two
// tree children. The edges stacked since the tree edge (u, v) then form one biconnected block.
export const kernel: GraphKernel<ArticulationResult> = {
  goal: 'articulation',
  inputs: ['geometric', 'small-world', 'random', 'islands'],
  // a reader's edge list (ADR 0010), each row an edge between `from` and `to`, either way: cut
  // vertices are of an undirected graph
  reads: { directed: false },
  n: { min: 6, max: 300, value: 70 },
  params: [EDGES_PER_VERTEX_PARAM],
  pick: 's',
  endpoints: 's',
  names: { frontier: 'On the stack', done: 'Finished', marked: 'Articulation points', tree: 'DFS tree edges', value: 'Low point' },
  // No engine 'marked' row: the marks are set after the search ends, and the report counts them.
  readouts: ['scans', 'done', 'tree'],
  chart: { title: 'Depth of the stack', y: 'vertices', series: ['frontier', 'done'] },
  *steps(ops, { s }) {
    const g = ops.g;
    const cut = new Array<boolean>(g.n).fill(false);
    const block = new Array<number>(g.m).fill(-1);
    const stacked: number[] = [];
    let blocks = 0;
    const ll = yield* lowLink(ops, s, {
      edge: (e) => { stacked.push(e); },
      child: (u, v, e, l) => {
        if (l.low[v] < l.disc[u]) return;
        if (!l.isRoot[u]) cut[u] = true;
        for (;;) {
          const f = stacked.pop() as number;
          block[f] = blocks;
          if (f === e) break;
        }
        blocks++;
      },
    });
    for (let v = 0; v < g.n; v++) if (ll.isRoot[v] && ll.children[v] >= 2) cut[v] = true;
    for (let v = 0; v < g.n; v++) if (cut[v]) ops.vertex(v, V.mark);
    return { cut, block };
  },
  report(r, g) {
    // a cut vertex lies on a cycle when one of its blocks has two edges or more: a block that is
    // not a single bridge holds a cycle through each of its vertices
    const size = new Map<number, number>();
    for (const b of r.block) if (b >= 0) size.set(b, (size.get(b) ?? 0) + 1);
    const onCycle = new Array<boolean>(g.n).fill(false);
    for (let e = 0; e < g.m; e++) {
      if ((size.get(r.block[e]) ?? 0) < 2) continue;
      onCycle[g.eu[e]] = true; onCycle[g.ev[e]] = true;
    }
    return [
      { label: 'Articulation points', value: String(r.cut.filter(Boolean).length) },
      { label: 'Biconnected blocks', value: String(size.size) },
      { label: 'Articulation points on a cycle', value: String(r.cut.filter((c, v) => c && onCycle[v]).length) },
    ];
  },
};
