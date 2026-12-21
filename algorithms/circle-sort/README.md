---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:dae88d909d81ee368ec19017c3b111ae5b02947b506dd66ccf252b25b59bbf9a
contract_version: 1
digest: sha256:ae9ab2118f67d1153389f6b157dc19fc64319a0612f56e1700f0f546ca0abcee
entry: circle-sort
id: algoglyph.circle-sort
params:
- keys
source: algorithm.rhai
summary: 'Sort a list of integer keys by sweeps: compare-exchange the first key with the last, the second with the second last and so on round the circle (an odd middle key against its right neighbour), then sweep both halves the same way, recursively; repeat whole sweeps until one exchanges nothing.'
title: Circle sort
views:
- readouts
- chart
---

# Circle sort

Sort a list of integer keys by sweeps: compare-exchange the first key with the last, the second with the second last and so on round the circle (an odd middle key against its right neighbour), then sweep both halves the same way, recursively; repeat whole sweeps until one exchanges nothing.

The comparisons of one sweep depend on n alone, so `comparisons` is `sweeps` times that number. Each exchange is two array writes. Sorted input takes one sweep; the long exchanges make the sort unstable.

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
