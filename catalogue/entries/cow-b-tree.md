---
id: cow-b-tree
title: Copy-on-write B-tree
taxonomy: searching/external
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - b-tree
  - copy-on-write
  - snapshots
---

Updates copy the path from leaf to root instead of overwriting pages, giving cheap snapshots and clones.

Reference to start from: Rodeh, (2008), B-trees, shadowing, and clones.
