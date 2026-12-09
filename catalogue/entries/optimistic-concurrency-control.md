---
id: optimistic-concurrency-control
title: Optimistic concurrency control
taxonomy: systems/transactions
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - concurrency control
  - validation
  - optimistic
---

Transactions run without locks, then validate their read and write sets at commit and restart on conflict.

Reference to start from: Kung, Robinson (1981), On optimistic methods for concurrency control, ACM TODS 6(2).
