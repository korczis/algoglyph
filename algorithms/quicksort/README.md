---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:f4517fde550407b0bcb0482402d46a3043ed8002813a068e305558bf327a1850
contract_version: 1
digest: sha256:649fb7105a25996c663600cb92f947008d1c5516f1ce280f7bddc4d4ef99eb7e
entry: quicksort
id: algoglyph.quicksort
params:
- keys
source: algorithm.rhai
summary: 'Sort a list of integer keys by partitioning: take the rightmost key of a subarray as its pivot, scan from the left for a key not smaller and from the right for a key not larger, exchange them, and when the scans cross put the pivot between the two sides; then sort each side the same way.'
title: Quicksort
views:
- readouts
- chart
- table
---

# Quicksort

Sort a list of integer keys by partitioning: take the rightmost key of a subarray as its pivot, scan from the left for a key not smaller and from the right for a key not larger, exchange them, and when the scans cross put the pivot between the two sides; then sort each side the same way.

Each row of `steps` is one partition: the subarray `lo..hi`, its pivot, the place `at` where the pivot ends, and the comparisons and exchanges it took (the pivot's own placement counted as an exchange). The pending subarrays are kept on a stack with the smaller side taken first, so `max_pending` stays near lg n. With the rightmost key as pivot, sorted input is the worst case: every pivot is the largest key of its subarray, and n keys cost (n − 1)(n + 4)/2 comparisons, 131,838 at 512.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [44, 75, 23, 43, … 12 items] | at most 512 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 43 |
| `exchanges` | 11 |
| `max_pending` | 4 |
| `n` | 12 |
| `partitions` | 8 |
| `sorted` | [12, 18, 23, 33, … 12 items] |
| `steps` | [{ 6 fields }, { 6 fields }, { 6 fields }, { 6 fields }, … 8 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `exchanges`, `max_pending`, `n`, `partitions`
- a chart of `sorted`
- a table of `steps` (["at", "comparisons", "exchanges", "hi", "lo", "pivot"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.quicksort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/quicksort) |
| CLI | `echo '{"keys":[44,75,23,43,55,12,64,77,33,18,61,50]}' \| just capabilities invoke algoglyph.quicksort -` |
| Rhai | `quicksort(#{ … })` or `invoke("algoglyph.quicksort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.quicksort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_quicksort` of `algoglyph capabilities mcp` |
