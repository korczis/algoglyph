---
id: canonical-json-contract-pin
title: Pinning a contract by the hash of its canonical form
taxonomy: security/supply-chain
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - json
  - canonical-form
  - sha-256
  - interface-pinning
---

Serialises an interface description in one fixed form, with keys and tools sorted, hashes it and refuses the interface when the hash differs from the pinned one.

Reference to start from: Rundgren, Jordan and Erdtman (2020), RFC 8785: JSON Canonicalization Scheme (JCS), RFC Editor. <https://doi.org/10.17487/RFC8785>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
