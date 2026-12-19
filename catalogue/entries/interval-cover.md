---
id: interval-cover
title: Does a union of intervals cover a window
taxonomy: foundations/prefix-sums
status: planned
engine: custom
schema: algoglyph.entry/v2
tags:
  - intervals
  - coverage
  - online
---

Takes closed intervals one at a time, in any order, and answers after each whether their union
covers a fixed window: intervals that start beyond the covered prefix wait in an ordered map, and
the prefix advances through every waiting interval it reaches, so each interval is absorbed once.

Reference to start from: Klee's measure problem in one dimension (Klee, 1977, American Mathematical
Monthly 84(4)). Consumer: Grand Finale's evaluator, which decides whether healthy channel reports
cover an answer window (github.com/korczis/grand-finale, the evaluator of gf-engine).
