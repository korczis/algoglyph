---
id: timestamp-staleness-rebuild
title: Rebuild rule by file timestamps
taxonomy: systems/scheduling
status: planned
engine: graph
schema: algoglyph.entry/v2
tags:
  - incremental-build
  - file-timestamps
  - dependency-graph
  - make
---

Visits jobs in dependency order and runs one only if an output is missing or older than an input, or if one of its inputs is about to be rebuilt.

Reference to start from: Feldman (1979), Make - A Program for Maintaining Computer Programs, Software: Practice and Experience 9(4). <https://doi.org/10.1002/spe.4380090402>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
