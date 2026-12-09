---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:d79a90cffa11f7e1d0a70b48b188957176f1dceb4ca43dfe4552617ae04d244b
contract_version: 1
digest: sha256:9251366deabd35d02c24653e0ab7aab086bc514d4712901574e4f9763829638f
entry: counting-sort
id: algoglyph.counting-sort
params:
- keys
- range
source: algorithm.rhai
summary: 'Sort integer keys in the range 0 to R − 1 without comparing them: count every key, turn the counts into start positions, and distribute the keys into an auxiliary array, each one straight to the next free slot of its own key; then copy the auxiliary array back.'
title: Key-indexed counting
views:
- readouts
- chart
- table
- chart
- chart
---

# Key-indexed counting

Sort integer keys in the range 0 to R − 1 without comparing them: count every key, turn the counts into start positions, and distribute the keys into an auxiliary array, each one straight to the next free slot of its own key; then copy the auxiliary array back.

`counts` holds how often each key occurs and `starts` where its run begins in the result. Each row of `placed` is one key of the input, in input order, and the slot `to` it was written to: equal keys keep their order, so the sort is stable, the step that LSD radix sort repeats once per digit. There is no comparison at all; every input of n keys costs n auxiliary writes and n array writes, whatever their order, and the key range enters only in the count table.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [3, 0, 4, 1, … 14 items] | at most 4096 items |
| `range` | integer | 6 | 1 to 1024 |

## Result of the reference request

| Field | Value |
|---|---|
| `array_writes` | 14 |
| `aux_writes` | 14 |
| `comparisons` | 0 |
| `counts` | [2, 2, 2, 4, 2, 2] |
| `n` | 14 |
| `placed` | [{"from":0,"key":3,"to":6}, {"from":1,"key":0,"to":0}, {"from":2,"key":4,"to":10}, {"from":3,"key":1,"to":2}, … 14 items] |
| `sorted` | [0, 0, 1, 1, … 14 items] |
| `starts` | [0, 2, 4, 6, 10, 12] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `array_writes`, `aux_writes`, `comparisons`, `n`
- a chart of `counts`
- a table of `placed` (["from", "key", "to"])
- a chart of `sorted`
- a chart of `starts`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.counting-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/counting-sort) |
| CLI | `echo '{"keys":[3,0,4,1,5,2,0,5,3,2,4,1,3,3],"range":6}' \| just capabilities invoke algoglyph.counting-sort -` |
| Rhai | `counting_sort(#{ … })` or `invoke("algoglyph.counting-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.counting-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_counting-sort` of `algoglyph capabilities mcp` |
