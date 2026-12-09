---
id: bw-tree
title: Bw-tree
taxonomy: searching/external
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - b-tree
  - latch-free
  - flash
---

A latch-free B-tree that applies updates as delta records via compare-and-swap through a page mapping table.

Reference to start from: Levandoski, Lomet and Sengupta, (2013), The Bw-tree: a B-tree for new hardware platforms.
