---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:5e6739898d7a7f2d5d95fe641df2285cdff012f583780e46584e1854823aa968
contract_version: 1
digest: sha256:3b19dff0112b10c2e1fa7174a518e2e8d89668d1d285837a8e723c686247137a
entry: avl-tree-sort
id: algoglyph.avl-tree-sort
params:
- keys
source: algorithm.rhai
summary: Sort a list of integer keys by inserting them one by one into an AVL tree, a binary search tree that restores, after every insertion, with a single or a double rotation, the rule that the heights of two sibling subtrees differ by at most one; then walk the tree in order and write the keys back.
title: AVL tree sort
views:
- readouts
- chart
---

# AVL tree sort

Sort a list of integer keys by inserting them one by one into an AVL tree, a binary search tree that restores, after every insertion, with a single or a double rotation, the rule that the heights of two sibling subtrees differ by at most one; then walk the tree in order and write the keys back.

A comparison is the new key against a node on its way down, so an insertion costs at most the height of the tree, which the balance keeps below 1.44 lg(n + 2): O(n log n) comparisons on every input, sorted or reversed included. Each node is one auxiliary write when it is created; the walk is n array writes. Equal keys go right, so the in-order walk keeps their order: the sort is stable.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 512 items |

## Result of the reference request

| Field | Value |
|---|---|
| `aux_writes` | 12 |
| `comparisons` | 28 |
| `height` | 4 |
| `n` | 12 |
| `rotations` | 4 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `writes` | 12 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `aux_writes`, `comparisons`, `height`, `n`, `rotations`, `writes`
- a chart of `sorted`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.avl-tree-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/avl-tree-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.avl-tree-sort -` |
| Rhai | `avl_tree_sort(#{ … })` or `invoke("algoglyph.avl-tree-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.avl-tree-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_avl-tree-sort` of `algoglyph capabilities mcp` |
