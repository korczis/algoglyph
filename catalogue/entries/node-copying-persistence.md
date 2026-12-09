---
id: node-copying-persistence
title: Node-copying persistence
taxonomy: searching/persistent
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - persistence
  - versions
  - amortised
---

Persistence with spare modification slots per node, copying a node only when they fill, for O(1) amortised space per update.

Reference to start from: Driscoll, Sarnak, Sleator and Tarjan, (1989), Making data structures persistent.
