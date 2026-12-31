---
id: cyclic-group-scan-order
title: Visiting an address space through a cyclic multiplicative group
taxonomy: security/network-measurement
status: planned
engine: numeric
schema: algoglyph.entry/v2
tags:
  - primitive-root
  - modular-arithmetic
  - permutation
  - address-space
---

Steps through every nonzero 32-bit address once in a scattered order by repeatedly multiplying by a primitive root modulo the prime 2^32 + 15, keeping only three numbers of state.

Reference to start from: Durumeric, Wustrow, Halderman (2013), ZMap: Fast Internet-wide Scanning and Its Security Applications, USENIX Security. <https://www.usenix.org/conference/usenixsecurity13/technical-sessions/paper/durumeric>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
