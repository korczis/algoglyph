---
id: hash-modulo-self-reference
title: Hashing content modulo self-references
taxonomy: security/supply-chain
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - content-addressing
  - self-reference
  - sha-256
  - hash-rewriting
---

Computes a content address for a file that contains its own address: blanks each occurrence, hashes the content with their offsets, then writes the final address back in.

Reference to start from: Dolstra (2006), The Purely Functional Software Deployment Model, PhD thesis, Utrecht University, section 6.3. <https://edolstra.github.io/pubs/phd-thesis.pdf>
