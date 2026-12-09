---
id: mcs-lock
title: MCS queue lock
taxonomy: systems/coordination
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - spin lock
  - queue
  - cache-friendly
---

Waiting threads form a linked queue and each spins on its own flag, so a lock handoff touches one cache line.

Reference to start from: Mellor-Crummey, Scott (1991), Algorithms for scalable synchronization on shared-memory multiprocessors, ACM TOCS 9(1).
