---
id: dag-shortest-paths
title: Shortest paths in a DAG
taxonomy: graphs/shortest-paths
status: live
engine: graph
labs:
  - shortest-paths
sources:
  - id: sedgewick-aic
    ref: "Part 5: Graph Algorithms"
tags:
  - dag
  - shortest paths
  - topological order
complexity: "O(V + E)"
interaction: "Tap a vertex to start from it."
related:
  - topological-sort
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
    - Build a topological order first, then relax each reached vertex's out-edges exactly once, in that order.
    - Explain why one pass suffices, every predecessor being final before a vertex is reached, so that negative weights do no harm.
    - Compare its relaxations with Bellman–Ford's rounds on the layered DAG of the shortest-paths lab.
  prerequisites:
    - topological-sort
  misconceptions:
    - Negative weights do not force a slower algorithm on a DAG; where Dijkstra's greedy settling could go wrong, the topological order still gives the distances Bellman–Ford does in a single pass.
    - One pass works because the edges are sorted by weight; the weights play no part in the order, only the directions of the edges do.
    - The source has to come first in the order; vertices before it cannot be reached from it, and the pass skips them.
  exercises:
    - id: lengths-without-sign
      prompt: Take the absolute value of every weight, then run it and read which properties the independent oracle names. Which way to vertex 1 is now preferred, and what does it really cost?
      input: { vertices: 3, source: 0, edges: [[0, 1, 4], [0, 2, 5], [2, 1, -3]] }
      mutations:
        - { find: 'let via = dist[u] + e[2];', replace: 'let via = dist[u] + e[2].abs();' }
      violates: [dag-distances-least-of-all-paths, one-pass-replays, dag-parents-carry-the-distances]
    - id: take-them-by-number
      prompt: Relax the vertices by their numbers instead of in topological order. Which vertex is looked at too early here, and which one is therefore never reached?
      input: { vertices: 4, source: 0, edges: [[0, 2, 1], [2, 1, 1], [1, 3, 1]] }
      mutations:
        - { find: 'for u in order {', replace: 'for u in 0..n {' }
      violates: [dag-distances-least-of-all-paths, one-pass-replays]
    - id: check-lies
      prompt: The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
      input: { vertices: 3, source: 0, edges: [[0, 1, 4], [0, 2, 5], [2, 1, -3]] }
      mutations:
        - { find: 'let via = dist[u] + e[2];', replace: 'let via = dist[u] + e[2].abs();' }
        - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
      violates: [dag-distances-least-of-all-paths, one-pass-replays, dag-parents-carry-the-distances]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: acyclic-weighted-graph-and-a-source, statement: 'vertices is an integer from 1 to 300; edges is a list of at most 3,000 integer triples [from, to, weight] with both ends from 0 to vertices − 1, |weight| ≤ 1,000,000 and no directed cycle; and source is one of the vertices.' }
  oracle: dag-shortest-paths-reference
  properties:
  - dag-order-points-every-edge-forward
  - dag-distances-least-of-all-paths
  - dag-parents-carry-the-distances
  - one-pass-replays
  trace:
    path: steps
    adapter: dag-pass
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that one pass over edges in a topological order of their tails leaves the least cost of any walk from the source, whatever the signs of the weights, and states the order and the distances of each reference case; nothing proves that every graph without a cycle has such an order, or that algorithm.rhai computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.DagShortestPaths
      title: Shortest paths in a DAG, the distances of the reference cases stated to Lean
      statement: 'onLists {vertices} {source} {order} {edges} = ({distances}, true)'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'let via = dist[u] + e[2];', replace: 'let via = dist[u] + e[2].abs();' }
    editViolates: dag-distances-least-of-all-paths
    editLabel: what an edge costs
    stepWord: Vertex
    lieViolates: [dag-distances-least-of-all-paths]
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
    ignores: [n]
    url_bytes: 1800
    note: 'Each row is an edge from its from vertex to its to vertex, of length weight, which may be negative. Vertices are your distinct ids, numbered from 0 in ascending order of id, at most 400 of them; edges to ids past the first 400 are left out and the Input readout says how many. The paths start from your smallest id; tap a vertex to start from it. The algorithm needs a graph without directed cycles, which your table may not be: a vertex on a cycle, or reached from one, is never ordered and gets no distance. The Not a DAG readout then says how many such vertices there are, A cycle names one directed cycle by its vertex numbers, and Reached and Farthest count only the ordered ones. Your graph is laid out by a force layout from a circle in id order, the same picture wherever the link is opened.'
claims:
  - id: relaxed-is-reached
    statement: >-
      A vertex is relaxed only when the source reaches it (its distance is final when its turn
      comes, so an infinite one stays infinite): the relaxed count equals the reached count, with
      no tolerance.
    readout: Relaxed
    expect: { against: Reached, tolerance: 0 }
  - id: relaxed-is-reached-at-the-largest-size
    statement: >-
      At 400 vertices too the relaxed count equals the reached count, with no tolerance.
    readout: Relaxed
    expect: { against: Reached, tolerance: 0 }
    setup:
      params: { n: 400 }
  - id: one-relaxation-per-reached-out-edge
    statement: >-
      Each reached vertex's out-edges are relaxed exactly once and no other edge is: 127
      relaxations, the out-degrees of the reachable vertices summed, counted from the edge list
      and a depth-first search in algorithms/dag-shortest-paths/tests/dag-shortest-paths-readouts.test.ts, exactly.
    readout: Relaxations (improving)
    expect: { value: 127 }
  - id: edges-examined-twice-m-plus-the-relaxations
    statement: >-
      Ordering scans every edge twice, once to count in-degrees and once as Kahn's peeling removes
      its tail (on a DAG every vertex is ordered), and the pass scans an edge exactly when it relaxes
      it: edges examined = 2m + relaxations, and the default graph has 137 edges, so edges examined
      minus relaxations is 274, with no tolerance.
    readout: Edges examined
    expect: { against: Relaxations (improving), offset: 274, tolerance: 0 }
  - id: one-ordering-one-pass
    statement: >-
      A round ends with the ordering and one with the relaxation pass, and there is no other: 2
      rounds, exactly, whatever the weights.
    readout: Rounds
    expect: { value: 2 }
  - id: farthest-is-floyd-warshall
    statement: >-
      With weights from −8 to 12 the farthest distance is 12, Floyd–Warshall's on the dense matrix
      in algorithms/dag-shortest-paths/tests/dag-shortest-paths-readouts.test.ts, exactly: the weights are integers.
    readout: Farthest
    expect: { value: 12 }
  - id: farthest-is-floyd-warshall-without-negative-weights
    statement: >-
      On the layered DAG with weights from 1 to 20 the farthest distance is Floyd–Warshall's 54,
      exactly.
    readout: Farthest
    expect: { value: 54 }
    setup:
      params: { shape: dag }
---

Relax edges in topological order: linear time, negative weights allowed.

First a topological order: vertices are ringed as they join it. Then one pass in that order relaxes each reached vertex’s out-edges exactly once and fills it; a vertex the source cannot reach stays ringed, its edges skipped. Vertices are coloured by distance.

The signed input has weights from −8 to 12, where Dijkstra’s greedy settling could go wrong, and the result still matches Bellman–Ford. In the shortest-paths lab, on the layered DAG, compare its relaxations with Bellman–Ford’s rounds.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `edges` | json | [[1, 4, 5], [1, 2, 3], [2, 4, -4], [2, 6, 7], … 9 items] | at most 3000 items |
| `source` | integer | 1 | 0 to 299 |
| `vertices` | integer | 7 | 1 to 300 |

## Result of the reference request

| Field | Value |
|---|---|
| `dist` | [null, 0, 3, 1, … 7 items] |
| `edge_checks` | 8 |
| `order` | [0, 1, 2, 4, … 7 items] |
| `parent` | [-1, -1, 1, 4, … 7 items] |
| `reached` | 6 |
| `relaxations` | 7 |
| `steps` | [{"distance":0,"edges":2,"shorter":2,"vertex":1}, {"distance":3,"edges":2,"shorter":2,"vertex":2}, {"distance":-1,"edges":2,"shorter":2,"vertex":4}, {"distance":10,"edges":1,"shorter":0,"vertex":6}, {"distance":1,"edges":1,"shorter":1,"vertex":3}, {"distance":2,"edges":0,"shorter":0,"vertex":5}] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `edge_checks`, `reached`, `relaxations`
- a chart of `order`
- a chart of `parent`
- a table of `steps` (["distance", "edges", "shorter", "vertex"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.dag-shortest-paths) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/dag-shortest-paths) |
| CLI | `echo '{"edges":[[1,4,5],[1,2,3],[2,4,-4],[2,6,7],[4,3,2],[6,3,-6],[3,5,1],[4,5,9],[0,2,1]],"source":1,"vertices":7}' \| just capabilities invoke algoglyph.dag-shortest-paths -` |
| Rhai | `dag_shortest_paths(#{ … })` or `invoke("algoglyph.dag-shortest-paths", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.dag-shortest-paths/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_dag-shortest-paths` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
