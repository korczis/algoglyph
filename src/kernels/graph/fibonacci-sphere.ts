import { goldenDirection } from '../../core/golden';
import { other } from '../../engines/graph/graph';
import type { GraphKernel } from '../../engines/graph/trace';

type Point = readonly [number, number, number];

export interface SphereResult {
  /** The place each vertex took, and the point of each place. */
  slot: number[]; at: Point[]; meanChord: number;
  /** The mean chord over the lattice's pairs of distinct points: the expected mean edge chord
   * when the vertices take the points in a uniformly random order. */
  randomChord: number;
}

/** The i-th of n points of the Fibonacci lattice on the unit sphere. */
export function fibonacciPoint(i: number, n: number): Point {
  const [c, s] = goldenDirection(i);
  const r = Math.sqrt((2 * i + 1) * (2 * n - 2 * i - 1)) / n;
  return [r * c, (n - 1 - 2 * i) / n, r * s];
}

// not Math.hypot, whose last digit is the platform's choice
const chord = (a: Point, b: Point): number => {
  const dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
};

// Point i sits at height 1 - (2i + 1)/n and turns by the golden angle pi (3 - sqrt 5) from the
// last: equal heights mean equal areas (Archimedes), and the irrational turn keeps the spiral
// from lining up. Vertices take the points in breadth-first order from the source, so a
// vertex's neighbours land on nearby turns of the spiral. The baseline is a random assignment
// of the vertices to the same points: a uniformly random bijection sends each edge to a uniform
// pair of distinct points, so its expected edge chord is the lattice's mean pairwise chord. That
// tends to 4/3, the mean distance between two random points of the sphere, only as n grows.
export const kernel: GraphKernel<SphereResult> = {
  goal: 'sphere',
  inputs: ['small-world', 'communities', 'geometric', 'grid'],
  n: { min: 4, max: 400, value: 160 },
  pick: 's',
  endpoints: 's',
  view: { sphere: true },
  // a reader's edge list (ADR 0010), each row an undirected edge the breadth-first order follows either way
  reads: { directed: false },
  names: { frontier: 'In the queue', done: 'Placed' },
  readouts: ['places', 'done', 'scans'],
  chart: { title: 'Vertices placed', y: 'vertices', series: ['done'] },
  *steps(ops, { s }) {
    const g = ops.g;
    const slot = new Array<number>(g.n).fill(-1);
    const at = slot.map((_, i) => fibonacciPoint(i, g.n));
    let next = 0;
    const roots = [s, ...Array.from({ length: g.n }, (_, i) => i).filter((i) => i !== s)];
    for (const root of roots) {
      if (slot[root] >= 0) continue;
      slot[root] = next++;
      ops.discover(root);
      const queue = [root];
      for (let h = 0; h < queue.length; h++) {
        const u = queue[h];
        ops.place(u, ...at[slot[u]]);
        ops.settle(u);
        yield;
        for (const e of g.out[u]) {
          ops.scan(e);
          const v = other(g, e, u);
          if (slot[v] >= 0) continue;
          slot[v] = next++;
          ops.discover(v);
          queue.push(v);
        }
      }
    }
    // a loop in a reader's rows has length 0 in every order, so neither mean speaks of it
    let sum = 0, joined = 0;
    for (let e = 0; e < g.m; e++) {
      if (g.eu[e] === g.ev[e]) continue;
      joined++;
      sum += chord(at[slot[g.eu[e]]], at[slot[g.ev[e]]]);
    }
    let pairSum = 0;
    for (let i = 1; i < g.n; i++) {
      let row = 0;
      for (let j = 0; j < i; j++) row += chord(at[i], at[j]);
      pairSum += row;
      yield i;
    }
    const pairs = (g.n * (g.n - 1)) / 2;
    return { slot, at, meanChord: joined ? sum / joined : 0, randomChord: pairs ? pairSum / pairs : 0 };
  },
  report(r) {
    return [
      { label: 'Mean edge chord', value: r.meanChord.toFixed(3) },
      { label: 'Mean chord of a random assignment', value: r.randomChord.toFixed(3) },
    ];
  },
};
