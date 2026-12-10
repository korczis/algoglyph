---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:7189c9814839f16ec512a6fe03c9d9816b958512b1347b918bb6f638b0c93b58
contract_version: 1
digest: sha256:810381efa62fdba22bb5df7a5200b65b758d50e59d5539213001b86118f96041
entry: shellsort-sedgewick
id: algoglyph.shellsort-sedgewick
params:
- keys
source: algorithm.rhai
summary: Sort a list of integer keys by insertion sorts over keys h apart, for Sedgewick's 1986 increments 1, 8, 23, 77, 281, … (4^k + 3·2^(k − 1) + 1) below n, largest first; the last pass, with h = 1, is a straight insertion sort over keys already nearly in place.
title: Shellsort, Sedgewick increments
views:
- readouts
- chart
- chart
---

# Shellsort, Sedgewick increments

Sort a list of integer keys by insertion sorts over keys h apart, for Sedgewick's 1986 increments 1, 8, 23, 77, 281, … (4^k + 3·2^(k − 1) + 1) below n, largest first; the last pass, with h = 1, is a straight insertion sort over keys already nearly in place.

`gaps` lists the increments in the order they are used. A comparison is one key against the one h before it; a shift and a drop are one array write each. Sorted input makes no write and n − h comparisons per increment h. The sequence gives O(n^(4/3)) comparisons in the worst case. Long moves make the sort unstable.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 1024 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 30 |
| `gaps` | [8, 1] |
| `n` | 12 |
| `shifts` | 19 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `writes` | 29 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `n`, `shifts`, `writes`
- a chart of `gaps`
- a chart of `sorted`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.shellsort-sedgewick) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/shellsort-sedgewick) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.shellsort-sedgewick -` |
| Rhai | `shellsort_sedgewick(#{ … })` or `invoke("algoglyph.shellsort-sedgewick", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.shellsort-sedgewick/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_shellsort-sedgewick` of `algoglyph capabilities mcp` |
