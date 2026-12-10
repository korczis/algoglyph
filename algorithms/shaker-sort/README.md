---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:6645fa6ccb876dffbf09e0915e4f6a4e3e143a4bbdfef27458c887f0d5633ddd
contract_version: 1
digest: sha256:0f0fd63bcfc86d5109f297cbd18ede3fa28a2be8c3565408f905dfd4a5739b81
entry: shaker-sort
id: algoglyph.shaker-sort
params:
- keys
source: algorithm.rhai
summary: 'Sort a list of integer keys by bubble passes in alternating directions: a forward pass carries the largest key of the window to its right end, a backward pass the smallest to its left end, and each end of the window moves to the last exchange the pass made, past the keys already in order.'
title: Cocktail shaker sort
views:
- readouts
- chart
---

# Cocktail shaker sort

Sort a list of integer keys by bubble passes in alternating directions: a forward pass carries the largest key of the window to its right end, a backward pass the smallest to its left end, and each end of the window moves to the last exchange the pass made, past the keys already in order.

An exchange is between neighbours, removes one inversion and costs two array writes, so `writes` is twice the inversions, and the comparisons never exceed n(n − 1)/2. Small keys near the end ("turtles") travel the whole way in one backward pass. Only a strictly smaller right key moves: the sort is stable.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 53 |
| `exchanges` | 36 |
| `n` | 12 |
| `passes` | 4 |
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
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.shaker-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/shaker-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.shaker-sort -` |
| Rhai | `shaker_sort(#{ … })` or `invoke("algoglyph.shaker-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.shaker-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_shaker-sort` of `algoglyph capabilities mcp` |
