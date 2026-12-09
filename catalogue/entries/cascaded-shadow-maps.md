---
id: cascaded-shadow-maps
title: Cascaded shadow maps
taxonomy: rendering/shadows
status: planned
engine: grid
schema: algoglyph.entry/v2
tags:
  - shadow map
  - cascades
  - resolution
---

Splits the view frustum by depth and gives each slice its own shadow map, so near shadows get more texels.

Reference to start from: Zhang, Sun, Xu, Lun (2006), ACM VRCIA (Parallel-split shadow maps).
