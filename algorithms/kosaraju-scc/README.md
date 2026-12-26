---
id: kosaraju-scc
title: Strong components (Kosaraju)
taxonomy: graphs/digraphs
status: live
engine: graph
labs:
  - strong-components
sources:
  - id: sedgewick-aic
    ref: "Part 5: Graph Algorithms"
tags:
  - strong components
  - dfs
  - reverse graph
complexity: "O(V + E)"
interaction: 'The Input menu picks the graph and the Vertices slider its size: one search runs over the reversed edges, and a second along them colours the components. On the directed graph with cycles the Two-way edges (share) slider merges them, and at 1 one component is left.'
related:
  - tarjan-scc
  - transitive-closure
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
    - Run a DFS on the reverse graph, then one on the graph in reverse postorder, each tree of the second being a strong component.
    - Watch the second pass take its roots in reverse finishing order and paint each tree it grows a colour of its own, so that vertices that can reach each other share a colour.
    - See every component of the layered DAG be a single vertex, since no vertex of a DAG reaches back to itself.
  prerequisites:
    - depth-first-search
  misconceptions:
    - One search along the edges would be enough; from a vertex that leads out of its component it runs on into the next one and mixes the two.
    - The two searches may both follow the edges; one of them has to go against, or the order of finishing says nothing about where to begin.
    - The second search has to be depth first as well; any search will do there, since only the set of vertices it reaches counts.
  exercises:
    - id: never-turn-round
      prompt: Let the second search go against the edges as well, then run it and read which properties the independent oracle names. Which vertex joins a component that it does not belong to?
      input: { vertices: 3, edges: [[0, 1], [1, 0], [1, 2]] }
      mutations:
        - { find: 'for w in along[u] {', replace: 'for w in against[u] {' }
      violates: [two-share-a-component-when-mutual, found-in-sink-order, two-searches-replay]
    - id: first-finished-first
      prompt: Begin the second search at the vertex finished first instead of last. Why does it now run out of its component?
      input: { vertices: 2, edges: [[1, 0]] }
      mutations:
        - { find: 'let root = finished[n - 1 - i];', replace: 'let root = finished[i];' }
      violates: [two-share-a-component-when-mutual, found-in-sink-order, two-searches-replay]
    - id: check-lies
      prompt: The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
      input: { vertices: 3, edges: [[0, 1], [1, 0], [1, 2]] }
      mutations:
        - { find: 'for w in along[u] {', replace: 'for w in against[u] {' }
        - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
      violates: [two-share-a-component-when-mutual, found-in-sink-order, two-searches-replay]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: edges-among-the-vertices, statement: 'vertices is an integer from 1 to 300, and edges is a list of at most 3,000 integer pairs [from, to] with both ends from 0 to vertices − 1.' }
  oracle: kosaraju-scc-reference
  properties:
  - two-share-a-component-when-mutual
  - found-in-sink-order
  - two-searches-replay
  trace:
    path: steps
    adapter: finish-then-collect
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that when the first search finishes a vertex before another that reaches it only if it reaches that one too, each tree of the second search is exactly one strong component, and states the components of each reference case; nothing proves that a depth-first search finishes in such an order, or that algorithm.rhai computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.KosarajuScc
      title: Kosaraju, the components of the reference cases stated to Lean
      statement: 'onLists {vertices} {edges} {finished} = {components}'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'for w in along[u] {', replace: 'for w in against[u] {' }
    editViolates: two-share-a-component-when-mutual
    editLabel: which way the second search goes
    stepWord: Vertex
    lieViolates: [two-share-a-component-when-mutual]
algorithm:
  paradigm: search
bounds:
  model: "edges examined: the first pass scans each vertex's in-edges, the second its out-edges"
  best: "2m on every input: each edge once reversed, once forwards"
  worst: "2m on every input"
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
    ignores: [n, reciprocity]
    url_bytes: 1800
    note: 'Each row is an edge from its from vertex to its to vertex; list an edge both ways to make it two-way. Vertices are your distinct ids, numbered from 0 in ascending order of id, at most 300 of them; edges to ids past the first 300 are left out and the Input readout says how many. The weight column is read but not used: this algorithm looks only at which vertices are joined. Every vertex lands in exactly one strong component, alone when no cycle passes through it. Your graph is laid out by a force layout from a circle in id order, the same picture wherever the link is opened.'
claims:
  - id: components-are-mutual-reachability
    statement: >-
      Each tree of the second pass is one strong component, a class of vertices that reach each
      other: on the default 70-vertex digraph a breadth-first search from every vertex finds 10
      such classes (algorithms/kosaraju-scc/tests/kosaraju-scc-readouts.test.ts), so 10 components, exactly.
    readout: Strong components
    expect: { value: 10 }
  - id: largest-component-is-mutual-reachability
    statement: >-
      The largest class of mutual reachability found by those breadth-first searches has 41
      vertices, and so does the largest tree of the second pass, exactly.
    readout: Largest
    expect: { value: 41 }
  - id: components-are-mutual-reachability-at-seed-7
    statement: >-
      At seed 7 the breadth-first searches find 10 classes of mutual reachability among the 70
      vertices, and the second pass grows 10 trees, exactly.
    readout: Strong components
    expect: { value: 10 }
    setup:
      seed: 7
  - id: components-are-mutual-reachability-at-300
    statement: >-
      At 300 vertices, the most the plate takes, the breadth-first searches find 18 classes of
      mutual reachability, and the second pass grows 18 trees, exactly.
    readout: Strong components
    expect: { value: 18 }
    setup:
      params: { n: 300 }
  - id: dag-components-are-single-vertices
    statement: >-
      No vertex of a DAG reaches back to itself, so on the layered DAG every strong component is
      one vertex: as many components as the Graph readout has vertices, exactly.
    readout: Strong components
    expect: { against: Graph, tolerance: 0 }
    setup:
      params: { shape: dag }
  - id: dag-components-are-single-vertices-at-300
    statement: >-
      On the layered DAG of 300 vertices too, the components equal the vertices, exactly.
    readout: Strong components
    expect: { against: Graph, tolerance: 0 }
    setup:
      params: { shape: dag, n: 300 }
  - id: every-edge-scanned-twice
    statement: >-
      The first pass scans every vertex's in-edges and the second its out-edges, so each edge is
      examined twice: the default digraph has 163 edges (the Graph readout), so 2 · 163 = 326,
      exactly.
    readout: Edges examined
    expect: { value: 326 }
  - id: every-edge-scanned-twice-at-300
    statement: >-
      At 300 vertices the digraph has 734 edges, so the two passes examine 2 · 734 = 1,468,
      exactly.
    readout: Edges examined
    expect: { value: 1468 }
    setup:
      params: { n: 300 }
  - id: every-edge-scanned-twice-on-the-dag
    statement: >-
      The layered DAG of 70 vertices has 114 edges, so the two passes examine 2 · 114 = 228,
      exactly.
    readout: Edges examined
    expect: { value: 228 }
    setup:
      params: { shape: dag }
  - id: one-component-when-every-edge-is-two-way
    statement: >-
      At two-way share 1 every edge runs both ways and the input is connected, so every vertex
      reaches every other: exactly one strong component, which the breadth-first search from
      every vertex in the test confirms.
    readout: Strong components
    expect: { value: 1 }
    setup:
      params: { reciprocity: 1 }
  - id: the-one-component-holds-every-vertex
    statement: >-
      That one component holds all 70 vertices, exactly.
    readout: Largest
    expect: { value: 70 }
    setup:
      params: { reciprocity: 1 }
  - id: components-when-no-edge-is-two-way
    statement: >-
      At two-way share 0 every pair is one-way, and only cycles of one-way edges join vertices:
      the breadth-first search from every vertex in the test finds 45 classes of mutual
      reachability, so 45 components, exactly.
    readout: Strong components
    expect: { value: 45 }
    setup:
      params: { reciprocity: 0 }
---

A DFS on the reverse graph, then one on the graph in reverse postorder: each tree is a strong component.

The first pass walks the edges backwards and fills vertices as they finish. Then every vertex is cleared, and the second pass, taking roots in reverse finishing order, paints each tree it grows a colour of its own: vertices that can reach each other share a colour.

On the layered DAG every component is a single vertex, since no vertex of a DAG reaches back to itself; on the directed input with cycles the reverse edges glue larger components together.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `edges` | json | [[0, 1], [1, 2], [2, 0], [2, 3], … 12 items] | at most 3000 items |
| `vertices` | integer | 9 | 1 to 300 |

## Result of the reference request

| Field | Value |
|---|---|
| `component` | [3, 3, 3, 1, … 9 items] |
| `components` | [[8], [3, 4], [5, 6, 7], [0, 1, 2]] |
| `count` | 4 |
| `edge_checks` | 24 |
| `finished` | [1, 2, 0, 6, … 9 items] |
| `largest` | 3 |
| `steps` | [{"component":-1,"pass":"against","vertex":1}, {"component":-1,"pass":"against","vertex":2}, {"component":-1,"pass":"against","vertex":0}, {"component":-1,"pass":"against","vertex":6}, … 18 items] |
| `vertices` | 9 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `count`, `edge_checks`, `largest`, `vertices`
- a chart of `component`
- a chart of `finished`
- a table of `steps` (["component", "pass", "vertex"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.kosaraju-scc) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/kosaraju-scc) |
| CLI | `echo '{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,3],[5,4],[5,6],[6,7],[7,5],[1,6],[8,8]],"vertices":9}' \| just capabilities invoke algoglyph.kosaraju-scc -` |
| Rhai | `kosaraju_scc(#{ … })` or `invoke("algoglyph.kosaraju-scc", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.kosaraju-scc/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_kosaraju-scc` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
