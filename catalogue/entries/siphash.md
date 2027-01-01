---
id: siphash
title: SipHash keyed hash
taxonomy: searching/hashing
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - keyed-hash
  - pseudorandom-function
  - add-rotate-xor
  - hash-flooding
---

Hashes short messages under a 128-bit key by mixing 8-byte blocks into four 64-bit words with add, rotate and XOR rounds, making hash-table collisions hard to craft.

Reference to start from: Aumasson and Bernstein (2012), SipHash: A Fast Short-Input PRF, INDOCRYPT 2012, LNCS 7668. <https://doi.org/10.1007/978-3-642-34931-7_28>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
