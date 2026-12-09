---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:51ec396305d2fc7038a08df2a3e470e4103f73df9b4cc32f954d3999e9f39801
contract_version: 1
digest: sha256:2ca17f67e48699b502026f405044b90564f08a283dad7151b41afa05a88775f0
entry: shellsort-knuth
id: algoglyph.shellsort-knuth
params:
- keys
source: algorithm.rhai
summary: 'Sort a list of integer keys by insertion sorts over keys h apart, for the decreasing increments 1, 4, 13, 40, 121, … (h = 3h + 1, Knuth''s sequence) below n: each pass leaves the keys h apart in order, and the last, with h = 1, is a straight insertion sort over keys already nearly in place.'
title: Shellsort, 3h + 1 increments
views:
- readouts
- chart
- chart
---

# Shellsort, 3h + 1 increments

Sort a list of integer keys by insertion sorts over keys h apart, for the decreasing increments 1, 4, 13, 40, 121, … (h = 3h + 1, Knuth's sequence) below n: each pass leaves the keys h apart in order, and the last, with h = 1, is a straight insertion sort over keys already nearly in place.

`gaps` lists the increments in the order they are used. A comparison is one key against the one h before it; a shift and a drop are one array write each. Sorted input makes no write and n − h comparisons per increment h. The sequence gives O(n^(3/2)) comparisons in the worst case. Long moves make the sort unstable.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 1024 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 28 |
| `gaps` | [4, 1] |
| `n` | 12 |
| `shifts` | 15 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `writes` | 26 |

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
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.shellsort-knuth) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/shellsort-knuth) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.shellsort-knuth -` |
| Rhai | `shellsort_knuth(#{ … })` or `invoke("algoglyph.shellsort-knuth", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.shellsort-knuth/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_shellsort-knuth` of `algoglyph capabilities mcp` |
