---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:8c90d78ee2a53eb74ccc048fb5d8ec4706ce6e64c23c96ae49660b7c6f85872e
contract_version: 1
digest: sha256:be234a564c75e0040914ff1bb8f50572db038e163b9b774f5d81e9bdc40e84c5
entry: longest-common-subsequence
id: algoglyph.longest-common-subsequence
params:
- a
- b
source: algorithm.rhai
summary: 'The longest sequence of characters both strings contain in the same order, not necessarily side by side: fill a table over every pair of prefixes, then read one such sequence back from its corner.'
title: Longest common subsequence
views:
- readouts
- points
- grid
---

# Longest common subsequence

The longest sequence of characters both strings contain in the same order, not necessarily side by side: fill a table over every pair of prefixes, then read one such sequence back from its corner.

The rows of `table` spell the first string and its columns the second, row and column 0 being the empty prefix. A cell holds the length of the longest common subsequence of the two prefixes: one more than its diagonal neighbour when the characters match, otherwise the larger of the cells above and to the left. The traceback starts in the bottom-right corner: a diagonal step takes the matching character, any other step moves towards the larger neighbour (up on a tie); `path` lists the cells it visits as [row, column]. The characters collected, in reverse, are one longest common subsequence; there may be others of the same length. The same table with costs instead of lengths is edit distance and global alignment.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `a` | string | "ABCBDAB" |  |
| `b` | string | "BDCABA" |  |

## Result of the reference request

| Field | Value |
|---|---|
| `cells` | 42 |
| `lcs` | "BCBA" |
| `length` | 4 |
| `matching_cells` | 12 |
| `path` | [[7, 6], [6, 6], [5, 5], [4, 5], … 9 items] |
| `table` | [[0, 0, 0, 0, … 7 items], [0, 0, 0, 0, … 7 items], [0, 1, 1, 1, … 7 items], [0, 1, 1, 2, … 7 items], … 8 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `cells`, `lcs`, `length`, `matching_cells`
- a points of `path`
- a grid of `table`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.longest-common-subsequence) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/longest-common-subsequence) |
| CLI | `echo '{"a":"ABCBDAB","b":"BDCABA"}' \| just capabilities invoke algoglyph.longest-common-subsequence -` |
| Rhai | `longest_common_subsequence(#{ … })` or `invoke("algoglyph.longest-common-subsequence", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.longest-common-subsequence/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_longest-common-subsequence` of `algoglyph capabilities mcp` |
