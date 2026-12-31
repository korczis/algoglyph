---
id: cargo-dependency-resolution
title: Dependency resolution by backtracking with unification
taxonomy: security/supply-chain
status: planned
engine: graph
schema: algoglyph.entry/v2
tags:
  - dependency-resolution
  - backtracking
  - semantic-versioning
  - unification
---

Chooses package versions that satisfy every requirement, sharing one version per compatible range where it can, trying preferred versions first and backtracking on conflict.

Reference to start from: The Cargo Book, chapter Dependency Resolution, The Rust Project. <https://doc.rust-lang.org/cargo/reference/resolver.html>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
