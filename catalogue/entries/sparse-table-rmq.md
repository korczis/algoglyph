---
id: sparse-table-rmq
title: Sparse table for range minimum
taxonomy: foundations/prefix-sums
status: planned
engine: grid
schema: algoglyph.entry/v2
tags:
  - rmq
  - sparse table
  - doubling
---

Precomputes minima of all power-of-two ranges so any range minimum is two overlapping lookups in O(1).

Reference to start from: Bender & Farach-Colton (2000), LATIN.
