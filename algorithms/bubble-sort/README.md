---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:1ce3b0f42476413f09f19b14416664843d2b4f096bb4fe7fdd3dedbbfc5e7b23
contract_version: 1
digest: sha256:dd78b2a381e90d366426d9cf30809f3012514593c25b016c253e6b7425f069b9
entry: bubble-sort
id: algoglyph.bubble-sort
params:
- keys
source: algorithm.rhai
summary: 'Sort a list of integer keys by passes over the unsorted prefix, exchanging every adjacent pair out of order: each pass carries the largest key of the prefix to its end, the prefix shrinks by one, and the sort stops after a pass without an exchange.'
title: Bubble sort
views:
- readouts
- chart
---

# Bubble sort

Sort a list of integer keys by passes over the unsorted prefix, exchanging every adjacent pair out of order: each pass carries the largest key of the prefix to its end, the prefix shrinks by one, and the sort stops after a pass without an exchange.

An exchange is two array writes and removes exactly one inversion, so `writes` is twice the inversions whatever the order of passes. Sorted input takes one pass of n − 1 comparisons; reversed input takes n(n − 1)/2. Only a strictly smaller right key moves: the sort is stable.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 66 |
| `exchanges` | 36 |
| `n` | 12 |
| `passes` | 11 |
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
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bubble-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/bubble-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.bubble-sort -` |
| Rhai | `bubble_sort(#{ … })` or `invoke("algoglyph.bubble-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.bubble-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_bubble-sort` of `algoglyph capabilities mcp` |
