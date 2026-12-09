---
id: lsm-tree
title: Log-structured merge tree
taxonomy: searching/external
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - lsm
  - disk
  - write-optimised
---

Writes buffered in memory and merged into sorted runs on disk level by level, trading read cost for write throughput.

Reference to start from: O'Neil, Cheng, Gawlick and O'Neil, (1996), The log-structured merge-tree.
