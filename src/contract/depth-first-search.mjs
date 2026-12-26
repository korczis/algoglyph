// The depth-first-search entries of the contract registries (ADR 0032): the independent judge of
// algorithms/depth-first-search/algorithm.rhai. The answer is judged by what the times of any
// depth-first search satisfy (a forest of real edges whose intervals nest, and no edge from a vertex
// to one entered after it finished), then held to the documented search, walked again by recursion
// where the script keeps a stack. algorithms/depth-first-search/algorithm.lean proves what the times
// say about cycles, for its model. Discovered by modules.generated.mjs.
import { depthFirst, eventAdapter, fieldError, graphError, graphOracle, once, traceError } from './_graph-search.mjs';

/** The package's own bounds (`fn meta()`). */
export const MAX_VERTICES = 300;
export const MAX_EDGES = 3000;

const ROW = { vertex: 'integer', other: 'integer', depth: 'integer' };
/** `other` is the parent of a vertex entered or finished (−1 at a root), or the open vertex a back edge reaches. */
export const EVENTS = { enter: ROW, back: ROW, finish: ROW };

export const VALIDATORS = {
  'graph-with-start': {
    title: `vertices is an integer 1..${MAX_VERTICES}; edges is a list of at most ${MAX_EDGES} pairs [from, to] of vertices; start is a vertex; directed is true or false`,
    check: (input) => graphError(input, { maxVertices: MAX_VERTICES, maxEdges: MAX_EDGES, start: true })
      ?? (typeof input.directed === 'boolean' ? null : 'directed must be true or false'),
  },
};

/** The documented search's whole answer. */
export const reference = once((input) => {
  const blank = () => new Array(input.vertices).fill(-1);
  const pre = blank(), post = blank(), parent = blank(), events = [];
  let clock = 0, finished = 0, back = 0;
  const { scans, trees } = depthFirst(input, input.directed, {
    enter(u, p, _, depth) { pre[u] = clock++; parent[u] = p; events.push({ event: 'enter', vertex: u, other: p, depth }); },
    seen(u, v, _, depth) { if (post[v] < 0) { back++; events.push({ event: 'back', vertex: u, other: v, depth }); } },
    finish(u, p, _, depth) { post[u] = finished++; events.push({ event: 'finish', vertex: u, other: p, depth }); },
  });
  return { pre, post, parent, back, trees, scans, events };
});

const isOrder = (xs, n) => Array.isArray(xs) && xs.length === n && new Set(xs).size === n && xs.every((x) => Number.isInteger(x) && x >= 0 && x < n);
/** v was entered no earlier and finished no later than a: a is v or an ancestor of it. */
const nests = ({ pre, post }, a, v) => pre[a] <= pre[v] && post[v] <= post[a];

export const PROPERTIES = {
  'forest-of-real-edges': {
    title: 'pre and post each number the vertices from 0; every parent is joined to its child by an edge of the graph and its interval holds the child\'s; the start is entered first',
    check(input, out) {
      const n = input.vertices;
      if (!isOrder(out.pre, n)) return 'pre does not number the vertices 0 to n − 1';
      if (!isOrder(out.post, n)) return 'post does not number the vertices 0 to n − 1';
      if (out.pre[input.start] !== 0) return `the start is entered at ${out.pre[input.start]}, not 0`;
      if (out.parent?.length !== n) return 'parent does not hold one entry per vertex';
      const edges = new Set(input.edges.flatMap(([u, v]) => (input.directed ? [`${u},${v}`] : [`${u},${v}`, `${v},${u}`])));
      const bad = out.parent.findIndex((p, v) => p !== -1 && !(edges.has(`${p},${v}`) && p !== v && nests(out, p, v)));
      return bad < 0 ? null : `${out.parent[bad]} is given as the parent of ${bad}, but no edge joins them or their intervals do not nest`;
    },
  },
  'no-edge-was-skipped': {
    title: 'no edge leads from a vertex to one entered only after it finished: a depth-first search would have followed it',
    check(input, out) {
      const skips = ([u, v]) => out.pre[u] < out.pre[v] && !nests(out, u, v);
      const bad = input.edges.findIndex(([u, v]) => skips([u, v]) || (!input.directed && skips([v, u])));
      return bad < 0 ? null : `edge ${bad + 1} [${input.edges[bad]}] was not followed: its far end was entered after the near one finished`;
    },
  },
  'times-match-documented-search': {
    title: 'of the many depth-first searches of a graph, the documented one: from start, then from vertex 0 up, edges in input order',
    check: (input, out) => fieldError(out, reference(input), ['pre', 'post', 'parent']),
  },
  'dfs-counts-recount': {
    title: 'back edges, trees and edges examined equal an independent count',
    check: (input, out) => fieldError(out, reference(input), ['back', 'trees', 'scans']),
  },
  'dfs-trace-replays': {
    title: 'the events are the documented search step by step: every vertex entered and finished, and every back edge when it is met',
    check: (input, out) => traceError(out.events, reference(input).events),
  },
};

export const ORACLES = {
  'depth-first-times': {
    ...graphOracle({
      title: 'the nesting of the entry and finish times, no edge skipped, and the documented search walked again by recursion',
      properties: PROPERTIES,
      validator: VALIDATORS['graph-with-start'],
      reference,
      decides: ['pre', 'post', 'back'],
      contradict: (c) => ({ ...c, expect: { ...c.expect, back: (c.expect?.back ?? 0) + 1 } }),
    }),
  },
};

export const ADAPTERS = {
  'dfs-events': eventAdapter('one event of the search per frame: a vertex entered, a back edge met, or a vertex finished', EVENTS),
};
