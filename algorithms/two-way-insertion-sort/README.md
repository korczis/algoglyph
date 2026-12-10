---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:0c56a0d5501564d3d8fe95de34cce07e54bac9dece6379f82a4d4d8fa240ee10
contract_version: 1
digest: sha256:c89695552b9a43f2376d5a45dc84d71583e917ba33a822326c33b5a2d1b210a3
entry: two-way-insertion-sort
id: algoglyph.two-way-insertion-sort
params:
- keys
source: algorithm.rhai
summary: 'Sort a list of integer keys into an output area of 2n + 1 cells that starts with the first key in its middle: a binary search after the equal keys finds each new key''s place in the sorted block, and the block opens there by shifting whichever side of the place is shorter, so it grows in both directions. The block is copied back at the end.'
title: Two-way insertion sort
views:
- readouts
- chart
---

# Two-way insertion sort

Sort a list of integer keys into an output area of 2n + 1 cells that starts with the first key in its middle: a binary search after the equal keys finds each new key's place in the sorted block, and the block opens there by shifting whichever side of the place is shorter, so it grows in both directions. The block is copied back at the end.

A comparison is one probe of the search: between Σ⌊lg i⌋ and Σ(⌊lg i⌋ + 1), whatever the order. The output area is auxiliary: its writes are counted as the cells whose key changes from one insertion to the next, about half the moves of straight insertion; the copy back is n array writes. Equal keys keep their order: the sort is stable.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `aux_writes` | 27 |
| `comparisons` | 29 |
| `left_shifts` | 4 |
| `n` | 12 |
| `right_shifts` | 11 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `writes` | 12 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `aux_writes`, `comparisons`, `left_shifts`, `n`, `right_shifts`, `writes`
- a chart of `sorted`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.two-way-insertion-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/two-way-insertion-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.two-way-insertion-sort -` |
| Rhai | `two_way_insertion_sort(#{ … })` or `invoke("algoglyph.two-way-insertion-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.two-way-insertion-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_two-way-insertion-sort` of `algoglyph capabilities mcp` |
