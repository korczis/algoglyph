// The bellman-ford entries of the contract registries (ADR 0032): the independent judge of
// algorithms/bellman-ford/algorithm.rhai. The least distances come from the matrix of all pairs of the
// vertices within reach, not from rounds over edges; only the trace is held to a replay of the
// documented rounds. It never calls the package's check(). Discovered by
// src/contract/modules.generated.mjs (npm run contract).
import { judgeWith } from './_judge.mjs';
import { once } from './_graph-search.mjs';
import { fieldError, rowsAdapter, rowsError, text, weightedError } from './_weighted-graph.mjs';

/** The declared bounds of the package's request (meta().params). */
const MOST = { vertices: 100, edges: 2000 };

/** Who the source reaches, the least distances from it (null out of reach), and whether a negative cycle spoils them. */
export const truth = once(({ vertices: n, source, edges }) => {
  const within = new Set([source]);
  for (const u of within) for (const [a, b] of edges) if (a === u) within.add(b);
  const d = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 0 : Infinity)));
  for (const [a, b, w] of edges) if (within.has(a)) d[a][b] = Math.min(d[a][b], w);
  // a weight below the sum of all of them says no more than "negative cycle": the clamp keeps it finite
  const floor = -1e12;
  for (const k of within) for (const i of within) for (const j of within) d[i][j] = Math.max(floor, Math.min(d[i][j], d[i][k] + d[k][j]));
  return { within, negative: [...within].some((v) => d[v][v] < 0), dist: d[source].map((x, v) => (within.has(v) ? x : null)) };
});

/** The documented rounds: every edge in the given order, until a round changes nothing or n have run. */
export const replay = once(({ vertices: n, source, edges }) => {
  const at = new Map([[source, 0]]), parent = new Array(n).fill(-1), rows = [];
  let edge_checks = 0;
  do {
    const row = { round: rows.length + 1, relaxed: 0, reached: 0, decrease: 0 };
    for (const [u, v, w] of edges) {
      if (!at.has(u)) continue;
      edge_checks++;
      const via = at.get(u) + w, old = at.get(v);
      if (old !== undefined && via >= old) continue;
      if (old === undefined) row.reached++; else row.decrease += old - via;
      row.relaxed++;
      at.set(v, via);
      parent[v] = u;
    }
    rows.push(row);
  } while (rows.at(-1).relaxed > 0 && rows.length < n);
  return { rows, edge_checks, parent, dist: parent.map((_, v) => at.get(v) ?? null), settled: rows.at(-1).relaxed === 0 };
});

/** The lightest edge from u to v, or undefined. */
const lightest = (edges, u, v) => edges.filter((e) => e[0] === u && e[1] === v).map((e) => e[2]).sort((a, b) => a - b)[0];

function requestError(input) {
  const bad = weightedError(input, MOST);
  if (bad) return bad;
  return Number.isInteger(input.source) && input.source >= 0 && input.source < input.vertices ? null : `source must be a vertex from 0 to ${input.vertices - 1}`;
}

export const VALIDATORS = {
  'weighted-graph-and-a-source': {
    title: 'a directed graph of at most 100 vertices and 2,000 edges with weights up to a million either way, and one of its vertices as the source',
    check: (input) => requestError(input),
  },
};

export const PROPERTIES = {
  'distances-least-from-source': {
    title: 'a vertex has a distance exactly when the source reaches it, and without a negative cycle it is the least cost of any walk',
    check(input, out) {
      const want = truth(input);
      if (out.reached !== want.within.size) return `reached is ${out.reached}, a search from the source finds ${want.within.size}`;
      const off = want.dist.findIndex((x, v) => (want.negative ? (x === null) !== (out.dist?.[v] === null) : x !== out.dist?.[v]));
      if (off >= 0) return `the distance of vertex ${off} is ${out.dist?.[off]}, the matrix of all pairs says ${want.dist[off]}`;
      return out.dist.length === input.vertices ? null : `${out.dist.length} distances for ${input.vertices} vertices`;
    },
  },
  'negative-cycle-told-and-shown': {
    title: 'the status says whether the source reaches a negative cycle, and the cycle shown is one, of edges of the graph',
    check(input, out) {
      const { negative, within } = truth(input), c = out.cycle ?? [];
      if (out.status !== (negative ? 'negative_cycle' : 'ok')) return `status is ${out.status}, but the source reaches ${negative ? 'a' : 'no'} negative cycle`;
      if (!negative) return c.length ? `a cycle ${text(c)} is shown where there is none` : null;
      const weights = c.map((v, i) => lightest(input.edges, v, c[(i + 1) % c.length]));
      if (!c.length || new Set(c).size !== c.length || !within.has(c[0]) || weights.includes(undefined)) return `${text(c)} is no cycle of the graph within reach of the source`;
      const sum = weights.reduce((a, b) => a + b, 0);
      return sum < 0 ? null : `the cycle ${text(c)} weighs ${sum}`;
    },
  },
  'parents-lead-to-the-source': {
    title: 'without a negative cycle the parents of every reached vertex lead back to the source, and the edges on the way add up to its distance',
    check(input, out) {
      const { negative, within } = truth(input);
      if (negative) return null;
      for (let v = 0; v < input.vertices; v++) {
        if (!within.has(v) || v === input.source) {
          if (out.parent?.[v] !== -1) return `vertex ${v} has the parent ${out.parent?.[v]}, not −1`;
          continue;
        }
        let at = v, cost = 0;
        for (let left = input.vertices; at !== input.source && left > 0; left--) {
          cost += lightest(input.edges, out.parent[at], at) ?? NaN;
          at = out.parent[at];
        }
        if (at !== input.source || cost !== out.dist[v]) return `the parents of vertex ${v} lead to ${at} at the cost ${cost}, its distance is ${out.dist[v]}`;
      }
      return null;
    },
  },
  'relaxation-rounds-replay': {
    title: 'every round relaxes the edges in the given order, and the counts, distances and parents are those the rounds leave',
    check(input, out) {
      const r = replay(input);
      return rowsError(out.by_round, r.rows) ?? fieldError(out, {
        rounds: r.rows.length,
        edge_checks: r.edge_checks,
        relaxations: r.rows.reduce((a, row) => a + row.relaxed, 0),
        decrease_by_round: r.rows.map((row) => row.decrease),
        dist: r.dist,
        parent: r.parent,
      });
    },
  },
};

export const expected = (input) => {
  const { dist, settled, rows } = replay(input);
  return { distances: dist.flatMap((x, v) => (x === null ? [] : [[v, x]])), settled, rounds: rows.length };
};

const EVENTS = { round: { round: 'integer', relaxed: 'integer', reached: 'integer', decrease: 'integer' } };

export const ORACLES = {
  'bellman-ford-reference': {
    title: 'the matrix of all pairs within reach of the source, a walk along the parents and a replay of the rounds, written apart from the package',
    judge: judgeWith(PROPERTIES),
    caseError(c) {
      const refused = requestError(c?.input);
      if (refused) return `the case is no valid request: ${refused}`;
      const { negative, dist } = truth(c.input), want = expected(c.input);
      const least = dist.flatMap((x, v) => (x === null ? [] : [[v, x]]));
      const bad = fieldError(c.expect, { ...want, settled: !negative, ...(negative ? {} : { distances: least }) });
      return bad ? `the expectation differs from the reference: ${bad}` : null;
    },
    matchesCase: (c, out) => fieldError({
      distances: out.dist.flatMap((x, v) => (x === null ? [] : [[v, x]])), settled: out.status === 'ok', rounds: out.rounds,
    }, c.expect),
    contradict: (c) => ({ ...c, expect: { ...c.expect, rounds: c.expect.rounds + 1 } }),
  },
};

export const ADAPTERS = {
  'relaxation-rounds': rowsAdapter('one round per frame: the edges relaxed, the vertices reached for the first time, and by how much the known distances fell', EVENTS),
};
