---
id: fibonacci-sphere
title: Fibonacci sphere layout
taxonomy: graphs/layout
status: live
engine: graph
sources:
  - id: gonzalez-2010-fibonacci-lattice
    purpose: algorithm-reference
  - id: practice-investigation
tags:
  - sphere
  - golden angle
  - 3D
motivation: Link analysis in investigations and due diligence leans on it.
complexity: "O(V + E) to place the vertices; the random-assignment baseline adds O(V²), one chord for every pair of points"
interaction: "Tap a vertex to start the placement from it."
related:
  - force-atlas2
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
    - Spread points evenly on a sphere by the golden angle, a stable home for a 3D graph.
    - Hand the points to the vertices in breadth-first order from the start, and say why neighbours then tend to sit on nearby turns of the spiral.
    - Compare the mean distance along the edges with the mean over every pair of the n points, which is what a random order would give on average.
  prerequisites:
    - breadth-first-search
  misconceptions:
    - That 4/3, the mean distance between two random points of the sphere, is the baseline at every size; for n points the baseline is the mean over their pairs, which is well above 4/3 for a handful of points and tends to it only as n grows.
  exercises:
  - id: rational-turn
    prompt: Turn by exactly three eighths of a turn instead of the golden angle, which is less than three degrees more. Run it and find why the points line up on eight meridians.
    input: { vertices: 40, start: 0, edges: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4]] }
    mutations:
    - { find: 'fn golden() { 3_359_808_566_278 }', replace: 'fn golden() { 3_298_534_883_328 }' }
    - { find: 'fn golden_rest() { -0.3276471860936106 }', replace: 'fn golden_rest() { 0.0 }' }
    violates: [points-on-the-lattice, evenly-spread, chords-are-the-means]
  - id: pole-to-pole
    prompt: Put the first point on the north pole and the last on the south pole, with equal steps between. Run it and find which caps now hold too many points.
    input: { vertices: 8, start: 0, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7]] }
    mutations:
    - { find: 'let r = ((2 * i + 1) * (2 * n - 2 * i - 1)).to_float().sqrt() / n.to_float();', replace: 'let r = (4 * i * (n - 1 - i)).to_float().sqrt() / (n - 1).to_float();' }
    - { find: '(n - 1 - 2 * i).to_float() / n.to_float()', replace: '(n - 1 - 2 * i).to_float() / (n - 1).to_float()' }
    violates: [points-on-the-lattice, evenly-spread, chords-are-the-means]
  - id: one-way-edges
    prompt: Follow every edge only from its first vertex to its second. Run it and find the vertices that now start a search of their own.
    input: { vertices: 5, start: 2, edges: [[0, 1], [1, 2], [2, 3], [3, 4]] }
    mutations:
    - { find: 'beside[e[1]].push(e[0]);', replace: '' }
    violates: [placed-breadth-first, chords-are-the-means, counts-are-the-lists]
  - id: check-lies
    prompt: Three eighths of a turn again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.
    input: { vertices: 40, start: 0, edges: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4]] }
    mutations:
    - { find: 'fn golden() { 3_359_808_566_278 }', replace: 'fn golden() { 3_298_534_883_328 }' }
    - { find: 'fn golden_rest() { -0.3276471860936106 }', replace: 'fn golden_rest() { 0.0 }' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [points-on-the-lattice, evenly-spread, chords-are-the-means]
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: graph-for-the-sphere, statement: 'vertices is an integer from 2 to 400, start is one of the vertices 0 to n − 1, and edges is a list of 1 to 4000 pairs [from, to] of vertices; an edge may be given twice, some but not all may be loops, and the graph may be in pieces.' }
  oracle: sphere-in-160-bits
  properties:
  - placed-breadth-first
  - points-on-the-lattice
  - evenly-spread
  - chords-are-the-means
  - counts-are-the-lists
  trace:
    path: placed
    adapter: sphere-places
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: "Lean maturity: compiled property proofs for a model in whole numbers. Each point has the middle height of its band and a cap holds its share of the points, give or take a half; no whole number of turns is within 1/(3k) of k golden turns, so no two points share a meridian; the script's constants are the golden angle to within 2^−97 of a turn, and taking out the quarter turns in whole numbers is exact; the search with its queue gives exactly the breadth-first order that a rule without a queue describes, with every tie, new start and vertex met from, places every vertex once and examines every edge twice, a loop once. Not proved: that algorithm.rhai or the oracle computes this model, Archimedes' theorem, the series and rounding of cosine and sine, the distances, or the mean over all orders; the error and the spread are measured for every size from 2 to 400."
    case_theorems:
      file: cases.lean
      namespace: FibonacciSphere
      title: Fibonacci sphere layout, the reference cases stated to Lean
      statement: '(order {vertices} {start} {edges}, searches {vertices} {start} {edges}, examined {vertices} {start} {edges}) = ({order}, {searches}, {edges_examined})'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'beside[e[1]].push(e[0]);', replace: '' }
    editViolates: placed-breadth-first
    editLabel: the order in which the vertices take their points
    stepWord: Place
    lieViolates: [points-on-the-lattice]
bounds:
  model: "vertex placements and edges examined: every vertex is queued once, placed when it leaves the queue, and scans its whole edge list then"
  best: "n placements and 2m edges examined, one less for each loop, on every input, connected or not: a new search starts from the smallest vertex not yet placed"
  worst: "n placements and 2m edges examined, one less for each loop, on every input"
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
    note: 'Each row is an edge between its from and to vertices, either way round; a row listed twice is two parallel edges. Vertices are your distinct ids, numbered from 0 in ascending order of id, at most 400 of them; edges to ids past the first 400 are left out and the Input readout says how many. The weight column is read but not used: only the order of a breadth-first search places a vertex. The search starts at your smallest id (tap a vertex to start from it) and takes each vertex''s edges in the order of your rows; a row from an id to itself is left out of the mean edge chord; a vertex it cannot reach starts a new search, in id order. The plate then moves every vertex onto the sphere.'
claims:
  - id: every-vertex-placed-once
    statement: >-
      Every vertex is queued once and placed once, when it leaves the queue, and a new
      breadth-first search starts from every vertex the earlier ones did not reach: the vertex
      moves equal the Graph readout's vertex count, with no tolerance, at both seeds.
    readout: Vertex moves
    expect: { against: Graph, tolerance: 0 }
    setup:
      seeds: [4242, 7]
  - id: every-vertex-placed-once-on-the-communities
    statement: >-
      On the three-communities input every vertex is placed once as well: vertex moves equal the
      vertex count, with no tolerance, at both seeds.
    readout: Vertex moves
    expect: { against: Graph, tolerance: 0 }
    setup:
      params: { shape: communities }
      seeds: [4242, 7]
  - id: every-edge-examined-twice
    statement: >-
      A placed vertex scans its whole edge list and an undirected edge lies in two lists, so the
      edges examined are 2m: the default small world of 160 vertices has 320 edges at both seeds
      (each vertex joined to two ring neighbours ahead of it, some rewired), so 640, exactly, the
      sum of the edge lists' lengths that algorithms/fibonacci-sphere/tests/fibonacci-sphere-claims.test.ts counts.
    readout: Edges examined
    expect: { value: 640 }
    setup:
      seeds: [4242, 7]
  - id: every-edge-examined-twice-on-the-grid
    statement: >-
      The grid of 160 is 17 columns by 9 rows, 153 vertices with 9 · 16 + 8 · 17 = 280 edges, so
      560 edges examined, exactly.
    readout: Edges examined
    expect: { value: 560 }
    setup:
      params: { shape: grid }
  - id: random-assignment-baseline
    statement: >-
      A uniformly random assignment of the vertices to the points sends each edge to a uniformly
      random pair of distinct points, so its expected edge chord is the mean chord over the
      lattice's pairs: 1.341 for the 160 points, which algorithms/fibonacci-sphere/tests/fibonacci-sphere-claims.test.ts
      computes from the lattice's formula, exactly at three decimals, whatever the graph, so at
      both seeds.
    readout: Mean chord of a random assignment
    expect: { value: 1.341 }
    setup:
      seeds: [4242, 7]
  - id: random-assignment-baseline-on-8-points
    statement: >-
      On 8 points the lattice's mean pairwise chord is 1.479, well above 4/3 ≈ 1.333, exactly at
      three decimals.
    readout: Mean chord of a random assignment
    expect: { value: 1.479 }
    setup:
      params: { n: 8 }
  - id: random-assignment-baseline-on-4-points
    statement: >-
      On the smallest lattice, 4 points, the mean pairwise chord is 1.616, exactly at three
      decimals.
    readout: Mean chord of a random assignment
    expect: { value: 1.616 }
    setup:
      params: { n: 4 }
  - id: mean-edge-chord
    statement: >-
      The breadth-first order from the source, computed in algorithms/fibonacci-sphere/tests/fibonacci-sphere-claims.test.ts
      with the lattice from its formula, puts the default small world's edges at a mean chord of
      1.156, exactly at three decimals, against 1.341 for a random assignment.
    readout: Mean edge chord
    expect: { value: 1.156 }
  - id: mean-edge-chord-at-seed-7
    statement: >-
      On the small world seed 7 draws the same computation gives a mean edge chord of 1.124,
      exactly at three decimals.
    readout: Mean edge chord
    expect: { value: 1.124 }
    setup:
      seed: 7
  - id: mean-edge-chord-on-8-points
    statement: >-
      On a small world of 8 vertices the same computation gives a mean edge chord of 1.423: above
      4/3, yet below the 1.479 a random assignment to these 8 points would give, so 4/3 is the
      wrong baseline here, exactly at three decimals.
    readout: Mean edge chord
    expect: { value: 1.423 }
    setup:
      params: { n: 8 }
---

Points spread evenly on a sphere by the golden angle, a stable home for a 3D graph.

The sphere turns slowly; nearer vertices are drawn larger and edges fainter towards the back. Vertices take the points in breadth-first order from the circled source, so neighbours tend to sit on nearby turns of the spiral.

The readouts compare the mean chord length of the edges with the mean chord over every pair of the n points, which is what the edges would measure on average if the vertices took the points in a random order. That baseline tends to 4/3, the mean distance between two random points on the unit sphere, only as n grows; on a handful of points it is well above 4/3, so an edge chord above 4/3 can still beat a random assignment.

Every coordinate has the same digits on every machine. The angle is reduced in whole numbers and its cosine and sine are summed from their series; the platform's own functions may differ from machine to machine in the last digit. The usual formula, the cosine of i times a rounded golden angle, was measured to be off by up to 1.5e-13 among 400 points, because the rounding of the angle is multiplied by i. Here a coordinate is within 5e-16 for every size from 2 to 400, measured against 160-bit integers.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `edges` | json | [[0, 1], [1, 2], [2, 3], [3, 0], … 13 items] | at most 4000 items |
| `start` | integer | 0 | 0 to 399 |
| `vertices` | integer | 12 | 2 to 400 |

## Result of the reference request

| Field | Value |
|---|---|
| `edges_examined` | 26 |
| `mean_edge_chord` | 1.1740365889594297 |
| `mean_pair_chord` | 1.4316507404367793 |
| `placed` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }, … 12 items] |
| `searches` | 2 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `edges_examined`, `mean_edge_chord`, `mean_pair_chord`, `searches`
- a table of `placed` (["from", "vertex", "x", "y", "z"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.fibonacci-sphere) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/fibonacci-sphere) |
| CLI | `echo '{"edges":[[0,1],[1,2],[2,3],[3,0],[0,4],[4,5],[5,6],[6,4],[2,7],[7,8],[9,10],[10,11],[11,9]],"start":0,"vertices":12}' \| just capabilities invoke algoglyph.fibonacci-sphere -` |
| Rhai | `fibonacci_sphere(#{ … })` or `invoke("algoglyph.fibonacci-sphere", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.fibonacci-sphere/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_fibonacci-sphere` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
