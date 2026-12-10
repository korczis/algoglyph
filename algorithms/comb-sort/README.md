---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:685713447a57417ae1eacb8bff08b1c3ccf59982146e653392911d8eba538efe
contract_version: 1
digest: sha256:21bf109325e91a14a53f4331b18e7d7cf76efa5ba4428f9b4d5c8b38eb24200f
entry: comb-sort
id: algoglyph.comb-sort
params:
- keys
source: algorithm.rhai
summary: 'Sort a list of integer keys by bubble passes over keys a gap apart: the gap starts at n and shrinks to ⌊10g/13⌋ (the shrink factor 1.3) before every pass, and once it is 1 the passes go on until one exchanges nothing.'
title: Comb sort
views:
- readouts
- chart
- chart
---

# Comb sort

Sort a list of integer keys by bubble passes over keys a gap apart: the gap starts at n and shrinks to ⌊10g/13⌋ (the shrink factor 1.3) before every pass, and once it is 1 the passes go on until one exchanges nothing.

`gaps` lists the gap of every pass in order. Each pass with gap g makes n − g comparisons; an exchange is two array writes. The early large gaps move small keys near the end ("turtles") forward quickly, which plain bubble sort does one place per pass. Long exchanges make the sort unstable.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 512 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 58 |
| `exchanges` | 17 |
| `gaps` | [9, 6, 4, 3, … 7 items] |
| `n` | 12 |
| `passes` | 7 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `writes` | 34 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `exchanges`, `n`, `passes`, `writes`
- a chart of `gaps`
- a chart of `sorted`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.comb-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/comb-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.comb-sort -` |
| Rhai | `comb_sort(#{ … })` or `invoke("algoglyph.comb-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.comb-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_comb-sort` of `algoglyph capabilities mcp` |
