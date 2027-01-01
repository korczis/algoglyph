---
id: provable-safe-deletion
title: Provable safe deletion from a log
taxonomy: security/audit-trails
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - merkle-tree
  - retention
  - deletion-proof
  - audit-log
---

Drops log events that a retention rule does not protect and leaves hashed attribute stubs that later prove each deletion was allowed.

Reference to start from: Crosby and Wallach (2009), Efficient Data Structures for Tamper-Evident Logging, 18th USENIX Security Symposium. <https://www.usenix.org/conference/usenixsecurity09/technical-sessions/presentation/efficient-data-structures-tamper-evident>
