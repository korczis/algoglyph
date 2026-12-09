---
id: b-link-tree
title: B-link tree
taxonomy: searching/external
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - b-tree
  - concurrency
  - locking
---

A B-tree with right-sibling links, so searches proceed concurrently with node splits under minimal locking.

Reference to start from: Lehman and Yao, (1981), Efficient locking for concurrent operations on B-trees.
