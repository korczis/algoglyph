---
id: bully-election
title: Bully election
taxonomy: systems/coordination
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - leader election
  - timeouts
  - ids
---

A process that notices the leader is gone challenges all higher ids; the highest live process declares itself leader.

Reference to start from: Garcia-Molina (1982), Elections in a distributed computing system, IEEE Trans. Computers 31(1).
