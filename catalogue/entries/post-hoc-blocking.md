---
id: post-hoc-blocking
title: Post-hoc blocking
taxonomy: security/entity-resolution
status: planned
engine: graph
schema: algoglyph.entry/v2
tags:
  - record-linkage
  - blocking
  - connected-components
  - mcmc
---

Splits candidate pairs into small blocks by keeping those with a high cheap match score and taking connected components, so an exact sampler runs only inside blocks.

Reference to start from: McVeigh, Spahn and Murray (2019), Scaling Bayesian Probabilistic Record Linkage with Post-Hoc Blocking: An Application to the California Great Registers, arXiv:1905.05337. <https://arxiv.org/abs/1905.05337>
