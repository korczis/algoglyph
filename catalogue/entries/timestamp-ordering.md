---
id: timestamp-ordering
title: Timestamp ordering
taxonomy: systems/transactions
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - concurrency control
  - timestamps
  - serialisability
---

Transactions get timestamps at start; an operation that arrives too late for its timestamp order aborts its transaction.

Reference to start from: Bernstein, Goodman (1981), Concurrency control in distributed database systems, ACM Computing Surveys 13(2).
