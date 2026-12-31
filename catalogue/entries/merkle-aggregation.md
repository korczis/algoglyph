---
id: merkle-aggregation
title: Merkle aggregation
taxonomy: security/audit-trails
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - merkle-tree
  - range-query
  - completeness-proof
  - monoid
---

Combines event attributes up a Merkle tree and hashes them into its nodes, so the answer to a query can be proved complete as well as correct.

Reference to start from: Crosby and Wallach (2009), Efficient Data Structures for Tamper-Evident Logging, 18th USENIX Security Symposium. <https://www.usenix.org/conference/usenixsecurity09/technical-sessions/presentation/efficient-data-structures-tamper-evident>
