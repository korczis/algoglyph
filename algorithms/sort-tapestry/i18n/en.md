---
schema: algoglyph.i18n/v1
id: sort-tapestry
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Nobody sorts for the fun of it, yet databases, spreadsheets and search engines do it all day, and which
method they use depends on what is dear: comparing two keys, or moving them. The tapestry lets every
method work on the same shuffled rows, so the patterns can be compared as cloth and the bills as numbers.

## steps

1. Take one row of keys and give each method its own copy.
2. Run the method and count each comparison of two keys as one.
3. Count each key written into the row as one, so an exchange counts two.
4. Set the bills side by side: ten methods, the same sorted row, ten prices.
5. Repeat with a row that is already sorted, reversed or full of ties, and see whose bill changes.

## complexity-interpretation

Doubling the row makes bubble, cocktail and insertion sort about four times dearer on shuffled keys, and
selection sort's comparisons always. Merge sort, quicksort and heapsort grow a little more than twice.
Radix sort pays by the length of the keys: one pass of n writes for every base-4 digit of the largest.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/sort-tapestry) and run the request
below, a row in reverse. Bubble, cocktail and insertion sort each write 56 times, twice for each of the 28
pairs that stand the wrong way round. Then sort the row by hand first and run it again: those three write
nothing at all, while selection sort compares exactly as often as before.

```json input
{"keys":[7,6,5,4,3,2,1,0]}
```

## teaching

Give groups the same shuffled cards and one method each, and let one member keep the bill. Compare the
bills only after everybody has finished. The first broken exercise sorts backwards at the same price, so a
bill alone proves nothing; the second forgets a digit and leaves some keys in place by luck.

## accessibility

The trace is a table with one row per method: its name, comparisons and writes. The plate draws the rows in
colour, but it states the comparisons, the writes and the number of sorted rows as text beside it. The
method is chosen in a menu and the size of the rows with sliders that move with the arrow keys.

## objective.radix-without-comparison

Choose Radix LSD, base 4, at 96 values per row: 0 comparisons / row and 384 writes / row, one pass of n writes per base-4 digit of n − 1, four at 96.

## objective.selection-every-pair

Choose Selection at 96 values per row: 4,560 comparisons / row, n(n − 1)/2 on every row, and at most 2(n − 1) writes.

## misconception.every-sort-compares

Every sort compares keys; radix sort sorts every row with no comparison at all, only writes.

## misconception.fewer-comparisons-is-faster

The sort with fewer comparisons is the faster one; an exchange costs two writes, and selection sort, the hungriest for comparisons, writes less than any other here on a shuffled row.

## misconception.cost-belongs-to-the-method

A cost belongs to an algorithm alone; it belongs to an algorithm and an input, and insertion sort on a sorted row needs only n − 1 comparisons.
