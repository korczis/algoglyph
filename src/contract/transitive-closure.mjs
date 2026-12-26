// The transitive-closure entries of the contract registries (ADR 0032): the independent judge of
// algorithms/transitive-closure/algorithm.rhai. Who reaches whom comes from a breadth-first search from
// every vertex; the rounds are recounted over rows of bits, one big integer per vertex. It never calls
// the package's check(). Discovered by src/contract/modules.generated.mjs (npm run contract).
import { judgeWith } from './_judge.mjs';
import { once } from './_graph-search.mjs';
import { fieldError, rowsAdapter, rowsError, text } from './_weighted-graph.mjs';

/** The declared bounds of the package's request (meta().params). */
const MOST = { vertices: 64, edges: 2000 };

/** The vertices each vertex reaches, itself included, in increasing order: a search from every one. */
export const reachable = once(({ vertices: n, edges }) => Array.from({ length: n }, (_, s) => {
  const met = new Set([s]);
  for (const u of met) for (const [a, b] of edges) if (a === u) met.add(b);
  return [...met].sort((a, b) => a - b);
}));

const ones = (row) => row.toString(2).replaceAll('0', '').length;

/** What every round fills, with a row of the matrix as the bits of one integer. */
export const recount = once(({ vertices: n, edges }) => {
  const bits = Array.from({ length: n }, (_, v) => 1n << BigInt(v));
  for (const [a, b] of edges) bits[a] |= 1n << BigInt(b);
  const total = () => bits.reduce((sum, row) => sum + ones(row), 0);
  const rows = [{ round: 0, via: -1, filled: total() }];
  for (let k = 0; k < n; k++) {
    const before = total(), onward = bits[k];
    bits.forEach((row, i) => { if ((row >> BigInt(k)) & 1n) bits[i] = row | onward; });
    rows.push({ round: k + 1, via: k, filled: total() - before });
  }
  return { rows, pairs: total() };
});

function requestError(input) {
  const n = input?.vertices;
  if (!Number.isInteger(n) || n < 1 || n > MOST.vertices) return `vertices must be an integer from 1 to ${MOST.vertices}`;
  if (!Array.isArray(input.edges) || input.edges.length > MOST.edges) return `edges must be a list of at most ${MOST.edges} pairs`;
  const bad = input.edges.findIndex((e) => !Array.isArray(e) || e.length !== 2 || !e.every((v) => Number.isInteger(v) && v >= 0 && v < n));
  return bad < 0 ? null : `edge ${bad + 1} is not [from, to] with ends from 0 to ${n - 1}`;
}

export const VALIDATORS = {
  'edges-among-at-most-64': { title: 'a directed graph of at most 64 vertices and 2,000 edges between them', check: (input) => requestError(input) },
};

export const PROPERTIES = {
  'closure-lists-what-a-search-meets': {
    title: 'the list of every vertex holds, in increasing order, exactly the vertices a search from it meets',
    check(input, out) {
      const want = reachable(input);
      if (out.reaches?.length !== want.length) return `${out.reaches?.length ?? 'no'} lists for ${want.length} vertices`;
      const off = want.findIndex((list, v) => text(out.reaches[v]) !== text(list));
      return off < 0 ? null : `vertex ${off} is said to reach ${text(out.reaches[off])}, a search meets ${text(want[off])}`;
    },
  },
  'closure-holds-edges-and-is-transitive': {
    title: 'every vertex reaches itself, the head of each of its edges, and whatever a vertex it reaches does',
    check(input, out) {
      const sets = (out.reaches ?? []).map((list) => new Set(list));
      const self = sets.findIndex((s, v) => !s.has(v));
      if (self >= 0) return `vertex ${self} does not reach itself`;
      const edge = input.edges.find(([a, b]) => !sets[a]?.has(b));
      if (edge) return `the edge ${edge.join(' → ')} is missing`;
      for (const [i, s] of sets.entries()) for (const k of s) for (const j of sets[k] ?? []) {
        if (!s.has(j)) return `${i} reaches ${k} and ${k} reaches ${j}, but ${i} is not said to reach ${j}`;
      }
      return null;
    },
  },
  'warshall-rounds-recounted': {
    title: 'every round fills the cells it fills over rows of bits, and the rounds, vertices and pairs are counted right',
    check(input, out) {
      const { rows, pairs } = recount(input);
      return rowsError(out.by_round, rows) ?? fieldError(out, { vertices: input.vertices, rounds: rows.length, pairs });
    },
  },
};

export const expected = (input) => ({ reaches: reachable(input), filled: recount(input).rows.map((row) => row.filled) });

const EVENTS = { round: { round: 'integer', via: 'integer', filled: 'integer' } };

export const ORACLES = {
  'transitive-closure-reference': {
    title: 'a breadth-first search from every vertex and a recount of the rounds over rows of bits, written apart from the package',
    judge: judgeWith(PROPERTIES),
    caseError(c) {
      const refused = requestError(c?.input);
      if (refused) return `the case is no valid request: ${refused}`;
      const bad = fieldError(c.expect, expected(c.input));
      return bad ? `the expectation differs from the reference: ${bad}` : null;
    },
    matchesCase: (c, out) => fieldError({ reaches: out.reaches, filled: out.by_round.map((row) => row.filled) }, c.expect),
    contradict: (c) => ({ ...c, expect: { ...c.expect, filled: c.expect.filled.map((x) => x + 1) } }),
  },
};

export const ADAPTERS = {
  'closure-rounds': rowsAdapter('one round per frame: the vertex every way may now pass, −1 while the edges are entered, and the cells it filled', EVENTS),
};
