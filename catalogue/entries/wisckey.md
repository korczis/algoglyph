---
id: wisckey
title: WiscKey key-value separation
taxonomy: systems/storage
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - lsm
  - value log
  - ssd
---

Keeps only keys and value pointers in the LSM tree and appends values to a separate log, cutting compaction I/O.

Reference to start from: Lu, Pillai, Arpaci-Dusseau, Arpaci-Dusseau (2016), WiscKey: separating keys from values in SSD-conscious storage, FAST.
