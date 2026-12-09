---
id: group-commit
title: Group commit
taxonomy: systems/storage
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - logging
  - batching
  - throughput
---

Batches the log flushes of several concurrent transactions into one synchronous write, amortising fsync latency.

Reference to start from: DeWitt, Katz, Olken, Shapiro, Stonebraker, Wood (1984), Implementation techniques for main memory database systems, SIGMOD.
