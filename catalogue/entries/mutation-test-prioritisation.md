---
id: mutation-test-prioritisation
title: Ordering tests by the mutants they kill
taxonomy: security/software-testing
status: planned
engine: array
schema: algoglyph.entry/v2
tags:
  - mutation-testing
  - test-prioritisation
  - greedy
  - regression-testing
---

Orders tests greedily so that each next one kills the most mutants still alive, which tends to reveal faults early; stopping when none remain gives a smaller suite.

Reference to start from: Rothermel, Untch, Chu and Harrold (2001), Prioritizing Test Cases for Regression Testing, IEEE Transactions on Software Engineering 27(10). <https://doi.org/10.1109/32.962562>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
