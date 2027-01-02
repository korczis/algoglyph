---
id: self-reported-counter-audit
title: Plausibility audit of self-reported counters
taxonomy: security/evidence-weighing
status: planned
engine: numeric
schema: algoglyph.entry/v2
tags:
  - fraud-detection
  - time-series
  - heteroscedasticity
  - divisibility
---

Tests whether a published running total looks genuine: its increments should vary more as they grow, not look normal or share a divisor, and should track an independent series.

Reference to start from: Collier, Thomas, Clayton, Hutchings (2019), Booting the Booters: Evaluating the Effects of Police Interventions in the Market for Denial-of-Service Attacks, ACM IMC. <https://doi.org/10.1145/3355369.3355592>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
