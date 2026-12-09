---
id: wait-die-wound-wait
title: Wait-die and wound-wait
taxonomy: systems/transactions
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - deadlock prevention
  - timestamps
  - locking
---

Deadlock prevention by transaction age: older transactions wait for or preempt younger ones, so no cycle can form.

Reference to start from: Rosenkrantz, Stearns, Lewis (1978), System level concurrency control for distributed database systems, ACM TODS 3(2).
