---
id: roaring-bitmap
title: Roaring bitmap
taxonomy: searching/succinct
status: planned
engine: array
schema: algoglyph.entry/v2
tags:
  - bitmap
  - compression
  - integers
---

A compressed integer set split into chunks of 65536 keys, each stored as a sorted array, a bitmap or runs.

Reference to start from: Chambi, Lemire, Kaser and Godin, (2016), Better bitmap performance with Roaring bitmaps.
