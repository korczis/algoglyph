---
id: articulation-points
title: Articulation points and biconnected components
taxonomy: graphs/connectivity
status: live
engine: graph
sources:
  - id: sedgewick-aic
    ref: "Part 5: Graph Algorithms"
  - id: tarjan-1972-dfs
    purpose: history
tags:
  - articulation points
  - biconnectivity
  - dfs
complexity: "O(V + E)"
interaction: "Tap a vertex to start from it."
related:
  - bridges
  - depth-first-search
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
    - Find the articulation points with one depth-first search and low points, a vertex being one exactly when some child's subtree has no back edge climbing above it.
    - Read the low points off the DFS tree (the thick edges) and the back edges (the frontier colour) they are computed from.
    - Count the biconnected blocks, the pieces that stay connected when any single vertex is removed, which share at most one vertex with each other, always an articulation point.
  prerequisites:
    - depth-first-search
  misconceptions:
    - Lying on a cycle does not spare a vertex; one where a cycle meets a branch or another cycle is still the only way between them, and the plate counts those apart as articulation points on a cycle.
    - "Every end of a bridge is a cut vertex; an end with no other edge is not, since deleting it leaves the rest in one piece."
  exercises:
  - id: any-root-separates
    prompt: "Flag a root as soon as it has one tree child instead of two. The start of the reference graph lies on a triangle and deleting it separates nothing; the oracle names it."
    input: { vertices: 10, start: 0, edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [5, 6], [7, 8]] }
    mutations:
    - { find: "children[v] >= 2", replace: "children[v] >= 1" }
    violates: [cut-iff-deletion-separates, cut-counts-recount]
  - id: climb-above-only
    prompt: "Close a block only when the subtree does not even reach the vertex itself, the rule for bridges. Vertices where cycles meet are then missed and the edges of a cycle stay without a block."
    input: { vertices: 10, start: 0, edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [5, 6], [7, 8]] }
    mutations:
    - { find: "low[u] >= disc[p]", replace: "low[u] > disc[p]" }
    violates: [cut-iff-deletion-separates, blocks-stay-joined, blocks-in-order-closed, cut-counts-recount, cut-trace-replays]
  - id: bridge-counted-as-cycle
    prompt: "Count a block of a single edge as one that holds a cycle. On a path the middle vertex is a cut vertex and lies on no cycle, yet `on_cycle` now says 1."
    input: { vertices: 3, start: 0, edges: [[0, 1], [1, 2]] }
    mutations:
    - { find: "size[block[i]] >= 2", replace: "size[block[i]] >= 1" }
    violates: [cut-counts-recount]
  - id: check-lies
    prompt: "The missed cut vertices again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer."
    input: { vertices: 10, start: 0, edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [5, 6], [7, 8]] }
    mutations:
    - { find: "low[u] >= disc[p]", replace: "low[u] > disc[p]" }
    - { find: "fn check(input, output) {", replace: "fn check(input, output) {\n    return true;" }
    violates: [cut-iff-deletion-separates, blocks-stay-joined, blocks-in-order-closed, cut-counts-recount, cut-trace-replays]
algorithm:
  paradigm: search
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: cut-vertex-graph, statement: "vertices is an integer from 1 to 300, start is one of the vertices 0 to vertices − 1, and edges is a list of at most 600 undirected edges [from, to] between those vertices; loops and repeated edges are allowed, and a third number in an edge is not read." }
  oracle: cuts-by-deletion
  properties:
  - cut-iff-deletion-separates
  - blocks-stay-joined
  - blocks-in-order-closed
  - cut-counts-recount
  - cut-trace-replays
  trace:
    path: events
    adapter: cut-events
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: "Lean maturity: compiled property proofs of a model. It proves that a vertex with at most one neighbour, loops aside, is never a cut vertex: every walk between two other vertices has a walk that avoids it. It does not connect low points to the definition, and says nothing about the blocks. Nothing proves that algorithm.rhai computes this model; the Rhai is conformance-tested by the independent oracle, the reference cases and the broken variants."
    case_theorems:
      file: cases.lean
      namespace: ArticulationPoints
      title: 'Articulation points, the reference cases stated to Lean'
      statement: 'cuts {vertices} (ConnectedComponents.edges {edges}) = {points}'
      proof: by decide
  cases: cases.json
  walk:
    edit: { find: "children[v] >= 2", replace: "children[v] >= 1" }
    editViolates: cut-iff-deletion-separates
    editLabel: "a vertex is flagged exactly when deleting it separates its piece"
    stepWord: Event
    lieViolates: [cut-iff-deletion-separates, blocks-stay-joined, blocks-in-order-closed, cut-counts-recount, cut-trace-replays]
bounds:
  model: "edges examined: each vertex scans its incident edges once, skipping the tree edge it was reached by"
  best: "2m − n + c on every input, c its components"
  worst: "2m − n + c on every input"
data:
  - id: edges
    title: Your edges (from, to, weight)
    kind: table
    accepts: [csv, json]
    columns:
      - { key: from, unit: id, min: -1.0e12, max: 1.0e12 }
      - { key: to, unit: id, min: -1.0e12, max: 1.0e12 }
      - { key: weight, unit: '1', min: -1.0e12, max: 1.0e12 }
    rows: { min: 1, max: 3000 }
    bytes: 131072
    replaces: shape
    ignores: [n, edgesPerVertex]
    url_bytes: 1800
    note: 'Each row is an edge between its from and to vertices, either way round; a row listed twice is two parallel edges. Vertices are your distinct ids, numbered from 0 in ascending order of id, at most 300 of them; edges to ids past the first 300 are left out and the Input readout says how many. The weight column is read but not used: this algorithm looks only at which vertices are joined. A self-loop separates nothing and belongs to no block; two parallel rows form a block of their own. The search starts from your smallest id (tap a vertex to start from it), which changes the drawing but not which vertices are cut vertices. Your graph is laid out by a force layout from a circle in id order, the same picture wherever the link is opened.'
claims:
  - id: no-cut-vertex-on-the-geometric
    statement: >-
      Deleting any one vertex of the default 70-vertex geometric input leaves the rest connected,
      as deleting each in turn and counting the components by breadth-first search shows in
      algorithms/articulation-points/tests/articulation-points-claims.test.ts at both seeds listed, so no articulation point,
      exactly.
    readout: Articulation points
    expect: { value: 0 }
    setup:
      seeds: [4242, 7]
  - id: cut-vertices-by-removal-on-random
    statement: >-
      On the random sparse input 12 vertices leave more components when deleted, counted by the
      same deletion and breadth-first search in the test, and the search marks 12, exactly.
    readout: Articulation points
    expect: { value: 12 }
    setup:
      params: { shape: random }
  - id: cut-vertices-by-removal-on-islands
    statement: >-
      On the Separate islands input deletion finds 21 cut vertices, and the search marks 21,
      exactly.
    readout: Articulation points
    expect: { value: 21 }
    setup:
      params: { shape: islands }
  - id: cut-vertices-by-removal-on-islands-at-300
    statement: >-
      At 300 vertices the islands have 108 cut vertices by deletion, and the search marks 108,
      exactly.
    readout: Articulation points
    expect: { value: 108 }
    setup:
      params: { shape: islands, n: 300 }
  - id: cut-vertices-on-a-cycle-on-islands
    statement: >-
      Lying on a cycle does not spare a vertex: of the islands' cut vertices, 20 also have an edge
      whose deletion leaves its two ends connected, an edge on a cycle, counted by deletion in the
      test, and the plate counts 20 articulation points on a cycle, exactly.
    readout: Articulation points on a cycle
    expect: { value: 20 }
    setup:
      params: { shape: islands }
  - id: blocks-by-the-block-cut-identity-on-islands
    statement: >-
      The blocks and the cut vertices of a connected graph form a tree, so its blocks number
      1 + Σ (c(G − v) − c(G)) over its vertices; summed over the islands' components the identity
      gives 26 blocks with no search for blocks (the derivation is in the test), and the search
      pops 26, exactly.
    readout: Biconnected blocks
    expect: { value: 26 }
    setup:
      params: { shape: islands }
  - id: a-forest-is-all-blocks-of-one-edge
    statement: >-
      At 0.5 edges per vertex the random input is a forest at both seeds listed (its edges number
      its vertices less its components, counted by breadth-first search in the test), and in a
      forest every edge is a block of its own: the blocks equal the Graph readout's edges, with no
      tolerance.
    readout: Biconnected blocks
    expect: { against: Graph, against_number: 2, tolerance: 0 }
    setup:
      params: { shape: random, edgesPerVertex: 0.5 }
      seeds: [4242, 7]
  - id: a-forest-cuts-at-every-inner-vertex
    statement: >-
      In a forest a vertex separates its tree exactly when it has two neighbours or more: the
      random input at 0.5 edges per vertex has 19 such vertices, counted from its degrees in the
      test, and the search marks 19 articulation points, exactly.
    readout: Articulation points
    expect: { value: 19 }
    setup:
      params: { shape: random, edgesPerVertex: 0.5 }
  - id: tree-spans-the-geometric
    statement: >-
      The geometric input is connected at both seeds listed (breadth-first search in the test), so
      the depth-first tree has one edge fewer than the graph has vertices: DFS tree edges minus
      the Graph readout's vertices is −1, with no tolerance.
    readout: DFS tree edges
    expect: { against: Graph, offset: -1, tolerance: 0 }
    setup:
      seeds: [4242, 7]
  - id: forest-on-random
    statement: >-
      A depth-first forest has one edge fewer than vertices in each tree, one tree per component:
      the random input has 70 vertices in 10 components by breadth-first search, so 60 DFS tree
      edges, exactly.
    readout: DFS tree edges
    expect: { value: 60 }
    setup:
      params: { shape: random }
  - id: scans-skip-the-edge-in
    statement: >-
      Each vertex scans its whole edge list except the tree edge it was reached by, so the edges
      examined are 2m − n + c: the geometric input's 120 edges, 70 vertices and one component
      (counted in the test) give 171, exactly.
    readout: Edges examined
    expect: { value: 171 }
  - id: scans-skip-the-edge-in-on-islands
    statement: >-
      On the islands 2m − n + c is 2 · 101 − 70 + 4 = 136, from the test's own count of edges and
      components, exactly.
    readout: Edges examined
    expect: { value: 136 }
    setup:
      params: { shape: islands }
---

The vertices whose removal disconnects the graph, and the blocks they separate.

Thick edges form the DFS tree and edges in the frontier colour are back edges. When the search ends, the articulation points are filled with the foreground colour and ringed. A vertex is one exactly when some child’s subtree has no back edge climbing above it, which is why the joints of a chain and the only link to a pendant cluster light up. Lying on a cycle does not spare a vertex: one where a cycle meets a branch or another cycle is still the only way between them, and lights up too.

The readouts give the number of articulation points and of biconnected blocks: the pieces that stay connected when any single vertex is removed, which share at most one vertex with each other, always an articulation point.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `edges` | json | [[0, 1], [1, 2], [2, 0], [2, 3], … 9 items] | at most 600 items |
| `start` | integer | 0 | 0 to 299 |
| `vertices` | integer | 10 | 1 to 300 |

## Result of the reference request

| Field | Value |
|---|---|
| `block` | [3, 3, 3, 2, … 9 items] |
| `blocks` | 5 |
| `count` | 3 |
| `cut` | [false, false, true, true, … 10 items] |
| `events` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }, … 22 items] |
| `on_cycle` | 3 |
| `points` | [2, 3, 5] |
| `scans` | 11 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `blocks`, `count`, `on_cycle`, `scans`
- a chart of `block`
- a table of `events` (["block", "event", "low", "other", "vertex"])
- a chart of `points`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.articulation-points) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/articulation-points) |
| CLI | `echo '{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,5],[5,3],[5,6],[7,8]],"start":0,"vertices":10}' \| just capabilities invoke algoglyph.articulation-points -` |
| Rhai | `articulation_points(#{ … })` or `invoke("algoglyph.articulation-points", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.articulation-points/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_articulation-points` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
