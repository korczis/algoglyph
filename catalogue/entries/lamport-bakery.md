---
id: lamport-bakery
title: Lamport's bakery algorithm
taxonomy: systems/coordination
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - mutual exclusion
  - tickets
  - shared memory
---

Threads take numbered tickets and enter in ticket order, giving n-thread mutual exclusion without atomic instructions.

Reference to start from: Lamport (1974), A new solution of Dijkstra's concurrent programming problem, CACM 17(8).
