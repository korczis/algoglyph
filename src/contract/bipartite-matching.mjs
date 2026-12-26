// The bipartite-matching entries of the contract registries (ADR 0032): the independent judge of
// algorithms/bipartite-matching/algorithm.rhai. The largest size comes from breadth-first augmentation
// over sets, starting from the right side; the searches are held to Kuhn's method written again by
// recursion. It never calls the package's check(). Discovered by src/contract/modules.generated.mjs
// (npm run contract).
import { judgeWith } from './_judge.mjs';
import { once } from './_graph-search.mjs';
import { fieldError, rowsAdapter, rowsError, text } from './_weighted-graph.mjs';

/** The declared bounds of the package's request (meta().params). */
const MOST = { side: 100, edges: 2000 };

/** The size of a largest matching: shortest augmenting paths from each right vertex, breadth first. */
export const largest = once(({ left, right, edges }) => {
  const near = Array.from({ length: right }, () => new Set());
  for (const [u, r] of edges) near[r].add(u);
  const ofLeft = new Array(left).fill(-1), ofRight = new Array(right).fill(-1);
  let size = 0;
  for (let root = 0; root < right; root++) {
    const from = new Map();
    let end = -1;
    const queue = [root];
    for (const r of queue) {
      for (const u of near[r]) {
        if (from.has(u)) continue;
        from.set(u, r);
        if (ofLeft[u] < 0) { end = u; break; }
        queue.push(ofLeft[u]);
      }
      if (end >= 0) break;
    }
    if (end < 0) continue;
    size++;
    for (let u = end; u >= 0;) { const r = from.get(u), next = ofRight[r]; ofLeft[u] = r; ofRight[r] = u; u = next; }
  }
  return size;
});

/** Kuhn's searches by recursion, each left vertex in turn along its edges in the given order. */
export const kuhn = once(({ left, edges }) => {
  const partner = new Map(), rows = [];
  let size = 0;
  for (let root = 0; root < left; root++) {
    const seen = new Set();
    let examined = 0;
    // the length of the path found from u, or 0
    const search = (u) => {
      for (const [, r] of edges.filter((e) => e[0] === u)) {
        examined++;
        if (seen.has(r)) continue;
        seen.add(r);
        const rest = partner.has(r) ? search(partner.get(r)) : -1;
        if (rest === 0) continue;
        partner.set(r, u);
        return rest < 0 ? 1 : rest + 2;
      }
      return 0;
    };
    const path = search(root);
    if (path) size++;
    rows.push({ left: root, examined, path, size });
  }
  return { rows, pairs: [...partner].map(([r, u]) => [u, r]).sort((a, b) => a[0] - b[0]) };
});

function requestError(input) {
  const off = ['left', 'right'].find((k) => !Number.isInteger(input?.[k]) || input[k] < 1 || input[k] > MOST.side);
  if (off) return `${off} must be an integer from 1 to ${MOST.side}`;
  if (!Array.isArray(input.edges) || input.edges.length > MOST.edges) return `edges must be a list of at most ${MOST.edges} pairs`;
  const bad = input.edges.findIndex((e) => !Array.isArray(e) || e.length !== 2 || !e.every(Number.isInteger) || e[0] < 0 || e[0] >= input.left || e[1] < 0 || e[1] >= input.right);
  return bad < 0 ? null : `edge ${bad + 1} is not [left vertex, right vertex] with both on their side`;
}

export const VALIDATORS = {
  'edges-between-two-sides': { title: 'two sides of at most 100 vertices each and at most 2,000 edges between them', check: (input) => requestError(input) },
};

export const PROPERTIES = {
  'pairs-are-edges-apart': {
    title: 'every pair is an edge, no vertex stands in two pairs, and size counts them',
    check(input, out) {
      const pairs = out.pairs ?? [], edges = new Set(input.edges.map(text));
      const bad = pairs.find((p) => !edges.has(text(p)));
      if (bad) return `${text(bad)} is no edge`;
      for (const side of [0, 1]) if (new Set(pairs.map((p) => p[side])).size !== pairs.length) return `a ${side ? 'right' : 'left'} vertex stands in two pairs of ${text(pairs)}`;
      return out.size === pairs.length ? null : `size is ${out.size} for ${pairs.length} pairs`;
    },
  },
  'no-matching-is-larger': {
    title: 'the matching has as many pairs as the one found from the other side, breadth first',
    check: (input, out) => (out.size === largest(input) ? null : `size is ${out.size}, a matching of ${largest(input)} pairs exists`),
  },
  'koenig-cover-as-large-as-the-matching': {
    title: 'the cover touches every edge and has as many vertices as the matching has pairs, which proves that no matching is larger',
    check(input, out) {
      const l = new Set(out.cover_left), r = new Set(out.cover_right);
      const free = input.edges.find((e) => !l.has(e[0]) && !r.has(e[1]));
      if (free) return `no vertex of the cover touches the edge ${text(free)}`;
      return l.size + r.size === out.pairs?.length && l.size + r.size === out.cover_left.length + out.cover_right.length ? null : `the cover has ${l.size + r.size} vertices for ${out.pairs?.length} pairs`;
    },
  },
  'kuhn-searches-replay': {
    title: 'every left vertex searches once, along its edges in the given order, and the edges examined, the paths and the pairs are those of the search written again',
    check(input, out) {
      const { rows, pairs } = kuhn(input);
      return rowsError(out.searches, rows) ?? fieldError(out, { pairs, edge_checks: rows.reduce((a, row) => a + row.examined, 0) });
    },
  },
};

/** König's cover from the pairs: what free left vertices reach along alternating ways, by a fixpoint. */
export function cover({ left, right, edges }, pairs) {
  const mate = new Map(pairs), back = new Map(pairs.map(([u, r]) => [r, u]));
  const l = new Set(Array.from({ length: left }, (_, u) => u).filter((u) => !mate.has(u))), r = new Set();
  for (let before = -1; before !== l.size + r.size;) {
    before = l.size + r.size;
    for (const [u, x] of edges) if (l.has(u)) { r.add(x); if (back.has(x)) l.add(back.get(x)); }
  }
  const upTo = (n, keep) => Array.from({ length: n }, (_, v) => v).filter(keep);
  return { cover_left: upTo(left, (u) => !l.has(u)), cover_right: upTo(right, (x) => r.has(x)) };
}

export const expected = (input) => {
  const { rows, pairs } = kuhn(input);
  return { pairs, ...cover(input, pairs), paths: rows.map((row) => row.path) };
};

const EVENTS = { search: { left: 'integer', examined: 'integer', path: 'integer', size: 'integer' } };

export const ORACLES = {
  'bipartite-matching-reference': {
    title: 'a breadth-first matching from the other side for the size, and the searches written again by recursion',
    judge: judgeWith(PROPERTIES),
    caseError(c) {
      const refused = requestError(c?.input);
      if (refused) return `the case is no valid request: ${refused}`;
      const bad = fieldError(c.expect, expected(c.input));
      if (bad) return `the expectation differs from the reference: ${bad}`;
      return c.expect.pairs.length === largest(c.input) ? null : `expects ${c.expect.pairs.length} pairs where ${largest(c.input)} are possible`;
    },
    matchesCase: (c, out) => fieldError({ ...out, paths: out.searches.map((s) => s.path) }, c.expect),
    contradict: (c) => ({ ...c, expect: { ...c.expect, paths: c.expect.paths.map((x) => x + 2) } }),
  },
};

export const ADAPTERS = {
  'left-vertex-searches': rowsAdapter('one left vertex per frame: the edges its search examined, the length of the path it found (0 for none) and the size of the matching after it', EVENTS),
};
