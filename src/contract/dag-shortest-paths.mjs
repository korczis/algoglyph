// The dag-shortest-paths entries of the contract registries (ADR 0032): the independent judge of
// algorithms/dag-shortest-paths/algorithm.rhai. The least distances come from a recursion against the
// edges, which asks each vertex for the best way into it, with no order and no relaxation; only the
// trace is held to the documented pass, written again. It never calls the package's check(). Discovered
// by src/contract/modules.generated.mjs (npm run contract).
import { judgeWith } from './_judge.mjs';
import { once } from './_graph-search.mjs';
import { fieldError, rowsAdapter, rowsError, text, weightedError } from './_weighted-graph.mjs';

/** The declared bounds of the package's request (meta().params). */
const MOST = { vertices: 300, edges: 3000 };

/** The least cost of any path from the source to each vertex, null where there is none. */
export const least = once(({ vertices: n, source, edges }) => {
  const into = Array.from({ length: n }, () => []), known = new Map();
  for (const [u, v, w] of edges) into[v].push([u, w]);
  const best = (v) => {
    if (!known.has(v)) known.set(v, Math.min(v === source ? 0 : Infinity, ...into[v].map(([u, w]) => best(u) + w)));
    return known.get(v);
  };
  return into.map((_, v) => (best(v) === Infinity ? null : best(v)));
});

/** Kahn's order as documented: the free vertices by number, then each as its last predecessor is taken. */
function kahn({ vertices: n, edges }) {
  const waits = new Array(n).fill(0);
  for (const [, v] of edges) waits[v]++;
  const order = waits.flatMap((k, v) => (k ? [] : [v]));
  for (const u of order) for (const [a, v] of edges) if (a === u && --waits[v] === 0) order.push(v);
  return order;
}

/** The documented pass: the vertices in Kahn's order, the reached ones relaxing their edges once. */
export const pass = once((input) => {
  const order = kahn(input), at = new Map([[input.source, 0]]), parent = new Array(input.vertices).fill(-1), rows = [];
  for (const u of order) {
    if (!at.has(u)) continue;
    const mine = input.edges.filter((e) => e[0] === u);
    let shorter = 0;
    for (const [, v, w] of mine) if (at.get(u) + w < (at.get(v) ?? Infinity)) { at.set(v, at.get(u) + w); parent[v] = u; shorter++; }
    rows.push({ vertex: u, distance: at.get(u), edges: mine.length, shorter });
  }
  return { order, parent, rows };
});

function requestError(input) {
  const bad = weightedError(input, MOST);
  if (bad) return bad;
  if (!Number.isInteger(input.source) || input.source < 0 || input.source >= input.vertices) return `source must be a vertex from 0 to ${input.vertices - 1}`;
  return kahn(input).length === input.vertices ? null : 'the graph has a directed cycle';
}

export const VALIDATORS = {
  'acyclic-weighted-graph-and-a-source': {
    title: 'a directed graph of at most 300 vertices and 3,000 edges without a cycle, with weights up to a million either way, and one of its vertices as the source',
    check: (input) => requestError(input),
  },
};

export const PROPERTIES = {
  'dag-order-points-every-edge-forward': {
    title: 'the order holds every vertex once, and every edge leads from an earlier vertex to a later one',
    check(input, out) {
      const place = new Map((out.order ?? []).map((v, i) => [v, i]));
      if (out.order?.length !== input.vertices || place.size !== input.vertices || !input.edges.every(([u, v]) => place.has(u) && place.has(v))) return `${text(out.order)} does not hold each of the ${input.vertices} vertices once`;
      const bad = input.edges.find(([u, v]) => place.get(u) >= place.get(v));
      return bad ? `the edge ${bad[0]} → ${bad[1]} points backward in the order` : null;
    },
  },
  'dag-distances-least-of-all-paths': {
    title: 'a vertex has a distance exactly when the source reaches it, and it is the least cost of any path',
    check(input, out) {
      const want = least(input);
      const off = want.findIndex((x, v) => x !== out.dist?.[v]);
      if (off >= 0) return `the distance of vertex ${off} is ${out.dist?.[off]}, the best way into it costs ${want[off]}`;
      return out.dist.length === want.length ? null : `${out.dist.length} distances for ${want.length} vertices`;
    },
  },
  'dag-parents-carry-the-distances': {
    title: 'the distance of every reached vertex is that of its parent and an edge between them; the source and the unreached have no parent',
    check(input, out) {
      const off = least(input).findIndex((x, v) => {
        const p = out.parent?.[v];
        if (x === null || v === input.source) return p !== -1;
        return !input.edges.some(([a, b, w]) => a === p && b === v && out.dist?.[a] != null && out.dist[a] + w === out.dist[v]);
      });
      return off < 0 ? null : `the parent of vertex ${off} is ${out.parent?.[off]}, which does not carry the distance ${out.dist?.[off]}`;
    },
  },
  'one-pass-replays': {
    title: 'the reached vertices relax their edges once, in the documented order, and the counts and parents are those the pass leaves',
    check(input, out) {
      const { order, parent, rows } = pass(input), sum = (k) => rows.reduce((a, row) => a + row[k], 0);
      return rowsError(out.steps, rows) ?? fieldError(out, { order, parent, reached: rows.length, edge_checks: sum('edges'), relaxations: sum('shorter') });
    },
  },
};

const distances = (dist) => dist.flatMap((x, v) => (x === null ? [] : [[v, x]]));

export const expected = (input) => ({ order: kahn(input), distances: distances(least(input)), relaxations: pass(input).rows.reduce((a, row) => a + row.shorter, 0) });

const EVENTS = { vertex: { vertex: 'integer', distance: 'integer', edges: 'integer', shorter: 'integer' } };

export const ORACLES = {
  'dag-shortest-paths-reference': {
    title: 'a recursion against the edges for the least costs and a replay of the documented pass, written apart from the package',
    judge: judgeWith(PROPERTIES),
    caseError(c) {
      const refused = requestError(c?.input);
      if (refused) return `the case is no valid request: ${refused}`;
      const bad = fieldError(c.expect, expected(c.input));
      return bad ? `the expectation differs from the reference: ${bad}` : null;
    },
    matchesCase: (c, out) => fieldError({ order: out.order, distances: distances(out.dist), relaxations: out.relaxations }, c.expect),
    contradict: (c) => ({ ...c, expect: { ...c.expect, relaxations: c.expect.relaxations + 1 } }),
  },
};

export const ADAPTERS = {
  'dag-pass': rowsAdapter('one reached vertex per frame, in topological order: its final distance, the edges out of it, and how many of them offered a shorter way', EVENTS),
};
