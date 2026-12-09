---
id: swiss-table
title: Swiss table
taxonomy: searching/hashing
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - hashing
  - simd
  - open-addressing
---

Open addressing with a parallel array of 7-bit hash tags probed sixteen at a time with SIMD.

Reference to start from: Kulukundis, (2017), Designing a fast, efficient, cache-friendly hash table (CppCon).
