---
id: chain-replication
title: Chain replication
taxonomy: systems/replication
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - replication
  - chain
  - strong consistency
---

Writes enter at the head and flow down a chain of replicas; reads are served by the tail for strong consistency.

Reference to start from: van Renesse, Schneider (2004), Chain replication for supporting high throughput and availability, OSDI.
