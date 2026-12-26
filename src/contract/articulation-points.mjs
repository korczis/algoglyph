// The articulation-points entries of the contract registries (ADR 0032): the independent judge of
// algorithms/articulation-points/algorithm.rhai. A vertex is judged by the definition: it is deleted
// and the pieces are counted by floods. The blocks are built without low points: two edges that meet
// at a vertex w belong together exactly when their far ends stay joined without w, and a block is
// what that relation chains together. The script compares low points; its check() asks union-find.
// algorithms/articulation-points/algorithm.lean proves the case of a vertex with one neighbour, for
// its model. Discovered by modules.generated.mjs.
import { countPieces, depthFirst, eventAdapter, fieldError, graphError, graphOracle, incidence, once, pieces, traceError } from './_graph-search.mjs';

/** The package's own bounds (`fn meta()`). */
export const MAX_VERTICES = 300;
export const MAX_EDGES = 600;

const ROW = { vertex: 'integer', other: 'integer', low: 'integer', block: 'integer' };
/** `block`: the block a finished vertex closes under its parent, −1 for none. */
export const EVENTS = { enter: ROW, back: ROW, finish: ROW };

export const VALIDATORS = {
  'cut-vertex-graph': {
    title: `vertices is an integer 1..${MAX_VERTICES}; edges is a list of at most ${MAX_EDGES} pairs [from, to] of vertices; start is a vertex`,
    check: (input) => graphError(input, { maxVertices: MAX_VERTICES, maxEdges: MAX_EDGES, start: true }),
  },
};

/** The pieces with each vertex deleted in turn. */
const withoutEach = once((input) => Array.from({ length: input.vertices }, (_, vertex) => pieces(input, { vertex })));

/** One flag per vertex, by the definition: deleting it leaves more pieces than the graph had. */
export function cutsByDeletion(input, without = withoutEach(input)) {
  const whole = countPieces(pieces(input));
  return without.map((p) => countPieces(p) > whole);
}

/** Each edge's block, named by its smallest edge; −1 for a loop. */
export function blocksByDeletion(input, without = withoutEach(input)) {
  const name = input.edges.map(([u, v], e) => (u === v ? -1 : e));
  for (const [w, at] of incidence(input).entries()) {
    const first = new Map();
    for (const [e, v] of at) {
      if (v === w) continue;
      const side = without[w][v], a = name[e], b = first.has(side) ? name[first.get(side)] : a;
      if (!first.has(side)) first.set(side, e);
      if (a !== b) for (const [i, x] of name.entries()) if (x === Math.max(a, b)) name[i] = Math.min(a, b);
    }
  }
  return name;
}

/** The whole answer: cuts and blocks by deletion, the blocks numbered as the documented search closes them. */
export const reference = once((input) => {
  const without = withoutEach(input), cut = cutsByDeletion(input, without), name = blocksByDeletion(input, without);
  const disc = new Map(), low = new Map(), closed = [], events = [];
  const lower = (u, x) => low.set(u, Math.min(low.get(u), x));
  const { scans } = depthFirst(input, false, {
    enter(u, p) { disc.set(u, disc.size); low.set(u, disc.get(u)); events.push({ event: 'enter', vertex: u, other: p, low: low.get(u), block: -1 }); },
    seen(u, v) { if (disc.get(v) < disc.get(u)) { lower(u, disc.get(v)); events.push({ event: 'back', vertex: u, other: v, low: low.get(u), block: -1 }); } },
    finish(u, p, e) {
      if (p >= 0) lower(p, low.get(u));
      // the tree edge down to u closes its block when no edge above it is in the same one
      const closes = p >= 0 && low.get(u) >= disc.get(p);
      if (closes) closed.push(name[e]);
      events.push({ event: 'finish', vertex: u, other: p, low: low.get(u), block: closes ? closed.length - 1 : -1 });
    },
  });
  const block = name.map((b) => (b < 0 ? -1 : closed.indexOf(b)));
  const points = cut.flatMap((c, v) => (c ? [v] : []));
  const wide = new Set(name.filter((b, e) => b >= 0 && name.indexOf(b) !== e));
  const on_cycle = points.filter((v) => input.edges.some((x, e) => wide.has(name[e]) && (x[0] === v || x[1] === v))).length;
  return { cut, points, count: points.length, block, blocks: new Set(name.filter((b) => b >= 0)).size, on_cycle, scans, events };
});

export const PROPERTIES = {
  'cut-iff-deletion-separates': {
    title: 'a vertex is flagged exactly when deleting it leaves more pieces than the graph had',
    check(input, out) {
      const want = cutsByDeletion(input);
      if (out.cut?.length !== want.length) return 'cut does not hold one flag per vertex';
      const bad = want.findIndex((c, v) => out.cut[v] !== c);
      return bad < 0 ? null : `vertex ${bad} is ${want[bad] ? '' : 'not '}a cut vertex, the output says otherwise`;
    },
  },
  'blocks-stay-joined': {
    title: 'two edges share a block exactly when they are chained by edges that meet at a vertex and stay joined without it; a loop has none',
    check(input, out) {
      const want = blocksByDeletion(input);
      if (out.block?.length !== want.length) return 'block does not hold one entry per edge';
      const bad = want.findIndex((b, e) => (b < 0 ? out.block[e] !== -1 : out.block.indexOf(out.block[e]) !== b || out.block[e] < 0));
      return bad < 0 ? null : `edge ${bad} [${input.edges[bad]}] is in block ${out.block[bad]}, whose edges are not the ones that stay joined with it`;
    },
  },
  'blocks-in-order-closed': {
    title: 'the blocks are numbered from 0 in the order the documented search closes them',
    check: (input, out) => fieldError(out, reference(input), ['block']),
  },
  'cut-counts-recount': {
    title: 'the list of cut vertices, their number, the blocks, the cut vertices on a cycle and the edges examined equal an independent count',
    check: (input, out) => fieldError(out, reference(input), ['points', 'count', 'blocks', 'on_cycle', 'scans']),
  },
  'cut-trace-replays': {
    title: 'the events are the documented search step by step, each with the low point known at that moment and each block where it closes',
    check: (input, out) => traceError(out.events, reference(input).events),
  },
};

export const ORACLES = {
  'cuts-by-deletion': {
    ...graphOracle({
      title: 'each vertex deleted in turn and the pieces flooded for, the blocks chained from edges that stay joined, and the documented search walked again by recursion',
      properties: PROPERTIES,
      validator: VALIDATORS['cut-vertex-graph'],
      reference,
      decides: ['points', 'block', 'blocks'],
      contradict: (c) => ({ ...c, expect: { ...c.expect, blocks: (c.expect?.blocks ?? 0) + 1 } }),
    }),
  },
};

export const ADAPTERS = {
  'cut-events': eventAdapter('one event of the search per frame: a vertex entered, a back edge met, or a vertex finished with its low point and the block it closes', EVENTS),
};
