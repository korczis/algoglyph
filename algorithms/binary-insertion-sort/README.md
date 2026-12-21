---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:708223d5e5ee8cec7792bbceece8df4db79b36b22290adb9de5bc9cabc995d1f
contract_version: 1
digest: sha256:b0d32c217162079367acd72a0d2b2005378f64143e750f9f9307f2d619e2b902
entry: binary-insertion-sort
id: algoglyph.binary-insertion-sort
params:
- keys
source: algorithm.rhai
summary: 'Sort a list of integer keys by insertion, finding each key''s place in the sorted prefix by binary search: the search stops after the last key not greater than it, the larger keys move one place right, and the key drops into the gap.'
title: Binary insertion sort
views:
- readouts
- chart
---

# Binary insertion sort

Sort a list of integer keys by insertion, finding each key's place in the sorted prefix by binary search: the search stops after the last key not greater than it, the larger keys move one place right, and the key drops into the gap.

A comparison is one probe of the search, so the i-th insertion takes ⌊lg i⌋ or ⌊lg i⌋ + 1 comparisons whatever the order of the keys. The moves are those of straight insertion: a shift is one array write and so is the drop of a key that moved, so `writes` is the inversions plus the keys that move. Equal keys never pass each other: the sort is stable.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 29 |
| `n` | 12 |
| `shifts` | 36 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `writes` | 45 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `n`, `shifts`, `writes`
- a chart of `sorted`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.binary-insertion-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/binary-insertion-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.binary-insertion-sort -` |
| Rhai | `binary_insertion_sort(#{ … })` or `invoke("algoglyph.binary-insertion-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.binary-insertion-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_binary-insertion-sort` of `algoglyph capabilities mcp` |
