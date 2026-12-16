---
id: library-sort
title: Library sort
taxonomy: sorting/elementary
status: live
engine: array
labs:
  - sorting
sources:
  - id: bender-2006
    ref: the journal version and its analysis
  - id: bender-2004
    ref: the original preprint
  - id: knuth-taocp-3
    ref: "5.2.1 Sorting by insertion"
tags:
  - sorting
  - insertion
  - gaps
  - online
complexity: n log n with high probability; extra space (1 + ε) n
related:
  - binary-insertion-sort
  - insertion-sort
  - two-way-insertion-sort
schema: algoglyph.entry/v2
pedagogy:
  difficulty: advanced
  prerequisites:
  - binary-insertion-sort
  objectives:
  - 'Watch the auxiliary strip: each key is placed by binary search and shifts only as far as the nearest gap.'
  - 'See the shelf spread out again after 1, 2, 4, 8 and further powers of two insertions, one phase each in the Phase readout.'
  - 'Count exactly n array writes on every input: every shift is an auxiliary write, and the array is written only by the final copy.'
  misconceptions:
  - 'Library sort is n log n on every input; the published bound holds with high probability, not deterministically.'
algorithm:
  paradigm: incremental
  properties:
    in_place: false
    comparison_based: true
bounds:
  model: 'comparisons, array writes and auxiliary writes (a shift on the shelf is one auxiliary write), and rebalancing phases (the Phase readout)'
  average: 'on every input, exactly n array writes and ⌊lg(n − 1)⌋ + 1 rebalancing phases'
claims:
  - id: n-writes-the-copy-back
    statement: >-
      On Random permutation at 128 keys library sort makes exactly n = 128 array writes, as on every input of that size: the keys reach the array only in the copy back from its gapped auxiliary array.
    readout: Array writes
    expect: { value: 128 }
    setup:
      params: { shape: random, n: 128 }
---

Gapped insertion sort: keep the sorted keys in an array about (1 + ε) n long with empty slots scattered between them, find each new key's place by binary search, and shift only as far as the nearest gap.

A librarian leaves room on the shelf so that a new book does not move the whole row; Bender, Farach-Colton and Mosteiro took that observation literally. The gaps are used up, so the algorithm works in rounds: after 1, 2, 4, 8 and further powers of two insertions it spreads the keys out evenly again, a rebalancing that costs linear time in the keys inserted so far and O(n) over the whole run.

Their result, published under the title Insertion Sort is O(n log n), is that each insertion costs O(log n) with high probability, so the whole sort runs in O(n log n) with high probability. That is a probabilistic guarantee, not a deterministic one, and binary search alone makes even the best case n log n comparisons. Start with Random permutation at n = 128 and watch the auxiliary strip: short shifts that stop at a nearby gap, and the periodic respreading.

Older insertion methods with extra memory, such as two-way insertion, cut the shifts only by a constant factor; library sort is the one that reaches the optimal growth. It is mainly a theoretical point, since simpler n log n sorts give deterministic bounds without the extra array, and the cited sources do not settle its stability.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `aux_writes` | 26 |
| `comparisons` | 29 |
| `n` | 12 |
| `rebalances` | 4 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `writes` | 12 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `aux_writes`, `comparisons`, `n`, `rebalances`, `writes`
- a chart of `sorted`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.library-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/library-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.library-sort -` |
| Rhai | `library_sort(#{ … })` or `invoke("algoglyph.library-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.library-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_library-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
