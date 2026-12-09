---
id: jump-consistent-hash
title: Jump consistent hash
taxonomy: systems/placement
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - consistent hashing
  - buckets
  - stateless
---

Maps a key to one of n buckets with no memory and minimal movement when n grows, by jumping forward with a seeded generator.

Reference to start from: Lamping, Veach (2014), A fast, minimal memory, consistent hash algorithm, arXiv 1406.2294.
