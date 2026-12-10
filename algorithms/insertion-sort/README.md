---
id: insertion-sort
title: Insertion sort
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
  - adaptive
  - in-place
complexity: about n²/4 compares on random keys, n on sorted
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
  - 'Count n − 1 comparisons and no writes on Already sorted, and n(n − 1)/2 comparisons on Reversed.'
  - 'Read the Array writes as the inversions plus the keys that move: one shift per inversion and one write that drops each moved key into its slot.'
  - 'Watch Nearly sorted finish almost at once, since the work follows the inversions.'
  misconceptions:
  - 'Insertion sort is quadratic on every input; on nearly sorted input its work is close to linear.'
algorithm:
  paradigm: incremental
  properties:
    stable: true
    in_place: true
bounds:
  model: 'comparisons and array writes (a shift is one write)'
  best: 'n − 1 comparisons and no writes (Already sorted)'
  average: 'on every input, array writes = inversions + keys that move, and inversions ≤ comparisons ≤ inversions + n − 1'
  worst: 'n(n − 1)/2 comparisons and n(n − 1)/2 + n − 1 array writes (Reversed)'
claims:
  - id: sorted-is-linear
    statement: >-
      On Already sorted at 128 keys insertion sort makes n − 1 = 127 comparisons and no write: each key is compared once with its left neighbour and stays where it is.
    readout: Comparisons
    expect: { value: 127 }
    setup:
      params: { shape: sorted, n: 128 }
---

Take each key in turn and slide it left into the sorted prefix.

Larger keys move one place right to make room, so the work is the number of inversions: Nearly sorted finishes almost at once, Reversed is the worst case.

Equal keys never pass each other, so it is stable; it is the sort quicksort and mergesort hand their small subfiles to.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [5, 2, 9, 1, … 10 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 26 |
| `n` | 10 |
| `shifts` | 19 |
| `sorted` | [1, 2, 3, 4, … 10 items] |
| `steps` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }, … 9 items] |
| `writes` | 27 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `n`, `shifts`, `writes`
- a chart of `sorted`
- a table of `steps` (["comparisons", "key", "shifts", "slot", "step"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.insertion-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/insertion-sort) |
| CLI | `echo '{"keys":[5,2,9,1,5,6,3,8,7,4]}' \| just capabilities invoke algoglyph.insertion-sort -` |
| Rhai | `insertion_sort(#{ … })` or `invoke("algoglyph.insertion-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.insertion-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_insertion-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
