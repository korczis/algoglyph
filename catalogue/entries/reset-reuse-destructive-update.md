---
id: reset-reuse-destructive-update
title: In-place update of unshared values (reset and reuse)
taxonomy: foundations/persistent
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - reference-counting
  - in-place-update
  - functional-programming
  - memory-reuse
---

Pairs a dead constructor cell with a later allocation of the same size and overwrites the cell in place at run time when its reference count is one, allocating otherwise.

Reference to start from: Ullrich and de Moura (2019), Counting immutable beans: reference counting optimized for purely functional programming, IFL 2019. <https://doi.org/10.1145/3412932.3412935>
