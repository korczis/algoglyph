---
id: interval-union-normalisation
title: Merging overlapping and touching ranges
taxonomy: foundations/greedy
status: planned
engine: array
schema: algoglyph.entry/v2
tags:
  - intervals
  - sorting
  - sweep
  - set-union
---

Sorts integer ranges by their start and sweeps once, extending the current range while the next overlaps or touches it, to get the smallest list of disjoint ranges.

Reference to start from: Klee (1977), Can the measure of ∪[a_i, b_i] be computed in less than O(n log n) steps?, The American Mathematical Monthly 84. <https://doi.org/10.1080/00029890.1977.11994336>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
