---
id: fnv-1a-hash
title: FNV-1a hash
taxonomy: searching/hashing
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - hashing
  - non-cryptographic
  - xor-multiply
  - byte-stream
---

Hashes a byte string by starting from a fixed offset and, for every byte, XORing it into the state and multiplying by a fixed prime modulo a power of two.

Reference to start from: Noll, Vo, Eastlake and Hansen (2026), The FNV Non-Cryptographic Hash Algorithm, RFC 9923. <https://www.rfc-editor.org/rfc/rfc9923>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
