// The hamilton-path entries of the contract registries (ADR 0032): the independent judge of
// algorithms/hamilton-path/algorithm.rhai. On graphs of up to 14 vertices the verdict comes from
// counting: Karp's inclusion and exclusion over the walks that avoid a set of vertices, which builds
// no path. The documented search is walked by recursion to judge its moves and its count of steps.
// It never calls the package's check(). Discovered by src/contract/modules.generated.mjs.
import { graphError, incidence, once, same } from './_graph-search.mjs';
import { eventError, judgeWith } from './_judge.mjs';

/** The declared bounds of the package's request (meta().params), the rows its trace keeps, and the largest graph counted. */
const LIMITS = { maxVertices: 36, maxEdges: 700 };
const MAX_STEPS = 2_000_000;
export const MOVES = 500;
export const COUNTED = 14;

/** How many Hamilton paths the graph has, each counted in both directions: walks of n vertices, less those that miss one, and so on. */
export function countPaths({ vertices: n, edges }) {
  const to = Array.from({ length: n }, () => new Set());
  for (const [u, v] of edges) if (u !== v) { to[u].add(v); to[v].add(u); }
  const next = to.map((s) => [...s]);
  let total = 0n;
  for (let kept = 1; kept < 1 << n; kept++) {
    let ending = next.map((_, v) => (kept >> v) & 1), size = 0;
    for (let v = 0; v < n; v++) size += (kept >> v) & 1;
    // at most 14 · 13^13 walks, exact in a double; only the signed sum outgrows it
    for (let i = 1; i < n; i++) ending = next.map((from, v) => ((kept >> v) & 1 ? from.reduce((a, u) => a + ending[u], 0) : 0));
    const walks = BigInt(ending.reduce((a, b) => a + b, 0));
    total += (n - size) % 2 ? -walks : walks;
  }
  return total;
}

/** The documented search by recursion: its answer and its first moves. */
export const searchOf = once(({ vertices: n, edges, prune, max_steps: most }) => {
  const at = incidence({ vertices: n, edges }), on = new Array(n).fill(false), path = [], used = [], moves = [];
  let steps = 0;
  const answer = (status) => ({ status, path: status === 'found' ? [...path] : [], edges: status === 'found' ? [...used] : [], steps, moves });
  const tell = (action, vertex) => { if (moves.length < MOVES) moves.push({ action, vertex, length: path.length }); };
  const degree = at.map((es, v) => es.length + es.filter(([, w]) => w === v).length);
  const leaves = degree.flatMap((d, v) => (d === 1 ? [v] : []));
  if (prune && n > 1 && (leaves.length > 2 || degree.includes(0))) return answer('none');
  const reachesRest = (end) => {
    const met = new Set([end]);
    for (const u of met) for (const [, v] of at[u]) if (!on[v]) met.add(v);
    return met.size === n - path.length + 1;
  };
  const free = (v) => at[v].filter(([, w]) => !on[w]).length;
  // answers the end of the whole search, or null when this vertex was given up
  const visit = (v, action, by) => {
    on[v] = true;
    path.push(v);
    if (action === 'extend') used.push(by);
    tell(action, v);
    const options = prune && !reachesRest(v) ? [] : at[v].filter(([, w]) => !on[w]).map(([e, w]) => [free(w), e, w]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    if (path.length === n) return answer('found');
    for (const [, e, w] of options) {
      if (steps >= most) return answer('stopped');
      steps++;
      const end = visit(w, 'extend', e);
      if (end) return end;
    }
    if (steps >= most) return answer('stopped');
    steps++;
    path.pop();
    used.pop();
    on[v] = false;
    tell('retreat', v);
    return null;
  };
  for (const s of prune && leaves.length ? leaves : at.keys()) {
    const end = visit(s, 'start', -1);
    if (end) return end;
  }
  return answer('none');
});

/** The declared type of a trace row (the informative schema of the trace). */
export const EVENTS = { move: { action: ['start', 'extend', 'retreat'], vertex: 'integer', length: 'integer' } };

/** null for a valid request, else what is wrong with it. */
function requestError(input) {
  if (typeof input?.prune !== 'boolean') return 'prune must be true or false';
  if (!Number.isInteger(input.max_steps) || input.max_steps < 1 || input.max_steps > MAX_STEPS) return `max_steps must be an integer from 1 to ${MAX_STEPS}`;
  return graphError(input, LIMITS);
}

export const VALIDATORS = {
  'graph-and-step-budget': {
    title: '1 to 36 vertices, at most 700 edges between them, the pruning on or off, and 1 to 2,000,000 steps',
    check: (input) => requestError(input),
  },
};

const text = (v) => JSON.stringify(v);

export const PROPERTIES = {
  'path-visits-every-vertex': {
    title: 'a path found passes every vertex once along the edges it names, and any other verdict names none',
    check(input, out) {
      const { path: p, edges: es } = out;
      if (out.status !== 'found') return p.length || es.length ? `the verdict is ${out.status}, yet a path ${text(p)} is given` : null;
      if (!same([...p].sort((a, b) => a - b), Array.from({ length: input.vertices }, (_, v) => v))) return `the path is ${text(p)}, not each of the ${input.vertices} vertices once`;
      if (es.length !== p.length - 1) return `${es.length} edges join ${p.length} vertices`;
      const off = es.findIndex((e, i) => !same([...(input.edges[e] ?? [])].slice(0, 2).sort((a, b) => a - b), [p[i], p[i + 1]].sort((a, b) => a - b)));
      return off < 0 ? null : `edge ${es[off]} does not join ${p[off]} and ${p[off + 1]}`;
    },
  },
  'verdict-by-counting': {
    title: 'none is said only of a graph with no such path, by counting walks on up to 14 vertices, and stopped only when the steps ran out',
    check(input, out) {
      if (out.status === 'stopped') return out.steps === input.max_steps ? null : `stopped after ${out.steps} of ${input.max_steps} steps`;
      if (input.vertices > COUNTED) return out.status === searchOf(input).status ? null : `the verdict is ${out.status}, the replay says ${searchOf(input).status}`;
      const paths = countPaths(input);
      return (out.status === 'found') === paths > 0n ? null : `the verdict is ${out.status}, but the graph has ${paths} such paths counted both ways`;
    },
  },
  'search-replayed': {
    title: 'the verdict, the path, the steps and the first 500 moves are those of the documented search',
    check(input, out) {
      const want = searchOf(input);
      if (out.moves?.length !== want.moves.length) return `${out.moves?.length ?? 'no'} moves are told, the replay makes ${want.moves.length}`;
      const i = want.moves.findIndex((m, k) => Object.entries(m).some(([f, v]) => out.moves[k]?.[f] !== v));
      if (i >= 0) return `move ${i + 1} is ${text(out.moves[i])}, the replay ${text(want.moves[i])}`;
      const [got, ref] = [out, want].map(({ status, path, edges, steps }) => text({ status, path, edges, steps }));
      return got === ref ? null : `the answer is ${got}, the replay ${ref}`;
    },
  },
};

export const expected = (input) => {
  const { status, path } = searchOf(input);
  return { status, exists: input.vertices > COUNTED ? status === 'found' : countPaths(input) > 0n, path };
};

export const ORACLES = {
  'hamilton-path-reference': {
    title: 'the number of paths by inclusion and exclusion, and a recursive walk of the search, written apart from the package',
    judge: judgeWith(PROPERTIES),
    caseError(c) {
      const refused = requestError(c?.input);
      if (refused) return `the case is no valid request: ${refused}`;
      const want = expected(c.input), { status, exists, path } = c.expect ?? {};
      return same([status, exists, path], [want.status, want.exists, want.path]) ? null : `expects ${text(c.expect)}, the reference gives ${text(want)}`;
    },
    matchesCase: (c, out) => (same([out.status, out.path], [c.expect.status, c.expect.path]) ? null : `the answer is ${out.status} ${text(out.path)}, expected ${c.expect.status} ${text(c.expect.path)}`),
    contradict: (c) => ({ ...c, expect: { ...c.expect, exists: !c.expect.exists } }),
  },
};

export const ADAPTERS = {
  'path-moves': {
    title: 'one move of the search per frame: a start, an extension or a retreat, its vertex and the length of the path',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'move', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { move: i + 1, action: s.action, vertex: s.vertex, length: s.length };
      });
    },
  },
};
