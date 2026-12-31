---
id: temporal-false-positive-estimate
title: False positive estimate by later contradiction
taxonomy: security/detection
status: planned
engine: array
schema: algoglyph.entry/v2
tags:
  - false-positive
  - backtesting
  - ground-truth
  - heuristic-evaluation
---

Estimates how often a rule errs without ground truth by replaying events in time order and counting decisions that later events contradict.

Reference to start from: Meiklejohn, Pomarole, Jordan, Levchenko, McCoy, Voelker and Savage (2013), A fistful of bitcoins: characterizing payments among men with no names, IMC 2013. <https://doi.org/10.1145/2504730.2504747>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
