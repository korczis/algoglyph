// The euler-tour entries of the contract registries (ADR 0032): the independent judge of
// algorithms/euler-tour/algorithm.rhai. A tour is not unique, so none is computed here: the start's
// piece is found by joining sets, Euler's theorem on its degrees says whether one trail through all
// of its edges exists, and the answer is held to that. It never calls the package's check().
// Discovered by src/contract/modules.generated.mjs (npm run contract).
import { eventError, judgeWith } from './_judge.mjs';

/** The declared bounds of the package's parameters (meta().params). */
export const MAX_VERTICES = 200;
export const MAX_EDGES = 2000;

/** The edges of the start's piece, the odd vertices of the graph, and whether one trail from the start walks the piece. */
export function study({ vertices, start, edges }) {
  const parent = Array.from({ length: vertices }, (_, i) => i);
  const root = (v) => { while (parent[v] !== v) v = parent[v] = parent[parent[v]]; return v; };
  const degree = Array(vertices).fill(0);
  for (const [a, b] of edges) { parent[root(a)] = root(b); degree[a]++; degree[b]++; }
  const here = (v) => root(v) === root(start);
  const odd = degree.flatMap((d, v) => (d % 2 ? [v] : []));
  const oddHere = odd.filter(here);
  const inside = edges.map(([a]) => here(a));
  return {
    inside, odd: odd.length, closed: oddHere.length === 0,
    // Euler: a connected graph has a trail through every edge from a vertex when no degree is odd, or when it is one of just two
    trail: oddHere.length === 0 || (oddHere.length === 2 && oddHere.includes(start)),
    scans: edges.reduce((s, [a, b], i) => s + (inside[i] ? (a === b ? 1 : 2) : 0), 0),
  };
}
const joins = ([a, b], x, y) => (a === x && b === y) || (a === y && b === x);

/** The declared type of a trace row (the informative schema of the trace). */
export const EVENTS = {
  walk: { vertex: 'integer', edge: 'integer', depth: 'integer' },
  emit: { vertex: 'integer', edge: 'integer', depth: 'integer' },
};

export const VALIDATORS = {
  'tour-graph-with-a-start': {
    title: '1 to 200 vertices, a start among them and up to 2,000 undirected edges between them',
    check(input) {
      const n = input?.vertices;
      if (!Number.isInteger(n) || n < 1 || n > MAX_VERTICES) return `vertices must be an integer from 1 to ${MAX_VERTICES}`;
      const isVertex = (v) => Number.isInteger(v) && v >= 0 && v < n;
      if (!isVertex(input.start)) return `start must be a vertex from 0 to ${n - 1}`;
      if (!Array.isArray(input.edges) || input.edges.length > MAX_EDGES) return `edges must be a list of at most ${MAX_EDGES}`;
      const i = input.edges.findIndex((e) => !Array.isArray(e) || e.length < 2 || e.length > 3 || !isVertex(e[0]) || !isVertex(e[1]));
      return i < 0 ? null : `edge ${i} must be [from, to] between vertices from 0 to ${n - 1}`;
    },
  },
};

export const PROPERTIES = {
  'each-edge-of-the-piece-once': {
    title: 'every edge that can be reached from the start is walked once, and no other',
    check(input, out) {
      const { inside } = study(input);
      if (!Array.isArray(out.edges)) return 'edges is not a list';
      const times = inside.map(() => 0);
      for (const f of out.edges) { if (!(f in times)) return `edge ${f} does not exist`; times[f]++; }
      const i = times.findIndex((k, f) => k !== Number(inside[f]));
      return i < 0 ? null : `edge ${i} is walked ${times[i]} times, not ${Number(inside[i])}`;
    },
  },
  'trail-exactly-when-possible': {
    title: 'the tour is one unbroken trail exactly when the degrees allow one from the start, and closed when none is odd',
    check(input, out) {
      const want = study(input), t = out.tour;
      if (!Array.isArray(t) || t.length !== out.edges?.length + 1 || t[0] !== input.start) return 'tour must begin at the start and hold one vertex more than edges';
      const breakAt = out.edges.findIndex((f, i) => !input.edges[f] || !joins(input.edges[f], t[i], t[i + 1]));
      if ((breakAt < 0) !== want.trail) return want.trail ? `the tour breaks at edge ${breakAt + 1} of it, though a trail exists` : 'the tour is said unbroken, though the degrees allow no trail';
      if (out.trail !== want.trail) return `trail is ${out.trail}, the degrees say ${want.trail}`;
      return want.trail && (t[0] === t.at(-1)) !== want.closed ? `the trail ends at ${t.at(-1)}` : null;
    },
  },
  'tour-ends-described': {
    title: 'closed says whether the tour ends where it began, covers whether it has every edge of the graph',
    check(input, out) {
      if (out.closed !== (out.tour[0] === out.tour.at(-1))) return `closed is ${out.closed} for a tour from ${out.tour[0]} to ${out.tour.at(-1)}`;
      const covers = out.edges.length === input.edges.length;
      return out.covers === covers ? null : `covers is ${out.covers} with ${out.edges.length} of ${input.edges.length} edges`;
    },
  },
  'degrees-and-scans-counted': {
    title: 'odd counts the vertices of odd degree, and scans two looks at each edge of the piece, one at a loop',
    check(input, out) {
      const want = study(input);
      for (const k of ['odd', 'scans']) if (out[k] !== want[k]) return `${k} is ${out[k]}, not ${want[k]}`;
      return null;
    },
  },
  'tour-trace-replays': {
    title: 'the trace walks unused edges from the top of its stack, backs up only when none is left, and emits the tour from its end',
    check(input, out) {
      const stack = [{ v: input.start, e: -1 }], used = new Set(), tour = [], edges = [];
      const free = (v) => input.edges.some(([a, b], i) => (a === v || b === v) && !used.has(i));
      if (!Array.isArray(out.steps)) return 'steps is not a list';
      for (const [i, s] of out.steps.entries()) {
        const at = `step ${i + 1}`, top = stack.at(-1);
        if (!top) return `${at} comes after the stack is empty`;
        if (s?.event === 'walk') {
          if (used.has(s.edge)) return `${at} walks edge ${s.edge} a second time`;
          if (!input.edges[s.edge] || !joins(input.edges[s.edge], top.v, s.vertex)) return `${at} walks edge ${s.edge} from ${top.v} to ${s.vertex}`;
          used.add(s.edge); stack.push({ v: s.vertex, e: s.edge });
        } else {
          if (s?.event !== 'emit' || s.vertex !== top.v || s.edge !== top.e) return `${at} should emit vertex ${top.v} with edge ${top.e}`;
          if (free(top.v)) return `${at} leaves vertex ${top.v} with an unused edge`;
          stack.pop(); tour.unshift(top.v); if (top.e >= 0) edges.unshift(top.e);
        }
        if (s.depth !== stack.length) return `${at} says the stack holds ${s.depth}, it holds ${stack.length}`;
      }
      if (stack.length) return `the trace ends with ${stack.length} vertices on the stack`;
      return String(tour) === String(out.tour) && String(edges) === String(out.edges) ? null : 'the vertices and edges emitted, reversed, are not the tour';
    },
  },
};

const facts = (input) => { const s = study(input); return { edge_count: s.inside.filter(Boolean).length, covers: s.inside.every(Boolean), trail: s.trail, odd: s.odd }; };
/** What a reference case states: facts every right tour shares. */
export const expected = facts;
function differs(got, want) {
  for (const k of ['edge_count', 'covers', 'trail', 'odd']) if (got?.[k] !== want?.[k]) return `${k} is ${got?.[k]}, expected ${want?.[k]}`;
  return null;
}

export const ORACLES = {
  'euler-reference': {
    title: "Euler's theorem on the degrees of the start's piece, found by joining sets, and a replay of the walk, written apart from the package",
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the theorem, else why not. */
    caseError(c) {
      const refused = VALIDATORS['tour-graph-with-a-start'].check(c?.input);
      return refused ? `the case is no valid request: ${refused}` : differs(c.expect, facts(c.input));
    },
    matchesCase: (c, out) => differs({ ...out, edge_count: out.edges?.length }, c.expect),
    contradict: (c) => ({ ...c, expect: { ...c.expect, edge_count: c.expect.edge_count + 1 } }),
  },
};

export const ADAPTERS = {
  'tour-events': {
    title: 'one step per frame: an edge walked to a vertex, or a vertex emitted, and the vertices then on the stack',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, s?.event, s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, event: s.event, vertex: s.vertex, edge: s.edge, depth: s.depth };
      });
    },
  },
};
