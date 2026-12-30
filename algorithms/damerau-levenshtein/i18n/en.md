---
schema: algoglyph.i18n/v1
id: damerau-levenshtein
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Someone types `recieve` into a search field and finds nothing. They made one slip: two letters
changed places. A search can suggest `receive` when it knows how far two words lie from each other,
and it suggests the right one first when a swap counts as one slip and not as two.

## steps

1. Give row 0 and column 0 their numbers: from or to the empty string there are only insertions or deletions.
2. Take the next cell, row by row. Its three neighbours offer a deletion, an insertion, and keeping or replacing the character.
3. Look for a swap: the last row above whose character is this column's, and the last column to the left whose character is this row's.
4. If both exist, add to the cell before them one edit for the swap and one for every character between. In the restricted variant nothing may lie between.
5. Write the least of the four offers.
6. When the table is full, the corner is the distance.
7. Walk back from the corner through the cells the values came from; a swap jumps over the rows and columns it covers.

```math
x = D_{i-1,j} + 1, \qquad y = D_{i,j-1} + 1, \qquad z = D_{i-1,j-1} + c, \qquad D_{i,j} = \min(x, y, z, s)
```

The four offers are a deletion x, an insertion y, keeping (c = 0) or replacing (c = 1) the character, z,
and the swap s.

```math
s = D_{k-1,l-1} + (i - k - 1) + 1 + (j - l - 1)
```

A swap with the row k and the column l adds, to the cell before them, one edit for itself and one for
every character between.

## complexity-interpretation

Every cell is written once and costs a few comparisons, because the last crosswise places are
remembered and never searched for. Two strings of 64 characters fill 4096 cells besides row 0 and
column 0. An earlier crosswise place is never needed, because it is never cheaper: its swap costs the
characters in between more, and the cell it starts from is smaller by at most as many. To look a word
up in a list, compare the lengths first; strings whose lengths differ by more than the allowed distance
need no table.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/damerau-levenshtein), choose
**Step** and run the reference request below. The script keeps three letters, swaps `ie` for `ei` and
keeps the last two: distance 1. Then set the strings to `ca` and `abc` and change the variant; the
distance goes from 2 to 3.

```json input
{"a":"recieve","b":"receive","variant":"unrestricted"}
```

## teaching

Start with the plain edit table and the pair `recieve`, `receive`; it says 2, and everybody feels
that one slip was made. Let the class find which cell a swap should jump back to before you show
the rule. The pair `ca`, `abc` then separates the variants, and going through `ac` shows why the
restricted one is no metric: the detour is shorter than the straight way.

## accessibility

The trace is a table with one row per edit: what it does, what it takes from the first string, what
it gives to the second, and the distance so far. The plate writes the number into every cell and lists
the script as text under the table, so nothing depends on colour. The Step slider moves with the
arrow keys.

## objective.four-offers

Fill a cell from its three neighbours and from the last place where the two characters stand crosswise.

## objective.two-variants

Say what the two variants allow, and find a pair of strings on which they differ.

## objective.read-the-script

Read a cheapest edit script back from the corner, a swap as one jump over the cells it covers.

## misconception.two-replacements

A swap is two replacements; it is one slip of the hand, and counting it as two ranks the intended word behind strangers.

## misconception.same-distance

The restricted and the unrestricted distance are the same; from ca to abc they are 3 and 2.

## misconception.a-metric

The restricted distance is a metric; going from ca over ac to abc costs 2, going straight costs 3.
