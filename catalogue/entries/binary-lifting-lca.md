---
id: binary-lifting-lca
title: Lowest common ancestor by binary lifting
taxonomy: graphs/trees
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - lca
  - ancestors
  - jump pointers
---

Stores each vertex's 2^k-th ancestors so lowest common ancestor queries take O(log n) jumps.

Reference to start from: Bender, Farach-Colton (2000), The LCA problem revisited, LATIN.
