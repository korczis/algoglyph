---
id: sparse-merkle-tree
title: Sparse Merkle tree
taxonomy: systems/integrity
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - merkle
  - non-membership
  - authenticated map
---

A Merkle tree over all 2^256 keys where empty subtrees hash to constants, giving proofs of inclusion and of absence.

Reference to start from: Dahlberg, Pulls, Peeters (2016), Efficient sparse Merkle trees, NordSec.
