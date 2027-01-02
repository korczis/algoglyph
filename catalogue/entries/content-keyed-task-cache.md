---
id: content-keyed-task-cache
title: Content-keyed task cache with resume
taxonomy: systems/caching
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - workflow
  - memoisation
  - content-hash
  - resume
---

Hashes everything that defines a pipeline step, such as script, inputs and container, and reuses an earlier result under that key if it succeeded and its outputs still exist.

Reference to start from: Di Tommaso et al. (2017), Nextflow Enables Reproducible Computational Workflows, Nature Biotechnology 35(4). <https://doi.org/10.1038/nbt.3820>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
