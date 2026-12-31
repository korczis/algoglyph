---
id: mutant-schemata
title: "Mutant schemata: all mutants in one program"
taxonomy: security/software-testing
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - mutation-testing
  - metaprogram
  - compilation
  - runtime-switch
---

Compiles all mutants into one program whose every changeable operator consults a global switch, so that a mutant is chosen at run time without recompiling.

Reference to start from: Untch, Offutt and Harrold (1993), Mutation Analysis Using Mutant Schemata, ISSTA 1993. <https://doi.org/10.1145/154183.154265>
