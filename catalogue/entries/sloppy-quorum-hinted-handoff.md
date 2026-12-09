---
id: sloppy-quorum-hinted-handoff
title: Sloppy quorum and hinted handoff
taxonomy: systems/replication
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - dynamo
  - availability
  - quorums
---

Writes go to the first N healthy nodes on the ring; a stand-in keeps a hint and hands the data back when the owner returns.

Reference to start from: DeCandia et al. (2007), Dynamo: Amazon's highly available key-value store, SOSP.
