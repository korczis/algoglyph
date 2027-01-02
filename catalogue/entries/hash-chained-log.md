---
id: hash-chained-log
title: Hash-chained append-only log
taxonomy: security/audit-trails
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - hash-chain
  - append-only
  - tamper-evidence
  - integrity
---

Stores in every log line its number and the hash of the line before, so a changed, removed or inserted line breaks the chain at the next one.

Reference to start from: Haber and Stornetta (1991), How to time-stamp a digital document, Journal of Cryptology 3(2). <https://doi.org/10.1007/bf00196791>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
