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

// ---------------------------------------------------------------- edits between texts ------

/**
 * The fewest edits from every pair of ends (row i, column j: what is left from there), found from
 * the back and trying a swap at every crosswise pair, near or far.
 */
export function fewestEdits({ a, b, variant }) {
  const x = [...a], y = [...b], d = Array.from({ length: x.length + 1 }, () => new Array(y.length + 1).fill(0));
  for (let i = x.length; i >= 0; i--) {
    for (let j = y.length; j >= 0; j--) {
      if (i === x.length || j === y.length) { d[i][j] = x.length - i + y.length - j; continue; }
      let best = Math.min(d[i + 1][j + 1] + (x[i] === y[j] ? 0 : 1), d[i + 1][j] + 1, d[i][j + 1] + 1);
      const reach = variant === 'restricted' ? 1 : Infinity;
      for (let p = i + 1; p < x.length && p - i <= reach; p++) {
        if (x[p] !== y[j]) continue;
        for (let q = j + 1; q < y.length && q - j <= reach; q++) if (y[q] === x[i]) best = Math.min(best, d[p + 1][q + 1] + (p - i) + (q - j) - 1);
      }
      d[i][j] = best;
    }
  }
  return d;
}

/**
 * The edits rewrite a into b at the claimed cost, so the distance is no larger. No cell of the table
 * lies above a neighbour plus one edit, or above a crosswise place plus its swap, so by the same
 * duality as for shortest paths the corner is no larger than any script's cost. Every cell also
 * equals one of those offers, so by induction each holds the distance of its two prefixes.
 */
export function certifyEdits(req, a) {
  const reasons = [], x = [...req.a], y = [...req.b], t = a.table ?? [];
  let from = '', to = '', cost = 0, swaps = 0;
  for (const [i, s] of (a.steps ?? []).entries()) {
    const u = [...s.from], v = [...s.to], between = u.length + v.length - 4;
    const price = s.op === 'swap' && u.length > 1 && v.length > 1 && u[0] === v.at(-1) && v[0] === u.at(-1) && (!between || req.variant === 'unrestricted') ? 1 + between
      : u.length < 2 && v.length < 2 && s.op === (u.length ? (v.length ? (s.from === s.to ? 'keep' : 'replace') : 'delete') : v.length ? 'insert' : '') ? Number(s.from !== s.to) : NaN;
    if (price !== s.cost) reasons.push(`edit ${i + 1} (${s.op} ${s.from} to ${s.to}) does not cost ${s.cost}`);
    from += s.from; to += s.to; cost += s.cost; swaps += Number(s.op === 'swap');
    if (s.row !== [...from].length || s.column !== [...to].length || s.distance !== cost) reasons.push(`edit ${i + 1} does not end in row ${s.row}, column ${s.column} at ${s.distance}`);
  }
  if (from !== req.a || to !== req.b) reasons.push('the edits do not lead from the first text to the second');
  if (cost !== a.distance) reasons.push(`the edits cost ${cost}, the distance is ${a.distance}`);
  if (swaps !== a.swaps) reasons.push(`the edits hold ${swaps} swaps, not ${a.swaps}`);
  if (a.cells !== x.length * y.length) reasons.push(`${x.length} times ${y.length} cells were worked out, not ${a.cells}`);
  if (t.length !== x.length + 1 || t.some((r) => r.length !== y.length + 1)) reasons.push('the table has not one row and one column per prefix');
  if (t[0]?.[0] !== 0 || t[x.length]?.[y.length] !== a.distance) reasons.push('the table does not run from 0 to the distance');
  const at = (i, j) => t[i]?.[j] ?? NaN, reach = req.variant === 'restricted' ? 1 : Infinity;
  for (let i = 0; i <= x.length; i++) {
    for (let j = 0; j <= y.length; j++) {
      const v = at(i, j);
      const offers = [];
      if (i) offers.push(['a deletion', at(i - 1, j) + 1]);
      if (j) offers.push(['an insertion', at(i, j - 1) + 1]);
      if (i && j) offers.push(['its diagonal', at(i - 1, j - 1) + (x[i - 1] === y[j - 1] ? 0 : 1)]);
      for (let p = i - 1; j && p >= 1 && i - p <= reach; p--) {
        if (x[p - 1] !== y[j - 1]) continue;
        for (let q = j - 1; q >= 1 && j - q <= reach; q--) if (y[q - 1] === x[i - 1]) offers.push(['a swap', at(p - 1, q - 1) + (i - p) + (j - q) - 1]);
      }
      for (const [what, offer] of offers) if (!(v <= offer)) reasons.push(`cell ${i}, ${j} lies above ${what}`);
      if (offers.length && !offers.some(([, offer]) => v === offer)) reasons.push(`cell ${i}, ${j} holds ${v}, which nothing leads to`);
    }
  }
  return { ok: !reasons.length, reasons: reasons.slice(0, 5) };
}

/** Two texts over few letters, so characters stand crosswise often; the second is often the first with slips. */
export function randomEditRequest(seed) {
  const r = rng(seed), letters = 'abcdeř'.slice(0, 2 + Math.floor(r() * 5)), letter = () => letters[Math.floor(r() * letters.length)];
  const a = Array.from({ length: 1 + Math.floor(r() * 14) }, letter), b = r() < 0.3 ? Array.from({ length: 1 + Math.floor(r() * 14) }, letter) : [...a];
  for (let k = Math.floor(r() * 5); k > 0; k--) {
    const i = Math.floor(r() * b.length), kind = Math.floor(r() * 4);
    if (kind === 0) b.splice(i, 0, letter());
    else if (kind === 1 && b.length > 1) b.splice(i, 1);
    else if (kind === 2) b[i] = letter();
    else if (i + 1 < b.length) [b[i], b[i + 1]] = [b[i + 1], b[i]];
  }
  return { a: a.join(''), b: b.join(''), variant: r() < 0.5 ? 'unrestricted' : 'restricted' };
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

// ---------------------------------------------------------------- strong components ----------

/** Who reaches whom along the edges, every vertex itself included: a breadth-first search from every vertex. */
export function mutualClasses({ vertices: n, edges }) {
  const next = Array.from({ length: n }, () => []);
  for (const [u, v] of edges) next[u].push(v);
  return next.map((_, s) => {
    const seen = new Array(n).fill(false), queue = [s];
    seen[s] = true;
    for (const u of queue) for (const v of next[u]) if (!seen[v]) { seen[v] = true; queue.push(v); }
    return seen;
  });
}

/** The components are the classes of mutual reachability, each listed once in increasing order, and the cyclic ones are those that hold a cycle. */
export function certifyStrongComponents(req, a) {
  const n = req.vertices, reach = mutualClasses(req), reasons = [], of = a.component ?? [], lists = a.components ?? [];
  if (of.length !== n) reasons.push(`component holds ${of.length} entries, not ${n}`);
  for (let u = 0; u < n && !reasons.length; u++) {
    for (let v = u + 1; v < n; v++) {
      const mutual = reach[u][v] && reach[v][u];
      if (mutual !== (of[u] === of[v])) { reasons.push(`${u} and ${v} ${mutual ? 'reach each other, yet their components differ' : 'share a component, yet one does not reach the other'}`); break; }
    }
  }
  const want = lists.map((_, c) => [...of.keys()].filter((v) => of[v] === c));
  if (JSON.stringify(want) !== JSON.stringify(lists) || want.some((l) => !l.length) || want.flat().length !== n) reasons.push('components does not list the vertices of each component once, in increasing order');
  if (a.count !== lists.length) reasons.push(`count = ${a.count}, components lists ${lists.length}`);
  const largest = Math.max(...want.map((l) => l.length));
  if (a.largest !== largest) reasons.push(`largest = ${a.largest}, the largest component has ${largest}`);
  // a vertex is on a cycle when an edge leaves it for a vertex that reaches it back
  const holds = new Set(req.edges.filter(([u, v]) => reach[v][u]).map(([u]) => of[u]));
  const cyclic = [...lists.keys()].filter((c) => holds.has(c));
  if (`${a.cyclic}` !== `${cyclic}`) reasons.push(`cyclic is [${a.cyclic}], a cycle runs in [${cyclic}]`);
  return { ok: !reasons.length, reasons: reasons.slice(0, 5) };
}

/** The numbers of the documented search, from its finishing order: Kosaraju's second pass, another method, taken in the order the roots finish. */
export function predictStrongComponents(req) {
  const out = Array.from({ length: req.vertices }, () => []), reach = mutualClasses(req), done = [], seen = new Set();
  for (const [u, v] of req.edges) out[u].push(v);
  const visit = (u) => { seen.add(u); for (const v of out[u]) if (!seen.has(v)) visit(v); done.push(u); };
  for (let v = 0; v < req.vertices; v++) if (!seen.has(v)) visit(v);
  // a component is taken off when its root finishes, the last of its vertices to finish
  const last = new Map(done.map((v, i) => [Math.min(...reach[v].keys().filter((w) => reach[v][w] && reach[w][v])), i]));
  const order = [...last].sort(([, a], [, b]) => a - b).map(([v]) => v);
  return Array.from({ length: req.vertices }, (_, v) => order.findIndex((r) => reach[v][r] && reach[r][v]));
}

// ---------------------------------------------------------------- parallel waves -------------

/** The longest chain of edges that ends at each vertex, by relaxing every edge until nothing grows (Bellman and Ford); −1 where it never stops, on a cycle or behind one. */
export function longestChains({ vertices: n, edges }) {
  const d = new Array(n).fill(0);
  // a chain of n edges repeats a vertex, so whatever reaches n is fed by a cycle; it is held at n
  for (let grew = true; grew;) {
    grew = false;
    for (const [u, v] of edges) { const to = Math.min(n, d[u] + 1); if (to > d[v]) { d[v] = to; grew = true; } }
  }
  return d.map((x) => (x >= n ? -1 : x));
}

/** Each vertex's wave is its longest chain; the lists, the counts and the vertices left say the same; the cycle is made of the graph's own edges. */
export function certifyWaves(req, a) {
  const n = req.vertices, want = longestChains(req), reasons = [], ids = [...want.keys()];
  if (`${a.wave}` !== `${want}`) {
    const v = ids.find((i) => a.wave?.[i] !== want[i]);
    reasons.push(v === undefined ? `wave holds ${a.wave?.length} entries, not ${n}` : `vertex ${v} is in wave ${a.wave?.[v]}, the longest chain that ends at it has ${want[v]} edges`);
  }
  const waves = Array.from({ length: Math.max(...want) + 1 }, (_, w) => ids.filter((v) => want[v] === w)), left = ids.filter((v) => want[v] < 0);
  if (JSON.stringify(a.waves) !== JSON.stringify(waves)) reasons.push('waves does not list the vertices of each wave once, in increasing order');
  if (`${a.left}` !== `${left}`) reasons.push(`left is [${a.left}], a cycle holds back [${left}]`);
  const counts = { count: waves.length, widest: Math.max(0, ...waves.map((w) => w.length)), removed: n - left.length, acyclic: !left.length };
  for (const [k, v] of Object.entries(counts)) if (a[k] !== v) reasons.push(`${k} = ${a[k]}, not ${v}`);
  const c = a.cycle ?? [], has = new Set(req.edges.map(([u, v]) => `${u},${v}`));
  if (!c.length !== !left.length) reasons.push(left.length ? 'no cycle is named' : 'a cycle is named on a graph without one');
  if (new Set(c).size !== c.length || !c.every((v, i) => has.has(`${v},${c[(i + 1) % c.length]}`))) reasons.push(`cycle [${c}] is not a cycle of the graph's edges`);
  return { ok: !reasons.length, reasons: reasons.slice(0, 5) };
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

// ---------------------------------------------------------------- dominator tree -------------

/** The vertices the root reaches once `gone` is taken out (-1: nothing taken out), by a plain search. */
export function reachAvoiding(req, gone) {
  const adj = Array.from({ length: req.vertices }, () => []);
  for (const [u, v] of req.edges) adj[u].push(v);
  const seen = new Array(req.vertices).fill(false);
  if (req.root === gone) return seen;
  seen[req.root] = true;
  for (const todo = [req.root]; todo.length;) for (const v of adj[todo.pop()]) if (v !== gone && !seen[v]) { seen[v] = true; todo.push(v); }
  return seen;
}

/**
 * Dominance by its definition: d dominates w when the root no longer reaches w with d taken out.
 * The strict dominators of a vertex form a chain, so its immediate dominator is the one that has
 * the most strict dominators itself. -1 for the root and for a vertex the root does not reach.
 */
export function dominatorsByRemoval(req) {
  const n = req.vertices, all = reachAvoiding(req, -1), without = Array.from({ length: n }, (_, d) => reachAvoiding(req, d));
  const strict = Array.from({ length: n }, (_, w) => (all[w] && w !== req.root
    ? [...Array(n).keys()].filter((d) => d !== w && !without[d][w]) : []));
  const idom = strict.map((ds) => (ds.length ? ds.reduce((a, b) => (strict[b].length > strict[a].length ? b : a)) : -1));
  return { reach: all, strict, idom };
}

/** One-sided: each idom is the dominator found by taking vertices out, and the reached count agrees. */
export function certifyDominatorTree(req, a) {
  const truth = dominatorsByRemoval(req), reasons = [];
  if (!Array.isArray(a.idom) || a.idom.length !== req.vertices) return { ok: false, reasons: [`idom holds ${a.idom?.length} entries, the graph ${req.vertices} vertices`] };
  truth.idom.forEach((d, w) => { if (a.idom[w] !== d) reasons.push(`idom[${w}] = ${a.idom[w]}, ${d < 0 ? 'which has none' : `taking vertices out finds ${d}`}`); });
  const reached = truth.reach.filter(Boolean).length;
  if (a.reachable !== reached) reasons.push(`reachable = ${a.reachable}, the root reaches ${reached}`);
  return { ok: !reasons.length, reasons: [...new Set(reasons)].slice(0, 5) };
}

/** The documented search: from the root, each vertex's edges in input order, numbered on entry. */
export function predictDominatorSearch(req) {
  const n = req.vertices, adj = Array.from({ length: n }, () => []);
  for (const [u, v] of req.edges) adj[u].push(v);
  const number = new Array(n).fill(-1), parent = new Array(n).fill(-1), order = [req.root], next = new Array(n).fill(0);
  number[req.root] = 0;
  let examined = 0;
  for (const path = [req.root]; path.length;) {
    const u = path.at(-1);
    if (next[u] === adj[u].length) { path.pop(); continue; }
    const w = adj[u][next[u]++];
    examined++;
    if (number[w] < 0) { number[w] = order.length; parent[w] = u; order.push(w); path.push(w); }
  }
  return { order, number, parent, examined };
}

/** Flowgraphs from a root: a spine so most vertices are reached, extra edges anywhere, some vertices left out. */
export function randomFlowgraph(seed) {
  const r = rng(seed), n = 1 + Math.floor(r() * 40), perm = shuffle([...Array(n).keys()], r), edges = [];
  // perm[0] is the root; the first `reached` vertices of perm hang from an earlier one
  const reached = Math.max(1, Math.round(n * (0.6 + 0.4 * r())));
  for (let i = 1; i < reached; i++) edges.push([perm[Math.floor(r() * i)], perm[i]]);
  const extra = Math.floor(r() * n * 2);
  for (let i = 0; i < extra; i++) edges.push([Math.floor(r() * n), Math.floor(r() * n)]);
  return { vertices: n, root: perm[0], edges: shuffle(edges, r) };
}

// ---------------------------------------------------------------- distances by links ---------

/** Fewest links from the source by relaxation: every link lowers its end until none can. -1 where none lead. */
export function hopsByRelaxation(req) {
  const d = req.links.map((_, v) => (v === req.source ? 0 : Infinity));
  for (let moved = true; moved;) {
    moved = false;
    req.links.forEach((to, u) => { for (const v of to) if (d[u] + 1 < d[v]) { d[v] = d[u] + 1; moved = true; } });
  }
  return d.map((x) => (x === Infinity ? -1 : x));
}

/** One-sided: the distances relaxation gives, and a parent one link nearer for each vertex reached. */
export function certifyDirectionBfs(req, a) {
  const d = hopsByRelaxation(req), reasons = [];
  d.forEach((x, v) => {
    const p = a.parent?.[v];
    if (a.distance?.[v] !== x) reasons.push(`distance[${v}] is ${a.distance?.[v]}, relaxation gives ${x}`);
    if (x <= 0 ? p !== -1 : !(req.links[p]?.includes(v) && d[p] === x - 1)) reasons.push(`parent[${v}] is ${p}, not a vertex one link nearer that links to it`);
  });
  if (a.distance?.length !== d.length || a.parent?.length !== d.length) reasons.push('distance and parent hold one entry per vertex');
  const reached = d.filter((x) => x >= 0).length;
  if (a.reachable !== reached) reasons.push(`reachable is ${a.reachable}, ${reached} vertices are reached`);
  return { ok: !reasons.length, reasons: reasons.slice(0, 5) };
}

/**
 * The documented run, read off the distances and never searched: each level's side from the rule of
 * Beamer, Asanović and Patterson, its cost, and the vertices it reaches in the order it meets them.
 */
export function predictDirectionBfs(req) {
  const { links, source, alpha, beta } = req, n = links.length, d = hopsByRelaxation(req);
  const into = links.map(() => []);
  links.forEach((to, u) => to.forEach((v) => into[v].push(u)));
  const sum = (vs, lists) => vs.reduce((s, v) => s + lists[v].length, 0);
  const ring = (k) => d.flatMap((x, v) => (x === k ? [v] : []));
  const farthest = Math.max(...d), parent = d.map(() => -1), levels = [];
  const events = [{ event: 'reach', vertex: source, distance: 0, parent: -1 }];
  let frontier = [source], down = true;
  for (let k = 0; k <= farthest; k++) {
    const size = frontier.length, before = k ? ring(k - 1).length : 0;
    const unseen = d.flatMap((x, v) => (x < 0 || x > k ? [v] : []));
    if (k > 0) down = down ? !(size > before && sum(frontier, links) * alpha > sum(unseen, into)) : size < before && size * beta < n;
    let found, examined;
    if (down) {
      found = [];
      for (const u of frontier) for (const v of links[u]) if (d[v] === k + 1 && parent[v] < 0) { parent[v] = u; found.push(v); }
      examined = sum(frontier, links);
    } else {
      found = ring(k + 1);
      for (const v of found) parent[v] = into[v].find((u) => d[u] === k);
      // a vertex found stops at its first link from the frontier; any other looks at every link into it
      examined = unseen.reduce((s, v) => s + (d[v] === k + 1 ? into[v].findIndex((u) => d[u] === k) + 1 : into[v].length), 0);
    }
    for (const v of found) events.push({ event: 'reach', vertex: v, distance: k + 1, parent: parent[v] });
    const level = { level: k, direction: down ? 'down' : 'up', frontier: size, examined, found: found.length };
    levels.push(level);
    events.push({ event: 'level', ...level });
    frontier = found;
  }
  const reached = d.flatMap((x, v) => (x >= 0 ? [v] : []));
  return {
    distance: d, parent, events, levels, farthest, reachable: reached.length, plain: sum(reached, links),
    examined: levels.reduce((s, l) => s + l.examined, 0), ups: levels.filter((l) => l.direction === 'up').length,
  };
}

/** Link graphs from a source: a few hubs most vertices link to, links anywhere, some vertices left out; varied alpha and beta. */
export function randomLinkGraph(seed) {
  const r = rng(seed), n = 1 + Math.floor(r() * 60), pick = (k) => Math.floor(r() * k), hubs = 1 + pick(Math.min(n, 4));
  const links = Array.from({ length: n }, () => []);
  const dense = r() < 0.5;
  for (let u = 0; u < n; u++) {
    if (dense && r() < 0.8) for (let h = 0; h < hubs; h++) links[u].push(h);
    for (let k = pick(4); k > 0; k--) links[u].push(pick(n));
  }
  return { links, source: pick(n), alpha: [0, 1, 2, 14, 1000][pick(5)], beta: [1, 3, 24, 1000][pick(4)] };
}

// ---------------------------------------------------------------- paths by labels ------------

/**
 * One-sided, local: on an acyclic answer `order` starts at the source, lists distinct vertices and
 * every edge out of a listed vertex points forward to a listed one; each vertex's list is what its
 * incoming edges bring (the source also its empty path), in exact BigInt arithmetic capped at
 * 2^53 − 1, which on an acyclic graph has one solution; unlisted vertices have nothing. A cycle
 * answer must be edges of the graph, reached from the source.
 */
export function certifyPathLabels(req, a) {
  const CAP = BigInt(Number.MAX_SAFE_INTEGER), n = req.vertices, reasons = [];
  if (!Array.isArray(a.paths) || a.paths.length !== n) return { ok: false, reasons: [`paths holds ${a.paths?.length} lists, the graph ${n} vertices`] };
  if (!a.acyclic) {
    const c = a.cycle ?? [];
    if (!c.length) return { ok: false, reasons: ['acyclic is false and no cycle is named'] };
    c.forEach((v, i) => { if (!req.edges.some(([x, y]) => x === v && y === c[(i + 1) % c.length])) reasons.push(`no edge leads from ${v} to ${c[(i + 1) % c.length]}`); });
    const seen = new Array(n).fill(false); seen[req.source] = true;
    for (const todo = [req.source]; todo.length;) { const u = todo.pop(); for (const [x, y] of req.edges) if (x === u && !seen[y]) { seen[y] = true; todo.push(y); } }
    if (!seen[c[0]]) reasons.push(`the cycle starts at ${c[0]}, which the source does not reach`);
    return { ok: !reasons.length, reasons: reasons.slice(0, 5) };
  }
  const pos = new Array(n).fill(-1);
  (a.order ?? []).forEach((v, i) => { if (pos[v] !== -1) reasons.push(`order lists ${v} twice`); pos[v] = i; });
  if (a.order?.[0] !== req.source) reasons.push(`order starts at ${a.order?.[0]}, not at the source ${req.source}`);
  const want = Array.from({ length: n }, () => new Map());
  want[req.source].set(0, 1n);
  for (const [u, v, l] of req.edges) {
    if (pos[u] < 0) continue;
    if (pos[v] <= pos[u]) { reasons.push(`the edge ${u} → ${v} does not point forward in order`); continue; }
    for (const [f, c] of a.paths[u] ?? []) { const g = f | l; const s = (want[v].get(g) ?? 0n) + BigInt(c); want[v].set(g, s > CAP ? CAP : s); }
  }
  for (let v = 0; v < n; v++) {
    const got = JSON.stringify(a.paths[v]);
    const exp = pos[v] < 0 ? '[]' : JSON.stringify([...want[v]].sort((x, y) => x[0] - y[0]).map(([f, c]) => [f, Number(c)]));
    if (got !== exp) reasons.push(`paths[${v}] is ${got}; its incoming edges bring ${exp}`);
  }
  return { ok: !reasons.length, reasons: [...new Set(reasons)].slice(0, 5) };
}

/** The documented search: from the source, each vertex's edges in input order; reverse finishing order, or the first cycle. */
export function predictPathSearch(req) {
  const n = req.vertices, out = Array.from({ length: n }, () => []);
  for (const [u, v] of req.edges) out[u].push(v);
  const state = new Array(n).fill(0), finished = [], next = new Array(n).fill(0);
  let examined = 0, cycle = [];
  state[req.source] = 1;
  for (const path = [req.source]; path.length && !cycle.length;) {
    const u = path.at(-1);
    if (next[u] === out[u].length) { path.pop(); state[u] = 2; finished.push(u); continue; }
    const w = out[u][next[u]++];
    examined++;
    if (state[w] === 0) { state[w] = 1; path.push(w); } else if (state[w] === 1) cycle = path.slice(path.indexOf(w));
  }
  return { order: cycle.length ? [] : finished.reverse(), cycle, examined };
}

/** Labelled graphs from a source: forward edges over a shuffled order (acyclic), one in eight with a back edge. */
export function randomLabelledGraph(seed) {
  const r = rng(seed), n = 1 + Math.floor(r() * 30), perm = shuffle([...Array(n).keys()], r), edges = [];
  const m = Math.floor(r() * n * 2.5);
  for (let i = 0; i < m; i++) {
    const [a, b] = [Math.floor(r() * n), Math.floor(r() * n)];
    if (a !== b) edges.push([perm[Math.min(a, b)], perm[Math.max(a, b)], r() < 0.3 ? 1 << Math.floor(r() * 4) : 0]);
  }
  if (n > 1 && r() < 0.125) edges.push([perm[n - 1], perm[0], 0]);
  return { vertices: n, source: perm[Math.floor(r() * Math.min(n, 3))], edges: shuffle(edges, r) };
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

// ---------------------------------------------------------------- dynamic time warping -------

/** Whether (i, j) lies in the Sakoe–Chiba band of radius r of an M × N matrix (the package's definition). */
export const inDtwBand = (i, j, M, N, r) => Math.abs(i - (j * (M - 1)) / (N - 1)) <= r;

/**
 * The least cost of a warping path to every cell, relaxed along anti-diagonals (i + j = s), an
 * order the package does not use; Infinity where the band leaves no path.
 */
export function dtwPotentials(a, b, r) {
  const M = a.length, N = b.length, pot = new Float64Array(M * N).fill(Infinity);
  for (let s = 0; s <= M + N - 2; s++) {
    for (let i = Math.max(0, s - N + 1); i <= Math.min(M - 1, s); i++) {
      const j = s - i;
      if (!inDtwBand(i, j, M, N, r)) continue;
      const c = Math.abs(a[i] - b[j]);
      if (!i && !j) { pot[0] = c; continue; }
      const best = Math.min(i ? pot[(i - 1) * N + j] : Infinity, j ? pot[i * N + j - 1] : Infinity, i && j ? pot[(i - 1) * N + j - 1] : Infinity);
      if (best < Infinity) pot[i * N + j] = c + best;
    }
  }
  return pot;
}

/**
 * Lemma (LP duality on a DAG): potentials p with p(0, 0) = c(0, 0) and p(v) <= p(u) + c(v) on
 * every step u → v inside the band bound every warping path to v from below. The least costs
 * computed above are such potentials, so a warping path whose costs add up to p(M − 1, N − 1) is
 * optimal. The path is checked step by step: it starts at the first pair, ends at the last, each
 * step moves one frame forward in a, b or both, every pair lies in the band, and each row's cost
 * and running total re-add from the series. Answer shape: algoglyph.dynamic-time-warping.
 */
export function certifyDtw(req, ans) {
  const { a, b, band } = req, M = a.length, N = b.length, p = ans.path, reasons = [];
  if (!Array.isArray(p) || !p.length) return { ok: false, reasons: ['no path'] };
  if (p[0].i !== 0 || p[0].j !== 0) reasons.push(`the path starts at (${p[0].i}, ${p[0].j}), not (0, 0)`);
  if (p.at(-1).i !== M - 1 || p.at(-1).j !== N - 1) reasons.push(`the path ends at (${p.at(-1).i}, ${p.at(-1).j}), not (${M - 1}, ${N - 1})`);
  let total = 0;
  p.forEach((s, k) => {
    if (!(Number.isInteger(s.i) && Number.isInteger(s.j) && s.i >= 0 && s.i < M && s.j >= 0 && s.j < N)) { reasons.push(`pair ${k + 1} is outside the matrix`); return; }
    if (!inDtwBand(s.i, s.j, M, N, band)) reasons.push(`pair ${k + 1} (${s.i}, ${s.j}) is outside the band`);
    if (k) { const di = s.i - p[k - 1].i, dj = s.j - p[k - 1].j; if (!(di >= 0 && dj >= 0 && di <= 1 && dj <= 1 && di + dj > 0)) reasons.push(`step ${k} moves by (${di}, ${dj})`); }
    const c = Math.abs(a[s.i] - b[s.j]);
    total += c;
    if (s.cost !== c || s.total !== total) reasons.push(`pair ${k + 1}: cost ${s.cost} and total ${s.total}, the series give ${c} and ${total}`);
  });
  if (ans.distance !== total) reasons.push(`distance ${ans.distance}, the path adds up to ${total}`);
  if (ans.steps !== p.length || ans.per_step !== ans.distance / p.length) reasons.push('steps or per_step do not follow from the path');
  const lb = dtwPotentials(a, b, band)[M * N - 1];
  if (ans.distance !== lb) reasons.push(`distance ${ans.distance} is not the lower bound ${lb}`);
  return { ok: !reasons.length, reasons: [...new Set(reasons)].slice(0, 5) };
}

/** The documented strategy: the cells of the band, and the traceback that prefers the diagonal, then a step in a, then in b. */
export function predictDtw(req) {
  const { a, b, band } = req, M = a.length, N = b.length, pot = dtwPotentials(a, b, band);
  let cells = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < M; i++) if (inDtwBand(i, j, M, N, band)) cells++;
  const back = [[M - 1, N - 1]];
  let i = M - 1, j = N - 1;
  while (i > 0 || j > 0) {
    const diag = i && j ? pot[(i - 1) * N + j - 1] : Infinity, up = i ? pot[(i - 1) * N + j] : Infinity, left = j ? pot[i * N + j - 1] : Infinity;
    if (diag <= up && diag <= left) { i--; j--; } else if (up <= left) i--; else j--;
    back.push([i, j]);
  }
  return { cells, path: back.reverse() };
}

/** Two series of 2 to 40 values (integers or quarters, so sums are exact) and a band the path fits in. */
export function randomSeriesPair(seed) {
  const r = rng(seed), M = 2 + Math.floor(r() * 39), N = 2 + Math.floor(r() * 39), q = r() < 0.5 ? 4 : 1;
  const series = (n) => Array.from({ length: n }, () => Math.round((r() * 40 - 20) * q) / q);
  const a = series(M), b = series(N);
  let band = r() < 0.4 ? M + N : Math.floor(r() * Math.max(M, N));
  while (dtwPotentials(a, b, band)[M * N - 1] === Infinity) band++;
  return { a, b, band };
}

// ---------------------------------------------------------------- bin packing ----------------

/**
 * A packing is checked whole: every item in exactly one bin, the loads re-added from the
 * assignment, no bin over capacity or empty, and the placements a replay of first fit (an item
 * put into bin k took k + 1 fit tests, one that opened a bin as many as were open). Any-fit
 * property (Johnson 1974): the first item of a later bin did not fit any earlier bin, and bins only
 * fill, so any two bins together exceed the capacity; hence bins < 2·Σ size / capacity + 1 <
 * 2·OPT + 1. And no packing uses fewer than ⌈Σ size / capacity⌉ bins. Answer shape:
 * algoglyph.bin-packing.
 */
export function certifyBinPacking(req, ans) {
  const { capacity: cap, sizes } = req, n = sizes.length, reasons = [];
  if (!Array.isArray(ans.assignment) || ans.assignment.length !== n) return { ok: false, reasons: ['the assignment does not name a bin for every item'] };
  if (!Array.isArray(ans.loads) || ans.loads.length !== ans.bins) reasons.push(`${ans.bins} bins but ${ans.loads?.length} loads`);
  const loads = new Array(Math.max(0, ans.bins)).fill(0);
  ans.assignment.forEach((bin, k) => { if (Number.isInteger(bin) && bin >= 0 && bin < ans.bins) loads[bin] += sizes[k]; else reasons.push(`item ${k} has no bin (${bin})`); });
  loads.forEach((l, k) => { if (l !== ans.loads?.[k]) reasons.push(`bin ${k} holds ${l}, the answer says ${ans.loads?.[k]}`); if (l > cap) reasons.push(`bin ${k} holds ${l} > ${cap}`); if (!l) reasons.push(`bin ${k} is empty`); });
  const seen = new Set(), open = [];
  let tests = 0;
  for (const [k, pl] of (ans.placements ?? []).entries()) {
    if (seen.has(pl.item) || sizes[pl.item] !== pl.size || ans.assignment[pl.item] !== pl.bin) { reasons.push(`placement ${k + 1} does not match the assignment`); break; }
    seen.add(pl.item);
    if (pl.opened ? pl.bin !== open.length || pl.tests !== open.length : !(pl.bin < open.length) || pl.tests !== pl.bin + 1) { reasons.push(`placement ${k + 1} is not a first-fit step`); break; }
    if (pl.opened) open.push(pl.bin);
    tests += pl.tests;
  }
  if (seen.size !== n) reasons.push(`the placements cover ${seen.size} of ${n} items`);
  if (tests !== ans.tests) reasons.push(`tests ${ans.tests}, the placements add up to ${tests}`);
  const sorted = [...loads].sort((x, y) => x - y);
  if (sorted.length > 1 && sorted[0] + sorted[1] <= cap) reasons.push(`two bins hold ${sorted[0]} + ${sorted[1]} <= ${cap}: first fit would have merged them`);
  const lb = Math.ceil(sizes.reduce((s, x) => s + x, 0) / cap);
  if (ans.lower_bound !== lb || ans.bins < lb) reasons.push(`lower bound ${ans.lower_bound}, bins ${ans.bins}; ⌈Σ/capacity⌉ is ${lb}`);
  return { ok: !reasons.length, reasons: [...new Set(reasons)].slice(0, 5) };
}

/** The documented strategy: a counted, stable bottom-up merge sort largest first, then first fit. */
export function predictBinPacking(req) {
  const { capacity: cap, sizes } = req, n = sizes.length;
  let a = sizes.map((_, k) => k), compares = 0;
  for (let w = 1; w < n; w *= 2) {
    const t = [];
    for (let lo = 0; lo < n; lo += 2 * w) {
      const mid = Math.min(lo + w, n), hi = Math.min(lo + 2 * w, n);
      let i = lo, j = mid;
      while (i < mid && j < hi) { compares++; t.push(sizes[a[j]] > sizes[a[i]] ? a[j++] : a[i++]); }
      while (i < mid) t.push(a[i++]);
      while (j < hi) t.push(a[j++]);
    }
    a = t;
  }
  const loads = [], assignment = new Array(n);
  let tests = 0;
  for (const item of a) {
    let bin = loads.findIndex((l) => l + sizes[item] <= cap);
    tests += bin < 0 ? loads.length : bin + 1;
    if (bin < 0) { loads.push(0); bin = loads.length - 1; }
    loads[bin] += sizes[item];
    assignment[item] = bin;
  }
  return { compares, tests, assignment, bins: loads.length };
}

/** Four families of item streams, as on the plate: uniform, small, halves and crumbs, near thirds. */
export function randomItems(seed) {
  const r = rng(seed), fam = Math.floor(r() * 4), n = Math.floor(r() * 120), cap = [10, 100, 1000][Math.floor(r() * 3)];
  const int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const sizes = Array.from({ length: n }, (_, k) => (fam === 0 ? int(1, cap) : fam === 1 ? int(1, Math.max(1, Math.floor(cap * 0.3)))
    : fam === 2 ? (k % 2 ? int(1, Math.max(1, Math.floor(cap * 0.03))) : Math.floor(cap / 2)) : int(Math.ceil(cap * 0.26), Math.floor(cap * 0.4))));
  return { capacity: cap, sizes };
}

// ---------------------------------------------------------------- Poisson on a grid ----------

/** The grid of a request: n nodes a side, the held nodes (edge and electrodes) with their potentials, and ρ. */
export function poissonGrid(req) {
  const c = req.cells, n = c + 1, h2 = (1 / c) * (1 / c), held = new Map(), rho = new Float64Array(n * n);
  for (let k = 0; k < n; k++) for (const x of [k, (n - 1) * n + k, k * n, k * n + n - 1]) held.set(x, 0);
  for (const e of req.electrodes) for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) if (i >= e.i0 && i <= e.i1 && j >= e.j0 && j <= e.j1) held.set(j * n + i, e.v);
  for (const q of req.charges) rho[q.j * n + q.i] += q.q / h2;
  return { n, h2, held, rho };
}

/**
 * The residual certifies the solve: with A the five-point operator on the free nodes (symmetric
 * positive definite), ‖ρ − Aφ‖ / ‖b‖ <= tol means φ solves the discrete Poisson problem to that
 * relative residual, and its error is at most ‖ρ − Aφ‖ / λ_min(A) with λ_min >= 8 sin²(πh/2) / h²
 * (held electrodes only raise it, by eigenvalue interlacing). Recomputed here from φ itself, with a
 * hundredth of tol and 1e-13 to spare for rounding between the solver's recurrence and this sum.
 * Answer shape: algoglyph.poisson-grid.
 */
export function certifyPoisson(req, ans) {
  const { n, h2, held, rho } = poissonGrid(req), p = ans.phi, reasons = [];
  if (!Array.isArray(p) || p.length !== n || p.some((row) => !Array.isArray(row) || row.length !== n)) return { ok: false, reasons: [`phi is not ${n} × ${n}`] };
  for (const [k, v] of held) if (p[Math.floor(k / n)][k % n] !== v) reasons.push(`held node (${k % n}, ${Math.floor(k / n)}) is at ${p[Math.floor(k / n)][k % n]}, not ${v}`);
  const at = (k) => p[Math.floor(k / n)][k % n], fixedPart = (k) => (held.has(k) ? held.get(k) : 0);
  let res = 0, b = 0;
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const k = j * n + i;
    if (held.has(k)) continue;
    const s = (4 * at(k) - at(k - 1) - at(k + 1) - at(k - n) - at(k + n)) / h2;
    const f = -(fixedPart(k - 1) + fixedPart(k + 1) + fixedPart(k - n) + fixedPart(k + n)) / h2;
    res += (rho[k] - s) ** 2;
    b += (rho[k] - f) ** 2;
  }
  const rel = Math.sqrt(res) / (b > 0 ? Math.sqrt(b) : 1);
  if (!Array.isArray(ans.residuals) || ans.iterations !== ans.residuals.length - 1 || ans.residual !== ans.residuals.at(-1)) reasons.push('iterations and residual do not follow from residuals');
  if (ans.converged !== (ans.residual <= req.tol)) reasons.push(`converged is ${ans.converged} for residual ${ans.residual} and tol ${req.tol}`);
  if (ans.converged && rel > req.tol * 1.01 + 1e-13) reasons.push(`the recomputed residual ${rel} exceeds tol ${req.tol}`);
  if (!ans.converged && ans.iterations !== req.max_iterations) reasons.push('not converged, yet stopped before max_iterations');
  return { ok: !reasons.length, reasons: [...new Set(reasons)].slice(0, 5), residual: rel };
}

/** The documented strategy, re-run in the same order of operations: Jacobi-preconditioned conjugate gradients from φ = 0 on the free nodes. */
export function predictPoisson(req) {
  const { n, h2, held, rho } = poissonGrid(req), N = n * n, phi = new Float64Array(N);
  for (const [k, v] of held) phi[k] = v;
  const free = [];
  for (let k = 0; k < N; k++) if (!held.has(k)) free.push(k);
  const diag = 4 / h2, r = new Float64Array(N), z = new Float64Array(N), d = new Float64Array(N), w = new Float64Array(N);
  const A = (x, k) => ((x[k] - x[k - 1]) + (x[k] - x[k + 1]) + (x[k] - x[k - n]) + (x[k] - x[k + n])) / h2;
  let b2 = 0;
  for (const k of free) { r[k] = rho[k] - A(phi, k); b2 += r[k] * r[k]; }
  const norm = b2 > 0 ? Math.sqrt(b2) : 1;
  let rz = 0;
  for (const k of free) { z[k] = r[k] / diag; d[k] = z[k]; rz += r[k] * z[k]; }
  let residual = Math.sqrt(b2) / norm, iterations = 0;
  while (iterations < req.max_iterations && residual > req.tol) {
    let dq = 0;
    for (const k of free) { w[k] = A(d, k); dq += d[k] * w[k]; }
    const alpha = rz / dq;
    let r2 = 0, next = 0;
    for (const k of free) { phi[k] += alpha * d[k]; r[k] -= alpha * w[k]; z[k] = r[k] / diag; r2 += r[k] * r[k]; next += r[k] * z[k]; }
    const beta = next / rz;
    rz = next;
    for (const k of free) d[k] = z[k] + beta * d[k];
    iterations++;
    residual = Math.sqrt(r2) / norm;
  }
  return { iterations, residual };
}

/** A grid of 2 to 24 cells with up to 4 charges and up to 3 electrodes (quarters, so ρ is exact). */
export function randomPoisson(seed) {
  const r = rng(seed), cells = 2 + Math.floor(r() * 23), inner = () => 1 + Math.floor(r() * (cells - 1));
  const charges = Array.from({ length: Math.floor(r() * 5) }, () => ({ i: inner(), j: inner(), q: Math.round((r() * 8 - 4) * 4) / 4 }));
  const electrodes = Array.from({ length: Math.floor(r() * 4) }, () => {
    const i0 = inner(), j0 = inner();
    return { i0, j0, i1: Math.min(cells - 1, i0 + Math.floor(r() * 3)), j1: Math.min(cells - 1, j0 + Math.floor(r() * 3)), v: Math.round((r() * 4 - 2) * 4) / 4 };
  });
  return { cells, charges, electrodes, tol: [1e-10, 1e-8, 1e-6][Math.floor(r() * 3)], max_iterations: 5000 };
}

// ---------------------------------------------------------------- Kepler's equation ----------

/**
 * f(E) = E − e·sin E − M has f′(E) = 1 − e·cos E >= 1 − e > 0 for e < 1, so its root E* is unique
 * and |E − E*| <= |f(E)| / (1 − e): a small |f(E)| certifies E. Recomputed with the host's sine,
 * not the package's series, with 1e-14 to spare for the two sines' rounding. The true anomaly is
 * checked by tan(ν/2) = √((1 + e)/(1 − e))·tan(E/2) without a division, the radius by
 * r = 1 − e·cos E, and every Newton step E ← E − f/f′ is replayed. Answer shape:
 * algoglyph.kepler-orbits.
 */
export function certifyKepler(req, ans) {
  const e = req.eccentricity, M = req.mean_anomaly, E = ans.eccentric_anomaly, nu = ans.true_anomaly, reasons = [];
  const f = (x) => x - e * Math.sin(x) - M;
  if (!(Math.abs(f(E)) <= req.tol + 1e-14)) reasons.push(`|E − e·sin E − M| = ${Math.abs(f(E))} exceeds tol ${req.tol}`);
  if (!(Math.abs(ans.radius - (1 - e * Math.cos(E))) <= 1e-12)) reasons.push(`radius ${ans.radius} is not 1 − e·cos E = ${1 - e * Math.cos(E)}`);
  const cross = Math.sin(nu / 2) * Math.sqrt(1 - e) * Math.cos(E / 2) - Math.cos(nu / 2) * Math.sqrt(1 + e) * Math.sin(E / 2);
  if (!(nu >= 0 && nu < 2 * Math.PI) || !(Math.abs(cross) <= 1e-12)) reasons.push(`true anomaly ${nu} does not match E = ${E}`);
  const S = ans.steps;
  if (!Array.isArray(S) || !S.length || ans.iterations !== S.length - 1) return { ok: false, reasons: [...reasons, 'iterations do not follow from steps'] };
  if (S[0].e_anomaly !== (e < 0.8 ? M : Math.PI)) reasons.push(`Newton starts at ${S[0].e_anomaly}, not ${e < 0.8 ? 'M' : 'π'}`);
  S.forEach((s, k) => {
    if (s.k !== k || !(Math.abs(s.f - f(s.e_anomaly)) <= 1e-13)) reasons.push(`step ${k}: f = ${s.f}, recomputed ${f(s.e_anomaly)}`);
    if (k) { const p = S[k - 1].e_anomaly, want = p - f(p) / (1 - e * Math.cos(p)); if (!(Math.abs(s.e_anomaly - want) <= 1e-12 * (1 + Math.abs(want)))) reasons.push(`step ${k} is not a Newton step from step ${k - 1}`); }
  });
  if (S.at(-1).e_anomaly !== E || S.at(-1).f !== ans.residual) reasons.push('the last step is not the answer');
  return { ok: !reasons.length, reasons: [...new Set(reasons)].slice(0, 5) };
}

/** The package's portable sine and cosine, re-implemented in the same order of operations. */
export function seriesSinCos(x) {
  const HI = 1.5707963267948966, LO = 6.123233995736766e-17, k = Math.floor(x / HI + 0.5), r = (x - k * HI) - k * LO, r2 = r * r;
  let s = r, c = 1, t = r;
  for (let m = 1; m < 10; m++) { t = -t * r2 / ((2 * m) * (2 * m + 1)); s += t; }
  t = 1;
  for (let m = 1; m < 11; m++) { t = -t * r2 / ((2 * m - 1) * (2 * m)); c += t; }
  return [[s, c], [c, -s], [-s, -c], [-c, s]][((k % 4) + 4) % 4];
}

/** The documented strategy: Newton from M (e < 0.8) or π, on the package's series, until |f| <= tol. */
export function predictKepler(req) {
  const e = req.eccentricity, M = req.mean_anomaly;
  let E = e < 0.8 ? M : Math.PI, sc = seriesSinCos(E), f = E - e * sc[0] - M, iterations = 0;
  while (Math.abs(f) > req.tol && iterations < 50) { E = E - f / (1 - e * sc[1]); iterations++; sc = seriesSinCos(E); f = E - e * sc[0] - M; }
  return { iterations, eccentric_anomaly: E };
}

/** Register, table and output widths at random, and a tuning word below half of the range. */
export function randomSynthesis(seed) {
  const r = rng(seed), accumulator_bits = 2 + Math.floor(r() * 31), int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  return { accumulator_bits, table_bits: int(1, Math.min(12, accumulator_bits)), output_bits: int(2, 16), tuning_word: int(1, 2 ** (accumulator_bits - 1) - 1),
    sample_rate: [48000, 1e6, 2.4e6][Math.floor(r() * 3)], samples: int(1, 80) };
}

/**
 * Every phase from its sample's number in whole numbers of any size, every value from the host's sine,
 * and the period by the lowest set bit of the word. Certifies algoglyph.direct-digital-synthesis.
 */
export function certifySynthesis(req, ans) {
  const range = 1n << BigInt(req.accumulator_bits), word = BigInt(req.tuning_word), cut = range >> BigInt(req.table_bits), reasons = [];
  const top = 2 ** (req.output_bits - 1) - 1, near = (a, b) => Math.abs(a - b) <= 1e-12 * b;
  if (!Array.isArray(ans.steps) || ans.steps.length !== req.samples) return { ok: false, reasons: [`${ans.steps?.length} steps for ${req.samples} samples`] };
  ans.steps.forEach((s, n) => {
    const phase = (BigInt(n) * word) % range, address = phase / cut;
    if (s.n !== n || s.phase !== Number(phase)) reasons.push(`sample ${n}: phase ${s.phase}, not ${phase}`);
    if (s.address !== Number(address)) reasons.push(`sample ${n}: address ${s.address}, not ${address}`);
    if (!Number.isInteger(s.value) || !(Math.abs(s.value - top * Math.sin((2 * Math.PI * Number(address)) / 2 ** req.table_bits)) <= 0.5 + 1e-9)) reasons.push(`sample ${n}: value ${s.value} is not the rounded sine`);
  });
  const period = Number(range / (word & -word)), step = req.sample_rate / Number(range);
  if (ans.period !== period) reasons.push(`period ${ans.period}, the register first returns after ${period}`);
  if (!near(ans.resolution, step)) reasons.push(`resolution ${ans.resolution} is not ${step}`);
  if (!near(ans.frequency, step * req.tuning_word)) reasons.push(`frequency ${ans.frequency} is not ${step * req.tuning_word}`);
  return { ok: reasons.length === 0, reasons };
}

/** The values to the last step, by the package's series and rounding. */
export function predictSynthesis(req) {
  const range = 2 ** req.accumulator_bits, cut = range / 2 ** req.table_bits, top = 2 ** (req.output_bits - 1) - 1, values = [];
  for (let n = 0, phase = 0; n < req.samples; n++, phase = (phase + req.tuning_word) % range) {
    values.push(Math.floor(top * seriesSinCos((4 * 1.5707963267948966 * Math.floor(phase / cut)) / 2 ** req.table_bits)[0] + 0.5));
  }
  return values;
}

/** A message of whole symbols for a square table of any size, and a push inside, over or far past half the distance. */
export function randomModem(seed) {
  const r = rng(seed), bits_per_axis = 1 + Math.floor(r() * 5), reach = [99, 400, 6400][Math.floor(r() * 3)];
  const push = () => Math.floor(r() * (2 * reach + 1)) - reach;
  return { bits_per_axis, bits: Array.from({ length: 2 * bits_per_axis * (1 + Math.floor(r() * 12)) }, () => Math.floor(r() * 2)), push_i: push(), push_q: push() };
}

/**
 * Every point sent and read is taken back to its label by n xor half of n and held against the bits,
 * every decision against all the levels in whole numbers, and the energy summed over the table.
 * Certifies algoglyph.modulation-and-demodulation.
 */
export function certifyModem(req, ans) {
  const k = req.bits_per_axis, L = 2 ** k, reasons = [], at = (l) => 2 * l - L + 1;
  const name = (c) => { const l = (c + L - 1) / 2; return Number.isInteger(l) && l >= 0 && l < L ? (l ^ (l >> 1)).toString(2).padStart(k, '0') : `no level ${c}`; };
  if (!Array.isArray(ans.steps) || ans.steps.length * 2 * k !== req.bits.length) return { ok: false, reasons: [`${ans.steps?.length} steps for ${req.bits.length} bits`] };
  ans.steps.forEach((s, n) => {
    const from = 2 * k * n, part = (list, a) => list.slice(from + a * k, from + (a + 1) * k).join('');
    if (s.n !== n) reasons.push(`step ${n} is numbered ${s.n}`);
    [[s.i, s.read_i, req.push_i], [s.q, s.read_q, req.push_q]].forEach(([sent, read, push], a) => {
      if (name(sent) !== part(req.bits, a)) reasons.push(`symbol ${n}: the point ${sent} does not stand for ${part(req.bits, a)}`);
      if (name(read) !== part(ans.received ?? [], a)) reasons.push(`symbol ${n}: the point read ${read} is not written as ${part(ans.received ?? [], a)}`);
      for (let l = 0; l < L; l++) if (Math.abs(100 * (sent - at(l)) + push) < Math.abs(100 * (sent - read) + push)) { reasons.push(`symbol ${n}: ${at(l)} is nearer than ${read}`); break; }
    });
  });
  if (ans.received?.length !== req.bits.length) reasons.push(`${ans.received?.length} bits received of ${req.bits.length}`);
  const wrong = req.bits.filter((b, j) => b !== ans.received?.[j]).length;
  if (ans.bit_errors !== wrong) reasons.push(`bit_errors ${ans.bit_errors}, ${wrong} bits differ`);
  let energy = 0;
  for (let l = 0; l < L; l++) energy += 2 * at(l) ** 2;
  if (ans.levels !== L || ans.mean_energy * L !== energy) reasons.push(`${ans.levels} levels of mean energy ${ans.mean_energy}, the table has ${L} of ${energy / L}`);
  return { ok: reasons.length === 0, reasons };
}

/** The points read, by the package's rounding: a value between two levels goes up, one past the edge to the edge. */
export function predictModem(req) {
  const k = req.bits_per_axis, L = 2 ** k, gray = new Map(Array.from({ length: L }, (_, l) => [(l ^ (l >> 1)).toString(2).padStart(k, '0'), l])), read = [];
  for (let j = 0; j < req.bits.length; j += k) {
    const push = (j / k) % 2 ? req.push_q : req.push_i;
    read.push(2 * Math.max(0, Math.min(L - 1, Math.floor((100 * (2 * gray.get(req.bits.slice(j, j + k).join('')) - L + 1) + push + 100 * L) / 200))) - L + 1);
  }
  return read;
}

/** A block of 2 to 80 samples asked at a frequency anywhere below half the rate, on a bin or not. */
export function randomToneQuestion(seed) {
  const r = rng(seed), N = 2 + Math.floor(r() * 79), fs = [8000, 44100, 48000][Math.floor(r() * 3)];
  const frequency = fs * (0.001 + 0.498 * r()), loud = 10 ** Math.floor(r() * 5);
  const samples = Array.from({ length: N }, (_, n) => Math.round(loud * (Math.sin((2 * Math.PI * frequency * n) / fs) + r() - 0.5) * 1000) / 1000);
  return { samples, sample_rate: fs, frequency };
}

/**
 * |X(ω)|² summed by the transform's definition with the host's sine and cosine, and the recursion
 * replayed from the answer's coefficient. Certifies algoglyph.goertzel-algorithm.
 */
export function certifyGoertzel(req, ans) {
  const x = req.samples, N = x.length, w = (2 * Math.PI * req.frequency) / req.sample_rate, c = ans.coefficient, reasons = [];
  let re = 0, im = 0, energy = 0, s1 = 0, s2 = 0;
  if (!(Math.abs(c - 2 * Math.cos(w)) <= 1e-14)) reasons.push(`coefficient ${c} is not 2·cos ω = ${2 * Math.cos(w)}`);
  if (!Array.isArray(ans.steps) || ans.steps.length !== N) return { ok: false, reasons: [...reasons, `${ans.steps?.length} steps for ${N} samples`] };
  x.forEach((v, n) => {
    re += v * Math.cos(w * n); im -= v * Math.sin(w * n); energy += v * v;
    const s = v + c * s1 - s2, t = ans.steps[n];
    if (t.n !== n || t.x !== v || t.s !== s) reasons.push(`step ${n} is not the recursion's: ${t.s}, not ${s}`);
    s2 = s1; s1 = s;
  });
  const power = re * re + im * im, slack = 1e-9 * N * energy;
  if (!(ans.power >= 0 && Math.abs(ans.power - power) <= slack)) reasons.push(`power ${ans.power}, the definition gives ${power}`);
  const amplitude = (2 * Math.sqrt(ans.power)) / N, share = energy > 0 ? (2 * ans.power) / (N * energy) : 0;
  if (!(Math.abs(ans.amplitude - amplitude) <= 1e-12 * amplitude)) reasons.push(`amplitude ${ans.amplitude} is not 2·√power/N = ${amplitude}`);
  if (!(Math.abs(ans.share - share) <= 1e-12 * share)) reasons.push(`share ${ans.share} is not 2·power/(N·Σx²) = ${share}`);
  return { ok: reasons.length === 0, reasons };
}

/** The coefficient and the power to the last bit, the package's series and order of operations. */
export function predictGoertzel(req) {
  const c = 2 * seriesSinCos((4 * 1.5707963267948966 * req.frequency) / req.sample_rate)[1];
  let s1 = 0, s2 = 0;
  for (const v of req.samples) { const s = v + c * s1 - s2; s2 = s1; s1 = s; }
  return { coefficient: c, power: Math.max(s1 * s1 + s2 * s2 - c * s1 * s2, 0) };
}

/** An eccentricity in [0, 0.99] (a fifth of them past 0.9), a mean anomaly in [0, 2π], a tolerance. */
export function randomOrbit(seed) {
  const r = rng(seed), e = r() < 0.2 ? 0.9 + r() * 0.09 : r() * 0.99;
  return { eccentricity: e, mean_anomaly: r() * 2 * Math.PI, tol: [1e-12, 1e-10, 1e-8][Math.floor(r() * 3)] };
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

// The certificate is the permutation split around position k (MedianOfMedians.check_sound).
// For a prefix the left segment must also be ordered (PartialQuicksort.check_sound).
export function selectionErrors({ keys, k }, answer, prefix) {
  const a = answer?.keys;
  if (!Array.isArray(a) || a.length !== keys.length) return ['wrong number of keys'];
  const reasons = [];
  if (a[k] !== answer.value) reasons.push('wrong value at rank');
  const counts = new Map();
  for (const x of keys) counts.set(x, (counts.get(x) ?? 0) + 1);
  for (const [i, x] of a.entries()) {
    if (!counts.get(x)) return [...reasons, 'changed key multiplicity'];
    counts.set(x, counts.get(x) - 1);
    if ((i < k && x > a[k]) || (i > k && x < a[k])) reasons.push('key on wrong side');
    if (prefix && i > 0 && i <= k && a[i - 1] > x) reasons.push('unordered prefix');
  }
  return reasons;
}

// Predict the exact partition history apart from either implementation. Group sorting uses
// the platform sort. Sample size and bias use direct roots, with an integer cube correction.
function predictSelection({ keys, k }, strategy) {
  const a = keys.slice();
  const steps = [];
  const swap = (i, j) => { [a[i], a[j]] = [a[j], a[i]]; };
  function visit(lo, hi, rank, mode, credit = 0) {
    if (hi <= lo) return;
    const n = hi - lo + 1;
    if (mode === 'quick' && n > credit) mode = 'groups';
    let phase = mode;
    let at = rank;
    if (mode === 'prefix') at = (lo + hi) >> 1;
    if (mode === 'quick') at = hi;
    if (mode === 'groups') {
      const count = Math.ceil(n / 5);
      for (let j = 0; j < count; j++) {
        const first = lo + 5 * j;
        const group = a.slice(first, Math.min(first + 5, hi + 1)).sort((x, y) => x - y);
        a.splice(first, group.length, ...group);
        swap(first + ((group.length - 1) >> 1), lo + j);
      }
      at = lo + ((count - 1) >> 1);
      visit(lo, lo + count - 1, at, 'groups');
    }
    if (mode === 'sample') {
      if (n <= 16) phase = 'direct';
      else {
        const s = Math.floor(Math.cbrt(n * n) + 1e-10);
        const gap = Math.floor(Math.sqrt(s * Math.ceil(Math.log2(n))) / 2);
        const i = rank - lo + 1;
        const shift = Math.floor(i * s / n) + Math.sign(n - 2 * i) * gap;
        const left = Math.max(lo, rank - s + 1, rank - Math.max(0, shift));
        visit(left, Math.min(left + s - 1, hi), rank, mode);
      }
    }
    const pivot = a[at];
    let lt = lo;
    let gt = hi;
    for (let i = lo; i <= gt;) {
      if (a[i] > pivot) swap(gt--, i);
      else if (a[i] < pivot) swap(lt++, i++);
      else i++;
    }
    steps.push({ phase, lo, hi, pivot, lt, gt });
    if (mode === 'prefix' || rank < lt) visit(lo, lt - 1, rank, mode, credit - n);
    if (rank > gt) visit(gt + 1, hi, rank, mode, credit - n);
  }
  visit(0, keys.length - 1, k, strategy, 2 * keys.length);
  return { keys: a, steps };
}

function selectionTool(strategy) {
  function predict(req, answer) {
    const expected = predictSelection(req, strategy);
    return Array.isArray(answer?.keys) && expected.keys.length === answer.keys.length
      && expected.keys.every((x, i) => x === answer.keys[i]) && answer.value === expected.keys[req.k]
      && Array.isArray(answer.steps) && expected.steps.length === answer.steps.length
      && expected.steps.every((s, i) =>
        Object.keys(s).every((key) => s[key] === answer.steps[i]?.[key]));
  }
  return {
    gen(seed) {
      const r = rng(seed);
      const n = 2 + Math.floor(35 * r());
      const keys = Array.from({ length: n }, () => Math.floor(19 * r()) - 9);
      return { keys, k: Math.floor(r() * n) };
    },
    certify(req, a) {
      const reasons = selectionErrors(req, a, strategy === 'prefix');
      if (!predict(req, a)) reasons.push('partition replay disagrees');
      return { ok: !reasons.length, reasons };
    },
    predict,
    mutants(a, { k }) {
      const keys = a.keys.slice();
      keys[0]++;
      const swapped = a.keys.slice();
      [swapped[0], swapped[k]] = [swapped[k], swapped[0]];
      return {
        'wrong rank value': { ...a, value: a.value + 1 },
        'changed key': { ...a, keys },
        'missing key': { ...a, keys: a.keys.slice(1) },
        'missing partition': { ...a, steps: a.steps.slice(1) },
        'wrong band': { ...a, steps: a.steps.map((s) => ({ ...s, lt: s.lt + 1 })) },
        ...(swapped[k] === a.value ? {} : { 'moved rank': { ...a, keys: swapped, value: swapped[k] } }),
      };
    },
  };
}

// ---------------------------------------------------------------- seeded numbers ---------

/**
 * PCG32's word at a place, found on its own: the state there is the sum of the sequence, taken modulo
 * 2^64 by halving the place, and never by stepping through the words before it.
 */
export function pcgStateAt(seed, stream, place) {
  const M = 1n << 64n, a = 6364136223846793005n, c = 2n * BigInt(stream) + 1n;
  // [a^n, 1 + a + ... + a^(n-1)]
  const both = (n) => {
    if (n === 0n) return [1n, 0n];
    const [p, s] = both(n / 2n), twice = [(p * p) % M, (s * (p + 1n)) % M];
    return n % 2n ? [(twice[0] * a) % M, (twice[1] * a + 1n) % M] : twice;
  };
  const [p, s] = both(BigInt(place) + 1n);
  return (p * ((c + BigInt(seed)) % M) + s * c) % M;
}

/** The 32-bit word a state gives: its bits folded, then turned right by its top five. */
export function pcgWordOf(state) {
  const folded = (((state >> 18n) ^ state) >> 27n) % (1n << 32n), turn = state >> 59n;
  return Number((folded >> turn) + (folded << (32n - turn)) % (1n << 32n));
}

/** The words of the request from its first place on, each found on its own, until enough are kept. */
export function predictPcg(req) {
  const threshold = req.bound ? 2 ** 32 % req.bound : 0, values = [];
  let words = 0;
  while (values.length < req.count) {
    const w = pcgWordOf(pcgStateAt(req.seed, req.stream, BigInt(req.skip) + BigInt(words++)));
    if (w >= threshold) values.push(req.bound ? w % req.bound : w);
  }
  const end = pcgStateAt(req.seed, req.stream, BigInt(req.skip) + BigInt(words));
  return { values, words, thrown_away: words - req.count, threshold, state_high: Number(end >> 32n), state_low: Number(end % (1n << 32n)) };
}

/** Exact: every number, the words read and thrown away, the threshold and the state left behind. */
export function certifyPcg(req, a) {
  const want = predictPcg(req), reasons = [];
  if (a.values?.length !== req.count) reasons.push(`values holds ${a.values?.length} numbers, ${req.count} were asked for`);
  want.values.forEach((v, i) => { if (a.values?.[i] !== v) reasons.push(`values[${i}] is ${a.values?.[i]}, its place gives ${v}`); });
  for (const k of ['words', 'thrown_away', 'threshold', 'state_high', 'state_low']) if (a[k] !== want[k]) reasons.push(`${k} is ${a[k]}, not ${want[k]}`);
  return { ok: !reasons.length, reasons: reasons.slice(0, 5) };
}

/** Seeds, streams and skips of every size; whole words, dice, powers of two and bounds that throw much away. */
export function randomPcgRequest(seed) {
  const r = rng(seed), size = () => Math.floor(r() * 2 ** Math.floor(1 + r() * 53));
  const bound = [0, 6, 2 ** Math.floor(r() * 32), 2 ** 31 + 1 + Math.floor(r() * 2 ** 30), 1 + Math.floor(r() * 1000)][Math.floor(r() * 5)];
  return { seed: size(), stream: size(), skip: size(), bound, count: 1 + Math.floor(r() * 40) };
}

/**
 * Every tool whose answers are certified: its name, a seeded generator, the certificate, the
 * exact prediction of its documented strategy, and the lies each checker must reject.
 */
export const CERTIFIED = {
  'algoglyph_floyd-rivest-selection': selectionTool('sample'),
  'algoglyph_introselect': selectionTool('quick'),
  'algoglyph_median-of-medians': selectionTool('groups'),
  'algoglyph_partial-quicksort': selectionTool('prefix'),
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
  'algoglyph_kahn-waves': {
    gen: randomDigraph,
    certify: certifyWaves,
    predict: (req, a) => a.edges_examined === req.edges.filter(([u]) => a.wave[u] >= 0).length,
    mutants: (a) => {
      const m = { 'one wave more': { ...a, count: a.count + 1 }, 'a wider widest': { ...a, widest: a.widest + 1 }, 'the other verdict': { ...a, acyclic: !a.acyclic, cycle: a.acyclic ? [0] : [] } };
      if (a.count > 1) m['two waves done at once'] = { ...a, count: a.count - 1, wave: a.wave.map((w) => (w > 0 ? w - 1 : w)), waves: [[...a.waves[0], ...a.waves[1]].sort((x, y) => x - y), ...a.waves.slice(2)], widest: Math.max(a.widest, a.waves[0].length + a.waves[1].length) };
      if (a.left.length) m['a vertex on a cycle done last'] = { ...a, removed: a.removed + 1, left: a.left.slice(1), wave: a.wave.map((w, v) => (v === a.left[0] ? a.count : w)), waves: [...a.waves, [a.left[0]]], count: a.count + 1 };
      return m;
    },
  },
  'algoglyph_tarjan-scc': {
    gen: randomDigraph,
    certify: certifyStrongComponents,
    predict: (req, a) => `${predictStrongComponents(req)}` === `${a.component}` && a.edges_examined === req.edges.length && a.later === 0,
    mutants: (a) => {
      const n = a.component.length, m = { 'one component more': { ...a, count: a.count + 1 }, 'a larger largest': { ...a, largest: a.largest + 1 },
        'a cycle forgotten or invented': { ...a, cyclic: a.cyclic.length ? a.cyclic.slice(1) : [0] } };
      if (a.count > 1) m['two components merged'] = { ...a, count: 1, largest: n, component: a.component.map(() => 0), components: [[...Array(n).keys()]] };
      if (a.largest > 1) m['every vertex alone'] = { ...a, count: n, largest: 1, component: [...Array(n).keys()], components: a.component.map((_, v) => [v]) };
      return m;
    },
  },
  'algoglyph_dominator-tree': {
    gen: randomFlowgraph,
    certify: certifyDominatorTree,
    predict: (req, a) => { const p = predictDominatorSearch(req); return `${p.order}` === `${a.order}` && p.examined === a.edges_examined; },
    mutants: (a, req) => {
      const m = { 'one more reached': { ...a, reachable: a.reachable + 1 } };
      const w = a.idom.findIndex((d) => d >= 0);
      if (w >= 0) {
        m['a vertex its own dominator'] = { ...a, idom: a.idom.map((d, v) => (v === w ? w : d)) };
        m['the root dominates nothing'] = { ...a, idom: a.idom.map((d, v) => (v === w ? -1 : d)) };
      }
      const deep = a.idom.findIndex((d) => d >= 0 && d !== req.root);
      if (deep >= 0) m['skip a level'] = { ...a, idom: a.idom.map((d, v) => (v === deep ? a.idom[d] : d)) };
      return m;
    },
  },
  'algoglyph_direction-optimizing-bfs': {
    gen: randomLinkGraph,
    certify: certifyDirectionBfs,
    predict: (req, a) => { const p = predictDirectionBfs(req); return p.examined === a.edges_examined && p.plain === a.top_down_edges && p.ups === a.bottom_up_levels; },
    mutants: (a) => {
      const m = { 'one more reached': { ...a, reachable: a.reachable + 1 }, 'the source at 1': { ...a, distance: a.distance.map((d) => (d === 0 ? 1 : d)) } };
      const v = a.distance.findIndex((d) => d > 0);
      if (v >= 0) {
        m['a vertex its own parent'] = { ...a, parent: a.parent.map((p, w) => (w === v ? v : p)) };
        m['a vertex one link farther'] = { ...a, distance: a.distance.map((d, w) => (w === v ? d + 1 : d)) };
        m['a reached vertex left out'] = { ...a, distance: a.distance.map((d, w) => (w === v ? -1 : d)) };
      }
      return m;
    },
  },
  'algoglyph_damerau-levenshtein': {
    gen: randomEditRequest,
    certify: certifyEdits,
    predict: (req, a) => a.distance === fewestEdits(req)[0][0] && a.cells === [...req.a].length * [...req.b].length,
    mutants: (a) => ({
      'one edit fewer claimed': { ...a, distance: a.distance - 1 },
      'one edit more claimed': { ...a, distance: a.distance + 1 },
      'the last edit left out': { ...a, steps: a.steps.slice(0, -1) },
      'a cell one more': { ...a, table: a.table.map((r, i) => (i ? r : r.map((v, j) => (j === 1 ? v + 1 : v)))) },
      'a cell one less': { ...a, table: a.table.map((r, i) => (i ? r : r.map((v, j) => (j === 1 ? v - 1 : v)))) },
      'one swap more claimed': { ...a, swaps: a.swaps + 1 },
      'more cells claimed': { ...a, cells: a.cells + 1 },
      'an edit in another row': { ...a, steps: a.steps.map((s, i) => (i ? s : { ...s, row: s.row + 1 })) },
      'an edit in another column': { ...a, steps: a.steps.map((s, i) => (i ? s : { ...s, column: s.column + 1 })) },
      'another distance on the way': { ...a, steps: a.steps.map((s, i) => (i ? s : { ...s, distance: s.distance + 1 })) },
      'an edit under another name': { ...a, steps: a.steps.map((s, i) => (i ? s : { ...s, op: s.op === 'keep' ? 'replace' : 'keep' })) },
      'an edit nobody knows': { ...a, steps: a.steps.map((s, i) => (i ? s : { ...s, op: 'teleport' })) },
    }),
  },
  'algoglyph_dag-path-labels': {
    gen: randomLabelledGraph,
    certify: certifyPathLabels,
    predict: (req, a) => { const p = predictPathSearch(req); return `${p.order}` === `${a.order}` && `${p.cycle}` === `${a.cycle}` && p.examined === a.edges_examined; },
    mutants: (a, req) => {
      const m = a.acyclic ? { 'one more path at the source': { ...a, paths: a.paths.map((l, v) => (v === req.source ? [[l[0][0], l[0][1] + 1], ...l.slice(1)] : l)) } } : {};
      const v = a.paths.findIndex((l, w) => w !== req.source && l.length);
      if (v >= 0) {
        m['a vertex dropped'] = { ...a, paths: a.paths.map((l, w) => (w === v ? [] : l)) };
        m['a path doubled'] = { ...a, paths: a.paths.map((l, w) => (w === v ? l.map(([f, c]) => [f, 2 * c]) : l)) };
      }
      const flagged = a.paths.findIndex((l) => l.some(([f]) => f > 0));
      if (flagged >= 0) m['a flag forgotten'] = { ...a, paths: a.paths.map((l, w) => (w === flagged ? [[0, l.reduce((t, [, c]) => t + c, 0)]] : l)) };
      if (!a.acyclic) m['the cycle reversed'] = { ...a, cycle: a.cycle.length > 2 ? [...a.cycle].reverse() : [...a.cycle, -1] };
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
  'algoglyph_dynamic-time-warping': {
    gen: randomSeriesPair,
    certify: certifyDtw,
    predict: (req, a) => { const p = predictDtw(req); return p.cells === a.cells && `${p.path}` === `${a.path.map((s) => [s.i, s.j])}`; },
    mutants: (a, req) => {
      const m = { 'distance + 1/2': { ...a, distance: a.distance + 0.5 }, 'distance − 1/4': { ...a, distance: a.distance - 0.25 } };
      if (a.path.length > 2) m['drop a pair'] = { ...a, path: [a.path[0], ...a.path.slice(2)], steps: a.steps - 1 };
      // a costlier warping path, with its own honest costs: optimality is what refuses it
      const M = req.a.length, N = req.b.length, pairs = [];
      for (let i = 0; i < M; i++) pairs.push([i, 0]);
      for (let j = 1; j < N; j++) pairs.push([M - 1, j]);
      if (pairs.every(([i, j]) => inDtwBand(i, j, M, N, req.band))) {
        let total = 0;
        const path = pairs.map(([i, j]) => { const cost = Math.abs(req.a[i] - req.b[j]); total += cost; return { i, j, cost, total }; });
        if (total > a.distance) m['a costlier path'] = { ...a, path, distance: total, steps: path.length, per_step: total / path.length };
      }
      return m;
    },
  },
  'algoglyph_bin-packing': {
    gen: randomItems,
    certify: certifyBinPacking,
    predict: (req, a) => { const p = predictBinPacking(req); return p.compares === a.compares && p.tests === a.tests && p.bins === a.bins && `${p.assignment}` === `${a.assignment}`; },
    mutants: (a) => {
      if (!a.assignment.length) return { 'a phantom bin': { ...a, bins: 1, loads: [1] } };
      const m = { 'drop an item': { ...a, assignment: [-1, ...a.assignment.slice(1)] }, 'one bin fewer': { ...a, bins: a.bins - 1, loads: a.loads.slice(0, -1) },
        'misreport a load': { ...a, loads: [a.loads[0] + 1, ...a.loads.slice(1)] } };
      // split the last bin: two bins that fit together, which first fit never leaves
      const last = a.bins - 1, items = a.assignment.flatMap((b, k) => (b === last ? [k] : []));
      if (items.length > 1) {
        const k = items.at(-1), moved = a.placements.find((p) => p.item === k).size;
        const assignment = a.assignment.map((b, x) => (x === k ? a.bins : b));
        m['split a bin'] = { ...a, bins: a.bins + 1, assignment, loads: [...a.loads.slice(0, -1), a.loads[last] - moved, moved] };
      }
      return m;
    },
  },
  'algoglyph_poisson-grid': {
    // the tool's own answer is the cost: a Rhai-served conjugate-gradient solve takes about 45 ms
    // a call (300 calls 13.4 s at load 20, past the 120 s test limit on a loaded runner, Pages run
    // 48657159642); 100 grids still cover every family of randomPoisson, every check runs on each
    seeds: 100,
    seedsReason: 'a Rhai-served conjugate-gradient solve takes about 45 ms a call',
    gen: randomPoisson,
    certify: certifyPoisson,
    predict: (req, a) => { const p = predictPoisson(req); return p.iterations === a.iterations && p.residual === a.residual; },
    mutants: (a, req) => {
      const { n, held } = poissonGrid(req), big = 1 + Math.max(...a.phi.flat().map(Math.abs));
      const m = { 'one iteration fewer': { ...a, iterations: a.iterations - 1 }, 'a charged edge': { ...a, phi: a.phi.map((row, j) => (j ? row : row.map((v, i) => (i === 1 ? 1e-3 : v)))) } };
      const k = [...Array(n * n).keys()].find((x) => !held.has(x));
      if (k !== undefined) m['a free node moved'] = { ...a, phi: a.phi.map((row, j) => row.map((v, i) => (j * n + i === k ? v + big : v))) };
      return m;
    },
  },
  'algoglyph_direct-digital-synthesis': {
    gen: randomSynthesis,
    certify: certifySynthesis,
    predict: (req, a) => `${predictSynthesis(req)}` === `${a.steps.map((s) => s.value)}`,
    mutants: (a) => ({
      'the period doubled': { ...a, period: 2 * a.period },
      'the frequency doubled': { ...a, frequency: 2 * a.frequency },
      'the resolution halved': { ...a, resolution: a.resolution / 2 },
      'the last sample left out': { ...a, steps: a.steps.slice(0, -1) },
      'the last phase one more': { ...a, steps: a.steps.map((s, n) => (n === a.steps.length - 1 ? { ...s, phase: s.phase + 1 } : s)) },
      'the first value two more': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, value: s.value + 2 })) },
    }),
  },
  'algoglyph_modulation-and-demodulation': {
    gen: randomModem,
    certify: certifyModem,
    predict: (req, a) => `${predictModem(req)}` === `${a.steps.flatMap((s) => [s.read_i, s.read_q])}`,
    mutants: (a) => ({
      'one more wrong bit': { ...a, bit_errors: a.bit_errors + 1 },
      'the energy doubled': { ...a, mean_energy: 2 * a.mean_energy },
      'one level more': { ...a, levels: a.levels + 1 },
      'the last symbol left out': { ...a, steps: a.steps.slice(0, -1) },
      'the first bit flipped': { ...a, received: a.received.map((b, j) => (j ? b : 1 - b)) },
      'the first point moved': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, i: s.i + 2 })) },
      'the first decision moved': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, read_i: s.read_i > 0 ? s.read_i - 2 : s.read_i + 2 })) },
    }),
  },
  'algoglyph_goertzel-algorithm': {
    gen: randomToneQuestion,
    certify: certifyGoertzel,
    predict: (req, a) => { const p = predictGoertzel(req); return p.coefficient === a.coefficient && p.power === a.power; },
    mutants: (a) => ({
      'the power doubled': { ...a, power: 2 * a.power + 1 },
      'the coefficient 1e-6 more': { ...a, coefficient: a.coefficient + 1e-6 },
      'the amplitude halved': { ...a, amplitude: a.amplitude / 2 + 1 },
      'the share 0.01 more': { ...a, share: a.share + 0.01 },
      'the last step left out': { ...a, steps: a.steps.slice(0, -1) },
      'the last value 1 more': { ...a, steps: a.steps.map((s, n) => (n === a.steps.length - 1 ? { ...s, s: s.s + 1 } : s)) },
    }),
  },
  'algoglyph_kepler-orbits': {
    gen: randomOrbit,
    certify: certifyKepler,
    predict: (req, a) => { const p = predictKepler(req); return p.iterations === a.iterations && p.eccentric_anomaly === a.eccentric_anomaly; },
    mutants: (a) => ({
      'E + 1e-3': { ...a, eccentric_anomaly: a.eccentric_anomaly + 1e-3 },
      'ν + 0.01': { ...a, true_anomaly: a.true_anomaly + 0.01 },
      'radius + 1e-6': { ...a, radius: a.radius + 1e-6 },
      ...(a.steps.length > 1 ? { 'skip a step': { ...a, steps: [a.steps[0], ...a.steps.slice(2)], iterations: a.iterations - 1 } } : {}),
    }),
  },
  'algoglyph_pcg-random': {
    gen: randomPcgRequest,
    certify: certifyPcg,
    predict: (req, a) => { const p = predictPcg(req); return p.words === a.words && p.thrown_away === a.thrown_away; },
    mutants: (a) => ({
      'the first number one more': { ...a, values: a.values.map((v, i) => (i ? v : v + 1)) },
      'the last number left out': { ...a, values: a.values.slice(0, -1) },
      'one word more read': { ...a, words: a.words + 1 },
      'another state left behind': { ...a, state_low: a.state_low ? a.state_low - 1 : 1 },
    }),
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
  'algoglyph_depth-first-search': { status: 'candidate', certificate: 'entry and finish times that are two orderings, nest along every parent edge, and leave every edge pointing to a vertex finished earlier or to an ancestor, the back edges counted' },
  'algoglyph_connected-components': { status: 'candidate', certificate: 'one label across every edge, as many labels as union-find classes, numbered in order of first vertex' },
  algoglyph_bridges: { status: 'candidate', certificate: 'an edge is flagged exactly when union-find, with that edge deleted, no longer joins its ends' },
  'algoglyph_articulation-points': { status: 'candidate', certificate: 'a vertex is flagged exactly when deleting it leaves more union-find pieces; blocks of one edge are exactly the bridges' },
  'algoglyph_euler-tour': { status: 'candidate', certificate: 'each edge of the start’s piece emitted exactly once, each joining the vertices around it, closed when every degree is even' },
  'algoglyph_hamilton-path': { status: 'candidate', certificate: 'a path that visits every vertex once along real edges; "none" is checked by a dynamic programme over vertex sets up to 14 vertices only' },
  'algoglyph_ownership-cycles': { status: 'candidate', certificate: 'each reported cycle is a closed chain of real holdings on distinct vertices, and Kahn’s peeling agrees with the verdict' },
  'algoglyph_additive-congruential': { status: 'candidate', certificate: 'every number is the sum mod 2^30 of the two 24 and 55 places before it in the seeded table, and its lowest bit the xor of theirs' },
  'algoglyph_linear-congruential': { status: 'candidate', certificate: 'the numbers follow x ← (ax + c) mod m, the period is the first return of the start, and each spectral vector solves its congruence with none shorter inside its length' },
  'algoglyph_horner-evaluation': { status: 'candidate', certificate: 'each value equals the power sum Σ a_k·x^k, and the counts are n, 2n − 1 and n(n + 1)/2 multiplications' },
  algoglyph_karatsuba: { status: 'candidate', certificate: 'the product equals the schoolbook convolution, 3^k multiplications and (19·3^k − 24n + 5)/2 additions, the carried integer checked modulo two primes' },
  'algoglyph_roots-and-logarithms': { status: 'candidate', certificate: 'the reference root r satisfies r² ≤ a·S² < (r + 1)², Newton iterates never fall below it, bisection keeps lo² ≤ a·S², each ladder rung is the floor square root of the last times S' },
  algoglyph_strassen: { status: 'candidate', certificate: 'the product equals the triple loop entry by entry, with 7^k multiplications and 6(7^k − 4^k) additions' },
  'algoglyph_huffman-coding': { status: 'candidate', certificate: 'no code is a prefix of another, Kraft’s sum is exactly 1, the bits decode to the message, and the encoded length equals the sum of merge weights taken from two sorted queues, the least of any prefix code by Huffman’s theorem' },
  'algoglyph_josephus-circle': { status: 'candidate', certificate: 'the survivor named by the recurrence on the number of people, and the order replayed on an array of the people still standing' },
  'algoglyph_crc-division': { status: 'candidate', certificate: 'the quotient times the generator plus the remainder is the dividend, which holds for one quotient and one remainder only' },
  'algoglyph_lfsr-keystream': { status: 'candidate', certificate: 'the keystream starts with the state and follows the recurrence of the taps, and the state returns after the period and after no period divided by a prime' },
  'algoglyph_merkle-tree': { status: 'candidate', certificate: 'the root recomputed by recursion from the blocks, every inclusion proof climbed to it, the blocks sent exactly those that differ word by word, and each audit stopping at the entry tampered with' },
  'algoglyph_adsb-cpr': { status: 'candidate', certificate: 'with the zones named, the two reports lie less than half of 1/(n(n − 1)) of a turn apart, which one pair of zones alone does, and the newest report’s zone and part give the position back' },
  'algoglyph_ccw-intersection': { status: 'candidate', certificate: 'every pair decided again by solving for the meeting point in exact integer fractions; the listed pairs are exactly the meeting ones' },
  'algoglyph_point-in-polygon': { status: 'candidate', certificate: 'each point off the boundary gets the parity of an upward ray, a ray in another direction; each count’s parity is its answer' },
  'algoglyph_simple-closed-path': { status: 'candidate', certificate: 'the path visits every point once, and no two edges share a point but neighbours at their common vertex, each pair solved exactly' },
  'algoglyph_gift-wrapping': { status: 'candidate', certificate: 'distinct input corners from the lowest point, every point on or left of every edge, every corner a strict left turn; h(n − 2) tests' },
  'algoglyph_graham-scan': { status: 'candidate', certificate: 'distinct input corners from the lowest point, every point on or left of every edge, every corner a strict left turn; n − h pops' },
  'algoglyph_transitive-closure': { status: 'candidate', certificate: 'the pairs are those a breadth-first search from every vertex reaches; the contract oracle already judges them so' },
  'algoglyph_dag-shortest-paths': { status: 'candidate', certificate: 'each distance is the tail\'s plus the weight of an edge into its vertex and none is above such an offer, over an order every edge follows; the contract oracle already judges them' },
  'algoglyph_critical-path': { status: 'candidate', certificate: 'every start waits for its predecessors, and a chain of waiting tasks is as long as the schedule, so none is shorter; the contract oracle already judges both' },
  'algoglyph_bipartite-matching': { status: 'candidate', certificate: 'no two pairs share a vertex, and a vertex cover of the same size proves that no matching is larger (König); the contract oracle already judges both' },
  'algoglyph_kosaraju-scc': { status: 'candidate', certificate: 'the components are mutual reachability by a breadth-first search from every vertex; certifyStrongComponents already judges them in the contract oracle' },
  'algoglyph_quick-find': { status: 'candidate', certificate: 'equal ids are exactly the pieces a search along the connections finds; the contract oracle already judges them so' },
  'algoglyph_quick-union': { status: 'candidate', certificate: 'the trees are exactly the pieces a search along the connections finds; the contract oracle already judges them so' },
  'algoglyph_weighted-quick-union': { status: 'candidate', certificate: 'the trees are the pieces a search along the connections finds, each no deeper than lg of its counted sites; the contract oracle already judges both' },
  'algoglyph_union-by-rank': { status: 'candidate', certificate: 'the trees are the pieces a search along the connections finds, each root\'s rank the walked depth of its tree; the contract oracle already judges both' },
  'algoglyph_path-compression': { status: 'candidate', certificate: 'the trees are the pieces a search along the connections finds, each no deeper than lg of its counted sites; the contract oracle already judges both' },
  'algoglyph_union-find-entity-merge': { status: 'candidate', certificate: 'the clusters are the pieces a breadth-first search finds over the matches, the merges a spanning forest of them, and every other match comes after all the merges on the path between its records' },
  algoglyph_graph_astar: { status: 'candidate', certificate: 'the same LP-dual potentials as Dijkstra: the path cost equals the lower bound' },
  algoglyph_lab_sorting: { status: 'candidate', certificate: 'the one sorted output is ascending and a permutation of the keys, and the counts of the sorts whose cost is a closed form (insertion, selection, bubble) are that form; scripts/lib/lab-oracle.mjs already judges both' },
  'algoglyph_lab_graph-search': { status: 'candidate', certificate: 'both paths step through open cells from start to goal, the breadth-first one as long as an independent search says, the depth-first one the recursive walk in the stated order; scripts/lib/lab-oracle.mjs already judges both' },
  'algoglyph_lab_shortest-paths': { status: 'candidate', certificate: 'every run gives the same distances, each the tail\'s plus the weight of an edge into its vertex and none above such an offer; scripts/lib/lab-oracle.mjs already judges them by a recursion against the edges' },
  'algoglyph_lab_strong-components': { status: 'candidate', certificate: 'both runs list the same components, those of mutual reachability by a breadth-first search from every vertex; scripts/lib/lab-oracle.mjs already judges them so' },
  'algoglyph_lab_union-find': { status: 'candidate', certificate: 'all five runs list the same sets, those a search along the connections finds, and each made the reads and writes of its documented run; scripts/lib/lab-oracle.mjs already judges them so' },
  algoglyph_pathfinding_compare: { status: 'candidate', certificate: 'grid paths checked against a breadth-first search in scripts/mcp-proof.mjs; not yet seeded' },
  'algoglyph_binary-search': { status: 'candidate', certificate: 'an index holding the key, or two neighbours that bracket it in the ascending list' },
  'algoglyph_geofence-margin': { status: 'candidate', certificate: 'the point of the nearest edge that attains the margin, no edge nearer, and for a polygon the winding number over integers whose parity is the sign; the contract oracle already judges all three' },
  'algoglyph_civil-days': { status: 'candidate', certificate: 'the day count by whole years and months from year 0, which shares no step with the eras, and the date the to-date row turns it back into' },
  'algoglyph_interval-cover': { status: 'candidate', certificate: 'for a true answer, the intervals of a chain from lo to hi each starting within the one before; for a false one, the half-integer point just past the reach that no interval holds' },
  'algoglyph_counting-sort': { status: 'candidate', certificate: 'the output is ascending and a permutation of the input (equal multisets)' },
  algoglyph_heapsort: { status: 'candidate', certificate: 'the output is ascending and a permutation of the input (equal multisets)' },
  'algoglyph_insertion-sort': { status: 'candidate', certificate: 'the output is ascending and a permutation of the input (equal multisets)' },
  algoglyph_quicksort: { status: 'candidate', certificate: 'the output is ascending and a permutation of the input (equal multisets)' },
  'algoglyph_knuth-morris-pratt': { status: 'candidate', certificate: 'every reported position matches, and a direct scan finds no other' },
  'algoglyph_rabin-karp': { status: 'candidate', certificate: 'every reported position matches, and a direct scan finds no other' },
  'algoglyph_sieve-of-eratosthenes': { status: 'candidate', certificate: 'each listed number passes trial division, and each unlisted one up to n carries a factor' },
  'algoglyph_n-queens': { status: 'candidate', certificate: 'a placement in which no two queens share a row, column or diagonal; "none" is not certifiable and is checked by count' },
  'algoglyph_longest-common-subsequence': { status: 'candidate', certificate: 'the subsequence is common to both strings; optimality needs the DP table, which the answer can carry' },
  'algoglyph_ach-matrix': { status: 'candidate', certificate: 'each score rebuilt from its own column of the matrix, each position and place the number of hypotheses that beat it pairwise, so equal scores share a place' },
  'algoglyph_bayes-update': { status: 'none', reason: 'a numerical posterior on a grid: checked against closed-form Beta moments in the kernel tests, not by a certificate' },
  'algoglyph_filter_one-euro': { status: 'none', reason: 'a signal filter: its output is defined by the recurrence itself, so a check would re-run it' },
  'algoglyph_one-euro-filter': { status: 'candidate', certificate: 'every output is the weighted sum of the samples accepted so far, with weights recomputed from the clock and the speeds; the contract\'s oracle (src/contract/one-euro-filter.mjs) already judges it so' },
  'algoglyph_graph_import-csv': { status: 'none', reason: 'a parser: its answer is checked by parsing back, which the kernel tests do' },
  algoglyph_maze_generate: { status: 'none', reason: 'a seeded generator: a maze is valid (a spanning tree of the grid) but there is no unique right answer' },
  'algoglyph_dsp_fm-receive': { status: 'none', reason: 'a simulation: a station synthesised and received; its measures (SINAD, separation, what RDS decoded) are judged by the kernel tests against the station it sent, and a check would re-run the receiver' },
  'algoglyph_dsp_fir-design': { status: 'none', reason: 'a design by formula: the taps are the Kaiser formulas themselves and the response a sum over them, so a check would re-run it; the kernel tests hold the design to its specification' },
  algoglyph_dsp_spectrum: { status: 'none', reason: 'a transform: every level is a sum over all the samples, so a check would re-run it; the kernel tests hold it to a numpy implementation and to tones of known level and frequency' },
  'algoglyph_dsp_mode-s': { status: 'none', reason: 'a receiver: its frames carry their own parity, which the kernel already checks, and a check would re-run it; the kernel tests hold it to published frames and to the aircraft it was sent' },
  'algoglyph_dsp_ook-bursts': { status: 'none', reason: 'a receiver: a check of its runs would be the receiver again; the kernel tests hold it to the pulses and gaps that were sent, at 12 dB over the noise too' },
  algoglyph_dsp_modulations: { status: 'none', reason: 'lists the registry of modulations compiled into the kernel; the kernel tests run every row it lists' },
  'algoglyph_dsp_modem-symbols': { status: 'none', reason: 'a simulation: symbols sent, disturbed and received; the kernel tests hold every row to the error rate of theory, and a check would re-run it' },
  'algoglyph_dsp_modem-audio': { status: 'none', reason: 'a simulation: a tone sent and heard; the kernel tests hold each modulation to its spectrum and its SINAD, and a check would re-run it' },
  'algoglyph_dsp_modem-echo': { status: 'none', reason: 'an estimate from a simulated echo: the kernel tests hold it to the target it was given, within the resolution it states' },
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
