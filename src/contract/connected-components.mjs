// The connected-components entries of the contract registries (ADR 0032): the independent judge of
// algorithms/connected-components/algorithm.rhai. The pieces are found by passing the smallest vertex
// number along the edges until nothing changes, which shares no step with the script's stack search
// or its check()'s union-find; the numbering and the trace are held to the documented search.
// algorithms/connected-components/algorithm.lean proves why one label per edge makes a label a union
// of pieces, for its model. Discovered by modules.generated.mjs.
import { eventAdapter, fieldError, graphError, graphOracle, incidence, once, traceError } from './_graph-search.mjs';

/** The package's own bounds (`fn meta()`). */
export const MAX_VERTICES = 400;
export const MAX_EDGES = 4000;

const ROW = { vertex: 'integer', other: 'integer', label: 'integer' };
/** `other` is the vertex a label was passed on from, −1 where a piece is first met or a vertex leaves the stack. */
export const EVENTS = { seed: ROW, take: ROW, label: ROW };

export const VALIDATORS = {
  'undirected-graph': {
    title: `vertices is an integer 1..${MAX_VERTICES}; edges is a list of at most ${MAX_EDGES} pairs [from, to] of vertices 0..vertices − 1`,
    check: (input) => graphError(input, { maxVertices: MAX_VERTICES, maxEdges: MAX_EDGES }),
  },
};

/** The smallest vertex of each vertex's piece: minima passed along the edges until none changes. */
export function smallestReachable({ vertices, edges }) {
  const least = [...Array(vertices).keys()];
  for (let changed = true; changed;) {
    changed = false;
    for (const [u, v] of edges) if (least[u] !== least[v]) { least[u] = least[v] = Math.min(least[u], least[v]); changed = true; }
  }
  return least;
}

/** The documented search's events: each piece from its smallest vertex, the last vertex stacked taken first. */
function documentedEvents(input) {
  const at = incidence(input), label = new Map(), events = [];
  let pieces = 0;
  for (let s = 0; s < input.vertices; s++) {
    if (label.has(s)) continue;
    const k = pieces++, waiting = [s];
    label.set(s, k);
    events.push({ event: 'seed', vertex: s, other: -1, label: k });
    while (waiting.length) {
      const u = waiting.pop();
      events.push({ event: 'take', vertex: u, other: -1, label: k });
      for (const [, v] of at[u]) if (!label.has(v)) { label.set(v, k); waiting.push(v); events.push({ event: 'label', vertex: v, other: u, label: k }); }
    }
  }
  return events;
}

/** The whole answer, from the smallest reachable vertices. */
export const reference = once((input) => {
  const least = smallestReachable(input), first = [...new Set(least)];
  const comp = least.map((s) => first.indexOf(s)), sizes = first.map((s) => least.filter((x) => x === s).length);
  const loops = input.edges.filter(([u, v]) => u === v).length;
  return { comp, count: first.length, sizes, largest: Math.max(...sizes), scans: 2 * input.edges.length - loops, events: documentedEvents(input) };
});

export const PROPERTIES = {
  'one-label-per-piece': {
    title: 'two vertices share a label exactly when a walk joins them',
    check(input, out) {
      if (!Array.isArray(out.comp) || out.comp.length !== input.vertices) return 'comp does not hold one label per vertex';
      const least = smallestReachable(input), of = new Map(), piece = new Map();
      for (const [v, c] of out.comp.entries()) {
        if (!of.has(least[v])) of.set(least[v], c);
        if (!piece.has(c)) piece.set(c, least[v]);
        if (of.get(least[v]) !== c) return `vertex ${v} is joined to ${least[v]} and has another label`;
        if (piece.get(c) !== least[v]) return `vertices ${v} and ${piece.get(c)} share label ${c} and no walk joins them`;
      }
      return null;
    },
  },
  'labels-in-order-met': {
    title: 'the labels count up from 0 in the order their smallest vertices come',
    check: (input, out) => fieldError(out, reference(input), ['comp']),
  },
  'component-counts-recount': {
    title: 'the number of labels, the size of each, the largest and the edges examined equal an independent count',
    check: (input, out) => fieldError(out, reference(input), ['count', 'sizes', 'largest', 'scans']),
  },
  'component-trace-replays': {
    title: 'the events are the documented search step by step: a piece met, a vertex taken from the stack, a neighbour labelled',
    check: (input, out) => traceError(out.events, documentedEvents(input)),
  },
};

export const ORACLES = {
  'smallest-reachable-vertex': {
    ...graphOracle({
      title: 'the smallest vertex each vertex is joined to, passed along the edges until none changes, and the documented search for the order and the trace',
      properties: PROPERTIES,
      validator: VALIDATORS['undirected-graph'],
      reference,
      decides: ['comp', 'count', 'sizes'],
      contradict: (c) => ({ ...c, expect: { ...c.expect, count: (c.expect?.count ?? 0) + 1 } }),
    }),
  },
};

export const ADAPTERS = {
  'component-events': eventAdapter('one event of the labelling per frame: a new piece met, a vertex taken, or a neighbour given the label', EVENTS),
};
