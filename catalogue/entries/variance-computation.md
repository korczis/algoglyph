---
id: variance-computation
title: Variance of type parameters
taxonomy: foundations/constraints
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - type-systems
  - subtyping
  - variance
  - fixpoint
---

Finds whether each type parameter is covariant, contravariant or invariant by multiplying variances along nesting, combining all uses, and iterating to a fixpoint for recursive types.

Reference to start from: Altidor, Huang and Smaragdakis (2011), Taming the wildcards: combining definition- and use-site variance, PLDI 2011. <https://doi.org/10.1145/1993498.1993569>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
