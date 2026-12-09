---
id: percolator
title: Percolator transactions
taxonomy: systems/transactions
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - snapshot isolation
  - timestamp oracle
  - primary lock
---

Snapshot-isolated transactions over Bigtable with a timestamp oracle and a primary lock that decides commit for all cells.

Reference to start from: Peng, Dabek (2010), Large-scale incremental processing using distributed transactions and notifications, OSDI.
