---
id: ray-packet-traversal
title: Coherent ray packets
taxonomy: rendering/ray-casting
status: planned
engine: custom
schema: algoglyph.entry/v2
tags:
  - ray packets
  - simd
  - coherence
---

Traces groups of neighbouring rays together through the hierarchy so SIMD lanes share every node test.

Reference to start from: Wald, Slusallek, Benthin, Wagner (2001), Computer Graphics Forum 20(3).
