---
id: three-phase-commit
title: Three-phase commit
taxonomy: systems/transactions
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - atomic commit
  - non-blocking
  - pre-commit
---

Adds a pre-commit phase so participants can finish without the coordinator, non-blocking under crash failures and bounded delays.

Reference to start from: Skeen (1981), Nonblocking commit protocols, SIGMOD.
