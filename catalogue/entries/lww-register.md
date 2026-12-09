---
id: lww-register
title: Last-writer-wins register
taxonomy: systems/replication
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - crdt
  - register
  - timestamps
---

A replicated register whose merge keeps the value with the highest timestamp, breaking ties by replica id.

Reference to start from: Shapiro, Preguiça, Baquero, Zawirski (2011), Conflict-free replicated data types, SSS.
