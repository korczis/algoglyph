// What the judges of the graph-search packages share (breadth-first and depth-first search, connected
// components, bridges, articulation points): the request check, floods, the documented depth-first
// search walked by recursion (the scripts keep an explicit stack), the oracle's shape and the trace
// adapter's. A helper, not a registry module: the underscore keeps it out of modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const isVertex = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** What is wrong with a request { vertices, edges, start? }, or null. An edge may carry a third number, a weight nobody reads. */
export function graphError(input, { maxVertices, maxEdges, start = false }) {
  const n = input?.vertices, edges = input?.edges;
  if (!Number.isInteger(n) || n < 1 || n > maxVertices) return `vertices must be an integer from 1 to ${maxVertices}`;
  if (!Array.isArray(edges) || edges.length > maxEdges) return `edges must be a list of at most ${maxEdges} pairs`;
  const bad = edges.findIndex((e) => !Array.isArray(e) || e.length < 2 || e.length > 3 || !e.every(Number.isInteger) || !isVertex(e[0], n) || !isVertex(e[1], n));
  if (bad >= 0) return `edge ${bad + 1} is not a pair [from, to] of vertices from 0 to ${n - 1}`;
  if (start && !isVertex(input.start, n)) return `start must be a vertex from 0 to ${n - 1}`;
  return null;
}

/** Each vertex's edges as [edge index, other end], in input order; a loop is listed once. */
export function incidence({ vertices: n, edges }, directed = false) {
  const at = Array.from({ length: n }, () => []);
  edges.forEach(([u, v], e) => {
    at[u].push([e, v]);
    if (!directed && u !== v) at[v].push([e, u]);
  });
  return at;
}

/** The piece of every vertex, named by its smallest vertex, without the edge or vertex left out (its own piece is −1). */
export function pieces({ vertices: n, edges }, { edge = -1, vertex = -1 } = {}) {
  const at = incidence({ vertices: n, edges }), piece = new Array(n).fill(-1);
  for (let s = 0; s < n; s++) {
    if (piece[s] >= 0 || s === vertex) continue;
    piece[s] = s;
    // an array read while it grows: a flood in rings
    const seen = [s];
    for (const u of seen) for (const [e, v] of at[u]) if (e !== edge && v !== vertex && piece[v] < 0) { piece[v] = s; seen.push(v); }
  }
  return piece;
}

/** `f` computed once for each request object: a judge asks for the same reference once per property. */
export function once(f) {
  const kept = new WeakMap();
  return (input) => {
    if (!kept.has(input)) kept.set(input, f(input));
    return kept.get(input);
  };
}

/** How many pieces a piece list names. */
export const countPieces = (piece) => new Set(piece.filter((p) => p >= 0)).size;

/**
 * The documented depth-first search, by recursion: from `start`, then from every vertex not yet
 * entered in increasing order, each vertex's edges in input order, the edge it was entered by not
 * walked back. `on` hears enter(u, parent, edge, depth), seen(u, v, edge, depth) for an edge to a
 * vertex already entered, and finish(u, parent, edge, depth). Answers the edges examined and the trees.
 */
export function depthFirst(input, directed, on) {
  const at = incidence(input, directed), entered = new Set();
  let scans = 0, trees = 0;
  const visit = (u, parent, via, depth) => {
    entered.add(u);
    on.enter(u, parent, via, depth);
    for (const [e, v] of at[u]) {
      if (e === via) continue;
      scans++;
      if (entered.has(v)) on.seen(u, v, e, depth); else visit(v, u, e, depth + 1);
    }
    on.finish(u, parent, via, depth);
  };
  for (const s of [input.start, ...at.keys()]) if (!entered.has(s)) { trees++; visit(s, -1, -1, 0); }
  return { scans, trees };
}

/** The first event where a trace leaves the documented one, in words, or null. */
export function traceError(got, want) {
  if (!Array.isArray(got)) return 'the output has no events';
  const at = Array.from({ length: Math.max(got.length, want.length) }, (_, i) => i)
    .find((i) => !got[i] || !want[i] || Object.keys(want[i]).some((k) => got[i][k] !== want[i][k]));
  return at === undefined ? null : `event ${at + 1} is ${JSON.stringify(got[at]) ?? 'missing'}; the documented search has ${JSON.stringify(want[at]) ?? 'no such event'}`;
}

/** The first of `keys` on which an output leaves the reference, in words, or null. */
export function fieldError(out, want, keys) {
  const bad = keys.find((k) => !same(out[k], want[k]));
  return bad === undefined ? null : `${bad} is ${JSON.stringify(out[bad])}, the reference is ${JSON.stringify(want[bad])}`;
}

/**
 * An oracle whose cases are held to `reference(input)`, the judge's own answer. A case must expect
 * every key of `decides`; `contradict` changes the expectation to one that is never right.
 */
export function graphOracle({ title, properties, validator, reference, decides, contradict }) {
  const wrong = (c) => fieldError(c.expect, reference(c.input), Object.keys(c.expect));
  return {
    title,
    judge: judgeWith(properties),
    caseError(c) {
      const bad = validator.check(c?.input);
      if (bad) return `the case input breaks a precondition: ${bad}`;
      const missing = decides.find((k) => c.expect?.[k] === undefined);
      if (missing) return `the case must expect ${missing}`;
      const why = wrong(c);
      if (why) return `the expectation is wrong: ${why}`;
      return wrong(contradict(c)) ? null : 'the opposite answer would be accepted too, so the case shows nothing';
    },
    matchesCase: (c, out) => fieldError(out, c.expect, Object.keys(c.expect)),
    contradict,
  };
}

/** A trace adapter: one frame per event the script emitted, numbered by its position, each field typed. */
export function eventAdapter(title, events) {
  const fields = Object.keys(Object.values(events)[0]);
  return {
    title,
    events,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((e, i) => {
        const bad = eventError(events, e?.event, e, `trace event ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, event: e.event, ...Object.fromEntries(fields.map((f) => [f, e[f]])) };
      });
    },
  };
}
