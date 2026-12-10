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
algorithm:
  paradigm: divide-and-conquer
  properties: { deterministic: true }
  limitations:
    - "The heuristic bins centroids into 12 slabs an axis; an exact sweep finds slightly better splits at a higher build cost."
    - "Pixels are computed on the main thread a row at a time, within a budget of ray tests a frame, so a large picture without a hierarchy takes minutes to finish."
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
every triangle; switch it off and watch the same picture cost a thousand times more.

Ray casting is the oldest way to make a picture of a 3D scene by computer: Appel described in
1968 how to shoot a ray from the eye through each point of the picture, find the first surface
it meets, and shoot another from there to the light to decide whether the point is in shadow.
The ray meets a triangle where the Möller–Trumbore test solves for the distance and two
barycentric coordinates at once, with no plane equation stored.

The cost is in finding the nearest of N triangles. Testing all of them is N tests a ray. A
bounding volume hierarchy wraps the triangles in a binary tree of axis-aligned boxes; a ray that
misses a box skips everything inside it, and a ray that has already hit something at distance t
skips every box that starts beyond t. The walk opens the nearer child first, so it finds a near
hit early and prunes more.

How the triangles are split decides how good the tree is. The object median cuts each set in
half along its longest axis, which balances the tree but ignores where rays go. The surface area
heuristic (MacDonald and Booth) prices a split by the chance a random ray enters each child,
proportional to its surface area, times the triangles inside, and keeps the cheapest; this plate
bins the centroids into 12 slabs an axis, the binned form Wald describes, and stops splitting
when no split is cheaper than a leaf.

The heat map shows the box and triangle tests of each primary ray on one logarithmic scale
whose top is N, the brute-force cost, so the three builds read on the same colours. The readouts
count every test, primary and shadow rays apart; "tests against brute force" divides everything
the rays did by N tests a ray.
