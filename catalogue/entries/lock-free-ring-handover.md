---
id: lock-free-ring-handover
title: Ring between two threads instead of a lock
taxonomy: systems/coordination
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - ring-buffer
  - single-producer
  - lock-free
  - concurrency
---

Passes items from one producer thread to one consumer through a fixed ring, where each thread advances only its own counter, so neither ever waits for a lock.

Reference to start from: Lamport (1983), Specifying Concurrent Program Modules, ACM Transactions on Programming Languages and Systems 5(2). <https://doi.org/10.1145/69624.357207>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
