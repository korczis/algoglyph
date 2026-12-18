// The topological-sort entries of the contract registries (ADR 0032): the independent judge of
// algorithms/topological-sort/algorithm.rhai. The answer is judged by its certificate (an order in
// which every edge points forward, or a cycle of real edges; scripts/lib/mcp-certificates-core.mjs,
// imported, never copied) and by Kahn's algorithm, a different method from the package's
// depth-first search; the order, the counts and the trace are then held to the documented search,
// walked here again on an explicit path. algorithms/topological-sort/algorithm.lean proves why the
// certificates and Kahn's verdict are sound, for its model. Discovered by modules.generated.mjs.
import { certifyTopologicalSort, predictTopologicalSort } from '../../scripts/lib/mcp-certificates-core.mjs';
import { eventError, judgeWith } from './_judge.mjs';

/** The package's own bounds (`fn meta()`). */
export const MAX_VERTICES = 300;
export const MAX_EDGES = 3000;

/** The declared types of the events the package emits in `events`: a vertex entered, or finished with its place. */
const ROW = { vertex: 'integer', depth: 'integer', place: 'integer' };
export const EVENTS = { enter: ROW, finish: ROW };

const isVertex = (n) => (v) => Number.isInteger(v) && v >= 0 && v < n;
const show = (e) => (e ? `${e.event} ${e.vertex} at depth ${e.depth}, place ${e.place}` : 'nothing');

export const VALIDATORS = {
  'digraph-in-range': {
    title: `vertices is an integer 1..${MAX_VERTICES}; edges is a list of at most ${MAX_EDGES} pairs [from, to] of vertices 0..vertices − 1`,
    check(input) {
      const n = input?.vertices, edges = input?.edges;
      if (!Number.isInteger(n) || n < 1 || n > MAX_VERTICES) return `vertices must be an integer from 1 to ${MAX_VERTICES}`;
      if (!Array.isArray(edges) || edges.length > MAX_EDGES) return `edges must be a list of at most ${MAX_EDGES} pairs`;
      const bad = edges.findIndex((e) => !Array.isArray(e) || e.length !== 2 || !e.every(isVertex(n)));
      return bad < 0 ? null : `edge ${bad + 1} must be [from, to] with both ends in 0 to ${n - 1}`;
    },
  },
};

/**
 * Kahn's algorithm: take the least vertex with no incoming edge from a remaining one, until there is
 * none. `order` is the order of removal; `left` is what remains, empty exactly when the graph is acyclic.
 */
export function kahn({ vertices: n, edges }) {
  const incoming = new Array(n).fill(0);
  for (const [, v] of edges) incoming[v]++;
  const left = new Set(incoming.keys()), order = [];
  let u;
  while ((u = [...left].find((v) => incoming[v] === 0)) !== undefined) {
    left.delete(u);
    order.push(u);
    for (const [from, to] of edges) if (from === u) incoming[to]--;
  }
  return { order, left: [...left] };
}

/**
 * The documented search, walked on an explicit path: from each vertex not yet entered, in increasing
 * order, along each vertex's edges in input order, until an edge closes a cycle on the path.
 */
export function documentedSearch({ vertices: n, edges }) {
  const out = Array.from({ length: n }, () => []);
  for (const [u, v] of edges) out[u].push(v);
  const entered = new Set(), path = [], events = [];
  let searches = 0, examined = 0, place = n;
  const enter = (v) => { entered.add(v); events.push({ vertex: v, event: 'enter', depth: path.length, place: -1 }); path.push(v); };
  for (let s = 0; s < n; s++) {
    if (!entered.has(s)) { searches++; enter(s); }
    while (path.length) {
      const u = path.at(-1), w = out[u].shift();
      if (w !== undefined) examined++;
      if (path.includes(w)) return { events, searches, examined };
      if (w === undefined) { path.pop(); events.push({ vertex: u, event: 'finish', depth: path.length, place: --place }); } else if (!entered.has(w)) enter(w);
    }
  }
  return { events, searches, examined };
}

/** Properties of an output: null when it holds, else the violated invariant in words. */
export const PROPERTIES = {
  'forward-order-or-real-cycle': {
    title: 'either an order of all vertices in which every edge points forward and no cycle, or a cycle of the graph\'s own edges and no order',
    check(input, out) {
      const [answer, other] = out.acyclic === true ? ['order', 'cycle'] : ['cycle', 'order'];
      if (typeof out.acyclic !== 'boolean' || !Array.isArray(out[answer]) || !out[answer].every(isVertex(input.vertices))) return `${answer} is not a list of vertices under a true or false acyclic`;
      if (out[other]?.length !== 0) return `acyclic is ${out.acyclic}, yet ${other} is not empty`;
      if (out.place?.length !== out.order.length) return `place holds ${out.place?.length} entries, the order ${out.order.length}`;
      const v = certifyTopologicalSort(input, out);
      return v.ok ? null : v.reasons.join('; ');
    },
  },
  'agrees-with-kahn': {
    title: 'acyclic exactly when Kahn\'s algorithm, a different method, leaves no vertex over; a reported cycle lies among the vertices it leaves',
    check(input, out) {
      const { left } = kahn(input);
      if (out.acyclic !== (left.length === 0)) return `acyclic is ${out.acyclic}, Kahn's algorithm leaves ${left.length} vertices over`;
      const stray = out.cycle.find((v) => !left.includes(v));
      return stray === undefined ? null : `${stray} is on the reported cycle, but Kahn's algorithm orders it`;
    },
  },
  'answer-matches-documented-search': {
    title: 'of the many valid answers, the one the documented search gives: the reverse postorder from vertex 0 up, edges in input order, or the first cycle it closes',
    check(input, out) {
      const p = predictTopologicalSort(input);
      const bad = ['order', 'cycle'].find((k) => `${out[k]}` !== `${p[k]}`);
      return bad ? `${bad} is [${out[bad]}], the documented search gives [${p[bad]}]` : null;
    },
  },
  'counts-recount': {
    title: 'vertices, edges, searches, edges examined and backward edges equal an independent count',
    check(input, out) {
      const s = documentedSearch(input), at = new Map(out.order.map((v, i) => [v, i]));
      const backward = out.acyclic ? input.edges.filter(([u, v]) => at.get(u) >= at.get(v)).length : 0;
      const want = { vertices: input.vertices, edges: input.edges.length, searches: s.searches, edges_examined: s.examined, backward };
      const bad = Object.keys(want).find((k) => out[k] !== want[k]);
      return bad ? `${bad} = ${out[bad]}, the count is ${want[bad]}` : null;
    },
  },
  'search-trace-replays': {
    title: 'the events are the documented search on this graph, step by step: every vertex entered and finished, its depth, and its place when it finishes',
    check(input, out) {
      const want = documentedSearch(input).events, got = out.events;
      if (!Array.isArray(got)) return 'the output has no events';
      const at = Array.from({ length: Math.max(want.length, got.length) }, (_, i) => i).find((i) => show(got[i]) !== show(want[i]));
      return at === undefined ? null : `event ${at + 1} is ${show(got[at])}; the documented search does ${show(want[at])}`;
    },
  },
};

/** The case with the opposite verdict expected: never right, whatever the graph. */
const opposite = (c) => ({ ...c, expect: { acyclic: !c.expect.acyclic, order: c.expect.cycle ?? [], cycle: c.expect.order ?? [] } });

/** null when a case's expected answer is certified, agrees with Kahn and is the documented search's. */
function expectationError({ input, expect }) {
  const place = [...(expect.order ?? [])].map((_, v) => expect.order.indexOf(v));
  const out = { order: [], cycle: [], ...expect, place };
  for (const id of ['forward-order-or-real-cycle', 'agrees-with-kahn', 'answer-matches-documented-search']) {
    const bad = PROPERTIES[id].check(input, out);
    if (bad) return bad;
  }
  return null;
}

export const ORACLES = {
  'topological-certificate': {
    title: 'the two-sided certificate (a forward order or a real cycle), Kahn\'s algorithm, and the documented search walked again for the order, the counts and the trace',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case expects a certified answer and its opposite would be refused, else why not. */
    caseError(c) {
      if (VALIDATORS['digraph-in-range'].check(c?.input)) return 'the case input breaks a precondition';
      if (!c.expect || typeof c.expect.acyclic !== 'boolean') return 'the case must expect acyclic true or false';
      const bad = expectationError(c), s = documentedSearch(c.input);
      if (bad) return `expects acyclic ${c.expect.acyclic}: ${bad}`;
      if (!expectationError(opposite(c))) return 'the opposite answer would be accepted too, so the case shows nothing';
      return c.expect.searches === s.searches && c.expect.edges_examined === s.examined ? null : `the documented search makes ${s.searches} searches and examines ${s.examined} edges`;
    },
    matchesCase(c, out) {
      const bad = Object.keys(c.expect).find((k) => `${out[k]}` !== `${c.expect[k]}`);
      return bad ? `${bad} is ${JSON.stringify(out[bad])}, expected ${JSON.stringify(c.expect[bad])}` : null;
    },
    contradict: opposite,
  },
};

/** Trace adapters: one frame per event the script emitted, numbered by its position; never a step invented. */
export const ADAPTERS = {
  'search-events': {
    title: 'one event of the depth-first search per frame: a vertex entered, or finished and put in its place',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((e, i) => {
        const bad = eventError(EVENTS, e?.event, e, `trace event ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, event: e.event, vertex: e.vertex, depth: e.depth, place: e.place };
      });
    },
  },
};
