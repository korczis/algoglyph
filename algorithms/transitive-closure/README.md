---
id: transitive-closure
title: Transitive closure (Warshall)
taxonomy: graphs/digraphs
status: live
engine: graph
sources:
  - id: sedgewick-aic
    ref: "Part 5: Graph Algorithms"
tags:
  - transitive closure
  - reachability
  - matrix
complexity: "O(V³)"
interaction: 'The Input menu picks the graph and the Vertices slider its size, and with it the matrix beside it: a cell fills when one vertex can reach another through the stops allowed so far. On the directed graph with cycles the Two-way edges (share) slider fills more of it.'
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
    - Fill in who can reach whom, one intermediate vertex at a time, a filled cell (i, j) of the matrix saying that i reaches j.
    - Watch round k use vertex k as the stepping stone, every row that reaches k gaining k's row.
    - See the vertices of one strong component end with identical rows, since each reaches whatever the others reach.
  misconceptions:
    - The three loops may stand in any order; the intermediate vertex has to be the outer one, or a way through two stops can be missed.
    - Round k finds the ways of k edges; it finds the ways whose stops are among the first k + 1 vertices, however many edges they have.
    - A vertex reaches itself only when it lies on a cycle; here every vertex reaches itself, by the way that takes no edge.
  exercises:
    - id: ask-the-wrong-way-round
      prompt: Ask whether k reaches i instead of whether i reaches k, then run it and read which properties the independent oracle names. Which pair of this path is lost, and which false one appears?
      input: { vertices: 3, edges: [[0, 1], [1, 2]] }
      mutations:
        - { find: 'if !cells[i][k] {', replace: 'if !cells[k][i] {' }
      violates: [closure-lists-what-a-search-meets, closure-holds-edges-and-is-transitive, warshall-rounds-recounted]
    - id: skip-the-first-stop
      prompt: Let the rounds begin with vertex 1, so that no way may stop at vertex 0. Which pair needs that stop?
      input: { vertices: 3, edges: [[1, 0], [0, 2]] }
      mutations:
        - { find: "for k in 0..n {\n        let onward", replace: "for k in 1..n {\n        let onward" }
      violates: [closure-lists-what-a-search-meets, closure-holds-edges-and-is-transitive, warshall-rounds-recounted]
    - id: check-lies
      prompt: The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
      input: { vertices: 3, edges: [[0, 1], [1, 2]] }
      mutations:
        - { find: 'if !cells[i][k] {', replace: 'if !cells[k][i] {' }
        - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
      violates: [closure-lists-what-a-search-meets, closure-holds-edges-and-is-transitive, warshall-rounds-recounted]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: edges-among-at-most-64, statement: 'vertices is an integer from 1 to 64, and edges is a list of at most 2,000 integer pairs [from, to] with both ends from 0 to vertices − 1.' }
  oracle: transitive-closure-reference
  properties:
  - closure-lists-what-a-search-meets
  - closure-holds-edges-and-is-transitive
  - warshall-rounds-recounted
  trace:
    path: by_round
    adapter: closure-rounds
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that after k rounds a cell is filled exactly when a walk whose inner vertices all lie below k joins its pair, so that n rounds give reachability, and states the lists of each reference case; nothing proves that algorithm.rhai computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.TransitiveClosure
      title: Transitive closure, the lists of the reference cases stated to Lean
      statement: 'onLists {vertices} {edges} = {reaches}'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'if !cells[i][k] {', replace: 'if !cells[k][i] {' }
    editViolates: closure-lists-what-a-search-meets
    editLabel: who gains the row
    stepWord: Round
    lieViolates: [closure-lists-what-a-search-meets]
bounds:
  model: "matrix writes: one per cell filled, and a filled cell is never written again"
  best: "n + m, the diagonal and the distinct edges, when every pair joined by a path is already joined by an edge"
  worst: "n², when every vertex reaches every other"
data:
  - id: edges
    title: Your edges (from, to, weight)
    kind: table
    accepts: [csv, json]
    columns:
      - { key: from, unit: id, min: -1.0e12, max: 1.0e12 }
      - { key: to, unit: id, min: -1.0e12, max: 1.0e12 }
      - { key: weight, unit: '1', min: -1.0e12, max: 1.0e12 }
    rows: { min: 1, max: 2000 }
    bytes: 131072
    replaces: shape
    ignores: [n, reciprocity]
    url_bytes: 1800
    note: 'Each row is an edge from its from vertex to its to vertex; list an edge both ways to make it two-way. Vertices are your distinct ids, numbered from 0 in ascending order of id, at most 64 of them; edges to ids past the first 64 are left out and the Input readout says how many. The weight column is read but not used: this algorithm looks only at which vertices are joined. Every vertex reaches itself, so Reachable pairs is at least the number of vertices. Your graph is laid out by a force layout from a circle in id order, the same picture wherever the link is opened.'
claims:
  - id: writes-are-reachable-pairs
    statement: >-
      Each cell is written once, when it is first filled, and the filled cells are the pairs
      (i, j) with i reaching j, the diagonal included: on the default 24-vertex digraph a
      breadth-first search from every vertex finds 553 such pairs
      (algorithms/transitive-closure/tests/transitive-closure-readouts.test.ts), so 553 matrix writes, exactly.
    readout: Matrix writes
    expect: { value: 553 }
  - id: writes-are-reachable-pairs-at-seed-7
    statement: >-
      At seed 7 the breadth-first searches find 458 reachable pairs, so 458 matrix writes,
      exactly.
    readout: Matrix writes
    expect: { value: 458 }
    setup:
      seed: 7
  - id: writes-are-reachable-pairs-at-64
    statement: >-
      At 64 vertices, the most the plate takes, the breadth-first searches find 3,635 reachable
      pairs of the 4,096, so 3,635 matrix writes, exactly.
    readout: Matrix writes
    expect: { value: 3635 }
    setup:
      params: { n: 64 }
  - id: writes-are-reachable-pairs-on-the-dag
    statement: >-
      On the layered DAG of 24 vertices the breadth-first searches find 75 reachable pairs, so
      75 matrix writes, exactly.
    readout: Matrix writes
    expect: { value: 75 }
    setup:
      params: { shape: dag }
  - id: rounds-are-n-plus-one
    statement: >-
      One round fills the diagonal and the edges, then one round per intermediate vertex: Rounds
      is one more than the Graph readout's vertex count, exactly.
    readout: Rounds
    expect: { against: Graph, offset: 1, tolerance: 0 }
  - id: rounds-are-n-plus-one-at-64
    statement: >-
      At 64 vertices Rounds is again the vertex count plus one, exactly.
    readout: Rounds
    expect: { against: Graph, offset: 1, tolerance: 0 }
    setup:
      params: { n: 64 }
  - id: writes-within-bounds
    statement: >-
      The writes start with the n diagonal cells and the m edges (the digraph has no loop and no
      repeated edge, so these are n + m distinct cells) and can fill at most every cell: with the
      default 24 vertices and 54 edges they lie in [n + m, n²] = [78, 576], a hard range.
    readout: Matrix writes
    expect: { range: [78, 576] }
  - id: writes-within-bounds-at-64
    statement: >-
      At 64 vertices the digraph has 159 edges, so the writes lie in [n + m, n²] = [223, 4096],
      a hard range.
    readout: Matrix writes
    expect: { range: [223, 4096] }
    setup:
      params: { n: 64 }
  - id: every-pair-when-every-edge-is-two-way
    statement: >-
      At two-way share 1 every edge runs both ways and the input is connected, so every vertex
      reaches every vertex, itself included: all n² = 24² = 576 cells are written once, exactly,
      as the breadth-first search from every vertex in the test confirms.
    readout: Matrix writes
    expect: { value: 576 }
    setup:
      params: { reciprocity: 1 }
  - id: every-pair-when-every-edge-is-two-way-at-64
    statement: >-
      On 64 vertices at two-way share 1, 64² = 4,096 writes, exactly.
    readout: Matrix writes
    expect: { value: 4096 }
    setup:
      params: { reciprocity: 1, n: 64 }
  - id: writes-when-no-edge-is-two-way
    statement: >-
      At two-way share 0 the breadth-first search from every vertex in the test counts 509
      reachable pairs, so 509 matrix writes, exactly.
    readout: Matrix writes
    expect: { value: 509 }
    setup:
      params: { reciprocity: 0 }
---

Who can reach whom, filled into a matrix one intermediate vertex at a time.

The matrix on the right has a row and a column per vertex; a filled cell (i, j) says that i reaches j. It starts from the diagonal and the edges. In round k the ringed vertex k is the stepping stone: every row that reaches k gains k’s row, and the outlined cell is the one just written.

Vertices of one strong component end with identical rows, since each reaches whatever the others reach. The chart counts the filled cells round by round.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `edges` | json | [[0, 3], [3, 5], [5, 1], [1, 3], [2, 0], [4, 4]] | at most 2000 items |
| `vertices` | integer | 6 | 1 to 64 |

## Result of the reference request

| Field | Value |
|---|---|
| `by_round` | [{"filled":11,"round":0,"via":-1}, {"filled":1,"round":1,"via":0}, {"filled":1,"round":2,"via":1}, {"filled":0,"round":3,"via":2}, … 7 items] |
| `pairs` | 19 |
| `reaches` | [[0, 1, 3, 5], [1, 3, 5], [0, 1, 2, 3, 5], [1, 3, 5], [4], [1, 3, 5]] |
| `rounds` | 7 |
| `vertices` | 6 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `pairs`, `rounds`, `vertices`
- a table of `by_round` (["filled", "round", "via"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.transitive-closure) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/transitive-closure) |
| CLI | `echo '{"edges":[[0,3],[3,5],[5,1],[1,3],[2,0],[4,4]],"vertices":6}' \| just capabilities invoke algoglyph.transitive-closure -` |
| Rhai | `transitive_closure(#{ … })` or `invoke("algoglyph.transitive-closure", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.transitive-closure/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_transitive-closure` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
