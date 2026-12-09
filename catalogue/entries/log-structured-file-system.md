---
id: log-structured-file-system
title: Log-structured file system
taxonomy: systems/storage
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - file system
  - sequential writes
  - cleaning
---

Writes all changes sequentially to a log on disk and reclaims space with a segment cleaner.

Reference to start from: Rosenblum, Ousterhout (1992), The design and implementation of a log-structured file system, ACM TOCS 10(1).
