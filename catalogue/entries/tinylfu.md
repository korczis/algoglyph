---
id: tinylfu
title: TinyLFU admission
taxonomy: systems/caching
status: planned
engine: stochastic
schema: algoglyph.entry/v2
tags:
  - cache admission
  - sketch
  - frequency
---

Admits a new item only if a compact approximate frequency sketch says it is used more than the eviction victim.

Reference to start from: Einziger, Friedman, Manes (2017), TinyLFU: a highly efficient cache admission policy, ACM TOS 13(4).
