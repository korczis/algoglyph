---
id: bitcask
title: Bitcask
taxonomy: systems/storage
status: planned
engine: hash
schema: algoglyph.entry/v2
tags:
  - log-structured
  - hash index
  - key-value
---

An append-only data file with an in-memory hash index from key to file offset, merged periodically to drop stale values.

Reference to start from: Sheehy, Smith (2010), Bitcask: a log-structured hash table for fast key/value data, Basho.
