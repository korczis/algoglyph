---
id: capability-derivation-revocation
title: Revocation through a capability derivation tree
taxonomy: security/access-control
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - capabilities
  - revocation
  - derivation-tree
  - microkernel
---

Revokes a capability by walking the tree that records which capability was derived from which and deleting all its descendants, after which the memory can be reused.

Reference to start from: Klein et al. (2009), seL4: Formal Verification of an OS Kernel, SOSP 2009. <https://doi.org/10.1145/1629575.1629596>
