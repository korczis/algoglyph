---
id: atomic-reference-counting
title: Atomic reference counting (Arc)
taxonomy: systems/coordination
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - reference-counting
  - memory-ordering
  - shared-ownership
  - atomics
---

Shares a heap value among threads with an atomic owner count: cloning adds one, dropping subtracts one, and the last owner synchronises and frees the value.

Reference to start from: Collins (1960), A Method for Overlapping and Erasure of Lists, Communications of the ACM 3(12). <https://doi.org/10.1145/367487.367501>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
