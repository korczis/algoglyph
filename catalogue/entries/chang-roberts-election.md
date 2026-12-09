---
id: chang-roberts-election
title: Chang–Roberts ring election
taxonomy: systems/coordination
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - leader election
  - ring
  - message passing
---

Ids travel around a unidirectional ring, each process forwarding only larger ids, until the maximum returns to its owner.

Reference to start from: Chang, Roberts (1979), An improved algorithm for decentralized extrema-finding in circular configurations, CACM 22(5).
