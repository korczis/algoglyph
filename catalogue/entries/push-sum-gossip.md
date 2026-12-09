---
id: push-sum-gossip
title: Push-sum gossip aggregation
taxonomy: systems/membership
status: planned
engine: stochastic
schema: algoglyph.entry/v2
tags:
  - gossip
  - aggregation
  - averaging
---

Each node halves its (sum, weight) pair and sends half to a random peer; sum over weight converges to the global average.

Reference to start from: Kempe, Dobra, Gehrke (2003), Gossip-based computation of aggregate information, FOCS.
