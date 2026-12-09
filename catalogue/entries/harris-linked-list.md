---
id: harris-linked-list
title: Harris lock-free linked list
taxonomy: searching/concurrent
status: planned
engine: systems
schema: algoglyph.entry/v2
tags:
  - lock-free
  - list
  - cas
---

A lock-free sorted linked list that marks a node's next pointer before unlinking the node with compare-and-swap.

Reference to start from: Harris, (2001), A pragmatic implementation of non-blocking linked-lists.
