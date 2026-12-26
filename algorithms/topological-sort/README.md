---
id: topological-sort
title: Topological sort
taxonomy: graphs/digraphs
status: live
engine: graph
sources:
  - id: sedgewick-aic
    ref: "Part 5: Graph Algorithms"
tags:
  - dag
  - topological order
  - dfs
complexity: "O(V + E)"
interaction: 'The Input menu picks the graph. On the layered DAGs every edge ends up pointing forward; Directed, with cycles has no such order, and the readout counts the edges left pointing backward. The Vertices slider sets how many there are to place.'
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
    - Put every edge pointing forward by taking the reverse postorder of a DFS.
    - Watch the vertices take their place in the final order as they finish, the last places filling first, since a vertex finishes only after everything it points to.
    - Find the root of the last search in place 0, with every edge running from an earlier place to a later one.
  prerequisites:
    - depth-first-search
  misconceptions:
    - A graph has one topological order; most acyclic graphs have many, and which one comes out depends on the order of the searches and of the edges.
    - A topological sort compares keys like any other sort; it only reads which vertices are joined, so two vertices with no path between them may stand in either order.
    - Taking the vertices as the search enters them is enough; a vertex must wait until everything it points to has finished.
    - On a graph with a cycle the algorithm still returns the best order it can; no order exists then, and the cycle itself is the answer.
  exercises:
  - id: another-valid-order
    prompt: Start the searches from the last vertex down instead of from 0 up. Every edge still points forward, so the certificate and Kahn's algorithm accept the answer, but it is another order than the documented one, found by another number of searches; read which properties say so.
    input: { vertices: 13, edges: [[2, 3], [0, 6], [0, 1], [2, 0], [11, 12], [9, 12], [9, 10], [9, 11], [3, 5], [8, 7], [5, 4], [0, 5], [6, 4], [6, 9], [7, 6]] }
    mutations:
    - { find: 'for s in 0..n {', replace: "for r in 0..n {\n        let s = n - 1 - r;" }
    violates: [answer-matches-documented-search, counts-recount, search-trace-replays]
  - id: forget-to-reverse
    prompt: Give the first vertex to finish place 0 instead of the last place, so the postorder is no longer reversed. Find an edge that points backward and say why every edge now does.
    input: { vertices: 13, edges: [[2, 3], [0, 6], [0, 1], [2, 0], [11, 12], [9, 12], [9, 10], [9, 11], [3, 5], [8, 7], [5, 4], [0, 5], [6, 4], [6, 9], [7, 6]] }
    mutations:
    - { find: 'place[u] = n - 1 - finished;', replace: 'place[u] = finished;' }
    violates: [forward-order-or-real-cycle, answer-matches-documented-search, search-trace-replays]
  - id: miss-the-cycle
    prompt: Stop the script from noticing an edge back to a vertex on its own path, and run it on a graph with a cycle. It now claims an order; Kahn's algorithm, which cannot place the vertices of the cycle, refuses it.
    input: { vertices: 5, edges: [[0, 1], [1, 2], [2, 3], [3, 1], [3, 4]] }
    mutations:
    - { find: 'state[w] == 1', replace: 'state[w] == 3' }
    violates: [forward-order-or-real-cycle, agrees-with-kahn, answer-matches-documented-search, counts-recount, search-trace-replays]
  - id: check-lies
    prompt: The order that was not reversed again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.
    input: { vertices: 13, edges: [[2, 3], [0, 6], [0, 1], [2, 0], [11, 12], [9, 12], [9, 10], [9, 11], [3, 5], [8, 7], [5, 4], [0, 5], [6, 4], [6, 9], [7, 6]] }
    mutations:
    - { find: 'place[u] = n - 1 - finished;', replace: 'place[u] = finished;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [forward-order-or-real-cycle, answer-matches-documented-search, search-trace-replays]
algorithm:
  paradigm: search
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: digraph-in-range, statement: 'vertices is an integer from 1 to 300 and edges is a list of at most 3000 pairs [from, to], both ends in 0 to vertices − 1; self-loops, repeated edges and cycles are allowed.' }
  oracle: topological-certificate
  properties:
  - forward-order-or-real-cycle
  - agrees-with-kahn
  - answer-matches-documented-search
  - counts-recount
  - search-trace-replays
  trace:
    path: events
    adapter: search-events
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: "Lean maturity: compiled property proofs, of the two certificates the oracle checks and of Kahn's algorithm as a model. It proves that an order of all vertices in which every edge points forward rules out every directed cycle, that a closed walk of edges rules out every order, and that Kahn's algorithm on a finite graph either orders every vertex with all edges forward or leaves a non-empty set in which every vertex has a predecessor, the first exactly when the graph is acyclic. Nothing proves that algorithm.rhai computes its depth-first search rightly, nor that the JavaScript oracle or the Rust topo_order computes this model; the Rhai is conformance-tested by the oracle, the reference cases and the broken variants."
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.TopologicalSort
      title: Topological sort, the reference cases stated to Lean
      statement: 'Certified (List.range {vertices}) (edges {edges}) (answer {acyclic} {order} {cycle})'
      proof: accepts_sound (by decide +kernel)
  cases: cases.json
  walk:
    edit: { find: 'for s in 0..n {', replace: "for r in 0..n {\n        let s = n - 1 - r;" }
    editViolates: answer-matches-documented-search
    editLabel: the order of the documented search
    stepWord: Event
    lieViolates: [forward-order-or-real-cycle, answer-matches-documented-search, search-trace-replays]
bounds:
  model: "edges examined: each vertex's out-edges scanned once by the searches"
  best: "m on every input"
  worst: "m on every input"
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
    note: 'Each row is an edge from its from vertex to its to vertex, which must come after it. Vertices are your distinct ids, numbered from 0 in ascending order of id, at most 300 of them; edges to ids past the first 300 are left out and the Input readout says how many. The weight column is read but not used: this algorithm looks only at which vertices are joined. The Order readout lists vertex numbers. A table with a directed cycle has no topological order: the search still finishes, and Edges pointing backward counts the edges the order cannot put forward (none on a DAG; a self-loop is not counted, though no order puts it forward either). Your graph is laid out by a force layout from a circle in id order, the same picture wherever the link is opened.'
claims:
  - id: no-edge-points-backward
    statement: >-
      A vertex finishes only after everything it points to, and the k-th to finish takes place
      n − 1 − k, so on a DAG every edge runs from an earlier place to a later one: the edges
      pointing backward are 0, exactly.
    readout: Edges pointing backward
    expect: { value: 0 }
  - id: no-edge-points-backward-at-300
    statement: >-
      On the layered DAG of 300 vertices, the most the plate takes, no edge points backward
      either, 0, exactly.
    readout: Edges pointing backward
    expect: { value: 0 }
    setup:
      params: { n: 300 }
  - id: no-edge-points-backward-on-the-signed-dag
    statement: >-
      The signed DAG is acyclic as well, so no edge points backward in its order, 0, exactly.
    readout: Edges pointing backward
    expect: { value: 0 }
    setup:
      params: { shape: signed-dag }
  - id: no-edge-points-backward-on-the-reasoning-graph
    statement: >-
      The reasoning graph's edges all point up a tier, so it is acyclic and no edge points
      backward in its order, 0, exactly.
    readout: Edges pointing backward
    expect: { value: 0 }
    setup:
      params: { shape: reasoning }
  - id: every-vertex-placed
    statement: >-
      Each vertex finishes once and takes one place, so the vertices placed equal the Graph
      readout's vertex count, exactly.
    readout: Placed
    expect: { against: Graph, tolerance: 0 }
  - id: every-edge-scanned-once
    statement: >-
      The searches scan every vertex's out-edges once, so the edges examined equal the Graph
      readout's edge count (its second number), exactly.
    readout: Edges examined
    expect: { against: Graph, against_number: 2, tolerance: 0 }
  - id: every-edge-scanned-once-at-300
    statement: >-
      At 300 vertices the edges examined equal the edge count as well, exactly.
    readout: Edges examined
    expect: { against: Graph, against_number: 2, tolerance: 0 }
    setup:
      params: { n: 300 }
  - id: last-root-takes-place-0
    statement: >-
      A search starts at each vertex that no smaller-numbered vertex reaches, in order, and the
      last one to start finishes last: on the default DAG a breadth-first search from every vertex
      finds that vertex 1 is the last such (algorithms/topological-sort/tests/topological-sort-readouts.test.ts), so the order
      begins with 1, exactly.
    readout: Order
    expect: { value: 1 }
  - id: last-root-takes-place-0-at-seed-7
    statement: >-
      At seed 7 the last vertex no smaller-numbered vertex reaches is again vertex 1, so the order
      begins with 1, exactly.
    readout: Order
    expect: { value: 1 }
    setup:
      seed: 7
  - id: a-cycle-points-some-edge-backward
    statement: >-
      On the directed input with cycles no order puts every edge forward: of the vertices on a
      cycle, whichever comes last has an edge back to an earlier one. The breadth-first search
      from every vertex in the test finds a cycle in this input, so the count is above 0, a hard
      bound.
    readout: Edges pointing backward
    expect: { above: 0 }
    setup:
      params: { shape: digraph }
  - id: a-cycle-points-some-edge-backward-at-seed-7
    statement: >-
      On the cyclic input seed 7 draws the test finds a cycle as well, and some edge points
      backward: above 0.
    readout: Edges pointing backward
    expect: { above: 0 }
    setup:
      params: { shape: digraph }
      seed: 7
---

Reverse postorder of a DFS puts every edge pointing forward.

Vertices are coloured by their place in the final order as they finish. A vertex finishes only after everything it points to, so the last places fill first, and the root of the last search finishes last and takes place 0. Every edge then runs from an earlier place to a later one.

The last input, a directed graph with cycles, has no such order: whichever vertex of a cycle comes last points back to an earlier one, and the readouts count the edges pointing backward.

Either answer can be checked without trusting the search: an order by looking at every edge once, a cycle by following its edges around. `algorithm.lean` proves, for a model, that a checked order rules out every cycle and a checked cycle rules out every order. It also proves what Kahn's algorithm leaves behind. Kahn takes a vertex with no remaining incoming edge again and again; it either orders every vertex, or stops at a non-empty set in which every vertex has a predecessor, and that set holds a cycle. The tests compare this package with Kahn's algorithm as the Rust workflow planner runs it: the two may give different orders, and both put every edge forward.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `edges` | json | [[2, 3], [0, 6], [0, 1], [2, 0], … 15 items] | at most 3000 items |
| `vertices` | integer | 13 | 1 to 300 |

## Result of the reference request

| Field | Value |
|---|---|
| `acyclic` | true |
| `backward` | 0 |
| `cycle` | [] |
| `edges` | 15 |
| `edges_examined` | 15 |
| `events` | [{"depth":0,"event":"enter","place":-1,"vertex":0}, {"depth":1,"event":"enter","place":-1,"vertex":6}, {"depth":2,"event":"enter","place":-1,"vertex":4}, {"depth":2,"event":"finish","place":12,"vertex":4}, … 26 items] |
| `order` | [8, 7, 2, 3, … 13 items] |
| `place` | [4, 6, 2, 3, … 13 items] |
| `searches` | 4 |
| `vertices` | 13 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `acyclic`, `backward`, `edges`, `edges_examined`, `searches`, `vertices`
- a table of `events` (["depth", "event", "place", "vertex"])
- a chart of `order`
- a chart of `place`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.topological-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/topological-sort) |
| CLI | `echo '{"edges":[[2,3],[0,6],[0,1],[2,0],[11,12],[9,12],[9,10],[9,11],[3,5],[8,7],[5,4],[0,5],[6,4],[6,9],[7,6]],"vertices":13}' \| just capabilities invoke algoglyph.topological-sort -` |
| Rhai | `topological_sort(#{ … })` or `invoke("algoglyph.topological-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.topological-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_topological-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
