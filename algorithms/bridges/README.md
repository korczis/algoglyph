---
id: bridges
title: Bridges
taxonomy: graphs/connectivity
status: live
engine: graph
sources:
  - id: sedgewick-aic
    ref: "Part 5: Graph Algorithms"
  - id: tarjan-1972-dfs
    purpose: history
tags:
  - bridges
  - edge connectivity
  - dfs
complexity: "O(V + E)"
interaction: "Tap a vertex to start from it."
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
    - Find the bridges with a depth-first search and low points, a tree edge being one exactly when nothing below it has a back edge reaching its upper end or above.
    - See that any edge on a cycle survives, so a bridge is the only link between the two sides it joins.
    - Compare the inputs, the random sparse one with many vertices hanging by one edge and the small-world ring with usually no bridge at all, every edge lying on some cycle around the ring.
  prerequisites:
    - depth-first-search
  misconceptions:
    - "An edge between two vertices of high degree cannot be a bridge; only a cycle through the edge saves it, whatever the degrees."
    - "Two edges between the same two vertices are both bridges; each is a way round the other, so neither is."
  exercises:
  - id: reach-the-end-itself
    prompt: "Call a tree edge a bridge also when its subtree reaches the upper end of the edge itself. Every cycle now loses its first tree edge; find one in the reference graph and walk round it."
    input: { vertices: 10, start: 0, edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [5, 6], [7, 8]] }
    mutations:
    - { find: "low[u] > disc[p]", replace: "low[u] >= disc[p]" }
    violates: [bridge-iff-deletion-separates, bridge-counts-recount, bridge-trace-replays]
  - id: skip-by-vertex
    prompt: "Refuse to walk back to the parent vertex, instead of along the edge the vertex was entered by. With one edge between two vertices this is the same; with two, the second one is overlooked and a bridge is reported that is none."
    input: { vertices: 3, start: 0, edges: [[0, 1], [0, 1], [1, 2]] }
    mutations:
    - { find: "if e == via[u] {", replace: "if top > 0 && (eu[e] == su[top - 1] || ev[e] == su[top - 1]) {" }
    violates: [bridge-iff-deletion-separates, bridge-counts-recount, bridge-trace-replays]
  - id: keep-the-low-point
    prompt: "Do not pass a finished vertex's low point up to its parent. On a ring only the last vertex knows of the way back, so the edges above it look like bridges."
    input: { vertices: 4, start: 0, edges: [[0, 1], [1, 2], [2, 3], [3, 0]] }
    mutations:
    - { find: "low[p] = low[u];", replace: "low[p] = low[p];" }
    violates: [bridge-iff-deletion-separates, bridge-counts-recount, bridge-trace-replays]
  - id: check-lies
    prompt: "The bridges on cycles again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer."
    input: { vertices: 10, start: 0, edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [5, 6], [7, 8]] }
    mutations:
    - { find: "low[u] > disc[p]", replace: "low[u] >= disc[p]" }
    - { find: "fn check(input, output) {", replace: "fn check(input, output) {\n    return true;" }
    violates: [bridge-iff-deletion-separates, bridge-counts-recount, bridge-trace-replays]
algorithm:
  paradigm: search
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: bridge-graph, statement: "vertices is an integer from 1 to 300, start is one of the vertices 0 to vertices − 1, and edges is a list of at most 600 undirected edges [from, to] between those vertices; loops and repeated edges are allowed, and a third number in an edge is not read." }
  oracle: bridges-by-deletion
  properties:
  - bridge-iff-deletion-separates
  - bridge-counts-recount
  - bridge-trace-replays
  trace:
    path: events
    adapter: bridge-events
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: "Lean maturity: compiled property proofs of a model. It proves that deleting an edge whose ends stay joined keeps every pair of vertices joined, and that deleting any other edge separates its own ends, so testing the two ends is enough. It does not connect low points to that definition. Nothing proves that algorithm.rhai computes this model; the Rhai is conformance-tested by the independent oracle, the reference cases and the broken variants."
    case_theorems:
      file: cases.lean
      namespace: Bridges
      title: 'Bridges, the reference cases stated to Lean'
      statement: 'bridges (ConnectedComponents.edges {edges}) = {bridges}'
      proof: by decide
  cases: cases.json
  walk:
    edit: { find: "low[u] > disc[p]", replace: "low[u] >= disc[p]" }
    editViolates: bridge-iff-deletion-separates
    editLabel: "an edge is a bridge exactly when deleting it separates its ends"
    stepWord: Event
    lieViolates: [bridge-iff-deletion-separates, bridge-counts-recount, bridge-trace-replays]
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
    note: 'Each row is an edge between its from and to vertices, either way round; a row listed twice is two parallel edges. Vertices are your distinct ids, numbered from 0 in ascending order of id, at most 300 of them; edges to ids past the first 300 are left out and the Input readout says how many. The weight column is read but not used: this algorithm looks only at which vertices are joined. An edge listed twice is never a bridge, since its twin still joins the two ends, and a self-loop never is. The search starts from your smallest id (tap a vertex to start from it), which changes the drawing but not which edges are bridges. Your graph is laid out by a force layout from a circle in id order, the same picture wherever the link is opened.'
claims:
  - id: bridges-by-removal-on-random
    statement: >-
      On the random sparse input 15 edges leave more components when deleted, counted by deleting
      each edge in turn and searching breadth-first in algorithms/bridges/tests/bridges-claims.test.ts, and the low
      points find 15 bridges, exactly.
    readout: Bridges
    expect: { value: 15 }
    setup:
      params: { shape: random }
  - id: bridges-by-removal-on-islands
    statement: >-
      On the Separate islands input deletion finds 9 bridges, and the search finds 9, exactly.
    readout: Bridges
    expect: { value: 9 }
    setup:
      params: { shape: islands }
  - id: bridges-by-removal-at-one-edge-per-vertex
    statement: >-
      At 1 edge per vertex the random input has 17 bridges by deletion, and the search finds 17,
      exactly.
    readout: Bridges
    expect: { value: 17 }
    setup:
      params: { shape: random, edgesPerVertex: 1 }
  - id: no-bridge-on-the-small-world
    statement: >-
      Deleting any one edge of the small-world ring leaves its ends connected at both seeds listed,
      counted by deletion in the test, so no bridge, exactly.
    readout: Bridges
    expect: { value: 0 }
    setup:
      params: { shape: small-world }
      seeds: [4242, 7]
  - id: no-bridge-on-the-geometric
    statement: >-
      Every vertex of the geometric input is joined to its three nearest, so none hangs by one
      edge, and at both seeds listed no edge is the only link between two clusters either:
      deletion finds no bridge, exactly.
    readout: Bridges
    expect: { value: 0 }
    setup:
      seeds: [4242, 7]
  - id: every-edge-of-a-forest-is-a-bridge
    statement: >-
      At 0.5 edges per vertex the random input is a forest at both seeds listed (its edges number
      its vertices less its components, counted in the test), and no edge of a forest lies on a
      cycle: the bridges equal the Graph readout's edges, with no tolerance.
    readout: Bridges
    expect: { against: Graph, against_number: 2, tolerance: 0 }
    setup:
      params: { shape: random, edgesPerVertex: 0.5 }
      seeds: [4242, 7]
  - id: forest-on-random
    statement: >-
      The depth-first forest has one edge fewer than vertices in each tree: the random input has
      70 vertices in 10 components by breadth-first search, so 60 DFS tree edges, exactly.
    readout: DFS tree edges
    expect: { value: 60 }
    setup:
      params: { shape: random }
  - id: tree-edges-that-are-not-bridges-on-random
    statement: >-
      Every bridge is a tree edge, so the tree edges that are not bridges are the forest less the
      bridges: 60 − 15 = 45 by the test's breadth-first search and deletion, exactly.
    readout: Tree edges that are not bridges
    expect: { value: 45 }
    setup:
      params: { shape: random }
  - id: tree-spans-the-geometric
    statement: >-
      The geometric input is connected at both seeds listed, so its depth-first tree has one edge
      fewer than the graph has vertices: DFS tree edges minus the Graph readout's vertices is −1,
      with no tolerance.
    readout: DFS tree edges
    expect: { against: Graph, offset: -1, tolerance: 0 }
    setup:
      seeds: [4242, 7]
  - id: scans-skip-the-edge-in
    statement: >-
      Each vertex scans its whole edge list except the tree edge it was reached by: 2m − n + c =
      2 · 120 − 70 + 1 = 171 edges examined on the geometric input, from the test's own count,
      exactly.
    readout: Edges examined
    expect: { value: 171 }
---

The edges whose removal disconnects the graph, found from DFS low points.

The same depth-first search with low points: thick edges are the tree, edges in the frontier colour are back edges. When the search ends the bridges are drawn thickest. A tree edge is a bridge exactly when nothing below it has a back edge reaching its upper end or above; any edge on a cycle survives.

On the random sparse input many vertices hang by a single edge, and each such edge is a bridge; on the geometric input every vertex is joined to its three nearest, so none hangs by one edge, and a bridge there, in the runs that have one, is the only link between two clusters. On the small-world ring there are usually none, because every edge lies on some cycle around the ring.

Each bridge is repainted from the tree to the bridge state when the search ends, so the tree row counts the tree edges that are not bridges; the DFS tree edges row is the whole forest, one edge fewer than vertices in each component.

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
| `bridge` | [false, false, false, true, … 9 items] |
| `bridges` | [3, 7, 8] |
| `count` | 3 |
| `events` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }, … 22 items] |
| `roots` | 3 |
| `scans` | 11 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `count`, `roots`, `scans`
- a chart of `bridges`
- a table of `events` (["edge", "event", "low", "other", "vertex"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bridges) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/bridges) |
| CLI | `echo '{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,5],[5,3],[5,6],[7,8]],"start":0,"vertices":10}' \| just capabilities invoke algoglyph.bridges -` |
| Rhai | `bridges(#{ … })` or `invoke("algoglyph.bridges", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.bridges/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_bridges` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
