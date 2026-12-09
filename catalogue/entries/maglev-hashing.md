---
id: maglev-hashing
title: Maglev hashing
taxonomy: systems/placement
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - load balancing
  - lookup table
  - consistent hashing
---

Fills a lookup table from per-backend permutations so load is near-even and few entries change when backends change.

Reference to start from: Eisenbud et al. (2016), Maglev: a fast and reliable software network load balancer, NSDI.
