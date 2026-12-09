---
id: lru-k
title: LRU-K
taxonomy: systems/caching
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - cache
  - database buffers
  - backward distance
---

Evicts the page whose K-th most recent reference is oldest, separating frequently used pages from one-time scans.

Reference to start from: O'Neil, O'Neil, Weikum (1993), The LRU-K page replacement algorithm for database disk buffering, SIGMOD.
