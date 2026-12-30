---
# Derived by `node scripts/i18n.mjs --write` from algorithms/ray-casting-bvh (i18n/*.md, algorithm.rhai, contract.json), algorithms/ray-casting-bvh/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: ray-casting-bvh
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Ray casting with a bounding volume hierarchy

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/ray-casting-bvh?file=algorithms%2Fray-casting-bvh%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

The nearest triangle each ray meets, found through a tree of boxes that lets the ray skip almost every other triangle.

## Motivation

A picture of a scene with a million triangles asks a million questions for every pixel: does this ray
meet this triangle, and where? Nearly all the answers are no. A bounding volume hierarchy asks a
cheaper question first. It puts the triangles into boxes, and the boxes into larger boxes; a ray that
misses a box has its answer for everything inside. Films and games draw with trees of this kind, and
graphics cards walk them in hardware.

## How it works

Triangles are nine whole numbers, three corners `[x, y, z]`; a ray is six, its start and its direction. `nodes` is the tree: the box of each node, then for an interior node its left child (the right one follows it) and for a leaf its run in `order`. A split halves the triangles at the median of their centroids (`median`), takes the cheapest of 11 cuts an axis by surface area (`sah`), or is not made at all (`none`), and then every ray tests every triangle.

A hit's `time` is the exact fraction t at which start + t · direction meets the triangle, in lowest terms; `[1, 0]` is never. `steps` has one row per box or leaf the walk looks at: a box can be `missed`, lie `behind` the start, begin `beyond` the nearest hit so far, or be `entered`. Every tree gives the same times; of triangles met at the same time it names the first it tests.

### Step by step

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

## Assumptions

- triangles is a list of 1 to 64 triangles, each nine whole numbers of at most 100 in size.
- rays is a list of at most 32 rays, each six whole numbers of at most 100 in size, and the direction is not zero.
- split is median, sah or none, and leaf a whole number from 1 to 16.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `leaf` | integer | `1` | from 1, to 16 | the most triangles a leaf holds without trying a split |
| `rays` | [array] | `[[1, 1, -3, 0, 0, 1], [7, 4, 20, 0, 0, -2], [2, 2, 8, 1, 0, 1]]` | at most 32 items | the rays [ox, oy, oz, dx, dy, dz], whole numbers of at most 100 in size, the direction not zero |
| `split` | text | `"median"` |  | how the tree is split: object median, surface area heuristic, or no tree |
| `triangles` | [array] | `[[3, 3, 6, 9, 3, 9, 3, 9, 6], [0, 0, 6, 6, 0, 6, 0, 6, 6], [3, 3, 15, 9, 3, 21, 3, 9, 18], [9, 0, 12, 15, 0, 15, 9, 6, 18], [6, 0, 12, 12, 0, 12, 6, 6, 15], [6, 0, 12, 12, 0, 15, 6, 6, 12]]` | at most 64 items | the triangles [ax, ay, az, bx, by, bz, cx, cy, cz], whole numbers of at most 100 in size |

## Output

| Field | Type |
|---|---|
| `box_tests` | integer |
| `brute_tests` | integer |
| `depth` | integer |
| `hits` | list of records (time, triangle) |
| `leaves` | integer |
| `nodes` | list of records (box, count, depth, first) |
| `order` | list of integers |
| `steps` | list of records (box, nearest, node, outcome, ray, tests) |
| `triangle_tests` | integer |

## Complexity

**O(N) triangle tests a ray without a hierarchy; about O(log N) with a good one**

The bounds count tests, not seconds. Without a tree a ray costs N triangle tests, always. With one it
costs at most one box test a node and one test a triangle, so the worst case is no better than brute
force, and it happens: a scene whose boxes all overlap opens them all. The about log N of the page is
an observation about scenes whose triangles are small and apart, not a theorem. `box_tests` and
`triangle_tests` say what the request really cost, beside `brute_tests`, which is N times the rays.

## Learning objectives

- Count the triangle tests one ray costs with no hierarchy (every triangle, N of them) and with one (a few dozen boxes and a handful of triangles).
- Read the heat map as the price of each pixel, and see where it is paid, along silhouettes and grazing rays.
- Compare the surface area heuristic with the object median on the same model, by the tests per ray each build leaves.
- See why a soup of overlapping triangles is the hierarchy's hard case, its boxes overlapping too.

## Common misconceptions

- A hierarchy does not make every ray cheap: a ray that grazes many boxes still opens them, which the heat map shows along every silhouette.
- A shadow ray need not find the nearest blocker: any one will do, so it stops at the first triangle it hits and costs less than the primary ray.

## Exercises

- **prune-by-the-far-side** · Skip a box when the hit so far lies before the place where the ray leaves it, not where it enters it. The tree still holds every triangle and many times stay right; find the ray whose nearest hit was thrown away.
- **check-lies** · The walk goes down the nearer child only and forgets the other, and check() is rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/ray-casting-bvh), choose **Step**
and run the reference request below. The three rays try 4 triangles where brute force tries 18, and
test a box 25 times, in a tree of 11 nodes. Watch for the red boxes: the ray does reach them, but later than the hit it already has.
Then set `split` to `none`: the times stay the same and all 18 tries come back. Set `leaf` to 16 with
`median`: one leaf holds everything, and the root's box is the only thing that can save a ray.

```json input
{"triangles":[[3,3,6,9,3,9,3,9,6],[0,0,6,6,0,6,0,6,6],[3,3,15,9,3,21,3,9,18],[9,0,12,15,0,15,9,6,18],[6,0,12,12,0,12,6,6,15],[6,0,12,12,0,15,6,6,12]],"rays":[[1,1,-3,0,0,1],[7,4,20,0,0,-2],[2,2,8,1,0,1]],"split":"median","leaf":1}
```

## What the independent oracle checks

- `bvh-nearest-by-brute-force`: each ray’s time is the least over every triangle tested one by one, and the triangle named is met at it
- `bvh-tree-holds-every-triangle-once`: the nodes are one binary tree whose leaves hold every triangle once, each box the smallest around its triangles
- `bvh-splits-by-the-rule`: every node is cut where the chosen rule cuts it, is a leaf only when the rule makes one, and its triangles stand in the order the rule leaves
- `bvh-walk-replays`: each box is entered or skipped for the reason a second walk over the same tree finds, the nearer child first
- `bvh-tests-counted`: the totals are the tallies of the walk, beside triangles × rays for brute force

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model in exact fractions, that the triangle test is the geometry of the triangle, that a skipped box hides no nearer hit, that a walk over any tree finds a nearest hit, and that casting through the tree of either split rule gives the time of brute force and tests no triangle twice; it states the hits and the counts of each reference case. Nothing proves that algorithm.rhai or the plate computes that model, and the plate's rounding is outside it.

## Teaching notes

Start with one box and one ray on paper, in the plane: two slabs, two stretches of time, and their
overlap. Then ask when a box may be skipped although the ray does enter it. The first broken exercise
turns that question into an error: it compares the hit with the place where the ray leaves the box, and
throws a nearer hit away. The second shows that the box entered first need not hold the nearest hit.

## Accessibility

The result's `steps` hold one row per box or leaf: the ray, the node, its box, what became of it and
the nearest triangle so far, so a screen reader can follow the walk without the picture. In the picture
skipped boxes are dashed as well as coloured, and the caption says each outcome in words. The Step
slider moves with the arrow keys. The plate is turned by dragging or with its azimuth and elevation
sliders.

## Run it

The reference request, as the package runs it:

```json input
{"leaf":1,"rays":[[1,1,-3,0,0,1],[7,4,20,0,0,-2],[2,2,8,1,0,1]],"split":"median","triangles":[[3,3,6,9,3,9,3,9,6],[0,0,6,6,0,6,0,6,6],[3,3,15,9,3,21,3,9,18],[9,0,12,15,0,15,9,6,18],[6,0,12,12,0,12,6,6,15],[6,0,12,12,0,15,6,6,12]]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.ray-casting-bvh) · [its plate](https://korczis.github.io/algoglyph/#/p/ray-casting-bvh) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/ray-casting-bvh?file=algorithms%2Fray-casting-bvh%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"leaf":1,"rays":[[1,1,-3,0,0,1],[7,4,20,0,0,-2],[2,2,8,1,0,1]],"split":"median","triangles":[[3,3,6,9,3,9,3,9,6],[0,0,6,6,0,6,0,6,6],[3,3,15,9,3,21,3,9,18],[9,0,12,15,0,15,9,6,18],[6,0,12,12,0,12,6,6,15],[6,0,12,12,0,15,6,6,12]]}' \| just capabilities invoke algoglyph.ray-casting-bvh -` |
| HTTP | `POST /capabilities/algoglyph.ray-casting-bvh/invoke` (`just capabilities http`) |
| MCP | `algoglyph_ray-casting-bvh` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:e2341faad9626d95b891a1b803c876aa774f55b2eac90c805277e66f1bd46eca` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/ray-casting-bvh/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:f22b69e5c6d043d45e92169a861c459091693bb2c86224c91d72cac7c60628c1` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
