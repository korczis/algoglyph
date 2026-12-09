---
id: leveled-compaction
title: Leveled compaction
taxonomy: systems/storage
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - lsm
  - compaction
  - read amplification
---

Each LSM level holds non-overlapping files about ten times larger than the last; a file merges into the overlapping ones below.

Reference to start from: Ghemawat, Dean (2011), LevelDB implementation notes, google/leveldb.
