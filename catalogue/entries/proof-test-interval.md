---
id: proof-test-interval
title: How often to test what fails silently
taxonomy: inference/uncertainty
status: planned
engine: numeric
schema: algoglyph.entry/v2
tags:
  - reliability
  - availability
  - inspection
  - exponential-failure
---

Computes the mean availability of a part that fails silently at rate λ and is tested every τ, (1 − e^(−λτ))/(λτ), and picks the longest interval that meets a target.

Reference to start from: Rausand, Barros and Høyland (2020), System Reliability Theory: Models, Statistical Methods, and Applications, 3rd edition, Wiley. <https://doi.org/10.1002/9781119373940>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
