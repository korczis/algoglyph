---
id: snapshot-isolation
title: Snapshot isolation
taxonomy: systems/transactions
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - isolation
  - write skew
  - snapshots
---

Each transaction reads a consistent snapshot and commits unless another committed write touched the same item (first committer wins).

Reference to start from: Berenson, Bernstein, Gray, Melton, O'Neil, O'Neil (1995), A critique of ANSI SQL isolation levels, SIGMOD.
