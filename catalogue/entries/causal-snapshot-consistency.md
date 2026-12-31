---
id: causal-snapshot-consistency
title: Causal consistency test of a memory snapshot
taxonomy: security/provenance-forensics
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - forensics
  - vector-clock
  - snapshot
  - causality
---

Uses one vector clock per memory region to check that a snapshot copied region by region holds the cause of every effect it shows.

Reference to start from: Vömel, Freiling (2012), Correctness, atomicity, and integrity: Defining criteria for forensically-sound memory acquisition, Digital Investigation 9. <https://doi.org/10.1016/j.diin.2012.04.005>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
