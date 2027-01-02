---
schema: algoglyph.i18n/v1
id: longest-common-subsequence
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

The longest common subsequence is the measure of likeness behind `diff`, the comparison of DNA and
protein sequences, and the merge of two edited versions of a text: what two sequences keep in the
same order once everything else is deleted. Trying every subsequence of one string costs 2^m checks;
the table over pairs of prefixes answers in m·n cells, because each cell needs only three neighbours
already filled. It is the clearest first example of dynamic programming: an exponential recursion
whose subproblems overlap, turned into a table filled once.

## steps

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

## complexity-interpretation

The bound counts table cells: every one of the m·n inner cells is computed once, in constant work,
so time and space are both Θ(mn), 4,096 cells at the limit of 64 characters each. The traceback adds
at most m + n steps. Only the length needs no more than two rows of the table; the witness needs the
whole table, or a cleverer divide-and-conquer (Hirschberg) to read it back in linear space. The
brute force the package's own check runs is exponential, which is why it stops at twelve characters.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/longest-common-subsequence),
choose **Step** and run the reference request below, then follow the traceback cell by cell from the
corner: every green, diagonal step takes a character. Then swap the two strings and run it again: the
length stays 4, but the witness may change, because the tie rule now looks at the other string first.

```json input
{"a":"ABCBDAB","b":"BDCABA"}
```

## teaching

Ask learners to fill the 8 × 7 table of the reference pair by hand before running it, and to list
every longest common subsequence they can find: there are several of length 4. The broken exercises
contrast a loud and a quiet failure: taking the smaller neighbour shortens the answer and the oracle
names the length and the table, while stepping left on a tie still returns a longest common
subsequence and only the replay of the documented traceback refuses it. Say aloud what the Lean file
proves: that its own recursive model returns a common subsequence no common subsequence is longer
than, not that this Rhai computes it; the Rhai is conformance-tested by the oracle and the cases.

## accessibility

The picture draws the table as a grid of cells and marks every cell the traceback has reached: green
for a diagonal step that takes a character, amber for a step towards the larger neighbour. Nothing is
said by colour alone, as the caption under the picture gives the step's number, its row and column and
whether it took a character, as words and numbers. The result's `path` holds the same cells as data,
so a screen reader can follow the traceback cell by cell. The Step slider moves with the arrow keys.

## objective.fill-the-table

Fill a table over the prefixes of two strings from three neighbours per cell.

## objective.read-the-traceback

Read one longest common subsequence back by a traceback from the corner.

## misconception.only-one-answer

The traceback finds the only longest common subsequence; there may be several of the same length, and the tie rule picks one.
