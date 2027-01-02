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
 * stop when the target is popped. With an estimate `h` the heap is ordered by distance + h: A*.
 */
export function predictDijkstra(req, h = () => 0) {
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
  push([h(s), seq++, s]);
  while (heap.length) {
    const u = pop()[2], d = dist.get(u);
    if (done.has(u)) { stale++; continue; }
    done.add(u); expansions++;
    if (u === t) break;
    for (const e of adj.get(u)) if (!dist.has(e.to) || d + e.cost < dist.get(e.to)) { dist.set(e.to, d + e.cost); push([d + e.cost + h(e.to), seq++, e.to]); pushed++; }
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

/** 1 to 80 IQ samples of any strength, some with silence in front, and an average from one sample to thousands. */
export function randomIq(seed) {
  const r = rng(seed), N = 1 + Math.floor(r() * 80), loud = 10 ** Math.floor(r() * 6), quiet = r() < 0.3 ? Math.floor(r() * N) : 0;
  const part = () => Array.from({ length: N }, (_, n) => (n < quiet ? 0 : Math.round(loud * (2 * r() - 1) * 1000) / 1000));
  return { i: part(), q: part(), average: [1, 2, 1 + Math.floor(r() * 64), 1 + Math.floor(r() * 4096)][Math.floor(r() * 4)] };
}

/**
 * Every envelope by the host's hypotenuse, every carrier as one weighted sum of the envelopes before it,
 * and the audio, the depth and the extremes from those. Certifies algoglyph.am-envelope-detector.
 */
export function certifyEnvelope(req, ans) {
  const env = req.i.map((re, n) => Math.hypot(re, req.q[n])), peak = Math.max(...env), valley = Math.min(...env), keep = 1 - 1 / req.average;
  const from = env.findIndex((e) => e > 0), slack = 1e-11 * peak, reasons = [], near = (a, b, by) => typeof a === 'number' && Math.abs(a - b) <= by;
  if (!Array.isArray(ans.steps) || ans.steps.length !== env.length) return { ok: false, reasons: [`${ans.steps?.length} steps for ${env.length} samples`] };
  ans.steps.forEach((s, n) => {
    let carrier = 0;
    if (from >= 0 && n >= from) {
      carrier = keep ** (n - from + 1) * env[from];
      for (let k = from; k <= n; k++) carrier += (keep ** (n - k) * env[k]) / req.average;
    }
    if (s.n !== n || !near(s.envelope, env[n], slack)) reasons.push(`sample ${n}: envelope ${s.envelope}, not ${env[n]}`);
    if (!near(s.carrier, carrier, slack)) reasons.push(`sample ${n}: carrier ${s.carrier}, not ${carrier}`);
    if (!(carrier > 0 ? near(s.audio * carrier, env[n] - carrier, 4 * slack) : s.audio === 0)) reasons.push(`sample ${n}: audio ${s.audio}`);
  });
  if (ans.carrier !== ans.steps.at(-1).carrier) reasons.push(`carrier ${ans.carrier} is not the last step's`);
  if (!near(ans.peak, peak, slack) || !near(ans.valley, valley, slack)) reasons.push(`peak ${ans.peak} and valley ${ans.valley}, not ${peak} and ${valley}`);
  if (!near(ans.depth, peak > 0 ? (peak - valley) / (peak + valley) : 0, 1e-11)) reasons.push(`depth ${ans.depth}`);
  return { ok: reasons.length === 0, reasons };
}

/** The carriers to the last bit, by the package's own recursion: each a mean of the one before and the envelope. */
export function predictCarriers(req) {
  const part = 1 / req.average, keep = 1 - part;
  let c = 0;
  return req.i.map((re, n) => {
    const e = Math.sqrt(re * re + req.q[n] * req.q[n]);
    if (c === 0) c = e;
    return (c = keep * c + part * e);
  });
}

/** 1 to 60 samples of a tone of any strength with some noise, or a gap, and gains where the loop is stable. */
export function randomLoop(seed) {
  const r = rng(seed), N = 1 + Math.floor(r() * 60), f = 0.6 * (r() - 0.5), begin = r(), loud = 10 ** (6 * r() - 1), kp = 0.02 + 1.6 * r(), gap = r() < 0.3 ? Math.floor(r() * N) : -9;
  const at = (n) => 2 * Math.PI * (begin + f * n + 0.05 * (r() - 0.5)), i = [], q = [];
  for (let n = 0; n < N; n++) { const a = at(n), here = n >= gap && n < gap + 3 ? 0 : loud; i.push(Math.round(1e6 * here * Math.cos(a)) / 1e6 || 0); q.push(Math.round(1e6 * here * Math.sin(a)) / 1e6 || 0); }
  return { i, q, sample_rate: [8000, 48000, 2.4e6][Math.floor(r() * 3)], kp, ki: 0.002 + r() * 0.5 * (4 - 2 * kp), start: Math.round(3000 * (r() - 0.5)) };
}

/**
 * Every error by the host's arctangent against the phase answered, every phase and frequency from the
 * errors before it, round the circle. Certifies algoglyph.digital-pll.
 */
export function certifyLoop(req, ans) {
  const turn = 2 * Math.PI, wrap = (v) => v - Math.floor(v + 0.5), fs = req.sample_rate, reasons = [];
  if (!Array.isArray(ans.steps) || ans.steps.length !== req.i.length) return { ok: false, reasons: [`${ans.steps?.length} steps for ${req.i.length} samples`] };
  let sum = 0, phase = 0, calm = 0;
  ans.steps.forEach((s, n) => {
    const none = req.i[n] === 0 && req.q[n] === 0, f = req.start / fs + req.ki * sum, left = none ? s.error : wrap(Math.atan2(req.q[n], req.i[n]) / turn - s.phase - s.error);
    if (s.n !== n || !(Math.abs(s.error) <= 0.5) || (none ? s.error !== 0 : !(Math.abs(left) <= 1e-11))) reasons.push(`sample ${n}: error ${s.error} is not the angle left`);
    if (!(Math.abs(s.phase) <= 0.5 && Math.abs(wrap(s.phase - phase)) <= 1e-9)) reasons.push(`sample ${n}: phase ${s.phase}, not ${phase}`);
    if (!(Math.abs(s.frequency / fs - f) <= 1e-10)) reasons.push(`sample ${n}: frequency ${s.frequency}, not ${f * fs}`);
    calm = Math.abs(s.error) <= 0.01 ? calm + 1 : 0;
    sum += s.error;
    phase = wrap(s.phase + req.start / fs + req.ki * sum + req.kp * s.error);
  });
  if (!(Math.abs(ans.frequency / fs - req.start / fs - req.ki * sum) <= 1e-10)) reasons.push(`frequency ${ans.frequency}`);
  if (!(Math.abs(ans.damping - req.kp / (2 * Math.sqrt(req.ki))) <= 1e-12 * ans.damping)) reasons.push(`damping ${ans.damping}`);
  if (ans.settled !== calm) reasons.push(`settled ${ans.settled}, not ${calm}`);
  return { ok: reasons.length === 0, reasons };
}

/** 1 to 40 samples, a ratio of numbers up to 9 and a filter of up to 60 coefficients of either sign. */
export function randomResampling(seed) {
  const r = rng(seed), some = (n, by) => Array.from({ length: n }, () => Math.round(1000 * by * (2 * r() - 1)) / 1000), upTo = (n) => 1 + Math.floor(r() * n);
  return { samples: some(upTo(40), 10 ** Math.floor(r() * 5)), up: upTo(9), down: upTo(9), filter: some(upTo(60), 3) };
}

/** The zeros written, the whole filter over them, every down-th value kept. Certifies algoglyph.polyphase-resampler. */
export function certifyResampling(req, ans) {
  const { samples, up, down, filter } = req, wide = samples.flatMap((x) => [x, ...Array(up - 1).fill(0)]), reasons = [], gains = Array(up).fill(0);
  const size = filter.reduce((s, c) => s + Math.abs(c), 0), slack = 1e-12 * size * Math.max(...samples.map(Math.abs));
  filter.forEach((c, j) => { gains[j % up] += c; });
  let met = 0, m = 0;
  if (!Array.isArray(ans.steps) || ans.steps.length !== Math.ceil(wide.length / down)) return { ok: false, reasons: [`${ans.steps?.length} outputs`] };
  for (let at = 0; at < wide.length; at += down, m++) {
    let sum = 0;
    for (let i = Math.max(0, at - filter.length + 1); i <= at; i++) { sum += wide[i] * filter[at - i]; if (i % up === 0) met++; }
    const s = ans.steps[m];
    if (s.m !== m || s.phase !== at % up || s.newest !== Math.floor(at / up)) reasons.push(`output ${m}: sample ${s.newest}, phase ${s.phase}`);
    if (!(Math.abs(s.value - sum) <= slack)) reasons.push(`output ${m}: ${s.value}, the convolution gives ${sum}`);
  }
  if (ans.gains?.length !== up || !gains.every((g, p) => Math.abs(g - ans.gains[p]) <= 1e-12 * size)) reasons.push(`gains ${ans.gains}`);
  if (ans.multiplications !== met || ans.stuffed !== wide.length * filter.length) reasons.push(`${ans.multiplications} of ${ans.stuffed} products, not ${met} of ${wide.length * filter.length}`);
  return { ok: reasons.length === 0, reasons };
}

/** The outputs to the last bit, by the package's own order of products. */
export function predictResampling({ samples, up, down, filter }) {
  const out = [];
  for (let at = 0; at < samples.length * up; at += down) {
    let sum = 0;
    for (let j = at % up, k = Math.floor(at / up); j < filter.length && k >= 0; j += up, k--) sum += filter[j] * samples[k];
    out.push(sum);
  }
  return out;
}

/** 1 to 120 whole samples of 8 bits, down by 1 to 9 in up to 5 stages, with registers of 8 to 34 bits. */
export function randomCic(seed) {
  const r = rng(seed), upTo = (n) => 1 + Math.floor(r() * n), loud = 2 ** Math.floor(8 * r());
  return { samples: Array.from({ length: upTo(120) }, () => Math.floor(r() * 2 * loud) - loud), down: upTo(9), stages: upTo(5), delay: upTo(2), bits: 7 + upTo(27) };
}

/**
 * The moving sums really taken in whole numbers of any size, each output equal to them modulo the
 * register, and the additions run once more to count those that wrap. Certifies algoglyph.cic-decimator.
 */
export function certifyCic(req, ans) {
  const { samples, down, stages, delay, bits } = req, L = down * delay, reasons = [], fits = (v) => BigInt.asIntN(bits, BigInt(v)) === BigInt(v);
  let row = samples.map(BigInt);
  for (let s = 0; s < stages; s++) row = row.map((_, n) => { let sum = 0n; for (let i = Math.max(0, n - L + 1); i <= n; i++) sum += row[i]; return sum; });
  const want = row.filter((_, n) => (n + 1) % down === 0), top = samples.reduce((m, x) => Math.max(m, Math.abs(x)), 0) * L ** stages;
  let needed = 1;
  while (2 ** (needed - 1) <= top) needed++;
  if (!Array.isArray(ans.steps) || ans.steps.length !== want.length) return { ok: false, reasons: [`${ans.steps?.length} outputs, not ${want.length}`] };
  const { wraps, sums } = predictCic(req);
  ans.steps.forEach((s, m) => {
    if (s.m !== m || !Number.isInteger(s.value) || !fits(s.value) || (BigInt(s.value) - want[m]) % 2n ** BigInt(bits) !== 0n) reasons.push(`output ${m}: ${s.value}, the moving sums give ${want[m]}`);
    else if (bits >= needed && BigInt(s.value) !== want[m]) reasons.push(`output ${m}: ${s.value} is not exact`);
    if (s.sum !== sums[m]) reasons.push(`output ${m}: running sum ${s.sum}, not ${sums[m]}`);
  });
  if (ans.gain !== L ** stages || ans.needed !== needed || ans.fits !== (bits >= needed)) reasons.push(`gain ${ans.gain} in ${ans.needed} bits, not ${L ** stages} in ${needed}`);
  if (ans.wraps !== wraps) reasons.push(`${ans.wraps} wraps, not ${wraps}`);
  return { ok: reasons.length === 0, reasons };
}

/** The registers run through once more: the running sums kept and the additions that wrapped. */
export function predictCic({ samples, down, stages, delay, bits }) {
  const acc = Array(stages).fill(0n), lines = acc.map(() => Array(delay).fill(0n)), sums = [];
  let wraps = 0;
  const reg = (v) => { const w = BigInt.asIntN(bits, v); wraps += w === v ? 0 : 1; return w; };
  samples.forEach((x, n) => {
    let v = BigInt(x);
    acc.forEach((a, s) => { v = reg(a + v); acc[s] = v; });
    if ((n + 1) % down) return;
    sums.push(Number(v));
    for (const line of lines) { line.push(v); v = reg(v - line.shift()); }
  });
  return { sums, wraps };
}

/** 1 to 80 samples of any strength and 1 to 12 coefficients a side. */
export function randomHalfband(seed) {
  const r = rng(seed), some = (n, by) => Array.from({ length: 1 + Math.floor(r() * n) }, () => Math.round(1e5 * by * (2 * r() - 1)) / 1e5);
  return { samples: some(80, 10 ** Math.floor(r() * 6)), side: some(12, 0.5) };
}

/** The filter written out with its zeros over the samples, every second value. Certifies algoglyph.halfband-decimation. */
export function certifyHalfband(req, ans) {
  const { samples, side } = req, K = side.length, reasons = [], coefficient = (d) => (d === 0 ? 0.5 : d % 2 ? side[(Math.abs(d) - 1) / 2] : 0);
  const size = 0.5 + 2 * side.reduce((s, c) => s + Math.abs(c), 0), slack = 1e-12 * size * samples.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  if (!Array.isArray(ans.steps) || ans.steps.length !== samples.length >> 1) return { ok: false, reasons: [`${ans.steps?.length} outputs`] };
  ans.steps.forEach((s, m) => {
    const mid = 2 * m + 2 - 2 * K;
    let sum = 0;
    samples.forEach((x, n) => { if (Math.abs(n - mid) < 2 * K) sum += coefficient(n - mid) * x; });
    if (s.m !== m || s.centre !== (samples[mid] ?? 0)) reasons.push(`output ${m}: ${s.centre} in the middle`);
    if (!(Math.abs(s.value - sum) <= slack && Math.abs(s.centre / 2 + s.pairs - sum) <= slack)) reasons.push(`output ${m}: ${s.value}, the filter gives ${sum}`);
  });
  const sum = 2 * side.reduce((s, c) => s + c, 0);
  if (!(Math.abs(ans.passes - 0.5 - sum) <= 1e-12 * size && Math.abs(ans.stops - 0.5 + sum) <= 1e-12 * size)) reasons.push(`gains ${ans.passes} and ${ans.stops}`);
  if (ans.multiplications !== K + 1 || ans.whole !== 4 * K - 1) reasons.push(`${ans.multiplications} of ${ans.whole} multiplications`);
  return { ok: reasons.length === 0, reasons };
}

/** Up to 6 groups after some stray bits, any bit turned with a chance of 0 to 4 in 100. */
export function randomRds(seed) {
  const r = rng(seed), any = (n) => Math.floor(r() * n), p = any(5) / 100;
  let bits = Array.from({ length: any(40) }, () => any(2)).join('');
  for (let g = any(6) + 1; g > 0; g--) {
    const b = r() < 0.7 ? any(0x1000) : any(0x10000);
    for (const [data, word] of [[any(0x10000), 0x0fc], [b, 0x198], [any(0x10000), b & 0x800 ? 0x350 : 0x168], [any(0x10000), 0x1b4]]) {
      let left = data << 10;
      for (let i = 25; i > 9; i--) if ((left >> i) & 1) left ^= 0x5b9 << (i - 10);
      bits += (((data << 10) | (left ^ word)) >>> 0).toString(2).padStart(26, '0');
    }
  }
  return { bits: [...bits].map((c) => (r() < p ? String(1 - c) : c)).join(''), repair: any(6) };
}

/**
 * The stream read again without a division: every syndrome added up from one row a bit, every burst looked
 * up in a table of them all. Certifies algoglyph.rds-block-sync.
 */
export function certifyRds({ bits, repair }, ans) {
  const rows = [1], reasons = [], words = { A: 0x0fc, B: 0x198, C: 0x168, C2: 0x350, D: 0x1b4 }, bursts = new Map();
  while (rows.length < 26) rows.unshift(rows[0] & 0x200 ? (rows[0] * 2) ^ 0x5b9 : rows[0] * 2);
  const sum = (w) => [...w].reduce((s, c, k) => (c === '1' ? s ^ rows[k] : s), 0), at = (p) => sum(bits.slice(p, p + 26));
  for (let m = 1; m < 2 ** repair; m += 2) for (let up = 0; m * 2 ** up < 2 ** 26; up++) { const w = (m * 2 ** up).toString(2).padStart(26, '0'); bursts.set(sum(w), parseInt(w, 2)); }
  const turn = (s) => 'ABCD'.indexOf(Object.keys(words).find((k) => words[k] === s)?.[0] ?? 'x');
  let start = 0;
  while (start + 52 <= bits.length && !(turn(at(start)) >= 0 && turn(at(start + 26)) === (turn(at(start)) + 1) % 4)) start++;
  if (start + 52 > bits.length) start = -1;
  const count = start < 0 ? 0 : Math.floor((bits.length - start) / 26), name = [...'________'];
  if (ans.start !== start || ans.steps?.length !== count) return { ok: false, reasons: [`${ans.steps?.length} blocks from ${ans.start}, not ${count} from ${start}`] };
  let station = -1, lost = 0, b = -1;
  ans.steps.forEach((s, k) => {
    const p = start + 26 * k, syndrome = at(p), t = (turn(at(start)) + k) % 4, came = parseInt(bits.slice(p, p + 26), 2);
    if (t === 0) b = -1;
    const block = t !== 2 ? 'ABCD'[t] : syndrome === words.C2 || (syndrome !== words.C && b >= 0 && b & 0x800) ? 'C2' : 'C';
    const wrong = syndrome ^ words[block], burst = wrong ? bursts.get(wrong) : 0, data = burst === undefined ? -1 : (came ^ burst) >> 10;
    const state = !wrong ? 'good' : burst === undefined ? 'lost' : 'repaired';
    if (s.at !== p || s.block !== block || s.syndrome !== syndrome || s.data !== data || s.state !== state) reasons.push(`block ${k}: ${JSON.stringify(s)}, not ${block} at ${p}, ${state} with ${data}`);
    lost += data < 0 ? 1 : 0;
    if (t === 0 && station < 0) station = data;
    if (t === 1) b = data;
    if (t === 3 && data >= 0 && b >= 0 && b < 0x1000) [data >> 8, data & 255].forEach((c, i) => { name[2 * (b & 3) + i] = c > 31 && c < 127 ? String.fromCharCode(c) : '?'; });
    if (t === 3) b = -1;
  });
  if (ans.station !== station || ans.name !== name.join('') || ans.lost !== lost) reasons.push(`station ${ans.station} "${ans.name}", ${ans.lost} lost, not ${station} "${name.join('')}", ${lost}`);
  return { ok: reasons.length === 0, reasons };
}

/** What the generator 0x1FFF409 leaves of a number of so many bits, divided bit by bit. */
const crc24 = (v) => { let left = v; for (let i = BigInt(v.toString(2).length) - 1n; i >= 24n; i--) if ((left >> i) & 1n) left ^= 0x1fff409n << (i - 24n); return left; };
/** Whether n zones as wide as a sixtieth of the equator fit round a latitude, by their chords; 59 at most, two up to 87 degrees. */
const zonesFit = (n, lat) => n === 1 || (n < 60 && (n === 2 ? Math.abs(lat) <= 87 : (1 - Math.cos((2 * Math.PI) / n)) * Math.cos((lat * Math.PI) / 180) ** 2 >= 1 - Math.cos(Math.PI / 30)));
const zonesOver = (lat) => { let n = 1; while (zonesFit(n + 1, lat)) n++; return n; };

/** Two reports of an aircraft anywhere on Earth, up to 3 km apart, its height in steps of 25 ft or in Gillham's code; none across a change of zones. */
export function randomCpr(seed) {
  const r = rng(seed), whole = (n) => Math.floor(r() * n), turn = (x) => x - Math.floor(x);
  const address = whole(2 ** 24), type = 9 + whole(10), code = r() < 0.7 ? (whole(128) << 5) | 16 | whole(16) : whole(4096) & 0xfef;
  for (;;) {
    const lat = 178 * r() - 89, lon = 360 * r() - 180;
    const sent = [0, 1].map((odd) => {
      const at = [lat + odd * 0.02 * r(), lon + odd * 0.02 * r()], rows = 60 - odd, y = Math.floor((at[0] * rows * 131072) / 360 + 0.5);
      const n = zonesOver((y * 360) / (rows * 131072)), columns = Math.max(1, n - odd), x = Math.floor(turn(at[1] / 360) * columns * 131072 + 0.5);
      return { n, odd, y: ((y % 131072) + 131072) % 131072, x: x % 131072 };
    });
    if (sent[0].n !== sent[1].n) continue;
    const [even, odd] = sent.map((f) => {
      const data = [[17, 5], [5, 3], [address, 24], [type, 5], [0, 3], [code, 12], [0, 1], [f.odd, 1], [f.y, 17], [f.x, 17]].reduce((v, [field, bits]) => (v << BigInt(bits)) | BigInt(field), 0n) << 24n;
      return (data | crc24(data)).toString(16).toUpperCase().padStart(28, '0');
    });
    return { even, odd, newest_odd: r() < 0.5 };
  }
}

/**
 * The answer held against the frames from behind: each place put into its report again gives the 17 bits that
 * came, the two places lie less than half of 1/(n(n − 1)) of a turn apart, which one pair of zones alone does,
 * and the height gives its code. Certifies algoglyph.adsb-cpr.
 */
export function certifyCpr(req, ans) {
  const frames = [req.even, req.odd].map((h) => BigInt(`0x${h}`)), field = (k, from, bits) => Number((frames[k] >> BigInt(112 - from - bits)) & ((1n << BigInt(bits)) - 1n));
  const reasons = [], n = ans.zones_of_longitude, newest = Number(req.newest_odd), code = field(newest, 40, 12);
  const gray = (v) => v ^ (v >> 1), put = (v, places) => places.reduce((c, p, i) => c + (((v >> (places.length - 1 - i)) & 1) << p), 0);
  const coded = (k) => put(gray(Math.floor(k / 5)), [2, 0, 10, 8, 6, 5, 3, 1]) + put(gray([1, 2, 3, 4, 7][Math.floor(k / 5) % 2 ? 4 - (k % 5) : k % 5]), [11, 9, 7]);
  const heights = code & 16 ? [25 * (((code >> 5) << 4) | (code & 15)) - 1000] : Array.from({ length: 1280 }, (_, k) => k).filter((k) => coded(k) === code).map((k) => 100 * k - 1200);
  if (parseInt(ans.address, 16) !== field(0, 8, 24) || ans.altitude_ft !== (heights[0] ?? null)) reasons.push(`${ans.address} at ${ans.altitude_ft} ft, the code ${code} says ${heights}`);
  if (ans.steps?.length !== 2) return { ok: false, reasons: [`${ans.steps?.length} rounds, not two`] };
  ans.steps.forEach((s, r) => {
    const [name, zones, from, least] = r ? ['longitude', n, 71, -180] : ['latitude', 60, 54, -90], named = ans[`${name}_zones`];
    const sides = [[s.even, s.even_zone, s.even_at, zones], [s.odd, s.odd_zone, s.odd_at, Math.max(1, zones - 1)]];
    const turns = sides.map(([part, zone, at, count], k) => {
      const up = (at / 360) * count, whole = Math.floor(up + 1e-9), back = (up - whole) * 131072;
      if (part !== field(k, from, 17) || !(Math.abs(back - part) < 1e-3) || zone !== (((whole % count) + count) % count) || zone !== named?.[k]) reasons.push(`${name}: report ${k} at ${at} degrees is ${back} of zone ${whole}, not ${part} of ${zone}`);
      if (!(at >= least && (r ? at < 180 : at <= 90)) || (4 * (131072 * zone + part) >= (r ? 2 : 3) * 131072 * count) !== at < 0) reasons.push(`${name}: ${at} degrees`);
      return up / count;
    });
    const apart = Math.abs(turns[0] - turns[1]), left = (zones - 1) * s.even - zones * s.odd - 131072 * s.index;
    if (s.of !== name || s.zones !== zones || !(left >= -65536 && left < 65536)) reasons.push(`${name}: ${s.of} among ${s.zones} zones, index ${s.index}`);
    if (zones > 1 && !(Math.min(apart, 1 - apart) <= 0.5 / (zones * (zones - 1)) + 1e-12)) reasons.push(`${name}: the two places lie ${apart} of a turn apart`);
    if (!r && ![s.even_at, s.odd_at].every((lat) => zonesOver(lat) === n)) reasons.push(`${n} zones of longitude at ${s.even_at}`);
    if (ans[name] !== (newest ? s.odd_at : s.even_at)) reasons.push(`${name} ${ans[name]} is not the newest report's`);
  });
  return { ok: reasons.length === 0, reasons };
}

/** Up to 16 lines of a row, some missing and all a little off, among up to 26 others, some of them beside a line of the row; one raster at most, sometimes the row's own; some rows bend. */
export function randomEvenLines(seed) {
  const r = rng(seed), any = (n) => Math.floor(r() * n), tolerance = 1 + any(4000), d = Math.round(tolerance * (6 + 40 * r())), low = any(2e8) - 1e8;
  const near = () => Math.round(1.1 * tolerance * (2 * r() - 1) * r()), count = any(17);
  // one row in three bends: from some line on its spacing is another by up to a tolerance, and a fit can lose it whole
  const turn = r() < 0.33 ? any(count) : count, bend = any(2 * tolerance + 1) - tolerance;
  const row = Array.from({ length: count }, (_, k) => low + k * d + Math.max(0, k - turn) * bend + near()).filter(() => r() < 0.9);
  const others = Array.from({ length: any(27) }, () => low + Math.round(d * (count + 2) * 1.3 * r()));
  for (let k = any(6); k > 0 && row.length; k--) others.push(row[any(row.length)] + any(2 * tolerance) - tolerance);
  const rasters = [[], [4 * tolerance + any(20 * tolerance)], [Math.max(4 * tolerance, d)]][r() < 0.15 ? 2 : any(2)];
  return { lines: [...new Set([...row, ...others])].sort((a, b) => a - b).slice(0, 42), tolerance, rasters };
}

/**
 * The search again in other words: the spacing of a straight line is the mean of every two lines' own, weighted by the
 * steps between them squared, and the lines are sorted by how far they are from their places, so that the first on each
 * place takes it. Certifies algoglyph.evenly-spaced-lines.
 */
export function certifyEvenLines({ lines: xs, tolerance: tol, rasters }, ans) {
  const reasons = [], n = xs.length, rest = (x, d) => ((x % d) + d) % d;
  const whole = (p, q) => Number((2n * p + q - (((2n * p + q) % (2n * q)) + 2n * q) % (2n * q)) / (2n * q));
  const least = (d) => (d < 20 * tol ? Math.max(7, 5 + Math.ceil(n / 6)) : Math.max(5, 4 + Math.ceil(n / 6)));
  const taken = (start, d, t, all = xs) => {
    const on = all.map((x) => ({ x, k: Math.floor((x - start + t) / d), off: Math.abs(rest(x - start + t, d) - t) })).filter((m) => m.off <= t).sort((a, b) => a.off - b.off || a.x - b.x);
    const places = new Map();
    for (const m of on) if (!places.has(m.k)) places.set(m.k, m.x);
    return [...places].sort((a, b) => a[0] - b[0]);
  };
  const dense = (m) => 5 * m.length >= 4 * (m.at(-1)[0] - m[0][0] + 1);
  const row = (start, d, t) => {
    let m = taken(start, d, t);
    while (m.length > 4 && !dense(m)) m = m[1][1] - m[0][1] > m.at(-1)[1] - m.at(-2)[1] ? m.slice(1) : m.slice(0, -1);
    return m;
  };
  const line = (m) => {
    if (m.length < 5) return null;
    let up = 0n, down = 0n, sx = 0n, sk = 0n;
    m.forEach(([k, x], i) => { sx += BigInt(x - m[0][1]); sk += BigInt(k - m[0][0]); for (const [l, y] of m.slice(0, i)) { up += BigInt(k - l) * BigInt(x - y); down += BigInt((k - l) ** 2); } });
    return [m[0][1] + whole(sx * down - sk * up, BigInt(m.length) * down), whole(up, down)];
  };
  const steps = [];
  let best = { spacing: 0, start: 0, at: [] }, places = 0;
  for (let i = 0; i < n; i++) for (let j = i + 4; j < n; j++) {
    const within = j - i + 1, floor = Math.max(least(Infinity), best.at.length);
    for (let m = floor - 1; 4 * m + 4 <= 5 * within && xs[j] - xs[i] >= 9 * tol * m; m++) {
      const guess = Math.floor((2 * (xs[j] - xs[i]) + m) / (2 * m)), good = new Set([0, ...taken(xs[i], guess, 2 * tol, xs.slice(i, j + 1)).map(([k]) => k)]).size;
      if (good < floor || 5 * good < 4 * (m + 1)) continue;
      const first = line(row(xs[i], guess, 2 * tol)), last = first && line(row(...first, tol));
      if (!last) continue;
      const spacing = last[1], found = row(...last, tol), at = found.map(([, x]) => x);
      if (at.length < best.at.length || (at.length === best.at.length && spacing <= best.spacing) || at.length < least(spacing) || !dense(found)) continue;
      if (rasters.some((r) => at.every((x) => Math.min(rest(x - at[0], r), r - rest(x - at[0], r)) <= tol))) continue;
      places = found.at(-1)[0] - found[0][0] + 1;
      steps.push({ from: xs[i], to: xs[j], ...(best = { spacing, start: last[0] + found[0][0] * spacing, at }) });
    }
  }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), told = (s) => [s.from, s.to, s.spacing, s.start, s.at];
  if (ans.spacing !== best.spacing || ans.start !== best.start || !same(ans.at, best.at)) reasons.push(`${ans.at?.length} lines ${ans.spacing} Hz apart from ${ans.start} on, not ${best.at.length} lines ${best.spacing} Hz apart from ${best.start} on`);
  if (ans.places !== places) reasons.push(`${ans.places} places, not ${places}`);
  if (!same(ans.steps?.map(told), steps.map(told))) reasons.push(`${ans.steps?.length} rows on the way, not the ${steps.length} of the search`);
  return { ok: reasons.length === 0, reasons };
}

/** 1 to 60 samples through 1 to 8 poles, the cut-off from 0.02 to 0.47 of the rate, either side kept. */
export function randomButterworth(seed) {
  const r = rng(seed), sample_rate = [8000, 48000, 192000][Math.floor(r() * 3)], loud = 10 ** Math.floor(r() * 4);
  return { samples: Array.from({ length: 1 + Math.floor(r() * 60) }, () => Math.round(1000 * loud * (2 * r() - 1)) / 1000), sample_rate,
    cutoff: Math.round(sample_rate * (0.02 + 0.45 * r())), order: 1 + Math.floor(r() * 8), highpass: r() < 0.5 };
}

/**
 * Every section held against the pole it should have, moved by the bilinear transform as a complex number,
 * and the signal against a chain that remembers inputs and outputs. Certifies algoglyph.butterworth-filter.
 */
export function certifyButterworth(req, ans) {
  const { samples, order, highpass } = req, k = Math.tan((Math.PI * req.cutoff) / req.sample_rate), sign = highpass ? -1 : 1, reasons = [];
  const near = (a, b) => Math.abs(a - b) <= 1e-9, want = [];
  if (order % 2) want.push([(1 - k) / (1 + k), null]);
  for (let left = Math.floor(order / 2); left > 0; left--) {
    // the angle of a pole from the negative axis: the smallest first, since it decays the fastest
    const a = (Math.PI * (2 * (Math.floor(order / 2) - left) + (order % 2 ? 2 : 1))) / (2 * order), re = -k * Math.cos(a), im = k * Math.sin(a), d = (1 - re) ** 2 + im ** 2;
    want.push([(1 - re * re - im * im) / d, (2 * im) / d]);
  }
  if (ans.sections?.length !== want.length || ans.steps?.length !== samples.length) return { ok: false, reasons: [`${ans.sections?.length} sections and ${ans.steps?.length} steps, not ${want.length} and ${samples.length}`] };
  const loud = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0), lines = [];
  let line = samples;
  want.forEach(([re, im], i) => {
    const s = ans.sections[i], a1 = im === null ? -re : -2 * re, a2 = im === null ? 0 : re * re + im * im;
    // the zeros lie at the far end of the band and the gain is one at the near end
    const b0 = im === null ? (1 + sign * a1) / 2 : (1 + sign * a1 + a2) / 4;
    if (!near(s.a1, a1) || !near(s.a2, a2) || !near(s.b0, b0) || !near(s.b1, (im === null ? 1 : 2) * sign * b0) || !near(s.b2, im === null ? 0 : b0)) reasons.push(`section ${i}: ${JSON.stringify(s)}, its pole is ${re} and ${im}`);
    const y = [];
    line.forEach((v, n) => y.push(s.b0 * v + s.b1 * (line[n - 1] ?? 0) + s.b2 * (line[n - 2] ?? 0) - s.a1 * (y[n - 1] ?? 0) - s.a2 * (y[n - 2] ?? 0)));
    lines.push(line = y);
  });
  ans.steps.forEach((s, n) => {
    if (s.n !== n || !(Math.abs(s.first - lines[0][n]) <= 1e-8 * loud) || !(Math.abs(s.value - line[n]) <= 1e-8 * loud)) reasons.push(`sample ${n}: ${s.first} and ${s.value}, not ${lines[0][n]} and ${line[n]}`);
  });
  return { ok: reasons.length === 0, reasons };
}

/** 1 to 60 samples through 1 to 8 poles, the edge from 0.02 to 0.47 of the rate, a ripple up to 6 dB, either side kept. */
export function randomChebyshev(seed) {
  const r = rng(seed), sample_rate = [8000, 48000, 192000][Math.floor(r() * 3)], loud = 10 ** Math.floor(r() * 4);
  return { samples: Array.from({ length: 1 + Math.floor(r() * 60) }, () => Math.round(1000 * loud * (2 * r() - 1)) / 1000), sample_rate,
    cutoff: Math.round(sample_rate * (0.02 + 0.45 * r())), order: 1 + Math.floor(r() * 8), ripple: Math.round(100 * (0.05 + 5.9 * r())) / 100, highpass: r() < 0.5 };
}

/**
 * Every section held against the pole it should have, moved by the bilinear transform as a complex number,
 * and the signal against a chain that remembers inputs and outputs. Certifies algoglyph.chebyshev-filter.
 */
export function certifyChebyshev(req, ans) {
  const { samples, order, highpass } = req, k = Math.tan((Math.PI * req.cutoff) / req.sample_rate), sign = highpass ? -1 : 1, reasons = [];
  const near = (a, b) => Math.abs(a - b) <= 1e-9, want = [], e = Math.sqrt(10 ** (req.ripple / 10) - 1), u = Math.asinh(1 / e) / order;
  const put = (re, im) => { const f = highpass ? k / (re * re + im * im) : k, x = f * re, y = f * im, d = (1 - x) ** 2 + y ** 2; return [(1 - x * x - y * y) / d, (2 * y) / d]; };
  if (order % 2) want.push([put(-Math.sinh(u), 0)[0], null]);
  for (let left = Math.floor(order / 2); left > 0; left--) {
    // the angle of a pole from the negative axis: the smallest first, since it decays the fastest
    const a = (Math.PI * (2 * (Math.floor(order / 2) - left) + (order % 2 ? 2 : 1))) / (2 * order), pole = [-Math.sinh(u) * Math.cos(a), Math.cosh(u) * Math.sin(a)];
    want.push(put(...pole));
  }
  if (ans.sections?.length !== want.length || ans.steps?.length !== samples.length) return { ok: false, reasons: [`${ans.sections?.length} sections and ${ans.steps?.length} steps, not ${want.length} and ${samples.length}`] };
  if (!near(ans.width, Math.sinh(u))) reasons.push(`width ${ans.width}, not ${Math.sinh(u)}`);
  const loud = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0), lines = [];
  let line = samples;
  want.forEach(([re, im], i) => {
    const s = ans.sections[i], a1 = im === null ? -re : -2 * re, a2 = im === null ? 0 : re * re + im * im;
    // the zeros lie at the far end of the band and the gain is one at the near end
    const b0 = (im === null ? (1 + sign * a1) / 2 : (1 + sign * a1 + a2) / 4) * (i || order % 2 ? 1 : 1 / Math.sqrt(1 + e * e));
    if (!near(s.a1, a1) || !near(s.a2, a2) || !near(s.b0, b0) || !near(s.b1, (im === null ? 1 : 2) * sign * b0) || !near(s.b2, im === null ? 0 : b0)) reasons.push(`section ${i}: ${JSON.stringify(s)}, its pole is ${re} and ${im}`);
    const y = [];
    line.forEach((v, n) => y.push(s.b0 * v + s.b1 * (line[n - 1] ?? 0) + s.b2 * (line[n - 2] ?? 0) - s.a1 * (y[n - 1] ?? 0) - s.a2 * (y[n - 2] ?? 0)));
    lines.push(line = y);
  });
  ans.steps.forEach((s, n) => {
    if (s.n !== n || !(Math.abs(s.first - lines[0][n]) <= 1e-8 * loud) || !(Math.abs(s.value - line[n]) <= 1e-8 * loud)) reasons.push(`sample ${n}: ${s.first} and ${s.value}, not ${lines[0][n]} and ${line[n]}`);
  });
  return { ok: reasons.length === 0, reasons };
}

/** 1 to 90 samples, half of the time with many alike, under a window of up to 31. */
export function randomMedian(seed) {
  const r = rng(seed), few = r() < 0.5;
  return { samples: Array.from({ length: 1 + Math.floor(r() * 90) }, () => (few ? Math.floor(r() * 6) : Math.round(2e5 * (r() - 0.5)) / 100)), width: 1 + 2 * Math.floor(r() * 16) };
}

/** Votes instead of a sort: how many neighbours lie on either side of each answer. Certifies algoglyph.running-median-filter. */
export function certifyMedian({ samples, width }, ans) {
  const last = samples.length - 1, h = (width - 1) / 2, at = (k) => samples[Math.min(last, Math.max(0, k))], reasons = [];
  if (ans.steps?.length !== samples.length) return { ok: false, reasons: [`${ans.steps?.length} steps for ${samples.length} samples`] };
  let changed = 0, moved = 0;
  ans.steps.forEach((s, n) => {
    const near = Array.from({ length: width }, (_, i) => at(n - h + i)), count = (f) => near.filter(f).length;
    if (s.n !== n || !near.includes(s.value) || count((v) => v < s.value) > h || count((v) => v > s.value) > h) reasons.push(`sample ${n}: ${s.value} is not the median of ${near}`);
    if (s.low !== Math.min(...near) || s.high !== Math.max(...near) || s.left !== at(n - h - 1) || s.came !== at(n + h)) reasons.push(`sample ${n}: the window is said to run from ${s.low} to ${s.high}, ${s.left} out and ${s.came} in`);
    changed += s.value === samples[n] ? 0 : 1;
    // among the values that stay, the places of the one that left and the one that came
    near.pop();
    moved += Math.abs(near.filter((v) => v < s.left).length - near.filter((v) => v < s.came).length);
  });
  if (ans.changed !== changed || ans.moved !== moved) reasons.push(`${ans.changed} changed and ${ans.moved} moved, not ${changed} and ${moved}`);
  return { ok: reasons.length === 0, reasons };
}

/** A window of 3 to 25 samples in a signal up to 60 longer, and a polynomial of degree 0 to 5. */
export function randomSavgol(seed) {
  const r = rng(seed), half = 1 + Math.floor(r() * 12), loud = 10 ** Math.floor(r() * 4);
  return { samples: Array.from({ length: 2 * half + 1 + Math.floor(r() * 60) }, () => Math.round(1000 * loud * (2 * r() - 1)) / 1000), half, degree: Math.min(Math.floor(r() * 6), 2 * half) };
}

/**
 * The weights are held to what makes a fit the best one: they are a polynomial of the degree (its higher
 * differences are nothing) and leave a click a remainder at right angles to every power. The two ends are
 * fitted anew. Certifies algoglyph.savitzky-golay.
 */
export function certifySavgol({ samples, half, degree }, ans) {
  const width = 2 * half + 1, last = samples.length - width, reasons = [], loud = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const right = (left, size) => Array.from({ length: degree + 1 }, (_, k) => left.reduce((s, v, i) => s + v * ((i - half) / half) ** k, 0)).every((v) => Math.abs(v) <= 1e-9 * size * width);
  const smooth = (v, size) => { let d = v; for (let k = 0; k <= degree; k++) d = d.slice(1).map((u, i) => u - d[i]); return d.every((u) => Math.abs(u) <= 1e-9 * size * 2 ** degree); };
  if (ans.steps?.length !== samples.length || ans.weights?.length !== width) return { ok: false, reasons: [`${ans.steps?.length} steps and ${ans.weights?.length} weights`] };
  const w = ans.weights, click = w.map((v, i) => (i === half ? 1 : 0) - v), value = ans.steps.map((s) => s.value);
  if (!smooth(w, 1) || !right(click, 1) || !(Math.abs(ans.noise - w.reduce((s, v) => s + v * v, 0)) <= 1e-9)) reasons.push('the weights are not those of the best fit to one click');
  ans.steps.forEach((s, n) => {
    if (s.n !== n || s.start !== Math.min(Math.max(n - half, 0), last) || !(Math.abs(s.moved - s.value + samples[n]) <= 1e-9 * loud)) reasons.push(`step ${n}: ${JSON.stringify(s)}`);
    if (n >= half && n < samples.length - half && !(Math.abs(w.reduce((t, v, i) => t + v * samples[n - half + i], 0) - s.value) <= 1e-9 * loud)) reasons.push(`sample ${n}: ${s.value} is not the weighted sum`);
  });
  // the first and the last window, their powers made to stand at right angles one by one, and the samples laid on them
  const dot = (a, b) => a.reduce((t, v, i) => t + v * b[i], 0), basis = [];
  for (let k = 0; k <= degree; k++) {
    let p = Array.from({ length: width }, (_, i) => ((i - half) / half) ** k);
    for (const q of [...basis, ...basis]) { const share = dot(p, q); p = p.map((v, i) => v - share * q[i]); }
    const size = Math.sqrt(dot(p, p));
    basis.push(p.map((v) => v / size));
  }
  for (const [from, first] of [[0, 0], [last, last + half]]) {
    const x = samples.slice(from, from + width), shares = basis.map((q) => dot(q, x));
    for (let n = first; n <= first + half; n++) if (!(Math.abs(basis.reduce((t, q, k) => t + shares[k] * q[n - from], 0) - value[n]) <= 1e-9 * loud)) reasons.push(`sample ${n}: ${value[n]} is not on the best fit of the window from ${from}`);
  }
  return { ok: reasons.length === 0, reasons };
}

/** Up to 200 samples between a thousandth and ten, a curve and two shares. */
export function randomCompressor(seed) {
  const r = rng(seed), to = (v, d) => Math.round(v * d) / d;
  return { samples: Array.from({ length: 1 + Math.floor(r() * 200) }, () => to((r() < 0.5 ? -1 : 1) * 10 ** (4 * r() - 3), 1e6)), threshold: to(50 * r() - 45, 10), ratio: to(1 + 19 * r() ** 2, 100), attack: to(0.99 * r(), 1000), release: to(0.99 * r(), 1000) };
}

/**
 * The gain is read off the samples and the values themselves, not off what the answer says of it. From one
 * sample to the next it has to go the share of the way that the curve and the direction give. Certifies
 * algoglyph.dynamic-range-compressor.
 */
export function certifyCompressor({ samples, threshold, ratio, attack, release }, ans) {
  const reasons = [], db = (v) => 20 * Math.log10(Math.abs(v));
  if (ans.steps?.length !== samples.length) return { ok: false, reasons: [`${ans.steps?.length} steps for ${samples.length} samples`] };
  let was = 0;
  ans.steps.forEach((s, n) => {
    const heard = db(samples[n]), down = heard - db(s.value), line = heard > threshold ? threshold + (heard - threshold) / ratio : heard, goal = heard - line;
    if (s.n !== n || !(Math.abs(s.level - heard) <= 1e-8) || !(Math.abs(s.asked - goal) <= 1e-8) || !(Math.abs(s.held - down) <= 1e-8) || Math.sign(s.value) !== Math.sign(samples[n])) reasons.push(`step ${n}: ${JSON.stringify(s)}; the sample is turned down by ${down}`);
    const kept = goal > was ? attack : release;
    if (!(Math.abs(down - goal - kept * (was - goal)) <= 1e-7)) reasons.push(`sample ${n}: turned down by ${down}, from ${was} on the way to ${goal}`);
    was = down;
  });
  return { ok: reasons.length === 0, reasons };
}

/** Up to 60 weights over nine powers of ten, some of them 0, and up to 80 numbers to draw by. */
export function randomAlias(seed) {
  const r = rng(seed), weights = Array.from({ length: 1 + Math.floor(r() * 60) }, () => (r() < 0.1 ? 0 : Number((10 ** (9 * r() - 3)).toPrecision(6))));
  if (!weights.some((w) => w > 0)) weights[0] = 1;
  return { weights, uniforms: Array.from({ length: Math.floor(r() * 80) }, () => Math.floor(r() * 1e6) / 1e6) };
}

/**
 * The table is emptied again: every column gives its two parts back to the entries, and each must end with its
 * weight. The draws are looked up by comparing with the edges of the columns. Certifies algoglyph.alias-method.
 */
export function certifyAlias({ weights, uniforms }, ans) {
  const n = weights.length, sum = weights.reduce((s, w) => s + w, 0), reasons = [], owed = weights.map((w) => (w / sum) * n);
  if (ans.keep?.length !== n || ans.alias?.length !== n || ans.steps?.length !== n || ans.drawn?.length !== uniforms.length) return { ok: false, reasons: ['the table, the steps or the draws are not of the size asked for'] };
  if (new Set(ans.steps.map((s) => s.column)).size !== n) reasons.push('a column is filled twice');
  for (const { column: c, keep, alias } of ans.steps) {
    if (keep !== ans.keep[c] || alias !== ans.alias[c] || !(keep >= 0 && keep <= 1) || !(alias in weights)) reasons.push(`column ${c}: ${keep} and ${alias}, the table has ${ans.keep[c]} and ${ans.alias[c]}`);
    owed[c] -= keep;
    owed[alias] -= 1 - keep;
  }
  owed.forEach((v, e) => { if (!(Math.abs(v) <= 1e-9 * n)) reasons.push(`entry ${e} is off its weight by ${v}`); });
  uniforms.forEach((u, k) => {
    const c = ans.keep.findLastIndex((_, i) => i <= u * n), want = u * n < c + ans.keep[c] ? c : ans.alias[c];
    if (ans.drawn[k] !== want && Math.abs(u * n - c - ans.keep[c]) > 1e-12 * n) reasons.push(`${u} draws ${want}, not ${ans.drawn[k]}`);
  });
  return { ok: reasons.length === 0, reasons };
}

/** Up to 120 samples of a signal and of one wanted, 1 to 12 weights, a rate that keeps the weights in bounds. */
export function randomLms(seed) {
  const r = rng(seed), n = 1 + Math.floor(r() * 120), taps = 1 + Math.floor(r() * 12), normalised = r() < 0.5, near = (v) => Math.round(1000 * v) / 1000;
  return { samples: Array.from({ length: n }, () => near(2 * r() - 1)), wanted: Array.from({ length: n }, () => near(2 * r() - 1)), taps, rate: near(normalised ? 1.8 * r() : (1.5 * r()) / taps), normalised };
}

/**
 * Read backwards: from the last weights every move is taken back, sample by sample. Each guess must then be the
 * answer of the weights before its move, and in the end nothing may be left of them. Certifies
 * algoglyph.lms-adaptive-filter.
 */
export function certifyLms({ samples, wanted, taps, rate, normalised }, ans) {
  const reasons = [], w = [...(ans.weights ?? [])];
  if (ans.steps?.length !== samples.length || w.length !== taps) return { ok: false, reasons: [`${ans.steps?.length} steps for ${samples.length} samples, ${w.length} weights of ${taps}`] };
  const size = ans.steps.reduce((m, s) => Math.max(m, Math.abs(s.error), Math.abs(s.guess)), 1);
  for (let n = samples.length - 1; n >= 0; n--) {
    const s = ans.steps[n], held = w.map((_, i) => samples[n - i] ?? 0), power = held.reduce((t, x) => t + x * x, 0);
    const step = normalised ? (power > 1e-12 ? rate / power : 0) : rate;
    held.forEach((x, i) => { w[i] -= step * s.error * x; });
    const guess = held.reduce((t, x, i) => t + x * w[i], 0);
    if (s.n !== n || !(Math.abs(s.power - power) <= 1e-9 * (1 + power)) || !(Math.abs(s.guess - guess) <= 1e-6 * size) || !(Math.abs(s.guess + s.error - wanted[n]) <= 1e-9 * size)) reasons.push(`sample ${n}: ${JSON.stringify(s)}; the weights before its move answer ${guess}`);
  }
  if (!w.every((v) => Math.abs(v) <= 1e-6 * size)) reasons.push(`the weights did not start at nothing but at ${w}`);
  return { ok: reasons.length === 0, reasons };
}

/** Up to 200 samples, a gain within nine tenths and a line of up to 30. */
export function randomAllpass(seed) {
  const r = rng(seed), loud = 10 ** Math.floor(4 * r());
  return { samples: Array.from({ length: 1 + Math.floor(r() * 200) }, () => Math.round(1000 * loud * (2 * r() - 1)) / 1000), gain: Math.round(1800 * r() - 900) / 1000, delay: 1 + Math.floor(r() * 30) };
}

/**
 * The filter run backwards in time undoes itself: the values, turned round and sent through the same recursion
 * from what the line still held, must give the samples. Certifies algoglyph.allpass-filter.
 */
export function certifyAllpass({ samples, gain, delay }, ans) {
  const n = samples.length, S = ans.steps, reasons = [], loud = Math.max(...samples.map(Math.abs)) / (1 - Math.abs(gain));
  if (S?.length !== n) return { ok: false, reasons: [`${S?.length} steps for ${n} samples`] };
  // what each place of the line held when the signal ended, newest use of every place
  const line = new Map();
  S.forEach((s, k) => line.set(k % delay, s.fed));
  const held = (1 - gain * gain) * [...line.values()].reduce((t, v) => t + v * v, 0);
  for (let k = n - 1; k >= 0; k--) {
    const fed = line.get(k % delay), end = S[k].value + gain * fed, x = fed - gain * end;
    if (S[k].n !== k || !(Math.abs(x - samples[k]) <= 1e-6 * loud) || !(Math.abs(S[k].end - end) <= 1e-6 * loud) || !(Math.abs(S[k].fed - fed) <= 1e-6 * loud)) reasons.push(`sample ${k}: undone it gives ${x}, not ${samples[k]}`);
    line.set(k % delay, S[k].end);
  }
  if (![...line.values()].every((v) => Math.abs(v) <= 1e-6 * loud)) reasons.push('the line did not start empty');
  if (!(Math.abs(held - ans.held) <= 1e-9 * (held + loud * loud))) reasons.push(`${ans.held} is said to be held, the line has ${held}`);
  return { ok: reasons.length === 0, reasons };
}

/** Up to 200 samples, both gains within nine tenths and a line of up to 30. */
export function randomComb(seed) {
  const r = rng(seed), loud = 10 ** Math.floor(4 * r()), gain = () => Math.round(1800 * r() - 900) / 1000;
  return { samples: Array.from({ length: 1 + Math.floor(r() * 200) }, () => Math.round(1000 * loud * (2 * r() - 1)) / 1000), forward: gain(), back: gain(), delay: 1 + Math.floor(r() * 30) };
}

/**
 * A comb undoes a comb: the values are sent through the one with the gains exchanged and turned round, and the
 * samples must come back, with the same line inside. Certifies algoglyph.comb-filter.
 */
export function certifyComb({ samples, forward, back, delay }, ans) {
  const S = ans.steps, reasons = [], tol = (1e-6 * Math.max(...samples.map(Math.abs))) / (1 - Math.abs(back));
  if (S?.length !== samples.length) return { ok: false, reasons: [`${S?.length} steps for ${samples.length} samples`] };
  const line = [];
  S.forEach((s, n) => {
    const end = line[n - delay] ?? 0, fed = s.value - forward * end, x = fed - back * end;
    line.push(fed);
    if (s.n !== n || !(Math.abs(x - samples[n]) <= tol) || !(Math.abs(s.end - end) <= tol) || !(Math.abs(s.fed - fed) <= tol)) reasons.push(`sample ${n}: undone it gives ${x}, not ${samples[n]}`);
  });
  if (ans.peak !== Math.max(...S.map((s) => Math.abs(s.value)))) reasons.push(`${ans.peak} is not the largest value`);
  return { ok: reasons.length === 0, reasons };
}

/** Up to 150 samples, 1 to 4 combs and up to 2 allpass filters with delays of up to 25. */
export function randomReverb(seed) {
  const r = rng(seed), loud = 10 ** Math.floor(4 * r()), some = (least, most) => Array.from({ length: least + Math.floor((most - least + 1) * r()) }, () => 1 + Math.floor(25 * r()));
  return { samples: Array.from({ length: 1 + Math.floor(r() * 150) }, () => Math.round(1000 * loud * (2 * r() - 1)) / 1000), combs: some(1, 4), allpasses: some(0, 2), decay: Math.round(990 * r()) / 1000, gain: Math.round(1800 * r() - 900) / 1000 };
}

/**
 * Multiplied out: with every loop's denominator brought to the other side nothing is fed back any more, and both
 * sides are plain sums of samples; they must agree. Certifies algoglyph.schroeder-reverb.
 */
export function certifyReverb({ samples, combs, allpasses, decay, gain }, ans) {
  const S = ans.steps, reasons = [];
  if (S?.length !== samples.length) return { ok: false, reasons: [`${S?.length} steps for ${samples.length} samples`] };
  // now `a` times the signal and `b` times the one of d samples ago
  const tap = (v, a, b, d) => v.map((x, n) => a * x + b * (v[n - d] ?? 0));
  const agree = (left, right, what) => {
    const tol = 1e-8 * Math.max(1e-300, ...left.map(Math.abs), ...right.map(Math.abs), ...samples.map(Math.abs));
    const n = left.findIndex((v, i) => !(Math.abs(v - right[i]) <= tol));
    if (n >= 0) reasons.push(`${what}, sample ${n}: ${left[n]} on one side and ${right[n]} on the other`);
  };
  const rings = S.map((s) => s.ring), values = S.map((s) => s.value), g = combs.map((d) => decay ** d);
  const right = combs.map((_, i) => combs.reduce((v, d, j) => (j === i ? v : tap(v, 1, -g[j], d)), samples));
  agree(combs.reduce((v, d, i) => tap(v, 1, -g[i], d), rings).map((v) => v * combs.length), samples.map((_, n) => right.reduce((t, v) => t + v[n], 0)), 'the combs');
  agree(allpasses.reduce((v, d) => tap(v, 1, -gain, d), values), allpasses.reduce((v, d) => tap(v, -gain, 1, d), rings), 'the allpass filters');
  if (!S.every((s, n) => s.n === n)) reasons.push('the samples are out of order');
  if (ans.gains?.length !== g.length || !g.every((v, i) => Math.abs(ans.gains[i] - v) <= 1e-12)) reasons.push(`gains ${ans.gains}, the decay gives ${g}`);
  if (decay > 0 ? !(Math.abs(ans.tail * Math.log10(decay) + 3) <= 1e-9) : ans.tail !== 0) reasons.push(`${ans.tail} samples are not 60 dB`);
  return { ok: reasons.length === 0, reasons };
}

/** Up to 200 samples, a delay of up to 40 that sweeps, both gains within nine tenths. */
export function randomFlanger(seed) {
  const r = rng(seed), loud = 10 ** Math.floor(4 * r()), near = (v) => Math.round(1000 * v) / 1000;
  return { samples: Array.from({ length: 1 + Math.floor(r() * 200) }, () => near(loud * (2 * r() - 1))), delay: near(1 + 15 * r()), sweep: near(25 * r()), period: 2 + Math.floor(150 * r()), mix: near(2 * r() - 1), feedback: near(1.8 * r() - 0.9) };
}

/**
 * The line is run the other way: random weights on the copies are carried back in time through the moving
 * delay to the samples. The copies weighed by them must weigh what the samples do by the weights carried back,
 * three times over, and each sum must hold at its own sample. Certifies algoglyph.flanger-chorus.
 */
export function certifyFlanger({ samples, delay, sweep, period, mix, feedback }, ans) {
  const S = ans.steps, count = samples.length, reasons = [], loud = Math.max(...samples.map(Math.abs)) + 1e-9;
  if (S?.length !== count) return { ok: false, reasons: [`${S?.length} steps for ${count} samples`] };
  const late = samples.map((_, n) => delay + sweep * (1 - Math.abs(1 - (2 * (n % period)) / period)));
  S.forEach((s, n) => {
    if (s.n !== n || !(Math.abs(s.late - late[n]) <= 1e-9 * (1 + late[n]))) reasons.push(`sample ${n}: a delay of ${s.late}, not ${late[n]}`);
    if (!(Math.abs(s.fed - samples[n] - feedback * s.copy) <= 1e-9 * (loud + Math.abs(s.copy)))) reasons.push(`sample ${n}: ${s.fed} is not what is fed in`);
    if (!(Math.abs(s.value - samples[n] - mix * s.copy) <= 1e-9 * (loud + Math.abs(s.copy)))) reasons.push(`sample ${n}: ${s.value} is not the sound and its copy`);
  });
  for (let q = 1; q <= 3; q++) {
    const r = rng(q), weight = samples.map(() => 1 + r()), back = new Array(count).fill(0);
    for (let n = count - 1; n >= 0; n--) {
      const w = weight[n] + feedback * back[n], whole = Math.floor(late[n]), part = late[n] - whole;
      if (n >= whole) back[n - whole] += (1 - part) * w;
      if (n > whole) back[n - whole - 1] += part * w;
    }
    const copies = S.reduce((t, s, n) => t + weight[n] * s.copy, 0), sound = samples.reduce((t, x, n) => t + back[n] * x, 0);
    if (!(Math.abs(copies - sound) <= 1e-8 * loud * count / (1 - Math.abs(feedback)))) reasons.push(`the copies weigh ${copies}, the sound carried back ${sound}`);
  }
  if (ans.longest !== Math.max(...S.map((s) => s.late))) reasons.push(`${ans.longest} is not the longest delay`);
  return { ok: reasons.length === 0, reasons };
}

/** Up to 200 samples through 1 to 12 stages, the gain within nine tenths and sweeping. */
export function randomPhaser(seed) {
  const r = rng(seed), loud = 10 ** Math.floor(4 * r()), near = (v) => Math.round(1000 * v) / 1000, low = near(1.8 * r() - 0.9);
  return { samples: Array.from({ length: 1 + Math.floor(r() * 200) }, () => near(loud * (2 * r() - 1))), stages: 1 + Math.floor(12 * r()), low, high: near(low + (0.9 - low) * r()), period: 2 + Math.floor(150 * r()), mix: near(2 * r() - 1) };
}

/**
 * The energy of every single sample is accounted for: walked back from what the stages hold at the end, each
 * sample must come out of the front of the chain, and what it brought in must be what went out and what the
 * stages gained, times one less the squared gain. Certifies algoglyph.allpass-phaser.
 */
export function certifyPhaser({ samples, stages, low, high, period, mix }, ans) {
  const S = ans.steps, reasons = [], energy = (v) => v.reduce((t, u) => t + u * u, 0);
  if (S?.length !== samples.length || ans.kept?.length !== stages) return { ok: false, reasons: [`${S?.length} steps for ${samples.length} samples, ${ans.kept?.length} stages of ${stages}`] };
  const loud = Math.max(...samples.map(Math.abs)) / (1 - Math.max(Math.abs(low), Math.abs(high)));
  let kept = [...ans.kept];
  for (let n = samples.length - 1; n >= 0; n--) {
    const g = low + (high - low) * (1 - Math.abs(1 - (2 * (n % period)) / period)), before = [...kept];
    let v = S[n].chain;
    for (let s = stages - 1; s >= 0; s--) {
      before[s] = v + g * kept[s];
      v = kept[s] - g * before[s];
    }
    if (S[n].n !== n || !(Math.abs(S[n].gain - g) <= 1e-9)) reasons.push(`sample ${n}: a gain of ${S[n].gain}, not ${g}`);
    if (!(Math.abs(v - samples[n]) <= 1e-6 * loud)) reasons.push(`sample ${n}: walked back the chain gives ${v}, not ${samples[n]}`);
    if (!(Math.abs(samples[n] ** 2 - S[n].chain ** 2 - (1 - g * g) * (energy(kept) - energy(before))) <= 1e-6 * stages * loud * loud)) reasons.push(`sample ${n}: its energy is not accounted for`);
    if (!(Math.abs(S[n].value - samples[n] - mix * S[n].chain) <= 1e-9 * loud)) reasons.push(`sample ${n}: ${S[n].value} is not the sound and the chain`);
    kept = before;
  }
  if (!kept.every((v) => Math.abs(v) <= 1e-6 * loud)) reasons.push(`the stages did not start empty but with ${kept}`);
  return { ok: reasons.length === 0, reasons };
}

/** Up to 50 bars of very uneven widths and weights, some of them empty, and up to 80 numbers to draw by. */
export function randomInverse(seed) {
  const r = rng(seed), n = 1 + Math.floor(r() * 50), edges = [Math.round(200 * r() - 100)];
  while (edges.length <= n) edges.push(edges[edges.length - 1] + Number((10 ** (3 * r() - 2)).toPrecision(3)));
  const weights = Array.from({ length: n }, () => (r() < 0.2 ? 0 : Number((10 ** (6 * r() - 3)).toPrecision(6))));
  if (!weights.some((w) => w > 0)) weights[0] = 1;
  return { edges, weights, uniforms: Array.from({ length: Math.floor(r() * 80) }, () => Math.floor(r() * 1e6) / 1e6) };
}

/**
 * The bars are emptied from the right: what lies beyond a value is added up from the last bar back, and with
 * the number it must make up the whole. Certifies algoglyph.inverse-transform-sampling.
 */
export function certifyInverse({ edges, weights, uniforms }, ans) {
  const n = weights.length, reasons = [], beyond = new Array(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i--) beyond[i] = beyond[i + 1] + weights[i];
  const all = beyond[0], tol = 1e-8;
  if (ans.steps?.length !== uniforms.length || ans.sums?.length !== n + 1) return { ok: false, reasons: ['the steps or the sums are not as many as asked for'] };
  ans.sums.forEach((s, i) => { if (!(Math.abs(s + beyond[i] - all) <= tol * all)) reasons.push(`${s} before edge ${i} and ${beyond[i]} beyond it are not ${all}`); });
  ans.steps.forEach(({ u, bar, within, value }, k) => {
    if (u !== uniforms[k] || !(weights[bar] > 0) || !(value >= edges[bar] && value <= edges[bar + 1])) { reasons.push(`step ${k}: ${value} from ${u} is not in bar ${bar}, or that has no weight`); return; }
    const right = (edges[bar + 1] - value) / (edges[bar + 1] - edges[bar]);
    if (!(Math.abs(right + within - 1) <= tol)) reasons.push(`step ${k}: ${within} of the bar before the value and ${right} after it`);
    if (!(Math.abs(u + (beyond[bar + 1] + weights[bar] * right) / all - 1) <= tol)) reasons.push(`step ${k}: ${u} and what lies beyond ${value} are not the whole`);
  });
  return { ok: reasons.length === 0, reasons };
}

/** A curve through 2 to 40 heights, a box up to three times as high, and up to 60 tries. */
export function randomRejection(seed) {
  const r = rng(seed), near = (v) => Number(v.toPrecision(5)), scale = 10 ** Math.floor(5 * r() - 2);
  const heights = Array.from({ length: 2 + Math.floor(r() * 39) }, () => (r() < 0.1 ? 0 : near(scale * r())));
  if (!heights.some((h) => h > 0)) heights[0] = scale;
  const low = Math.round(200 * r() - 100);
  return { heights, bound: Math.max(...heights) * (r() < 0.3 ? 1 : 1 + Math.floor(3 * r())), low, high: low + 1 + Math.floor(50 * r()), uniforms: Array.from({ length: 2 * Math.floor(r() * 60) }, () => Math.floor(r() * 1e6) / 1e6) };
}

/**
 * Every try is read back from its place and height to its two numbers, and the curve over it is mixed from the
 * two heights beside it; the area is that of the box less what lies above the curve. Certifies
 * algoglyph.rejection-sampling.
 */
export function certifyRejection({ heights, bound, low, high, uniforms }, ans) {
  const reasons = [], n = heights.length - 1, S = ans.steps, tol = 1e-8;
  if (S?.length * 2 !== uniforms.length) return { ok: false, reasons: [`${S?.length} tries for ${uniforms.length} numbers`] };
  let above = 0;
  for (let i = 0; i < n; i++) above += (2 * bound - heights[i] - heights[i + 1]) / 2;
  if (!(Math.abs(ans.chance - 1 + above / (n * bound)) <= tol)) reasons.push(`the chance is ${ans.chance}, ${above / (n * bound)} of the box is above the curve`);
  S.forEach(({ x, y, top, kept }, k) => {
    const s = (x - low) / (high - low), z = uniforms[2 * k] * n, i = Math.min(Math.trunc(z), n - 1), part = z - i, over = (1 - part) * heights[i] + part * heights[i + 1];
    if (!(Math.abs(s - uniforms[2 * k]) <= tol) || !(Math.abs(y / bound - uniforms[2 * k + 1]) <= tol)) reasons.push(`try ${k} goes back to ${s} and ${y / bound}, not to its numbers`);
    if (!(Math.abs(top - over) <= tol * bound)) reasons.push(`try ${k}: the curve is ${over} high, not ${top}`);
    if (kept !== uniforms[2 * k + 1] * bound < over && Math.abs(uniforms[2 * k + 1] * bound - over) > tol * bound) reasons.push(`try ${k} is ${kept ? 'kept above' : 'thrown away below'} the curve`);
  });
  const left = [...(ans.drawn ?? [])];
  for (const s of S) if (s.kept && left.shift() !== s.x) reasons.push(`${s.x} was kept and is not drawn in its turn`);
  if (left.length) reasons.push(`${left.length} values were drawn from no try`);
  return { ok: reasons.length === 0, reasons };
}

/** Up to forty values, some of them without weight in the target, and 2 to 120 numbers to draw by. */
export function randomImportance(seed) {
  const r = rng(seed), n = 1 + Math.floor(r() * 40), some = () => Number((10 ** (3 * r() - 1)).toPrecision(5));
  const proposal = Array.from({ length: n }, some), target = proposal.map(() => (r() < 0.2 ? 0 : some()));
  if (!target.some((p) => p > 0)) target[0] = 1;
  return { values: proposal.map(() => Math.round(2000 * r() - 1000) / 100), target, proposal, uniforms: Array.from({ length: 2 + Math.floor(r() * 119) }, () => Math.floor(r() * 1e6) / 1e6) };
}

/**
 * The entries are found by sorting the numbers and laying them along the line once; the figures by sums over
 * pairs of draws, which need no mean. Certifies algoglyph.importance-sampling.
 */
export function certifyImportance({ values, target, proposal, uniforms }, ans) {
  const n = uniforms.length, reasons = [], S = ans.steps, P = target.reduce((s, v) => s + v, 0), Q = proposal.reduce((s, v) => s + v, 0);
  if (S?.length !== n) return { ok: false, reasons: [`${S?.length} draws for ${n} numbers`] };
  let entry = 0, end = proposal[0];
  for (const k of uniforms.map((_, k) => k).sort((a, b) => uniforms[a] - uniforms[b])) {
    while (entry < values.length - 1 && uniforms[k] * Q >= end) end += proposal[++entry];
    const s = S[k], edge = [end, end - proposal[entry]].some((e) => Math.abs(uniforms[k] * Q - e) <= 1e-9 * Q);
    if (s.entry !== entry && !edge) reasons.push(`${uniforms[k]} draws the entry ${entry}, not ${s.entry}`);
    if (s.value !== values[s.entry] || !(Math.abs(s.weight * proposal[s.entry] * P - target[s.entry] * Q) <= 1e-9 * P * Q)) reasons.push(`draw ${k} counts ${s.weight} times ${s.value}`);
  }
  // from here on only what the draws say of themselves
  const x = S.map((s) => s.weight * s.value), size = x.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-12);
  S.forEach((s, k) => { if (!(Math.abs(s.estimate * (k + 1) - (k ? S[k - 1].estimate * k : 0) - x[k]) <= 1e-9 * size * (k + 1))) reasons.push(`the estimate after draw ${k} does not follow from the one before`); });
  let pairs = 0, cross = 0, own = 0, heavy = 0;
  S.forEach((a, k) => {
    own += a.weight ** 2;
    heavy += a.weight;
    for (let l = 0; l < k; l++) { pairs += (x[k] - x[l]) ** 2; cross += 2 * a.weight * S[l].weight; }
  });
  if (ans.estimate !== S[n - 1].estimate && !(Math.abs(ans.estimate - S[n - 1].estimate) <= 1e-9 * size)) reasons.push('the estimate is not the last one of the draws');
  if (!(Math.abs(ans.error ** 2 * n * n * (n - 1) - pairs) <= 1e-7 * size * size * n * n)) reasons.push(`the error ${ans.error} is not that of the draws`);
  if (!(Math.abs(ans.effective * own - own - cross) <= 1e-9 * (n + 1) * own)) reasons.push(`${ans.effective} draws of equal weight, by pairs ${1 + cross / own}`);
  if (!(Math.abs(ans.normalised * heavy - ans.estimate * n) <= 1e-9 * size * n)) reasons.push('the normalised estimate is not the estimate by the weights');
  if (own === 0 && (ans.effective !== 0 || ans.normalised !== 0)) reasons.push('draws without weight count for something');
  return { ok: reasons.length === 0, reasons };
}

/** Up to 200 samples, a pull that stands still or jumps in every sample, and a damping of up to 3. */
export function randomSvf(seed) {
  const r = rng(seed), loud = 10 ** Math.floor(4 * r()), n = 1 + Math.floor(r() * 200), pull = () => Math.round(1000 * 10 ** (3 * r() - 2)) / 1000;
  return { samples: Array.from({ length: n }, () => Math.round(1000 * loud * (2 * r() - 1)) / 1000), pulls: Array.from({ length: r() < 0.5 ? 1 : n }, pull), damping: Math.round(3000 * r()) / 1000 };
}

/**
 * Nothing is solved: the answer is put into the equations of the loop. The parts make the sample, band and low
 * are trapezium sums, and the energy pays for itself. Certifies algoglyph.state-variable-filter.
 */
export function certifySvf({ samples, pulls, damping }, ans) {
  const S = ans.steps, reasons = [];
  if (S?.length !== samples.length) return { ok: false, reasons: [`${S?.length} steps for ${samples.length} samples`] };
  let was = { low: 0, band: 0, high: 0, energy: 0 }, before = 0, size = 0;
  S.forEach((s, n) => {
    const g = pulls[pulls.length === 1 ? 0 : n], x = samples[n];
    size = Math.max(size, Math.abs(x), Math.sqrt(Math.abs(was.energy)), Math.abs(g * was.high));
    const off = {
      'the parts': s.high + damping * s.band + s.low - x,
      band: s.band - g * s.high - was.band - before * was.high,
      low: s.low - g * s.band - was.low - before * was.band,
      'the energy': (s.energy - (s.band + g * s.high) ** 2 - (s.low + g * s.band) ** 2) / (size || 1),
      'the balance': (s.energy - was.energy - 4 * g * s.band * (x - damping * s.band)) / (size || 1),
    };
    for (const [what, by] of Object.entries(off)) if (!(Math.abs(by) <= 1e-8 * (1 + g) * size)) reasons.push(`sample ${n}: ${what} is off by ${by}`);
    if (s.n !== n || !(Math.abs(Math.tan(Math.PI * s.share) - g) <= 1e-8 * (1 + g * g))) reasons.push(`sample ${n}: ${s.share} of the rate is not a pull of ${g}`);
    was = s;
    before = g;
  });
  return { ok: reasons.length === 0, reasons };
}

/** Up to 200 samples beyond a segment of 2 to 64, any hop from a quarter of it, either window. */
export function randomWelch(seed) {
  const r = rng(seed), segment = 2 ** (1 + Math.floor(6 * r())), loud = 10 ** Math.floor(4 * r());
  return { samples: Array.from({ length: segment + Math.floor(200 * r()) }, () => Math.round(1000 * loud * (2 * r() - 1)) / 1000), rate: Math.round(1000 * 10 ** (6 * r())) / 1000, segment, hop: Math.max(1, Math.ceil(segment * (0.25 + 0.75 * r()))), window: r() < 0.5 ? 'hann' : 'rect' };
}

/**
 * Every frequency is counted alone, by Goertzel's recursion over each segment, without a transform; the powers
 * are added up from the samples. Certifies algoglyph.welch-psd.
 */
export function certifyWelch({ samples, rate, segment, hop, window }, ans) {
  const w = Array.from({ length: segment }, (_, i) => (window === 'hann' ? Math.sin((Math.PI * i) / segment) ** 2 : 1)), energy = w.reduce((s, v) => s + v * v, 0);
  const count = Math.floor((samples.length - segment) / hop) + 1, half = segment / 2, reasons = [], sums = new Array(half + 1).fill(0);
  if (ans.steps?.length !== count || ans.density?.length !== half + 1) return { ok: false, reasons: [`${ans.steps?.length} segments and ${ans.density?.length} frequencies, not ${count} and ${half + 1}`] };
  let mean = 0;
  ans.steps.forEach((s, n) => {
    const y = w.map((v, i) => v * samples[n * hop + i]), own = y.reduce((t, v) => t + v * v, 0) / energy;
    const sizes = sums.map((_, k) => {
      const c = 2 * Math.cos((2 * Math.PI * k) / segment);
      let a = 0, b = 0;
      for (const v of y) [a, b] = [v + c * a - b, a];
      return (k === 0 || k === half ? 1 : 2) * (a * a + b * b - c * a * b);
    });
    sizes.forEach((v, k) => { sums[k] += v; });
    mean += own / count;
    if (s.n !== n || s.start !== n * hop || !(Math.abs(s.power - own) <= 1e-9 * own)) reasons.push(`segment ${n} from ${s.start} with the power ${s.power}, its samples have ${own}`);
    if (!(sizes[s.strongest] >= Math.max(...sizes) - 1e-7 * own * energy * segment)) reasons.push(`segment ${n} is not strongest at place ${s.strongest}`);
  });
  sums.forEach((v, k) => { if (!(Math.abs(ans.density[k] * rate - v / (energy * count)) <= 1e-8 * mean * segment)) reasons.push(`the density at place ${k} is ${ans.density[k]}, not ${v / (rate * energy * count)}`); });
  if (!(Math.abs(ans.power - mean) <= 1e-9 * mean)) reasons.push(`the power is ${ans.power}, not ${mean}`);
  return { ok: reasons.length === 0, reasons };
}

/** A filter that settles, of an order up to 8, any polynomial above it, and a pull from 0.01 to 100. */
export function randomBilinear(seed) {
  const r = rng(seed), order = 1 + Math.floor(r() * 8), times = (p, q) => p.reduce((s, v, i) => { q.forEach((w, j) => { s[i + j] = (s[i + j] ?? 0) + v * w; }); return s; }, []);
  let below = [1];
  while (below.length <= order) below = times(below, below.length === order || r() < 0.4 ? [0.1 + 3 * r(), 1] : [0.1 + 4 * r(), 2 * r(), 1]);
  return { above: Array.from({ length: 1 + Math.floor(r() * (order + 1)) }, () => Math.round(2000 * r() - 1000) / 100), below, pull: Math.round(1e4 * 10 ** (4 * r() - 2)) / 1e4 };
}

/**
 * Read backwards: what a power added is each polynomial less the one before it times 1 - q, and that must be the
 * coefficient of the power times pull (1 + q) to the powers done, the row of the triangle of Pascal. A constant
 * and the fastest swing are then sent through both filters. Certifies algoglyph.bilinear-transform.
 */
export function certifyBilinear({ above, below, pull }, ans) {
  const m = below.length - 1, S = ans.steps, reasons = [];
  if (S?.length !== ((m + 1) * (m + 2)) / 2 || ans.top?.length !== m + 1 || ans.low?.length !== m + 1) return { ok: false, reasons: [`${S?.length} steps, ${ans.top?.length} and ${ans.low?.length} coefficients for an order of ${m}`] };
  let before = [], pascal = [1], at = 0;
  for (let done = 0; done <= m; done++) {
    const now = S.slice(at, at + done + 1), power = m - done;
    at += done + 1;
    for (const [key, p] of [['top', above], ['low', below]]) {
      const size = now.reduce((s, u) => s + Math.abs(u[key]), 0) + before.reduce((s, u) => s + 2 * Math.abs(u[key]), 0);
      now.forEach((u, i) => {
        const added = u[key] - (before[i]?.[key] ?? 0) + (before[i - 1]?.[key] ?? 0), want = (p[power] ?? 0) * pull ** done * pascal[i];
        if (u.power !== power || u.place !== i || !(Math.abs(added - want) <= 1e-10 * (size + Math.abs(want)))) reasons.push(`power ${power}, place ${i}: ${added} was added to ${key}, not ${want}`);
      });
    }
    before = now;
    pascal = [...pascal, 0].map((v, i) => v + (pascal[i - 1] ?? 0));
  }
  before.forEach((u, i) => { for (const key of ['top', 'low']) if (!(Math.abs(ans[key][i] * before[0].low - u[key]) <= 1e-10 * Math.abs(u[key]))) reasons.push(`${key} ${i} is ${ans[key][i]}, not ${u[key]} over ${before[0].low}`); });
  const sum = (p, sign) => p.reduce((s, v, i) => s + v * sign ** i, 0), size = (p) => p.reduce((s, v) => s + Math.abs(v), 0);
  for (const [sign, a, b] of [[1, above[0], below[0]], [-1, above[m] ?? 0, below[m]]]) {
    if (!(Math.abs(sum(ans.top, sign) * b - sum(ans.low, sign) * a) <= 1e-9 * (size(ans.top) * b + size(ans.low) * Math.abs(a)))) reasons.push(sign > 0 ? 'a constant does not pass as in the analog filter' : 'the fastest swing does not pass as an endless frequency in the analog filter');
  }
  return { ok: reasons.length === 0, reasons };
}

/** Up to 60 samples and up to 4 sections whose poles lie within 0.9 of the middle of the circle. */
export function randomFiltfilt(seed) {
  const r = rng(seed), some = () => Math.round(200 * r() - 100) / 100;
  const sections = Array.from({ length: 1 + Math.floor(4 * r()) }, () => { const far = 0.9 * r(), turn = Math.PI * r(); return [some(), some(), some(), -2 * far * Math.cos(turn), far * far]; });
  return { samples: Array.from({ length: 1 + Math.floor(60 * r()) }, some), sections, settled: r() < 0.5 };
}

/**
 * All sections multiplied out into one long recursion, and each pass put into it: at every sample the outputs
 * weighed by the lower polynomial must be the inputs weighed by the upper one. Before the start stand silence or
 * the constant and what the filter makes of it. Nothing is filtered. Certifies algoglyph.zero-phase-filtfilt.
 */
export function certifyFiltfilt({ samples, sections, settled }, ans) {
  const S = ans.steps, reasons = [];
  if (S?.length !== samples.length || S.some((s, n) => s.n !== n)) return { ok: false, reasons: [`${S?.length} steps for ${samples.length} samples, or not in their order`] };
  const times = (p, q) => p.reduce((s, v, i) => { q.forEach((w, j) => { s[i + j] = (s[i + j] ?? 0) + v * w; }); return s; }, []);
  const upper = sections.reduce((p, s) => times(p, s.slice(0, 3)), [1]), lower = sections.reduce((p, s) => times(p, [1, s[3], s[4]]), [1]);
  const sum = (p) => p.reduce((s, v) => s + v, 0), size = (p) => p.reduce((s, v) => s + Math.abs(v), 0), high = (x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const forward = S.map((s) => s.forward), value = S.map((s) => s.value);
  for (const [name, x, y] of [['forward', samples, forward], ['value', [...forward].reverse(), [...value].reverse()]]) {
    const was = settled ? x[0] : 0, gave = (was * sum(upper)) / sum(lower), tol = 1e-9 * (size(upper) * high(x) + size(lower) * Math.max(high(y), Math.abs(gave)));
    for (let n = 0; n < x.length; n++) {
      const [a, b] = [upper.reduce((s, v, k) => s + v * (x[n - k] ?? was), 0), lower.reduce((s, v, k) => s + v * (y[n - k] ?? gave), 0)];
      if (!(Math.abs(a - b) <= tol)) reasons.push(`${name}, sample ${n} of its pass: the outputs weigh ${b}, the inputs ${a}`);
    }
  }
  const energy = forward.reduce((s, v) => s + v * v, 0);
  if (!(Math.abs(ans.energy - energy) <= 1e-9 * energy)) reasons.push(`an energy of ${ans.energy}, the forward pass has ${energy}`);
  return { ok: reasons.length === 0, reasons };
}

/** Up to 300 samples, up to 40 taps, and a transform 2 to 8 times as long. */
export function randomOverlapAdd(seed) {
  const r = rng(seed), loud = 10 ** Math.floor(4 * r()), some = (most, by) => Array.from({ length: 1 + Math.floor(most * r()) }, () => Math.round(1000 * by * (2 * r() - 1)) / 1000);
  const taps = some(40, 1);
  return { samples: some(300, loud), taps, size: 2 ** (Math.ceil(Math.log2(2 * taps.length)) + Math.floor(2 * r())) };
}

/**
 * Taken back: every sample's echo is subtracted from the values in turn, and nothing may be left. The blocks
 * must follow each other, and at the first place of each the values must be what it found and what it added.
 * Certifies algoglyph.overlap-add-convolution.
 */
export function certifyOverlapAdd({ samples, taps, size }, ans) {
  const rest = [...(ans.values ?? [])], S = ans.steps, hop = size - taps.length + 1, reasons = [];
  if (rest.length !== samples.length + taps.length - 1 || !Array.isArray(S)) return { ok: false, reasons: [`${rest.length} values for ${samples.length} samples and ${taps.length} taps`] };
  const tol = 1e-9 * taps.reduce((s, h) => s + Math.abs(h), 0) * Math.max(...samples.map(Math.abs)), starts = new Map(S.map((s) => [s.from, s]));
  samples.forEach((x, n) => {
    const s = starts.get(n);
    // the echoes before are gone: here only this sample's first tap is left, and that is what a block adds
    if (s && (!(Math.abs(s.added - rest[n]) <= tol) || !(Math.abs(s.tail + s.added - ans.values[n]) <= tol))) reasons.push(`the block at ${n} finds ${s.tail} and adds ${s.added}`);
    taps.forEach((h, i) => { rest[n + i] -= h * x; });
  });
  const left = rest.findIndex((v) => !(Math.abs(v) <= tol));
  if (left >= 0) reasons.push(`${rest[left]} is left at ${left}`);
  let at = 0;
  S.forEach((s, k) => { if (s.block !== k || s.from !== at || s.taken !== Math.min(hop, samples.length - at)) reasons.push(`block ${k}: ${s.taken} from ${s.from}`); at += s.taken; });
  if (at !== samples.length) reasons.push(`${at} samples were taken`);
  return { ok: reasons.length === 0, reasons };
}

/** Up to 200 samples in frames of 4 to 32, a quieter start, and one time in four nothing to take away. */
export function randomSpectralSubtraction(seed) {
  const r = rng(seed), frame = 2 ** (2 + Math.floor(4 * r())), quiet = frame + Math.floor(40 * r()), round = (v) => Math.round(1000 * v) / 1000;
  return { samples: Array.from({ length: quiet + Math.floor(100 * r()) }, (_, n) => round((n < quiet ? 1 : 10) * (2 * r() - 1))), frame, quiet, over: r() < 0.25 ? 0 : round(3 * r()), floor: round(r() / 2) };
}

/**
 * Frame by frame in complex numbers folded in half again and again: every frame is transformed by splitting it
 * into its even and odd places, weakened, and turned back by the same splitting of its conjugate. The energy is
 * summed from the samples of the frame, before and after, and not from its frequencies (Parseval). Certifies
 * algoglyph.spectral-subtraction.
 */
export function certifySpectralSubtraction({ samples, frame, quiet, over, floor }, ans) {
  const half = frame / 2, S = ans.steps, V = ans.values, N = ans.noise, reasons = [];
  const split = (z) => {
    if (z.length === 1) return z;
    const even = split(z.filter((_, i) => i % 2 === 0)), odd = split(z.filter((_, i) => i % 2 === 1));
    const turned = odd.map(([a, b], k) => { const w = (-2 * Math.PI * k) / z.length, c = Math.cos(w), s = Math.sin(w); return [a * c - b * s, a * s + b * c]; });
    return [...even.map(([a, b], k) => [a + turned[k][0], b + turned[k][1]]), ...even.map(([a, b], k) => [a - turned[k][0], b - turned[k][1]])];
  };
  const starts = [];
  for (let from = -half; from < samples.length; from += half) starts.push(from);
  if (!Array.isArray(S) || S.length !== starts.length || V?.length !== samples.length || N?.length !== half + 1) return { ok: false, reasons: [`${S?.length} frames, ${V?.length} values and ${N?.length} frequencies for ${samples.length} samples`] };
  const loud = Math.max(...samples.map(Math.abs)), near = (a, b, tol) => Math.abs(a - b) <= tol, energy = (z) => z.reduce((s, [a, b]) => s + a * a + b * b, 0);
  const frames = starts.map((from) => Array.from({ length: frame }, (_, i) => [((1 - Math.cos((2 * Math.PI * i) / frame)) / 2) * (samples[from + i] ?? 0), 0])), bins = frames.map(split);
  const heard = bins.filter((_, j) => starts[j] >= 0 && starts[j] + frame <= quiet);
  const noise = Array.from({ length: half + 1 }, (_, k) => heard.reduce((s, z) => s + Math.hypot(...z[k]), 0) / heard.length);
  noise.forEach((v, k) => { if (!near(N[k], v, 1e-9 * frame * loud)) reasons.push(`frequency ${k} has ${N[k]} of noise, not ${v}`); });
  const sum = samples.map(() => 0);
  bins.forEach((z, j) => {
    const kept = z.map(([a, b], k) => { const m = Math.hypot(a, b), g = m > 0 ? Math.max(floor, 1 - (over * noise[Math.min(k, frame - k)]) / m) : 1; return [g * a, -g * b]; });
    const back = split(kept).map(([a, b]) => [a / frame, -b / frame]), s = S[j];
    back.forEach(([a], i) => { if (starts[j] + i >= 0 && starts[j] + i < sum.length) sum[starts[j] + i] += a; });
    if (s.frame !== j || s.from !== starts[j] || !near(s.before, energy(frames[j]), 1e-8 * frame * loud ** 2) || !near(s.after, energy(back), 1e-8 * frame * loud ** 2)) reasons.push(`frame ${j} from ${s.from}: ${s.before} before and ${s.after} after`);
  });
  sum.forEach((v, n) => { if (!near(V[n], v, 1e-8 * loud) || (over === 0 && !near(V[n], samples[n], 1e-8 * loud))) reasons.push(`value ${n} is ${V[n]}, not ${v}`); });
  return { ok: reasons.length === 0, reasons };
}

/** A ring of 2 to 24 weights over six powers of ten, some of them 0, and up to 80 steps. */
export function randomMetropolis(seed) {
  const r = rng(seed), m = 2 + Math.floor(r() * 23), start = Math.floor(r() * m);
  const weights = Array.from({ length: m }, (_, i) => (i !== start && r() < 0.15 ? 0 : Number((10 ** (6 * r() - 3)).toPrecision(5))));
  return { weights, right: Math.round(20 + 960 * r()) / 1000, start, uniforms: Array.from({ length: 2 * Math.floor(r() * 81) }, () => Math.floor(r() * 1e6) / 1e6) };
}

/**
 * The walk is read from its end to its start: each step is asked whether the way back, with its own chance, would
 * carry the same flow. Certifies algoglyph.metropolis-hastings.
 */
export function certifyMetropolis({ weights: w, right, start, uniforms: u }, ans) {
  const S = ans.steps, m = w.length, reasons = [];
  if (S?.length * 2 !== u.length || ans.visits?.length !== m) return { ok: false, reasons: [`${S?.length} steps for ${u.length} numbers, ${ans.visits?.length} counts for ${m} states`] };
  const left = [...ans.visits];
  let moves = 0;
  for (let k = S.length - 1; k >= 0; k--) {
    const { from, to, chance, taken } = S[k], before = k ? (S[k - 1].taken ? S[k - 1].to : S[k - 1].from) : start, ahead = u[2 * k] < right;
    if (from !== before) reasons.push(`step ${k} sets out from ${from}, the walk stood on ${before}`);
    if ((ahead ? (from + 1) % m : from) !== (ahead ? to : (to + 1) % m)) reasons.push(`step ${k} from ${from} to ${to} is not the neighbour its number names`);
    const there = w[from] * (ahead ? right : 1 - right), back = w[to] * (ahead ? 1 - right : right), again = back > there ? there / back : 1;
    if (!(Math.abs(there * chance - back * again) <= 1e-9 * Math.max(there, back))) reasons.push(`step ${k}: ${there * chance} flows there and ${back * again} back`);
    if (taken !== u[2 * k + 1] < chance) reasons.push(`step ${k} with the chance ${chance} was decided against its number`);
    left[taken ? to : from]--;
    moves += taken;
  }
  if (left.some((v) => v !== 0)) reasons.push('the visits are not those of the steps');
  if (ans.moves !== moves) reasons.push(`${ans.moves} moves for ${moves} steps taken`);
  return { ok: reasons.length === 0, reasons };
}

/** A table of up to 8 rows and columns over six powers of ten, some cells empty, and up to 80 draws. */
export function randomGibbs(seed) {
  const r = rng(seed), rows = 1 + Math.floor(r() * 8), cols = 1 + Math.floor(r() * 8), row = Math.floor(r() * rows), col = Math.floor(r() * cols);
  const table = Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (__, j) => ((i !== row || j !== col) && r() < 0.25 ? 0 : Number((10 ** (6 * r() - 3)).toPrecision(5)))));
  return { table, row, col, uniforms: Array.from({ length: Math.floor(r() * 81) }, () => Math.floor(r() * 1e6) / 1e6) };
}

/**
 * Every line is laid out once as a ruler of running sums. A draw is right when its number, on the ruler of the line
 * it was made from, stands between the two marks of its cell. Certifies algoglyph.gibbs-sampling.
 */
export function certifyGibbs({ table, row, col, uniforms }, ans) {
  const reasons = [], S = ans.steps, ruler = (line) => line.reduce((m, w) => [...m, m[m.length - 1] + w], [0]);
  if (S?.length !== uniforms.length || ans.visits?.length !== table.length) return { ok: false, reasons: [`${S?.length} draws for ${uniforms.length} numbers`] };
  const outside = S.findIndex((s) => !(table[s.row]?.[s.col] > 0));
  if (outside >= 0) return { ok: false, reasons: [`draw ${outside} leads to a cell without weight`] };
  const across = table.map(ruler), down = table[0].map((_, c) => ruler(table.map((r) => r[c]))), left = ans.visits.map((r) => [...r]);
  let at = [row, col];
  S.forEach((s, k) => {
    const column = k % 2 === 0, marks = column ? across[at[0]] : down[at[1]], i = column ? s.col : s.row, sum = marks[marks.length - 1], here = uniforms[k] * sum, tol = 1e-9 * sum;
    if (s.turn !== (column ? 'column' : 'row') || (column ? s.row !== at[0] : s.col !== at[1])) reasons.push(`draw ${k} is not one for the ${column ? 'column' : 'row'} from ${at}`);
    if (!(marks[i] <= here + tol && marks[i + 1] >= here - tol && marks[i + 1] > marks[i])) reasons.push(`draw ${k}: ${here} does not stand between ${marks[i]} and ${marks[i + 1]}`);
    if (!(Math.abs(s.share * sum - (marks[i + 1] - marks[i])) <= tol)) reasons.push(`draw ${k}: the share ${s.share} is not that of the cell`);
    at = [s.row, s.col];
    left[s.row][s.col]--;
  });
  if (left.some((r) => r.some((v) => v !== 0))) reasons.push('the visits are not those of the draws');
  return { ok: reasons.length === 0, reasons };
}

/** A pulse of 1 to 16 hundredths and a signal up to 60 samples longer, with the pulse in it somewhere and noise. */
export function randomMatched(seed) {
  const r = rng(seed), whole = (top) => Math.round(2 * top * r()) - top;
  const pulse = Array.from({ length: 1 + Math.floor(r() * 16) }, () => whole(200) / 100);
  if (!pulse.some((p) => Math.abs(p) >= 0.01)) pulse[0] = 1;
  const room = Math.floor(r() * 60), at = Math.floor(r() * (room + 1)), strength = 4 * r() - 2;
  return { samples: Array.from({ length: pulse.length + room }, (_, n) => Math.round(100 * strength * (pulse[n - at] ?? 0) + whole(80)) / 100), pulse };
}

/**
 * Whole numbers: in hundredths every score is a whole number and is worked out without rounding. The place must have
 * the largest, and strength and rest are held against it multiplied out. Certifies algoglyph.matched-filter.
 */
export function certifyMatched({ samples, pulse }, ans) {
  const [x, p] = [samples, pulse].map((v) => v.map((w) => Math.round(100 * w))), S = ans.steps, reasons = [];
  const exact = Array.from({ length: x.length - p.length + 1 }, (_, n) => p.reduce((s, v, i) => s + v * x[n + i], 0)), energy = p.reduce((s, v) => s + v * v, 0);
  if (S?.length !== exact.length || !Number.isInteger(ans.at) || !(ans.at >= 0 && ans.at < exact.length)) return { ok: false, reasons: [`${S?.length} steps and place ${ans.at} for ${exact.length} places`] };
  let top = 0;
  exact.forEach((want, n) => {
    top = Math.max(top, Math.abs(want));
    if (S[n].at !== n || !(Math.abs(1e4 * S[n].score - want) <= 1e-5)) reasons.push(`place ${n}: the score is ${want / 1e4}, not ${S[n].score}`);
    if (!(S[n].best <= n && Math.abs(exact[S[n].best]) === top)) reasons.push(`up to place ${n} the largest score is not at ${S[n].best}`);
  });
  if (Math.abs(exact[ans.at]) !== top) reasons.push(`the largest score is not at ${ans.at}`);
  const own = x.slice(ans.at, ans.at + p.length).reduce((s, v) => s + v * v, 0);
  if (!(Math.abs(1e4 * ans.energy - energy) <= 1e-5)) reasons.push(`the energy is ${energy / 1e4}, not ${ans.energy}`);
  if (!(Math.abs(ans.amplitude * energy - exact[ans.at]) <= 1e-5)) reasons.push(`a strength of ${ans.amplitude} is not the score over the energy`);
  if (!(Math.abs(1e4 * ans.left * energy - (own * energy - exact[ans.at] ** 2)) <= 1e-9 * (own * energy + 1))) reasons.push(`${ans.left} is not what is left`);
  return { ok: reasons.length === 0, reasons };
}

/** 1 to 20 symbols in tenths, any spacing and reach, and a slope that is often one where the formula has nought over nought. */
export function randomShaping(seed) {
  const r = rng(seed);
  return { symbols: Array.from({ length: 1 + Math.floor(r() * 20) }, () => Math.round(100 * r() - 50) / 10), per_symbol: 1 + Math.floor(r() * 16), reach: 1 + Math.floor(r() * 8), rolloff: r() < 0.4 ? [0, 0.125, 0.25, 0.5, 1][Math.floor(r() * 5)] : Math.round(1000 * r()) / 1000 };
}

/**
 * Multiplied out: the pulse times pi t times 1 - (2 b t)^2 is the sine of pi t times the cosine of pi b t, and where
 * both sides are nought its value is b / 2 times the sine of pi / 2 b. The line less the pulse of every symbol, the
 * last one first, is nothing. Certifies algoglyph.raised-cosine-pulse-shaping.
 */
export function certifyShaping({ symbols, per_symbol: per, reach, rolloff: b }, ans) {
  const half = per * reach, reasons = [], S = ans.steps, loud = symbols.reduce((m, s) => Math.max(m, Math.abs(s)), 0);
  if (ans.taps?.length !== 2 * half + 1 || ans.values?.length !== 2 * half + (symbols.length - 1) * per + 1 || S?.length !== symbols.length) return { ok: false, reasons: [`${ans.taps?.length} taps, ${ans.values?.length} values and ${S?.length} steps`] };
  ans.taps.forEach((h, i) => {
    const t = (i - half) / per, short = 1 - (2 * b * t) ** 2;
    const off = t === 0 ? h - 1 : Math.abs(short) < 1e-9 ? h - (b / 2) * Math.sin(Math.PI / (2 * b)) : h * Math.PI * t * short - Math.sin(Math.PI * t) * Math.cos(Math.PI * b * t);
    if (!(Math.abs(off) <= 1e-11)) reasons.push(`tap ${i} is ${h}, off by ${off}`);
  });
  const rest = [...ans.values];
  for (let k = symbols.length - 1; k >= 0; k--) {
    const at = half + k * per, near = (v, want) => Math.abs(v - want) <= 1e-10 * loud;
    if (S[k].symbol !== k || S[k].at !== at || !near(S[k].before, 0) || !near(S[k].value, symbols[k]) || !near(ans.values[at], symbols[k])) reasons.push(`symbol ${k} is ${symbols[k]}, read as ${S[k].value} at ${S[k].at}`);
    ans.taps.forEach((h, i) => { rest[k * per + i] -= symbols[k] * h; });
  }
  rest.forEach((v, n) => { if (!(Math.abs(v) <= 1e-10 * loud)) reasons.push(`${v} is left of the line at sample ${n}`); });
  return { ok: reasons.length === 0, reasons };
}

/** 1 to 120 samples at any loudness from a thousandth to a hundred, 1 to 12 weights, any rate up to 2. */
export function randomNlms(seed) {
  const r = rng(seed), n = 1 + Math.floor(r() * 120), loud = 10 ** (5 * r() - 3), some = () => loud * (Math.round(1000 * (2 * r() - 1)) / 1000);
  return { samples: Array.from({ length: n }, some), wanted: Array.from({ length: n }, some), taps: 1 + Math.floor(r() * 12), rate: Math.round(2000 * r()) / 1000, small: r() < 0.5 ? 0 : Math.min(1000, loud * loud * r()) };
}

/**
 * The recording backwards: the last weights must give the last error asked again; without the last move they must
 * give the last guess, and so on, until before the first sample no weight is left. Certifies algoglyph.nlms-adaptive-filter.
 */
export function certifyNlms({ samples, wanted, taps, rate, small }, ans) {
  const reasons = [], w = [...(ans.weights ?? [])], high = (v) => v.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  if (ans.steps?.length !== samples.length || w.length !== taps) return { ok: false, reasons: [`${ans.steps?.length} steps for ${samples.length} samples, ${w.length} weights of ${taps}`] };
  let widest = high(w);
  const loudest = high(samples), off = [];
  for (let n = samples.length - 1; n >= 0; n--) {
    const s = ans.steps[n], held = w.map((_, i) => samples[n - i] ?? 0), power = held.reduce((t, x) => t + x * x, 0), answer = () => held.reduce((t, x, i) => t + x * w[i], 0);
    if (s.n !== n || !(Math.abs(s.power - power) <= 1e-9 * power)) reasons.push(`sample ${n} says it is ${s.n} at a power of ${s.power}, the samples held have ${power}`);
    const after = wanted[n] - answer(), by = power > 1e-12 ? (rate * s.error) / (small + power) : 0;
    held.forEach((x, i) => { w[i] -= by * x; });
    widest = Math.max(widest, high(w));
    off.push([n, Math.max(Math.abs(s.after - after), Math.abs(s.guess - answer()), Math.abs(s.guess + s.error - wanted[n]))]);
  }
  const tol = 1e-9 * (high(wanted) + taps * widest * loudest);
  for (const [n, by] of off) if (!(by <= tol)) reasons.push(`sample ${n}: ${JSON.stringify(ans.steps[n])} is off by ${by} from the weights traced back`);
  if (!w.every((v) => Math.abs(v) <= 1e-9 * widest)) reasons.push(`the weights did not start at nothing but at ${w}`);
  return { ok: reasons.length === 0, reasons };
}

/** 1 to 80 samples of noise, some of it smoothed, a wanted signal made from it and noise, and 1 to 10 weights. */
export function randomWiener(seed) {
  const r = rng(seed), n = 1 + Math.floor(80 * r()), keeps = 0.8 * r(), loud = 10 ** (3 * r() - 1), near = (v) => Math.round(1e6 * v) / 1e6;
  let was = 0;
  const samples = Array.from({ length: n }, () => near((was = keeps * was + loud * (2 * r() - 1)))), late = Math.floor(4 * r()), noise = loud * r();
  if (samples.every((v) => Math.abs(v) < 0.001)) samples[0] = 1;
  return { samples, wanted: samples.map((_, k) => near((samples[k - late] ?? 0) + noise * (2 * r() - 1))), taps: 1 + Math.floor(10 * r()) };
}

/**
 * The bottom of a bowl: with any one weight a little larger or a little smaller the squared error, summed afresh
 * from the signals, must grow, and by the same amount both ways. No correlation is taken and nothing is solved.
 * Certifies algoglyph.wiener-filter.
 */
export function certifyWiener({ samples, wanted, taps }, ans) {
  const S = ans.steps, reasons = [], power = (v) => v.reduce((s, x) => s + x * x, 0);
  if (S?.length !== taps || S.some((s, n) => s.n !== n || s.weights?.length !== n + 1) || JSON.stringify(ans.weights) !== JSON.stringify(S.at(-1).weights)) return { ok: false, reasons: [`${S?.length} steps for ${taps} weights, or not one weight more in each`] };
  const cost = (w) => { let t = 0; for (let n = 0; n < samples.length + w.length - 1; n++) t += ((wanted[n] ?? 0) - w.reduce((s, v, i) => s + v * (samples[n - i] ?? 0), 0)) ** 2; return t; };
  const strength = power(samples), energy = power(wanted), alike = (a, lag) => a.reduce((s, v, n) => s + v * (samples[n - lag] ?? 0), 0);
  for (const { n, own, cross, weights, left } of S) {
    const size = weights.reduce((s, w) => s + Math.abs(w), 0), room = (Math.sqrt(energy) + size * Math.sqrt(strength)) ** 2, least = cost(weights), by = Math.sqrt(room / strength);
    if (!(Math.abs(left - least) <= 1e-9 * room)) reasons.push(`step ${n}: ${left} is said to be left, the weights leave ${least}`);
    if (!(Math.abs(own - alike(samples, n)) <= 1e-9 * strength) || !(Math.abs(cross - alike(wanted, n)) <= 1e-9 * Math.sqrt(strength * energy))) reasons.push(`step ${n}: ${own} and ${cross} are not what the signals have in common`);
    for (let i = 0; i <= n; i++) {
      const [up, down] = [by, -by].map((d) => cost(weights.map((w, k) => (k === i ? w + d : w))));
      if (!(Math.abs(up - down) <= 1e-8 * room && up > least && down > least)) reasons.push(`step ${n}, weight ${i}: moved up it leaves ${up}, moved down ${down}, where it is ${least}`);
    }
  }
  return { ok: reasons.length === 0, reasons };
}

/** Up to 50 samples and a delay for each, still, slowly moving or jumping about. */
export function randomFarrow(seed) {
  const r = rng(seed), wide = [0.5, 4, 60][Math.floor(3 * r())], still = r() < 0.3;
  const samples = Array.from({ length: 1 + Math.floor(50 * r()) }, () => Math.round(2000 * r() - 1000) / 10);
  return { samples, delays: samples.map(() => (still ? 2.5 : Math.round(1000 * (1 + wide * r())) / 1000)) };
}

/**
 * Neville's scheme: the value at the place is reached by drawing straight lines, first through neighbouring
 * samples, then through what those give, until one number is left; the coefficients must be the differences of
 * the four samples over the right factorials. Certifies algoglyph.farrow-interpolator.
 */
export function certifyFarrow({ samples, delays }, ans) {
  const S = ans.steps, reasons = [];
  if (S?.length !== samples.length || S.some((s, n) => s.n !== n)) return { ok: false, reasons: [`${S?.length} steps for ${samples.length} samples, or not in their order`] };
  const get = (k) => (k >= 0 && k < samples.length ? samples[k] : 0);
  S.forEach((s, n) => {
    const from = Math.ceil(n - delays[n]), part = from - (n - delays[n]);
    if (s.from !== from || !(Math.abs(s.part - part) <= 1e-9)) { reasons.push(`sample ${n} reads ${s.part} past ${s.from}, not ${part} past ${from}`); return; }
    const four = [from + 1, from, from - 1, from - 2].map(get), tol = 1e-9 * (1e-3 + Math.max(...four.map(Math.abs)));
    let row = four;
    for (let gap = 1; gap < 4; gap++) row = row.slice(1).map((v, i) => row[i] + ((part - (i - 1)) / gap) * (v - row[i]));
    if (!(Math.abs(s.value - row[0]) <= tol)) reasons.push(`sample ${n} is ${s.value}, straight lines through straight lines give ${row[0]}`);
    const [a, b, c, d] = four, third = (d - a - 3 * (c - b)) / 6;
    for (const [key, want] of [['c0', b], ['c1', (c - a) / 2 - third], ['c2', (a - 2 * b + c) / 2], ['c3', third]]) if (!(Math.abs(s[key] - want) <= tol)) reasons.push(`sample ${n}: ${key} is ${s[key]}, the differences give ${want}`);
  });
  return { ok: reasons.length === 0, reasons };
}

/** Up to 60 samples within a few steps, a step of any size, one of the three dithers and two numbers a sample. */
export function randomTpdf(seed) {
  const r = rng(seed), step = [0.01, 0.5, 1, 300][Math.floor(4 * r())];
  const samples = Array.from({ length: 1 + Math.floor(60 * r()) }, () => (Math.round(8000 * r() - 4000) / 1000) * step);
  return { samples, step, kind: ['none', 'even', 'triangle'][Math.floor(3 * r())], uniforms: Array.from({ length: 2 * samples.length }, () => Math.floor(1e6 * r()) / 1e6) };
}

/**
 * What came out with its noise taken off again must lie in the cell of its level: the remainder of the sample after
 * whole levels tells which. The means come from the totals of the values, the samples and their products, not
 * from the errors. Certifies algoglyph.tpdf-dither.
 */
export function certifyTpdf({ samples, step, kind, uniforms }, ans) {
  const S = ans.steps, count = samples.length, reasons = [];
  if (S?.length !== count || S.some((s, n) => s.n !== n)) return { ok: false, reasons: [`${S?.length} steps for ${count} samples, or not in their order`] };
  const totals = { v: 0, x: 0, vv: 0, vx: 0, xx: 0 };
  S.forEach((s, n) => {
    const [u, v] = uniforms.slice(2 * n), noise = { none: 0, even: (2 * u - 1) / 2, triangle: u - (1 - v) }[kind];
    if (!(Math.abs(s.dither - noise) <= 1e-9)) reasons.push(`sample ${n} has a noise of ${s.dither}, not ${noise}`);
    const doubled = 2 * (samples[n] / step + noise) + 1, rest = ((doubled % 2) + 2) % 2, level = (doubled - rest) / 2;
    if (!(Math.abs(s.level - level) <= 1e-8) && !(Math.min(rest, 2 - rest) <= 1e-8 && Math.abs(s.level - level) <= 1 + 1e-8)) reasons.push(`sample ${n} is on level ${s.level}, not ${level}`);
    if (!(Math.abs(s.value - s.level * step) <= 1e-9 * step) || !(Math.abs(s.value - samples[n] - s.error) <= 1e-9 * step)) reasons.push(`sample ${n}: ${s.value} with an error of ${s.error} does not belong to level ${s.level}`);
    const [a, b] = [s.value / step, samples[n] / step];
    totals.v += a; totals.x += b; totals.vv += a * a; totals.vx += a * b; totals.xx += b * b;
  });
  const mean = ((totals.v - totals.x) / count) * step, power = ((totals.vv - 2 * totals.vx + totals.xx) / count) * step * step;
  if (!(Math.abs(ans.mean - mean) <= 1e-9 * step)) reasons.push(`a mean of ${ans.mean}, the totals give ${mean}`);
  if (!(Math.abs(ans.power - power) <= 1e-9 * step * step)) reasons.push(`a power of ${ans.power}, the totals give ${power}`);
  return { ok: reasons.length === 0, reasons };
}

/** Up to 200 samples, a cut-off that stands still or jumps in every sample, and a resonance up to 4. */
export function randomLadder(seed) {
  const r = rng(seed), loud = 10 ** Math.floor(4 * r()), n = 1 + Math.floor(r() * 200), sample_rate = [8000, 44100, 192000][Math.floor(3 * r())], cutoff = () => Math.round(sample_rate * (0.002 + 0.49 * r() ** 2));
  return { samples: Array.from({ length: n }, () => Math.round(1000 * loud * (2 * r() - 1)) / 1000), sample_rate, cutoffs: Array.from({ length: r() < 0.5 ? 1 : n }, cutoff), resonance: Math.round(4000 * r()) / 1000 };
}

/**
 * No loop is solved: the answer is put into its five equations. What entered must be the sample less what came
 * back, and each stage must have moved by the rule of the trapezium. Certifies algoglyph.moog-ladder-filter.
 */
export function certifyLadder({ samples, sample_rate, cutoffs, resonance }, ans) {
  const S = ans.steps, reasons = [];
  if (S?.length !== samples.length) return { ok: false, reasons: [`${S?.length} steps for ${samples.length} samples`] };
  let was = [0, 0, 0, 0, 0], before = 0, size = 0;
  S.forEach((s, n) => {
    const g = Math.tan((Math.PI * cutoffs[cutoffs.length === 1 ? 0 : n]) / sample_rate), now = [s.fed, s.first, s.second, s.third, s.value];
    size = Math.max(size, Math.abs(samples[n]), ...was.map(Math.abs));
    if (s.n !== n || !(Math.abs(s.pull / g - 1) <= 1e-9)) reasons.push(`sample ${n}: a pull of ${s.pull}, not ${g}`);
    if (!(Math.abs(s.fed + resonance * s.value - samples[n]) <= 1e-8 * size)) reasons.push(`sample ${n}: ${s.fed} enters, with ${s.value} coming back`);
    for (let i = 1; i < 5; i++) {
      const by = now[i] - was[i] - g * (now[i - 1] - now[i]) - before * (was[i - 1] - was[i]);
      if (!(Math.abs(by) <= 1e-8 * size * (1 + g + before))) reasons.push(`sample ${n}: stage ${i} is off by ${by}`);
    }
    was = now;
    before = g;
  });
  return { ok: reasons.length === 0, reasons };
}

/** 1 to 80 samples through either side, at a rate and a constant of 0.05 to 20 samples. */
export function randomEmphasis(seed) {
  const r = rng(seed), loud = 10 ** Math.floor(r() * 5);
  return { samples: Array.from({ length: 1 + Math.floor(r() * 80) }, () => Math.round(1000 * loud * (2 * r() - 1)) / 1000), sample_rate: [8000, 48000, 192000, 400000][Math.floor(r() * 4)], tau: [10, 25, 50, 75][Math.floor(r() * 4)], boost: r() < 0.4 };
}

/** Every value put into the one equation of both sides, sent = own + d (own - own before). Certifies algoglyph.de-emphasis. */
export function certifyEmphasis(req, ans) {
  const { samples, sample_rate, tau, boost } = req, d = (tau * sample_rate) / 1e6, reasons = [];
  const slack = 1e-12 * (1 + d) * samples.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  if (!Array.isArray(ans.steps) || ans.steps.length !== samples.length) return { ok: false, reasons: [`${ans.steps?.length} values for ${samples.length} samples`] };
  const values = ans.steps.map((s) => s.value), [sent, own] = boost ? [values, samples] : [samples, values];
  own.forEach((y, n) => {
    if (!(Math.abs(y + d * (y - (own[n - 1] ?? 0)) - sent[n]) <= slack)) reasons.push(`sample ${n}: ${values[n]} does not solve the equation`);
    if (ans.steps[n].n !== n || !(Math.abs(ans.steps[n].change - values[n] + (values[n - 1] ?? 0)) <= slack)) reasons.push(`sample ${n}: change ${ans.steps[n].change}`);
  });
  if (!(Math.abs(ans.keep * (1 + d) - d) <= 1e-12 * d) || !(Math.abs(ans.corner * 2 * Math.PI * tau - 1e6) <= 1e-5)) reasons.push(`keep ${ans.keep}, corner ${ans.corner}`);
  return { ok: reasons.length === 0, reasons };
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

/** 2 to 14 lines: on a small lattice, where they meet, run parallel and repeat, or anywhere on the whole grid. */
export function randomLines(seed) {
  const r = rng(seed), size = r() < 0.7 ? 1 + Math.floor(r() * 3) : 50_000, lines = [], n = 2 + Math.floor(r() * 13);
  const at = () => Math.floor(r() * (2 * size + 1)) - size;
  while (lines.length < n) {
    const l = Array.from({ length: 6 }, at);
    if (l[0] !== l[3] || l[1] !== l[4] || l[2] !== l[5]) lines.push(l);
  }
  return { lines };
}

/**
 * Every pair decided again from its four points in whole numbers: the volume of their tetrahedron, taken from
 * the second line's last point, and when it is zero the turn between the directions and the way from line to
 * line. Every moment is taken again at the other point. Certifies algoglyph.plucker-coordinates.
 */
export function certifyLines({ lines }, ans) {
  const reasons = [], n = lines.length, P = lines.map((l) => [l.slice(0, 3).map(BigInt), l.slice(3).map(BigInt)]);
  const minus = (p, q) => p.map((v, k) => v - q[k]), dot = (u, v) => u.reduce((t, x, k) => t + x * v[k], 0n);
  const cross = (u, v) => [0, 1, 2].map((k) => u[(k + 1) % 3] * v[(k + 2) % 3] - u[(k + 2) % 3] * v[(k + 1) % 3]);
  const none = (u) => u.every((x) => x === 0n), exact = (v, w) => Number.isSafeInteger(v) && BigInt(v) === w;
  if (ans.coordinates?.length !== n || ans.pairs?.length !== (n * (n - 1)) / 2) return { ok: false, reasons: [`${ans.coordinates?.length} lines and ${ans.pairs?.length} pairs for ${n} lines`] };
  P.forEach(([a, b], i) => {
    const u = minus(b, a), want = [...u, ...cross(b, u)];
    if (ans.coordinates[i]?.length !== 6 || !want.every((w, k) => exact(ans.coordinates[i][k], w))) reasons.push(`line ${i} has the coordinates ${want}, not ${ans.coordinates[i]}`);
  });
  let at = 0, flat = 0, aligned = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const [a, b] = P[i], [c, d] = P[j], got = ans.pairs[at++], volume = dot(minus(b, d), cross(minus(a, d), minus(c, d)));
    let want = volume > 0n ? 'counterclockwise' : 'clockwise';
    if (volume === 0n) {
      flat++;
      want = 'meet';
      if (none(cross(minus(b, a), minus(d, c)))) { aligned++; want = none(cross(minus(d, a), minus(b, a))) ? 'same' : 'parallel'; }
    }
    if (got.i !== i || got.j !== j || !exact(got.side, volume) || got.relation !== want) reasons.push(`lines ${i} and ${j}: ${volume}, ${want}; the answer has ${got.i}, ${got.j}, ${got.side}, ${got.relation}`);
  }
  for (const [k, want] of Object.entries({ side_products: at, passing: at - flat, coplanar: flat, multiplications: 6 * (n + at + flat + aligned) })) if (ans[k] !== want) reasons.push(`${k} is ${ans[k]}, not ${want}`);
  return { ok: !reasons.length, reasons: reasons.slice(0, 5) };
}

/**
 * Every tool whose answers are certified: its name, a seeded generator, the certificate, the
 * exact prediction of its documented strategy, and the lies each checker must reject.
 */
export const CERTIFIED = {
  'algoglyph_plucker-coordinates': {
    gen: randomLines,
    certify: certifyLines,
    predict: (req, a) => a.side_products === (req.lines.length * (req.lines.length - 1)) / 2 && a.passing + a.coplanar === a.side_products,
    mutants: (a) => ({
      'the first side one more': { ...a, pairs: a.pairs.map((p, k) => (k ? p : { ...p, side: p.side + 1 })) },
      'a relation renamed': { ...a, pairs: a.pairs.map((p, k) => (k ? p : { ...p, relation: p.relation === 'meet' ? 'parallel' : 'meet' })) },
      'the last pair left out': { ...a, pairs: a.pairs.slice(0, -1) },
      'a moment off by one': { ...a, coordinates: a.coordinates.map((c, k) => (k ? c : c.with(5, c[5] + 1))) },
      'one multiplication saved': { ...a, multiplications: a.multiplications - 1 },
    }),
  },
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
  'algoglyph_am-envelope-detector': {
    gen: randomIq,
    certify: certifyEnvelope,
    predict: (req, a) => `${predictCarriers(req)}` === `${a.steps.map((s) => s.carrier)}`,
    mutants: (a) => ({
      'the peak one more': { ...a, peak: a.peak + 1 },
      'the valley one less': { ...a, valley: a.valley - 1 },
      'the depth 0.01 more': { ...a, depth: a.depth + 0.01 },
      'another carrier answered': { ...a, carrier: a.carrier + 1 },
      'the last sample left out': { ...a, steps: a.steps.slice(0, -1) },
      'the first envelope one more': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, envelope: s.envelope + 1 })) },
      'the last carrier one more': { ...a, carrier: a.carrier + 1, steps: a.steps.map((s, n) => (n === a.steps.length - 1 ? { ...s, carrier: s.carrier + 1 } : s)) },
      'the last audio one more': { ...a, steps: a.steps.map((s, n) => (n === a.steps.length - 1 ? { ...s, audio: s.audio + 1 } : s)) },
    }),
  },
  'algoglyph_cic-decimator': {
    gen: randomCic,
    certify: certifyCic,
    predict: (req, a) => { const p = predictCic(req); return p.wraps === a.wraps && `${p.sums}` === `${a.steps.map((s) => s.sum)}`; },
    mutants: (a) => ({
      'one wrap more': { ...a, wraps: a.wraps + 1 },
      'one bit less needed': { ...a, needed: a.needed - 1 },
      'said to fit when it does not, and the reverse': { ...a, fits: !a.fits },
      'the gain doubled': { ...a, gain: 2 * a.gain },
      ...(a.steps.length && {
        'the last output left out': { ...a, steps: a.steps.slice(0, -1) },
        'the last value one more': { ...a, steps: a.steps.map((s, m) => (m === a.steps.length - 1 ? { ...s, value: s.value + 1 } : s)) },
      }),
    }),
  },
  'algoglyph_halfband-decimation': {
    gen: randomHalfband,
    certify: certifyHalfband,
    predict: (_, a) => a.steps.every((s) => s.value === 0.5 * s.centre + s.pairs),
    mutants: (a) => ({
      'one product more': { ...a, multiplications: a.multiplications + 1 },
      'a longer filter': { ...a, whole: a.whole + 4 },
      'the two gains exchanged and one added': { ...a, passes: a.stops + 1, stops: a.passes },
      'one output too many': { ...a, steps: [...a.steps, { m: a.steps.length, centre: 0, pairs: 0, value: 0 }] },
      ...(a.steps.length && { 'the first value one more': { ...a, steps: a.steps.map((s, m) => (m ? s : { ...s, value: s.value + 1 })) } }),
    }),
  },
  'algoglyph_de-emphasis': {
    gen: randomEmphasis,
    certify: certifyEmphasis,
    predict: (req, a) => { const d = (req.tau * req.sample_rate) / 1e6; return a.keep === d / (1 + d); },
    mutants: (a) => ({
      'another share': { ...a, keep: a.keep / 2 },
      'the corner without its 2 pi': { ...a, corner: a.corner * 2 * Math.PI },
      'the last value left out': { ...a, steps: a.steps.slice(0, -1) },
      'the first value a thousand more': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, value: s.value + 1000, change: s.change + 1000 })) },
      'another change': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, change: s.change + 1 })) },
    }),
  },
  'algoglyph_moog-ladder-filter': {
    gen: randomLadder,
    certify: certifyLadder,
    predict: (req, a) => Math.abs(a.steps[0].fed + req.resonance * a.steps[0].value - req.samples[0]) <= 1e-9 * (1 + Math.abs(req.samples[0])),
    mutants: (a) => ({
      'the last sample left out': { ...a, steps: a.steps.slice(0, -1) },
      'another pull': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, pull: 2 * s.pull })) },
      'something else fed': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, fed: s.fed + 1e6 })) },
      'another second stage': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, second: s.second + 1e6 })) },
      'another value': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, value: s.value + 1e6 })) },
      'the samples counted from one': { ...a, steps: a.steps.map((s) => ({ ...s, n: s.n + 1 })) },
    }),
  },
  'algoglyph_tpdf-dither': {
    gen: randomTpdf,
    certify: certifyTpdf,
    predict: (req, a) => a.steps.length === req.samples.length && a.steps.every((s) => Math.abs(s.error) <= 1.5000001 * req.step),
    mutants: (a) => ({
      'the last sample left out': { ...a, steps: a.steps.slice(0, -1) },
      'the level above': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, level: s.level + 1 })) },
      'another value': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, value: s.value + 1 })) },
      'another noise': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, dither: s.dither + 0.25 })) },
      'the error turned round': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, error: 1 - s.error })) },
      'another mean': { ...a, mean: a.mean + 1 },
      'another power': { ...a, power: a.power + 1 },
    }),
  },
  'algoglyph_farrow-interpolator': {
    gen: randomFarrow,
    certify: certifyFarrow,
    predict: (req, a) => a.steps.length === req.samples.length && a.steps.every((s) => s.part >= 0 && s.part < 1),
    mutants: (a) => ({
      'the last sample left out': { ...a, steps: a.steps.slice(0, -1) },
      'another value': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, value: s.value + 1 })) },
      'another place': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, from: s.from - 1 })) },
      'another part': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, part: s.part + 0.25 })) },
      'one filter off': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, c2: s.c2 + 1 })) },
      'the samples counted from one': { ...a, steps: a.steps.map((s) => ({ ...s, n: s.n + 1 })) },
    }),
  },
  'algoglyph_wiener-filter': {
    gen: randomWiener,
    certify: certifyWiener,
    predict: (req, a) => a.steps.every((s, n) => s.left <= (n ? a.steps[n - 1].left : req.wanted.reduce((t, v) => t + v * v, 0)) * (1 + 1e-9) + 1e-9),
    mutants: (a) => {
      const last = a.steps.length - 1, change = (over) => a.steps.map((s, n) => (n === last ? { ...s, ...over(s) } : s)), moved = a.weights.map((w, i) => (i ? w : 1.01 * w + 0.01));
      return {
        'the last weight left out': { ...a, steps: a.steps.slice(0, -1) },
        'another weight': { weights: moved, steps: change(() => ({ weights: moved })) },
        'other weights than the last step has': { ...a, weights: moved },
        'less left': { ...a, steps: change((s) => ({ left: s.left / 2 - 1 })) },
        'another likeness to itself': { ...a, steps: change((s) => ({ own: 2 * s.own + 1 })) },
        'another likeness to the wanted signal': { ...a, steps: change((s) => ({ cross: 2 * s.cross + 1 })) },
      };
    },
  },
  'algoglyph_nlms-adaptive-filter': {
    gen: randomNlms,
    certify: certifyNlms,
    predict: (req, a) => a.steps[0].guess === 0 && a.steps.every((s) => Math.abs(s.after) <= Math.abs(s.error) + 1e-6 * (1 + Math.abs(s.guess))),
    mutants: (a) => ({
      'the last sample left out': { ...a, steps: a.steps.slice(0, -1) },
      'another weight': { ...a, weights: a.weights.map((w, i) => (i ? w : 2 * w + 1)) },
      'another guess': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, guess: s.guess + 1 + Math.abs(s.error) })) },
      'another error asked again': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, after: s.after + 1 + Math.abs(s.error) })) },
      'another power': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, power: 2 * s.power + 1 })) },
    }),
  },
  'algoglyph_raised-cosine-pulse-shaping': {
    gen: randomShaping,
    certify: certifyShaping,
    predict: (req, a) => a.values.length === a.taps.length + (req.symbols.length - 1) * req.per_symbol && a.steps[0].at === req.per_symbol * req.reach,
    mutants: (a) => ({
      'the last value left out': { ...a, values: a.values.slice(0, -1) },
      'another tap': { ...a, taps: a.taps.map((h, i) => (i ? h : h + 0.01)) },
      'another value': { ...a, values: a.values.map((v, i) => (i ? v : v + 0.01)) },
      'the instants one late': { ...a, steps: a.steps.map((s) => ({ ...s, at: s.at + 1 })) },
      'something there before': { ...a, steps: a.steps.map((s) => ({ ...s, before: s.before + 0.01 })) },
      'another symbol read': { ...a, steps: a.steps.map((s) => ({ ...s, value: s.value + 0.01 })) },
    }),
  },
  'algoglyph_matched-filter': {
    gen: randomMatched,
    certify: certifyMatched,
    predict: (req, a) => a.steps.length === req.samples.length - req.pulse.length + 1 && a.steps.at(-1).best === a.at,
    mutants: (a) => ({
      'the last place left out': { ...a, steps: a.steps.slice(0, -1) },
      'another score': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, score: s.score + 0.01 })) },
      'another place': { ...a, at: a.steps.length },
      'twice the strength and a little': { ...a, amplitude: 2 * a.amplitude + 0.1 },
      'more left': { ...a, left: a.left + 0.1 },
      'another energy': { ...a, energy: a.energy + 0.01 },
    }),
  },
  'algoglyph_gibbs-sampling': {
    gen: randomGibbs,
    certify: certifyGibbs,
    predict: (req, a) => a.visits.flat().reduce((s, v) => s + v, 0) === req.uniforms.length && a.visits.every((r, i) => r.every((v, j) => v === 0 || req.table[i][j] > 0)),
    mutants: (a) => ({
      'a visit too many': { ...a, visits: a.visits.map((r, i) => (i ? r : r.map((v, j) => (j ? v : v + 1)))) },
      'a draw too many': { ...a, steps: [...a.steps, { turn: 'column', row: 0, col: 0, share: 1 }] },
      ...(a.steps.length ? {
        'another share': { ...a, steps: a.steps.map((s, k) => (k ? s : { ...s, share: s.share / 2 })) },
        'another turn': { ...a, steps: a.steps.map((s, k) => (k ? s : { ...s, turn: 'row' })) },
        'another row at once': { ...a, steps: a.steps.map((s, k) => (k ? s : { ...s, row: s.row + 1 })) },
        'a column beyond the cell': { ...a, steps: a.steps.map((s, k) => (k ? s : { ...s, col: s.col + 1 })) },
      } : {}),
    }),
  },
  'algoglyph_metropolis-hastings': {
    gen: randomMetropolis,
    certify: certifyMetropolis,
    predict: (req, a) => a.visits.reduce((s, v) => s + v, 0) === req.uniforms.length / 2 && a.visits.every((v, k) => v === 0 || req.weights[k] > 0),
    mutants: (a) => ({
      'a visit too many': { ...a, visits: a.visits.map((v, k) => (k ? v : v + 1)) },
      'a move too many': { ...a, moves: a.moves + 1 },
      'a step too many': { ...a, steps: [...a.steps, { from: 0, to: 1, chance: 1, taken: true }] },
      ...(a.steps.length ? {
        'another chance': { ...a, steps: a.steps.map((s, k) => (k ? s : { ...s, chance: s.chance / 2 + 0.75 })) },
        'the first step decided the other way': { ...a, steps: a.steps.map((s, k) => (k ? s : { ...s, taken: !s.taken })) },
        'the first step from elsewhere': { ...a, steps: a.steps.map((s, k) => (k ? s : { ...s, from: s.from + 1 })) },
      } : {}),
    }),
  },
  'algoglyph_spectral-subtraction': {
    gen: randomSpectralSubtraction,
    certify: certifySpectralSubtraction,
    predict: (req, a) => a.values.length === req.samples.length && a.noise.length === req.frame / 2 + 1 && a.steps[0].from === -req.frame / 2,
    mutants: (a) => ({
      'the last value left out': { ...a, values: a.values.slice(0, -1) },
      'another value': { ...a, values: a.values.map((v, n) => (n ? v : v + 1)) },
      'more noise': { ...a, noise: a.noise.map((v, k) => (k ? v : v + 1)) },
      'the last frame left out': { ...a, steps: a.steps.slice(0, -1) },
      'another start': { ...a, steps: a.steps.map((s, k) => (k ? s : { ...s, from: 0 })) },
      'energy added': { ...a, steps: a.steps.map((s, k) => (k ? s : { ...s, before: s.before + 1 })) },
      'energy kept': { ...a, steps: a.steps.map((s, k) => (k ? s : { ...s, after: s.after + 1 })) },
    }),
  },
  'algoglyph_overlap-add-convolution': {
    gen: randomOverlapAdd,
    certify: certifyOverlapAdd,
    predict: (req, a) => a.values.length === req.samples.length + req.taps.length - 1 && a.steps[0].from === 0 && a.steps[0].tail === 0,
    mutants: (a) => ({
      'the last value left out': { ...a, values: a.values.slice(0, -1) },
      'another value': { ...a, values: a.values.map((v, n) => (n ? v : v + 1e3)) },
      'the last block left out': { ...a, steps: a.steps.slice(0, -1) },
      'another tail': { ...a, steps: a.steps.map((s, k) => (k ? s : { ...s, tail: 1e3 })) },
      'another share': { ...a, steps: a.steps.map((s, k) => (k ? s : { ...s, added: s.added + 1e3 })) },
      'a longer block': { ...a, steps: a.steps.map((s, k) => (k ? s : { ...s, taken: s.taken + 1 })) },
    }),
  },
  'algoglyph_zero-phase-filtfilt': {
    gen: randomFiltfilt,
    certify: certifyFiltfilt,
    predict: (req, a) => a.steps.length === req.samples.length && a.energy >= 0,
    mutants: (a) => ({
      'the last sample left out': { ...a, steps: a.steps.slice(0, -1) },
      'another value': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, value: s.value + 1 + Math.abs(s.value) })) },
      'another first pass': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, forward: s.forward + 1 + Math.abs(s.forward) })) },
      'the samples counted from one': { ...a, steps: a.steps.map((s) => ({ ...s, n: s.n + 1 })) },
      'more energy': { ...a, energy: 2 * a.energy + 1 },
    }),
  },
  'algoglyph_bilinear-transform': {
    gen: randomBilinear,
    certify: certifyBilinear,
    predict: (req, a) => a.low[0] === 1 && a.steps[0].low === req.below.at(-1) && a.steps[0].power === req.below.length - 1,
    mutants: (a) => ({
      'the last coefficient left out': { ...a, top: a.top.slice(0, -1) },
      'another coefficient above': { ...a, top: a.top.map((v, i) => (i ? v : v + 1)) },
      'another coefficient below': { ...a, low: a.low.map((v, i) => (i === 1 ? v + 1 : v)) },
      'another part': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, low: 2 * s.low })) },
      'the powers from below': { ...a, steps: a.steps.map((s) => ({ ...s, power: a.low.length - 1 - s.power })) },
    }),
  },
  'algoglyph_welch-psd': {
    gen: randomWelch,
    certify: certifyWelch,
    predict: (req, a) => a.density.length === req.segment / 2 + 1 && a.density.every((v) => v >= 0),
    mutants: (a) => ({
      'the last segment left out': { ...a, steps: a.steps.slice(0, -1) },
      'another density': { ...a, density: a.density.map((v, k) => (k ? v : 2 * v + a.power)) },
      'a density of one side': { ...a, density: a.density.map((v) => v / 2) },
      'another power': { ...a, power: 2 * a.power + 1 },
      'another start': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, start: 1 })) },
      'another power of a segment': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, power: 2 * s.power + 1 })) },
      'no such strongest frequency': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, strongest: a.density.length })) },
    }),
  },
  'algoglyph_state-variable-filter': {
    gen: randomSvf,
    certify: certifySvf,
    predict: (req, a) => Math.abs(a.steps[0].band - req.pulls[0] * a.steps[0].high) <= 1e-9 * (1 + Math.abs(req.samples[0])),
    mutants: (a) => ({
      'the last sample left out': { ...a, steps: a.steps.slice(0, -1) },
      'another low': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, low: s.low + 1e6 })) },
      'another band': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, band: s.band + 1e6 })) },
      'another high': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, high: s.high + 1e6 })) },
      'another energy': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, energy: s.energy + 1e12 })) },
      'another frequency': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, share: s.share / 2 })) },
    }),
  },
  'algoglyph_importance-sampling': {
    gen: randomImportance,
    certify: certifyImportance,
    predict: (req, a) => a.effective <= req.uniforms.length * (1 + 1e-9) && a.normalised >= Math.min(0, ...req.values) - 1e-9 && a.normalised <= Math.max(0, ...req.values) + 1e-9,
    mutants: (a) => ({
      'a draw left out': { ...a, steps: a.steps.slice(1) },
      'the first draw counted more': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, weight: s.weight * 1.5 + 0.1 })) },
      'another estimate': { ...a, estimate: a.estimate * 1.01 + 0.01 },
      'more effective draws': { ...a, effective: a.effective + 0.5 },
      'the error of a tenth more': { ...a, error: a.error * 1.1 + 0.1 },
      'the normalised one moved': { ...a, normalised: a.normalised + 1 },
    }),
  },
  'algoglyph_rejection-sampling': {
    gen: randomRejection,
    certify: certifyRejection,
    predict: (req, a) => a.drawn.length <= req.uniforms.length / 2 && a.drawn.every((x) => x >= req.low && x <= req.high),
    mutants: (a) => ({
      'a value from no try': { ...a, drawn: [...a.drawn, 0] },
      'another chance': { ...a, chance: a.chance + 0.01 },
      'a try too many': { ...a, steps: [...a.steps, { x: 0, y: 0, top: 0, kept: false }] },
      ...(a.steps.length ? {
        'another place': { ...a, steps: a.steps.map((s, k) => (k ? s : { ...s, x: s.x + 1 })) },
        'another height of the curve': { ...a, steps: a.steps.map((s, k) => (k ? s : { ...s, top: s.top + 1e7 })) },
        'the first try judged the other way': { ...a, steps: a.steps.map((s, k) => (k ? s : { ...s, kept: !s.kept })) },
      } : {}),
    }),
  },
  'algoglyph_inverse-transform-sampling': {
    gen: randomInverse,
    certify: certifyInverse,
    predict: (req, a) => a.steps.every((s, k) => a.steps.every((t, j) => req.uniforms[k] < req.uniforms[j] ? s.value <= t.value : true)),
    mutants: (a) => ({
      'a value too many': { ...a, steps: [...a.steps, { u: 0, bar: 0, within: 0, value: 0 }] },
      'another sum': { ...a, sums: a.sums.map((s, i) => (i ? s : s + 1e9)) },
      ...(a.steps.length ? {
        'another value': { ...a, steps: a.steps.map((s, k) => (k ? s : { ...s, value: s.value + 1e6 })) },
        'another part of the bar': { ...a, steps: a.steps.map((s, k) => (k ? s : { ...s, within: s.within > 0.5 ? s.within - 0.1 : s.within + 0.1 })) },
        'a bar that is none': { ...a, steps: a.steps.map((s, k) => (k ? s : { ...s, bar: -1 })) },
      } : {}),
    }),
  },
  'algoglyph_allpass-phaser': {
    gen: randomPhaser,
    certify: certifyPhaser,
    predict: (req, a) => a.steps[0].gain === req.low && Math.abs(a.steps[0].chain) <= Math.abs(req.samples[0]),
    mutants: (a) => ({
      'the last sample left out': { ...a, steps: a.steps.slice(0, -1) },
      'another value': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, value: s.value + 1e6 })) },
      'another chain': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, chain: s.chain + 1e6 })) },
      'another gain': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, gain: s.gain + 0.1 })) },
      'a stage left out': { ...a, kept: a.kept.slice(1) },
      'another value kept': { ...a, kept: a.kept.map((v, s) => (s ? v : v + 1e6)) },
    }),
  },
  'algoglyph_flanger-chorus': {
    gen: randomFlanger,
    certify: certifyFlanger,
    predict: (req, a) => a.steps[0].value === req.samples[0] && a.steps[0].late === req.delay,
    mutants: (a) => ({
      'the last sample left out': { ...a, steps: a.steps.slice(0, -1) },
      'another value': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, value: s.value + 1e6 })) },
      'another feed': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, fed: s.fed + 1e6 })) },
      'another copy': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, copy: s.copy + 1e6 })) },
      'another delay': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, late: s.late + 1 })) },
      'another longest delay': { ...a, longest: a.longest + 1 },
    }),
  },
  'algoglyph_schroeder-reverb': {
    gen: randomReverb,
    certify: certifyReverb,
    predict: (req, a) => Math.abs(a.steps[0].ring - req.samples[0]) <= 1e-12 * Math.abs(req.samples[0]) && a.gains.length === req.combs.length,
    mutants: (a) => ({
      'the last sample left out': { ...a, steps: a.steps.slice(0, -1) },
      'another ring': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, ring: s.ring + 1e6 })) },
      'another value': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, value: s.value + 1e6 })) },
      'another gain': { ...a, gains: a.gains.map((g, i) => (i ? g : g + 0.01)) },
      'another tail': { ...a, tail: a.tail + 1 },
    }),
  },
  'algoglyph_comb-filter': {
    gen: randomComb,
    certify: certifyComb,
    predict: (req, a) => a.steps[0].value === req.samples[0] && a.steps[0].end === 0,
    mutants: (a) => ({
      'the last sample left out': { ...a, steps: a.steps.slice(0, -1) },
      'another value': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, value: s.value + 1e6 })) },
      'another feed': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, fed: s.fed + 1e6 })) },
      'the line said to start full': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, end: 1e6 })) },
      'another peak': { ...a, peak: a.peak + 1 },
    }),
  },
  'algoglyph_allpass-filter': {
    gen: randomAllpass,
    certify: certifyAllpass,
    predict: (req, a) => Math.abs(a.steps[0].value + req.gain * req.samples[0]) <= 1e-9 * (1 + Math.abs(req.samples[0])),
    mutants: (a) => ({
      'the last sample left out': { ...a, steps: a.steps.slice(0, -1) },
      'another value': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, value: 2 * s.value + 1e6 })) },
      'another feed': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, fed: s.fed + 1e6 })) },
      'the line said to start full': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, end: s.end + 1e6 })) },
      'another energy held': { ...a, held: a.held + 1e12 },
    }),
  },
  'algoglyph_lms-adaptive-filter': {
    gen: randomLms,
    certify: certifyLms,
    predict: (req, a) => a.steps[0].guess === 0 && Math.abs(a.steps[0].error - req.wanted[0]) < 1e-12,
    mutants: (a) => ({
      'the last sample left out': { ...a, steps: a.steps.slice(0, -1) },
      'another weight': { ...a, weights: a.weights.map((w, i) => (i ? w : w + 1)) },
      'another guess': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, guess: s.guess + 1 })) },
      'another error': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, error: s.error + 1 })) },
      'another power': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, power: s.power + 1 })) },
    }),
  },
  'algoglyph_alias-method': {
    gen: randomAlias,
    certify: certifyAlias,
    predict: (req, a) => a.drawn.every((e) => req.weights[e] > 0),
    mutants: (a) => ({
      'a column left out': { ...a, steps: a.steps.slice(1) },
      'another share kept': { ...a, keep: a.keep.map((v, i) => (i ? v : v > 0.5 ? v - 0.1 : v + 0.1)) },
      'an alias that is no entry': { ...a, alias: a.alias.map((v, i) => (i ? v : -1)) },
      'one draw too many': { ...a, drawn: [...a.drawn, 0] },
    }),
  },
  'algoglyph_dynamic-range-compressor': {
    gen: randomCompressor,
    certify: certifyCompressor,
    predict: (req, a) => a.steps.length === req.samples.length && a.steps.every((s) => s.held >= 0),
    mutants: (a) => ({
      'the last sample left out': { ...a, steps: a.steps.slice(0, -1) },
      'another level': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, level: s.level + 1 })) },
      'another reduction asked for': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, asked: s.asked + 1 })) },
      'another in force': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, held: s.held + 1 })) },
      'a value turned round': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, value: -s.value })) },
    }),
  },
  'algoglyph_savitzky-golay': {
    gen: randomSavgol,
    certify: certifySavgol,
    predict: (req, a) => a.steps.at(-1).start === req.samples.length - 2 * req.half - 1,
    mutants: (a) => ({
      'the last value left out': { ...a, steps: a.steps.slice(0, -1) },
      'another weight': { ...a, weights: a.weights.map((w, i) => (i ? w : w + 0.01)) },
      'another noise': { ...a, noise: a.noise + 0.01 },
      'the first value moved on': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, value: s.value + 1000 })) },
      'another window': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, start: 1 })) },
    }),
  },
  'algoglyph_running-median-filter': {
    gen: randomMedian,
    certify: certifyMedian,
    predict: (req, a) => a.steps.at(-1).came === req.samples.at(-1),
    mutants: (a) => ({
      'the last value left out': { ...a, steps: a.steps.slice(0, -1) },
      'the first value above the window': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, value: s.high + 1 })) },
      'another reach': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, low: s.low - 1 })) },
      'one more changed': { ...a, changed: a.changed + 1 },
      'one more moved': { ...a, moved: a.moved + 1 },
    }),
  },
  'algoglyph_chebyshev-filter': {
    gen: randomChebyshev,
    certify: certifyChebyshev,
    predict: (req, a) => a.sections.length === Math.ceil(req.order / 2),
    mutants: (a) => ({
      'a section left out': { ...a, sections: a.sections.slice(1) },
      'another damping': { ...a, sections: a.sections.map((s, i) => (i ? s : { ...s, a1: s.a1 + 0.01 })) },
      'another width': { ...a, width: a.width + 0.1 },
      'half the gain': { ...a, sections: a.sections.map((s, i) => (i ? s : { ...s, b0: s.b0 / 2, b1: s.b1 / 2, b2: s.b2 / 2 })) },
      'the last value left out': { ...a, steps: a.steps.slice(0, -1) },
      'the first value a thousand more': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, value: s.value + 1000 })) },
    }),
  },
  'algoglyph_butterworth-filter': {
    gen: randomButterworth,
    certify: certifyButterworth,
    predict: (req, a) => a.sections.length === Math.ceil(req.order / 2),
    mutants: (a) => ({
      'a section left out': { ...a, sections: a.sections.slice(1) },
      'another damping': { ...a, sections: a.sections.map((s, i) => (i ? s : { ...s, a1: s.a1 + 0.01 })) },
      'half the gain': { ...a, sections: a.sections.map((s, i) => (i ? s : { ...s, b0: s.b0 / 2, b1: s.b1 / 2, b2: s.b2 / 2 })) },
      'the last value left out': { ...a, steps: a.steps.slice(0, -1) },
      'the first value a thousand more': { ...a, steps: a.steps.map((s, n) => (n ? s : { ...s, value: s.value + 1000 })) },
    }),
  },
  'algoglyph_evenly-spaced-lines': {
    gen: randomEvenLines,
    certify: certifyEvenLines,
    predict: (req, a) => a.places === (a.at.length ? Math.round((a.at.at(-1) - a.start) / a.spacing) + 1 : 0),
    mutants: (a, req) => ({
      ...(a.at.length && { 'every line counted, not every place': ((at) => ({ ...a, at, places: at.length === a.at.length ? a.places + 1 : at.length }))(req.lines.filter((x) => x >= a.at[0] && x <= a.at.at(-1) && Math.abs(x - a.start - a.spacing * Math.round((x - a.start) / a.spacing)) <= req.tolerance)) }),
      'another start': { ...a, start: a.start + 1 },
      'one hertz wider': { ...a, spacing: a.spacing + 1 },
      'one place more': { ...a, places: a.places + 1 },
      'a step too many': { ...a, steps: [...a.steps, { from: 0, to: 1, spacing: 1, at: [0, 1] }] },
      'another set of lines': { ...a, at: a.at.length ? a.at.slice(1) : req.lines.length ? req.lines : [0] },
      ...(a.steps.length && { 'another two lines suggested it': { ...a, steps: a.steps.map((s, k) => (k ? s : { ...s, from: s.from - 1 })) }, 'the last step left out': { ...a, steps: a.steps.slice(0, -1) } }),
    }),
  },
  'algoglyph_rds-block-sync': {
    gen: randomRds,
    certify: certifyRds,
    predict: (req, a) => a.steps.length === (a.start < 0 ? 0 : Math.floor((req.bits.length - a.start) / 26)),
    mutants: (a) => ({
      'another start': { ...a, start: a.start + 1 },
      'one more lost': { ...a, lost: a.lost + 1 },
      'another station': { ...a, station: a.station + 1 },
      'another letter': { ...a, name: `~${a.name.slice(1)}` },
      'one block too many': { ...a, steps: [...a.steps, { at: 0, block: 'A', syndrome: 0, data: 0, state: 'good' }] },
      ...(a.steps.length && { 'another syndrome': { ...a, steps: a.steps.map((s, k) => (k ? s : { ...s, syndrome: s.syndrome ^ 1 })) } }),
    }),
  },
  'algoglyph_adsb-cpr': {
    gen: randomCpr,
    certify: certifyCpr,
    predict: (req, a) => a.steps.every((s, k) => s.zones === [60, a.zones_of_longitude][k]) && a.address === req.odd.slice(2, 8),
    mutants: (a, req) => ({
      'another address': { ...a, address: a.address === '000000' ? '000001' : '000000' },
      '100 ft more': { ...a, altitude_ft: (a.altitude_ft ?? 0) + 100 },
      'one zone of longitude more': { ...a, zones_of_longitude: a.zones_of_longitude + 1 },
      'the next zone of latitude': { ...a, latitude: a.latitude + (req.newest_odd ? 360 / 59 : 6), latitude_zones: a.latitude_zones.map((z) => z + 1) },
      'both reports a zone on': { ...a, latitude: a.latitude + (req.newest_odd ? 360 / 59 : 6), latitude_zones: a.latitude_zones.map((z) => z + 1),
        steps: a.steps.map((s, k) => (k ? s : { ...s, even_zone: s.even_zone + 1, odd_zone: s.odd_zone + 1, even_at: s.even_at + 6, odd_at: s.odd_at + 360 / 59 })) },
      'ten metres north': { ...a, latitude: a.latitude + 1e-4 },
      'another index': { ...a, steps: a.steps.map((s) => ({ ...s, index: s.index + 1 })) },
      'no longitude round': { ...a, steps: a.steps.slice(0, 1) },
    }),
  },
  'algoglyph_digital-pll': {
    gen: randomLoop,
    certify: certifyLoop,
    predict: (req, a) => a.damping === req.kp / (2 * Math.sqrt(req.ki)),
    mutants: (a, req) => ({
      'another frequency found': { ...a, frequency: a.frequency + 0.01 * req.sample_rate },
      'the damping doubled': { ...a, damping: 2 * a.damping },
      'settled one sample more': { ...a, settled: a.settled + 1 },
      'the last sample left out': { ...a, steps: a.steps.slice(0, -1) },
      'the last error 0.01 less': { ...a, steps: a.steps.map((s, n) => (n === a.steps.length - 1 ? { ...s, error: s.error - 0.01 } : s)) },
      'the last phase 0.01 off': { ...a, steps: a.steps.map((s, n) => (n === a.steps.length - 1 ? { ...s, phase: s.phase > 0 ? s.phase - 0.01 : s.phase + 0.01 } : s)) },
    }),
  },
  'algoglyph_polyphase-resampler': {
    gen: randomResampling,
    certify: certifyResampling,
    predict: (req, a) => `${predictResampling(req)}` === `${a.steps.map((s) => s.value)}`,
    mutants: (a) => ({
      'one product more': { ...a, multiplications: a.multiplications + 1 },
      'another count with the zeros': { ...a, stuffed: a.stuffed + 1 },
      'the first gain one more': { ...a, gains: a.gains.map((g, r) => (r ? g : g + 1)) },
      'the last output left out': { ...a, steps: a.steps.slice(0, -1) },
      'the first output one more': { ...a, steps: a.steps.map((s, m) => (m ? s : { ...s, value: s.value + 1 })) },
      'the last phase one more': { ...a, steps: a.steps.map((s, m) => (m === a.steps.length - 1 ? { ...s, phase: s.phase + 1 } : s)) },
    }),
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

// ---------------------------------------------------------------- A* with an estimate ---------

/** The estimate the request asks for: 0, or the straight line to the target over its coordinates. */
function estimateOf(req) {
  const at = req.input.graph.coordinates, goal = at?.[req.params.target];
  return req.params.heuristic === 'euclidean' ? (v) => Math.hypot(at[v][0] - goal[0], at[v][1] - goal[1]) : () => 0;
}

/**
 * Whether the estimate is the same number in every arithmetic: 0, or every vertex on the target's
 * row or column, where the straight line is one subtraction. Elsewhere it is a rounded square root,
 * and two correct ones may differ in the last bit, which decides a tie the other way.
 */
export function estimateIsExact(req) {
  const at = req.input.graph.coordinates, goal = at?.[req.params.target];
  return req.params.heuristic !== 'euclidean' || Object.values(at).every((p) => p[0] === goal[0] || p[1] === goal[1]);
}

/**
 * The path by LP duality, as Dijkstra's, and the work by the theorem of Hart, Nilsson and Raphael
 * (1968): with an estimate that never exceeds an edge's own share (here every cost is at least the
 * straight line between its ends), A* expands every vertex v with g*(v) + h(v) < C* and none with
 * g*(v) + h(v) > C*. Without a path it expands exactly what can be reached. Which of the vertices at
 * equality are expanded depends on the order of ties: that is for `predict`, not for this checker.
 * A vertex is expanded once, and each edge out of it pushes at most once, so the pushes are at most
 * the start's own and the edges out of the vertices that can be reached.
 */
export function certifyAstar(req, a) {
  const { reasons } = certifyShortestPath(req, a), h = estimateOf(req);
  const asked = req.params.heuristic ?? 'zero';
  if (a.heuristic !== asked) reasons.push(`the estimate is ${a.heuristic}, not ${asked}`);
  for (const k of ['start', 'target']) if (a[k] !== req.params[k]) reasons.push(`the ${k} is ${a[k]}, not ${req.params[k]}`);
  const g = bellmanFord(req.input.graph.edges, req.params.start), best = g.get(req.params.target);
  const status = best === Infinity ? 'no_path' : 'found';
  if (a.status !== status) reasons.push(`the status is ${a.status}, not ${status}`);
  const reached = [...g].filter(([, d]) => d !== Infinity), f = reached.map(([v, d]) => d + h(v)), slack = 1e-9 * (1 + Math.abs(best));
  const [least, most] = best === Infinity ? [reached.length, reached.length]
    : [Math.max(1, f.filter((x) => x < best - slack).length), f.filter((x) => x <= best + slack).length];
  if (!(a.expansions >= least && a.expansions <= most)) reasons.push(`${a.expansions} expansions, outside ${least} to ${most}`);
  const popped = a.expansions + a.stale_skipped;
  const most_pushed = 1 + req.input.graph.edges.filter((e) => g.get(e.from) !== Infinity).length;
  if (!(a.pushed <= most_pushed)) reasons.push(`${a.pushed} pushes, and the start with the edges out of reached vertices are ${most_pushed}`);
  if (!(a.stale_skipped >= 0 && (best === Infinity ? a.pushed === popped : a.pushed >= popped))) reasons.push(`${a.pushed} pushes do not cover ${popped} pops`);
  return { ok: !reasons.length, reasons };
}

/** A digraph with no coordinates, on two crossing lines (an exact estimate) or in the plane; whole or quarter costs no shorter than the straight line. */
export function randomAstar(seed) {
  const req = randomShortestPath(seed), r = rng(seed ^ 0x5f3759df), { edges } = req.input.graph, kind = seed % 3;
  if (kind === 0) return seed % 2 ? req : { ...req, params: { ...req.params, heuristic: 'zero' } };
  const some = () => Math.floor(r() * 21) - 10, goal = [some(), some()];
  const at = Object.fromEntries(vertices(edges).map((v) => [v, v === req.params.target ? goal
    : kind === 2 ? [some(), some()] : r() < 0.5 ? [goal[0], some()] : [some(), goal[1]]]));
  const far = (e) => Math.ceil(Math.hypot(at[e.from][0] - at[e.to][0], at[e.from][1] - at[e.to][1]));
  return { input: { kind: 'graph', graph: { edges: edges.map((e) => ({ ...e, cost: far(e) + (r() < 0.5 ? 0 : e.cost) })), coordinates: at } },
    params: { ...req.params, heuristic: 'euclidean' } };
}

CERTIFIED.algoglyph_graph_astar = {
  gen: randomAstar,
  certify: certifyAstar,
  // the counters one by one where the estimate is exact; elsewhere the theorem's bounds, which the
  // checker holds: an exact count there would rest on how two libraries round a square root
  predict: (req, a) => {
    if (!estimateIsExact(req)) return certifyAstar(req, a).ok;
    const p = predictDijkstra(req, estimateOf(req));
    return p.expansions === a.expansions && p.pushed === a.pushed && p.stale_skipped === a.stale_skipped;
  },
  mutants: (a, req) => ({
    ...CERTIFIED.algoglyph_graph_dijkstra.mutants(a, req),
    'no expansion': { ...a, expansions: 0 },
    'more vertices expanded than can be reached': { ...a, expansions: vertices(req.input.graph.edges).length + 1, pushed: a.pushed + vertices(req.input.graph.edges).length + 1 },
    'fewer pushes than pops': { ...a, pushed: a.expansions + a.stale_skipped - 1 },
    'another start': { ...a, start: a.target === a.start ? `${a.start}'` : a.target },
    'another target': { ...a, target: a.target === a.start ? `${a.target}'` : a.start },
    'a status nobody defined': { ...a, status: 'done' },
    'more pushes than the edges give': { ...a, pushed: 2 + req.input.graph.edges.length, ...(a.status === 'no_path' ? { stale_skipped: 2 + req.input.graph.edges.length - a.expansions } : {}) },
    'the estimate renamed': { ...a, heuristic: a.heuristic === 'zero' ? 'euclidean' : 'zero' },
  }),
};

// ---------------------------------------------------------------- every other served tool -----

/**
 * Every served tool not in CERTIFIED, classified, so that no tool is served without a decision
 * (rule project.mcp-answers-certified). `candidate`: its answers have a certificate a short checker
 * can verify; it joins CERTIFIED when its kernel next changes, or sooner. `none`: why its answers
 * cannot be certified. A new tool fails test/mcp-certificates.test.ts until it is in one of the two.
 */
export const UNCERTIFIED = {
  'algoglyph_foucault-pendulum': { status: 'candidate', certificate: 'every listed state is one exact Runge–Kutta step from the state before it, within what 19 roundings can do, computed in whole numbers; the contract oracle already judges them so' },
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
  'algoglyph_merkle-tree': { status: 'candidate', certificate: 'the root recomputed by recursion from the blocks, every inclusion proof climbed to it, the blocks sent exactly those that differ word by word, and each audit stopping at the entry tampered with' },
  'algoglyph_ccw-intersection': { status: 'candidate', certificate: 'every pair decided again by solving for the meeting point in exact integer fractions; the listed pairs are exactly the meeting ones' },
  'algoglyph_fibonacci-sphere': { status: 'candidate', certificate: 'every point found again from powers of one rotation, every distance from two heights and the turn between them, and the order judged by its keys: the place of the first neighbour and the row of the edge, rising within each search' },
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
  algoglyph_lab_sorting: { status: 'candidate', certificate: 'the one sorted output is ascending and a permutation of the keys, and the counts of the sorts whose cost is a closed form (insertion, selection, bubble) are that form; scripts/lib/lab-oracle.mjs already judges both' },
  'algoglyph_lab_graph-search': { status: 'candidate', certificate: 'both paths step through open cells from start to goal, the breadth-first one as long as an independent search says, the depth-first one the recursive walk in the stated order; scripts/lib/lab-oracle.mjs already judges both' },
  'algoglyph_lab_shortest-paths': { status: 'candidate', certificate: 'every run gives the same distances, each the tail\'s plus the weight of an edge into its vertex and none above such an offer; scripts/lib/lab-oracle.mjs already judges them by a recursion against the edges' },
  'algoglyph_lab_strong-components': { status: 'candidate', certificate: 'both runs list the same components, those of mutual reachability by a breadth-first search from every vertex; scripts/lib/lab-oracle.mjs already judges them so' },
  'algoglyph_lab_union-find': { status: 'candidate', certificate: 'all five runs list the same sets, those a search along the connections finds, and each made the reads and writes of its documented run; scripts/lib/lab-oracle.mjs already judges them so' },
  algoglyph_pathfinding_compare: { status: 'candidate', certificate: 'grid paths checked against a breadth-first search in scripts/mcp-proof.mjs; not yet seeded' },
  'algoglyph_binary-search': { status: 'candidate', certificate: 'an index holding the key, or two neighbours that bracket it in the ascending list' },
  'algoglyph_geofence-margin': { status: 'candidate', certificate: 'the point of the nearest edge that attains the margin, no edge nearer, and for a polygon the winding number over integers whose parity is the sign; the contract oracle already judges all three' },
  'algoglyph_civil-days': { status: 'candidate', certificate: 'the day count by whole years and months from year 0, which shares no step with the eras, and the date the to-date row turns it back into' },
  'algoglyph_ray-casting-bvh': { status: 'candidate', certificate: 'for each ray the named triangle and its two weights, whose point is the ray’s point at the time given, and for every other triangle that it is met no earlier; the contract oracle already judges both by brute force' },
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
