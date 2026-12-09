---
id: exponential-search
title: Exponential search
taxonomy: searching/elementary
status: planned
engine: array
schema: algoglyph.entry/v2
tags:
  - search
  - galloping
  - unbounded
---

Doubling the probe index until it passes the key, then binary search in the last interval; cost grows with the key's position.

Reference to start from: Bentley and Yao, (1976), An almost optimal algorithm for unbounded searching.
