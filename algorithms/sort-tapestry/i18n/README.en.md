---
# Derived by `node scripts/i18n.mjs --write` from algorithms/sort-tapestry (i18n/*.md, algorithm.rhai, contract.json), algorithms/sort-tapestry/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: sort-tapestry
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Sort Tapestry

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/sort-tapestry?file=algorithms%2Fsort-tapestry%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Sort one row of non-negative integer keys with each of the tapestry's algorithms (bubble, cocktail shaker, insertion, selection, Shell with Ciura's gaps, comb, Lomuto quicksort, heapsort, bottom-up merge and LSD radix in base 4) and set their costs side by side, counted as the tapestry counts them.

## Motivation

Nobody sorts for the fun of it, yet databases, spreadsheets and search engines do it all day, and which
method they use depends on what is dear: comparing two keys, or moving them. The tapestry lets every
method work on the same shuffled rows, so the patterns can be compared as cloth and the bills as numbers.

## How it works

Each row of `algorithms` is one algorithm on the same keys: its comparisons and its writes, an exchange two writes, a merge or radix placement one, and the keys it leaves. The quadratic sorts pay n(n − 1)/2 comparisons or close to it, the n log n ones about n lg n, and radix sort none at all: one pass of n writes per base-4 digit of the largest key.

### Step by step

1. Take one row of keys and give each method its own copy.
2. Run the method and count each comparison of two keys as one.
3. Count each key written into the row as one, so an exchange counts two.
4. Set the bills side by side: ten methods, the same sorted row, ten prices.
5. Repeat with a row that is already sorted, reversed or full of ties, and see whose bill changes.

## Assumptions

- keys is a list of at most 192 integers, none of them negative.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `keys` | list of integers | `[9, 3, 14, 0, … 16 items]` | at most 192 items | one row of non-negative integer keys, in their input order |

## Output

| Field | Type |
|---|---|
| `algorithms` | list of records (algorithm, comparisons, sorted, writes) |
| `n` | integer |

## Complexity

**see the algorithm**

Doubling the row makes bubble, cocktail and insertion sort about four times dearer on shuffled keys, and
selection sort's comparisons always. Merge sort, quicksort and heapsort grow a little more than twice.
Radix sort pays by the length of the keys: one pass of n writes for every base-4 digit of the largest.

## Learning objectives

- Choose Radix LSD, base 4, at 96 values per row: 0 comparisons / row and 384 writes / row, one pass of n writes per base-4 digit of n − 1, four at 96.
- Choose Selection at 96 values per row: 4,560 comparisons / row, n(n − 1)/2 on every row, and at most 2(n − 1) writes.

## Common misconceptions

- Every sort compares keys; radix sort sorts every row with no comparison at all, only writes.
- The sort with fewer comparisons is the faster one; an exchange costs two writes, and selection sort, the hungriest for comparisons, writes less than any other here on a shuffled row.
- A cost belongs to an algorithm alone; it belongs to an algorithm and an input, and insertion sort on a sorted row needs only n − 1 comparisons.

## Exercises

- **largest-first** · Let selection sort pick the largest key instead of the smallest, then run it and read which properties the independent oracle names. What does its row look like now, and did its comparisons change?
- **skip-a-digit** · Let radix sort jump over every second base-4 digit. Which keys end up in the wrong order, and why not all?
- **check-lies** · The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/sort-tapestry) and run the request
below, a row in reverse. Bubble, cocktail and insertion sort each write 56 times, twice for each of the 28
pairs that stand the wrong way round. Then sort the row by hand first and run it again: those three write
nothing at all, while selection sort compares exactly as often as before.

```json input
{"keys":[7,6,5,4,3,2,1,0]}
```

## What the independent oracle checks

- `rows-hold-the-sorted-keys`: every method leaves the keys of the input in ascending order, and the methods stand in the order of the tapestry
- `neighbour-exchanges-count-inversions`: the methods that exchange only neighbours write twice for every pair that stood the wrong way round
- `costs-recounted-per-method`: the comparisons and writes of every method are those of the method written again

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that the check accepts a row exactly when it is ascending and holds every key as often as the input, that no input has two such rows, and states the row of each reference case; nothing proves that any of the methods sorts, or that algorithm.rhai computes this check.

## Teaching notes

Give groups the same shuffled cards and one method each, and let one member keep the bill. Compare the
bills only after everybody has finished. The first broken exercise sorts backwards at the same price, so a
bill alone proves nothing; the second forgets a digit and leaves some keys in place by luck.

## Accessibility

The trace is a table with one row per method: its name, comparisons and writes. The plate draws the rows in
colour, but it states the comparisons, the writes and the number of sorted rows as text beside it. The
method is chosen in a menu and the size of the rows with sliders that move with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[9,3,14,0,11,6,15,1,12,7,4,13,2,10,5,8]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.sort-tapestry) · [its plate](https://korczis.github.io/algoglyph/#/p/sort-tapestry) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/sort-tapestry?file=algorithms%2Fsort-tapestry%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[9,3,14,0,11,6,15,1,12,7,4,13,2,10,5,8]}' \| just capabilities invoke algoglyph.sort-tapestry -` |
| HTTP | `POST /capabilities/algoglyph.sort-tapestry/invoke` (`just capabilities http`) |
| MCP | `algoglyph_sort-tapestry` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:d9cf5df88eb8e06a10166e107dd29ef11bc8ec18e0e1804d034cbef30093a7d3` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/sort-tapestry/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:b95328a2b96d70ef7b3eb12faecf9d590da0dedee2ab52c17f7e4a05bacb0691` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
