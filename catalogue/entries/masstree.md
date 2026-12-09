---
id: masstree
title: Masstree
taxonomy: searching/concurrent
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - concurrency
  - trie
  - b+ tree
---

A trie of B+ trees keyed by 8-byte key slices, with optimistic lock-free reads and fine-grained locking for writes on multicore machines.

Reference to start from: Mao, Kohler and Morris (2012), Cache craftiness for fast multicore key-value storage, EuroSys.
