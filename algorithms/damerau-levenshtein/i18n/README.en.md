---
# Derived by `node scripts/i18n.mjs --write` from algorithms/damerau-levenshtein (i18n/*.md, algorithm.rhai, contract.json), algorithms/damerau-levenshtein/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: damerau-levenshtein
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Damerau–Levenshtein distance

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/damerau-levenshtein?file=algorithms%2Fdamerau-levenshtein%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

The fewest edits that turn one string into another, where an edit replaces, inserts or deletes one character or swaps two neighbours.

## Motivation

Someone types `recieve` into a search field and finds nothing. They made one slip: two letters
changed places. A search can suggest `receive` when it knows how far two words lie from each other,
and it suggests the right one first when a swap counts as one slip and not as two.

## How it works

The rows of `table` spell the first string and its columns the second, row and column 0 being the empty prefix; a cell holds the distance of the two prefixes. It is the least of four: the cell above and one deletion, the cell to the left and one insertion, the diagonal cell and a replacement (nothing when the characters agree), and a swap. For the swap, look back in the first string for the last place of the second string's character and in the second for the last place of the first's; the characters between those places are deleted and inserted around it.

`variant` says how often a character may be edited. `unrestricted` is Lowrance and Wagner's distance: characters may be edited between the two that change places. `restricted`, also called optimal string alignment, lets a swap stand only where nothing lies between them, so no part of the string is edited twice; it is sometimes larger and is not a metric.

`steps` reads one cheapest script back from the corner, in the order of the strings. On a tie it takes the diagonal, then a swap, then a deletion, then an insertion. `cells` counts the cells that were worked out, row 0 and column 0 left aside.

### Step by step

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

## Assumptions

- a and b are strings of at most 64 characters each, the package's declared limit, and variant is unrestricted or restricted.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `a` | text | `"recieve"` |  | the rows, at most 64 characters |
| `b` | text | `"receive"` |  | the columns, at most 64 characters |
| `variant` | text | `"unrestricted"` |  | whether characters between two swapped ones may be edited too |

## Output

| Field | Type |
|---|---|
| `cells` | integer |
| `distance` | integer |
| `steps` | list of records (column, cost, distance, from, op, row, to) |
| `swaps` | integer |
| `table` | [array] |

## Complexity

**O(|a| · |b|) time and cells**

Every cell is written once and costs a few comparisons, because the last crosswise places are
remembered and never searched for. Two strings of 64 characters fill 4096 cells besides row 0 and
column 0. An earlier crosswise place is never needed, because it is never cheaper: its swap costs the
characters in between more, and the cell it starts from is smaller by at most as many. To look a word
up in a list, compare the lengths first; strings whose lengths differ by more than the allowed distance
need no table.

## Learning objectives

- Fill a cell from its three neighbours and from the last place where the two characters stand crosswise.
- Say what the two variants allow, and find a pair of strings on which they differ.
- Read a cheapest edit script back from the corner, a swap as one jump over the cells it covers.

## Common misconceptions

- A swap is two replacements; it is one slip of the hand, and counting it as two ranks the intended word behind strangers.
- The restricted and the unrestricted distance are the same; from ca to abc they are 3 and 2.
- The restricted distance is a metric; going from ca over ac to abc costs 2, going straight costs 3.

## Exercises

- **predict-the-swap** · Before you run it, say how many edits lead from recieve to receive, and which cell the swap jumps back to; then run it and find that jump in the script.
- **forget-the-swap** · Never look for a swap. What is left is the plain edit distance; read which properties the independent oracle names, by how much the distance grows, and why the script itself is still a true one.
- **free-between** · Forget what lies between the two characters and count every swap as one edit. The distance comes out too small, and the script no longer adds up.
- **check-lies** · The swap forgotten again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/damerau-levenshtein), choose
**Step** and run the reference request below. The script keeps three letters, swaps `ie` for `ei` and
keeps the last two: distance 1. Then set the strings to `ca` and `abc` and change the variant; the
distance goes from 2 to 3.

```json input
{"a":"recieve","b":"receive","variant":"unrestricted"}
```

## What the independent oracle checks

- `distance-by-shortest-way`: the distance is the length of a shortest way through every edit there is, found forwards
- `script-makes-the-second`: the edits, each the one it says and allowed by the variant, spell the first string on one side and the second on the other, and cost the distance
- `table-of-every-prefix`: every cell of the table is the distance of its two prefixes, and the cells are counted

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for a recursive model that tries every edit and every crosswise pair, that some script costs the distance and none costs less, that the distance is 0 exactly for equal strings, symmetric and between the difference of the lengths and the longer length, that the unrestricted one is never larger, that a script of cost n is n single edits of the string, and that the restricted one breaks the triangle inequality; it states each reference case to Lean. Nothing proves that algorithm.rhai, which fills a table and looks only at the last crosswise places, computes this model, nor that no sequence of single edits is shorter than the unrestricted distance.

## Teaching notes

Start with the plain edit table and the pair `recieve`, `receive`; it says 2, and everybody feels
that one slip was made. Let the class find which cell a swap should jump back to before you show
the rule. The pair `ca`, `abc` then separates the variants, and going through `ac` shows why the
restricted one is no metric: the detour is shorter than the straight way.

## Accessibility

The trace is a table with one row per edit: what it does, what it takes from the first string, what
it gives to the second, and the distance so far. The plate writes the number into every cell and lists
the script as text under the table, so nothing depends on colour. The Step slider moves with the
arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"a":"recieve","b":"receive","variant":"unrestricted"}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.damerau-levenshtein) · [its plate](https://korczis.github.io/algoglyph/#/p/damerau-levenshtein) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/damerau-levenshtein?file=algorithms%2Fdamerau-levenshtein%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"a":"recieve","b":"receive","variant":"unrestricted"}' \| just capabilities invoke algoglyph.damerau-levenshtein -` |
| HTTP | `POST /capabilities/algoglyph.damerau-levenshtein/invoke` (`just capabilities http`) |
| MCP | `algoglyph_damerau-levenshtein` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:643772cd33435d389bebed765b4aeca3b8d076da1ab720aa6a31d3702424cbdb` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/damerau-levenshtein/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:c695cf7e035dceff8fc64ba394b1f38c0fb2e328cc4ee75ad2f51f073bbb9cc8` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
