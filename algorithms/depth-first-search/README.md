---
id: depth-first-search
title: Depth-first search
taxonomy: graphs/search
status: live
engine: graph
labs:
  - graph-search
sources:
  - id: sedgewick-aic
    ref: "Part 5: Graph Algorithms"
tags:
  - dfs
  - graph search
  - stack
complexity: "O(V + E)"
interaction: "Tap a vertex to start from it."
related:
  - topological-sort
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
    - Follow a vertex turning grey when entered and black when its edges are exhausted, the stack growing deep before it backs up.
    - Tell the DFS tree edges from the back edges, each from a vertex to an ancestor still on the stack, and see that every back edge closes a cycle.
    - Count the trees of the forest a disconnected or directed input gives, the search restarting from the lowest-numbered vertex not yet visited.
    - Compare the depth of the stack on the grid with the breadth-first frontier on the same input.
  prerequisites:
    - breadth-first-search
  misconceptions:
    - "The entry times alone say which edges are back edges; an edge to a vertex entered earlier may lead to one already finished, and only an edge to a vertex still open closes a cycle."
    - "A graph has one depth-first forest; the times and the parents depend on the start and on the order in which each vertex's edges are listed."
  exercises:
  - id: another-valid-search
    prompt: "Start the later trees from the last vertex down instead of from 0 up. The result is still a depth-first forest, so the times nest and no edge is skipped, but it is not the documented search; read which properties say so."
    input: { vertices: 6, directed: true, start: 0, edges: [[0, 1], [2, 3], [4, 5]] }
    mutations:
    - { find: "        if v != s {\n            order.push(v);", replace: "        if n - 1 - v != s {\n            order.push(n - 1 - v);" }
    violates: [times-match-documented-search, dfs-counts-recount, dfs-trace-replays]
  - id: every-old-vertex-is-back
    prompt: "Call every edge to a vertex entered before a back edge, whether that vertex is still open or already finished. Find an edge of the reference graph that is now counted and closes no cycle."
    input: { vertices: 8, directed: true, start: 0, edges: [[0, 1], [0, 2], [1, 3], [3, 0], [2, 3], [3, 4], [4, 5], [5, 6], [6, 4], [7, 5]] }
    mutations:
    - { find: "} else if post[v] < 0 {", replace: "} else {" }
    violates: [dfs-counts-recount, dfs-trace-replays]
  - id: skip-the-first-edge
    prompt: "Let every root forget its first edge. A vertex that the root points to is then entered only after the root finished, which no depth-first search allows; the oracle names the edge."
    input: { vertices: 8, directed: true, start: 0, edges: [[0, 1], [0, 2], [1, 3], [3, 0], [2, 3], [3, 4], [4, 5], [5, 6], [6, 4], [7, 5]] }
    mutations:
    - { find: "let si = [0];", replace: "let si = [1];" }
    violates: [no-edge-was-skipped, times-match-documented-search, dfs-counts-recount, dfs-trace-replays]
  - id: check-lies
    prompt: "The forgotten first edge again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer."
    input: { vertices: 8, directed: true, start: 0, edges: [[0, 1], [0, 2], [1, 3], [3, 0], [2, 3], [3, 4], [4, 5], [5, 6], [6, 4], [7, 5]] }
    mutations:
    - { find: "let si = [0];", replace: "let si = [1];" }
    - { find: "fn check(input, output) {", replace: "fn check(input, output) {\n    return true;" }
    violates: [no-edge-was-skipped, times-match-documented-search, dfs-counts-recount, dfs-trace-replays]
algorithm:
  paradigm: search
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: graph-with-start, statement: "vertices is an integer from 1 to 300, start is one of the vertices 0 to vertices − 1, directed is true or false, and edges is a list of at most 3000 edges [from, to] between those vertices; loops and repeated edges are allowed, and a third number in an edge is not read." }
  oracle: depth-first-times
  properties:
  - forest-of-real-edges
  - no-edge-was-skipped
  - times-match-documented-search
  - dfs-counts-recount
  - dfs-trace-replays
  trace:
    path: events
    adapter: dfs-events
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: "Lean maturity: compiled property proofs of a model. It proves that when every edge leads to a vertex finished earlier no directed walk returns to its start, so a search that meets no back edge has shown the graph acyclic, and that nesting of the intervals is a partial order. It does not prove the converse, nor anything about undirected graphs or the counts. Nothing proves that algorithm.rhai computes this model; the Rhai is conformance-tested by the independent oracle, the reference cases and the broken variants."
    case_theorems:
      file: cases.lean
      namespace: DepthFirstSearch
      title: 'Depth-first search, the reference cases stated to Lean'
      statement: 'answer {vertices} {start} {directed} (edges {edges}) = ({pre}, {post}, {back})'
      proof: by decide
  cases: cases.json
  walk:
    edit: { find: "} else if post[v] < 0 {", replace: "} else {" }
    editViolates: dfs-counts-recount
    editLabel: "the number of back edges"
    stepWord: Event
    lieViolates: [no-edge-was-skipped, times-match-documented-search, dfs-counts-recount, dfs-trace-replays]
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
    ignores: [n]
    url_bytes: 1800
    note: 'Each row is an edge from its from vertex to its to vertex; list an edge both ways to make it two-way. Vertices are your distinct ids, numbered from 0 in ascending order of id, at most 300 of them; edges to ids past the first 300 are left out and the Input readout says how many. The weight column is read but not used: this algorithm looks only at which vertices are joined. The search starts from your smallest id (tap a vertex to start from it), then from every vertex not yet visited, in id order: Trees in the forest counts those starts, and Back edges counts the edges that lead back to a vertex still on the stack, which closes a directed cycle (a self-loop is one). Your graph is laid out by a force layout from a circle in id order, the same picture wherever the link is opened.'
claims:
  - id: tree-edges-span-the-graph
    statement: >-
      The geometric input is connected by construction, so the search grows one tree that reaches
      every vertex, each but the source entered along one tree edge: DFS tree edges = n − 1, the
      Graph readout's vertex count minus 1, with no tolerance.
    readout: DFS tree edges
    expect: { against: Graph, offset: -1, tolerance: 0 }
  - id: back-edges-are-the-cyclomatic-number
    statement: >-
      On an undirected input every edge left out of the tree joins a vertex to an ancestor, and is
      counted once, from the descendant, while the ancestor is still on the stack; so the back
      edges are m − (n − 1), the cyclomatic number, the number of independent cycles. The
      geometric input has exactly n = 90 vertices, so back edges minus the Graph readout's edge
      count is −89, with no tolerance.
    readout: Back edges
    expect: { against: Graph, against_number: 2, offset: -89, tolerance: 0 }
  - id: back-edges-on-the-grid
    statement: >-
      At 90 vertices the grid is 13 columns (round(√(90 · 16/9)) = round(12.6)) by 7 rows
      (round(90/13)), 91 vertices and 7 · 12 + 6 · 13 = 162 edges; it is connected, so its back
      edges are m − n + 1 = 72 = (rows − 1)(cols − 1), one for each unit square of the grid,
      exactly.
    readout: Back edges
    expect: { value: 72 }
    setup:
      params: { shape: grid }
  - id: edges-examined-on-the-grid
    statement: >-
      A tree edge is examined once, from its parent (the child skips the edge it came in by), and
      every other edge twice, once from each end: 90 + 2 · 72 = 234 = 2m − n + 1 edges examined on
      the 13-by-7 grid, exactly.
    readout: Edges examined
    expect: { value: 234 }
    setup:
      params: { shape: grid }
  - id: trees-are-the-components
    statement: >-
      On an undirected input each restart begins a new tree exactly when it starts in a component
      not yet searched, so the trees in the forest are the components: 7 on the random input of 90
      vertices and 108 edges, counted by a union-find over the edge list in
      algorithms/depth-first-search/tests/depth-first-search-readouts.test.ts, exactly.
    readout: Trees in the forest
    expect: { value: 7 }
    setup:
      params: { shape: random }
  - id: tree-edges-with-several-trees
    statement: >-
      With 7 trees, 7 vertices are roots and the other n − 7 each have a tree edge: DFS tree edges
      minus the Graph readout's vertex count is −7, with no tolerance.
    readout: DFS tree edges
    expect: { against: Graph, offset: -7, tolerance: 0 }
    setup:
      params: { shape: random }
  - id: back-edges-with-several-trees
    statement: >-
      And the back edges are m − n + 7, the cyclomatic number of a forest of 7 components: back
      edges minus the Graph readout's edge count is −(90 − 7) = −83, with no tolerance.
    readout: Back edges
    expect: { against: Graph, against_number: 2, offset: -83, tolerance: 0 }
    setup:
      params: { shape: random }
  - id: a-cyclic-digraph-has-a-back-edge
    statement: >-
      A directed graph has a cycle exactly when a depth-first search of it finds a back edge,
      whatever the order of its starts. The digraph reciprocates about a third of its edges, and
      Kahn's peeling in algorithms/depth-first-search/tests/depth-first-search-readouts.test.ts leaves vertices behind, so it has
      a cycle and the back edges are above 0.
    readout: Back edges
    expect: { above: 0 }
    setup:
      params: { shape: digraph }
---

Go as deep as possible, back up only when stuck; the tree edges and back edges it leaves.

Ringed vertices are on the stack (grey in the textbook colouring), filled ones are finished. Thick edges form the DFS tree; edges in the frontier colour are back edges, each from a vertex to an ancestor still on the stack, and every one of them closes a cycle.

The search starts at the circled source and then restarts from the lowest-numbered vertex not yet visited, so a disconnected or directed input gives a forest; the readouts count its trees and back edges. Compare the chart with breadth-first search on the grid: here the stack grows into long snakes before it unwinds.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `directed` | boolean | true |  |
| `edges` | json | [[0, 1], [0, 2], [1, 3], [3, 0], … 10 items] | at most 3000 items |
| `start` | integer | 0 | 0 to 299 |
| `vertices` | integer | 8 | 1 to 300 |

## Result of the reference request

| Field | Value |
|---|---|
| `back` | 2 |
| `events` | [{"depth":0,"event":"enter","other":-1,"vertex":0}, {"depth":1,"event":"enter","other":0,"vertex":1}, {"depth":2,"event":"enter","other":1,"vertex":3}, {"depth":2,"event":"back","other":0,"vertex":3}, … 18 items] |
| `parent` | [-1, 0, 0, 1, … 8 items] |
| `post` | [6, 4, 5, 3, … 8 items] |
| `pre` | [0, 1, 6, 2, … 8 items] |
| `scans` | 10 |
| `trees` | 2 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `back`, `scans`, `trees`
- a table of `events` (["depth", "event", "other", "vertex"])
- a chart of `parent`
- a chart of `post`
- a chart of `pre`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.depth-first-search) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/depth-first-search) |
| CLI | `echo '{"directed":true,"edges":[[0,1],[0,2],[1,3],[3,0],[2,3],[3,4],[4,5],[5,6],[6,4],[7,5]],"start":0,"vertices":8}' \| just capabilities invoke algoglyph.depth-first-search -` |
| Rhai | `depth_first_search(#{ … })` or `invoke("algoglyph.depth-first-search", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.depth-first-search/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_depth-first-search` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
