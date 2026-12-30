---
# Derived by `node scripts/i18n.mjs --write` from algorithms/longest-common-subsequence (i18n/*.md, algorithm.rhai, contract.json), algorithms/longest-common-subsequence/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: longest-common-subsequence
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Longest common subsequence

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/longest-common-subsequence?file=algorithms%2Flongest-common-subsequence%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

The longest sequence of characters both strings contain in the same order, not necessarily side by side: fill a table over every pair of prefixes, then read one such sequence back from its corner.

## Motivation

The longest common subsequence is the measure of likeness behind `diff`, the comparison of DNA and
protein sequences, and the merge of two edited versions of a text: what two sequences keep in the
same order once everything else is deleted. Trying every subsequence of one string costs 2^m checks;
the table over pairs of prefixes answers in m·n cells, because each cell needs only three neighbours
already filled. It is the clearest first example of dynamic programming: an exponential recursion
whose subproblems overlap, turned into a table filled once.

## How it works

The rows of `table` spell the first string and its columns the second, row and column 0 being the empty prefix. A cell holds the length of the longest common subsequence of the two prefixes: one more than its diagonal neighbour when the characters match, otherwise the larger of the cells above and to the left. The traceback starts in the bottom-right corner: a diagonal step takes the matching character, any other step moves towards the larger neighbour (up on a tie); `path` lists the cells it visits as [row, column]. The characters collected, in reverse, are one longest common subsequence; there may be others of the same length. The same table with costs instead of lengths is edit distance and global alignment.

### Step by step

1. Make a table of (m + 1) × (n + 1) cells, the rows for the prefixes of `a`, the columns for the prefixes of `b`; row 0 and column 0 stay 0, the empty prefix.
2. Fill the cells row by row: when the characters of row i and column j match, the cell is one more than its diagonal neighbour.
3. Otherwise the cell is the larger of the cell above and the cell to the left.
4. The bottom-right corner is the length of a longest common subsequence.
5. Walk back from the corner: on a match step diagonally and take the character; otherwise step towards the larger neighbour, up on a tie, until an edge is reached. The characters taken, read backwards, are one longest common subsequence.

```math
x = L_{i-1,j-1} + 1, \qquad y = \max(L_{i-1,j}, L_{i,j-1}), \qquad L_{i,j} = \begin{cases} x & a_i = b_j \\ y & a_i \ne b_j \end{cases}
```

Where the two characters match, the cell is x, one more than its diagonal neighbour; elsewhere it is y,
the larger of the cell above and the cell to the left.

## Assumptions

- a and b are strings of at most 64 characters each, the package's declared limit.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `a` | text | `"ABCBDAB"` |  | the rows, at most 64 characters |
| `b` | text | `"BDCABA"` |  | the columns, at most 64 characters |

## Output

| Field | Type |
|---|---|
| `cells` | integer |
| `lcs` | text |
| `length` | integer |
| `matching_cells` | integer |
| `path` | [array] |
| `table` | [array] |

## Complexity

**Θ(mn) time and space for strings of lengths m and n**

The bound counts table cells: every one of the m·n inner cells is computed once, in constant work,
so time and space are both Θ(mn), 4,096 cells at the limit of 64 characters each. The traceback adds
at most m + n steps. Only the length needs no more than two rows of the table; the witness needs the
whole table, or a cleverer divide-and-conquer (Hirschberg) to read it back in linear space. The
brute force the package's own check runs is exponential, which is why it stops at twelve characters.

## Learning objectives

- Fill a table over the prefixes of two strings from three neighbours per cell.
- Read one longest common subsequence back by a traceback from the corner.

## Common misconceptions

- The traceback finds the only longest common subsequence; there may be several of the same length, and the tie rule picks one.

## Exercises

- **predict-the-textbook-pair** · Before you run it, fill the table of ABCBDAB against BDCABA by hand and predict the length and the witness the traceback reads back (up on a tie); then run it and compare every cell.
- **take-the-smaller-neighbour** · Break the table so a cell without a match takes the smaller of its two neighbours, then run it and read which properties the independent oracle names.
- **left-on-a-tie** · Make the traceback step left instead of up on a tie. The witness is still a longest common subsequence; run it and read which property the oracle refuses, and why the documented rule matters for a reproducible answer.
- **check-lies** · The same broken table with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/longest-common-subsequence),
choose **Step** and run the reference request below, then follow the traceback cell by cell from the
corner: every green, diagonal step takes a character. Then swap the two strings and run it again: the
length stays 4, but the witness may change, because the tie rule now looks at the other string first.

```json input
{"a":"ABCBDAB","b":"BDCABA"}
```

## What the independent oracle checks

- `lcs-length-matches-reference`: the length equals that of a two-row dynamic programme written apart from the package
- `lcs-witness-is-common`: the witness is a subsequence of both strings and as long as the reported length
- `lcs-table-replays`: the table has a row per prefix of a and a column per prefix of b, its edges are zero, every cell follows from its three neighbours, and its corner is the length
- `lcs-path-replays`: the traceback starts in the corner, steps diagonally on a match and otherwise towards the larger neighbour (up on a tie), stops on an edge, and its diagonal steps spell the witness backwards
- `lcs-cells-counted`: the cells are m·n and the matching cells are the pairs of equal characters, recounted from the strings

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own recursive model returns a subsequence of both strings that no common subsequence is longer than, and states each reference case's length to Lean; nothing proves that algorithm.rhai computes that model, nor its table, its traceback or its counts.

## Teaching notes

Ask learners to fill the 8 × 7 table of the reference pair by hand before running it, and to list
every longest common subsequence they can find: there are several of length 4. The broken exercises
contrast a loud and a quiet failure: taking the smaller neighbour shortens the answer and the oracle
names the length and the table, while stepping left on a tie still returns a longest common
subsequence and only the replay of the documented traceback refuses it. Say aloud what the Lean file
proves: that its own recursive model returns a common subsequence no common subsequence is longer
than, not that this Rhai computes it; the Rhai is conformance-tested by the oracle and the cases.

## Accessibility

The picture draws the table as a grid of cells and marks every cell the traceback has reached: green
for a diagonal step that takes a character, amber for a step towards the larger neighbour. Nothing is
said by colour alone, as the caption under the picture gives the step's number, its row and column and
whether it took a character, as words and numbers. The result's `path` holds the same cells as data,
so a screen reader can follow the traceback cell by cell. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"a":"ABCBDAB","b":"BDCABA"}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.longest-common-subsequence) · [its plate](https://korczis.github.io/algoglyph/#/p/longest-common-subsequence) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/longest-common-subsequence?file=algorithms%2Flongest-common-subsequence%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"a":"ABCBDAB","b":"BDCABA"}' \| just capabilities invoke algoglyph.longest-common-subsequence -` |
| HTTP | `POST /capabilities/algoglyph.longest-common-subsequence/invoke` (`just capabilities http`) |
| MCP | `algoglyph_longest-common-subsequence` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:6791eee2106ade6729d985587d0fd979397217d2ba9a96bf2e1f46b94f8c49da` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/longest-common-subsequence/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:9e71ef3d788d093ab114bd80f1a2a209484111788d07d1bbe856b1d67ba5b6df` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
