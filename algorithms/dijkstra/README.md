---
id: dijkstra
title: Dijkstra's algorithm
taxonomy: graphs/shortest-paths
status: live
engine: graph
also_served:
  - algoglyph.graph.dijkstra
labs:
  - shortest-paths
sources:
  - id: sedgewick-aic
    ref: "Part 5: Graph Algorithms"
tags:
  - shortest paths
  - greedy
  - priority queue
complexity: "O(E log V) with a binary heap"
interaction: "Tap a vertex to start from it."
related:
  - prim-mst
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
    - Settle vertices in order of distance from a binary heap, relaxing the edges of each one settled.
    - Watch the shortest-path tree re-pointed whenever a relaxation improves a distance, and count the improving relaxations.
    - Compare the ragged settled region on the grid's random digit weights with the clean diamond of breadth-first search, and the rough disc on the geometric input.
  prerequisites:
    - breadth-first-search
  misconceptions:
    - Dijkstra's algorithm does not handle negative weights; a settled vertex is final only because no edge is negative, which is why the signed inputs are offered to Bellman–Ford and not here.
  exercises:
  - id: max-heap
    prompt: Turn the priority queue around so it pops the dearest entry, run the reference graph, and read which invariants the independent oracle names; the direct edge of 13 now wins.
    input: { edges: [{ from: A, to: B, cost: 13 }, { from: A, to: C, cost: 2 }, { from: A, to: D, cost: 8 }, { from: C, to: D, cost: 3 }, { from: C, to: E, cost: 9 }, { from: D, to: B, cost: 6 }, { from: D, to: E, cost: 1 }, { from: E, to: B, cost: 4 }, { from: E, to: F, cost: 5 }, { from: F, to: B, cost: 12 }, { from: B, to: F, cost: 11 }, { from: C, to: A, cost: 7 }, { from: G, to: B, cost: 10 }], start: A, target: B }
    mutations:
    - { find: '(heap[l][0] < heap[m][0]', replace: '(heap[l][0] > heap[m][0]' }
    - { find: '(heap[r][0] < heap[m][0]', replace: '(heap[r][0] > heap[m][0]' }
    - { find: '!(heap[i][0] < heap[p][0]', replace: '!(heap[i][0] > heap[p][0]' }
    violates: [certified-by-potentials, settled-costs-are-final, graph-trace-replays]
  - id: relax-on-ties
    prompt: Let a relaxation that only ties the current cost count as an improvement. The cost stays optimal and the certificate accepts it, but the run no longer follows the documented strategy and the replay of its trace says where.
    input: { edges: [{ from: S, to: A, cost: 1 }, { from: S, to: B, cost: 1 }, { from: A, to: T, cost: 1 }, { from: B, to: T, cost: 1 }], start: S, target: T }
    mutations:
    - { find: 'let improved = type_of(before) == "()" || via < before;', replace: 'let improved = type_of(before) == "()" || via <= before;' }
    violates: [counters-match-strategy, graph-trace-replays]
  - id: no-stop-at-target
    prompt: Delete the stop at the target, so the search runs on after the target is settled. The cost stays optimal, but the run outlasts the documented strategy, the settled list no longer ends at the target and the replay says where the trace went on.
    input: { edges: [{ from: A, to: B, cost: 13 }, { from: A, to: C, cost: 2 }, { from: A, to: D, cost: 8 }, { from: C, to: D, cost: 3 }, { from: C, to: E, cost: 9 }, { from: D, to: B, cost: 6 }, { from: D, to: E, cost: 1 }, { from: E, to: B, cost: 4 }, { from: E, to: F, cost: 5 }, { from: F, to: B, cost: 12 }, { from: B, to: F, cost: 11 }, { from: C, to: A, cost: 7 }, { from: G, to: B, cost: 10 }], start: A, target: B }
    mutations:
    - { find: "        if u == t {\n            break;\n        }\n", replace: "        // the stop at the target is removed\n" }
    violates: [counters-match-strategy, graph-trace-replays]
  - id: check-lies
    prompt: The dearest-first queue again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.
    input: { edges: [{ from: A, to: B, cost: 13 }, { from: A, to: C, cost: 2 }, { from: A, to: D, cost: 8 }, { from: C, to: D, cost: 3 }, { from: C, to: E, cost: 9 }, { from: D, to: B, cost: 6 }, { from: D, to: E, cost: 1 }, { from: E, to: B, cost: 4 }, { from: E, to: F, cost: 5 }, { from: F, to: B, cost: 12 }, { from: B, to: F, cost: 11 }, { from: C, to: A, cost: 7 }, { from: G, to: B, cost: 10 }], start: A, target: B }
    mutations:
    - { find: '(heap[l][0] < heap[m][0]', replace: '(heap[l][0] > heap[m][0]' }
    - { find: '(heap[r][0] < heap[m][0]', replace: '(heap[r][0] > heap[m][0]' }
    - { find: '!(heap[i][0] < heap[p][0]', replace: '!(heap[i][0] > heap[p][0]' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [certified-by-potentials, settled-costs-are-final, graph-trace-replays]
algorithm:
  paradigm: greedy
contract:
  version: 3
  runtime:
    mode: live
  preconditions:
  - { id: weighted-digraph, statement: 'edges is a list of 1 to 2000 directed edges with non-empty from and to names and a finite numeric cost; start and target are names.' }
  - { id: non-negative-costs, statement: 'Every cost lies in 0 to 1000000000; a settled vertex is final only because no cost is negative.' }
  - { id: endpoints-are-vertices, statement: 'The start and the target are each an end of some edge; an empty graph is refused, as algoglyph.graph.dijkstra refuses it.' }
  oracle: dijkstra-certificate
  properties:
  - certified-by-potentials
  - counters-match-strategy
  - settled-costs-are-final
  - graph-trace-replays
  trace:
    path: events
    adapter: graph-events
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: "Lean maturity: compiled property proofs, of the shortest-path certificate the oracle checks and not of Dijkstra's loop. It proves that a feasible potential (d(start) = 0, finite tails give finite heads at most tail plus cost) bounds every walk from below, so a path of cost d(target) is optimal and an infinite d(target) proves there is no path, for integer costs. Nothing proves that algorithm.rhai computes Dijkstra's algorithm, nor that the JavaScript checker computes this model over doubles; the Rhai is conformance-tested by the oracle, the reference cases and the broken variants."
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.Dijkstra
      title: Dijkstra, the reference cases stated to Lean
      statement: 'StatesIn 4 {edges[from,to,cost]} {start} {target} {cost?}'
      proof: 'acceptsIn_sound {path?} (by decide +kernel)'
  cases: cases.json
  walk:
    edit: { find: "        if u == t {\n            break;\n        }\n", replace: "        // the stop at the target is removed\n" }
    editViolates: counters-match-strategy
    editLabel: the counters of the documented strategy
    stepWord: Operation
    lieViolates: [certified-by-potentials, settled-costs-are-final, graph-trace-replays]
data:
  - id: edges
    title: Your edges (from, to, weight)
    kind: table
    accepts: [csv, json]
    columns:
      - { key: from, unit: id, min: -1.0e12, max: 1.0e12 }
      - { key: to, unit: id, min: -1.0e12, max: 1.0e12 }
      - { key: weight, unit: '1', min: 0, max: 1.0e12 }
    rows: { min: 1, max: 4000 }
    bytes: 131072
    replaces: shape
    ignores: [n, maxWeight]
    url_bytes: 1800
    note: Each row is an edge from its from vertex to its to vertex, of length weight; list an edge both ways to make it two-way. Vertices are your distinct ids, numbered in ascending order, at most 400 of them; edges to ids past the first 400 are left out and the Input readout says how many. The search starts from your smallest id; tap a vertex to start from it. No weight may be negative, which the column refuses, so every settled distance is final. Your graph is laid out by a force layout from a circle in id order, the same picture wherever the link is opened.
claims:
  - id: one-relaxation-per-edge
    statement: >-
      An edge is relaxed only towards a vertex not yet settled, and on a connected undirected input
      every vertex settles once, so each edge is relaxed exactly once, from whichever end settles
      first: relaxations equal the Graph readout's edge count on the geometric input, with no
      tolerance.
    readout: Relaxations (improving)
    expect: { against: Graph, against_number: 2, tolerance: 0 }
  - id: one-relaxation-per-edge-on-the-grid
    statement: >-
      The grid is connected and undirected too: relaxations equal its edges, with no tolerance.
    readout: Relaxations (improving)
    expect: { against: Graph, against_number: 2, tolerance: 0 }
    setup:
      params: { shape: grid }
  - id: every-edge-scanned-twice-on-the-grid
    statement: >-
      Every settled vertex scans its whole edge list and an undirected edge lies in two lists: the
      default grid of 140 is 16 columns by 9 rows with 9 · 15 + 8 · 16 = 263 edges, so 526 edges
      examined, exactly.
    readout: Edges examined
    expect: { value: 526 }
    setup:
      params: { shape: grid }
  - id: every-vertex-settles
    statement: >-
      The geometric input is connected by construction, so every vertex is settled exactly once:
      the settled count equals the Graph readout's vertices, with no tolerance.
    readout: Settled
    expect: { against: Graph, tolerance: 0 }
  - id: farthest-is-bellman-ford
    statement: >-
      The farthest settled distance is 1906, the largest of the source's distances by the
      Bellman–Ford in algorithms/dijkstra/tests/dijkstra-readouts.test.ts (rounds over every arc, no priority queue),
      exactly: the lengths are integers.
    readout: Farthest settled
    expect: { value: 1906 }
  - id: farthest-is-bellman-ford-on-the-grid
    statement: >-
      On the grid, with random digits as weights, the farthest settled distance is Bellman–Ford's
      65, exactly.
    readout: Farthest settled
    expect: { value: 65 }
    setup:
      params: { shape: grid }
  - id: farthest-within-the-weight-bounds-on-the-grid
    statement: >-
      The source is a corner of the 16-by-9 grid and the weights are digits 1 to 9: the opposite
      corner is 8 + 15 = 23 edges away, each costing at least 1, and every vertex has a path of at
      most 23 edges, each costing at most 9. The farthest distance lies in [23, 207], hard bounds.
    readout: Farthest settled
    expect: { range: [23, 207] }
    setup:
      params: { shape: grid }
  - id: digraph-settles-the-reachable
    statement: >-
      On the digraph only the vertices a directed path leads to are ever queued: 138 of the 140,
      the set an explicit-stack depth-first search counts in the same test, exactly.
    readout: Settled
    expect: { value: 138 }
    setup:
      params: { shape: digraph }
  - id: unit-weights-farthest-is-hops-on-the-grid
    statement: >-
      At largest edge weight 1 every distance is a hop count and Dijkstra settles in
      breadth-first order: on the 16-by-9 grid the corner source's farthest vertex is the opposite
      corner, rows + cols − 2 = 23 hops away, exactly.
    readout: Farthest settled
    expect: { value: 23 }
    setup:
      params: { shape: grid, maxWeight: 1 }
  - id: unit-weights-farthest-is-hops-on-the-small-world
    statement: >-
      On the small-world graph at largest edge weight 1 the farthest settled distance is the
      source's hop eccentricity, 10, which a breadth-first search in the test counts, exactly.
    readout: Farthest settled
    expect: { value: 10 }
    setup:
      params: { shape: small-world, maxWeight: 1 }
  - id: farthest-is-bellman-ford-at-weight-99-on-the-grid
    statement: >-
      At largest edge weight 99 the Bellman–Ford in the test puts the grid's farthest vertex at
      617, and Dijkstra settles it at 617, exactly.
    readout: Farthest settled
    expect: { value: 617 }
    setup:
      params: { shape: grid, maxWeight: 99 }
---

Settle vertices in order of distance, relaxing the edges of each one settled.

Vertices are coloured by their tentative distance from the circled source; ringed ones are in the queue, filled ones settled. Thick edges are the current shortest-path tree, re-pointed whenever a relaxation improves a distance (the improving count in the readouts).

On the grid the weights are random digits, so the settled region is ragged where breadth-first search draws a clean diamond; on the geometric input the weights are lengths and it grows as a rough disc. Weights must not be negative, which is why the signed inputs are offered to Bellman–Ford and not here.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `edges` | json | [{"cost":13.0,"from":"A","to":"B"}, {"cost":2,"from":"A","to":"C"}, {"cost":8,"from":"A","to":"D"}, {"cost":3,"from":"C","to":"D"}, … 13 items] | at most 2000 items |
| `start` | string | "A" |  |
| `target` | string | "B" |  |

## Result of the reference request

| Field | Value |
|---|---|
| `cost` | 10.0 |
| `events` | [{"kind":"frontier","payload":{"cost":0.0,"op":"push","size":1,"vertex":"A"},"step":1}, {"kind":"visit","payload":{"cost":0.0,"size":0,"vertex":"A"},"step":2}, {"kind":"relaxation","payload":{"before":null,"cost":13.0,"from":"A","improved":true,"to":"B","via":13.0},"step":3}, {"kind":"frontier","payload":{"cost":13.0,"op":"push","size":1,"vertex":"B"},"step":4}, … 26 items] |
| `expansions` | 5 |
| `path` | ["A", "C", "D", "E", "B"] |
| `pushed` | 10 |
| `settled` | [{"cost":0.0,"vertex":"A"}, {"cost":2.0,"vertex":"C"}, {"cost":5.0,"vertex":"D"}, {"cost":6.0,"vertex":"E"}, {"cost":10.0,"vertex":"B"}] |
| `stale_skipped` | 1 |
| `start` | "A" |
| `status` | "found" |
| `target` | "B" |
| `vertices` | 7 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `cost`, `expansions`, `pushed`, `stale_skipped`, `start`, `status`, `target`, `vertices`
- a table of `events` (["kind", "step"])
- a list of `path`
- a table of `settled` (["cost", "vertex"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.dijkstra) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/dijkstra) |
| CLI | `echo '{"edges":[{"cost":13.0,"from":"A","to":"B"},{"cost":2,"from":"A","to":"C"},{"cost":8,"from":"A","to":"D"},{"cost":3,"from":"C","to":"D"},{"cost":9,"from":"C","to":"E"},{"cost":6,"from":"D","to":"B"},{"cost":1,"from":"D","to":"E"},{"cost":4,"from":"E","to":"B"},{"cost":5,"from":"E","to":"F"},{"cost":12,"from":"F","to":"B"},{"cost":11,"from":"B","to":"F"},{"cost":7,"from":"C","to":"A"},{"cost":10,"from":"G","to":"B"}],"start":"A","target":"B"}' \| just capabilities invoke algoglyph.dijkstra -` |
| Rhai | `dijkstra(#{ … })` or `invoke("algoglyph.dijkstra", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.dijkstra/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_dijkstra` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
