---
id: lbvh
title: Linear BVH
taxonomy: rendering/ray-casting
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - bvh
  - morton code
  - parallel
---

Builds a BVH in parallel by sorting primitives on Morton codes and splitting where the code's leading bit changes.

Reference to start from: Lauterbach et al. (2009), Computer Graphics Forum 28(2).
