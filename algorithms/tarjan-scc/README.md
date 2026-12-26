---
id: tarjan-scc
title: Strong components (Tarjan)
taxonomy: graphs/digraphs
status: live
engine: graph
labs:
  - strong-components
sources:
  - id: tarjan-1972-dfs
    ref: "Section 4: strong connectivity, the algorithm STRONGCONNECT and its proof"
  - id: sedgewick-aic
    ref: "Part 5: Graph Algorithms"
tags:
  - strong components
  - dfs
  - low link
motivation: Link analysis in investigations and due diligence leans on it, and so does any plan of work, where a component of two tasks is a pair waiting for each other.
related:
  - topological-sort
  - depth-first-search
complexity: "O(V + E)"
interaction: 'The Input menu picks the graph and the Vertices slider its size; one depth-first search colours each component as it leaves the stack. On the directed graph with cycles the Two-way edges (share) slider merges them, and at 1 one component is left.'
schema: algoglyph.entry/v2
pedagogy:
  difficulty: advanced
  objectives:
    - Pop each strong component as it completes, with one DFS, a stack and low links.
    - Watch vertices wait on the component stack and take their component's colour only when the whole component is popped, as the search leaves its root, the vertex whose low link equals its own discovery time.
    - See the components come out in reverse topological order, no component having an edge into one popped after it.
  prerequisites:
    - depth-first-search
  misconceptions:
    - The low link is the least discovery number reachable from a vertex; it looks only at vertices still waiting, since a vertex already taken off belongs to a finished component.
    - Every vertex of a component ends with the same low link; only the root's equals its own number, and the others need not agree.
    - A component is a cycle; it may hold many cycles that share vertices, or be one vertex on no cycle at all.
    - Two vertices joined by a path are in one component; a path back is needed as well.
  exercises:
  - id: another-numbering
    prompt: Start the searches from the last vertex down instead of from 0 up. The components are the same sets, and none has an edge into one taken off later, yet they carry other numbers; read which properties still hold and which speak only of the documented search.
    input: { vertices: 10, edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [1, 6], [6, 7], [7, 6], [7, 5], [8, 8], [8, 0], [9, 8]] }
    mutations:
    - { find: 'for s in 0..n {', replace: "for r in 0..n {\n        let s = n - 1 - r;" }
    violates: [components-match-documented-search, low-link-trace-replays]
  - id: look-at-finished-vertices
    prompt: Let an edge into a vertex already taken off lower the low link too. Find the vertex that then never becomes a root, and say which finished component misled it.
    input: { vertices: 10, edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [1, 6], [6, 7], [7, 6], [7, 5], [8, 8], [8, 0], [9, 8]] }
    mutations:
    - { find: 'component[w] == -1 && found[w] < low[u]', replace: 'found[w] < low[u]' }
    violates: [components-by-mutual-reachability, none-into-a-later-component, components-match-documented-search, low-link-trace-replays]
  - id: keep-it-from-the-parent
    prompt: When a vertex is finished, do not pass its low link to its parent. On a cycle only the last vertex sees the edge back; read what becomes of the ones before it.
    input: { vertices: 10, edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [1, 6], [6, 7], [7, 6], [7, 5], [8, 8], [8, 0], [9, 8]] }
    mutations:
    - { find: 'if low[u] < low[parent] {', replace: 'if false {' }
    violates: [components-by-mutual-reachability, none-into-a-later-component, components-match-documented-search, low-link-trace-replays]
  - id: check-lies
    prompt: The low link kept from the parent again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.
    input: { vertices: 10, edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [1, 6], [6, 7], [7, 6], [7, 5], [8, 8], [8, 0], [9, 8]] }
    mutations:
    - { find: 'if low[u] < low[parent] {', replace: 'if false {' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [components-by-mutual-reachability, none-into-a-later-component, components-match-documented-search, low-link-trace-replays]
algorithm:
  paradigm: search
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: digraph-in-range, statement: 'vertices is an integer from 1 to 300 and edges is a list of at most 3000 pairs [from, to], both ends in 0 to vertices − 1; self-loops, repeated edges and cycles are allowed.' }
  oracle: mutual-reachability
  properties:
  - components-by-mutual-reachability
  - none-into-a-later-component
  - components-match-documented-search
  - low-link-trace-replays
  trace:
    path: events
    adapter: low-link-events
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: "Lean maturity: compiled property proofs, for a model of the two linear checks that certify an answer. It proves that when no edge leads into a component with a greater number, and inside each component one vertex reaches every other and is reached from every other, two vertices share a number exactly when each reaches the other; that two certified answers put the same vertices together; that paths between two components lead one way only, from the greater number to the smaller; that a vertex lies on a directed cycle exactly when its component has another vertex or it has an edge to itself; that every right answer numbered this way is certified, and that running the checks on a finite graph certifies its answer, which it does for every reference case. Nothing proves that algorithm.rhai runs Tarjan's search rightly, nor that the JavaScript oracle or the Rust strong_components computes this model; the Rhai is conformance-tested by the oracle, the reference cases and the broken variants."
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.TarjanScc
      title: Strong components, the reference cases stated to Lean
      statement: "Certified (edgesOf {vertices} {edges}) (numberOf {vertices} {components}) (rootOf {vertices} {components})"
      proof: certified_of_checks (by decide +kernel)
  cases: cases.json
  walk:
    edit: { find: 'for s in 0..n {', replace: "for r in 0..n {\n        let s = n - 1 - r;" }
    editViolates: components-match-documented-search
    editLabel: the numbering of the documented search
    stepWord: Event
    lieViolates: [components-by-mutual-reachability, none-into-a-later-component, components-match-documented-search, low-link-trace-replays]
bounds:
  model: "edges examined: one DFS scans each vertex's out-edges once"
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
    ignores: [n, reciprocity]
    url_bytes: 1800
    note: 'Each row is an edge from its from vertex to its to vertex; list an edge both ways to make it two-way. Vertices are your distinct ids, numbered from 0 in ascending order of id, at most 300 of them; edges to ids past the first 300 are left out and the Input readout says how many. The weight column is read but not used: this algorithm looks only at which vertices are joined. Every vertex lands in exactly one strong component, alone when no cycle passes through it. Your graph is laid out by a force layout from a circle in id order, the same picture wherever the link is opened.'
claims:
  - id: components-are-mutual-reachability
    statement: >-
      Each popped component is a class of vertices that reach each other: on the default
      70-vertex digraph a breadth-first search from every vertex finds 10 such classes
      (algorithms/tarjan-scc/tests/tarjan-scc-readouts.test.ts), so 10 components, exactly.
    readout: Strong components
    expect: { value: 10 }
  - id: largest-component-is-mutual-reachability
    statement: >-
      The largest class of mutual reachability found by those breadth-first searches has 41
      vertices, and so does the largest component popped, exactly.
    readout: Largest
    expect: { value: 41 }
  - id: components-are-mutual-reachability-at-seed-7
    statement: >-
      At seed 7 the breadth-first searches find 10 classes of mutual reachability, and the search
      pops 10 components, exactly.
    readout: Strong components
    expect: { value: 10 }
    setup:
      seed: 7
  - id: components-are-mutual-reachability-at-300
    statement: >-
      At 300 vertices, the most the plate takes, the breadth-first searches find 18 classes of
      mutual reachability, and the search pops 18 components, exactly.
    readout: Strong components
    expect: { value: 18 }
    setup:
      params: { n: 300 }
  - id: reverse-topological-order
    statement: >-
      A component is popped only when its root finishes, after the search has left every vertex
      the root reaches, so every component it has an edge into is already popped: no edge points
      into a component popped later, 0, exactly.
    readout: Edges into a later-popped component
    expect: { value: 0 }
  - id: reverse-topological-order-at-300
    statement: >-
      On the 300-vertex digraph too, with 18 components, no edge points into a component popped
      later, 0, exactly.
    readout: Edges into a later-popped component
    expect: { value: 0 }
    setup:
      params: { n: 300 }
  - id: reverse-topological-order-on-ownership
    statement: >-
      On the ownership graph, with its many small components, no edge points into a component
      popped later either, 0, exactly.
    readout: Edges into a later-popped component
    expect: { value: 0 }
    setup:
      params: { shape: ownership }
  - id: dag-components-are-single-vertices
    statement: >-
      No vertex of a DAG reaches back to itself, so on the layered DAG every component popped is
      one vertex: as many components as the Graph readout has vertices, exactly.
    readout: Strong components
    expect: { against: Graph, tolerance: 0 }
    setup:
      params: { shape: dag }
  - id: every-edge-scanned-once
    statement: >-
      The one search scans every vertex's out-edges once, so the edges examined equal the Graph
      readout's edge count (its second number), exactly.
    readout: Edges examined
    expect: { against: Graph, against_number: 2, tolerance: 0 }
  - id: every-edge-scanned-once-at-300
    statement: >-
      At 300 vertices the edges examined equal the Graph readout's edge count as well, exactly.
    readout: Edges examined
    expect: { against: Graph, against_number: 2, tolerance: 0 }
    setup:
      params: { n: 300 }
  - id: every-edge-scanned-once-on-the-dag
    statement: >-
      On the layered DAG the edges examined equal its edge count, exactly.
    readout: Edges examined
    expect: { against: Graph, against_number: 2, tolerance: 0 }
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

One DFS with a stack and low links pops each strong component as it completes.

Ringed vertices are waiting on the component stack; a vertex takes its component’s colour only when the whole component is popped, at the moment the search leaves the component’s root (the vertex whose low link equals its own discovery time).

Components come out in reverse topological order: no component has an edge into one popped after it. In the strong-components lab it runs beside Kosaraju on the same graph with one search instead of two.

An answer can be checked without trusting the search, by looking at every edge a few times: no edge may lead into a component taken off later, and inside each component one vertex must reach all the others and be reached from them. `algorithm.lean` proves, for a model, that these two checks say exactly what a strong component is, and that a vertex lies on a directed cycle exactly when its component has a second vertex or it has an edge to itself. The oracle does not use that shortcut: it searches from every vertex.

The package also names the components that hold a cycle, which is the question a list of dependencies asks: each is a set of tasks that wait for one another, and every task outside them can be ordered.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `edges` | json | [[0, 1], [1, 2], [2, 0], [2, 3], … 14 items] | at most 3000 items |
| `vertices` | integer | 10 | 1 to 300 |

## Result of the reference request

| Field | Value |
|---|---|
| `between` | 5 |
| `component` | [2, 2, 2, 0, … 10 items] |
| `components` | [[3, 4, 5], [6, 7], [0, 1, 2], [8], [9]] |
| `count` | 5 |
| `cyclic` | [0, 1, 2, 3] |
| `edges` | 14 |
| `edges_examined` | 14 |
| `events` | [{"depth":0,"event":"enter","value":0,"vertex":0}, {"depth":1,"event":"enter","value":1,"vertex":1}, {"depth":2,"event":"enter","value":2,"vertex":2}, {"depth":2,"event":"lower","value":0,"vertex":2}, … 25 items] |
| `largest` | 3 |
| `later` | 0 |
| `most_waiting` | 6 |
| `searches` | 3 |
| `vertices` | 10 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `between`, `count`, `edges`, `edges_examined`, `largest`, `later`, `most_waiting`, `searches`, `vertices`
- a chart of `component`
- a chart of `cyclic`
- a table of `events` (["depth", "event", "value", "vertex"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.tarjan-scc) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/tarjan-scc) |
| CLI | `echo '{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,5],[5,3],[1,6],[6,7],[7,6],[7,5],[8,8],[8,0],[9,8]],"vertices":10}' \| just capabilities invoke algoglyph.tarjan-scc -` |
| Rhai | `tarjan_scc(#{ … })` or `invoke("algoglyph.tarjan-scc", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.tarjan-scc/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_tarjan-scc` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
