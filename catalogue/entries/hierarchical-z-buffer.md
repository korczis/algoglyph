---
id: hierarchical-z-buffer
title: Hierarchical z-buffer
taxonomy: rendering/visibility
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - occlusion culling
  - depth pyramid
  - octree
---

Tests octree boxes against a depth pyramid to reject whole hidden regions of the scene before drawing them.

Reference to start from: Greene, Kass, Miller (1993), SIGGRAPH.
