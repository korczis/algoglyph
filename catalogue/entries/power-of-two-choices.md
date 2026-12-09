---
id: power-of-two-choices
title: Power of two choices
taxonomy: systems/placement
status: planned
engine: stochastic
schema: algoglyph.entry/v2
tags:
  - load balancing
  - randomised
  - balls into bins
---

Sends each request to the less loaded of two random servers, cutting the maximum load from log n / log log n to log log n.

Reference to start from: Mitzenmacher (2001), The power of two choices in randomized load balancing, IEEE TPDS 12(10).
