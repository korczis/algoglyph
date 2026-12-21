---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:2c854d2203e6dbb47af875a78c3e2af64209eb19e105561d1b129f071b22e821
contract_version: 1
digest: sha256:bcc978f2118bd9e97c7e636b86d7c883adbf53895ac99082ff9e3669eb99a7db
entry: double-selection-sort
id: algoglyph.double-selection-sort
params:
- keys
source: algorithm.rhai
summary: Sort a list of integer keys by passes over the unsorted middle that find its minimum and its maximum together and exchange them to the two ends, so the middle shrinks by two keys a pass and there are ⌊n/2⌋ passes.
title: Double selection sort
views:
- readouts
- chart
---

# Double selection sort

Sort a list of integer keys by passes over the unsorted middle that find its minimum and its maximum together and exchange them to the two ends, so the middle shrinks by two keys a pass and there are ⌊n/2⌋ passes.

Each key of a pass is compared with the minimum so far and, when it is not smaller, with the maximum so far: between ⌊n²/4⌋ comparisons (reversed input) and 2⌊n²/4⌋ (sorted). A pass makes at most two exchanges, two array writes each. Long exchanges make the sort unstable.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 64 |
| `exchanges` | 8 |
| `n` | 12 |
| `passes` | 6 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `writes` | 16 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `exchanges`, `n`, `passes`, `writes`
- a chart of `sorted`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.double-selection-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/double-selection-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.double-selection-sort -` |
| Rhai | `double_selection_sort(#{ … })` or `invoke("algoglyph.double-selection-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.double-selection-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_double-selection-sort` of `algoglyph capabilities mcp` |
