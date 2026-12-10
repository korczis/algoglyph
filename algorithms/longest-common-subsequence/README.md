---
id: longest-common-subsequence
title: Longest common subsequence
taxonomy: foundations/dynamic-programming
status: live
engine: grid
labs:
  - dynamic-programming
sources:
  - id: sedgewick-aic-1990
    ref: Advanced Topics
tags:
  - dynamic programming
  - strings
  - alignment
complexity: "Θ(mn) time and space for strings of lengths m and n"
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
  - Fill a table over the prefixes of two strings from three neighbours per cell.
  - Read one longest common subsequence back by a traceback from the corner.
algorithm:
  paradigm: dynamic-programming
bounds:
  model: table cells computed
  worst: Θ(mn) for strings of lengths m and n
  space: Θ(mn)
---

The longest sequence both strings contain in order, read back from a filled table.

The rows spell the first string and the columns the second. A cell holds the length of the longest common subsequence of the two prefixes: one more than its diagonal neighbour when the letters match, otherwise the larger of the cells above and to the left.

The traceback starts in the bottom-right corner and walks back to the edge: a diagonal step takes the matching letter, any other step moves towards the larger neighbour. The letters collected in reverse are one longest common subsequence; there may be others of the same length.

The same table, with costs instead of lengths, is edit distance and global sequence alignment; the dependency on three neighbours is what lets it fill row by row.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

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

<!-- algorithms readme: end -->
