---
id: plucker-coordinates
title: Plücker line coordinates
taxonomy: geometry/primitives
status: live
engine: geometry
sources:
  - id: shoemake-1998-plucker
    purpose: algorithm-reference
tags:
  - lines
  - 3D
  - orientation
motivation: "Visibility and ray tests in graphics ask which side of an edge a line passes, and robot arms and cameras describe their axes and rays as lines."
complexity: "O(n) to reduce n lines to six numbers each, then one sum of six products for each of the n(n − 1)/2 pairs"
interaction: "The Input menu picks random lines or a lattice on which lines meet, run parallel and repeat, and the slider sets how many lines there are; the run steps through every pair and shows the second line as seen along the first."
related:
  - ccw-intersection
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
    - Write a line in space as six numbers, the direction from its first point to its second and the moment, and say why the moment is the same at every point of the line.
    - Read from the sign of one sum of six products on which side a second line passes the first, and connect that number with the volume of the tetrahedron of the four points.
    - Tell apart the three ways the sum can be zero, lines that meet, parallel lines and one line given twice, from the same six numbers.
  misconceptions:
    - Two lines in space usually meet somewhere; in space they usually pass each other, and meeting is the special case in which the side product is exactly zero.
    - A side product of zero means that the lines meet; it means that they share a plane, and parallel lines do so without a common point.
    - The six numbers belong to the two points; other points of the same line multiply all six by one factor, and with it the side product, so the sign stays unless the direction is turned around.
  exercises:
  - id: half-the-product
    prompt: Multiply only the direction of the first line by the moment of the second and leave the other half out. Run it and find why the answer now depends on where the origin is.
    input: { lines: [[1, 0, 0, 1, 1, 0], [0, 0, 0, 0, 0, 1]] }
    mutations:
    - { find: ' + q[0] * p[3] + q[1] * p[4] + q[2] * p[5]', replace: '' }
    violates: [sides-are-volumes, relations-by-rank, counts-are-the-closed-form]
  - id: zero-means-meet
    prompt: Say that two lines meet whenever the side product is zero, without looking at the directions. Run it and find the pairs that share a plane and do not meet in one point.
    input: { lines: [[0, 0, 0, 0, 0, 1], [3, 1, 0, 3, 1, 7], [0, 0, 9, 0, 0, 2]] }
    mutations:
    - { find: 'relation = if one { "same" } else { "parallel" };', replace: 'relation = "meet";' }
    violates: [relations-by-rank]
  - id: turned-moment
    prompt: Take the moment as b × a instead of a × b. Every side changes its sign; read which properties notice, and which numbers stay as they were.
    input: { lines: [[0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 1, 0]] }
    mutations:
    - { find: 'l[1] * l[5] - l[2] * l[4], l[2] * l[3] - l[0] * l[5], l[0] * l[4] - l[1] * l[3],', replace: 'l[2] * l[4] - l[1] * l[5], l[0] * l[5] - l[2] * l[3], l[1] * l[3] - l[0] * l[4],' }
    violates: [coordinates-hold-both-points, sides-are-volumes, relations-by-rank]
  - id: check-lies
    prompt: The moment taken as b × a again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.
    input: { lines: [[0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 1, 0], [3, 1, 0, 3, 1, 7]] }
    mutations:
    - { find: 'l[1] * l[5] - l[2] * l[4], l[2] * l[3] - l[0] * l[5], l[0] * l[4] - l[1] * l[3],', replace: 'l[2] * l[4] - l[1] * l[5], l[0] * l[5] - l[2] * l[3], l[1] * l[3] - l[0] * l[4],' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [coordinates-hold-both-points, sides-are-volumes, relations-by-rank]
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: lines-on-the-grid, statement: 'lines is a list of 2 to 60 lines [x1, y1, z1, x2, y2, z2] of integers at most 50 000 in size, each through two distinct points; lines may meet, be parallel and repeat.' }
  oracle: lines-by-elimination
  properties:
  - coordinates-hold-both-points
  - sides-are-volumes
  - relations-by-rank
  - counts-are-the-closed-form
  trace:
    path: pairs
    adapter: line-pairs
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: "Lean maturity: compiled property proofs for a model on integer points. The side product is six times the signed volume of the four points, its sign does not depend on which points give the directed line, it is zero exactly when one plane holds both lines, each of the five answers is given exactly when it is true, lines that meet do so in one point only, and with coordinates of at most 50 000 no product or sum reaches 2^53. Not proved: that algorithm.rhai or the oracle computes this model, or the counts; the Rhai is conformance-tested by the oracle, the reference cases and the broken variants."
    case_theorems:
      file: cases.lean
      namespace: PluckerCoordinates
      title: Plücker line coordinates, the reference cases stated to Lean
      statement: '(sides {lines}, relations {lines}) = ({sides}, {relations})'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'relation = if one { "same" } else { "parallel" };', replace: 'relation = "meet";' }
    editViolates: relations-by-rank
    editLabel: how the lines lie, judged by the rank of their points
    stepWord: Pair
    lieViolates: [relations-by-rank]
bounds:
  model: side products
  best: 'n(n − 1)/2, one for each pair of n lines, whatever the input'
  average: 'n(n − 1)/2'
  worst: 'n(n − 1)/2'
experiments:
  - id: lattice
    title: Lines on a lattice
    params: { shape: lattice-lines, n: 20 }
    observe: About a quarter of the pairs share a plane. Most of those meet, some run parallel, and now and then a line comes twice.
  - id: crowd
    title: Sixty random lines
    params: { shape: skew-lines, n: 60 }
    observe: The pairs split about evenly between the two sides, and two random lines hardly ever share a plane.
claims:
  - id: one-side-product-a-pair
    statement: >-
      Every pair of lines is compared by one side product, so 8 lines take 8 · 7/2 = 28, exactly,
      at both seeds.
    readout: Side products
    expect: { value: 28 }
    setup:
      seeds: [4242, 7]
  - id: multiplications-when-every-pair-passes
    statement: >-
      Lines of which no two share a plane cost 6 multiplications each for the moment and 6 a pair for the side
      product: 6 · 8 + 6 · 28 = 216 for 8 lines, exactly, at both seeds, where no two of the
      lines share a plane.
    readout: Multiplications
    expect: { value: 216 }
    setup:
      seeds: [4242, 7]
  - id: every-pair-passes-at-these-seeds
    statement: >-
      Among 60 lines through random points of the cube no two share a plane at either seed: all
      60 · 59/2 = 1,770 pairs pass, exactly, as the determinants in
      algorithms/plucker-coordinates/tests/plucker-coordinates-package.test.ts count them.
    readout: Passing pairs
    expect: { value: 1770 }
    setup:
      params: { n: 60 }
      seeds: [4242, 7]
---

Six numbers for a 3D line whose side product tells how two lines pass each other, without computing any intersection.

A line through a and b is written as its direction b − a and its moment a × b. The moment is the same at every point of the line, so the six numbers describe the line and not the two points. The side product of two lines is the direction of each times the moment of the other: one sum of six products. Its sign says on which side the second line passes, counterclockwise or clockwise around the first, seen with the first pointing at the viewer. Its size is six times the volume of the tetrahedron of the four points.

It is zero exactly when the lines share a plane. Then the same six numbers tell the three cases apart: lines whose directions are not proportional meet in one point, lines with proportional directions are parallel, and when all six numbers are proportional the two are one line. On integer coordinates every one of these answers is exact.

The plate shows the scene on the left and, on the right, what an eye sees that the first line points at. The first line is then a dot, and the second goes around it the way the sign says, through it when the lines meet, or is a ring when it is parallel. The Lattice input makes the three special cases common; among random lines they are rare.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `lines` | json | [[0, 0, -5, 0, 0, 5], [2, -3, 0, 2, 3, 1], [-2, -3, 1, -2, 3, 0], [-4, 0, 0, 4, 0, 0], [3, 1, 0, 3, 1, 7], [0, 0, 9, 0, 0, 2]] | at most 60 items |

## Result of the reference request

| Field | Value |
|---|---|
| `coordinates` | [[0, 0, 10, 0, 0, 0], [0, 6, 1, -3, -2, 12], [0, 6, -1, -3, -2, -12], [8, 0, 0, 0, 0, 0], [0, 0, 7, 7, -21, 0], [0, 0, -7, 0, 0, 0]] |
| `coplanar` | 5 |
| `multiplications` | 174 |
| `pairs` | [{"i":0,"j":1,"relation":"counterclockwise","side":120}, {"i":0,"j":2,"relation":"clockwise","side":-120}, {"i":0,"j":3,"relation":"meet","side":0}, {"i":0,"j":4,"relation":"parallel","side":0}, … 15 items] |
| `passing` | 10 |
| `side_products` | 15 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `coplanar`, `multiplications`, `passing`, `side_products`
- a grid of `coordinates`
- a table of `pairs` (["i", "j", "relation", "side"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.plucker-coordinates) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/plucker-coordinates) |
| CLI | `echo '{"lines":[[0,0,-5,0,0,5],[2,-3,0,2,3,1],[-2,-3,1,-2,3,0],[-4,0,0,4,0,0],[3,1,0,3,1,7],[0,0,9,0,0,2]]}' \| just capabilities invoke algoglyph.plucker-coordinates -` |
| Rhai | `plucker_coordinates(#{ … })` or `invoke("algoglyph.plucker-coordinates", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.plucker-coordinates/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_plucker-coordinates` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
