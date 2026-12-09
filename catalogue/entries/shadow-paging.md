---
id: shadow-paging
title: Shadow paging
taxonomy: systems/storage
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - recovery
  - atomic commit
  - page table
---

Writes modified pages to new locations and commits by atomically switching the page table root.

Reference to start from: Lorie (1977), Physical integrity in a large segmented database, ACM TODS 2(1).
