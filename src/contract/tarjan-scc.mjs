// The tarjan-scc entries of the contract registries (ADR 0032): the independent judge of
// algorithms/tarjan-scc/algorithm.rhai. The components are judged by what they mean, mutual
// reachability found by a breadth-first search from every vertex (scripts/lib/mcp-certificates-core.mjs,
// imported, never copied), a different method from the package's single depth-first search. Of the
// many ways to number them the package promises Tarjan's, so the numbers, the counts and the trace
// are then held to the documented search, walked here again by recursion instead of on a path.
// algorithms/tarjan-scc/algorithm.lean proves why the package's own two linear checks are enough.
// The precondition `digraph-in-range` is topological-sort's. Discovered by modules.generated.mjs.
import { certifyStrongComponents, mutualClasses } from '../../scripts/lib/mcp-certificates-core.mjs';
import { eventError, judgeWith } from './_judge.mjs';
import { VALIDATORS as DIGRAPH } from './topological-sort.mjs';

/** The declared types of the events: a vertex entered (its discovery number), a low link lowered, a vertex taken off (its component). */
const ROW = { vertex: 'integer', depth: 'integer', value: 'integer' };
export const EVENTS = { enter: ROW, lower: ROW, take: ROW };

const show = (e) => (e ? `${e.event} ${e.vertex} at depth ${e.depth}, value ${e.value}` : 'nothing');

/**
 * The documented search, by recursion: from each vertex not yet entered, in increasing order, along
 * each vertex's edges in input order. At most 300 calls deep, the package's own bound.
 */
export function documentedComponents({ vertices: n, edges }) {
  const out = Array.from({ length: n }, () => []);
  for (const [u, v] of edges) out[u].push(v);
  const number = new Map(), component = new Array(n).fill(-1), waiting = [], events = [];
  let count = 0, searches = 0, examined = 0, most = 0;
  // the low link of v once everything below it is searched
  const visit = (v, depth) => {
    let low = number.size;
    const own = low;
    number.set(v, own);
    events.push({ vertex: v, event: 'enter', depth, value: own });
    most = Math.max(most, waiting.push(v));
    const lower = (to) => { if (to < low) { low = to; events.push({ vertex: v, event: 'lower', depth, value: to }); } };
    for (const w of out[v]) {
      examined++;
      if (!number.has(w)) lower(visit(w, depth + 1)); else if (component[w] < 0) lower(number.get(w));
    }
    if (low !== own) return low;
    for (const w of waiting.splice(waiting.indexOf(v)).reverse()) {
      component[w] = count;
      events.push({ vertex: w, event: 'take', depth, value: count });
    }
    count++;
    return low;
  };
  for (let s = 0; s < n; s++) if (!number.has(s)) { searches++; visit(s, 0); }
  return { component, events, count, searches, examined, most };
}

/** Properties of an output: null when it holds, else the violated invariant in words. */
export const PROPERTIES = {
  'components-by-mutual-reachability': {
    title: 'two vertices share a component exactly when a breadth-first search from each reaches the other; the lists, the largest and the components that hold a cycle say the same',
    check(input, out) {
      const v = certifyStrongComponents(input, out);
      return v.ok ? null : v.reasons.join('; ');
    },
  },
  'none-into-a-later-component': {
    title: 'no edge leads into a component taken off later, and the edges between components are counted',
    check(input, out) {
      const c = out.component ?? [];
      const bad = input.edges.find(([u, v]) => !(c[v] <= c[u]));
      if (bad) return `edge ${bad.join(' → ')} leads from component ${c[bad[0]]} into component ${c[bad[1]]}, taken off later`;
      const between = input.edges.filter(([u, v]) => c[u] !== c[v]).length;
      return out.later === 0 && out.between === between ? null : `later = ${out.later} and between = ${out.between}, the count is 0 and ${between}`;
    },
  },
  'components-match-documented-search': {
    title: 'of the many numberings, the documented search\'s: searches from vertex 0 up, edges in input order; the counts equal an independent count',
    check(input, out) {
      const s = documentedComponents(input);
      if (`${out.component}` !== `${s.component}`) return `component is [${out.component}], the documented search gives [${s.component}]`;
      const want = { vertices: input.vertices, edges: input.edges.length, searches: s.searches, edges_examined: s.examined, most_waiting: s.most };
      const bad = Object.keys(want).find((k) => out[k] !== want[k]);
      return bad ? `${bad} = ${out[bad]}, the count is ${want[bad]}` : null;
    },
  },
  'low-link-trace-replays': {
    title: 'the events are the documented search on this graph, step by step: each vertex entered with its number, each low link lowered, each vertex taken off with its component',
    check(input, out) {
      const want = documentedComponents(input).events, got = out.events;
      if (!Array.isArray(got)) return 'the output has no events';
      const at = Array.from({ length: Math.max(want.length, got.length) }, (_, i) => i).find((i) => show(got[i]) !== show(want[i]));
      return at === undefined ? null : `event ${at + 1} is ${show(got[at])}; the documented search does ${show(want[at])}`;
    },
  },
};

/** The full answer a case's expected components stand for, so the properties can judge it. */
function answerOf({ input, expect: { components, cyclic } }) {
  const component = new Array(input.vertices).fill(-1);
  components.forEach((c, i) => c.forEach((v) => { component[v] = i; }));
  return { component, components, cyclic, count: components.length, largest: Math.max(...components.map((c) => c.length)) };
}

/** The case with another verdict expected: every vertex alone, or all together when that is the truth.
 * One vertex can only be split one way, so there the lie is about its cycle. */
const opposite = (c) => {
  const alone = c.expect.components.every((x) => x.length === 1), all = [...Array(c.input.vertices).keys()];
  if (all.length === 1) return { ...c, expect: { ...c.expect, cyclic: c.expect.cyclic.length ? [] : [0] } };
  return { ...c, expect: { ...c.expect, components: alone ? [all] : all.map((v) => [v]), cyclic: alone ? [0] : [] } };
};

export const ORACLES = {
  'mutual-reachability': {
    title: 'a breadth-first search from every vertex, and the documented search walked again by recursion for the numbers, the counts and the trace',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case expects a certified answer and its opposite would be refused, else why not. */
    caseError(c) {
      if (DIGRAPH['digraph-in-range'].check(c?.input)) return 'the case input breaks a precondition';
      if (!Array.isArray(c.expect?.components) || !Array.isArray(c.expect.cyclic)) return 'the case must expect components and cyclic';
      const v = certifyStrongComponents(c.input, answerOf(c)), s = documentedComponents(c.input);
      if (!v.ok) return `the expected components are refused: ${v.reasons.join('; ')}`;
      if (`${answerOf(c).component}` !== `${s.component}`) return `the documented search numbers the components [${s.component}]`;
      if (certifyStrongComponents(c.input, answerOf(opposite(c))).ok) return 'the opposite answer would be accepted too, so the case shows nothing';
      return c.expect.searches === s.searches && c.expect.most_waiting === s.most ? null : `the documented search makes ${s.searches} searches and keeps at most ${s.most} vertices waiting`;
    },
    matchesCase(c, out) {
      const bad = Object.keys(c.expect).find((k) => JSON.stringify(out[k]) !== JSON.stringify(c.expect[k]));
      return bad ? `${bad} is ${JSON.stringify(out[bad])}, expected ${JSON.stringify(c.expect[bad])}` : null;
    },
    contradict: opposite,
  },
};

/** Trace adapters: one frame per event the script emitted, numbered by its position; never a step invented. */
export const ADAPTERS = {
  'low-link-events': {
    title: 'one event of the search per frame: a vertex entered, a low link lowered, or a vertex taken off with its component',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((e, i) => {
        const bad = eventError(EVENTS, e?.event, e, `trace event ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, event: e.event, vertex: e.vertex, depth: e.depth, value: e.value };
      });
    },
  },
};

export { mutualClasses };
