---
id: two-queue-cache
title: 2Q cache
taxonomy: systems/caching
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - cache
  - scan resistance
  - queues
---

New items enter a FIFO probation queue and move to the main LRU only when hit again, resisting scans.

Reference to start from: Johnson, Shasha (1994), 2Q: a low overhead high performance buffer management replacement algorithm, VLDB.
