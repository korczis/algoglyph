---
id: rainbow-table
title: Rainbow table
taxonomy: strings/cryptology
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - time-memory-tradeoff
  - hash-chains
  - preimage
  - password-hashing
---

Stores only the ends of long chains that alternate a hash with a different reduction function per column, and rebuilds a chain to invert a hash; salts defeat it.

Reference to start from: Oechslin (2003), Making a Faster Cryptanalytic Time-Memory Trade-Off, CRYPTO 2003. <https://doi.org/10.1007/978-3-540-45146-4_36>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
