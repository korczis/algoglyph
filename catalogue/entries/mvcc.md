---
id: mvcc
title: Multiversion concurrency control
taxonomy: systems/transactions
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - versions
  - snapshots
  - concurrency control
---

Writers create new versions and readers see the version valid at their snapshot, so reads never block writes.

Reference to start from: Bernstein, Goodman (1983), Multiversion concurrency control: theory and algorithms, ACM TODS 8(4).
