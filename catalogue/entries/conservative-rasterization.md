---
id: conservative-rasterization
title: Conservative rasterization
taxonomy: rendering/rasterization
status: planned
engine: grid
schema: algoglyph.entry/v2
tags:
  - raster
  - coverage
  - voxelisation
---

Marks every pixel a triangle touches at all, not just those whose centre it covers, by enlarging the triangle.

Reference to start from: Hasselgren, Akenine-Möller, Ohlsson (2005), GPU Gems 2, ch. 42.
