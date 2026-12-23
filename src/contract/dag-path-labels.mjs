// The dag-path-labels entries of the contract registries (ADR 0032): the independent judge of
// algorithms/dag-path-labels/algorithm.rhai. The counts are judged by their definition, never by
// the package's method: the script carries counts forward in a topological order with numbers
// that stop at 2^53 − 1; the oracle pulls them backwards, each vertex asking its incoming edges,
// in exact BigInt arithmetic, and on a small graph walks every path one by one. Whether a cycle is
// reached is decided by peeling (Kahn) instead of the script's search. The order, the counts and
// the trace are held to the documented search, walked here again.
// algorithms/dag-path-labels/algorithm.lean proves why carrying along each edge counts every path
// once, for its model. Discovered by modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

/** The package's own bounds (`fn meta()`). */
export const MAX_VERTICES = 200;
export const MAX_EDGES = 1000;
export const MAX_LABEL = 255;
/** Where a count stops: the largest whole number a JavaScript reader is sure to keep exactly. */
export const CAP = Number.MAX_SAFE_INTEGER;

/** The declared types of the events the package emits in `events`. */
export const EVENTS = {
  place: { vertex: 'integer', place: 'integer' },
  carry: { from: 'integer', to: 'integer', label: 'integer', masks: 'integer' },
};

const isVertex = (n) => (v) => Number.isInteger(v) && v >= 0 && v < n;
const isLabel = (l) => Number.isInteger(l) && l >= 0 && l <= MAX_LABEL;

export const VALIDATORS = {
  'labelled-graph-in-range': {
    title: `vertices is an integer 1..${MAX_VERTICES}; source is one of them; edges is a list of at most ${MAX_EDGES} triples [from, to, label] with both ends vertices and the label 0..${MAX_LABEL}`,
    check(input) {
      const n = input?.vertices, edges = input?.edges;
      if (!Number.isInteger(n) || n < 1 || n > MAX_VERTICES) return `vertices must be an integer from 1 to ${MAX_VERTICES}`;
      if (!isVertex(n)(input?.source)) return `source must be a vertex, 0 to ${n - 1}`;
      if (!Array.isArray(edges) || edges.length > MAX_EDGES) return `edges must be a list of at most ${MAX_EDGES} triples`;
      const bad = edges.findIndex((e) => !Array.isArray(e) || e.length !== 3 || !isVertex(n)(e[0]) || !isVertex(n)(e[1]) || !isLabel(e[2]));
      return bad < 0 ? null : `edge ${bad + 1} must be [from, to, label] with both ends in 0 to ${n - 1} and the label in 0 to ${MAX_LABEL}`;
    },
  },
};

/** The vertices the source reaches, by a search that shares nothing with the script's order. */
export function reached(input) {
  const seen = new Array(input.vertices).fill(false);
  seen[input.source] = true;
  for (const todo = [input.source]; todo.length;) {
    const u = todo.shift();
    for (const [a, b] of input.edges) if (a === u && !seen[b]) { seen[b] = true; todo.push(b); }
  }
  return seen;
}

/** Whether a cycle is reached, by peeling: repeatedly drop a reached vertex no reached edge enters. */
export function reachesACycle(input) {
  const seen = reached(input);
  const indegree = new Array(input.vertices).fill(0);
  for (const [a, b] of input.edges) if (seen[a]) indegree[b] += 1;
  const ready = seen.flatMap((s, v) => (s && indegree[v] === 0 ? [v] : []));
  let peeled = 0;
  while (ready.length) {
    const u = ready.pop();
    peeled += 1;
    for (const [a, b] of input.edges) if (a === u && --indegree[b] === 0) ready.push(b);
  }
  return peeled < seen.filter(Boolean).length;
}

/**
 * Exact paths by labels, pulled backwards: a vertex's paths are the source's empty one (at the
 * source) and, for each edge into it, the paths to its tail with the edge's label joined. Memoised
 * per vertex, in BigInt. Only for a graph whose reached part has no cycle.
 */
export function exactPaths(input) {
  const into = Array.from({ length: input.vertices }, () => []);
  for (const [a, b, l] of input.edges) into[b].push([a, l]);
  const seen = reached(input), memo = new Map();
  const of = (v) => {
    if (memo.has(v)) return memo.get(v);
    const m = new Map();
    if (v === input.source) m.set(0, 1n);
    for (const [a, l] of into[v]) {
      if (!seen[a]) continue;
      for (const [f, c] of of(a)) m.set(f | l, (m.get(f | l) ?? 0n) + c);
    }
    memo.set(v, m);
    return m;
  };
  return Array.from({ length: input.vertices }, (_, v) => (seen[v] ? [...of(v)].sort((x, y) => x[0] - y[0]) : []));
}

/** Every path walked one by one, for small graphs: [labels, count] per vertex, as exactPaths. */
export function walkedPaths(input, budget = 200_000) {
  const by = Array.from({ length: input.vertices }, () => new Map());
  let steps = 0;
  const walk = (v, mask) => {
    if (++steps > budget) throw new Error('too many paths to walk one by one');
    by[v].set(mask, (by[v].get(mask) ?? 0n) + 1n);
    for (const [a, b, l] of input.edges) if (a === v) walk(b, mask | l);
  };
  walk(input.source, 0);
  return by.map((m) => [...m].sort((x, y) => x[0] - y[0]));
}

const capped = (c) => (c > BigInt(CAP) ? CAP : Number(c));

/** The documented search: from the source, each vertex's edges in input order; reverse finishing order, or the first cycle met. */
export function documentedSearch(input) {
  const n = input.vertices, out = Array.from({ length: n }, () => []);
  input.edges.forEach((e) => out[e[0]].push(e));
  const state = new Array(n).fill(0), finished = [], cycle = [];
  let examined = 0;
  state[input.source] = 1;
  const stack = [[input.source, 0]];
  while (stack.length && !cycle.length) {
    const top = stack[stack.length - 1], [u, i] = top;
    if (i < out[u].length) {
      top[1] += 1;
      const w = out[u][i][1];
      examined += 1;
      if (state[w] === 0) { state[w] = 1; stack.push([w, 0]); } else if (state[w] === 1) {
        cycle.push(...stack.slice(stack.findIndex((f) => f[0] === w)).map((f) => f[0]));
      }
    } else { stack.pop(); state[u] = 2; finished.push(u); }
  }
  return { order: cycle.length ? [] : finished.reverse(), cycle, examined };
}

/** What the documented run gives: the search, the exact counts capped, the carries and the trace. */
export function documentedRun(input) {
  const s = documentedSearch(input);
  const acyclic = s.cycle.length === 0;
  const exact = acyclic ? exactPaths(input) : Array.from({ length: input.vertices }, () => []);
  const paths = exact.map((list) => list.map(([f, c]) => [f, capped(c)]));
  const total = exact.map((list) => capped(list.reduce((t, [, c]) => t + c, 0n)));
  const saturated = exact.some((list) => list.some(([, c]) => c > BigInt(CAP)));
  const events = s.order.map((v, i) => ({ event: 'place', vertex: v, place: i }));
  let carried = 0;
  for (const u of s.order) {
    for (const [a, b, l] of input.edges) {
      if (a !== u) continue;
      carried += paths[u].length;
      events.push({ event: 'carry', from: u, to: b, label: l, masks: paths[u].length });
    }
  }
  return { acyclic, order: s.order, cycle: s.cycle, examined: s.examined, paths, total, saturated, carried, events };
}

/** An event in words, its fields by name: the runtime returns an object's keys sorted, the documented run in the order it writes them. */
const show = (e) => (e ? `${e.event} (${Object.entries(e).filter(([k]) => k !== 'event').sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k} ${v}`).join(', ')})` : 'nothing');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Properties of an output: null when it holds, else the violated invariant in words. */
export const PROPERTIES = {
  'acyclic-by-peeling': {
    title: 'acyclic is true exactly when no cycle is reached from the source, decided by peeling the reached vertices; a cycle reported is made of edges of the graph and reached',
    check(input, out) {
      const want = !reachesACycle(input);
      if (out.acyclic !== want) return `acyclic is ${out.acyclic}; peeling the reached vertices finds ${want ? 'no cycle' : 'a cycle'}`;
      if (want) return Array.isArray(out.cycle) && out.cycle.length === 0 ? null : 'an acyclic answer reports a cycle';
      const c = out.cycle;
      if (!Array.isArray(c) || c.length === 0) return 'a cycle is reached but none is reported';
      const i = c.findIndex((v, k) => !input.edges.some(([a, b]) => a === v && b === c[(k + 1) % c.length]));
      if (i >= 0) return `no edge leads from ${c[i]} to ${c[(i + 1) % c.length]}, so the reported cycle is not one`;
      return reached(input)[c[0]] ? null : `the reported cycle starts at ${c[0]}, which the source does not reach`;
    },
  },
  'paths-by-pulling': {
    title: 'each vertex\'s list holds, for every union of labels, the number of paths from the source with exactly that union, as the exact count pulled backwards gives it (capped at 2^53 − 1); empty where the source does not reach or a cycle is',
    check(input, out) {
      if (!Array.isArray(out.paths) || out.paths.length !== input.vertices) return `paths holds ${out.paths?.length} lists, the graph ${input.vertices} vertices`;
      const want = documentedRun(input).paths;
      const v = want.findIndex((list, w) => !same(out.paths[w], list));
      return v < 0 ? null : `paths[${v}] is ${JSON.stringify(out.paths[v])}; pulling the paths gives ${JSON.stringify(want[v])}`;
    },
  },
  'totals-add-up': {
    title: 'total is each vertex\'s number of paths from the source whatever their labels, exact and capped at 2^53 − 1',
    check(input, out) {
      const want = documentedRun(input).total;
      const v = want.findIndex((t, w) => out.total?.[w] !== t);
      return v < 0 ? null : `total[${v}] = ${out.total?.[v]}; the exact count is ${want[v]}`;
    },
  },
  'saturated-when-exceeded': {
    title: 'saturated is true exactly when some vertex has more than 2^53 − 1 paths with one union of labels',
    check(input, out) {
      const want = documentedRun(input).saturated;
      return out.saturated === want ? null : `saturated is ${out.saturated}; the exact counts say ${want}`;
    },
  },
  'order-matches-documented': {
    title: 'order is the reverse of the order in which the depth-first search from the source finishes, each vertex\'s edges in input order; empty when a cycle is reached',
    check(input, out) {
      const want = documentedSearch(input).order;
      return same(out.order, want) ? null : `order is [${out.order}], the documented search gives [${want}]`;
    },
  },
  'path-counts-recount': {
    title: 'vertices, edges, source, vertices reached, edges examined and entries carried equal an independent count',
    check(input, out) {
      const r = documentedRun(input);
      const want = { vertices: input.vertices, edges: input.edges.length, source: input.source, reachable: r.order.length, edges_examined: r.examined, carried: r.carried };
      const bad = Object.keys(want).find((k) => out[k] !== want[k]);
      return bad ? `${bad} = ${out[bad]}, the count is ${want[bad]}` : null;
    },
  },
  'path-trace-replays': {
    title: 'the events are the run step by step: every reached vertex placed in order, then each edge out of a placed vertex carrying its list, in that order',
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

const CASE_KEYS = ['acyclic', 'paths', 'total', 'reachable'];

/** null when a case's expectation is what the definitions give. */
function expectationError({ input, expect }) {
  const r = documentedRun(input);
  const truth = { acyclic: r.acyclic, paths: r.paths, total: r.total, reachable: r.order.length };
  const bad = CASE_KEYS.find((k) => !same(expect[k], truth[k]));
  return bad ? `${bad} is ${JSON.stringify(expect[bad])}, the definitions give ${JSON.stringify(truth[bad])}` : null;
}

export const ORACLES = {
  'paths-pulled-exactly': {
    title: 'paths counted by their definition, pulled backwards in exact arithmetic, a reached cycle found by peeling, and the documented search walked again for the order, the counts and the trace',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case expects what the definitions give and its opposite would be refused. */
    caseError(c) {
      if (VALIDATORS['labelled-graph-in-range'].check(c?.input)) return 'the case input breaks a precondition';
      if (!c.expect || !CASE_KEYS.every((k) => k in c.expect)) return `the case must expect ${CASE_KEYS.join(', ')}`;
      const bad = expectationError(c);
      if (bad) return `expects ${bad}`;
      return expectationError(opposite(c)) ? null : 'the opposite answer would be accepted too, so the case shows nothing';
    },
    matchesCase(c, out) {
      const bad = Object.keys(c.expect).find((k) => !same(out[k], c.expect[k]));
      return bad ? `${bad} is ${JSON.stringify(out[bad])}, expected ${JSON.stringify(c.expect[bad])}` : null;
    },
    contradict: opposite,
  },
};

/** Trace adapters: one frame per event the script emitted, numbered by its position; never a step invented. */
export const ADAPTERS = {
  'path-label-events': {
    title: 'one step per frame: a reached vertex placed in the order, or an edge carrying its tail\'s paths by labels',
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
