// Proof-carrying MCP answers (ADR 0026, rule project.mcp-answers-certified): for a tool whose
// problem has a certificate, every answer is checked by it, whatever produced the answer. Each
// checker is short enough to read and sound by a theorem; mutants (corrupted answers) prove the
// code of each checker rejects lies. Nothing here imports algoglyph: the checkers judge the
// native server's own `tools/call` text from the outside.
//
// The generators are seeded (mulberry32) and portable: a shuffle is Fisher-Yates, never
// `sort(() => r() - 0.5)`, whose order differs between Node's V8 and Chromium's (132 of 500
// graphs differed on 2026-12-09, knowledge note random-comparator-shuffle-is-not-portable).
//
// This module imports nothing, so a browser page can load it as it is: the landing's labs and the
// algorithm contract judge answers with these same checkers. scripts/lib/mcp-certificates.mjs is
// the Node entry: it reads public/capabilities.json and adds the derived sorting decisions.

/** mulberry32: a seeded PRNG, so every input is reproducible from its seed. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates: the same permutation in every JavaScript engine for the same seed. */
export function shuffle(xs, r) {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// ---------------------------------------------------------------- shortest paths -------------

export function vertices(edges) {
  const seen = new Set();
  for (const e of edges) { seen.add(e.from); seen.add(e.to); }
  return [...seen];
}

/** Bellman-Ford distances: a different algorithm from Dijkstra; Infinity where unreachable. */
export function bellmanFord(edges, start) {
  const d = new Map(vertices(edges).map((v) => [v, Infinity]));
  d.set(start, 0);
  for (let round = 0; round < d.size; round++) {
    let changed = false;
    for (const e of edges) if (d.get(e.from) + e.cost < d.get(e.to)) { d.set(e.to, d.get(e.from) + e.cost); changed = true; }
    if (!changed) break;
  }
  return d;
}

/**
 * Lemma (LP duality): potentials d with d(s) = 0 and d(v) <= d(u) + w(u, v) on every edge with
 * d(u) finite make d(t) a lower bound on every s-t path. A path of cost d(t) is therefore optimal,
 * and d(t) = Infinity proves that no path exists. Answer shape: algoglyph.graph.dijkstra's result.
 */
export function certifyShortestPath(req, a) {
  const edges = req.input.graph.edges, s = req.params.start, t = req.params.target, reasons = [];
  const d = bellmanFord(edges, s);
  if (d.get(s) !== 0) reasons.push('certificate: d(start) != 0');
  if (edges.some((e) => d.get(e.from) !== Infinity && d.get(e.to) > d.get(e.from) + e.cost)) reasons.push('certificate: an edge violates d(v) <= d(u) + w');
  const lb = d.get(t);
  if (a.status === 'no_path') {
    if (lb !== Infinity) reasons.push(`claimed no_path, but ${t} is reachable at ${lb}`);
    if (a.cost !== null || a.path.length) reasons.push('no_path with a cost or a path');
    return { ok: !reasons.length, reasons };
  }
  const p = a.path;
  if (p[0] !== s || p[p.length - 1] !== t) reasons.push(`path runs ${p[0]} → ${p[p.length - 1]}, not ${s} → ${t}`);
  let sum = 0;
  for (let i = 0; i + 1 < p.length; i++) {
    const ws = edges.filter((e) => e.from === p[i] && e.to === p[i + 1]).map((e) => e.cost);
    if (!ws.length) { reasons.push(`no edge ${p[i]} → ${p[i + 1]}`); sum = NaN; break; }
    sum += Math.min(...ws);
  }
  if (sum !== a.cost) reasons.push(`path sums to ${sum}, answer says ${a.cost}`);
  if (lb !== a.cost) reasons.push(`cost ${a.cost} is not the lower bound ${lb}`);
  return { ok: !reasons.length, reasons };
}

/**
 * The documented strategy, re-implemented to predict the counters exactly: a binary heap with lazy
 * deletion, adjacency in input order, a push only on strict improvement, ties in insertion order,
 * stop when the target is popped.
 */
export function predictDijkstra(req) {
  const edges = req.input.graph.edges, s = req.params.start, t = req.params.target;
  const adj = new Map(vertices(edges).map((v) => [v, []]));
  for (const e of edges) adj.get(e.from).push(e);
  const dist = new Map([[s, 0]]), done = new Set(), heap = [];
  const less = (x, y) => x[0] < y[0] || (x[0] === y[0] && x[1] < y[1]);
  const push = (x) => { heap.push(x); for (let i = heap.length - 1; i > 0;) { const p = (i - 1) >> 1; if (!less(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && less(heap[l], heap[m])) m = l; if (r < heap.length && less(heap[r], heap[m])) m = r; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; }
    }
    return top;
  };
  let seq = 0, pushed = 1, expansions = 0, stale = 0;
  push([0, seq++, s]);
  while (heap.length) {
    const [d, , u] = pop();
    if (done.has(u) || d > dist.get(u)) { stale++; continue; }
    done.add(u); expansions++;
    if (u === t) break;
    for (const e of adj.get(u)) if (!dist.has(e.to) || d + e.cost < dist.get(e.to)) { dist.set(e.to, d + e.cost); push([d + e.cost, seq++, e.to]); pushed++; }
  }
  return { expansions, pushed, stale_skipped: stale };
}

/** A weighted digraph with self-loops, parallel and zero-cost edges; costs k/4 keep sums exact. */
export function randomShortestPath(seed) {
  const r = rng(seed), n = 2 + Math.floor(r() * 30), m = 1 + Math.floor(r() * n * 4);
  const names = Array.from({ length: n }, (_, i) => (r() < 0.1 ? `uzel-${i}-č` : `v${i}`));
  const quarter = r() < 0.5, edges = [];
  for (let i = 0; i < m; i++) {
    const k = Math.floor(r() * 21);
    edges.push({ from: names[Math.floor(r() * n)], to: names[Math.floor(r() * n)], cost: quarter ? k / 4 : k });
  }
  const vs = vertices(edges);
  return { input: { kind: 'graph', graph: { edges } }, params: { start: vs[Math.floor(r() * vs.length)], target: vs[Math.floor(r() * vs.length)] } };
}

// ---------------------------------------------------------------- topological sort -----------

/** Two-sided: an order in which every edge points forward proves acyclic; a cycle of real edges proves not. */
export function certifyTopologicalSort(req, a) {
  const n = req.vertices, has = new Set(req.edges.map(([u, v]) => `${u},${v}`)), reasons = [];
  if (a.acyclic) {
    if (a.order.length !== n || new Set(a.order).size !== n || a.order.some((v) => !(v >= 0 && v < n))) reasons.push('order is not a permutation of the vertices');
    a.order.forEach((v, i) => { if (a.place[v] !== i) reasons.push(`place[${v}] = ${a.place[v]}, order puts it at ${i}`); });
    const pos = new Map(a.order.map((v, i) => [v, i]));
    const back = req.edges.filter(([u, v]) => !(pos.get(u) < pos.get(v)));
    if (back.length) reasons.push(`${back.length} edge(s) point backward, e.g. ${back[0].join(' → ')}`);
  } else {
    if (!a.cycle.length) reasons.push('cyclic, but no cycle given');
    a.cycle.forEach((u, i) => { const v = a.cycle[(i + 1) % a.cycle.length]; if (!has.has(`${u},${v}`)) reasons.push(`no edge ${u} → ${v}`); });
  }
  return { ok: !reasons.length, reasons: [...new Set(reasons)].slice(0, 5) };
}

/** The documented strategy: DFS from 0..n-1, adjacency in input order; reverse postorder or the stack's cycle. */
export function predictTopologicalSort(req) {
  const adj = Array.from({ length: req.vertices }, () => []);
  for (const [u, v] of req.edges) adj[u].push(v);
  const state = new Array(req.vertices).fill(0), post = [], stack = [];
  let cycle = null;
  const visit = (u) => {
    state[u] = 1; stack.push(u);
    for (const v of adj[u]) {
      if (cycle) return;
      if (state[v] === 1) { cycle = stack.slice(stack.indexOf(v)); return; }
      if (state[v] === 0) visit(v);
    }
    if (cycle) return;
    state[u] = 2; stack.pop(); post.push(u);
  };
  for (let v = 0; v < req.vertices && !cycle; v++) if (state[v] === 0) visit(v);
  return cycle ? { acyclic: false, cycle, order: [] } : { acyclic: true, cycle: [], order: post.reverse() };
}

/** Half DAGs (edges forward in a hidden Fisher-Yates order), half anything. */
export function randomDigraph(seed) {
  const r = rng(seed), n = 1 + Math.floor(r() * 40), m = Math.floor(r() * n * 3);
  const dag = r() < 0.5, rank = new Map(shuffle([...Array(n).keys()], r).map((v, i) => [v, i])), edges = [];
  for (let i = 0; i < m; i++) {
    let u = Math.floor(r() * n), v = Math.floor(r() * n);
    if (dag) { if (u === v) continue; if (rank.get(u) > rank.get(v)) [u, v] = [v, u]; }
    edges.push([u, v]);
  }
  return { edges, vertices: n };
}

// ---------------------------------------------------------------- Euclid's gcd ----------------

/**
 * The trace certifies the gcd: every step a = q·b + r with 0 <= r < b, the steps chain, the last
 * remainder is 0, so the last divisor is gcd(a, b); back-substitution through the same steps gives
 * Bézout x, y with a·x + b·y = g, so every common divisor divides g and g is the greatest.
 */
export function certifyGcd(req, a) {
  const S = a.steps, reasons = [];
  if (!S.length) return { ok: false, reasons: ['no steps'] };
  if (S[0].a !== req.a || S[0].b !== req.b) reasons.push('the first step is not the input');
  S.forEach((s, i) => {
    if (BigInt(s.a) !== BigInt(s.q) * BigInt(s.b) + BigInt(s.r) || !(s.r >= 0 && s.r < s.b)) reasons.push(`step ${i + 1}: ${s.a} ≠ ${s.q}·${s.b} + ${s.r}`);
    if (i && (s.a !== S[i - 1].b || s.b !== S[i - 1].r)) reasons.push(`step ${i + 1} does not follow step ${i}`);
  });
  if (S[S.length - 1].r !== 0) reasons.push('the last remainder is not 0');
  if (a.gcd !== S[S.length - 1].b) reasons.push(`gcd ${a.gcd} is not the last divisor ${S[S.length - 1].b}`);
  if (a.divisions !== S.length) reasons.push('divisions ≠ steps');
  let x = 0n, y = 1n;
  for (let i = S.length - 2; i >= 0; i--) [x, y] = [y, x - BigInt(S[i].q) * y];
  const A = BigInt(req.a), B = BigInt(req.b), G = BigInt(a.gcd);
  if (A * x + B * y !== G) reasons.push(`Bézout fails: ${req.a}·${x} + ${req.b}·${y} ≠ ${a.gcd}`);
  if (G <= 0n || A % G !== 0n || B % G !== 0n) reasons.push(`${a.gcd} does not divide both`);
  return { ok: !reasons.length, reasons, bezout: [x, y] };
}

/** Lamé (1844): at most 5 × the decimal digits of the smaller number divisions, one more when a < b. */
export const lame = (req, a) => a.divisions <= 5 * String(Math.min(req.a, req.b)).length + (req.a < req.b ? 1 : 0);

/** Five families: uniform, small, Fibonacci neighbours (Lamé's worst case), equal, multiples. */
export function randomPair(seed) {
  const r = rng(seed), fam = Math.floor(r() * 5), big = () => 1 + Math.floor(r() * 1e12);
  const fib = [1, 2]; while (fib[fib.length - 1] + fib[fib.length - 2] <= 1e12) fib.push(fib[fib.length - 1] + fib[fib.length - 2]);
  if (fam === 0) return { a: big(), b: big() };
  if (fam === 1) return { a: 1 + Math.floor(r() * 1000), b: 1 + Math.floor(r() * 1000) };
  if (fam === 2) { const i = Math.floor(r() * (fib.length - 1)); return r() < 0.5 ? { a: fib[i + 1], b: fib[i] } : { a: fib[i], b: fib[i + 1] }; }
  if (fam === 3) { const x = big(); return { a: x, b: x }; }
  const x = 1 + Math.floor(r() * 1e6), k = 1 + Math.floor(r() * 1e6);
  return r() < 0.5 ? { a: x * k, b: x } : { a: x, b: x * k };
}

// ---------------------------------------------------------------- the certified tools ---------

/**
 * The one shortest-path request normaliser: the graph tool's shape ({ input: { graph }, params }),
 * from either served shape, that one or a package's flat { edges, start, target }
 * (algoglyph_dijkstra). The shape is chosen once, never read field by field; a request that is
 * neither is refused with the reason.
 */
export function asGraphRequest(req) {
  if (req?.input?.graph) {
    if (!Array.isArray(req.input.graph.edges)) throw new Error('a graph request needs input.graph.edges, a list');
    if (!req.params || typeof req.params !== 'object') throw new Error('a graph request needs params { start, target }');
    return req;
  }
  if (Array.isArray(req?.edges)) return { input: { kind: 'graph', graph: { edges: req.edges } }, params: { start: req.start, target: req.target } };
  throw new Error('not a shortest-path request: neither { input: { graph }, params } nor { edges, start, target }');
}

/** asGraphRequest without the throw: the graph request, or the reason it is not one. */
const graphOrReason = (req) => {
  try { return { req: asGraphRequest(req) }; } catch (e) { return { reason: e instanceof Error ? e.message : String(e) }; }
};

/**
 * Every tool whose answers are certified: its name, a seeded generator, the certificate, the
 * exact prediction of its documented strategy, and the lies each checker must reject.
 */
export const CERTIFIED = {
  algoglyph_graph_dijkstra: {
    gen: randomShortestPath,
    certify: certifyShortestPath,
    predict: (req, a) => { const p = predictDijkstra(req); return p.expansions === a.expansions && p.pushed === a.pushed && p.stale_skipped === a.stale_skipped; },
    mutants: (a, req) => (a.status !== 'found'
      ? { 'fake path': { ...a, status: 'found', cost: 0, path: [req.params.start, req.params.target] } }
      : { 'cost + 1/4': { ...a, cost: a.cost + 0.25 }, 'cost − 1/4': { ...a, cost: a.cost - 0.25 }, 'fake no_path': { ...a, status: 'no_path', cost: null, path: [] },
        ...(a.path.length > 2 ? { 'drop a vertex': { ...a, path: [a.path[0], ...a.path.slice(2)] } } : {}) }),
  },
  algoglyph_dijkstra: {
    gen: (seed) => { const r = randomShortestPath(seed); return { edges: r.input.graph.edges, start: r.params.start, target: r.params.target }; },
    // a malformed request is a failed verdict with the normaliser's reason, never a throw: every
    // caller (the evidence loop, the labs, mcp-proof) reads { ok, reasons } and does not catch
    certify: (req, a) => { const g = graphOrReason(req); return g.reason ? { ok: false, reasons: [g.reason] } : certifyShortestPath(g.req, a); },
    predict: (req, a) => { const g = graphOrReason(req); if (g.reason) return false; const p = predictDijkstra(g.req); return p.expansions === a.expansions && p.pushed === a.pushed && p.stale_skipped === a.stale_skipped; },
    mutants: (a, req) => { const g = graphOrReason(req); return g.reason ? {} : CERTIFIED.algoglyph_graph_dijkstra.mutants(a, g.req); },
  },
  'algoglyph_topological-sort': {
    gen: randomDigraph,
    certify: certifyTopologicalSort,
    predict: (req, a) => { const p = predictTopologicalSort(req); return p.acyclic === a.acyclic && `${p.order}` === `${a.order}` && `${p.cycle}` === `${a.cycle}`; },
    mutants: (a, req) => {
      if (!a.acyclic) {
        const has = new Set(req.edges.map(([u, v]) => `${u},${v}`)), m = { 'claim acyclic': { ...a, acyclic: true, cycle: [], order: [...Array(req.vertices).keys()], place: [...Array(req.vertices).keys()] } };
        for (let u = 0; u < req.vertices && !m['fake cycle']; u++) for (let v = 0; v < req.vertices; v++) if (u !== v && !(has.has(`${u},${v}`) && has.has(`${v},${u}`))) { m['fake cycle'] = { ...a, cycle: [u, v] }; break; }
        return m;
      }
      const m = { 'drop a vertex': { ...a, order: a.order.slice(1) } };
      const e = req.edges.find(([x, y]) => x !== y);
      if (e) {
        const [u, v] = e, place = [...a.place]; [place[u], place[v]] = [place[v], place[u]];
        m['swap an edge’s ends'] = { ...a, order: a.order.map((x) => (x === u ? v : x === v ? u : x)), place };
        m['fake cycle'] = { ...a, acyclic: false, cycle: [v, u], order: [], place: [] };
      }
      return m;
    },
  },
  'algoglyph_euclid-gcd': {
    gen: randomPair,
    certify: certifyGcd,
    predict: (req, a) => { let p = req.a, q = req.b, k = 0; while (q) { [p, q] = [q, p % q]; k++; } return k === a.divisions && lame(req, a); },
    mutants: (a) => {
      const s = a.steps.map((x) => ({ ...x })); s[0].q += 1;
      return { 'gcd + 1': { ...a, gcd: a.gcd + 1 }, 'gcd × 2': { ...a, gcd: a.gcd * 2 }, 'drop the last step': { ...a, steps: a.steps.slice(0, -1), divisions: a.divisions - 1 },
        'wrong quotient': { ...a, steps: s }, ...(a.gcd > 1 ? { 'gcd → 1': { ...a, gcd: 1 } } : {}) };
    },
  },
};

// ---------------------------------------------------------------- every other served tool -----

/**
 * Every served tool not in CERTIFIED, classified, so that no tool is served without a decision
 * (rule project.mcp-answers-certified). `candidate`: its answers have a certificate a short checker
 * can verify; it joins CERTIFIED when its kernel next changes, or sooner. `none`: why its answers
 * cannot be certified. A new tool fails test/mcp-certificates.test.ts until it is in one of the two.
 */
export const UNCERTIFIED = {
  'algoglyph_bellman-ford': { status: 'candidate', certificate: 'distances that satisfy every edge and are attained by the parent tree; a negative cycle given as real edges with negative sum' },
  'algoglyph_floyd-warshall': { status: 'candidate', certificate: 'per source, potentials that satisfy every edge and are attained by a path; a negative cycle given as real edges' },
  'algoglyph_breadth-first-search': { status: 'candidate', certificate: 'a path of unit steps through open cells whose length equals the BFS layer of the goal, layers differing by at most one across every open edge' },
  algoglyph_graph_astar: { status: 'candidate', certificate: 'the same LP-dual potentials as Dijkstra: the path cost equals the lower bound' },
  algoglyph_pathfinding_compare: { status: 'candidate', certificate: 'grid paths checked against a breadth-first search in scripts/mcp-proof.mjs; not yet seeded' },
  'algoglyph_binary-search': { status: 'candidate', certificate: 'an index holding the key, or two neighbours that bracket it in the ascending list' },
  'algoglyph_counting-sort': { status: 'candidate', certificate: 'the output is ascending and a permutation of the input (equal multisets)' },
  algoglyph_heapsort: { status: 'candidate', certificate: 'the output is ascending and a permutation of the input (equal multisets)' },
  'algoglyph_insertion-sort': { status: 'candidate', certificate: 'the output is ascending and a permutation of the input (equal multisets)' },
  algoglyph_quicksort: { status: 'candidate', certificate: 'the output is ascending and a permutation of the input (equal multisets)' },
  'algoglyph_knuth-morris-pratt': { status: 'candidate', certificate: 'every reported position matches, and a direct scan finds no other' },
  'algoglyph_rabin-karp': { status: 'candidate', certificate: 'every reported position matches, and a direct scan finds no other' },
  'algoglyph_sieve-of-eratosthenes': { status: 'candidate', certificate: 'each listed number passes trial division, and each unlisted one up to n carries a factor' },
  'algoglyph_n-queens': { status: 'candidate', certificate: 'a placement in which no two queens share a row, column or diagonal; "none" is not certifiable and is checked by count' },
  'algoglyph_longest-common-subsequence': { status: 'candidate', certificate: 'the subsequence is common to both strings; optimality needs the DP table, which the answer can carry' },
  'algoglyph_bayes-update': { status: 'none', reason: 'a numerical posterior on a grid: checked against closed-form Beta moments in the kernel tests, not by a certificate' },
  'algoglyph_filter_one-euro': { status: 'none', reason: 'a signal filter: its output is defined by the recurrence itself, so a check would re-run it' },
  'algoglyph_graph_import-csv': { status: 'none', reason: 'a parser: its answer is checked by parsing back, which the kernel tests do' },
  algoglyph_maze_generate: { status: 'none', reason: 'a seeded generator: a maze is valid (a spanning tree of the grid) but there is no unique right answer' },
  algoglyph_workflow_search: { status: 'none', reason: 'lists the registry; checked against public/capabilities.json in test/webmcp.test.ts' },
  algoglyph_workflow_interpret: { status: 'none', reason: 'reads a sentence into an intent: language understanding has no certificate' },
  algoglyph_workflow_plan: { status: 'none', reason: 'a plan is re-validated by algoglyph_workflow_run before any node runs' },
  algoglyph_contract: { status: 'none', reason: 'serves the compiled contract.json documents; checked by scripts/contract.mjs and test/contract-gate.test.ts, not by a certificate' },
  algoglyph_sources_list: { status: 'none', reason: 'lists the cited works and their counts, derived from catalogue/sources.yaml and the inventories; checked by npm run catalogue -- sources --check and test/sources.test.ts' },
  algoglyph_sources_get: { status: 'none', reason: 'serves one work’s chapters and the entries they map to, derived from its inventory; checked by npm run catalogue -- sources --check and test/sources.test.ts' },
  algoglyph_workflow_run: { status: 'none', reason: 'runs the plan’s steps; each step’s own answer is what a certificate judges' },
};

// Every served tool whose manifest summary says it sorts integer keys shares the sorting
// certificate. The decision is derived from the manifest (public/capabilities.json), so a new
// sorting tool is classified when it is served, never typed in here.
const SORTING = /^Sort (a list|one row) of (non-negative )?integer keys\b/;
export const SORT_CERTIFICATE = 'the output is ascending and a permutation of the input (equal multisets)';

/** The sorting decisions the manifest's capabilities imply, for tools no hand decision covers. */
export function sortingCandidates(capabilities) {
  const derived = {};
  for (const c of capabilities) {
    const t = c.id.replaceAll('.', '_');
    if (SORTING.test(c.summary) && !CERTIFIED[t] && !UNCERTIFIED[t]) derived[t] = { status: 'candidate', certificate: SORT_CERTIFICATE };
  }
  return derived;
}

/** Findings: a served tool with no decision, a decision for a tool not served, a tool in both. */
export function classify(served) {
  const findings = [], s = new Set(served);
  for (const t of served) if (!CERTIFIED[t] && !UNCERTIFIED[t]) findings.push(`${t}: served, neither certified nor classified`);
  for (const t of [...Object.keys(CERTIFIED), ...Object.keys(UNCERTIFIED)]) if (!s.has(t)) findings.push(`${t}: classified, but not served`);
  for (const t of Object.keys(CERTIFIED)) if (UNCERTIFIED[t]) findings.push(`${t}: both certified and classified`);
  for (const [t, u] of Object.entries(UNCERTIFIED)) {
    if (u.status === 'candidate' && !u.certificate) findings.push(`${t}: a candidate names no certificate`);
    if (u.status === 'none' && !u.reason) findings.push(`${t}: uncertified without a reason`);
    if (!['candidate', 'none'].includes(u.status)) findings.push(`${t}: unknown status ${u.status}`);
  }
  return findings;
}
