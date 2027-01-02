---
id: rooted-store-garbage-collection
title: Garbage collection from roots over a component store
taxonomy: systems/storage
status: planned
engine: graph
schema: algoglyph.entry/v2
tags:
  - garbage-collection
  - reachability
  - topological-sort
  - package-management
---

Marks every stored component reachable by references from registered roots and deletes the rest, each one before those it refers to, so an interrupted run stays consistent.

Reference to start from: Dolstra (2006), The Purely Functional Software Deployment Model, PhD thesis, Utrecht University, section 5.6. <https://edolstra.github.io/pubs/phd-thesis.pdf>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
