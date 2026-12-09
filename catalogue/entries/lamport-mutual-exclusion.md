---
id: lamport-mutual-exclusion
title: Lamport's distributed mutual exclusion
taxonomy: systems/coordination
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - mutual exclusion
  - timestamps
  - message passing
---

Requests carry Lamport timestamps in every process's queue; a process enters when its request leads and all have replied.

Reference to start from: Lamport (1978), Time, clocks, and the ordering of events in a distributed system, CACM 21(7).
