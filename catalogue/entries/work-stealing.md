---
id: work-stealing
title: Work stealing
taxonomy: systems/scheduling
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - parallel
  - deque
  - load balancing
---

Idle workers steal tasks from the top of a random victim's deque while owners work at the bottom.

Reference to start from: Blumofe, Leiserson (1999), Scheduling multithreaded computations by work stealing, J. ACM 46(5).
