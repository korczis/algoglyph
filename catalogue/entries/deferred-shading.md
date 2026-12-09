---
id: deferred-shading
title: Deferred shading
taxonomy: rendering/shading
status: planned
engine: grid
schema: algoglyph.entry/v2
tags:
  - g-buffer
  - real-time
  - lighting
---

Writes normals, depth and material to a G-buffer first, then lights each pixel once per light.

Reference to start from: Saito, Takahashi (1990), SIGGRAPH.
