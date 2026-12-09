---
id: sweep-and-prune
title: Sweep and prune
taxonomy: geometry/intersection
status: planned
engine: geometry
schema: algoglyph.entry/v2
tags:
  - collision
  - broad phase
  - sorting
---

Sorts box endpoints along each axis and keeps the overlapping pairs, updating cheaply as objects move a little.

Reference to start from: Cohen, Lin, Manocha, Ponamgi (1995), I-COLLIDE, ACM I3D.
