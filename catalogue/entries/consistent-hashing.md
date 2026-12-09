---
id: consistent-hashing
title: Consistent hashing
taxonomy: systems/placement
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - hash ring
  - partitioning
  - virtual nodes
---

Nodes and keys hash onto a ring and each key goes to the next node clockwise, so a node change moves only its neighbours' keys.

Reference to start from: Karger et al. (1997), Consistent hashing and random trees, STOC.
