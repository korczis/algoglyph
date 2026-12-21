---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:ca9c862c97d862ff685079f47601bf199e2f19a334c2c2d4e5f822e636e5cc3e
contract_version: 1
digest: sha256:dffda72158b201fa7cdde92494080e7f4d19946d131b26b68edac073cad09c71
entry: cartesian-tree-sort
id: algoglyph.cartesian-tree-sort
params:
- keys
source: algorithm.rhai
summary: Sort a list of integer keys through their Cartesian tree, the binary tree that is a min-heap and whose in-order walk is the input, built in one pass with a stack along its right spine; then a priority queue starts with the root, and each step takes out the smallest queued node, writes its key and queues its two children.
title: Cartesian tree sort
views:
- readouts
- chart
---

# Cartesian tree sort

Sort a list of integer keys through their Cartesian tree, the binary tree that is a min-heap and whose in-order walk is the input, built in one pass with a stack along its right spine; then a priority queue starts with the root, and each step takes out the smallest queued node, writes its key and queues its two children.

A comparison is two keys against each other, on the stack or in the queue's binary heap. The queue only ever holds the children of nodes already written, so on input that is nearly sorted it stays small and the sort takes O(n log(Osc/n)) comparisons (Levcopoulos and Petersson 1989); `widest_queue` is its largest size. The nodes are n auxiliary writes, the queue's cells more, counted as the cells whose key changes from one step to the next; the output is n array writes.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 512 items |

## Result of the reference request

| Field | Value |
|---|---|
| `aux_writes` | 37 |
| `comparisons` | 43 |
| `n` | 12 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `widest_queue` | 4 |
| `writes` | 12 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `aux_writes`, `comparisons`, `n`, `widest_queue`, `writes`
- a chart of `sorted`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.cartesian-tree-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/cartesian-tree-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.cartesian-tree-sort -` |
| Rhai | `cartesian_tree_sort(#{ … })` or `invoke("algoglyph.cartesian-tree-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.cartesian-tree-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_cartesian-tree-sort` of `algoglyph capabilities mcp` |
