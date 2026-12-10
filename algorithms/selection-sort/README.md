---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:d72137f014825cad5cbb5fddacbc549314387b1b45cb3485a652c9424c6c2995
contract_version: 1
digest: sha256:af15419cac5bcc15b3fc5739bb39b9db6239448953f32770eec0a376b27010e7
entry: selection-sort
id: algoglyph.selection-sort
params:
- keys
source: algorithm.rhai
summary: Sort a list of integer keys by selecting, for each position from the left, the smallest key of the rest and exchanging it into that position.
title: Selection sort
views:
- readouts
- chart
---

# Selection sort

Sort a list of integer keys by selecting, for each position from the left, the smallest key of the rest and exchanging it into that position.

The scans compare every pair once: n(n − 1)/2 comparisons on every input, sorted or not. A position whose minimum is already in place costs nothing, any other one exchange of two array writes, so the writes never exceed 2(n − 1) and are none on sorted input: the fewest exchanges of the elementary sorts. Long exchanges make the sort unstable.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 66 |
| `exchanges` | 7 |
| `n` | 12 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `writes` | 14 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `exchanges`, `n`, `writes`
- a chart of `sorted`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.selection-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/selection-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.selection-sort -` |
| Rhai | `selection_sort(#{ … })` or `invoke("algoglyph.selection-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.selection-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_selection-sort` of `algoglyph capabilities mcp` |
