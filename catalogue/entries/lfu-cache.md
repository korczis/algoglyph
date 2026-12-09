---
id: lfu-cache
title: LFU cache
taxonomy: systems/caching
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - cache
  - eviction
  - frequency
---

Evicts the least frequently used item, in O(1) with frequency buckets of linked lists.

Reference to start from: Shah, Mitra, Matani (2010), An O(1) algorithm for implementing the LFU cache eviction scheme.
