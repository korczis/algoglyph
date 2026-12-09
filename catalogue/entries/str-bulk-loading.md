---
id: str-bulk-loading
title: Sort-Tile-Recursive bulk loading
taxonomy: geometry/range
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - r-tree
  - bulk loading
  - packing
---

Packs a static R-tree by sorting on x into vertical slices, sorting each slice on y and filling nodes in order.

Reference to start from: Leutenegger, Lopez, Edgington (1997), IEEE ICDE.
