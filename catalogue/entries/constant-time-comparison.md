---
id: constant-time-comparison
title: Constant-time comparison of secrets
taxonomy: security/access-control
status: planned
engine: array
schema: algoglyph.entry/v2
tags:
  - timing-attack
  - side-channel
  - byte-comparison
  - cryptography
---

Compares two equal-length byte strings by OR-ing the XOR of every byte pair and testing the result only at the end, so timing does not reveal where they differ.

Reference to start from: NaCl: Networking and Cryptography library (2010), String comparison: crypto_verify, library documentation. <https://nacl.cr.yp.to/verify.html>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
