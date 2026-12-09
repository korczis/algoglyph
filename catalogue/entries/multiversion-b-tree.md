---
id: multiversion-b-tree
title: Multiversion B-tree
taxonomy: searching/persistent
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - persistence
  - b-tree
  - external memory
---

Partially persistent B-tree whose queries on any version cost the I/Os of an ephemeral B-tree, by version splits and key splits of blocks.

Reference to start from: Becker, Gschwind, Ohler, Seeger and Widmayer (1996), An asymptotically optimal multiversion B-tree, VLDB Journal.
