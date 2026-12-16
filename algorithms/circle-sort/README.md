---
id: circle-sort
title: Circle sort
taxonomy: sorting/elementary
status: live
engine: array
labs:
  - sorting
sources:
  - id: bezemer-circlesort
    ref: the author's description
  - id: knuth-taocp-3
    ref: "5.2.2 Sorting by exchanging"
tags:
  - sorting
  - in-place
  - exchange
  - recursion
complexity: n log n best, unknown average and worst; extra space log n
related:
  - bubble-sort
  - mergesort-top-down
  - odd-even-sort
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
  - 'Count the sweeps in the Phase readout: every sweep makes the same comparisons, so the Comparisons readout is the sweeps times one sweep''s.'
  - 'See Already sorted cost one sweep and no writes, (n/2) lg n comparisons when n is a power of two.'
  - 'Watch Reversed turned round by the very first circle: two sweeps and 2⌊n/2⌋ array writes.'
  misconceptions:
  - 'The number of sweeps is known to be logarithmic; the author claims it without a proof, and no analysis bounds it.'
algorithm:
  paradigm: iterative-refinement
  properties:
    stable: false
    in_place: true
    comparison_based: true
bounds:
  model: 'comparisons, array writes (an exchange is two writes) and sweeps (the Phase readout)'
  best: 'one sweep and no writes (Already sorted); a sweep of n keys, n a power of two, makes (n/2) lg n comparisons'
  average: 'unknown; on every input, comparisons = sweeps × the comparisons of one sweep'
  worst: 'unknown'
claims:
  - id: sorted-one-sweep
    statement: >-
      On Already sorted at 512 keys circle sort makes one sweep of (n/2) lg n = 2,304 comparisons and stops: the sweep exchanged nothing.
    readout: Comparisons
    expect: { value: 2304 }
    setup:
      params: { shape: sorted, n: 512 }
---

Compare-exchange the first key with the last, the second with the second last, and so on to the middle; then do the same inside each half, down to single keys. Repeat whole sweeps until one makes no exchange.

The name comes from the author's diagrams, where the compared pairs form concentric circles. A segment of odd length has a middle key without a partner; the author's first version therefore sorted only lengths that are powers of two, and the fix compares the middle key with its right neighbour. Each exchange of an inverted pair, near or far, lowers the number of inversions by at least one, which is why the sweeps must eventually stop.

One sweep makes about (n/2) log n comparisons, so Already sorted costs a single sweep. Reversed is the showcase: the very first circle turns the whole array round. Start with Random permutation at n = 64 and count the sweeps, which is exactly the quantity nobody has bounded.

There is no peer-reviewed analysis. The author's page claims n log n log n, a logarithmic number of sweeps, without a proof, and the only easy upper bound from the inversion argument is very coarse; the average and worst case are therefore left unknown. It exchanges distant keys, so it is not stable, and the recursion needs a stack of depth log n.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 512 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 72 |
| `exchanges` | 14 |
| `n` | 12 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `sweeps` | 3 |
| `writes` | 28 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `exchanges`, `n`, `sweeps`, `writes`
- a chart of `sorted`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.circle-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/circle-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.circle-sort -` |
| Rhai | `circle_sort(#{ … })` or `invoke("algoglyph.circle-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.circle-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_circle-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
