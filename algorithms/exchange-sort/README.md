---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:41cc4e759ff343e51fa16fa9e5c7faac37c41ca04588dd4952688fae41d5811b
contract_version: 1
digest: sha256:5927cd98305c50098ee05b1d972c01e030ffb34f63c5b0f7fba52c96b8210bff
entry: exchange-sort
id: algoglyph.exchange-sort
params:
- keys
source: algorithm.rhai
summary: Sort a list of integer keys by comparing each position with every later one and exchanging the two whenever the later key is smaller, so that after its inner loop each position holds the minimum of the keys from it onwards.
title: Exchange sort
views:
- readouts
- chart
---

# Exchange sort

Sort a list of integer keys by comparing each position with every later one and exchanging the two whenever the later key is smaller, so that after its inner loop each position holds the minimum of the keys from it onwards.

Every pair of positions is compared once: n(n − 1)/2 comparisons on every input. An exchange is two array writes and the writes never exceed twice the inversions: none on sorted input, n(n − 1) on reversed. Long exchanges make the sort unstable.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 66 |
| `exchanges` | 35 |
| `n` | 12 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `writes` | 70 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `exchanges`, `n`, `writes`
- a chart of `sorted`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.exchange-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/exchange-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.exchange-sort -` |
| Rhai | `exchange_sort(#{ … })` or `invoke("algoglyph.exchange-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.exchange-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_exchange-sort` of `algoglyph capabilities mcp` |
