---
id: history-tree
title: History tree
taxonomy: security/audit-trails
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - merkle-tree
  - append-only
  - consistency-proof
  - versioning
---

Keeps an append-only log in a versioned Merkle tree that can rebuild any earlier root, so membership and consistency between versions have logarithmic proofs.

Reference to start from: Crosby and Wallach (2009), Efficient Data Structures for Tamper-Evident Logging, 18th USENIX Security Symposium. <https://www.usenix.org/conference/usenixsecurity09/technical-sessions/presentation/efficient-data-structures-tamper-evident>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
