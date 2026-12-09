---
id: write-ahead-log
title: Write-ahead logging
taxonomy: systems/storage
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - durability
  - logging
  - recovery
---

A change is appended to a durable log before the data pages are written, so a crash can be redone or undone from the log.

Reference to start from: Gray, Reuter (1992), Transaction Processing: Concepts and Techniques, Morgan Kaufmann.
