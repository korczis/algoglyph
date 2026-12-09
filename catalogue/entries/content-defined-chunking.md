---
id: content-defined-chunking
title: Content-defined chunking
taxonomy: systems/integrity
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - deduplication
  - rolling hash
  - chunking
---

Cuts data where a rolling hash of the last bytes hits a pattern, so an insertion shifts only nearby chunk boundaries.

Reference to start from: Muthitacharoen, Chen, Mazières (2001), A low-bandwidth network file system, SOSP.
