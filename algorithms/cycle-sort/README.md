---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:059eea4ec4faf725aa088d3805c448873ad061b15960f1e834eba90711549678
contract_version: 1
digest: sha256:b8a30e6f4eeee7877beb84eaeba631e623b50466efe8137ca3136438f655af6f
entry: cycle-sort
id: algoglyph.cycle-sort
params:
- keys
source: algorithm.rhai
summary: 'Sort a list of integer keys with the fewest array writes: for each start position count the keys after it that are smaller than the key held there, which is that key''s final place (moved past equal keys already placed); write it there, pick up the key it displaces and follow the cycle until it closes at the start.'
title: Cycle sort
views:
- readouts
- chart
---

# Cycle sort

Sort a list of integer keys with the fewest array writes: for each start position count the keys after it that are smaller than the key held there, which is that key's final place (moved past equal keys already placed); write it there, pick up the key it displaces and follow the cycle until it closes at the start.

Every key is written at most once, straight to its final place, so `writes` is the number of keys out of place and never more than n. Finding the places costs at least n(n − 1)/2 comparisons, exactly that on sorted input. Equal keys may change order: the sort is unstable.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 147 |
| `cycles` | 2 |
| `n` | 12 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `writes` | 9 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `cycles`, `n`, `writes`
- a chart of `sorted`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.cycle-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/cycle-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.cycle-sort -` |
| Rhai | `cycle_sort(#{ … })` or `invoke("algoglyph.cycle-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.cycle-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_cycle-sort` of `algoglyph capabilities mcp` |
