---
id: point-in-polygon
title: Point in polygon
taxonomy: geometry/primitives
status: live
engine: geometry
sources:
  - id: sedgewick-aic-1990
    ref: Geometric Algorithms
tags:
  - polygons
  - ray casting
  - inclusion
complexity: "O(m) per query for a polygon of m edges"
related:
  - ccw-intersection
  - simple-closed-path
interaction: The Input menu picks a star-shaped or a comb polygon, and the sliders set its number of vertices and how many query points are tested; each step casts one ray and shows its crossings, and the point turns to inside or outside by their parity.
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
    - Decide inclusion by the parity of the crossings of a horizontal ray from the point to the right; odd is inside.
    - Count an edge only when one end is strictly above the ray and the other on or below it, so a vertex on the ray is counted once, not twice.
    - Tell whether a crossing lies right of the point with a single orientation test.
bounds:
  model: edges examined
  worst: "O(m) per query for a polygon of m edges: every query examines all m"
---

Count how often a ray from the point crosses the boundary: odd is inside.

A horizontal ray runs from the query point to the right, and the point is inside when the ray crosses the boundary an odd number of times. An edge counts when one end is strictly above the ray and the other on or below it, so a vertex lying on the ray is counted once, not twice; whether the crossing is to the right of the point is a single orientation test.

The comb input has deep teeth, so a ray can cross the boundary many times; the step readout shows the count for the current point, and its parity is the answer.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `points` | json | [[1, 3], [4, 4], [7, 5], [4, 1], … 7 items] | at most 1000 items |
| `polygon` | json | [[0, 0], [8, 0], [8, 6], [6, 6], … 8 items] | at most 400 items |

## Result of the reference request

| Field | Value |
|---|---|
| `count_inside` | 3 |
| `crossings` | [3, 2, 1, 1, … 7 items] |
| `edges_examined` | 56 |
| `inside` | [true, false, true, true, … 7 items] |
| `orientation_tests` | 26 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `count_inside`, `edges_examined`, `orientation_tests`
- a chart of `crossings`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.point-in-polygon) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/point-in-polygon) |
| CLI | `echo '{"points":[[1,3],[4,4],[7,5],[4,1],[9,2],[-1,2],[4,2]],"polygon":[[0,0],[8,0],[8,6],[6,6],[6,2],[2,2],[2,6],[0,6]]}' \| just capabilities invoke algoglyph.point-in-polygon -` |
| Rhai | `point_in_polygon(#{ … })` or `invoke("algoglyph.point-in-polygon", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.point-in-polygon/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_point-in-polygon` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
