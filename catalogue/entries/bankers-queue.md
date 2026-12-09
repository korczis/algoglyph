---
id: bankers-queue
title: Banker's queue
taxonomy: foundations/persistent
status: planned
engine: custom
schema: algoglyph.entry/v2
tags:
  - queue
  - lazy evaluation
  - functional
---

A lazy functional queue that rotates its rear into its front when the rear grows longer, with O(1) amortised cost even under persistence.

Reference to start from: Okasaki (1995), J. Functional Programming 5(4).
