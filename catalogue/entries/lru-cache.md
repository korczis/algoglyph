---
id: lru-cache
title: LRU cache
taxonomy: systems/caching
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - cache
  - eviction
  - recency
---

Evicts the least recently used item, kept in O(1) with a hash map over a doubly linked recency list.

Reference to start from: Mattson, Gecsei, Slutz, Traiger (1970), Evaluation techniques for storage hierarchies, IBM Systems J. 9(2).
