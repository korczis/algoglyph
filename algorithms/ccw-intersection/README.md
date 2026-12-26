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
  misconceptions:
    - Two segments cross whenever the endpoints of one lie on opposite sides of the other's line; that only says the line is crossed, so the test must hold both ways.
    - A zero orientation means the segments touch; it only puts a point on the other's line, and the bounding box decides whether it lies on the segment.
    - The test needs slopes and rounding tolerances; on integers one cross product is exact and a vertical segment is no exception.
  exercises:
  - id: one-side-only
    prompt: Ask only whether the second segment's endpoints lie on opposite sides of the first one's line. Run it and find where the two segments of this request are, and why the line is crossed but the segment is not.
    input: { segments: [[0, 0, 1, 0], [5, -1, 5, 1]] }
    mutations:
    - { find: '(o1 * o2 < 0 && o3 * o4 < 0)', replace: '(o1 * o2 < 0)' }
    violates: [pairs-by-separation]
  - id: forget-the-box
    prompt: Accept a zero orientation without asking whether the endpoint lies in the segment's bounding box. Find the pair of the reference request that is now listed although the segments only share a line.
    input: { segments: [[0, 0, 4, 4], [0, 4, 4, 0], [4, 4, 6, 2], [2, 2, 3, 3], [5, 5, 7, 7], [1, -1, 1, 5]] }
    mutations:
    - { find: '(o1 == 0 && within(t[0], t[1], s))', replace: '(o1 == 0)' }
    violates: [pairs-by-separation]
  - id: check-lies
    prompt: The forgotten box again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.
    input: { segments: [[0, 0, 4, 4], [0, 4, 4, 0], [4, 4, 6, 2], [2, 2, 3, 3], [5, 5, 7, 7], [1, -1, 1, 5]] }
    mutations:
    - { find: '(o1 == 0 && within(t[0], t[1], s))', replace: '(o1 == 0)' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [pairs-by-separation]
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: segments-on-the-grid, statement: 'segments is a list of 2 to 300 segments [x1, y1, x2, y2] of integers at most 100 000 000 in size, each with two distinct endpoints; segments may repeat, touch and overlap.' }
  oracle: segments-by-separation
  properties:
  - pairs-by-separation
  - count-is-the-pairs-listed
  - tests-are-the-closed-form
  trace:
    path: pairs
    adapter: meeting-pairs
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: "Lean maturity: compiled property proofs for a model on integer points: the test of four orientations and a box says yes exactly when two segments with distinct ends share a point, in both directions (nothing reported that does not meet, nothing missed), and the six pairs of the reference request are the meeting ones. Not proved: that algorithm.rhai, the JavaScript oracle or the Rust kernel compute this test, or the counts; the Rhai is conformance-tested by the oracle, the reference cases and the broken variants."
    case_theorems:
      file: cases.lean
      namespace: CcwIntersection
      title: Segment intersection, the reference cases stated to Lean
      statement: 'hits {segments} = {pairs}'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: '(o1 == 0 && within(t[0], t[1], s))', replace: '(o1 == 0)' }
    editViolates: pairs-by-separation
    editLabel: the meeting pairs, judged by separation
    stepWord: Pair
    lieViolates: [pairs-by-separation]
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
