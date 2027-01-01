---
id: constraint-based-test-generation
title: Generating a test that kills a mutant
taxonomy: security/software-testing
status: planned
engine: graph
schema: algoglyph.entry/v2
tags:
  - mutation-testing
  - test-generation
  - constraint-solving
  - path-conditions
---

Builds constraints that make an input reach a mutated statement and change the program state there, solves them, and runs the input to see whether the output differs too.

Reference to start from: DeMillo and Offutt (1991), Constraint-Based Automatic Test Data Generation, IEEE Transactions on Software Engineering 17(9). <https://doi.org/10.1109/32.92910>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
