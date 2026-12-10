---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:f2cf779d4748d5f4e0de2765f56b9877f5ee66b57f500b3bf7acf0e28c63dc9a
contract_version: 1
digest: sha256:cf657de741e11489311670f7303301a4f03968ab15ff2c6ecae4af5837c60371
entry: library-sort
id: algoglyph.library-sort
params:
- keys
source: algorithm.rhai
summary: 'Sort a list of integer keys by insertion into a shelf with gaps, like books on a library shelf that leaves space: a binary search over the occupied cells finds each key''s place after the equal keys, and an insertion only shifts keys up to the nearest gap. After 1, 2, 4, … keys the shelf is rebalanced, the keys spread out with a gap after each.'
title: Library sort
views:
- readouts
- chart
---

# Library sort

Sort a list of integer keys by insertion into a shelf with gaps, like books on a library shelf that leaves space: a binary search over the occupied cells finds each key's place after the equal keys, and an insertion only shifts keys up to the nearest gap. After 1, 2, 4, … keys the shelf is rebalanced, the keys spread out with a gap after each.

The shelf has 2n + 2 cells. Keys are inserted in input order (the published algorithm inserts in random order for its high-probability bound; this one is deterministic). A comparison is one probe of the search; the shelf's cells are auxiliary writes, counted as the cells whose key changes from one insertion to the next; the copy back is n array writes, and there are ⌊lg(n − 1)⌋ + 1 rebalances.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `aux_writes` | 26 |
| `comparisons` | 29 |
| `n` | 12 |
| `rebalances` | 4 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `writes` | 12 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `aux_writes`, `comparisons`, `n`, `rebalances`, `writes`
- a chart of `sorted`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.library-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/library-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.library-sort -` |
| Rhai | `library_sort(#{ … })` or `invoke("algoglyph.library-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.library-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_library-sort` of `algoglyph capabilities mcp` |
