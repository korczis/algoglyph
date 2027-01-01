---
id: ray-casting-bvh
title: Ray casting with a bounding volume hierarchy
taxonomy: rendering/ray-casting
status: live
engine: custom
schema: algoglyph.entry/v2
tags:
  - ray casting
  - ray tracing
  - bounding volume hierarchy
  - surface area heuristic
  - acceleration structure
  - 3D
complexity: O(N) triangle tests a ray without a hierarchy; about O(log N) with a good one
interaction: Drag to orbit the camera; the pose is in the link.
sources:
  - { id: appel-1968-shading, purpose: history }
  - { id: moller-trumbore-1997, purpose: algorithm-reference }
  - { id: macdonald-booth-1990-sah, purpose: algorithm-reference }
  - { id: wald-2007-bvh, purpose: implementation }
  - { id: pharr-pbrt-4, ref: 'Chapter 7: Primitives and Intersection Acceleration', purpose: further-reading }
relations:
  - { type: compares_with, target: kd-tree, reason: "Both cut space to skip work: a k-d tree splits space into cells, a bounding volume hierarchy groups the objects and lets their boxes overlap." }
pedagogy:
  difficulty: intermediate
  objectives:
    - Count the triangle tests one ray costs with no hierarchy (every triangle, N of them) and with one (a few dozen boxes and a handful of triangles).
    - Read the heat map as the price of each pixel, and see where it is paid, along silhouettes and grazing rays.
    - Compare the surface area heuristic with the object median on the same model, by the tests per ray each build leaves.
    - See why a soup of overlapping triangles is the hierarchy's hard case, its boxes overlapping too.
  misconceptions:
    - "A hierarchy does not make every ray cheap: a ray that grazes many boxes still opens them, which the heat map shows along every silhouette."
    - "A shadow ray need not find the nearest blocker: any one will do, so it stops at the first triangle it hits and costs less than the primary ray."
  exercises:
    - id: prune-by-the-far-side
      prompt: Skip a box when the hit so far lies before the place where the ray leaves it, not where it enters it. The tree still holds every triangle and many times stay right; find the ray whose nearest hit was thrown away.
      input: { triangles: [[3, 3, 6, 9, 3, 9, 3, 9, 6], [0, 0, 6, 6, 0, 6, 0, 6, 6], [3, 3, 15, 9, 3, 21, 3, 9, 18], [9, 0, 12, 15, 0, 15, 9, 6, 18], [6, 0, 12, 12, 0, 12, 6, 6, 15], [6, 0, 12, 12, 0, 15, 6, 6, 12]], rays: [[1, 1, -3, 0, 0, 1], [7, 4, 20, 0, 0, -2], [2, 2, 8, 1, 0, 1]], split: median, leaf: 1 }
      mutations:
        - { find: 'if less(from, nearest)', replace: 'if less(to, nearest)' }
      violates: [bvh-nearest-by-brute-force, bvh-walk-replays]
    - id: check-lies
      prompt: The walk goes down the nearer child only and forgets the other, and check() is rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
      input: { triangles: [[3, 3, 6, 9, 3, 9, 3, 9, 6], [0, 0, 6, 6, 0, 6, 0, 6, 6], [3, 3, 15, 9, 3, 21, 3, 9, 18], [9, 0, 12, 15, 0, 15, 9, 6, 18], [6, 0, 12, 12, 0, 12, 6, 6, 15], [6, 0, 12, 12, 0, 15, 6, 6, 12]], rays: [[1, 1, -3, 0, 0, 1], [7, 4, 20, 0, 0, -2], [2, 2, 8, 1, 0, 1]], split: median, leaf: 1 }
      mutations:
        - { find: 'stack.push(c[0]);', replace: 'stack = [c[0]];' }
        - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
      violates: [bvh-nearest-by-brute-force, bvh-walk-replays]
algorithm:
  paradigm: divide-and-conquer
  properties: { deterministic: true }
  limitations:
    - "The heuristic bins centroids into 12 slabs an axis; an exact sweep finds slightly better splits at a higher build cost."
    - "Pixels are computed on the main thread a row at a time, within a budget of ray tests a frame, so a large picture without a hierarchy takes minutes to finish."
    - "The plate computes in floating point: a ray through the border of a triangle may be decided otherwise than in exact arithmetic. The script works in whole numbers and has no such case, but takes at most 64 triangles and 32 rays."
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: bvh-triangles-on-the-grid, statement: 'triangles is a list of 1 to 64 triangles, each nine whole numbers of at most 100 in size.' }
  - { id: bvh-rays-have-a-direction, statement: 'rays is a list of at most 32 rays, each six whole numbers of at most 100 in size, and the direction is not zero.' }
  - { id: bvh-split-and-leaf, statement: 'split is median, sah or none, and leaf a whole number from 1 to 16.' }
  oracle: bvh-brute-force
  properties:
  - bvh-nearest-by-brute-force
  - bvh-tree-holds-every-triangle-once
  - bvh-splits-by-the-rule
  - bvh-walk-replays
  - bvh-tests-counted
  trace:
    path: steps
    adapter: bvh-walk
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves, for its own model in exact fractions, that the triangle test is the geometry of the triangle, that a skipped box hides no nearer hit, that a walk over any tree finds a nearest hit, and that casting through the tree of either split rule gives the time of brute force and tests no triangle twice; it states the hits and the counts of each reference case. Nothing proves that algorithm.rhai or the plate computes that model, and the plate's rounding is outside it.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.RayCastingBvh
      title: Ray casting with a bounding volume hierarchy, the reference cases stated to Lean
      statement: 'answer {split} {leaf} {triangles} {rays} = ({hits}, {counts})'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'if less(from, nearest)', replace: 'if less(to, nearest)' }
    editViolates: bvh-walk-replays
    editLabel: the bound a box is skipped by
    stepWord: Step
    lieViolates: [bvh-walk-replays]
bounds:
  model: triangle tests a primary ray, as the readout counts them
  best: '0, when the ray misses the root box'
  average: 'about c·log N for a hierarchy over well-separated triangles, c set by the leaf size and the overlap of the boxes'
  worst: 'N, with no hierarchy, or when every box the ray opens overlaps it'
  space: 'at most 2N − 1 nodes: a binary tree of at most N leaves'
claims:
  - id: brute-force-tests-every-triangle
    statement: >-
      With no hierarchy every primary ray tests every triangle once. The knot at detail 1 is a
      tube of 48 rings of 10 vertices, two triangles a quad: N = 2 · 48 · 10 = 960, so the
      triangle tests per primary ray are exactly 960, whatever the ray hits.
    readout: triangle tests / primary ray
    expect: { range: [960, 960] }
    setup:
      params: { split: none, detail: 1, shadows: false, spp: 1, res: 4 }
  - id: median-split-to-single-triangles
    statement: >-
      Split at the object median until each leaf holds one triangle, and the 960 triangles of
      the same knot make exactly 960 leaves.
    readout: BVH leaves
    expect: { range: [960, 960] }
    setup:
      params: { split: median, leaf: 1, detail: 1, spp: 1, res: 4 }
  - id: median-split-node-count
    statement: >-
      A binary tree whose every interior node has two children has 2L − 1 nodes for L leaves:
      2 · 960 − 1 = 1919 nodes.
    readout: BVH nodes
    expect: { range: [1919, 1919] }
    setup:
      params: { split: median, leaf: 1, detail: 1, spp: 1, res: 4 }
  - id: median-split-depth
    statement: >-
      Halving 960 triangles, the larger half rounded up, takes ⌈lg 960⌉ = 10 levels to reach
      single triangles: the tree's depth, in edges from the root, is 10.
    readout: BVH nodes
    expect: { number: 3, range: [10, 10] }
    setup:
      params: { split: median, leaf: 1, detail: 1, spp: 1, res: 4 }
experiments:
  - { id: brute, title: No hierarchy, params: { split: none, view: cost }, observe: "Every pixel is the same colour on the heat map: N tests, wherever the ray goes, and the picture crawls in." }
  - { id: sah, title: Surface area heuristic, params: { split: sah, view: cost }, observe: "The cost collects along the silhouettes, where rays graze many boxes; the open background is nearly free." }
  - { id: soup, title: The hard case, params: { model: soup, view: cost, detail: 8 }, observe: "Overlapping triangles make overlapping boxes, and every ray through the cloud opens many of them." }
---

A ray from the eye through every pixel finds the nearest triangle of a mesh, and a second ray
asks whether the sun can see that point. A bounding volume hierarchy lets each ray skip almost
every triangle; switch it off and watch the plate's opening scene cost hundreds of times more.

Ray casting is the oldest way to make a picture of a 3D scene by computer: Appel described in
1968 how to shoot a ray from the eye through each point of the picture, find the first surface
it meets, and shoot another from there to the light to decide whether the point is in shadow.
The ray meets a triangle where the Möller–Trumbore test solves for the distance and two
barycentric coordinates at once, with no plane equation stored.

The cost is in finding the nearest of N triangles. Testing all of them is N tests a ray. A
bounding volume hierarchy wraps the triangles in a binary tree of axis-aligned boxes; a ray that
misses a box skips everything inside it, and so does a ray that already has a hit at distance t
when it tests a box that starts at t or later. The walk tests both children of a node, opens the
nearer first, so that it finds a near hit early, and keeps the other for later. The one kept is not
tested again: it is opened even when a nearer hit has been found meanwhile.

How the triangles are split decides how good the tree is. The object median cuts each set in
half along its longest axis, which balances the tree but ignores where rays go. The surface area
heuristic (MacDonald and Booth) prices a split by the chance a random ray enters each child,
proportional to its surface area, times the triangles inside, and keeps the cheapest; this plate
bins the centroids into 12 slabs an axis, the binned form Wald describes, and stops splitting
when no split is cheaper than a leaf.

The script behind this page is the same algorithm on a small scene of whole numbers, where every
comparison is exact. On such a scene the plate builds the same tree, box for box, but its times are
rounded: where a ray enters two boxes, or meets two triangles, at one moment, the plate may take
them the other way round. A test compares the trees on random scenes, and the hits and the counts on
rays that meet no border of a triangle. An oracle written
apart from both tests every triangle against every ray. A skipped box can hide no nearer hit: a
ray that meets a triangle at time t is inside its box at time t, so it entered the box no later.
Lean proves that for every tree, so the choice of a split changes the cost of a ray and never the
distance it reaches. Where two triangles meet the ray at one moment, the tree decides which is named.

The heat map shows the box and triangle tests of each primary ray on one logarithmic scale
whose top is N, the brute-force cost, so the three builds read on the same colours. The readouts
count every test, primary and shadow rays apart; "tests against brute force" divides everything
the rays did by N tests a ray.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `leaf` | integer | 1 | 1 to 16 |
| `rays` | json | [[1, 1, -3, 0, 0, 1], [7, 4, 20, 0, 0, -2], [2, 2, 8, 1, 0, 1]] | at most 32 items |
| `split` | string | "median" | one of ["median", "sah", "none"] |
| `triangles` | json | [[3, 3, 6, 9, … 9 items], [0, 0, 6, 6, … 9 items], [3, 3, 15, 9, … 9 items], [9, 0, 12, 15, … 9 items], [6, 0, 12, 12, … 9 items], [6, 0, 12, 12, … 9 items]] | at most 64 items |

## Result of the reference request

| Field | Value |
|---|---|
| `box_tests` | 25 |
| `brute_tests` | 18 |
| `depth` | 3 |
| `hits` | [{"time":[9,1],"triangle":1}, {"time":[1,4],"triangle":2}, {"time":[4,1],"triangle":5}] |
| `leaves` | 6 |
| `nodes` | [{"box":[0,0,6,15,9,21],"count":0,"depth":0,"first":1}, {"box":[0,0,6,12,9,15],"count":0,"depth":1,"first":3}, {"box":[3,0,12,15,9,21],"count":0,"depth":1,"first":7}, {"box":[0,0,6,6,6,6],"count":1,"depth":2,"first":0}, … 11 items] |
| `order` | [1, 0, 4, 2, 5, 3] |
| `steps` | [{ 6 fields }, { 6 fields }, { 6 fields }, { 6 fields }, … 29 items] |
| `triangle_tests` | 4 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `triangle_tests`, `box_tests`, `brute_tests`, `leaves`, `depth`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.ray-casting-bvh) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/ray-casting-bvh) |
| CLI | `echo '{"leaf":1,"rays":[[1,1,-3,0,0,1],[7,4,20,0,0,-2],[2,2,8,1,0,1]],"split":"median","triangles":[[3,3,6,9,3,9,3,9,6],[0,0,6,6,0,6,0,6,6],[3,3,15,9,3,21,3,9,18],[9,0,12,15,0,15,9,6,18],[6,0,12,12,0,12,6,6,15],[6,0,12,12,0,15,6,6,12]]}' \| just capabilities invoke algoglyph.ray-casting-bvh -` |
| Rhai | `ray_casting_bvh(#{ … })` or `invoke("algoglyph.ray-casting-bvh", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.ray-casting-bvh/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_ray-casting-bvh` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
