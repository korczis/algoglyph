---
id: sharded-permutation-scan
title: Stateless sharding, pause and resume of a permuted sweep
taxonomy: security/network-measurement
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - sharding
  - permutation
  - stateless
  - resumable
---

Splits a shuffled sweep among n workers by giving worker k every n-th index of one shared permutation, so the seed and a single counter are enough to pause and resume.

Reference to start from: Graham, masscan: mass IP port scanner, README and src/main.c. <https://github.com/robertdavidgraham/masscan>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
