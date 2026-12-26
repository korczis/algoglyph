---
id: gift-wrapping
title: Gift wrapping
taxonomy: geometry/hulls
status: live
engine: geometry
labs:
  - hulls
sources:
  - id: sedgewick-aic-1990
    ref: Geometric Algorithms
tags:
  - convex hull
  - jarvis march
complexity: "O(nh) orientation tests for h hull vertices; O(n²) when every point is on the hull"
related:
  - graham-scan
  - quickhull
interaction: The Input menu picks a uniform, clustered, circular, disk or lattice set, and the slider sets how many points; attach your own points as a table. Each step scans every point for the smallest turn, and on a circle every point becomes a corner.
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
    - Walk around the set from the lowest point, each step keeping the candidate that has all the others on its left, with one orientation test per point and no angles or division.
    - Explain why, among candidates on one line, the farthest wins, so points in the middle of a hull edge are never taken as corners.
    - Relate the work to the hull, n − 2 orientation tests for every hull vertex, so quick on a uniform set and quadratic on a circle, where every point is a corner.
  misconceptions:
    - The march needs angles; one orientation test tells which of two candidates lies further right, exactly, with no angle and no division.
    - A point on the boundary is a corner; one in the middle of an edge lies on the hull but is no corner, and the farthest candidate on a line leaves it out.
    - It is slow because it is quadratic; the work is n − 2 orientation tests for each corner, so a set with few corners is wrapped faster than it could be sorted.
  exercises:
    - id: turn-the-other-way
      prompt: Keep the candidate with every point on its right instead of its left, then run it and read which properties the independent oracle names. What shape comes out?
      input: { points: [[0, 0], [2, 0], [4, 0], [4, 4], [0, 4]] }
      mutations:
        - { find: 'if o < 0 || (o == 0', replace: 'if o > 0 || (o == 0' }
      violates: [hull-by-monotone-chain, march-trace-replays]
    - id: nearest-on-the-line
      prompt: Prefer the nearest of the candidates on one line. Which corner is missed?
      input: { points: [[0, 0], [2, 0], [4, 0], [0, 4]] }
      mutations:
        - { find: 'dist2(pts[p], pts[r]) > dist2(pts[p], pts[q])', replace: 'dist2(pts[p], pts[r]) < dist2(pts[p], pts[q])' }
      violates: [hull-by-monotone-chain, march-trace-replays]
    - id: check-lies
      prompt: The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
      input: { points: [[0, 0], [2, 0], [4, 0], [4, 4], [0, 4]] }
      mutations:
        - { find: 'if o < 0 || (o == 0', replace: 'if o > 0 || (o == 0' }
        - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
      violates: [hull-by-monotone-chain, march-trace-replays]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: distinct-points-on-the-grid, statement: 'points holds 3 to 1,000 different points [x, y] with integers of at most 100,000,000 in size.' }
  oracle: gift-wrapping-reference
  properties:
  - hull-by-monotone-chain
  - march-cost-counted
  - march-trace-replays
  trace:
    path: steps
    adapter: hull-edges
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that the whole convex hull lies on the left of every edge the check accepts and that a corner never lies inside an edge, and states the hull of each reference case to Lean for its own march; that the march returns the hull on every input is not proved, and nothing proves that algorithm.rhai computes that model.
    case_theorems:
      file: cases.lean
      namespace: GiftWrapping
      title: Gift wrapping, the hulls of the reference cases stated to Lean
      statement: 'wrap (List.map pointOf {points}) = List.map pointOf {hull}'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'if o < 0 || (o == 0', replace: 'if o > 0 || (o == 0' }
    editViolates: hull-by-monotone-chain
    editLabel: the side of the candidate
    stepWord: Edge
    lieViolates: [hull-by-monotone-chain]
bounds:
  model: orientation tests
  best: 'h(n − 2) for h hull vertices: each step tests every point but its current vertex and its first candidate'
  average: 'h(n − 2); on a uniform set h is small'
  worst: 'n(n − 2), when every point is a corner (On a circle)'
claims:
  - id: every-circle-point-a-corner
    statement: >-
      On a circle every one of the default 160 points is a corner: the input keeps its points a
      strictly convex ring (every turn strictly left, by the exact test on its grid), so the march
      takes all n as hull vertices, an identity with no margin.
    readout: Hull vertices
    expect: { value: 160, tolerance: 0 }
    setup:
      params: { shape: circle }
data:
  - id: points
    title: Your points
    kind: table
    accepts: [csv, json]
    columns:
      - { key: x, unit: '1', min: -1.0e12, max: 1.0e12 }
      - { key: y, unit: '1', min: -1.0e12, max: 1.0e12 }
    rows: { min: 3, max: 2000 }
    bytes: 96000
    replaces: shape
    ignores: [n]
    url_bytes: 1800
    note: Your points are mapped by one scale into the plate's box and rounded to its integer grid, where every orientation test is exact; points that round to one position are merged, and the readout counts them.
---

Walk around the set, each step taking the point that makes the smallest turn: O(nh).

Starting from the lowest point, each step scans every point and keeps the candidate that has all the others on its left: one orientation test per point, no angles and no division. Among candidates on one line the farthest wins, so points in the middle of a hull edge are never taken as corners.

The work is n − 2 orientation tests for every hull vertex, one for each point but the current vertex and its first candidate. On a uniform set the hull is small and the march is quick; choose On a circle and every point is a corner, and the measured growth exponent of the chart climbs to 2.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `points` | json | [[3, 1], [0, 0], [4, 0], [8, 0], … 13 items] | at most 1000 items |

## Result of the reference request

| Field | Value |
|---|---|
| `hull` | [[0, 0], [8, 0], [10, 4], [8, 8], [0, 8]] |
| `indices` | [1, 3, 4, 6, 8] |
| `orientation_tests` | 55 |
| `steps` | [{"corner":1,"next":3,"x":0,"y":0}, {"corner":3,"next":4,"x":8,"y":0}, {"corner":4,"next":6,"x":10,"y":4}, {"corner":6,"next":8,"x":8,"y":8}, {"corner":8,"next":1,"x":0,"y":8}] |
| `vertices` | 5 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `vertices`, `orientation_tests`
- a points of `hull`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.gift-wrapping) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/gift-wrapping) |
| CLI | `echo '{"points":[[3,1],[0,0],[4,0],[8,0],[10,4],[8,4],[8,8],[4,8],[0,8],[0,4],[4,4],[2,6],[6,2]]}' \| just capabilities invoke algoglyph.gift-wrapping -` |
| Rhai | `gift_wrapping(#{ … })` or `invoke("algoglyph.gift-wrapping", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.gift-wrapping/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_gift-wrapping` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
