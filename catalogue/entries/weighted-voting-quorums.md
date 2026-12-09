---
id: weighted-voting-quorums
title: Weighted voting quorums
taxonomy: systems/replication
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - quorums
  - voting
  - consistency
---

Replicas hold votes; reads need r votes and writes w votes with r + w greater than the total, so every read sees the latest write.

Reference to start from: Gifford (1979), Weighted voting for replicated data, SOSP.
