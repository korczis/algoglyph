---
id: xfetch-early-expiration
title: Probabilistic early expiration
taxonomy: systems/caching
status: planned
engine: stochastic
schema: algoglyph.entry/v2
tags:
  - cache stampede
  - expiry
  - randomised
---

Each reader recomputes a cached value early with probability rising as expiry nears, preventing a cache stampede.

Reference to start from: Vattani, Chierichetti, Lowenstein (2015), Optimal probabilistic cache stampede prevention, VLDB.
