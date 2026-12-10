---
id: breadth-first-search
title: Breadth-first search
taxonomy: graphs/search
status: live
engine: graph
labs:
  - graph-search
sources:
  - id: sedgewick-aic
    ref: "Part 5: Graph Algorithms"
tags:
  - bfs
  - graph search
  - queue
complexity: "O(V + E)"
interaction: "Tap a vertex to start from it."
related:
  - depth-first-search
  - ego-network
  - dijkstra
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
    - Watch the vertices leave a FIFO queue in order of their distance in hops from the source, one level per round.
    - Read the BFS tree, in which each edge joins a vertex to one a hop nearer the source.
    - See the visited region on the grid grow as a diamond, because hop distance on a grid is the Manhattan distance.
    - Compare the levels of the small-world input, where a few rewired edges act as shortcuts, with its size.
  misconceptions:
    - Breadth-first search does not find the cheapest route when edges have weights; edge weights play no part, it counts hops.
algorithm:
  paradigm: search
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
    note: 'Each row is an edge from its from vertex to its to vertex; list an edge both ways to make it two-way. Vertices are your distinct ids, numbered from 0 in ascending order of id, at most 400 of them; edges to ids past the first 400 are left out and the Input readout says how many. The weight column is read but not used: breadth-first search counts edges, not lengths. The search starts from your smallest id; tap a vertex to start from it. Vertices the source cannot reach are left unvisited, and Reached counts the others. Your graph is laid out by a force layout from a circle in id order, the same picture wherever the link is opened.'
claims:
  - id: levels-on-the-grid
    statement: >-
      The default grid of 140 vertices is laid out 16 columns by 9 rows (16 = round(√(140 · 16/9)),
      9 = round(140/16)), 144 vertices, and the source is the corner, so a vertex's hop distance is
      its Manhattan distance from it: levels 0 to 8 + 15 = 23. A round ends at each level and once
      more when the queue empties, so Rounds is 23 + 1 = rows + cols − 1 = 24, exactly.
    readout: Rounds
    expect: { value: 24 }
  - id: farthest-on-the-grid
    statement: >-
      The farthest vertex is the opposite corner, (rows − 1) + (cols − 1) = 8 + 15 = 23 hops from
      the source, exactly.
    readout: Farthest
    expect: { value: 23 }
  - id: every-edge-scanned-twice-on-the-grid
    statement: >-
      Every vertex of the connected grid is dequeued once and scans its whole edge list, and an
      undirected edge lies in two lists, so the edges examined are 2m: the 16-by-9 grid has
      9 · 15 + 8 · 16 = 263 edges, so 526, exactly.
    readout: Edges examined
    expect: { value: 526 }
  - id: levels-on-the-largest-grid
    statement: >-
      At 400 vertices the grid is 27 columns (round(√(400 · 16/9)) = round(26.7)) by 15 rows
      (round(400/27)), 405 vertices, so Rounds is rows + cols − 1 = 41, exactly.
    readout: Rounds
    expect: { value: 41 }
    setup:
      params: { n: 400 }
  - id: every-edge-scanned-twice-on-the-largest-grid
    statement: >-
      The 27-by-15 grid has 15 · 26 + 14 · 27 = 768 edges, each examined from both ends: 1,536
      edges examined, exactly.
    readout: Edges examined
    expect: { value: 1536 }
    setup:
      params: { n: 400 }
  - id: levels-on-the-smallest-grid
    statement: >-
      At 8 vertices the grid is 4 columns (round(√(8 · 16/9)) = round(3.77)) by 2 rows, so Rounds is
      rows + cols − 1 = 5, exactly.
    readout: Rounds
    expect: { value: 5 }
    setup:
      params: { n: 8 }
  - id: every-vertex-dequeued
    statement: >-
      The geometric input is connected by construction (its nearest-neighbour pairs are joined
      until one component remains), so every vertex is dequeued exactly once: the dequeued count
      equals the Graph readout's vertices, with no tolerance.
    readout: Dequeued
    expect: { against: Graph, tolerance: 0 }
    setup:
      params: { shape: geometric }
  - id: small-world-levels
    statement: >-
      On the small-world ring of 140 vertices the rewired shortcuts bring the farthest vertex to 10
      hops from the source, the source's eccentricity counted by unit-weight Floyd–Warshall in
      algorithms/breadth-first-search/tests/breadth-first-search-readouts.test.ts (no queue), so Rounds is 10 + 1 = 11, exactly; a
      plain ring with steps of 1 and 2 would put its farthest vertex 70 / 2 = 35 hops away.
    readout: Rounds
    expect: { value: 11 }
    setup:
      params: { shape: small-world }
  - id: digraph-dequeues-the-reachable
    statement: >-
      On the digraph only what the source's out-edges lead to is dequeued: 138 of the 140 vertices,
      the reachable set counted by a depth-first search over the edge list in
      algorithms/breadth-first-search/tests/breadth-first-search-readouts.test.ts, exactly.
    readout: Dequeued
    expect: { value: 138 }
    setup:
      params: { shape: digraph }
  - id: digraph-scans-the-reachable-out-edges
    statement: >-
      Each reachable vertex scans its out-edges once, so the edges examined are the out-degrees of
      the 138 reachable vertices summed, 345 of the digraph's 352 edges, counted from the edge list
      in the same test, exactly.
    readout: Edges examined
    expect: { value: 345 }
    setup:
      params: { shape: digraph }
---

Visit vertices in order of distance, a queue holding the frontier.

Vertices are coloured by their distance in hops from the circled source; ringed vertices are still on the queue, the thick edges form the BFS tree (each joins a vertex to one a hop nearer), and the highlighted edges are the last ones examined. Edge weights play no part.

On the grid the visited region is a diamond, because hop distance on a grid is the Manhattan distance. On the small-world input a few rewired edges act as shortcuts, so the number of levels (the Rounds readout) stays small for the size of the ring. A directed input reaches only what the source’s out-edges lead to.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `goal` | point | [18, 6] | at most 65536 items |
| `grid.height` | integer | 13 | 1 to 64 |
| `grid.walls` | json | [[10, 0], [10, 1], [10, 3], [10, 4], … 12 items] | at most 4096 items |
| `grid.width` | integer | 21 | 1 to 64 |
| `start` | point | [2, 6] | at most 65536 items |

## Result of the reference request

| Field | Value |
|---|---|
| `cost` | 24 |
| `distances` | [[8, 7, 6, 7, … 21 items], [7, 6, 5, 6, … 21 items], [6, 5, 4, 5, … 21 items], [5, 4, 3, 4, … 21 items], … 13 items] |
| `path` | [[2, 6], [3, 6], [4, 6], [5, 6], … 25 items] |
| `processed` | 219 |
| `status` | "found" |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `cost`, `processed`, `status`
- a grid of `distances`
- a points of `path`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.breadth-first-search) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/breadth-first-search) |
| CLI | `echo '{"goal":[18,6],"grid":{"height":13,"walls":[[10,0],[10,1],[10,3],[10,4],[10,5],[10,6],[10,7],[10,8],[10,9],[10,10],[10,11],[10,12]],"width":21},"start":[2,6]}' \| just capabilities invoke algoglyph.breadth-first-search -` |
| Rhai | `breadth_first_search(#{ … })` or `invoke("algoglyph.breadth-first-search", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.breadth-first-search/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_breadth-first-search` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
