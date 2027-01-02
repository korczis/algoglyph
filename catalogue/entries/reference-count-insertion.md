---
id: reference-count-insertion
title: Inserting reference-count operations into functional code
taxonomy: foundations/persistent
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - reference-counting
  - compilers
  - ownership
  - memory-management
---

Adds increments before owned uses and decrements after last uses in a functional program, omitting both where a value is only borrowed or its last use consumes it.

Reference to start from: Ullrich and de Moura (2019), Counting immutable beans: reference counting optimized for purely functional programming, IFL 2019. <https://doi.org/10.1145/3412932.3412935>
