---
id: typestate-tracking
title: Typestate tracking
taxonomy: foundations/constraints
status: planned
engine: graph
schema: algoglyph.entry/v2
tags:
  - dataflow-analysis
  - static-checking
  - program-states
  - lattices
---

Tracks the state of each variable through a program's flow graph, takes the greatest lower bound where paths join, and rejects operations the current state does not allow.

Reference to start from: Strom and Yemini (1986), Typestate: A programming language concept for enhancing software reliability, IEEE Transactions on Software Engineering SE-12. <https://doi.org/10.1109/TSE.1986.6312929>
