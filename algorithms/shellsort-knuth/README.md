---
id: shellsort-knuth
title: Shellsort, 3h + 1 increments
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
  - shellsort
  - in-place
  - increments
complexity: O(n^(3/2)) worst case for this sequence
related:
  - insertion-sort
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites:
  - insertion-sort
  objectives:
  - 'Watch each h-sort move keys h places at a time, leaving the final 1-sort little to do.'
  - 'Count Σ(n − h) comparisons over the increments h < n and no writes on Already sorted.'
  - 'Measure the growth of the counters in the lab, the honest test of an increment sequence.'
  misconceptions:
  - 'The average case of the 3h + 1 sequence is proved; there is no proof of it, only of the worst case.'
algorithm:
  paradigm: iterative-refinement
  properties:
    in_place: true
bounds:
  model: 'comparisons and array writes (a shift is one write)'
  best: 'Σ (n − h) comparisons over the increments h < n, and no writes (Already sorted)'
  worst: 'O(n^(3/2)) comparisons'
claims:
  - id: sorted-one-comparison-per-key-and-pass
    statement: >-
      On Already sorted at 128 keys Shellsort with Knuth's increments writes nothing and makes Σ (n − h) = 461 comparisons over h = 121, 40, 13, 4, 1.
    readout: Comparisons
    expect: { value: 461 }
    setup:
      params: { shape: sorted, n: 128 }
---

Insertion sort on keys h apart, for h = …, 40, 13, 4, 1: Knuth's increments.

Each h-sort moves keys far in few steps, so the final 1-sort (plain insertion sort) finds almost nothing left to do.

The measured growth exponent in the lab is the honest test of an increment sequence: there is no proof of its average case.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 1024 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 28 |
| `gaps` | [4, 1] |
| `n` | 12 |
| `shifts` | 15 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `writes` | 26 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `n`, `shifts`, `writes`
- a chart of `gaps`
- a chart of `sorted`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.shellsort-knuth) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/shellsort-knuth) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.shellsort-knuth -` |
| Rhai | `shellsort_knuth(#{ … })` or `invoke("algoglyph.shellsort-knuth", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.shellsort-knuth/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_shellsort-knuth` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
