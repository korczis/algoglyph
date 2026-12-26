// The bridges entries of the contract registries (ADR 0032): the independent judge of
// algorithms/bridges/algorithm.rhai. An edge is judged by the definition: it is deleted and its two
// ends are flooded for; the script compares low points and its check() asks union-find. The trace is
// held to the documented search, walked again by recursion with each low point taken as a minimum
// over the subtree. algorithms/bridges/algorithm.lean proves why deleting one edge is the right test,
// for its model. Discovered by modules.generated.mjs.
import { countPieces, depthFirst, eventAdapter, fieldError, graphError, graphOracle, once, pieces, traceError } from './_graph-search.mjs';

/** The package's own bounds (`fn meta()`). */
export const MAX_VERTICES = 300;
export const MAX_EDGES = 600;

const ROW = { vertex: 'integer', other: 'integer', low: 'integer', edge: 'integer' };
/** `edge`: the edge entered by, the back edge met, or at a finish the bridge just found (−1 for none). */
export const EVENTS = { enter: ROW, back: ROW, finish: ROW };

export const VALIDATORS = {
  'bridge-graph': {
    title: `vertices is an integer 1..${MAX_VERTICES}; edges is a list of at most ${MAX_EDGES} pairs [from, to] of vertices; start is a vertex`,
    check: (input) => graphError(input, { maxVertices: MAX_VERTICES, maxEdges: MAX_EDGES, start: true }),
  },
};

/** One flag per edge, by the definition: with it deleted, its two ends lie in different pieces. */
export const bridgesByDeletion = once((input) => input.edges.map(([u, v], edge) => {
  const piece = pieces(input, { edge });
  return piece[u] !== piece[v];
}));

function documentedEvents(input, bridge) {
  const disc = new Map(), low = new Map(), events = [];
  const lower = (u, x) => low.set(u, Math.min(low.get(u), x));
  depthFirst(input, false, {
    enter(u, p, e) { disc.set(u, disc.size); low.set(u, disc.get(u)); events.push({ event: 'enter', vertex: u, other: p, low: low.get(u), edge: e }); },
    seen(u, v, e) { if (disc.get(v) < disc.get(u)) { lower(u, disc.get(v)); events.push({ event: 'back', vertex: u, other: v, low: low.get(u), edge: e }); } },
    finish(u, p, e) { if (p >= 0) lower(p, low.get(u)); events.push({ event: 'finish', vertex: u, other: p, low: low.get(u), edge: bridge[e] ? e : -1 }); },
  });
  return events;
}

/** The whole answer: the flags by deletion, the counts from them, the events of the documented search. */
export const reference = once((input) => {
  const bridge = bridgesByDeletion(input), roots = countPieces(pieces(input));
  const list = bridge.flatMap((b, e) => (b ? [e] : [])), loops = input.edges.filter(([u, v]) => u === v).length;
  // both ends examine an edge, a loop has one end, and each tree edge is skipped from below
  const scans = 2 * input.edges.length - loops - (input.vertices - roots);
  return { bridge, bridges: list, count: list.length, roots, scans, events: documentedEvents(input, bridge) };
});

export const PROPERTIES = {
  'bridge-iff-deletion-separates': {
    title: 'an edge is flagged exactly when deleting it leaves its two ends in different pieces',
    check(input, out) {
      const want = bridgesByDeletion(input);
      if (out.bridge?.length !== want.length) return 'bridge does not hold one flag per edge';
      const bad = want.findIndex((b, e) => out.bridge[e] !== b);
      return bad < 0 ? null : `edge ${bad} [${input.edges[bad]}] is ${want[bad] ? '' : 'not '}a bridge, the output says otherwise`;
    },
  },
  'bridge-counts-recount': {
    title: 'the list of bridges, their number, the pieces of the graph and the edges examined equal an independent count',
    check: (input, out) => fieldError(out, reference(input), ['bridges', 'count', 'roots', 'scans']),
  },
  'bridge-trace-replays': {
    title: 'the events are the documented search step by step, each with the low point known at that moment and each bridge where it is found',
    check: (input, out) => traceError(out.events, reference(input).events),
  },
};

export const ORACLES = {
  'bridges-by-deletion': {
    ...graphOracle({
      title: 'each edge deleted in turn and its two ends flooded for, and the documented search walked again by recursion for the low points',
      properties: PROPERTIES,
      validator: VALIDATORS['bridge-graph'],
      reference,
      decides: ['bridges', 'roots'],
      contradict: (c) => ({ ...c, expect: { ...c.expect, roots: (c.expect?.roots ?? 0) + 1 } }),
    }),
  },
};

export const ADAPTERS = {
  'bridge-events': eventAdapter('one event of the search per frame: a vertex entered, a back edge met, or a vertex finished with its low point', EVENTS),
};
