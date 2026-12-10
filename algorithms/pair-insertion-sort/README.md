---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:ca81327bd2dac0dbc51c8fe1598dcbd88870a4a6ef85083735eeedd9ad9fcf81
contract_version: 1
digest: sha256:d89bbea5b1a7ee4125d6ead646bc4095e75fd0907e9edc7e78ad5402c0db92a0
entry: pair-insertion-sort
id: algoglyph.pair-insertion-sort
params:
- keys
source: algorithm.rhai
summary: 'Sort a list of integer keys by inserting them two at a time, as Java''s dual-pivot quicksort does on small ranges: order the pair, move the larger key into place shifting the sorted keys two positions right, then continue from there with the smaller key shifting by one, so the keys both pass move once. An odd last key is inserted alone.'
title: Pair insertion sort
views:
- readouts
- chart
---

# Pair insertion sort

Sort a list of integer keys by inserting them two at a time, as Java's dual-pivot quicksort does on small ranges: order the pair, move the larger key into place shifting the sorted keys two positions right, then continue from there with the smaller key shifting by one, so the keys both pass move once. An odd last key is inserted alone.

A comparison is the pair against itself or a key against a sorted one; a shift and a drop are one array write each. On sorted input every pair costs three comparisons and two writes. An equal pair is inserted in reversed order: the sort is unstable.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 40 |
| `n` | 12 |
| `pairs` | 5 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `writes` | 38 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `n`, `pairs`, `writes`
- a chart of `sorted`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.pair-insertion-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/pair-insertion-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.pair-insertion-sort -` |
| Rhai | `pair_insertion_sort(#{ … })` or `invoke("algoglyph.pair-insertion-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.pair-insertion-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_pair-insertion-sort` of `algoglyph capabilities mcp` |
