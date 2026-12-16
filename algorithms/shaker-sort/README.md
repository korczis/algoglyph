---
id: shaker-sort
title: Cocktail shaker sort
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
  - bidirectional
  - in-place
complexity: n²/2 compares worst case
related:
  - bubble-sort
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  prerequisites:
  - bubble-sort
  objectives:
  - 'Watch both ends of the band move to the last exchange of their pass, so a turtle travels left in a single backward pass.'
  - 'Read the Array writes as twice the inversions, exactly as in bubble sort; only the comparisons change.'
  - 'Count n − 1 comparisons on Already sorted and n(n − 1)/2 on Reversed.'
  misconceptions:
  - 'Shaking in both directions saves exchanges; each exchange still removes one inversion, and only comparisons are saved.'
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
  - id: sorted-one-pass
    statement: >-
      On Already sorted at 128 keys cocktail shaker sort makes n − 1 = 127 comparisons and no write: the first pass exchanges nothing and ends the sort.
    readout: Comparisons
    expect: { value: 127 }
    setup:
      params: { shape: sorted, n: 128 }
---

Bubble sort that alternates direction, so small keys travel left as fast as large keys travel right.

The band shrinks from both ends, each end moving to the last exchange it saw. Organ pipe input shows the turtles it rescues.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 53 |
| `exchanges` | 36 |
| `n` | 12 |
| `passes` | 4 |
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
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.shaker-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/shaker-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.shaker-sort -` |
| Rhai | `shaker_sort(#{ … })` or `invoke("algoglyph.shaker-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.shaker-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_shaker-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
