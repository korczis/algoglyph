---
id: chord-dht
title: Chord distributed hash table
taxonomy: systems/placement
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - dht
  - finger table
  - peer-to-peer
---

Nodes on a hash ring keep finger tables at power-of-two distances, routing any lookup in O(log n) hops.

Reference to start from: Stoica, Morris, Karger, Kaashoek, Balakrishnan (2001), Chord, SIGCOMM.
