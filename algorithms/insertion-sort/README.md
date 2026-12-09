---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:9b9048543e172dff81f6cc7376d3066f656a3fc06fe2bd1436dfcb47354bf487
contract_version: 1
digest: sha256:7b875ff0c35d7339e386282921e6176aa62d247492ab943967ebf168d8476951
entry: insertion-sort
id: algoglyph.insertion-sort
params:
- keys
source: algorithm.rhai
summary: 'Sort a list of integer keys by taking each key in turn and sliding it left into the sorted prefix: larger keys move one place right to make room, and the key drops into the gap.'
title: Insertion sort
views:
- readouts
- chart
- table
---

# Insertion sort

Sort a list of integer keys by taking each key in turn and sliding it left into the sorted prefix: larger keys move one place right to make room, and the key drops into the gap.

Each row of `steps` is one insertion: the key, the comparisons it took, the keys it shifted and the slot it landed in. A shift is one array write and so is the drop of a key that moved, so `writes` is the inversions plus the keys that move, and the comparisons lie between the inversions and the inversions plus n − 1. Already sorted input takes n − 1 comparisons and no write; reversed input takes n(n − 1)/2 comparisons. Equal keys never pass each other: the sort is stable.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [5, 2, 9, 1, … 10 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 26 |
| `n` | 10 |
| `shifts` | 19 |
| `sorted` | [1, 2, 3, 4, … 10 items] |
| `steps` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }, … 9 items] |
| `writes` | 27 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `n`, `shifts`, `writes`
- a chart of `sorted`
- a table of `steps` (["comparisons", "key", "shifts", "slot", "step"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.insertion-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/insertion-sort) |
| CLI | `echo '{"keys":[5,2,9,1,5,6,3,8,7,4]}' \| just capabilities invoke algoglyph.insertion-sort -` |
| Rhai | `insertion_sort(#{ … })` or `invoke("algoglyph.insertion-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.insertion-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_insertion-sort` of `algoglyph capabilities mcp` |
