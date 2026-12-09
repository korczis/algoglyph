---
id: matrix-clocks
title: Matrix clocks
taxonomy: systems/time
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - clocks
  - causality
  - garbage collection
---

Each process keeps a vector clock per peer, so it knows what every other process knows and can discard old state.

Reference to start from: Wuu, Bernstein (1984), Efficient solutions to the replicated log and dictionary problems, PODC.
