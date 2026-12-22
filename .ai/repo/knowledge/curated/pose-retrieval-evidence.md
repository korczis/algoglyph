---
schema: knowledge/v1
id: pose-retrieval-evidence
kind: knowledge
class: lesson
title: Range search for partially visible poses
description: An exact, testable baseline for landmark queries and the limits of learned rankings.
status: verified
epistemics: inferred
date: 2026-12-22
tags: [motion, geometry, retrieval]
provenance:
  origin: authored
  derived_from:
    - file:src/kernels/geometry/kd-tree.ts
    - file:test/pose-retrieval.test.ts
    - file:algorithms/dynamic-time-warping/algorithm.rhai
    - file:catalogue/entries/procrustes-pose-alignment.md
---

# Range search for partially visible poses

## What to take from the literature

[Masked pose embedding, Machine Vision and Applications, October 2026][mpe] uses
canonical-view reconstruction with masked landmarks. Its Yoga-82 retrieval experiment
separates visibility conditions by hiding an arm, a leg or both on one side at query time.
The published evaluation ranks other images with learned features. Reuse its separation of
visibility conditions to test deterministic range membership. These are different tasks.
Geometry alone cannot recover the unobserved limb.

[Fine-grained motion retrieval, preprint v3, November 2026][angles] represents joint
motions separately and compares local features late in the search. Its targets are
text and motion on HumanML3D and KIT-ML. For a geometric query, retain landmark identity
until the final check. An independently good match for each limb is useless if the limbs
belong to different candidates. Learned similarity is an optional ranker. It has no
proved bound for excluding a candidate from an exact search.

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

The trace kernel builds a tree for the exercise. Its nearest-point result cannot replace
the range answer. For repeated queries, first benchmark a flat scan against persistent
per-slot indexes with the same IDs. Report build time, bytes, query percentiles, number of
verified rows and equality to the exhaustive sets. Use a held-out gallery without self
matches before reporting retrieval quality. Stratify by mask, view and subject split.

For a motion extension, compare phase order before allowing time stretching. Keep a
local-angle channel distinct from global displacement. Test the existing scalar
`dynamic-time-warping` package on one channel at a time for diagnostics. A multi-channel
score needs a shared alignment path, otherwise each joint can explain a different phase.
Keep real elapsed time for tempo and reset the comparison on discontinuities.

[mpe]: https://doi.org/10.1007/s00138-026-01909-7
[angles]: https://arxiv.org/abs/2603.09930v3
