---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:08955d73f62ce42ef340dd1ddf9b2811dd2eb5b7699c07ef3b93f0b1a2dd3ec6
contract_version: 1
digest: sha256:f1fc8671557e43b439b9764bb548864233baff15cb4a415d9d2a84885937c098
entry: sort-tapestry
id: algoglyph.sort-tapestry
params:
- keys
source: algorithm.rhai
summary: Sort one row of non-negative integer keys with each of the tapestry's algorithms (bubble, cocktail shaker, insertion, selection, Shell with Ciura's gaps, comb, Lomuto quicksort, heapsort, bottom-up merge and LSD radix in base 4) and set their costs side by side, counted as the tapestry counts them.
title: Sort Tapestry
views:
- readouts
- table
---

# Sort Tapestry

Sort one row of non-negative integer keys with each of the tapestry's algorithms (bubble, cocktail shaker, insertion, selection, Shell with Ciura's gaps, comb, Lomuto quicksort, heapsort, bottom-up merge and LSD radix in base 4) and set their costs side by side, counted as the tapestry counts them.

Each row of `algorithms` is one algorithm on the same keys: its comparisons and its writes, an exchange two writes, a merge or radix placement one, and the keys it leaves. The quadratic sorts pay n(n − 1)/2 comparisons or close to it, the n log n ones about n lg n, and radix sort none at all: one pass of n writes per base-4 digit of the largest key.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [9, 3, 14, 0, … 16 items] | at most 192 items |

## Result of the reference request

| Field | Value |
|---|---|
| `algorithms` | [{"algorithm":"bubble","comparisons":110,"sorted":[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],"writes":122}, {"algorithm":"cocktail","comparisons":114,"sorted":[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],"writes":122}, {"algorithm":"insertion","comparisons":74,"sorted":[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],"writes":122}, {"algorithm":"selection","comparisons":120,"sorted":[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],"writes":26}, … 10 items] |
| `n` | 16 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `n`
- a table of `algorithms` (["algorithm", "comparisons", "writes"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.sort-tapestry) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/sort-tapestry) |
| CLI | `echo '{"keys":[9,3,14,0,11,6,15,1,12,7,4,13,2,10,5,8]}' \| just capabilities invoke algoglyph.sort-tapestry -` |
| Rhai | `sort_tapestry(#{ … })` or `invoke("algoglyph.sort-tapestry", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.sort-tapestry/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_sort-tapestry` of `algoglyph capabilities mcp` |
