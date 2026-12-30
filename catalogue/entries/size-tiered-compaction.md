---
id: size-tiered-compaction
title: Size-tiered compaction
taxonomy: systems/storage
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - lsm
  - compaction
  - write amplification
---

Merges LSM runs of similar size once enough accumulate, keeping write amplification low at the expense of space and read cost.

Reference to start from: Lakshman, Malik (2010), Cassandra: a decentralized structured storage system, ACM SIGOPS OSR 44(2).
