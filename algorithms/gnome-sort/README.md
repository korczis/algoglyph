---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:4e3f66fbed08c87d08467b7f4d84b77e909abf1fe7529bbf3433e4b9b905ba41
contract_version: 1
digest: sha256:7962471a1dbdf4374d4fe14aa00c8cdec81b2f6efc78cfac956861479c342908
entry: gnome-sort
id: algoglyph.gnome-sort
params:
- keys
source: algorithm.rhai
summary: 'Sort a list of integer keys with a single position that steps forward while its two neighbours are in order and, after exchanging a pair out of order, steps back: insertion sort by adjacent exchanges, without a nested loop.'
title: Gnome sort
views:
- readouts
- chart
---

# Gnome sort

Sort a list of integer keys with a single position that steps forward while its two neighbours are in order and, after exchanging a pair out of order, steps back: insertion sort by adjacent exchanges, without a nested loop.

Each exchange removes one inversion and costs two array writes, so `writes` is twice the inversions; every exchange also costs a step back that the walk repays with a comparison, so the comparisons lie between twice the inversions and twice the inversions plus n − 1. Only a strictly larger left key moves: the sort is stable.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 81 |
| `exchanges` | 36 |
| `n` | 12 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `writes` | 72 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `exchanges`, `n`, `writes`
- a chart of `sorted`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.gnome-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/gnome-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.gnome-sort -` |
| Rhai | `gnome_sort(#{ … })` or `invoke("algoglyph.gnome-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.gnome-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_gnome-sort` of `algoglyph capabilities mcp` |
