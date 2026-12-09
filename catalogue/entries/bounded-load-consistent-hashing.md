---
id: bounded-load-consistent-hashing
title: Consistent hashing with bounded loads
taxonomy: systems/placement
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - consistent hashing
  - load cap
  - balancing
---

Caps each node at (1 + epsilon) times the average load and lets overflow move clockwise to the next node with room.

Reference to start from: Mirrokni, Thorup, Zadimoghaddam (2018), Consistent hashing with bounded loads, SODA.
