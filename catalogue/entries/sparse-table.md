---
id: sparse-table
title: Sparse table
taxonomy: searching/range-query
status: planned
engine: array
schema: algoglyph.entry/v2
tags:
  - rmq
  - static
  - doubling
---

Precomputed minima of all power-of-two ranges, answering an idempotent range query from two overlapping blocks in O(1).

Reference to start from: Bender and Farach-Colton, (2000), The LCA problem revisited.
