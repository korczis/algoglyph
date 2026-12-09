---
id: progressive-photon-mapping
title: Progressive photon mapping
taxonomy: rendering/global-illumination
status: planned
engine: stochastic
schema: algoglyph.entry/v2
tags:
  - photons
  - consistent
  - progressive
---

Repeats photon passes while shrinking each pixel's gather radius, converging to the exact answer in bounded memory.

Reference to start from: Hachisuka, Ogaki, Jensen (2008), ACM Transactions on Graphics 27(5).
