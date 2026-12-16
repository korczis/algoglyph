---
id: bubble-sort
title: Bubble sort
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
  - in-place
complexity: n²/2 compares worst case
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
  - 'Count n − 1 comparisons and no writes on Already sorted, where the first pass makes no exchange and the run stops.'
  - 'Read the Array writes as twice the inversions of the input: each exchange of neighbours removes exactly one.'
  - 'Watch a small key near the right end, a turtle, move only one place per pass.'
  misconceptions:
  - 'The early exit makes bubble sort competitive; it helps only on nearly sorted input, and elsewhere insertion sort is faster.'
algorithm:
  paradigm: iterative-refinement
  properties:
    stable: true
    in_place: true
bounds:
  model: 'comparisons and array writes (an exchange is two writes)'
  best: 'n − 1 comparisons and no writes (Already sorted)'
  average: 'on every input, array writes = 2 × inversions'
  worst: 'n(n − 1)/2 comparisons and n(n − 1) array writes (Reversed)'
claims:
  - id: reversed-writes-twice-the-inversions
    statement: >-
      On Reversed at 128 keys bubble sort makes 2 × inversions = n(n − 1) = 16,256 array writes: each of the 8,128 inversions is removed by one exchange of two writes.
    readout: Array writes
    expect: { value: 16256 }
    setup:
      params: { shape: reversed, n: 128 }
---

Exchange neighbours that are out of order, pass after pass, until a pass changes nothing.

Each pass carries the largest remaining key to the end of the band; small keys near the end ("turtles") move only one place per pass.

The early exit makes it linear on sorted input, and it is still slower than insertion sort on everything else.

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
| `exchanges` | 36 |
| `n` | 12 |
| `passes` | 11 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `writes` | 72 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `exchanges`, `n`, `passes`, `writes`
- a chart of `sorted`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bubble-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/bubble-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.bubble-sort -` |
| Rhai | `bubble_sort(#{ … })` or `invoke("algoglyph.bubble-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.bubble-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_bubble-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
