---
id: connected-components
title: Connected components
taxonomy: graphs/connectivity
status: live
engine: graph
sources:
  - id: sedgewick-aic
    ref: "Part 5: Graph Algorithms"
tags:
  - components
  - dfs
complexity: "O(V + E)"
interaction: "The Edges per vertex slider thins or thickens the graph, which splits or merges its pieces; the input select changes the graph, or load your own edges."
related:
  - kosaraju-scc
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
    - Label every vertex with the component a search from it reaches, one depth-first search from each vertex not yet labelled, each component in a colour of its own.
    - Compare the Separate islands input, which has several components by construction, with the random sparse input, usually one large component and a few small ones, and with the connected geometric and grid inputs.
    - Raise the edges per vertex of the random input and watch its many small components merge into one large one.
  prerequisites:
    - depth-first-search
  misconceptions:
    - "The labels depend on the order the edges are listed in; only the trace does, since a piece gets its number from its smallest vertex."
    - "One search finds all the pieces; a search stops at the border of its piece, and each further piece needs a new start."
  exercises:
  - id: label-from-the-last
    prompt: "Look for unlabelled vertices from the last one down. Each piece still gets one label of its own, so the pieces are right, but they are numbered in another order; read which properties say so."
    input: { vertices: 10, edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [5, 6], [7, 8]] }
    mutations:
    - { find: "    for root in 0..n {\n        if comp[root]", replace: "    for r in 0..n {\n        let root = n - 1 - r;\n        if comp[root]" }
    violates: [labels-in-order-met, component-counts-recount, component-trace-replays]
  - id: one-way-edges
    prompt: "Let each edge be walked only from its first vertex to its second. Vertex 0 can then not reach vertex 1, although an edge joins them; the oracle names two joined vertices with different labels."
    input: { vertices: 4, edges: [[1, 0], [2, 1], [2, 3]] }
    mutations:
    - { find: "            out[e[1]].push(i);", replace: "" }
    violates: [one-label-per-piece, labels-in-order-met, component-counts-recount, component-trace-replays]
  - id: forget-to-count
    prompt: "Do not count a vertex when it gets its label. The labels stay right and every piece claims to hold one vertex."
    input: { vertices: 10, edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [5, 6], [7, 8]] }
    mutations:
    - { find: "size += 1;", replace: "size += 0;" }
    violates: [component-counts-recount]
  - id: check-lies
    prompt: "The one-way edges again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer."
    input: { vertices: 5, edges: [[1, 0], [2, 1], [2, 3]] }
    mutations:
    - { find: "            out[e[1]].push(i);", replace: "" }
    - { find: "fn check(input, output) {", replace: "fn check(input, output) {\n    return true;" }
    violates: [one-label-per-piece, labels-in-order-met, component-counts-recount, component-trace-replays]
algorithm:
  paradigm: search
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: undirected-graph, statement: "vertices is an integer from 1 to 400 and edges is a list of at most 4000 undirected edges [from, to] between the vertices 0 to vertices − 1; loops and repeated edges are allowed, and a third number in an edge is not read." }
  oracle: smallest-reachable-vertex
  properties:
  - one-label-per-piece
  - labels-in-order-met
  - component-counts-recount
  - component-trace-replays
  trace:
    path: events
    adapter: component-events
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: "Lean maturity: compiled property proofs of a model. It proves that being joined by a walk is an equivalence, that a labelling equal across every edge is constant along every walk, so vertices with different labels lie in different pieces, and that the labels of the reference request are such a labelling. It does not prove that the number of labels is the number of pieces. Nothing proves that algorithm.rhai computes this model; the Rhai is conformance-tested by the independent oracle, the reference cases and the broken variants."
    case_theorems:
      file: cases.lean
      namespace: ConnectedComponents
      title: 'Connected components, the reference cases stated to Lean'
      statement: 'components {vertices} (edges {edges}) = {comp} ∧ sizes {vertices} (edges {edges}) = {sizes}'
      proof: by decide
  cases: cases.json
  walk:
    edit: { find: "    for root in 0..n {\n        if comp[root]", replace: "    for r in 0..n {\n        let root = n - 1 - r;\n        if comp[root]" }
    editViolates: labels-in-order-met
    editLabel: "the order in which the pieces are numbered"
    stepWord: Event
    lieViolates: [one-label-per-piece, labels-in-order-met, component-counts-recount, component-trace-replays]
bounds:
  model: "edges examined: every vertex is popped once and scans its whole edge list"
  best: "2m on every input"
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
    rows: { min: 1, max: 4000 }
    bytes: 131072
    replaces: shape
    ignores: [n, edgesPerVertex]
    url_bytes: 1800
    note: 'Each row is an edge between its from and to vertices, either way round; a row listed twice is two parallel edges. Vertices are your distinct ids, numbered from 0 in ascending order of id, at most 400 of them; edges to ids past the first 400 are left out and the Input readout says how many. The weight column is read but not used: this algorithm looks only at which vertices are joined. Every vertex is labelled, so a vertex whose only rows are self-loops is a component of its own. Your graph is laid out by a force layout from a circle in id order, the same picture wherever the link is opened.'
claims:
  - id: components-on-islands
    statement: >-
      The default Separate islands input of 110 vertices falls into 4 classes of vertices that
      reach each other, counted by breadth-first search from every vertex not yet reached in
      algorithms/connected-components/tests/connected-components-claims.test.ts, so 4 components, exactly.
    readout: Components
    expect: { value: 4 }
  - id: largest-on-islands
    statement: >-
      The largest of those classes has 28 vertices, and so has the largest component labelled,
      exactly.
    readout: Largest
    expect: { value: 28 }
  - id: components-on-islands-at-seed-7
    statement: >-
      At seed 7 breadth-first search finds 3 islands, and the search labels 3 components, exactly.
    readout: Components
    expect: { value: 3 }
    setup:
      seed: 7
  - id: components-on-islands-at-400
    statement: >-
      At 400 vertices breadth-first search finds 4 islands, and the search labels 4, exactly.
    readout: Components
    expect: { value: 4 }
    setup:
      params: { n: 400 }
  - id: components-on-random
    statement: >-
      The random sparse input has 13 components by breadth-first search, exactly.
    readout: Components
    expect: { value: 13 }
    setup:
      params: { shape: random }
  - id: largest-on-random
    statement: >-
      Its largest component holds 98 of its 110 vertices by breadth-first search, the one large
      component the notes describe, exactly.
    readout: Largest
    expect: { value: 98 }
    setup:
      params: { shape: random }
  - id: geometric-is-connected
    statement: >-
      The geometric input joins its nearest-neighbour pairs until one component remains, and
      breadth-first search confirms one at both seeds listed: 1 component, exactly.
    readout: Components
    expect: { value: 1 }
    setup:
      params: { shape: geometric }
      seeds: [4242, 7]
  - id: grid-is-connected
    statement: >-
      The grid is connected, row by row and column by column: 1 component at both seeds listed,
      exactly.
    readout: Components
    expect: { value: 1 }
    setup:
      params: { shape: grid }
      seeds: [4242, 7]
  - id: sparse-random-components-are-bounded
    statement: >-
      Each edge joins at most two components into one, so m edges leave at least n − m of the n
      vertices' components: at 0.1 edges per vertex the random input has 110 vertices and
      round(0.1 · 110) = 11 edges, so between 99 and 110 components at every seed, a hard bound,
      checked at both listed.
    readout: Components
    expect: { range: [99, 110] }
    setup:
      params: { shape: random, edgesPerVertex: 0.1 }
      seeds: [4242, 7]
  - id: dense-random-is-connected
    statement: >-
      At 3 edges per vertex the random input is connected at both seeds listed, by breadth-first
      search in the test: 1 component, exactly.
    readout: Components
    expect: { value: 1 }
    setup:
      params: { shape: random, edgesPerVertex: 3 }
      seeds: [4242, 7]
  - id: every-edge-scanned-twice-on-islands
    statement: >-
      Every vertex is popped once and scans its whole edge list, and an undirected edge lies in two
      lists: the islands' 153 edges give 306 edges examined, exactly.
    readout: Edges examined
    expect: { value: 306 }
  - id: every-vertex-labelled
    statement: >-
      Every vertex gets a label, the searches restarting from each one not yet labelled: Labelled
      reads n of n at both seeds listed, its first number minus its second 0, with no tolerance.
    readout: Labelled
    expect: { against: Labelled, against_number: 2, tolerance: 0 }
    setup:
      seeds: [4242, 7]
---

Label every vertex with the component a search from it reaches.

Each search labels one component with a colour of its own; hollow vertices are not reached yet and ringed ones wait on the stack. The Separate islands input has several components by construction; the random sparse input usually has one large component and a few small ones; the geometric and grid inputs are connected. The Edges per vertex control sets how dense the random input is: at its low end most vertices touch no edge and stand alone, at its high end all but a few vertices join one component.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `edges` | json | [[0, 1], [1, 2], [2, 0], [2, 3], … 9 items] | at most 4000 items |
| `vertices` | integer | 10 | 1 to 400 |

## Result of the reference request

| Field | Value |
|---|---|
| `comp` | [0, 0, 0, 0, … 10 items] |
| `count` | 3 |
| `events` | [{"event":"seed","label":0,"other":-1,"vertex":0}, {"event":"take","label":0,"other":-1,"vertex":0}, {"event":"label","label":0,"other":0,"vertex":1}, {"event":"label","label":0,"other":0,"vertex":2}, … 20 items] |
| `largest` | 7 |
| `scans` | 18 |
| `sizes` | [7, 2, 1] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `count`, `largest`, `scans`
- a chart of `comp`
- a table of `events` (["event", "label", "other", "vertex"])
- a chart of `sizes`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.connected-components) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/connected-components) |
| CLI | `echo '{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,5],[5,3],[5,6],[7,8]],"vertices":10}' \| just capabilities invoke algoglyph.connected-components -` |
| Rhai | `connected_components(#{ … })` or `invoke("algoglyph.connected-components", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.connected-components/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_connected-components` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
