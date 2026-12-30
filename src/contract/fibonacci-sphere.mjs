// The fibonacci-sphere entries of the contract registries (ADR 0032): the independent judge of
// algorithms/fibonacci-sphere/algorithm.rhai. The script reduces every angle to an eighth of a turn
// and sums a series in doubles; the oracle takes the golden angle once, in 160-bit fixed point
// (BigInt), and reaches point i by i complex multiplications. The order is found layer by layer, by
// sorting, with no queue. How even the points are is measured on the returned points alone.
// Discovered by modules.generated.mjs.
import { judgeWith } from './_judge.mjs';

/** The package's own bounds (`fn meta()` and its refusals). */
export const MAX_VERTICES = 400;
export const MAX_EDGES = 4000;
/** How far a returned coordinate may lie from the lattice (measured for every size), and the least and
 * the greatest distance from one of n points to its nearest neighbour, times √n. */
export const COORDINATE_ERROR = 5e-16;
export const SPACING = [2.6, 3.6];

/** How far a mean of chords may lie from the true mean when no chord went through more than `additions`. Two ends off by COORDINATE_ERROR in
 * each of three coordinates move a chord by at most 2√3 of it. The rest is rounding, 2^−53 of a number
 * of at most 2 each time: 4 for a chord, one an addition, one for the division, 3 in this file. */
export function meanError(additions) {
  const k = (additions + 8) * 2 ** -53;
  return 2 * Math.sqrt(3) * COORDINATE_ERROR + (2 * k) / (1 - k);
}

const BITS = 160n;
export const ONE = 1n << BITS;
const times = (a, b) => (a * b) >> BITS;

/** The integer square root. */
function root(n) {
  let x = 1n << BigInt((n.toString(2).length + 1) >> 1);
  for (;;) { const y = (x + n / x) >> 1n; if (y >= x) return x; x = y; }
}

/** arctan(1/k) by its own series, for Machin's formula. */
function arccot(k) {
  let sum = 0n, power = ONE / k;
  for (let m = 1n, sign = 1n; power !== 0n; m += 2n, sign = -sign) { sum += (sign * power) / m; power /= k * k; }
  return sum;
}

/** The golden angle π(3 − √5), scaled by ONE. */
export const goldenAngle = () => times(4n * (4n * arccot(5n) - arccot(239n)), 3n * ONE - root(5n * ONE * ONE));

/** cos and sin of i golden angles for every i the bound allows, scaled by ONE. */
export const DIRECTIONS = (() => {
  const angle = goldenAngle();
  let c = 0n, s = 0n, term = ONE;
  for (let m = 0n; term !== 0n; m++) {
    const signed = m % 4n < 2n ? term : -term;
    if (m % 2n) s += signed; else c += signed;
    term = times(term, angle) / (m + 1n);
  }
  const out = [[ONE, 0n]];
  while (out.length < MAX_VERTICES) { const [a, b] = out.at(-1); out.push([times(a, c) - times(b, s), times(a, s) + times(b, c)]); }
  return out;
})();

const lattices = new Map();
/** The n points, each [x, height, z] scaled by ONE. */
export function lattice(n) {
  if (!lattices.has(n)) {
    lattices.set(n, Array.from({ length: n }, (_, i) => {
      const k = BigInt(2 * i + 1), N = BigInt(n), r = root(k * (2n * N - k) * ONE * ONE) / N;
      return [times(r, DIRECTIONS[i][0]), ((N - k) * ONE) / N, times(r, DIRECTIONS[i][1])];
    }));
  }
  return lattices.get(n);
}

/** The straight distance of two lattice points, from their exact scalar product. */
const chord = (p, q) => Math.sqrt(Number(2n * ONE - 2n * (times(p[0], q[0]) + times(p[1], q[1]) + times(p[2], q[2]))) / Number(ONE));

/** The mean of doubles, added without rounding. */
const mean = (values) => Number(values.reduce((sum, v) => sum + scaled(v), 0n) / BigInt(values.length)) / Number(ONE);

const means = new Map();
/** The mean distance over the n(n − 1)/2 pairs of the lattice. */
export function meanPair(n) {
  if (!means.has(n)) {
    const p = lattice(n);
    means.set(n, mean(p.flatMap((a, i) => p.slice(0, i).map((b) => chord(a, b)))));
  }
  return means.get(n);
}

/** The order of the search, layer by layer: a layer is every vertex not yet placed beside one that
 * is, sorted by the place of its first placed neighbour and then by the row of the edge. */
export function placement({ vertices, start, edges }) {
  const slot = new Map(), rows = [];
  const put = (vertex, from) => { slot.set(vertex, rows.length); rows.push({ vertex, from }); };
  let searches = 0;
  for (const s of [start, ...Array(vertices).keys()]) {
    if (slot.has(s)) continue;
    searches++;
    put(s, -1);
    for (;;) {
      const first = new Map();
      edges.forEach((edge, row) => {
        for (const [near, far] of [edge, [edge[1], edge[0]]]) {
          if (!slot.has(near) || slot.has(far)) continue;
          const key = slot.get(near) * (MAX_EDGES + 1) + row;
          if (!first.has(far) || key < first.get(far).key) first.set(far, { key, near });
        }
      });
      if (!first.size) break;
      for (const [v, { near }] of [...first].sort((a, b) => a[1].key - b[1].key)) put(v, near);
    }
  }
  return { rows, slot, searches };
}

/** The mean distance of the ends of the edges, loops left out, when every vertex stands on its point. */
export function meanEdge(input, { slot } = placement(input)) {
  const p = lattice(input.vertices), joined = input.edges.filter(([u, v]) => u !== v);
  return mean(joined.map(([u, v]) => chord(p[slot.get(u)], p[slot.get(v)])));
}

/** A double as the exact scaled integer; what lies below 2^−100 is dropped. */
const scaled = (v) => BigInt(Math.trunc(v * 2 ** 100)) << (BITS - 100n);
/** How far a double lies from a scaled integer. */
export const distance = (v, exact) => { const d = scaled(v) - exact; return Number(d < 0n ? -d : d) / Number(ONE); };

const isVertex = (v, n) => Number.isInteger(v) && v >= 0 && v < n;

export const VALIDATORS = {
  'graph-for-the-sphere': {
    title: `vertices is an integer from 2 to ${MAX_VERTICES}, start is one of 0..vertices − 1, and edges is a list of 1 to ${MAX_EDGES} pairs [from, to] of vertices, not all of them loops`,
    check(input) {
      const { vertices: n, start, edges } = input ?? {};
      if (!Number.isInteger(n) || n < 2 || n > MAX_VERTICES) return `vertices must be an integer from 2 to ${MAX_VERTICES}`;
      if (!isVertex(start, n)) return `start must be a vertex from 0 to ${n - 1}`;
      if (!Array.isArray(edges) || edges.length < 1 || edges.length > MAX_EDGES) return `edges must be a list of 1 to ${MAX_EDGES} pairs`;
      const bad = edges.findIndex((e) => !Array.isArray(e) || e.length !== 2 || !e.every((v) => isVertex(v, n)));
      if (bad >= 0) return `edge ${bad + 1} must be a pair of vertices from 0 to ${n - 1}`;
      return edges.some(([u, v]) => u !== v) ? null : 'edges must join two different vertices at least once';
    },
  },
};

/** The returned points in the order of the lattice, or a sentence saying why there are none. */
function pointsOf(input, out) {
  if (!Array.isArray(out.placed) || out.placed.length !== input.vertices) return `placed does not hold ${input.vertices} rows, one for each vertex`;
  const at = out.placed.map((p) => [p?.x, p?.y, p?.z]);
  const bad = at.findIndex((p) => !p.every((v) => Number.isFinite(v) && Math.abs(v) <= 2));
  return bad < 0 ? at : `row ${bad} of placed has no point near the sphere`;
}

/** Properties of an output: null when it holds, else the violated invariant in words. */
export const PROPERTIES = {
  'placed-breadth-first': {
    title: 'placed lists every vertex once, in breadth-first order from start, each with the vertex it was met from; a search ends before the next one starts at the smallest vertex left',
    check(input, out) {
      const { rows } = placement(input);
      if (!Array.isArray(out.placed) || out.placed.length !== rows.length) return `placed does not hold ${rows.length} rows, one for each vertex`;
      const k = rows.findIndex((r, i) => out.placed[i]?.vertex !== r.vertex || out.placed[i]?.from !== r.from);
      return k < 0 ? null : `place ${k} holds vertex ${out.placed[k]?.vertex} met from ${out.placed[k]?.from}, the search puts ${rows[k].vertex} met from ${rows[k].from} there`;
    },
  },
  'points-on-the-lattice': {
    title: 'the point in place i of n has height 1 − (2i + 1)/n and is turned by i golden angles; every coordinate is within 5e-16 of the lattice computed in 160-bit integers',
    check(input, out) {
      const at = pointsOf(input, out);
      if (typeof at === 'string') return at;
      const exact = lattice(input.vertices);
      for (const [i, p] of at.entries()) for (const k of [0, 1, 2]) {
        const off = distance(p[k], exact[i][k]);
        if (off > COORDINATE_ERROR) return `the ${['x', 'y', 'z'][k]} of place ${i} is ${p[k]}, ${off.toExponential(1)} from the lattice`;
      }
      return null;
    },
  },
  'evenly-spread': {
    title: 'measured on the returned points: above every parallel lie as many points as its cap has share of the area, give or take a half, and the nearest neighbour of every point is between 2.6/√n and 3.6/√n away',
    check(input, out) {
      const at = pointsOf(input, out), n = input.vertices;
      if (typeof at === 'string') return at;
      // a cap from height t up has the share (1 − t)/2 of the area (Archimedes); the count can stray
      // farthest at a point's own height, just above it and just below
      const heights = at.map((p) => p[1]).sort((a, b) => b - a);
      for (const [k, t] of heights.entries()) {
        const share = (n * (1 - t)) / 2;
        if (Math.max(share - k, k + 1 - share) > 0.5 + 1e-9) return `about height ${t.toFixed(3)} ${k} to ${k + 1} points lie above, the cap's share is ${share.toFixed(3)}`;
      }
      for (const [i, p] of at.entries()) {
        const near = Math.min(...at.map((q, j) => (i === j ? 9 : Math.sqrt((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2)))) * Math.sqrt(n);
        if (near < SPACING[0] || near > SPACING[1]) return `the nearest neighbour of place ${i} is ${near.toFixed(3)}/√${n} away, not between ${SPACING.join(' and ')}`;
      }
      return null;
    },
  },
  'chords-are-the-means': {
    title: 'mean_edge_chord is the mean distance of the ends of the edges, loops left out, and mean_pair_chord the mean over all pairs of points, each within the rounding that its own number of additions can make, at most 1e-12',
    check(input, out) {
      const n = input.vertices, edges = input.edges.length;
      for (const [name, want, room] of [['mean_edge_chord', meanEdge(input), meanError(edges)], ['mean_pair_chord', meanPair(n), meanError(2 * n)]]) { // a row of at most n chords, then n rows
        // a string or a list of one number would pass for a number in the subtraction
        if (!Number.isFinite(out[name]) || Math.abs(out[name] - want) > room) return `${name} is ${out[name]}, the lattice gives ${want}`;
      }
      return null;
    },
  },
  'counts-are-the-lists': {
    title: 'edges_examined is twice the edges, once for a loop, and searches is the number of pieces of the graph',
    check(input, out) {
      const loops = input.edges.filter(([u, v]) => u === v).length;
      const want = { edges_examined: 2 * input.edges.length - loops, searches: placement(input).searches };
      const bad = Object.keys(want).find((k) => out[k] !== want[k]);
      return bad ? `${bad} is ${out[bad]}, for this graph it is ${want[bad]}` : null;
    },
  },
};

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** What a reference case states: the order, the two counts and the means to nine decimals. */
const nine = (v) => (Number.isFinite(v) ? Number(v.toFixed(9)) : null);
export const stated = (order, out) => ({
  order, searches: out.searches, edges_examined: out.edges_examined,
  mean_edge_chord: nine(out.mean_edge_chord), mean_pair_chord: nine(out.mean_pair_chord),
});
const expected = (input) => {
  const p = placement(input);
  return stated(p.rows.map((r) => r.vertex), {
    searches: p.searches, edges_examined: input.edges.reduce((sum, [u, v]) => sum + (u === v ? 1 : 2), 0),
    mean_edge_chord: meanEdge(input, p), mean_pair_chord: meanPair(input.vertices),
  });
};
const reported = (out) => stated(out.placed?.map((p) => p.vertex), out);

export const ORACLES = {
  'sphere-in-160-bits': {
    title: 'the lattice by complex multiplication in 160-bit integers, the breadth-first order by sorted layers, and the spread measured on the returned points',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case expects what the oracle finds. */
    caseError(c) {
      if (VALIDATORS['graph-for-the-sphere'].check(c?.input)) return 'the case input breaks a precondition';
      const want = expected(c.input);
      return same(c.expect, want) ? null : `expects ${JSON.stringify(c.expect)}, the oracle finds ${JSON.stringify(want)}`;
    },
    matchesCase: (c, out) => (same(reported(out), c.expect) ? null : `answers ${JSON.stringify(reported(out))}, expected ${JSON.stringify(c.expect)}`),
    /** The last two places are exchanged and one edge is examined too often. */
    contradict(c) {
      const order = [...c.expect.order];
      order.push(...order.splice(-2).reverse());
      return { ...c, expect: { ...c.expect, order, edges_examined: c.expect.edges_examined + 1 } };
    },
  },
};

/** Trace adapter: one frame per vertex, in the order the script placed them. */
export const ADAPTERS = {
  'sphere-places': {
    title: 'one vertex per frame, in the order the script placed them, with the vertex it was met from and its point',
    events: { place: { vertex: 'integer', from: 'integer', x: 'number', y: 'number', z: 'number' } },
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((p, k) => {
        const ok = Number.isInteger(p?.vertex) && Number.isInteger(p.from) && [p.x, p.y, p.z].every((v) => Number.isFinite(v) && Math.abs(v) <= 2);
        if (!ok) throw new Error(`trace step ${k + 1} is not a vertex with a point near the sphere`);
        return { step: k + 1, vertex: p.vertex, from: p.from, x: p.x, y: p.y, z: p.z };
      });
    },
  },
};
