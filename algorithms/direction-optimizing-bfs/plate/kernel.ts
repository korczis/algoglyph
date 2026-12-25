import { other } from '../../../src/engines/graph/graph';
import type { GraphKernel } from '../../../src/engines/graph/trace';

export interface DirectionResult { dist: number[]; parent: number[]; sides: ('down' | 'up')[]; examined: number; plain: number }

// The plate of algorithms/direction-optimizing-bfs: the same levels, the same rule and the same
// answer as its algorithm.rhai, drawn as it goes. A vertex takes the colour of its distance when it
// is reached; the link it was reached by is drawn as a tree edge. A level found bottom-up examines
// the links into the vertices not yet reached instead of those out of the frontier, and each vertex
// stops at its first link from the frontier. A round ends with each level.
export const kernel: GraphKernel<DirectionResult> = {
  goal: 'bfs',
  inputs: ['small-world', 'random', 'communities', 'grid', 'digraph'],
  // a reader's edge list (ADR 0010), each row a link from `from` to `to`
  reads: { directed: true },
  n: { min: 8, max: 400, value: 110 },
  params: [
    { kind: 'range', key: 'alpha', label: 'Alpha: how soon it turns up (0: never)', min: 0, max: 30, step: 1, value: 14, rebuild: true },
    { kind: 'range', key: 'beta', label: 'Beta: how late it turns down', min: 1, max: 60, step: 1, value: 24, rebuild: true },
  ],
  pick: 's',
  endpoints: 's',
  view: { colour: 'value' },
  names: { frontier: 'On the frontier', done: 'Left behind', tree: 'Links reached by', value: 'Distance' },
  readouts: ['scans', 'done', 'frontier', 'maxFrontier', 'rounds'],
  chart: { title: 'The frontier, level by level', y: 'vertices', series: ['frontier', 'done'] },
  *steps(ops, { s, p }) {
    const g = ops.g;
    const [alpha, beta] = [Number(p.alpha), Number(p.beta)];
    const dist = new Array<number>(g.n).fill(-1);
    const parent = new Array<number>(g.n).fill(-1);
    const sides: ('down' | 'up')[] = [];
    // the links into a vertex in the order the script reads them: by the vertex they come from
    const into = g.in.map((l, v) => [...l].sort((a, b) => other(g, a, v) - other(g, b, v)));
    let examined = 0;
    let plain = 0;
    let unseen = g.in.reduce((sum, l) => sum + l.length, 0) - g.in[s].length;
    let leaving = g.out[s].length;
    dist[s] = 0;
    ops.value(s, 0);
    ops.discover(s);
    let before = 0;
    let down = true;
    for (let frontier = [s], level = 0; frontier.length; level++) {
      const size = frontier.length;
      if (level > 0) down = down ? !(size > before && leaving * alpha > unseen) : size < before && size * beta < g.n;
      sides.push(down ? 'down' : 'up');
      plain += leaving;
      const next: number[] = [];
      const reach = (v: number, u: number, e: number) => {
        dist[v] = level + 1;
        parent[v] = u;
        ops.value(v, level + 1);
        ops.parent(v, e);
        ops.discover(v);
        next.push(v);
      };
      if (down) {
        for (const u of frontier) {
          for (const e of g.out[u]) {
            ops.scan(e);
            examined++;
            const v = other(g, e, u);
            if (dist[v] < 0) reach(v, u, e);
          }
          yield;
        }
      } else {
        for (let v = 0; v < g.n; v++) {
          if (dist[v] >= 0) continue;
          for (const e of into[v]) {
            ops.scan(e);
            examined++;
            const u = other(g, e, v);
            if (dist[u] === level) { reach(v, u, e); break; }
          }
          yield;
        }
      }
      for (const u of frontier) ops.settle(u);
      ops.round();
      yield;
      leaving = 0;
      for (const v of next) { leaving += g.out[v].length; unseen -= g.in[v].length; }
      before = size;
      frontier = next;
    }
    return { dist, parent, sides, examined, plain };
  },
  report(r) {
    const less = r.plain - r.examined;
    return [
      { label: 'Reached', value: `${r.dist.filter((d) => d >= 0).length} vertices` },
      { label: 'Sides, level by level', value: r.sides.join(', ') },
      { label: 'Links examined', value: `${r.examined}; a plain search ${r.plain}, ${Math.abs(less)} ${less < 0 ? 'fewer' : 'more'}` },
    ];
  },
};
