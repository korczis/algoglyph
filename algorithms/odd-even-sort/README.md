---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:f43b4862df15401b07e9531940b6678a5ea50c309f7da44dcf1013eedde8c7fd
contract_version: 1
digest: sha256:f4354f02d828f73b778e1b3d05cc2efbeca48a5bd146e08d982c72bae6f6b76d
entry: odd-even-sort
id: algoglyph.odd-even-sort
params:
- keys
source: algorithm.rhai
summary: Sort a list of integer keys by rounds that alternate between the odd pairs (1, 2), (3, 4), … and the even pairs (0, 1), (2, 3), …, exchanging every pair out of order; the pairs of a round are disjoint, so on a parallel machine a round is one step with one processor per pair. The sort stops after an odd and an even round with no exchange.
title: Odd-even transposition sort
views:
- readouts
- chart
---

# Odd-even transposition sort

Sort a list of integer keys by rounds that alternate between the odd pairs (1, 2), (3, 4), … and the even pairs (0, 1), (2, 3), …, exchanging every pair out of order; the pairs of a round are disjoint, so on a parallel machine a round is one step with one processor per pair. The sort stops after an odd and an even round with no exchange.

Each exchange is between neighbours, removes one inversion and costs two array writes, so `writes` is twice the inversions. n rounds always suffice (Habermann 1972); this one stops at most 2⌈n/2⌉ + 2 rounds in, after the two quiet rounds that prove the order. Only a strictly larger left key moves: the sort is stable.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 77 |
| `exchanges` | 36 |
| `last_exchange_round` | 11 |
| `n` | 12 |
| `rounds` | 14 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `writes` | 72 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `exchanges`, `last_exchange_round`, `n`, `rounds`, `writes`
- a chart of `sorted`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.odd-even-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/odd-even-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.odd-even-sort -` |
| Rhai | `odd_even_sort(#{ … })` or `invoke("algoglyph.odd-even-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.odd-even-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_odd-even-sort` of `algoglyph capabilities mcp` |
