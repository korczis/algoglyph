---
id: lamport-physical-clock-sync
title: Physical clock synchronisation by message timestamps
taxonomy: systems/time
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - clock-synchronisation
  - distributed-systems
  - timestamps
  - clock-drift
---

Sends the clock value with every message and lets the receiver move its clock forward to that value plus the minimum delay, which keeps all clocks within a bound.

Reference to start from: Lamport (1978), Time, Clocks, and the Ordering of Events in a Distributed System, Communications of the ACM 21(7). <https://doi.org/10.1145/359545.359563>
