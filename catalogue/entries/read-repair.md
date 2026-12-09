---
id: read-repair
title: Read repair
taxonomy: systems/replication
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - eventual consistency
  - repair
  - dynamo
---

A read that sees stale replicas writes the newest version back to them, converging copies on the read path.

Reference to start from: DeCandia et al. (2007), Dynamo: Amazon's highly available key-value store, SOSP.
