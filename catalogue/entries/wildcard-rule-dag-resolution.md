---
id: wildcard-rule-dag-resolution
title: Backward-chaining resolution of file rules to a job graph
taxonomy: systems/scheduling
status: planned
engine: graph
schema: algoglyph.entry/v2
tags:
  - workflow
  - dependency-graph
  - pattern-matching
  - backward-chaining
---

Starts from the wanted files, matches each against the output patterns of rules, fills the matched wildcards into the inputs and recurses to build an acyclic graph of jobs.

Reference to start from: Köster and Rahmann (2012), Snakemake - a Scalable Bioinformatics Workflow Engine, Bioinformatics 28(19). <https://doi.org/10.1093/bioinformatics/bts480>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
