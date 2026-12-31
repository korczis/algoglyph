---
id: chaperones-algorithm
title: Chaperones algorithm
taxonomy: security/entity-resolution
status: planned
engine: stochastic
schema: algoglyph.entry/v2
tags:
  - microclustering
  - mcmc
  - entity-resolution
  - gibbs-sampling
---

Samples partitions with many tiny clusters by picking two likely related records and reassigning, by Gibbs steps, only the members of their two clusters.

Reference to start from: Betancourt, Zanella, Miller, Wallach, Zaidi and Steorts (2016), Flexible Models for Microclustering with Application to Entity Resolution, Advances in Neural Information Processing Systems 29. <https://papers.nips.cc/paper_files/paper/2016/hash/670e8a43b246801ca1eaca97b3e19189-Abstract.html>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
