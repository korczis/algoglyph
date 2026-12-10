---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:4bd8cd70972233345fac3867cb9e12958422b082c13307b6782742f7bd5391a6
contract_version: 1
digest: sha256:178ad1e1354f39c50de7fc0c97a54edb6ad652132247742c25191e3c8a88d6a1
entry: heapsort
id: algoglyph.heapsort
params:
- keys
source: algorithm.rhai
summary: 'Sort a list of integer keys in place: build a max-heap bottom-up by sinking every parent from the last one to the root, then repeatedly exchange the maximum at the root with the last key of the heap, shrink the heap by one and sink the key that replaced the root.'
title: Heapsort
views:
- readouts
- chart
- chart
- table
---

# Heapsort

Sort a list of integer keys in place: build a max-heap bottom-up by sinking every parent from the last one to the root, then repeatedly exchange the maximum at the root with the last key of the heap, shrink the heap by one and sink the key that replaced the root.

`heap` is the array once the construction is done: every parent at least as large as its children, the largest keys towards the left. Each row of `steps` is one removal: the maximum taken off, the heap size left and the comparisons and exchanges its sink took. A comparison is two children against each other or a parent against its larger child; every exchange is two array writes. Reversed input is already a heap, so the construction makes n − 1 comparisons and no exchange; any input costs at most 2n⌊lg n⌋ comparisons, and keys all equal 3n − 6.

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
