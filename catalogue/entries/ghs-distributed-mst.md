---
id: ghs-distributed-mst
title: GHS distributed minimum spanning tree
taxonomy: systems/coordination
status: planned
engine: graph
schema: algoglyph.entry/v2
tags:
  - distributed mst
  - fragments
  - message passing
---

Fragments find their minimum outgoing edge by message passing and merge by level, building an MST in O(n log n + E) messages.

Reference to start from: Gallager, Humblet, Spira (1983), A distributed algorithm for minimum-weight spanning trees, ACM TOPLAS 5(1).
