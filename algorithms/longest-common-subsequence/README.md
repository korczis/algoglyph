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
  misconceptions:
  - The traceback finds the only longest common subsequence; there may be several of the same length, and the tie rule picks one.
  exercises:
  - id: predict-the-textbook-pair
    prompt: Before you run it, fill the table of ABCBDAB against BDCABA by hand and predict the length and the witness the traceback reads back (up on a tie); then run it and compare every cell.
    input: { a: ABCBDAB, b: BDCABA }
  - id: take-the-smaller-neighbour
    prompt: Break the table so a cell without a match takes the smaller of its two neighbours, then run it and read which properties the independent oracle names.
    input: { a: ABCBDAB, b: BDCABA }
    mutations:
    - { find: 'table[i][j] = if up >= left { up } else { left };', replace: 'table[i][j] = if up >= left { left } else { up };' }
    violates: [lcs-length-matches-reference, lcs-table-replays]
  - id: left-on-a-tie
    prompt: Make the traceback step left instead of up on a tie. The witness is still a longest common subsequence; run it and read which property the oracle refuses, and why the documented rule matters for a reproducible answer.
    input: { a: ABCBDAB, b: BDCABA }
    mutations:
    - { find: '} else if table[i - 1][j] >= table[i][j - 1] {', replace: '} else if table[i - 1][j] > table[i][j - 1] {' }
    violates: [lcs-path-replays]
  - id: check-lies
    prompt: The same broken table with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { a: ABCBDAB, b: BDCABA }
    mutations:
    - { find: 'table[i][j] = if up >= left { up } else { left };', replace: 'table[i][j] = if up >= left { left } else { up };' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [lcs-length-matches-reference, lcs-table-replays]
interaction: Choose the length of the first string; the second is drawn from the same four letters A, C, G and T at about that length. The table fills cell by cell from its three neighbours, then the traceback walks back from the far corner and takes a letter on every diagonal step.
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: lcs-strings-at-most-64, statement: 'a and b are strings of at most 64 characters each, the package''s declared limit.' }
  oracle: lcs-reference
  properties:
  - lcs-length-matches-reference
  - lcs-witness-is-common
  - lcs-table-replays
  - lcs-path-replays
  - lcs-cells-counted
  trace:
    path: path
    adapter: lcs-traceback
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that its own recursive model returns a subsequence of both strings that no common subsequence is longer than, and states each reference case's length to Lean; nothing proves that algorithm.rhai computes that model, nor its table, its traceback or its counts.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.LongestCommonSubsequence
      title: Longest common subsequence, the reference cases stated to Lean
      statement: (lcs (chars "{a}") (chars "{b}")).length = {length}
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'table[i][j] = if up >= left { up } else { left };', replace: 'table[i][j] = if up >= left { left } else { up };' }
    editViolates: lcs-length-matches-reference
    editLabel: the length
    stepWord: Traceback step
    lieViolates: [lcs-length-matches-reference, lcs-table-replays]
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
