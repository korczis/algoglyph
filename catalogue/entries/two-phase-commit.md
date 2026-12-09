---
id: two-phase-commit
title: Two-phase commit
taxonomy: systems/transactions
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - atomic commit
  - coordinator
  - blocking
---

A coordinator asks every participant to prepare and commits only if all vote yes; a coordinator crash can block participants.

Reference to start from: Gray (1978), Notes on data base operating systems, LNCS 60.
