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
    - Relate the work to the hull, n − 2 orientation tests for every hull vertex, so quick on a uniform set and quadratic On a circle, where every point is a corner.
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
