---
id: permutation-generation
title: Permutation generation
taxonomy: foundations/exhaustive
status: live
engine: custom
sources:
  - id: sedgewick-aic-1990
    ref: Advanced Topics
tags:
  - exhaustive search
  - permutations
complexity: 'n! permutations, one exchange each; amortised O(1) work per step for Heap''s method, O(n) for Johnson–Trotter as written'
interaction: 'Each column is one permutation, and the Items slider sets how many items it holds, so one item more multiplies the columns. The Method menu chooses between exchanging any pair and exchanging neighbours only; where the cells are large enough, a line joins the two that were exchanged.'
related:
  - n-queens
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
  - Generate every permutation of n items, each from the last by one exchange.
  - Compare Heap's method with Johnson–Trotter, whose exchanges are all between neighbours.
bounds:
  model: exchanges
  worst: n! − 1 exchanges for the n! permutations
---

Every permutation of n items, each from the last by one exchange.

Every permutation of n items appears exactly once, each reached from the one before by a single exchange. Each column of the picture is one permutation read top to bottom, coloured by item, and a thin thread joins the two positions exchanged to reach it.

Heap's method exchanges position k with the first position when k is even, or with a position chosen by a per-level counter when k is odd. The Johnson–Trotter method gives every item a direction, moves the largest item that can move one step that way, and reverses the direction of every larger item; all its exchanges are between neighbours, as the readouts show.

There are n! permutations, and n! grows faster than any fixed power cⁿ: exhaustive search over orderings runs out of time long before it runs out of ideas.
