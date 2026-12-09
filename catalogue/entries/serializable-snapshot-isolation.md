---
id: serializable-snapshot-isolation
title: Serializable snapshot isolation
taxonomy: systems/transactions
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - serialisability
  - snapshots
  - antidependencies
---

Snapshot isolation plus tracking of read-write antidependencies, aborting on two consecutive ones to prevent write skew.

Reference to start from: Cahill, Röhm, Fekete (2008), Serializable isolation for snapshot databases, SIGMOD.
