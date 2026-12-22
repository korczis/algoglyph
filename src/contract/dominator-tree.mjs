// The dominator-tree entries of the contract registries (ADR 0032): the independent judge of
// algorithms/dominator-tree/algorithm.rhai. Dominance is judged by its definition, never by the
// package's method: d dominates w when the root no longer reaches w with d taken out
// (scripts/lib/mcp-certificates-core.mjs, imported, never copied). Semidominators are found by their
// definition too, by a search backwards through the vertices numbered above w; the numbering, the
// counts and the trace are held to the documented search, walked here again.
// algorithms/dominator-tree/algorithm.lean proves why the removal test and the tree's order are
// sound, for its model. Discovered by modules.generated.mjs.
import { dominatorsByRemoval, predictDominatorSearch } from '../../scripts/lib/mcp-certificates-core.mjs';
import { eventError, judgeWith } from './_judge.mjs';

/** The package's own bounds (`fn meta()`). */
export const MAX_VERTICES = 200;
export const MAX_EDGES = 1000;

/** The declared types of the events the package emits in `events`. */
export const EVENTS = {
  visit: { vertex: 'integer', number: 'integer', parent: 'integer' },
  semi: { vertex: 'integer', semi: 'integer' },
  idom: { vertex: 'integer', idom: 'integer' },
};

const isVertex = (n) => (v) => Number.isInteger(v) && v >= 0 && v < n;

export const VALIDATORS = {
  'flowgraph-in-range': {
    title: `vertices is an integer 1..${MAX_VERTICES}; root is one of them; edges is a list of at most ${MAX_EDGES} pairs [from, to] of vertices 0..vertices − 1`,
    check(input) {
      const n = input?.vertices, edges = input?.edges;
      if (!Number.isInteger(n) || n < 1 || n > MAX_VERTICES) return `vertices must be an integer from 1 to ${MAX_VERTICES}`;
      if (!isVertex(n)(input?.root)) return `root must be a vertex, 0 to ${n - 1}`;
      if (!Array.isArray(edges) || edges.length > MAX_EDGES) return `edges must be a list of at most ${MAX_EDGES} pairs`;
      const bad = edges.findIndex((e) => !Array.isArray(e) || e.length !== 2 || !e.every(isVertex(n)));
      return bad < 0 ? null : `edge ${bad + 1} must be [from, to] with both ends in 0 to ${n - 1}`;
    },
  },
};

/**
 * Semidominators by their definition: sdom(w) is the least-numbered vertex v with a path v → … → w
 * whose inner vertices are all numbered above w. Searched backwards from w through such vertices;
 * every predecessor met is a candidate. -1 for the root and for a vertex the root does not reach.
 */
export function semiByDefinition(input, number, order) {
  const preds = Array.from({ length: input.vertices }, () => []);
  for (const [u, v] of input.edges) if (number[u] >= 0) preds[v].push(u);
  return number.map((k, w) => {
    if (k <= 0) return -1;
    let least = Infinity;
    const seen = new Set([w]);
    for (const todo = [w]; todo.length;) {
      for (const y of preds[todo.pop()]) {
        least = Math.min(least, number[y]);
        if (number[y] > k && !seen.has(y)) { seen.add(y); todo.push(y); }
      }
    }
    return order[least];
  });
}

/** Depth in a tree given by parents: 0 at the root, -1 where there is no parent and no root. */
const depths = (idom, root) => idom.map((_, w) => {
  if (w === root) return 0;
  let d = 0;
  for (let x = w; x !== root; x = idom[x]) { if (x < 0 || d > idom.length) return -1; d++; }
  return d;
});

/** What the documented run gives: the search, the definitions, and its trace step by step. */
export function documentedRun(input) {
  const s = predictDominatorSearch(input), { idom } = dominatorsByRemoval(input);
  const semi = semiByDefinition(input, s.number, s.order);
  const later = s.order.slice(1);
  const events = [
    ...s.order.map((v) => ({ event: 'visit', vertex: v, number: s.number[v], parent: s.parent[v] })),
    ...[...later].reverse().map((v) => ({ event: 'semi', vertex: v, semi: semi[v] })),
    ...later.map((v) => ({ event: 'idom', vertex: v, idom: idom[v] })),
  ];
  return { ...s, semi, idom, depth: depths(idom, input.root), events };
}

const show = (e) => (e ? `${e.event} ${e.vertex} (${Object.entries(e).filter(([k]) => k !== 'event' && k !== 'vertex').map(([k, v]) => `${k} ${v}`).join(', ')})` : 'nothing');
const differs = (out, want, keys) => keys.find((k) => `${out[k]}` !== `${want[k]}`);

/** Properties of an output: null when it holds, else the violated invariant in words. */
export const PROPERTIES = {
  'idom-by-removal': {
    title: 'each immediate dominator is the vertex found by taking vertices out: it cuts the root off w, and every other vertex that does so cuts the root off it too; none for the root and for what the root does not reach',
    check(input, out) {
      if (!Array.isArray(out.idom) || out.idom.length !== input.vertices) return `idom holds ${out.idom?.length} entries, the graph ${input.vertices} vertices`;
      const { idom } = dominatorsByRemoval(input);
      const w = idom.findIndex((d, v) => out.idom[v] !== d);
      return w < 0 ? null : `idom[${w}] = ${out.idom[w]}; taking vertices out finds ${idom[w]}`;
    },
  },
  'depth-in-the-tree': {
    title: 'depth is each vertex\'s distance from the root along its immediate dominators, -1 where the root does not reach',
    check(input, out) {
      const want = depths(dominatorsByRemoval(input).idom, input.root);
      const w = want.findIndex((d, v) => out.depth?.[v] !== d);
      return w < 0 ? null : `depth[${w}] = ${out.depth?.[w]}, the tree gives ${want[w]}`;
    },
  },
  'search-matches-documented': {
    title: 'the order, numbers and parents of the depth-first search from the root, each vertex\'s edges in input order',
    check(input, out) {
      const bad = differs(out, predictDominatorSearch(input), ['order', 'number', 'parent']);
      return bad ? `${bad} is [${out[bad]}], the documented search gives [${predictDominatorSearch(input)[bad]}]` : null;
    },
  },
  'semi-by-definition': {
    title: 'each semidominator is the least-numbered vertex with a path to w through vertices numbered above w only',
    check(input, out) {
      const s = predictDominatorSearch(input), want = semiByDefinition(input, s.number, s.order);
      const w = want.findIndex((d, v) => out.semi?.[v] !== d);
      return w < 0 ? null : `semi[${w}] = ${out.semi?.[w]}, by its definition ${want[w]}`;
    },
  },
  'dominator-counts-recount': {
    title: 'vertices, edges, root, vertices reached and edges examined equal an independent count',
    check(input, out) {
      const s = predictDominatorSearch(input);
      const want = { vertices: input.vertices, edges: input.edges.length, root: input.root, reachable: s.order.length, edges_examined: s.examined };
      const bad = Object.keys(want).find((k) => out[k] !== want[k]);
      return bad ? `${bad} = ${out[bad]}, the count is ${want[bad]}` : null;
    },
  },
  'dominator-trace-replays': {
    title: 'the events are the run step by step: every vertex numbered, then each semidominator from the last number down, then each immediate dominator in increasing number',
    check(input, out) {
      const want = documentedRun(input).events, got = out.events;
      if (!Array.isArray(got)) return 'the output has no events';
      const at = Array.from({ length: Math.max(want.length, got.length) }, (_, i) => i).find((i) => show(got[i]) !== show(want[i]));
      return at === undefined ? null : `event ${at + 1} is ${show(got[at])}; the run does ${show(want[at])}`;
    },
  },
};

/** An expectation that is wrong whatever the graph: one more vertex reached than the graph has. */
const opposite = (c) => ({ ...c, expect: { ...c.expect, reachable: c.input.vertices + 1 } });

const CASE_KEYS = ['idom', 'reachable', 'order', 'edges_examined'];

/** null when a case's expectation is what the definitions and the documented search give. */
function expectationError({ input, expect }) {
  const r = documentedRun(input);
  const truth = { idom: r.idom, reachable: r.order.length, order: r.order, edges_examined: r.examined };
  const bad = CASE_KEYS.find((k) => `${expect[k]}` !== `${truth[k]}`);
  return bad ? `${bad} is ${JSON.stringify(expect[bad])}, the definitions give ${JSON.stringify(truth[bad])}` : null;
}

export const ORACLES = {
  'dominance-by-removal': {
    title: 'dominance by its definition (a vertex taken out cuts the root off), semidominators by theirs, and the documented search walked again for the numbering, the counts and the trace',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case expects what the definitions give and its opposite would be refused. */
    caseError(c) {
      if (VALIDATORS['flowgraph-in-range'].check(c?.input)) return 'the case input breaks a precondition';
      if (!c.expect || !CASE_KEYS.every((k) => k in c.expect)) return `the case must expect ${CASE_KEYS.join(', ')}`;
      const bad = expectationError(c);
      if (bad) return `expects ${bad}`;
      return expectationError(opposite(c)) ? null : 'the opposite answer would be accepted too, so the case shows nothing';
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
  'dominator-events': {
    title: 'one step of Lengauer–Tarjan per frame: a vertex numbered, a semidominator found, or an immediate dominator fixed',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((e, i) => {
        const bad = eventError(EVENTS, e?.event, e, `trace event ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, ...e };
      });
    },
  },
};
