---
id: ccw-intersection
title: Orientation and segment intersection
taxonomy: geometry/primitives
status: live
engine: geometry
sources:
  - id: sedgewick-aic-1990
    ref: Geometric Algorithms
tags:
  - orientation
  - ccw
  - segments
complexity: "four orientation tests per pair, 2n(n − 1) for n segments"
related:
  - general-sweep
  - orthogonal-sweep
interaction: The Input menu picks long segments, short segments or a lattice where segments touch and overlap along a line, and the slider sets how many segments there are; the run steps through every pair, marking each meeting point it finds.
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
    - Read the orientation of three points from the sign of one cross product, positive for a left turn, negative for a right turn and zero when they are collinear.
    - Decide whether two segments cross from whether the endpoints of each lie strictly on opposite sides of the other's line, and when a test is zero, whether that endpoint lies within the other segment.
    - Explain why the test needs no slope and no division, so vertical and collinear segments need no special case.
bounds:
  model: orientation tests
  best: '2n(n − 1): four for each of the n(n − 1)/2 pairs of n segments, whatever the input'
  average: '2n(n − 1)'
  worst: '2n(n − 1)'
---

Whether three points turn left, and from that, whether two segments cross.

The orientation of three points is the sign of one cross product: positive for a left turn, negative for a right turn, zero when they are collinear. Two segments cross exactly when the endpoints of each lie strictly on opposite sides of the other's line; when one of these tests is zero, they touch exactly when that endpoint lies within the other segment. There is no slope and no division, so vertical and collinear segments need no special case.

This plate tests every pair, so the work is fixed by n alone; the sweeps of #/p/general-sweep and #/p/orthogonal-sweep find the same pairs while testing only segments that become neighbours. The Lattice input puts endpoints on a coarse grid, where segments share endpoints, touch and overlap along a line: on integer coordinates every test is exact.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `segments` | json | [[0, 0, 4, 4], [0, 4, 4, 0], [4, 4, 6, 2], [2, 2, 3, 3], [5, 5, 7, 7], [1, -1, 1, 5]] | at most 300 items |

## Result of the reference request

| Field | Value |
|---|---|
| `count` | 6 |
| `orientation_tests` | 60 |
| `pairs` | [[0, 1], [0, 2], [0, 3], [0, 5], [1, 3], [1, 5]] |
| `pairs_tested` | 15 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `count`, `pairs_tested`, `orientation_tests`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.ccw-intersection) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/ccw-intersection) |
| CLI | `echo '{"segments":[[0,0,4,4],[0,4,4,0],[4,4,6,2],[2,2,3,3],[5,5,7,7],[1,-1,1,5]]}' \| just capabilities invoke algoglyph.ccw-intersection -` |
| Rhai | `ccw_intersection(#{ … })` or `invoke("algoglyph.ccw-intersection", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.ccw-intersection/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_ccw-intersection` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
