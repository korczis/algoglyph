---
schema: algoglyph.i18n/v1
id: ray-casting-bvh
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A picture of a scene with a million triangles asks a million questions for every pixel: does this ray
meet this triangle, and where? Nearly all the answers are no. A bounding volume hierarchy asks a
cheaper question first. It puts the triangles into boxes, and the boxes into larger boxes; a ray that
misses a box has its answer for everything inside. Films and games draw with trees of this kind, and
graphics cards walk them in hardware.

## steps

1. Put all the triangles into one box, the root.
2. Cut the set in two. `median` halves the centroids along the axis on which they spread most. `sah`
   tries 11 cuts on each axis and takes the one with the least sum of area times triangles; when no
   cut is cheaper than testing the whole set, the node stays a leaf. Stop at `leaf` triangles.
3. For a ray, find the stretch of time it spends in the root's box: the latest entry into the three
   slabs and the earliest way out. An empty stretch means a miss.
4. At an interior node look at both children. Skip a child whose box the ray misses, leaves behind, or
   enters no earlier than the nearest hit so far. Walk the one entered first, then the other.
5. At a leaf test each triangle and keep a hit only when it is strictly nearer.

Skipping is safe because a triangle lies inside its box: a ray that meets it at time t is in the box at
time t, so it entered the box no later than t.

## complexity-interpretation

The bounds count tests, not seconds. Without a tree a ray costs N triangle tests, always. With one it
costs at most one box test a node and one test a triangle, so the worst case is no better than brute
force, and it happens: a scene whose boxes all overlap opens them all. The about log N of the page is
an observation about scenes whose triangles are small and apart, not a theorem. `box_tests` and
`triangle_tests` say what the request really cost, beside `brute_tests`, which is N times the rays.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/ray-casting-bvh), choose **Step**
and run the reference request below. The three rays try 4 triangles where brute force tries 18, and
test a box 25 times, in a tree of 11 nodes. Watch for the red boxes: the ray does reach them, but later than the hit it already has.
Then set `split` to `none`: the times stay the same and all 18 tries come back. Set `leaf` to 16 with
`median`: one leaf holds everything, and the root's box is the only thing that can save a ray.

```json input
{"triangles":[[3,3,6,9,3,9,3,9,6],[0,0,6,6,0,6,0,6,6],[3,3,15,9,3,21,3,9,18],[9,0,12,15,0,15,9,6,18],[6,0,12,12,0,12,6,6,15],[6,0,12,12,0,15,6,6,12]],"rays":[[1,1,-3,0,0,1],[7,4,20,0,0,-2],[2,2,8,1,0,1]],"split":"median","leaf":1}
```

## teaching

Start with one box and one ray on paper, in the plane: two slabs, two stretches of time, and their
overlap. Then ask when a box may be skipped although the ray does enter it. The first broken exercise
turns that question into an error: it compares the hit with the place where the ray leaves the box, and
throws a nearer hit away. The second shows that the box entered first need not hold the nearest hit.

## accessibility

The result's `steps` hold one row per box or leaf: the ray, the node, its box, what became of it and
the nearest triangle so far, so a screen reader can follow the walk without the picture. In the picture
skipped boxes are dashed as well as coloured, and the caption says each outcome in words. The Step
slider moves with the arrow keys. The plate is turned by dragging or with its azimuth and elevation
sliders.

## objective.count-the-tests

Count the triangle tests one ray costs with no hierarchy (every triangle, N of them) and with one (a few dozen boxes and a handful of triangles).

## objective.read-the-heat-map

Read the heat map as the price of each pixel, and see where it is paid, along silhouettes and grazing rays.

## objective.compare-the-splits

Compare the surface area heuristic with the object median on the same model, by the tests per ray each build leaves.

## objective.see-the-hard-case

See why a soup of overlapping triangles is the hierarchy's hard case, its boxes overlapping too.

## misconception.every-ray-cheap

A hierarchy does not make every ray cheap: a ray that grazes many boxes still opens them, which the heat map shows along every silhouette.

## misconception.shadow-ray-nearest

A shadow ray need not find the nearest blocker: any one will do, so it stops at the first triangle it hits and costs less than the primary ray.
