---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:f6d2b05af35eed7f5976d6a5345dfd9d75771a9bd5f7fd1bfde3c0208b9eac74
contract_version: 1
digest: sha256:caaa4bf8ad669edf224f7448862b7215d39691ec666f6e4bc2cfce5c44b326f5
entry: binary-search
id: algoglyph.binary-search
params:
- key
- keys
source: algorithm.rhai
summary: 'Find a key in an ascending list by keeping an interval that must hold it and probing its middle: the key is there, or it can only be in the left half, or only in the right.'
title: Binary search
views:
- readouts
- table
---

# Binary search

Find a key in an ascending list by keeping an interval that must hold it and probing its middle: the key is there, or it can only be in the left half, or only in the right.

Each row of `steps` is one probe: the interval `lo..hi`, the middle `mid`, the key found there and where the search went. Every probe halves the interval, so a search costs at most ⌊lg n⌋ + 1 probes, hit or miss (`bound`); a hit can stop early. The probes of every possible search together trace the implicit balanced binary search tree over the list.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `key` | integer | 31 |  |
| `keys` | json | [2, 3, 5, 7, … 15 items] | at most 4096 items |

## Result of the reference request

| Field | Value |
|---|---|
| `bound` | 4 |
| `found` | true |
| `index` | 10 |
| `n` | 15 |
| `probes` | 4 |
| `steps` | [{ 6 fields }, { 6 fields }, { 6 fields }, { 6 fields }] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `bound`, `found`, `index`, `n`, `probes`
- a table of `steps` (["hi", "lo", "mid", "probe", "value", "went"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.binary-search) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/binary-search) |
| CLI | `echo '{"key":31,"keys":[2,3,5,7,11,13,17,19,23,29,31,37,41,43,47]}' \| just capabilities invoke algoglyph.binary-search -` |
| Rhai | `binary_search(#{ … })` or `invoke("algoglyph.binary-search", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.binary-search/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_binary-search` of `algoglyph capabilities mcp` |
