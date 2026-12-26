// The judge of the labs' answers (algoglyph.lab.<id>, ADR 0038), written apart from the kernels:
// it imports nothing of algoglyph. A sorting lab's counts are held to what theory says of a named
// sort (an insertion sort shifts once per inversion, a selection sort compares every pair); a
// search lab's are held to a breadth-first and a recursive depth-first search written here; the
// shortest-path lab's to a recursion against the edges, and the strong components to a breadth-first
// search from every vertex.
// scripts/mcp-proof.mjs judges the native server and the page's worker with it.

import { leaders, replay, trees } from '../../src/contract/_union-find.mjs';
import { relabel } from '../../src/contract/quick-find.mjs';

const isWork = (r) => r.measures.comparisons + r.measures.writes + 2 * r.measures.swaps + r.measures.aux_writes;

/** Per key after the first, how many keys before it are greater: an insertion's shifts. */
const greaterBefore = (keys) => keys.map((k, i) => keys.slice(0, i).filter((x) => x > k).length);

/** What theory says of a sort's counts on these keys: entry -> [measure, expected]. */
const THEORY = {
  'insertion-sort': (keys, g) => [
    ['comparisons', g.reduce((s, x, i) => s + x + (x < i ? 1 : 0), 0)],
    ['writes', g.reduce((s, x) => s + x + (x ? 1 : 0), 0)]],
  'selection-sort': (keys) => [['comparisons', (keys.length * (keys.length - 1)) / 2]],
  'bubble-sort': (keys, g) => [['swaps', g.reduce((s, x) => s + x, 0)]],
  'shaker-sort': (keys, g) => [['swaps', g.reduce((s, x) => s + x, 0)]],
  'odd-even-sort': (keys, g) => [['swaps', g.reduce((s, x) => s + x, 0)]],
};

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** The envelope's own promises: a run per entry, and the finished ones ranked by work. */
function envelope(lab, out, bad) {
  if (out.lab !== lab) bad.push(`the answer is of the lab ${out.lab}`);
  const done = out.runs.filter((r) => r.status === 'finished').map((r) => [r.work, r.entry]);
  done.sort((a, b) => a[0] - b[0]);
  if (!same(out.ranking, done.map((d) => d[1]))) bad.push('the ranking is not the finished runs by work');
  for (const r of out.runs) if (r.counts_as_plate === Boolean(r.differs)) bad.push(`${r.entry}: counts_as_plate and differs disagree`);
}

/** What a lab says of its input, field by field: the order of the keys carries nothing. */
function described(input, want, bad) {
  if (Object.keys(want).some((k) => input[k] !== want[k])) bad.push(`the input is described as ${JSON.stringify(input)}`);
}

function sorting(req, out) {
  const bad = [];
  envelope('sorting', out, bad);
  const g = greaterBefore(req.keys);
  if (!same(out.input.sorted, [...req.keys].sort((a, b) => a - b))) bad.push('the sorted keys are not the input in order');
  if (out.input.inversions !== g.reduce((s, x) => s + x, 0)) bad.push(`${out.input.inversions} inversions reported`);
  if (req.entries && !same(out.runs.map((r) => r.entry).sort(), [...req.entries].sort())) bad.push('the runs are not the entries asked for');
  for (const r of out.runs) {
    if (r.status !== 'finished' && r.status !== 'unsupported') bad.push(`${r.entry}: ${r.status}`);
    if (r.work !== isWork(r)) bad.push(`${r.entry}: work ${r.work} is not the sum of its counts`);
    for (const [what, want] of THEORY[r.entry]?.(req.keys, g) ?? []) {
      if (r.measures[what] !== want) bad.push(`${r.entry}: ${r.measures[what]} ${what}, theory says ${want}`);
    }
  }
  return bad;
}

const ORDER = [[1, 0], [0, 1], [-1, 0], [0, -1]];

function search(req, out) {
  const bad = [];
  envelope('graph-search', out, bad);
  const { width, height, walls } = req.grid;
  const wall = new Set(walls.map(String));
  const open = ([x, y]) => x >= 0 && y >= 0 && x < width && y < height && !wall.has(`${x},${y}`);
  const next = ([x, y]) => ORDER.map(([dx, dy]) => [x + dx, y + dy]).filter(open);
  // breadth first: every distance from the start
  const dist = new Map([[String(req.start), 0]]);
  for (const q = [req.start]; q.length;) {
    const c = q.shift();
    for (const n of next(c)) if (!dist.has(String(n))) { dist.set(String(n), dist.get(String(c)) + 1); q.push(n); }
  }
  // depth first, by recursion, in the order the lab states, until the goal is entered
  const entered = new Set();
  const walk = (c) => {
    entered.add(String(c));
    if (String(c) === String(req.goal)) return [c];
    for (const n of next(c)) if (!entered.has(String(n))) { const rest = walk(n); if (rest) return [c, ...rest]; }
    return null;
  };
  const deep = walk(req.start);
  const cells = width * height - wall.size;
  if (!same([out.input.cells, out.input.reachable], [cells, dist.size])) bad.push(`${out.input.cells} cells and ${out.input.reachable} reachable, not ${cells} and ${dist.size}`);
  const goal = dist.get(String(req.goal));
  const [b, d] = ['breadth-first-search', 'depth-first-search'].map((e) => out.runs.find((r) => r.entry === e));
  for (const r of [b, d]) {
    const p = r.measures.path;
    if (r.measures.found !== (goal !== undefined)) bad.push(`${r.entry}: found is ${r.measures.found}`);
    if (goal === undefined) { if (r.work !== dist.size || p.length) bad.push(`${r.entry}: no path, yet ${r.work} cells and ${p.length} on a path`); continue; }
    if (!same([p[0], p.at(-1)], [req.start, req.goal]) || p.length - 1 !== r.measures.path_length) bad.push(`${r.entry}: the path's ends or length are wrong`);
    if (p.some((c, i) => !open(c) || (i && !next(p[i - 1]).some((n) => same(n, c))))) bad.push(`${r.entry}: the path leaves the open cells`);
  }
  if (goal === undefined) return bad;
  if (b.measures.path_length !== goal) bad.push(`breadth-first-search: ${b.measures.path_length} moves, the shortest is ${goal}`);
  // it takes every nearer cell first, and none farther than the goal
  const within = (k) => [...dist.values()].filter((x) => x <= k).length;
  if (b.work <= within(goal - 1) || b.work > within(goal)) bad.push(`breadth-first-search: ${b.work} cells taken`);
  if (!same([d.work, d.measures.path], [entered.size, deep])) bad.push(`depth-first-search: ${d.work} cells entered, the recursive walk enters ${entered.size}`);
  return bad;
}

const RUNS = ['dijkstra', 'bellman-ford', 'dag-shortest-paths', 'floyd-warshall'];

function paths(req, out) {
  const bad = [];
  envelope('shortest-paths', out, bad);
  const { vertices, source, edges } = req;
  // the least cost of a path into each vertex, asked of the vertices before it; the graph has no cycle
  const known = new Map();
  const best = (v) => {
    if (!known.has(v)) known.set(v, Math.min(v === source ? 0 : Infinity, ...edges.filter((e) => e[1] === v).map((e) => best(e[0]) + e[2])));
    return known.get(v);
  };
  const want = Array.from({ length: vertices }, (_, v) => (best(v) === Infinity ? null : best(v)));
  const reached = want.filter((d) => d !== null).length;
  const least = edges.length ? Math.min(...edges.map((e) => e[2])) : null;
  described(out.input, { vertices, edges: edges.length, reached, least_weight: least }, bad);
  if (!same(out.runs.map((r) => r.entry).sort(), [...RUNS].sort())) bad.push('the runs are not the entries of the lab');
  for (const r of out.runs) {
    const barred = r.entry === 'dijkstra' && least < 0;
    if (r.status !== (barred ? 'unsupported' : 'finished')) bad.push(`${r.entry}: ${r.status}`);
    if (!same(r.measures.distances, barred ? [] : want)) bad.push(`${r.entry}: the distances are ${JSON.stringify(r.measures.distances)}, not ${JSON.stringify(want)}`);
    // every vertex but the source is written once at least, and an edge offers one distance at most;
    // the matrix writes every pair, so it is held to the lower bound only
    const most = r.entry === 'floyd-warshall' ? Infinity : r.entry === 'bellman-ford' ? edges.length * vertices : edges.length;
    if (!barred && (r.work < reached - 1 || r.work > most)) bad.push(`${r.entry}: ${r.work} distances written for ${reached} vertices and ${edges.length} edges`);
  }
  return bad;
}

const PASSES = { 'tarjan-scc': 1, 'kosaraju-scc': 2 };

function components(req, out) {
  const bad = [];
  envelope('strong-components', out, bad);
  const met = Array.from({ length: req.vertices }, (_, s) => {
    const seen = new Set([s]);
    for (const u of seen) for (const [a, b] of req.edges) if (a === u) seen.add(b);
    return seen;
  });
  // each vertex with those it reaches and is reached from; every component once, by its least vertex
  const want = met.map((seen, v) => [...seen].filter((w) => met[w].has(v)).sort((a, b) => a - b)).filter((c, v) => c[0] === v);
  described(out.input, { vertices: req.vertices, edges: req.edges.length }, bad);
  if (!same(out.runs.map((r) => r.entry).sort(), Object.keys(PASSES).sort())) bad.push('the runs are not the entries of the lab');
  for (const r of out.runs) {
    const { count, components: got, passes } = r.measures;
    if (!same(got, want) || count !== want.length) bad.push(`${r.entry}: ${count} components ${JSON.stringify(got)}, not ${JSON.stringify(want)}`);
    if (passes !== PASSES[r.entry] || r.work !== passes * req.edges.length) bad.push(`${r.entry}: ${r.work} edges looked at in ${passes} passes over ${req.edges.length}`);
  }
  return bad;
}

const UNION_FINDS = { 'quick-find': relabel, 'quick-union': replay('none'), 'weighted-quick-union': replay('size'), 'union-by-rank': replay('rank'), 'path-compression': replay('size', true) };

function connections(req, out) {
  const bad = [];
  envelope('union-find', out, bad);
  const leader = leaders(req);
  const sets = [...new Set(leader)].map((l) => leader.flatMap((x, v) => (x === l ? [v] : [])));
  described(out.input, { sites: req.sites, pairs: req.pairs.length }, bad);
  if (!same(out.runs.map((r) => r.entry).sort(), Object.keys(UNION_FINDS).sort())) bad.push('the runs are not the entries of the lab');
  for (const r of out.runs) {
    const { components: count, sets: got, deepest, dearest } = r.measures;
    if (!same(got, sets) || count !== sets.length) bad.push(`${r.entry}: ${count} sets ${JSON.stringify(got)}, not ${JSON.stringify(sets)}`);
    const run = UNION_FINDS[r.entry]?.(req);
    if (!run) continue;
    const links = run.parent ? Math.max(...trees(run.parent).map((t) => t.depth)) : null;
    if (deepest !== links) bad.push(`${r.entry}: its deepest site is ${deepest} links down, not ${links}`);
    if (r.work !== run.accesses || dearest !== Math.max(0, ...run.steps.map((s) => s.accesses))) bad.push(`${r.entry}: ${r.work} accesses, ${dearest} for the dearest connection; the replay made ${run.accesses}`);
  }
  return bad;
}

const wall = (gap) => Array.from({ length: 13 }, (_, y) => [10, y]).filter(([, y]) => y !== gap);
const grid = (gap) => ({ grid: { width: 21, height: 13, walls: wall(gap) }, start: [2, 6], goal: [18, 6] });
const WAYS = [[0, 1, 7], [0, 2, 2], [2, 1, 3], [1, 3, 1], [2, 3, 8], [4, 3, 1]];
const RINGS = [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 3], [5, 5]];
const CHAIN = [[0, 1], [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [0, 4]];
const KEYS = [22, 7, 41, 7, 63, 18, 35, 2, 50, 29, 11, 47, 5, 38, 26, 14];

/** Per lab tool: a valid request, the same with one thing changed, one it must refuse, and the judge. */
export const LAB_CASES = {
  algoglyph_lab_sorting: {
    valid: { keys: KEYS }, changed: { keys: [...KEYS].reverse() },
    invalid: { keys: Array(513).fill(1) }, refusal: ['limit_exceeded', 'too_many_keys'], judge: sorting,
  },
  'algoglyph_lab_graph-search': {
    valid: grid(2), changed: grid(12),
    invalid: { grid: { width: 43, height: 7, walls: [] }, start: [0, 0], goal: [1, 0] }, refusal: ['limit_exceeded', 'too_many_cells'], judge: search,
  },
  'algoglyph_lab_shortest-paths': {
    valid: { vertices: 5, source: 0, edges: WAYS }, changed: { vertices: 5, source: 2, edges: WAYS },
    invalid: { vertices: 41, source: 0, edges: [] }, refusal: ['limit_exceeded', 'graph_too_large'], judge: paths,
  },
  'algoglyph_lab_union-find': {
    valid: { sites: 9, pairs: CHAIN }, changed: { sites: 9, pairs: [...CHAIN, [8, 0]] },
    invalid: { sites: 9, pairs: [[0, 9]] }, refusal: ['invalid_input', 'refused_by_algorithm'], judge: connections,
  },
  'algoglyph_lab_strong-components': {
    valid: { vertices: 6, edges: RINGS }, changed: { vertices: 6, edges: [...RINGS, [4, 0]] },
    invalid: { vertices: 6, edges: [[0, 6]] }, refusal: ['invalid_input', 'refused_by_algorithm'], judge: components,
  },
};
