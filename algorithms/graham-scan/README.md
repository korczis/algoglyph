---
id: graham-scan
title: Graham scan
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
  - angular sort
  - stack
complexity: "O(n log n), dominated by the angular sort"
related:
  - simple-closed-path
interaction: The Input menu picks a uniform, clustered, circular, disk or lattice set, and the slider sets how many points; attach your own points as a table. After the angular sort each step pushes a point and pops the ones that make a right turn.
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
    - Sort the points by angle around the lowest point with orientation tests, one cross product ordering two points exactly on integer coordinates, nearer first along a common ray.
    - Keep a stack and pop the top while the last three points make a right turn or no turn at all, so the stack is a convex chain at every step.
    - Explain why the scan is linear, each point pushed once and popped at most once, so the angular sort sets the cost.
bounds:
  model: orientation tests, the angular sort's comparisons included
  worst: 'O(n log n), set by the angular sort; the scan itself pops n − h points and makes at most 2(n − 2) orientation tests, each point pushed once and popped at most once'
claims:
  - id: every-circle-point-a-corner
    statement: >-
      On a circle all of the default 160 points are hull vertices: the input keeps its points a
      strictly convex ring (every turn strictly left, by the exact test on its grid), so the scan
      pops none and the hull has exactly n vertices, an identity with no margin.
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

Sort by angle, then keep a stack and pop every point that makes a right turn: O(n log n).

The points are sorted by angle around the lowest point with orientation tests (one cross product orders two points, exactly, on integer coordinates), nearer first along a common ray. The scan then pushes each point and pops the top while the last three make a right turn or no turn at all, so the stack is a convex chain at every step.

Each point is pushed once and popped at most once, so the scan is linear and the sort sets the cost. The orientation count includes the sort's comparisons.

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
| `pops` | 8 |
| `scan_tests` | 18 |
| `vertices` | 5 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `vertices`, `pops`, `scan_tests`
- a points of `hull`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.graham-scan) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/graham-scan) |
| CLI | `echo '{"points":[[3,1],[0,0],[4,0],[8,0],[10,4],[8,4],[8,8],[4,8],[0,8],[0,4],[4,4],[2,6],[6,2]]}' \| just capabilities invoke algoglyph.graham-scan -` |
| Rhai | `graham_scan(#{ … })` or `invoke("algoglyph.graham-scan", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.graham-scan/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_graham-scan` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
