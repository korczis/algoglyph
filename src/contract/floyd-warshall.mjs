// The floyd-warshall entries of the contract registries (ADR 0032): the independent judge of
// algorithms/floyd-warshall/algorithm.rhai. The least distances come from relaxing edges from every
// vertex in turn, not from intermediate vertices; only the trace is held to a replay of the documented
// rounds. It never calls the package's check(). Discovered by src/contract/modules.generated.mjs
// (npm run contract).
import { judgeWith } from './_judge.mjs';
import { once } from './_graph-search.mjs';
import { fieldError, rowsAdapter, rowsError, weightedError } from './_weighted-graph.mjs';

/** The declared bounds of the package's request (meta().params). */
const MOST = { vertices: 40, edges: 1600 };

/** Relaxes the edges from the given distances until nothing changes; null when n rounds do not suffice. */
function relaxed(dist, edges) {
  for (let left = dist.length; left >= 0; left--) {
    let changed = false;
    for (const [u, v, w] of edges) if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; changed = true; }
    if (!changed) return dist;
  }
  return null;
}

/** The least distance of every pair (null where there is no way), or null when the graph has a negative cycle. */
export const allPairs = once(({ vertices: n, edges }) => {
  if (!relaxed(new Array(n).fill(0), edges)) return null;
  return Array.from({ length: n }, (_, s) => relaxed(Array.from({ length: n }, (_, v) => (v === s ? 0 : Infinity)), edges)
    .map((x) => (x === Infinity ? null : x)));
});

/** The documented rounds: the edges, then one intermediate vertex at a time until the diagonal turns negative. */
export const replay = once(({ vertices: n, edges }) => {
  const d = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 0 : Infinity)));
  const rows = [];
  const offer = (i, j, x) => (x < d[i][j] ? ((d[i][j] = x), 1) : 0);
  const negative = () => d.some((row, i) => row[i] < 0);
  rows.push({ round: 0, via: -1, improved: edges.reduce((a, [u, v, w]) => a + offer(u, v, w), 0) });
  for (let k = 0; k < n && !negative(); k++) {
    let improved = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) improved += offer(i, j, d[i][k] + d[k][j]);
    rows.push({ round: k + 1, via: k, improved });
  }
  return { rows, negative: negative(), dist: d.map((row) => row.map((x) => (x === Infinity ? null : x))) };
});

export const VALIDATORS = {
  'weighted-graph-of-all-pairs': {
    title: 'a directed graph of at most 40 vertices and 1,600 edges with weights up to a million either way',
    check: (input) => weightedError(input, MOST),
  },
};

export const PROPERTIES = {
  'distances-least-of-all-pairs': {
    title: 'without a negative cycle every entry is the least cost of any walk, and is empty exactly where there is none',
    check(input, out) {
      const want = allPairs(input);
      if (!want) return null;
      for (let i = 0; i < want.length; i++) for (let j = 0; j < want.length; j++) {
        if (out.dist?.[i]?.[j] !== want[i][j]) return `the distance from ${i} to ${j} is ${out.dist?.[i]?.[j]}, relaxing edges from ${i} gives ${want[i][j]}`;
      }
      return null;
    },
  },
  'negative-cycle-on-the-diagonal': {
    title: 'a negative cycle is told exactly when the graph has one, and then the diagonal holds a negative entry',
    check(input, out) {
      const has = allPairs(input) === null, shown = Boolean(out.dist?.some((row, i) => row[i] < 0));
      if (out.negative_cycle !== has) return `negative_cycle is ${out.negative_cycle}, but the graph has ${has ? 'a' : 'no'} negative cycle`;
      return shown === has ? null : `the diagonal holds ${shown ? 'a' : 'no'} negative entry`;
    },
  },
  'intermediate-rounds-replay': {
    title: 'the rounds enter the edges and then pass one vertex each, and the matrix and the counts are those they leave',
    check(input, out) {
      const r = replay(input);
      return rowsError(out.by_round, r.rows) ?? fieldError(out, {
        vertices: input.vertices,
        rounds: r.rows.length,
        improved_by_round: r.rows.map((row) => row.improved),
        finite_pairs: r.dist.flat().filter((x) => x !== null).length,
        dist: r.dist,
      });
    },
  },
};

const entries = (dist) => dist.flatMap((row, i) => row.flatMap((x, j) => (x === null ? [] : [[i, j, x]])));

export const expected = (input) => {
  const { rows, negative, dist } = replay(input);
  return { passed: rows.length - 1, distances: entries(dist), negative };
};

const EVENTS = { round: { round: 'integer', via: 'integer', improved: 'integer' } };

export const ORACLES = {
  'floyd-warshall-reference': {
    title: 'edges relaxed from every vertex in turn and a replay of the rounds, written apart from the package',
    judge: judgeWith(PROPERTIES),
    caseError(c) {
      const refused = weightedError(c?.input, MOST);
      if (refused) return `the case is no valid request: ${refused}`;
      const least = allPairs(c.input);
      const bad = fieldError(c.expect, { ...expected(c.input), negative: least === null, ...(least ? { distances: entries(least) } : {}) });
      return bad ? `the expectation differs from the reference: ${bad}` : null;
    },
    matchesCase: (c, out) => fieldError({ passed: out.rounds - 1, distances: entries(out.dist), negative: out.negative_cycle }, c.expect),
    contradict: (c) => ({ ...c, expect: { ...c.expect, passed: c.expect.passed + 1 } }),
  },
};

export const ADAPTERS = {
  'intermediate-rounds': rowsAdapter('one round per frame: the vertex every way may now pass, −1 for the edges themselves, and how many entries it improved', EVENTS),
};
