---
id: comb-sort
title: Comb sort
taxonomy: sorting/elementary
status: live
engine: array
labs:
  - sorting
sources:
  - id: dobosiewicz-1980
    ref: the original proposal
  - id: knuth-taocp-3
    ref: "5.2.2 Sorting by exchanging"
  - id: sedgewick-1996
    ref: h-bubble variants among Shellsort's relatives
tags:
  - sorting
  - exchange
  - gaps
  - in-place
complexity: n log n best, average unknown, n² worst; extra space 1
related:
  - bubble-sort
  - shaker-sort
  - shellsort-knuth
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites:
  - bubble-sort
  objectives:
  - 'Watch long exchanges across a wide gap give way to short ones as the gap shrinks by the factor 1.3.'
  - 'Count on Already sorted one pass of n − g comparisons per gap g and no writes at all.'
  - 'Count the passes in the Phase readout, one per gap, and the extra passes at gap 1 that the final bubble phase needs.'
  misconceptions:
  - 'The shrink factor 1.3 is an analysed optimum; it is a common empirical choice.'
algorithm:
  paradigm: iterative-refinement
  properties:
    stable: false
    in_place: true
    comparison_based: true
bounds:
  model: 'comparisons, array writes (an exchange is two writes) and passes (the Phase readout)'
  best: 'no writes on Already sorted, and n − g comparisons for each gap g = ⌊10g/13⌋ from g = n down to 1'
  average: 'unknown (no analysis)'
  worst: 'O(n²), from the passes with gap 1'
claims:
  - id: sorted-one-pass-per-gap
    statement: >-
      On Already sorted at 128 keys comb sort writes nothing and makes Σ (n − g) = 1,400 comparisons, one pass for each of the 14 gaps g = ⌊10g/13⌋ from 128 down to 1.
    readout: Comparisons
    expect: { value: 1400 }
    setup:
      params: { shape: sorted, n: 128 }
---

Bubble sort over keys a gap apart: compare and exchange pairs h positions away, shrink h by a constant factor after each pass, and finish with ordinary bubble passes once h reaches 1.

The gap exists for the turtles. Bubble sort moves a small key near the right end one place per pass; one exchange across a gap of h removes many inversions at once, the same idea Shellsort applies with full insertion sorts at each gap. Start with Random permutation at n = 64 and watch the long early exchanges give way to short ones.

The shrink factor 1.3 that most implementations use is a common choice, not an analysed result. Passes with a gap above 1 are logarithmic in number, so Already sorted costs on the order of n log n comparisons and no exchanges; the quadratic upper bound comes only from the final bubble phase.

There is no known average-case analysis: Sedgewick's survey lists variants that replace each h-sort with a single bubble-type pass among the relatives of Shellsort whose average behaviour is known only from experiments. Exchanges across a gap can jump over an equal key, so comb sort is not stable; compare it in the lab against both bubble sort and Shellsort to place it between them.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 512 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 58 |
| `exchanges` | 17 |
| `gaps` | [9, 6, 4, 3, … 7 items] |
| `n` | 12 |
| `passes` | 7 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `writes` | 34 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `exchanges`, `n`, `passes`, `writes`
- a chart of `gaps`
- a chart of `sorted`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.comb-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/comb-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.comb-sort -` |
| Rhai | `comb_sort(#{ … })` or `invoke("algoglyph.comb-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.comb-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_comb-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
