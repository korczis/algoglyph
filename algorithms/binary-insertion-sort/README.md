---
id: binary-insertion-sort
title: Binary insertion sort
taxonomy: sorting/elementary
status: live
engine: array
labs:
  - sorting
sources:
  - id: sedgewick-aic
    ref: "Part 3: Sorting"
tags:
  - sorting
  - quadratic
  - stable
  - binary search
  - in-place
complexity: n lg n compares, n²/4 moves
related:
  - insertion-sort
  - binary-search
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  prerequisites:
  - insertion-sort
  - binary-search
  objectives:
  - 'Find each insertion point by binary search and watch the Comparisons readout fall far below insertion sort''s on the same input.'
  - 'See the Array writes stay those of insertion sort, the inversions plus the keys that move, because every larger key still shifts one place.'
  - 'Count Σ(⌊lg i⌋ + 1) comparisons on Reversed, where every binary search runs its full length.'
  misconceptions:
  - 'Binary search makes insertion sort n log n; it cuts only the comparisons, and the writes stay quadratic.'
algorithm:
  paradigm: incremental
  properties:
    stable: true
    in_place: true
bounds:
  model: 'comparisons and array writes (a shift is one write)'
  best: 'no array writes on Already sorted, and never fewer than Σ_{i=1}^{n−1} ⌊lg i⌋ comparisons'
  average: 'on every input, array writes = inversions + keys that move'
  worst: 'Σ_{i=1}^{n−1} (⌊lg i⌋ + 1) comparisons and n(n − 1)/2 + n − 1 array writes, both on Reversed'
claims:
  - id: reversed-takes-the-top
    statement: >-
      On Reversed at 128 keys binary insertion sort makes Σ (⌊lg i⌋ + 1) = 769 comparisons over i = 1 … 127, the top of its range: every binary search runs its full length.
    readout: Comparisons
    expect: { value: 769 }
    setup:
      params: { shape: reversed, n: 128 }
---

Insertion sort that finds each insertion point by binary search.

Comparisons drop to about n lg n, but every key still has to be moved one place at a time, so the writes stay quadratic: compare the two counters with plain insertion sort.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 29 |
| `n` | 12 |
| `shifts` | 36 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `writes` | 45 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `n`, `shifts`, `writes`
- a chart of `sorted`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.binary-insertion-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/binary-insertion-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.binary-insertion-sort -` |
| Rhai | `binary_insertion_sort(#{ … })` or `invoke("algoglyph.binary-insertion-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.binary-insertion-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_binary-insertion-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
