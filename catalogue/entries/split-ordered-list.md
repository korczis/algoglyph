---
id: split-ordered-list
title: Split-ordered list
taxonomy: searching/concurrent
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - lock-free
  - hashing
  - resizing
---

A lock-free extensible hash table whose buckets are sentinels in one list sorted by bit-reversed keys.

Reference to start from: Shalev and Shavit, (2006), Split-ordered lists: lock-free extensible hash tables.
