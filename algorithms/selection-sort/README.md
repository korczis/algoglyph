---
id: selection-sort
title: Selection sort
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
  - in-place
complexity: n²/2 compares, n − 1 exchanges
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
  - 'Count n(n − 1)/2 comparisons on every input, Already sorted included.'
  - 'See the Array writes stay at most 2(n − 1): at most one exchange per position, two writes each.'
  misconceptions:
  - 'Sorted input makes selection sort faster; it compares exactly as much, and only the writes drop to none.'
algorithm:
  paradigm: incremental
  properties:
    in_place: true
bounds:
  model: 'comparisons and array writes (an exchange is two writes)'
  best: 'n(n − 1)/2 comparisons and no writes (Already sorted)'
  average: 'on every input, n(n − 1)/2 comparisons'
  worst: 'n(n − 1)/2 comparisons and at most 2(n − 1) array writes'
claims:
  - id: quadratic-on-every-input
    statement: >-
      On Random permutation at 128 keys selection sort makes n(n − 1)/2 = 8,128 comparisons, exactly as many as on every other input of that size, Already sorted included.
    readout: Comparisons
    expect: { value: 8128 }
    setup:
      params: { shape: random, n: 128 }
---

Find the smallest remaining key and exchange it into place, left to right.

The shaded band is the unsorted remainder. Every pass scans all of it, so the number of comparisons does not depend on the input at all: try Already sorted and watch it work exactly as hard.

It makes at most n − 1 exchanges, fewer than any other sort here, which is why it still has a use when writes are expensive.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 66 |
| `exchanges` | 7 |
| `n` | 12 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `writes` | 14 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `exchanges`, `n`, `writes`
- a chart of `sorted`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.selection-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/selection-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.selection-sort -` |
| Rhai | `selection_sort(#{ … })` or `invoke("algoglyph.selection-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.selection-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_selection-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
