---
id: euler-tour
title: Euler tour
taxonomy: graphs/connectivity
status: live
engine: graph
sources:
  - id: sedgewick-aic
    ref: "Part 5: Graph Algorithms"
  - id: hierholzer-wiener-1873
    purpose: history
tags:
  - euler
  - tours
  - stack
complexity: "O(V + E)"
interaction: "Tap a vertex to start from it."
related:
  - hamilton-path
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
    - Build a walk that uses every edge exactly once by splicing cycles, with a stack of the vertices walked.
    - Check the input's condition, a connected graph whose degrees are all even, which is exactly when a closed Euler tour exists. The midpoints are why the Graph readout can show more vertices than the control asks for.
    - Watch the walk get stuck only where its current cycle began, back up emitting vertices, and walk and splice in a new cycle wherever a vertex still has unused edges.
  prerequisites:
    - depth-first-search
  misconceptions:
    - A walk that gets stuck has not failed; with every degree even it can only get stuck where its current cycle began, and the edges it has not used are spliced in as further cycles as it backs up.
  exercises:
    - id: forget-the-used-mark
      prompt: Stop marking edges as used, then run it and read which properties the independent oracle names.
      input: { vertices: 3, start: 0, edges: [[0, 1], [1, 2], [2, 0]] }
      mutations:
        - { find: 'used[e] = true;', replace: 'used[e] = false;' }
      violates: [each-edge-of-the-piece-once, tour-trace-replays]
    - id: emit-in-list-order
      prompt: Sort the emitted edges instead of reversing them. Every edge is still there once; which properties refuse the tour?
      input: { vertices: 7, start: 0, edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 2], [4, 5], [5, 6], [6, 4]] }
      mutations:
        - { find: 'edges.reverse();', replace: 'edges.sort();' }
      violates: [trail-exactly-when-possible, tour-trace-replays]
    - id: check-lies
      prompt: The used mark forgotten again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
      input: { vertices: 3, start: 0, edges: [[0, 1], [1, 2], [2, 0]] }
      mutations:
        - { find: 'used[e] = true;', replace: 'used[e] = false;' }
        - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
      violates: [each-edge-of-the-piece-once, tour-trace-replays]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: tour-graph-with-a-start, statement: 'vertices is an integer from 1 to 200, start one of the vertices 0 to vertices - 1, and edges holds up to 2,000 undirected edges [from, to] between them, a third number in an edge being ignored.' }
  oracle: euler-reference
  properties:
  - each-edge-of-the-piece-once
  - trail-exactly-when-possible
  - tour-ends-described
  - degrees-and-scans-counted
  - tour-trace-replays
  trace:
    path: steps
    adapter: tour-events
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that the degrees of a graph add up to twice its edges and that the number of odd vertices is even, and states the number of odd vertices of each reference case to Lean; no theorem says that the walk closes or covers the start's piece, and nothing proves that algorithm.rhai computes that model.
    case_theorems:
      file: cases.lean
      namespace: EulerTour
      title: Euler tour, the odd vertices of the reference cases stated to Lean
      statement: 'total {vertices} (fun v => deg (pairs {edges}) v % 2) = {odd}'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'used[e] = true;', replace: 'used[e] = false;' }
    editViolates: each-edge-of-the-piece-once
    editLabel: the used mark
    stepWord: Step
    lieViolates: [each-edge-of-the-piece-once]
bounds:
  model: "edges examined: each vertex reads its edge list once, from a pointer that never moves back"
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
    rows: { min: 1, max: 2000 }
    bytes: 131072
    replaces: shape
    ignores: [n]
    url_bytes: 1800
    note: 'Each row is an edge between its from and to vertices, either way round; a row listed twice is two parallel edges. Each edge is walked once. Vertices are your distinct ids, numbered from 0 in ascending order of id, at most 200 of them; edges to ids past the first 200 are left out and the Input readout says how many. The weight column is read but not used: this algorithm looks only at which vertices are joined. The walk starts from your smallest id; tap a vertex to start from it. A closed tour needs every degree even, which your table may not have: the Odd degrees readout then says how many vertices are odd, and whether the walk is still one trail (an Euler path, possible only with exactly two odd vertices and a start at one of them). The Tour readout says how many of your edges the walk reached; edges the source cannot reach are left unwalked. Your graph is laid out by a force layout from a circle in id order, the same picture wherever the link is opened.'
claims:
  - id: every-edge-in-the-tour
    statement: >-
      The input is connected and every degree is even at both seeds listed (breadth-first search
      and a degree count in algorithms/euler-tour/tests/euler-tour-claims.test.ts), so a closed Euler tour exists and the
      splicing emits every edge once: the Tour's first number, the edges emitted, minus its
      second, the graph's edges, is 0, with no tolerance.
    readout: Tour
    expect: { against: Tour, against_number: 2, tolerance: 0 }
    setup:
      seeds: [4242, 7]
  - id: every-edge-in-the-tour-at-200
    statement: >-
      At 200 vertices asked the input is still connected with even degrees at both seeds listed,
      and the tour still emits every edge, with no tolerance.
    readout: Tour
    expect: { against: Tour, against_number: 2, tolerance: 0 }
    setup:
      params: { n: 200 }
      seeds: [4242, 7]
  - id: every-edge-in-the-tour-at-6
    statement: >-
      At 6 vertices asked, the smallest input, the tour emits every edge at both seeds listed, with
      no tolerance.
    readout: Tour
    expect: { against: Tour, against_number: 2, tolerance: 0 }
    setup:
      params: { n: 6 }
      seeds: [4242, 7]
  - id: every-vertex-exhausted
    statement: >-
      The input is connected, so the walk reaches every vertex and leaves none with an unused edge:
      Exhausted reads n of n at both seeds listed, its first number minus its second 0, with no
      tolerance.
    readout: Exhausted
    expect: { against: Exhausted, against_number: 2, tolerance: 0 }
    setup:
      seeds: [4242, 7]
  - id: every-edge-scanned-twice
    statement: >-
      Each vertex reads its edge list once, from a pointer that never moves back, and an undirected
      edge lies in two lists: the default input's 77 edges, counted in the test, give 154 edges
      examined, exactly.
    readout: Edges examined
    expect: { value: 154 }
  - id: every-edge-scanned-twice-at-200
    statement: >-
      At 200 vertices asked the input has 305 edges, so 610 edges examined, exactly.
    readout: Edges examined
    expect: { value: 610 }
    setup:
      params: { n: 200 }
---

A walk that uses every edge exactly once, built by splicing cycles.

The input is a connected graph whose degrees are all even (the odd vertices of a nearest-neighbour graph are paired by an extra edge, or through a new midpoint vertex when they are already neighbours), which is exactly when a closed Euler tour exists. The midpoints are why the Graph readout can show more vertices than the control asks for.

Thick edges in the tree colour have been walked but not yet emitted; edges in the foreground colour are in the tour. The walk can only get stuck where its current cycle began; it then backs up, emitting vertices, and wherever a vertex still has unused edges a new cycle is walked and spliced in.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `edges` | json | [[0, 1], [1, 2], [2, 0], [2, 3], … 9 items] | at most 2000 items |
| `start` | integer | 0 | 0 to 199 |
| `vertices` | integer | 7 | 1 to 200 |

## Result of the reference request

| Field | Value |
|---|---|
| `closed` | true |
| `covers` | true |
| `edges` | [0, 1, 3, 4, … 9 items] |
| `odd` | 0 |
| `scans` | 18 |
| `steps` | [{"depth":2,"edge":0,"event":"walk","vertex":1}, {"depth":3,"edge":1,"event":"walk","vertex":2}, {"depth":4,"edge":2,"event":"walk","vertex":0}, {"depth":3,"edge":2,"event":"emit","vertex":0}, … 19 items] |
| `tour` | [0, 1, 2, 3, … 10 items] |
| `trail` | true |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `closed`, `covers`, `odd`, `scans`, `trail`
- a chart of `edges`
- a table of `steps` (["depth", "edge", "event", "vertex"])
- a chart of `tour`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.euler-tour) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/euler-tour) |
| CLI | `echo '{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,2],[4,5],[5,6],[6,4]],"start":0,"vertices":7}' \| just capabilities invoke algoglyph.euler-tour -` |
| Rhai | `euler_tour(#{ … })` or `invoke("algoglyph.euler-tour", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.euler-tour/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_euler-tour` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
