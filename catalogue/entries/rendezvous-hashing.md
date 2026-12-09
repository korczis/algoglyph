---
id: rendezvous-hashing
title: Rendezvous hashing
taxonomy: systems/placement
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - highest random weight
  - partitioning
  - hashing
---

Each key goes to the node with the highest hash of (key, node); removing a node moves only its own keys.

Reference to start from: Thaler, Ravishankar (1998), Using name-based mappings to increase hit rates, IEEE/ACM ToN 6(1).
