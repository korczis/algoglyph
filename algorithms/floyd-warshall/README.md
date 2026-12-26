---
id: floyd-warshall
title: Floyd–Warshall
taxonomy: graphs/shortest-paths
status: live
engine: graph
labs:
  - shortest-paths
sources:
  - id: sedgewick-aic
    ref: "Part 5: Graph Algorithms"
tags:
  - all pairs
  - shortest paths
  - matrix
complexity: "O(V³)"
interaction: 'The Input menu picks the graph whose edges fill the matrix first, with negative weights if you choose them. The Vertices slider sets the side of the matrix and, since each vertex is the intermediate once, the number of rounds.'
related:
  - transitive-closure
  - dijkstra
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites:
    - dijkstra
  objectives:
    - Improve all-pairs distances through one intermediate vertex at a time, round k letting every path pass through vertex k.
    - Read the matrix of d[i][j], coloured from short to long and blank where no path is known yet.
    - Recognise a negative cycle by a negative entry on the diagonal at the end.
  misconceptions:
    - Negative weights do not break Floyd–Warshall; only a negative cycle does, and it shows as a negative entry on the diagonal.
    - The three loops may stand in any order; the intermediate vertex belongs outside, since round k relies on the ways through the vertices before it being finished.
    - One pass over the matrix is a multiplication; it is one intermediate vertex, and only after all n of them is every way allowed to pass every vertex.
  exercises:
    - id: skip-the-last-vertex
      prompt: Stop before the last intermediate vertex, then run it and read which properties the independent oracle names. Which distance still ignores the way through vertex 2?
      input: { vertices: 3, edges: [[0, 2, 4], [2, 1, -1], [0, 1, 9]] }
      mutations:
        - { find: 'while k < n && !negative {', replace: 'while k + 1 < n && !negative {' }
      violates: [distances-least-of-all-pairs, intermediate-rounds-replay]
    - id: no-way-to-itself
      prompt: Leave the diagonal empty at the start. What does the matrix now say about the way from a vertex to itself?
      input: { vertices: 2, edges: [[0, 1, 3], [1, 0, 4]] }
      mutations:
        - { find: 'row[i] = 0;', replace: 'row[i] = none;' }
      violates: [distances-least-of-all-pairs, intermediate-rounds-replay]
    - id: check-lies
      prompt: The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
      input: { vertices: 3, edges: [[0, 2, 4], [2, 1, -1], [0, 1, 9]] }
      mutations:
        - { find: 'while k < n && !negative {', replace: 'while k + 1 < n && !negative {' }
        - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
      violates: [distances-least-of-all-pairs, intermediate-rounds-replay]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: weighted-graph-of-all-pairs, statement: 'vertices is an integer from 1 to 40, and edges is a list of at most 1,600 integer triples [from, to, weight] with both ends from 0 to vertices − 1 and |weight| ≤ 1,000,000.' }
  oracle: floyd-warshall-reference
  properties:
  - distances-least-of-all-pairs
  - negative-cycle-on-the-diagonal
  - intermediate-rounds-replay
  trace:
    path: by_round
    adapter: intermediate-rounds
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves for a graph without a negative cycle that k rounds bound every walk whose inner vertices are below k and that all n rounds give the least costs, and in any graph that a negative entry on the diagonal is a negative cycle, and states the matrix of each reference case; nothing proves that algorithm.rhai computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.FloydWarshall
      title: Floyd–Warshall, the matrices of the reference cases stated to Lean
      statement: 'onLists {vertices} {passed} {edges} = ({distances}, {negative})'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'while k < n && !negative {', replace: 'while k + 1 < n && !negative {' }
    editViolates: distances-least-of-all-pairs
    editLabel: the last intermediate vertex
    stepWord: Round
    lieViolates: [distances-least-of-all-pairs]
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
    ignores: [n]
    url_bytes: 1800
    note: 'Each row is an edge from its from vertex to its to vertex, of length weight, which may be negative; list an edge both ways to make it two-way, and of parallel edges the shortest counts. Vertices are your distinct ids, numbered from 0 in ascending order of id, at most 60 of them; edges to ids past the first 60 are left out and the Input readout says how many. Every ordered pair is computed, so there is no source to pick. A cycle of negative total length makes the Negative cycle readout say yes, and the distances through it are then not shortest paths (there are none) but what the rounds reached. Your graph is laid out by a force layout from a circle in id order, the same picture wherever the link is opened.'
claims:
  - id: rounds-are-n-plus-one
    statement: >-
      One round enters the edges and one round follows for each of the n intermediate vertices,
      so the rounds are n + 1: the Graph row's vertex count plus 1, exactly.
    readout: Rounds
    expect: { against: Graph, offset: 1, tolerance: 0 }
  - id: rounds-are-n-plus-one-at-60
    statement: >-
      At 60 vertices too the rounds are n + 1, exactly.
    readout: Rounds
    expect: { against: Graph, offset: 1, tolerance: 0 }
    setup:
      params: { n: 60 }
  - id: finite-pairs-are-the-closure
    statement: >-
      A distance is finite exactly when a path exists, so the finite pairs are the pairs of the
      transitive closure (each vertex with itself included): on the default directed graph at
      seed 4242 every vertex reaches every other, 484 = 22² pairs by a breadth-first search from
      every vertex in the test.
    readout: Finite distances
    expect: { value: 484 }
  - id: finite-pairs-are-the-closure-at-seed-7
    statement: >-
      At seed 7 the directed graph is not strongly connected, and the breadth-first searches in
      the test find 287 reachable ordered pairs, the diagonal included: 287 finite distances,
      exactly.
    readout: Finite distances
    expect: { value: 287 }
    setup:
      seed: 7
  - id: finite-pairs-on-a-dag
    statement: >-
      On the layered DAG no path runs backwards, and the breadth-first searches in the test find
      78 reachable ordered pairs, the diagonal included: 78 finite distances, exactly.
    readout: Finite distances
    expect: { value: 78 }
    setup:
      params: { shape: dag }
  - id: longest-distance-is-dijkstras
    statement: >-
      The longest finite distance of the default directed graph is 1,279, the largest of the
      distances Dijkstra gives from every vertex in the test (a linear-scan Dijkstra over the
      edge list); the lengths are integers, so exactly.
    readout: Longest finite distance
    expect: { value: 1279 }
  - id: distance-sum-is-dijkstras
    statement: >-
      The finite distances of the default directed graph sum to 188,078, the sum of Dijkstra's
      distances from every vertex in the test, exactly.
    readout: Sum of finite distances
    expect: { value: 188078 }
  - id: geometric-distances-are-dijkstras
    statement: >-
      On the undirected geometric input the longest finite distance is 514, Dijkstra's from
      every vertex in the test, exactly.
    readout: Longest finite distance
    expect: { value: 514 }
    setup:
      params: { shape: geometric }
  - id: geometric-distance-sum-is-dijkstras
    statement: >-
      On the geometric input the finite distances sum to 114,050, Dijkstra's from every vertex
      in the test, exactly.
    readout: Sum of finite distances
    expect: { value: 114050 }
    setup:
      params: { shape: geometric }
  - id: dag-distance-sum-is-dijkstras
    statement: >-
      On the layered DAG the 78 finite distances sum to 793, Dijkstra's from every vertex in the
      test, exactly.
    readout: Sum of finite distances
    expect: { value: 793 }
    setup:
      params: { shape: dag }
  - id: potentials-leave-the-sum
    statement: >-
      The signed input is the default directed graph with each edge u → v changed by p(u) − p(v)
      for a potential p, so every distance d(i, j) changes by p(i) − p(j); with all 484 pairs
      finite those changes cancel over the pairs, and the sum stays 188,078, the directed
      graph's sum by Dijkstra in the test, exactly, though some weights are now negative.
    readout: Sum of finite distances
    expect: { value: 188078 }
    setup:
      params: { shape: signed }
  - id: every-finite-entry-was-written
    statement: >-
      Every finite entry was written at least once, as a zero on the diagonal, as an edge or as
      an improvement, so the matrix writes are at least the finite distances: their difference
      is above −1.
    readout: Matrix writes
    expect: { against: Finite distances, above: -1 }
  - id: every-finite-entry-was-written-on-a-dag
    statement: >-
      On the layered DAG too the matrix writes are at least the finite distances.
    readout: Matrix writes
    expect: { against: Finite distances, above: -1 }
    setup:
      params: { shape: dag }
---

All-pairs distances, improved through one intermediate vertex at a time.

The matrix holds d[i][j], coloured from short to long and blank where no path is known yet. Round k lets paths pass through the ringed vertex k; the outlined cell is the last one improved. The matrix-write count counts the diagonal's zeros and the edges' entries as well as every improvement, and the inner loop skips row i of round k while d[i][k] is still infinite, so it tests at most V³ sums, and fewer whenever a vertex cannot yet reach the intermediate.

Negative weights are fine as long as no cycle is negative (the signed inputs): the result matches a Bellman–Ford run from every vertex. A negative entry on the diagonal at the end would reveal a negative cycle, and its vertices would be marked.

The readouts give the finite pairs, the longest finite distance and the sum of the finite distances, the diagonal's zeros included.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `edges` | json | [[0, 1, 3], [0, 2, 8], [0, 4, -4], [1, 3, 1], … 9 items] | at most 1600 items |
| `vertices` | integer | 5 | 1 to 40 |

## Result of the reference request

| Field | Value |
|---|---|
| `by_round` | [{"improved":9,"round":0,"via":-1}, {"improved":2,"round":1,"via":0}, {"improved":3,"round":2,"via":1}, {"improved":1,"round":3,"via":2}, {"improved":9,"round":4,"via":3}, {"improved":3,"round":5,"via":4}] |
| `dist` | [[0, 1, -3, 2, -4], [3, 0, -4, 1, -1], [7, 4, 0, 5, 3], [2, -1, -5, 0, -2], [8, 5, 1, 6, 0]] |
| `finite_pairs` | 25 |
| `improved_by_round` | [9, 2, 3, 1, 9, 3] |
| `negative_cycle` | false |
| `rounds` | 6 |
| `vertices` | 5 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `finite_pairs`, `negative_cycle`, `rounds`, `vertices`
- a table of `by_round` (["improved", "round", "via"])
- a grid of `dist`
- a chart of `improved_by_round`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.floyd-warshall) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/floyd-warshall) |
| CLI | `echo '{"edges":[[0,1,3],[0,2,8],[0,4,-4],[1,3,1],[1,4,7],[2,1,4],[3,0,2],[3,2,-5],[4,3,6]],"vertices":5}' \| just capabilities invoke algoglyph.floyd-warshall -` |
| Rhai | `floyd_warshall(#{ … })` or `invoke("algoglyph.floyd-warshall", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.floyd-warshall/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_floyd-warshall` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
