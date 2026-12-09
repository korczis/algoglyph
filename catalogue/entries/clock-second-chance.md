---
id: clock-second-chance
title: CLOCK (second chance)
taxonomy: systems/caching
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - page replacement
  - reference bit
  - approximation of lru
---

A hand sweeps a circular buffer, clearing reference bits and evicting the first page whose bit is already clear.

Reference to start from: Corbató (1968), A paging experiment with the Multics system, MIT Project MAC MAC-M-384.
