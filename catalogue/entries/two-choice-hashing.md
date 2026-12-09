---
id: two-choice-hashing
title: Two-choice hashing
taxonomy: searching/hashing
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - hashing
  - load-balancing
  - two-choices
---

Each key goes to the less loaded of two random buckets, cutting the maximum load to O(log log n).

Reference to start from: Azar, Broder, Karlin and Upfal, (1994), Balanced allocations.
