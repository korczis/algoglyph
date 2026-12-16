---
id: shellsort-sedgewick
title: Shellsort, Sedgewick increments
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
complexity: O(n^(4/3)) worst case
related:
  - shellsort-knuth
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites:
  - shellsort-knuth
  objectives:
  - 'Run the insertion passes of the 3h + 1 sequence with the increments 1, 8, 23, 77, 281, … and compare the counters on one input in the lab.'
  - 'Count Σ(n − h) comparisons over its increments h < n and no writes on Already sorted.'
algorithm:
  paradigm: iterative-refinement
bounds:
  model: 'comparisons and array writes (a shift is one write)'
  best: 'Σ (n − h) comparisons over the increments h < n, and no writes (Already sorted)'
  worst: 'O(n^(4/3)) comparisons'
claims:
  - id: sorted-one-comparison-per-key-and-pass
    statement: >-
      On Already sorted at 128 keys Shellsort with Sedgewick's increments writes nothing and makes Σ (n − h) = 403 comparisons over h = 77, 23, 8, 1.
    readout: Comparisons
    expect: { value: 403 }
    setup:
      params: { shape: sorted, n: 128 }
---

Shellsort with the increments 1, 8, 23, 77, 281, … = 4^k + 3·2^(k−1) + 1.

The same insertion passes as 3h + 1, with a sequence whose worst case is provably lower; compare their counters on the same input in the lab.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 1024 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 30 |
| `gaps` | [8, 1] |
| `n` | 12 |
| `shifts` | 19 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `writes` | 29 |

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
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.shellsort-sedgewick) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/shellsort-sedgewick) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.shellsort-sedgewick -` |
| Rhai | `shellsort_sedgewick(#{ … })` or `invoke("algoglyph.shellsort-sedgewick", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.shellsort-sedgewick/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_shellsort-sedgewick` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
