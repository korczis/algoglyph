---
id: exchange-sort
title: Exchange sort
taxonomy: sorting/elementary
status: live
engine: array
labs:
  - sorting
sources:
  - id: knuth-taocp-3
    ref: "5.2.2 Sorting by exchanging"
  - id: astrachan-2003
    ref: the unsettled naming of early exchange sorts
tags:
  - sorting
  - quadratic
  - in-place
  - exchange
complexity: n² in every case; extra space 1
related:
  - bubble-sort
  - insertion-sort
  - selection-sort
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
  - 'Count n(n − 1)/2 comparisons on every input: only the writes depend on the data.'
  - 'See the Array writes stay at most twice the inversions, from none on Already sorted to n(n − 1) on Reversed.'
  - 'Compare with selection sort, which makes the same comparisons with at most one exchange per position.'
  misconceptions:
  - 'Exchanging a distant inverted pair can leave more inversions than before; it creates some with the keys between them, yet always removes at least one in total.'
algorithm:
  paradigm: incremental
  properties:
    stable: false
    in_place: true
    comparison_based: true
bounds:
  model: 'comparisons and array writes (an exchange is two writes)'
  best: 'n(n − 1)/2 comparisons and no writes (Already sorted)'
  average: 'on every input, n(n − 1)/2 comparisons and at most 2 × inversions array writes'
  worst: 'n(n − 1)/2 comparisons and n(n − 1) array writes (Reversed)'
claims:
  - id: quadratic-on-every-input
    statement: >-
      On Random permutation at 128 keys exchange sort makes n(n − 1)/2 = 8,128 comparisons, as on every input of that size: it compares every pair of positions once.
    readout: Comparisons
    expect: { value: 8128 }
    setup:
      params: { shape: random, n: 128 }
---

For each position i, compare the key there with every key to its right and exchange the two whenever the right one is smaller; after the inner loop, position i holds the minimum of the rest.

The name is not settled: early papers used "sorting by exchange" for what is now called bubble sort, and Knuth uses exchange sorting for the whole class of methods that keep exchanging inverted pairs until none remains. Here it names the naive variant that also exchanges distant pairs. An exchange of a distant inverted pair can create new inversions with the keys between them, but it always lowers the total by at least one, which is why the method terminates.

Both loops always run to the end, so every input costs n(n − 1)/2 comparisons; only the number of exchanges depends on the data, from none on Already sorted to as many as the comparisons. Start with Random permutation at n = 32 and compare the writes with selection sort, which makes the same comparisons but a single exchange per position.

It is not stable: exchanging the key at i with a smaller key far away can carry it past an equal key. Restricting the exchanges to neighbours gives bubble sort, which is stable; replacing the running exchanges by one exchange with the minimum gives selection sort.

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
| `exchanges` | 35 |
| `n` | 12 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `writes` | 70 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `exchanges`, `n`, `writes`
- a chart of `sorted`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.exchange-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/exchange-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.exchange-sort -` |
| Rhai | `exchange_sort(#{ … })` or `invoke("algoglyph.exchange-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.exchange-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_exchange-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
