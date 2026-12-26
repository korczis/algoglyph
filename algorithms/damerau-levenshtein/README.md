---
id: damerau-levenshtein
title: Damerau–Levenshtein distance
aliases:
  - edit distance with transpositions
  - optimal string alignment
  - OSA distance
taxonomy: strings/similarity
status: live
engine: string
schema: algoglyph.entry/v2
sources:
  - id: damerau-1964
    ref: "the four slips a typist makes: a wrong, a missing and an extra letter, and two swapped"
    purpose: history
  - id: lowrance-wagner-1975
    ref: "the table with the last crosswise places, and why it finds the least"
    purpose: algorithm-reference
tags:
  - edit-distance
  - transposition
  - spelling
related:
  - levenshtein-matrix
  - longest-common-subsequence
interaction: "The Letters swapped slider sets how many neighbours change places in the second name, beside one mistyped letter; Edits between swapped letters chooses the variant. The Input menu and the Name length at least slider pick the names and so the size of the table. Each swap counts one, and the readouts show what the distance would be without swaps."
complexity: "O(|a| · |b|) time and cells"
motivation: A typist swaps two letters as easily as they miss one; a search that suggests the word they meant has to count that as one slip, not two.
pedagogy:
  difficulty: intermediate
  objectives:
  - Fill a cell from its three neighbours and from the last place where the two characters stand crosswise.
  - Say what the two variants allow, and find a pair of strings on which they differ.
  - Read a cheapest edit script back from the corner, a swap as one jump over the cells it covers.
  prerequisites:
  - levenshtein-matrix
  misconceptions:
  - A swap is two replacements; it is one slip of the hand, and counting it as two ranks the intended word behind strangers.
  - The restricted and the unrestricted distance are the same; from ca to abc they are 3 and 2.
  - The restricted distance is a metric; going from ca over ac to abc costs 2, going straight costs 3.
  exercises:
  - id: predict-the-swap
    prompt: Before you run it, say how many edits lead from recieve to receive, and which cell the swap jumps back to; then run it and find that jump in the script.
    input: { a: recieve, b: receive, variant: unrestricted }
  - id: forget-the-swap
    prompt: Never look for a swap. What is left is the plain edit distance; read which properties the independent oracle names, by how much the distance grows, and why the script itself is still a true one.
    input: { a: recieve, b: receive, variant: unrestricted }
    mutations:
    - { find: 'if c[0] > 0 {', replace: 'if false {' }
    violates: [distance-by-shortest-way, table-of-every-prefix]
  - id: free-between
    prompt: Forget what lies between the two characters and count every swap as one edit. The distance comes out too small, and the script no longer adds up.
    input: { a: ca, b: abc, variant: unrestricted }
    mutations:
    - { find: 'let swapped = table[c[0] - 1][c[1] - 1] + (i - c[0]) + (j - c[1]) - 1;', replace: 'let swapped = table[c[0] - 1][c[1] - 1] + 1;' }
    violates: [distance-by-shortest-way, script-makes-the-second, table-of-every-prefix]
  - id: check-lies
    prompt: The swap forgotten again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.
    input: { a: recieve, b: receive, variant: unrestricted }
    mutations:
    - { find: 'if c[0] > 0 {', replace: 'if false {' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [distance-by-shortest-way, table-of-every-prefix]
algorithm:
  paradigm: dynamic-programming
  properties: { deterministic: true }
  limitations:
  - "Every edit costs one. With other prices this table finds the cheapest sequence of single edits only while two swaps cost at least one insertion and one deletion."
  - "Characters are Unicode code points: an accent written as its own mark is one character more, and letters differing in case differ. Fold the strings first where that should not count."
bounds:
  model: cells written and character comparisons
  best: '(|a| + 1)(|b| + 1) cells and |a| · |b| comparisons'
  worst: '(|a| + 1)(|b| + 1) cells and |a| · |b| comparisons'
  space: '(|a| + 1)(|b| + 1) cells'
experiments:
  - id: no-swaps
    title: One mistyped letter and no swap
    params: { swaps: 0 }
    observe: Both readouts agree. Without a swap this is the plain edit table, though every crosswise pair is still considered.
  - id: many-swaps
    title: Four swaps in a long name
    params: { swaps: 4, n: 30 }
    observe: Follow the script back from the corner. Each swap jumps two rows and two columns at once and counts one.
  - id: not-twice
    title: The restricted variant
    params: { variant: restricted, swaps: 3 }
    observe: Fewer swaps are considered, only those of direct neighbours; on names with a few slips the distance rarely changes.
claims:
  - id: a-swap-counts-once
    statement: >-
      At seed 1 the pair is "Radek Marie Novák" against "Rade kMari eNovát": two swaps and one
      replaced letter, which lie apart from each other, so the distance is 3.
    readout: Distance
    expect: { value: 3 }
    setup:
      seed: 1
  - id: without-swaps-twice
    statement: >-
      Without swaps each of the two costs two edits on the same pair, so the plain distance is
      2 + 2 + 1 = 5.
    readout: Distance without swaps
    expect: { value: 5 }
    setup:
      seed: 1
  - id: cells-by-lengths
    statement: >-
      Every cell is written once: two strings of 17 characters fill (17 + 1)(17 + 1) = 324 cells, row 0 and column 0 included.
    readout: Cells written
    expect: { value: 324 }
    setup:
      seed: 1
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: edit-strings-at-most-64, statement: 'a and b are strings of at most 64 characters each, the package''s declared limit, and variant is unrestricted or restricted.' }
  oracle: edits-shortest-way
  properties:
  - distance-by-shortest-way
  - script-makes-the-second
  - table-of-every-prefix
  trace:
    path: steps
    adapter: string-edits
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: "Lean proves, for a recursive model that tries every edit and every crosswise pair, that some script costs the distance and none costs less, that the distance is 0 exactly for equal strings, symmetric and between the difference of the lengths and the longer length, that the unrestricted one is never larger, that a script of cost n is n single edits of the string, and that the restricted one breaks the triangle inequality; it states each reference case to Lean. Nothing proves that algorithm.rhai, which fills a table and looks only at the last crosswise places, computes this model, nor that no sequence of single edits is shorter than the unrestricted distance."
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.DamerauLevenshtein
      title: Damerau–Levenshtein distance, the reference cases stated to Lean
      statement: 'distance "{variant}" "{a}" "{b}" = {distance}'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'if c[0] > 0 {', replace: 'if false {' }
    editViolates: distance-by-shortest-way
    editLabel: the distance
    stepWord: Edit
    lieViolates: [distance-by-shortest-way]
---

The fewest edits that turn one string into another, where swapping two neighbours counts as one edit.

Damerau looked at misspelt words in 1964 and found that most hold a single slip: a wrong letter, a
missing one, an extra one, or two that changed places. The plain edit distance counts the last kind
as two. This one adds it to the table: besides its three neighbours, a cell looks at the last place
where its two characters stand crosswise and jumps back over it.

The variants differ in what may happen between the two characters that change places. The
unrestricted distance deletes and inserts there at the usual price; the restricted one, often called
optimal string alignment, allows a swap of neighbours only and edits no part twice. From `ca` to `abc`
the first needs 2 edits and the second 3. The restricted distance is not a metric.

The Rust kernel of the same distance (`edits` in algoglyph-kernels) is meant for the search of Grand
Finale, which can then suggest the word a mistyped one stands for.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `a` | string | "recieve" |  |
| `b` | string | "receive" |  |
| `variant` | string | "unrestricted" | one of ["unrestricted", "restricted"] |

## Result of the reference request

| Field | Value |
|---|---|
| `cells` | 49 |
| `distance` | 1 |
| `steps` | [{ 7 fields }, { 7 fields }, { 7 fields }, { 7 fields }, { 7 fields }, { 7 fields }] |
| `swaps` | 1 |
| `table` | [[0, 1, 2, 3, … 8 items], [1, 0, 1, 2, … 8 items], [2, 1, 0, 1, … 8 items], [3, 2, 1, 0, … 8 items], … 8 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `cells`, `distance`, `swaps`
- a table of `steps` (["column", "cost", "distance", "from", … 7 items])
- a grid of `table`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.damerau-levenshtein) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/damerau-levenshtein) |
| CLI | `echo '{"a":"recieve","b":"receive","variant":"unrestricted"}' \| just capabilities invoke algoglyph.damerau-levenshtein -` |
| Rhai | `damerau_levenshtein(#{ … })` or `invoke("algoglyph.damerau-levenshtein", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.damerau-levenshtein/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_damerau-levenshtein` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
