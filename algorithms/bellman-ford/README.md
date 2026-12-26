---
id: bellman-ford
title: Bellman–Ford
taxonomy: graphs/shortest-paths
status: live
engine: graph
labs:
  - shortest-paths
sources:
  - id: sedgewick-aic
    ref: "Part 5: Graph Algorithms"
tags:
  - shortest paths
  - negative weights
  - relaxation
complexity: "O(VE)"
interaction: "Tap a vertex to start from it."
related:
  - dijkstra
  - dag-shortest-paths
  - floyd-warshall
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
    - Relax every edge out of a reached vertex in rounds, and watch the distances fall round by round until a round changes nothing, which ends the rounds early.
    - Explain why V − 1 rounds always suffice when no negative cycle is reachable, and why a V-th round that still improves a distance reveals one.
    - Find the negative cycle by walking parent edges back from the vertex the last round improved.
  misconceptions:
    - Negative edge weights do not by themselves make a negative cycle; the signed input has negative edges but, by construction, no negative cycle.
    - V − 1 rounds are always needed; the rounds end with the first that changes nothing, and a lucky order of the edges makes that the second.
    - Adding a constant to every weight removes the negative edges safely; it charges a path once per edge, so another path can become the shortest.
  exercises:
    - id: lengths-without-sign
      prompt: Take the absolute value of every weight, then run it and read which properties the independent oracle names. Which way to vertex 1 is now preferred, and what does it really cost?
      input: { vertices: 3, source: 0, edges: [[0, 1, 4], [0, 2, 5], [2, 1, -3]] }
      mutations:
        - { find: 'let via = du + e[2];', replace: 'let via = du + e[2].abs();' }
      violates: [distances-least-from-source, relaxation-rounds-replay]
    - id: stop-too-early
      prompt: End the search with a round that changed one distance instead of none. The edges stand in the worst order here; which vertex is never reached?
      input: { vertices: 3, source: 0, edges: [[1, 2, 1], [0, 1, 1]] }
      mutations:
        - { find: 'if relaxed == 0 {', replace: 'if relaxed <= 1 {' }
      violates: [distances-least-from-source, parents-lead-to-the-source, relaxation-rounds-replay]
    - id: check-lies
      prompt: The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
      input: { vertices: 3, source: 0, edges: [[0, 1, 4], [0, 2, 5], [2, 1, -3]] }
      mutations:
        - { find: 'let via = du + e[2];', replace: 'let via = du + e[2].abs();' }
        - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
      violates: [distances-least-from-source, relaxation-rounds-replay]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: weighted-graph-and-a-source, statement: 'vertices is an integer from 1 to 100; edges is a list of at most 2,000 integer triples [from, to, weight] with both ends from 0 to vertices − 1 and |weight| ≤ 1,000,000; and source is one of the vertices.' }
  oracle: bellman-ford-reference
  properties:
  - distances-least-from-source
  - negative-cycle-told-and-shown
  - parents-lead-to-the-source
  - relaxation-rounds-replay
  trace:
    path: by_round
    adapter: relaxation-rounds
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that k rounds bound the cost of every walk of at most k edges, that a round which changes nothing leaves the least costs, and that no round does so while the source reaches a negative cycle, and states the distances of each reference case; nothing proves that algorithm.rhai computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.BellmanFord
      title: Bellman–Ford, the distances of the reference cases stated to Lean
      statement: 'onLists {vertices} {source} {edges} = ({distances}, {settled})'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'let via = du + e[2];', replace: 'let via = du + e[2].abs();' }
    editViolates: distances-least-from-source
    editLabel: what an edge costs
    stepWord: Round
    lieViolates: [distances-least-from-source]
algorithm:
  paradigm: iterative-refinement
data:
  - id: edges
    title: Your edges (from, to, weight)
    kind: table
    accepts: [csv, json]
    columns:
      - { key: from, unit: id, min: -1.0e12, max: 1.0e12 }
      - { key: to, unit: id, min: -1.0e12, max: 1.0e12 }
      - { key: weight, unit: '1', min: -1.0e12, max: 1.0e12 }
    rows: { min: 1, max: 700 }
    bytes: 131072
    replaces: shape
    ignores: [n, cycleWeight]
    url_bytes: 1800
    note: 'Each row is an edge from its from vertex to its to vertex, of length weight, which may be negative; list an edge both ways to make it two-way. Vertices are your distinct ids, numbered from 0 in ascending order of id, at most 200 of them; edges to ids past the first 200 are left out and the Input readout says how many. The search starts from your smallest id; tap a vertex to start from it. A cycle of negative total length that the source reaches has no shortest paths: the plate then runs every one of its rounds and names the cycle''s vertices, by their numbers, in the Negative cycle readout instead of giving distances; a negative cycle the source cannot reach changes nothing. Your graph is laid out by a force layout from a circle in id order, the same picture wherever the link is opened.'
claims:
  - id: last-round-changes-nothing
    statement: >-
      With no negative cycle reachable the rounds end with one that improves no distance (that is
      what stops them), so the decrease charted for the last round is exactly 0 on the default
      signed input, whose potentials keep every cycle's weight positive.
    readout: Change in the last round
    expect: { value: 0 }
  - id: rounds-at-most-the-reached
    statement: >-
      After round k every vertex whose shortest path has at most k edges has its final distance; a
      shortest path through the R reached vertices has at most R − 1 edges, so round R − 1 fixes
      them all and round R at the latest changes nothing. Rounds minus the reached count is at most
      0 (below 1, as both are integers), a hard bound.
    readout: Rounds
    expect: { against: Reached, below: 1 }
  - id: reached-is-the-reachable-set
    statement: >-
      A vertex is reached when its distance first becomes finite, which happens exactly for the
      vertices a directed path leads to from the source: 16 of the signed input's 60, the set an
      explicit-stack depth-first search counts in algorithms/bellman-ford/tests/bellman-ford-readouts.test.ts, exactly.
    readout: Reached
    expect: { value: 16 }
  - id: farthest-is-floyd-warshall
    statement: >-
      The largest finite distance is 398, the farthest of the source's distances by Floyd–Warshall
      on the dense matrix in algorithms/bellman-ford/tests/bellman-ford-readouts.test.ts, exactly: the weights are integers,
      so no rounding enters.
    readout: Farthest
    expect: { value: 398 }
  - id: farthest-is-floyd-warshall-on-lengths
    statement: >-
      On the geometric input, with lengths as weights and no negative edge, the farthest distance is
      Floyd–Warshall's 1131, exactly.
    readout: Farthest
    expect: { value: 1131 }
    setup:
      params: { shape: geometric }
  - id: rounds-at-most-n
    statement: >-
      The geometric input is connected, so every one of its 60 vertices is reached and the bound
      above is V: Rounds minus the Graph readout's vertex count is below 1, a hard bound.
    readout: Rounds
    expect: { against: Graph, below: 1 }
    setup:
      params: { shape: geometric }
  - id: a-negative-cycle-takes-every-round
    statement: >-
      With a negative cycle reachable no round can be the last to change a distance (going round
      the cycle once more always lowers one), so the rounds stop only at the cap, V of them:
      Rounds equals the Graph readout's vertex count, with no tolerance.
    readout: Rounds
    expect: { against: Graph, tolerance: 0 }
    setup:
      params: { shape: negative-cycle }
  - id: a-negative-cycle-still-changes-in-the-last-round
    statement: >-
      For the same reason the V-th round still lowers some distance: the decrease charted for the
      last round is above 0.
    readout: Change in the last round
    expect: { above: 0 }
    setup:
      params: { shape: negative-cycle }
  - id: a-shallow-negative-cycle-takes-every-round
    statement: >-
      At planted edge weight −1 the cycle weighs 3 · (−1) = −3, still below 0, and the source
      reaches it, so no round is ever the last to change nothing: n rounds. Rounds equals the
      Graph readout's vertex count, with no tolerance (the test confirms the reachable negative
      cycle by Floyd–Warshall).
    readout: Rounds
    expect: { against: Graph, tolerance: 0 }
    setup:
      params: { shape: negative-cycle, cycleWeight: -1 }
  - id: a-deep-negative-cycle-takes-every-round
    statement: >-
      At planted edge weight −90 the cycle weighs −270 and Bellman–Ford again runs all n rounds:
      Rounds equals the vertex count, with no tolerance.
    readout: Rounds
    expect: { against: Graph, tolerance: 0 }
    setup:
      params: { shape: negative-cycle, cycleWeight: -90 }
  - id: a-shallow-negative-cycle-still-changes-in-the-last-round
    statement: >-
      At planted edge weight −1 the last round still lowers a distance on the cycle: the change in
      the last round is above 0.
    readout: Change in the last round
    expect: { above: 0 }
    setup:
      params: { shape: negative-cycle, cycleWeight: -1 }
---

Relax every edge V − 1 times; one more round that still improves reveals a negative cycle.

Each round relaxes every edge out of a reached vertex; vertices are coloured by their current distance, and the chart shows how much the distances fell in each round, reaching zero when they are final, which ends the rounds early.

On the negative-cycle input a three-vertex cycle whose weights sum below zero is planted, round V still improves a distance, and the negative cycle found by walking parent edges back is drawn in the foreground colour, its vertices marked. The signed input has negative edges but, by construction, no negative cycle.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `edges` | json | [[4, 5, 35], [5, 4, 35], [4, 7, 37], [5, 7, 28], … 15 items] | at most 2000 items |
| `source` | integer | 0 | 0 to 99 |
| `vertices` | integer | 8 | 1 to 100 |

## Result of the reference request

| Field | Value |
|---|---|
| `by_round` | [{"decrease":0,"reached":3,"relaxed":3,"round":1}, {"decrease":12,"reached":4,"relaxed":5,"round":2}, {"decrease":24,"reached":0,"relaxed":2,"round":3}, {"decrease":0,"reached":0,"relaxed":0,"round":4}] |
| `cycle` | [] |
| `decrease_by_round` | [0, 12, 24, 0] |
| `dist` | [0, 93, 26, 99, … 8 items] |
| `edge_checks` | 47 |
| `parent` | [-1, 5, 0, 7, … 8 items] |
| `reached` | 8 |
| `relaxations` | 10 |
| `rounds` | 4 |
| `status` | "ok" |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `edge_checks`, `reached`, `relaxations`, `rounds`, `status`
- a table of `by_round` (["decrease", "reached", "relaxed", "round"])
- a chart of `decrease_by_round`
- a chart of `dist`
- a chart of `parent`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bellman-ford) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/bellman-ford) |
| CLI | `echo '{"edges":[[4,5,35],[5,4,35],[4,7,37],[5,7,28],[7,5,28],[5,1,32],[0,4,38],[0,2,26],[7,3,39],[1,3,29],[2,7,34],[6,2,-120],[3,6,52],[6,0,-140],[6,4,-125]],"source":0,"vertices":8}' \| just capabilities invoke algoglyph.bellman-ford -` |
| Rhai | `bellman_ford(#{ … })` or `invoke("algoglyph.bellman-ford", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.bellman-ford/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_bellman-ford` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
