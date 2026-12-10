---
id: heapsort
title: Heapsort
taxonomy: sorting/priority-queues
status: live
engine: array
labs:
  - sorting
sources:
  - id: sedgewick-aic
    ref: "Part 3: Sorting"
tags:
  - sorting
  - heap
  - priority queue
  - in-place
complexity: 2 n lg n compares worst case, in place
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites: [binary-heap]
  objectives:
  - 'Run Reversed: the input is already a max-heap, so the construction makes n − 1 comparisons and no write before the first exchange.'
  - 'Read the Comparisons at 512 keys: 7,604 on Random permutation, 7,958 on Already sorted, and never more than 2n⌊lg n⌋ = 9,216 on any input.'
  - 'Explain why building the heap bottom-up costs fewer than 2n comparisons, while each of the n − 1 removals costs up to two per level.'
  misconceptions:
  - 'Sorted input makes heapsort faster; at 512 keys Already sorted costs 7,958 comparisons, more than the 7,604 of Random permutation.'
algorithm:
  paradigm: incremental
  properties:
    stable: false
    in_place: true
bounds:
  model: 'comparisons and array writes (every write is half of an exchange; no auxiliary write)'
  average: 'the heap construction at most 2n − 2ν(n) − e₂(n) < 2n comparisons (ν(n) the 1-bits of n, e₂(n) its trailing zero bits), reached by some permutation of every size up to 8, and n − 1 with no write on Reversed; keys all equal 3n − 6 comparisons and 2(n − 1) array writes for n ≥ 3'
  worst: 'at most 2n⌊lg n⌋ comparisons on any input'
claims:
  - id: sorted-costs-more
    statement: >-
      On Already sorted at 512 keys heapsort makes more than the 7,604 comparisons it needs on Random permutation.
    readout: Comparisons
    expect: { above: 7604 }
    setup:
      params: { shape: sorted, n: 512 }
---

Build a max-heap bottom-up, then repeatedly exchange the maximum to the end and restore the heap.

The first phase leaves a rough slope, largest keys towards the left; the second phase peels the maximum off the root and sinks the key that replaced it.

It never needs extra memory and never goes quadratic, but its long jumps across the array are why quicksort usually beats it in practice.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [19, 7, 42, 3, … 12 items] | at most 512 items |

## Result of the reference request

| Field | Value |
|---|---|
| `build_comparisons` | 15 |
| `build_exchanges` | 6 |
| `comparisons` | 48 |
| `exchanges` | 34 |
| `heap` | [42, 30, 36, 8, … 12 items] |
| `n` | 12 |
| `sorted` | [2, 3, 7, 8, … 12 items] |
| `steps` | [{"comparisons":4,"exchanges":3,"heap_size":11,"removed":42}, {"comparisons":5,"exchanges":4,"heap_size":10,"removed":36}, {"comparisons":4,"exchanges":3,"heap_size":9,"removed":30}, {"comparisons":4,"exchanges":3,"heap_size":8,"removed":27}, … 11 items] |
| `writes` | 68 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `build_comparisons`, `build_exchanges`, `comparisons`, `exchanges`, `n`, `writes`
- a chart of `heap`
- a chart of `sorted`
- a table of `steps` (["comparisons", "exchanges", "heap_size", "removed"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.heapsort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/heapsort) |
| CLI | `echo '{"keys":[19,7,42,3,25,11,36,8,30,14,2,27]}' \| just capabilities invoke algoglyph.heapsort -` |
| Rhai | `heapsort(#{ … })` or `invoke("algoglyph.heapsort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.heapsort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_heapsort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
