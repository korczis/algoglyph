---
id: s3-fifo
title: S3-FIFO
taxonomy: systems/caching
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - cache
  - fifo
  - one-hit wonders
---

Three FIFO queues (small, main, ghost) that quickly evict one-hit wonders, matching LRU hit rates with simpler code.

Reference to start from: Yang, Zhang, Qiu, Yue, Rashmi (2023), FIFO queues are all you need for cache eviction, SOSP.
