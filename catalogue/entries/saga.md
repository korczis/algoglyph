---
id: saga
title: Sagas
taxonomy: systems/transactions
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - long-lived transactions
  - compensation
  - microservices
---

A long transaction split into local steps, each with a compensating action run in reverse if a later step fails.

Reference to start from: Garcia-Molina, Salem (1987), Sagas, SIGMOD.
