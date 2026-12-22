---
schema: knowledge/v1
id: pose-retrieval-evidence
kind: knowledge
class: lesson
title: Range search for partially visible poses
description: Before building an index for poses with hidden landmarks. An exact baseline, the measured case for a flat scan, and the limits of learned rankings.
status: verified
epistemics: observed
date: 2026-12-22
tags: [motion, geometry, retrieval]
provenance:
  origin: authored
  derived_from:
    - file:src/kernels/geometry/kd-tree.ts
    - file:test/pose-retrieval.test.ts
    - file:test/support/pose-search.ts
    - file:scripts/pose-retrieval-bench.mjs
    - file:algorithms/dynamic-time-warping/algorithm.rhai
    - file:catalogue/entries/procrustes-pose-alignment.md
---

# Range search for partially visible poses

**Decision: build no index. A flat scan answers exactly, needs no memory and no upkeep, and at
the sizes measured, up to a million poses, its slowest 95th percentile was 6.7 ms on one laptop.**
The numbers, and the size at which that changes, are under "Flat scan or index" below. They are
measurements of time on synthetic poses. Nothing here measures how good a retrieval is.

## What to take from the literature

Both papers were read at their source on 2026-12-22; what follows is what they state.

[Masked pose embedding for view and occlusion invariance in 2D pose analysis][mpe] (Machine
Vision and Applications 37, article 168, online October 2026) trains an autoencoder to
reconstruct unrotated 2D landmarks from masked ones. Its Yoga-82 retrieval experiment hides an
arm, a leg or both on one side of the query at test time, and does not say whether the gallery is
masked too. It ranks the other images by distance between learned features and counts one as
relevant when it has the query's pose category. Reuse its separation of visibility conditions to
test deterministic range membership. These are different tasks. Geometry alone cannot recover
the unobserved limb.

[Fine-grained motion retrieval via joint-angle motion images and token-patch late
interaction][angles] (preprint, v3 of November 2026) gives each joint its own band of a motion
image and compares local features late in the search. It matches text with motion on HumanML3D
and KIT-ML, in both directions; it covers neither motion-to-motion search nor missing joints.
For a geometric query, retain landmark identity until the final check. An independently good
match for each limb is useless if the limbs belong to different candidates. Learned similarity
is an optional ranker. Neither paper offers a bound for excluding a candidate from an exact search.

## Contract for an experimental baseline

Given labelled endpoints in one plane and a fixed, already normalized frame, let V contain
the observed query slots. Every stored row is complete. An endpoint has an integer point.
Use a nonnegative radius r in the same units. The output is a set of row IDs, or insufficient
evidence for an empty V. A zero coordinate is a valid observation.

```text
D(row, query) = max over i in V of max(|row[i].x - q[i].x|, |row[i].y - q[i].y|)
R(i) = IDs inside [q[i].x - r, q[i].x + r] × [q[i].y - r, q[i].y + r]
```

D ≤ r holds exactly when every observed endpoint lies inside its closed square. Intersect
the R(i) by **row ID**. This follows directly by expanding the two maxima. Coincident
endpoints retain all IDs. Removing a constraint can only enlarge the answer. Missing
observations never count as positive evidence. If normalization uses a missing anchor,
the precondition fails and the query must abstain.

With permitted symmetries, apply each transform to the entire query, intersect within
that hypothesis, then union the answers. Interchanging union and intersection can join
incompatible poses. For 3D, intersect the planar results with a depth interval per slot
in the same reference frame. Optimizing a different rotation for every row, as in a free
Procrustes fit, invalidates a bound computed before that rotation.

## Reproduce the transfer

`npx vitest run test/pose-retrieval.test.ts --maxWorkers=1` runs the existing geometry
k-d tree via its trace interface. The probe generates a neutral configuration and moves
one of four endpoints at a time, including identical points, square corners and near
misses. It compares all 17 queries under seven masks at two radii with a direct coordinate
scan. These 238 set comparisons include self hits to check membership. They measure no
recognition accuracy and do not implement or train either paper's model.

The trace kernel rebuilds its tree on every call and its nearest-point result cannot replace the
range answer, so it says nothing about the cost of a persistent index.

## Flat scan or index

`node scripts/pose-retrieval-bench.mjs` (Node 22.18 or later, about a minute, seeded) times five
exact searches of `test/support/pose-search.ts` over typed arrays: a flat scan by row, a flat scan
by column, sorted coordinates with the shortest interval verified, one k-d tree per landmark with
all answers intersected, and one k-d tree of the widest-spread visible landmark with its hits
verified. A pose has 12 limb landmarks. The masks hide nothing, the left arm, the left arm and
leg, or all but one wrist; the radius is 16 or 64 units of a 256-unit torso. The gallery is a
seeded stick figure, and no query is taken from it.

Measured on 2026-12-22 on an Apple M5 Pro (18 cores, Node 22.20, one thread at low priority) at a
load average between 10 and 16: three runs, seeds 1, 1 and 2, each with 30 queries a case and five
rounds. All 13,680 answers equalled the exhaustive sets. A cell gives the lowest and highest value
over the three runs and the eight cases of mask and radius; "worst" is the least favourable case.
Each value is the median of its five rounds; the highest single round of the flat scan's p95 was
8.2 ms. A p95 of 30 queries is the second slowest of them, a coarse percentile.

| Rows | Flat p50, ms | Flat p95, ms, slowest case | One tree: build, ms | Extra MB | Mean speedup, worst | Mean speedup, median case |
|---|---|---|---|---|---|---|
| 1,000 | 0.0024-0.0056 | 0.0036-0.0080 | 0.84-1.5 | 0.1 | 1.4-2.0 | 3.6-6.8 |
| 10,000 | 0.026-0.060 | 0.041-0.075 | 8.5-15 | 1.4 | 1.4-1.8 | 5.9-13 |
| 100,000 | 0.26-0.67 | 0.47-0.80 | 111-183 | 14 | 1.3-1.8 | 10-13 |
| 1,000,000 | 2.9-5.9 | 5.1-6.7 | 1,245-1,981 | 144 | 0.96-0.99 | 8.9-10 |

- **The flat scan is enough here.** At 30 poses a second, 100,000 rows are 56 minutes of
  recording and a million are 9 hours. One query per displayed frame has 16.7 ms.
- **What the index gives is not needed.** At 100,000 rows it saves at most about 0.5 ms on the
  median query. A median case repays the build after some 600 queries, 20 seconds of live video, so the reason
  against it is the budget it does not relieve, not the build alone.
- **The radius decides, not the mask.** At a million rows and the narrow radius the tree's median
  query was 12 to 22 times faster than the flat scan. At the wide radius it was level (0.93 to 1.6
  times), and its 95th percentile was worse under every mask in every run.
- **Never intersect one tree per landmark.** With six or more landmarks visible, up to 100,000
  rows, it compared more points than the flat scan has rows and its median query was 3 to 13
  times slower. One tree and a check of the rows gives the same set.
- **Where the decision changes.** In proportion to the measured p95, the flat scan fills a
  16.7 ms frame at 2.5 to 3.3 million rows of this machine; take 2 million as the size to measure
  again, which is 120,000 rows per millisecond of budget. That is an extrapolation. A slower
  device, many queries per frame, or an offline join of a gallery with itself brings it closer.
  The candidate then, for a narrow radius only, is one k-d tree per landmark, since any may be
  hidden, with one of them queried and its hits verified.

Not measured: a phone, a browser, a Worker, updates of an index, and real poses, whose spread sets
how much a tree can skip.

## What needs data

Retrieval quality is unmeasured. The repository holds no pose gallery with views and subjects, and
a synthetic one cannot stand in for it. Judge any ranking on held-out examples without self
matches, stratified by mask, view and subject, once openly licensed data is here. Until then no
ranking is proposed.

## Extension to motion

For a motion extension, compare phase order before allowing time stretching. Keep a
local-angle channel distinct from global displacement. Test the existing scalar
`dynamic-time-warping` package on one channel at a time for diagnostics. A multi-channel
score needs a shared alignment path, otherwise each joint can explain a different phase.
Keep real elapsed time for tempo and reset the comparison on discontinuities.

[mpe]: https://doi.org/10.1007/s00138-026-01909-7
[angles]: https://arxiv.org/abs/2603.09930v3
