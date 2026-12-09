---
id: two-phase-locking
title: Two-phase locking
taxonomy: systems/transactions
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - locking
  - serialisability
  - concurrency control
---

A transaction acquires all its locks before releasing any; every resulting schedule is conflict-serialisable.

Reference to start from: Eswaran, Gray, Lorie, Traiger (1976), The notions of consistency and predicate locks in a database system, CACM 19(11).
