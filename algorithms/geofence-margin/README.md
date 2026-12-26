---
id: geofence-margin
title: Signed margin to a geofence
aliases:
  - geofencing
  - point in geofence
taxonomy: geometry/geodesy
status: live
engine: custom
mode: 2d
sources:
  - id: practice-geo
  - id: sedgewick-aic-1990
    ref: Geometric Algorithms
    purpose: algorithm-reference
tags:
  - geofence
  - haversine
  - point in polygon
  - distance to a segment
  - hysteresis
complexity: O(n) per position for a shape of n edges; O(1) for a circle
interaction: Choose the fence, its size and how many vertices it has; then widen the accuracy of a position and watch decided sides turn into unknown.
motivation: A phone that decides whether someone left an area must say so only when its own accuracy allows it.
schema: algoglyph.entry/v2
relations:
  - { type: uses, target: haversine-hhi, reason: The margin of a circle is its radius minus a haversine distance. }
  - { type: uses, target: point-in-polygon, reason: The sign of a polygon's margin is even-odd containment by a ray's crossings. }
pedagogy:
  difficulty: intermediate
  prerequisites:
  - point-in-polygon
  objectives:
  - Read one signed number, positive inside and negative outside, as the answer for a circle, a polygon with holes and a corridor.
  - Find the nearest point of a segment by projecting onto its line and clamping the projection to the two ends.
  - Decide a side only beyond a band of hysteresis plus accuracy, and answer unknown within it.
  misconceptions:
  - A position is always inside or outside; with an accuracy of 30 m a fix 20 m from the edge supports neither answer.
  - The distance to an edge is the distance to its line; past an end of the edge the line can be much nearer than the edge.
  - A hole needs a rule of its own; counting the crossings of every ring together already puts it outside.
  exercises:
  - id: line-for-segment
    prompt: Remove the clamp, so that each edge becomes its whole line, then run it and read which property the independent oracle names. The side is still right, the distance is not.
    input:
      shape: polygon
      geometry:
      - [[950000, 950000], [950000, 1050000], [1050000, 1050000], [1050000, 950000]]
      - [[990000, 990000], [990000, 1010000], [1010000, 1010000], [1010000, 990000]]
      size_m: 0
      point: [1005000, 1030000]
      hysteresis_m: 15
      accuracy_m: 10
    mutations:
    - { find: 't = if less(t, 0.0) { 0.0 } else if less(1.0, t) { 1.0 } else { t };', replace: '// no clamp' }
    violates: [geofence-margin-by-areas, geofence-margin-on-the-sphere]
  - id: hole-forgotten
    prompt: Count only the crossings of the outline, so that the hole no longer matters, and put the position into the hole. The nearest edge is still right and the sign is wrong.
    input:
      shape: polygon
      geometry:
      - [[950000, 950000], [950000, 1050000], [1050000, 1050000], [1050000, 950000]]
      - [[990000, 990000], [990000, 1010000], [1010000, 1010000], [1010000, 990000]]
      size_m: 0
      point: [1000000, 1000000]
      hysteresis_m: 15
      accuracy_m: 10
    mutations:
    - { find: 'if hit { crossings += 1; }', replace: 'if hit && e[0] == 0 { crossings += 1; }' }
    violates: [geofence-containment-by-winding, geofence-steps-replay]
  - id: accuracy-forgotten
    prompt: Leave the accuracy out of the band. A fix 20 m inside a circle, accurate to 10 m, with 15 m of hysteresis, is now called inside; which property refuses it?
    input:
      shape: circle
      geometry:
      - [[1000000, 1000000]]
      size_m: 100
      point: [1007195, 1000000]
      hysteresis_m: 15
      accuracy_m: 10
    mutations:
    - { find: 'let band = (input.hysteresis_m + input.accuracy_m).to_float();', replace: 'let band = input.hysteresis_m.to_float();' }
    violates: [geofence-side-follows-margin]
  - id: check-lies
    prompt: The same missing clamp with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input:
      shape: polygon
      geometry:
      - [[950000, 950000], [950000, 1050000], [1050000, 1050000], [1050000, 950000]]
      - [[990000, 990000], [990000, 1010000], [1010000, 1010000], [1010000, 990000]]
      size_m: 0
      point: [1005000, 1030000]
      hysteresis_m: 15
      accuracy_m: 10
    mutations:
    - { find: 't = if less(t, 0.0) { 0.0 } else if less(1.0, t) { 1.0 } else { t };', replace: '// no clamp' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [geofence-margin-by-areas]
bounds:
  model: edges examined
  worst: O(n) per position, every edge of every ring
  space: O(1) in the Rust kernel; the script keeps one step for each edge
claims:
  - id: no-band-no-doubt
    statement: >-
      With hysteresis and accuracy both 0 the band has no width, so every position that is not
      exactly on the boundary gets a side: 0 of the 80 positions stay undecided.
    readout: Not decided
    expect: { value: 0, tolerance: 0 }
    setup:
      params: { hysteresis: 0, accuracy: 0 }
algorithm:
  paradigm: incremental
  properties: { deterministic: true }
  limitations:
  - A shape that touches a pole or spans the antimeridian is refused; the planar frames do not hold there.
  - The planar frames are meant for shapes of geofence size; their error grows with the square of the extent.
  - The Earth is a sphere of the mean radius, up to about 0.5 % from the WGS 84 ellipsoid.
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: geofence-request-in-range, statement: 'The position is [latitude, longitude] within ±90° and ±180° in degrees times 10^7, and the three sizes are whole metres from 0 to 4294967295; size_m is 0 for a polygon.' }
  - { id: geofence-shape-in-domain, statement: 'A circle has one centre, a corridor one path of at least 2 distinct positions and a polygon rings of at least 3; no shape touches a pole or spans the antimeridian.' }
  oracle: geofence-margin-reference
  properties:
  - geofence-side-follows-margin
  - geofence-containment-by-winding
  - geofence-margin-by-areas
  - geofence-margin-on-the-sphere
  - geofence-steps-replay
  trace:
    path: steps
    adapter: geofence-edges
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for a model over exact rationals, that inside and outside exclude each other, that a larger accuracy error can only turn a side into unknown, that a decided side holds at the true position when the margin is 1-Lipschitz, that a circle's and a corridor's margin grow with their size, and that the clamped point is the nearest of its segment. Nothing proves that algorithm.rhai computes that model, and the polygon's Lipschitz bound is a hypothesis.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.GeofenceMargin
      title: Geofence margin, the side of each reference case stated to Lean
      statement: 'Answers ({margin_m}) {tolerance_m} {hysteresis_m} {accuracy_m} {side}'
      proof: 'answersAt_sound (by decide +kernel)'
  cases: cases.json
  walk:
    edit: { find: 't = if less(t, 0.0) { 0.0 } else if less(1.0, t) { 1.0 } else { t };', replace: '// no clamp' }
    editViolates: geofence-margin-by-areas
    editLabel: the distance to an edge
    stepWord: Edge
    lieViolates: [geofence-margin-by-areas]
---

How many metres a position is inside a circle, a polygon with holes or a corridor, or outside it, and which side that proves given the accuracy of the position.

A circle's margin is its radius minus the great-circle distance to its centre. A polygon's is the distance to its nearest edge, positive when a ray to the east crosses the rings an odd number of times, so a hole is outside with no rule of its own. A corridor's is its half width minus the distance to the nearest segment of its path.

A measured position is only known to within its accuracy. The side is therefore decided only beyond a band of the hysteresis plus the accuracy; within it the answer is unknown, and a program that watches a person can wait for a better fix instead of reporting an exit that may not have happened.

Distances to edges are taken in local planar frames, whose error grows with the square of the extent: the reference oracle measures the same margin on the sphere and holds the difference to a stated bound. Shapes that touch a pole or span the antimeridian are refused.

The plate runs the same steps on a plane where one unit is a metre: a line joins each position to the nearest point of the fence, and the circle around it is its accuracy.

The same algorithm is a Rust kernel without dependencies, `algoglyph_kernels::geo` (feature `geo`), written for Grand Finale, which signs its decisions. The script and the kernel give the same bits, and the package's test compares them.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `accuracy_m` | integer | 10 | 0 to 4294967295 |
| `geometry` | json | [[[950000, 950000], [950000, 1050000], [1050000, 1050000], [1050000, 950000]], [[990000, 990000], [990000, 1010000], [1010000, 1010000], [1010000, 990000]]] | at most 32 items |
| `hysteresis_m` | integer | 15 | 0 to 4294967295 |
| `point` | point | [1005000, 1030000] | at most 2 items |
| `shape` | string | "polygon" | one of ["circle", "polygon", "corridor"] |
| `size_m` | integer | 0 | 0 to 4294967295 |

## Result of the reference request

| Field | Value |
|---|---|
| `band_m` | 25.0 |
| `crossings` | 1 |
| `margin_m` | 222.38982174756745 |
| `nearest_m` | 222.38982174756745 |
| `side` | "inside" |
| `steps` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }, … 8 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `band_m`, `crossings`, `margin_m`, `nearest_m`, `side`
- a table of `steps` (["crosses", "distance_m", "edge", "nearest_m", "ring"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.geofence-margin) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/geofence-margin) |
| CLI | `echo '{"accuracy_m":10,"geometry":[[[950000,950000],[950000,1050000],[1050000,1050000],[1050000,950000]],[[990000,990000],[990000,1010000],[1010000,1010000],[1010000,990000]]],"hysteresis_m":15,"point":[1005000,1030000],"shape":"polygon","size_m":0}' \| just capabilities invoke algoglyph.geofence-margin -` |
| Rhai | `geofence_margin(#{ … })` or `invoke("algoglyph.geofence-margin", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.geofence-margin/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_geofence-margin` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
