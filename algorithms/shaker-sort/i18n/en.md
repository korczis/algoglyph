---
schema: algoglyph.i18n/v1
id: shaker-sort
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Cocktail shaker sort fixes the one thing that makes bubble sort slow on almost sorted input: a
small key near the end, a turtle, that bubble sort moves one place per pass. Shaker sort walks the
window forward and then backward, so a turtle travels all the way home in a single backward sweep,
and each end of the window jumps to the last exchange its sweep made, skipping keys already in
order. It is a lesson in what such a change can and cannot buy: the comparisons drop, but every
exchange still removes exactly one inversion, so the writes are those of bubble sort.

## steps

1. Let the window be the whole list.
2. Forward sweep: compare the neighbours of the window from left to right and exchange each pair whose right key is strictly smaller (two array writes); move the right end of the window to the last exchange.
3. Backward sweep: compare the neighbours from the new right end down to the left end and exchange the same way; move the left end to the last exchange.
4. Repeat from step 2 while the window holds at least two keys.

## complexity-interpretation

The bound counts comparisons and array writes. Every exchange is between neighbours and removes
one inversion, so the writes are twice the inversions whatever the sweeps do: none on sorted input,
n(n − 1) on reversed. The comparisons depend on how far each end of the window jumps: n − 1 on
sorted input, where the first sweep exchanges nothing and the window closes, and never more than
n(n − 1)/2, reached on reversed input. The reference request below takes 53 comparisons in 4
passes, where bubble sort takes 66 in 11.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/shaker-sort), choose
**Step** and run the reference request below, then read each sweep: its direction, its window, its
comparisons and exchanges, and where it moved that end of the window. Then run
`[2, 3, 4, 5, 6, 7, 8, 1]` and watch the first backward sweep carry the 1 home in six exchanges.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Run the same input through bubble sort and shaker sort and put the two Array writes readouts side
by side: they are equal, because both remove one inversion per exchange; only the comparisons
differ. The broken exercise that shrinks the window by one place instead of to the last exchange
still sorts, and the independent oracle refuses its comparisons. Say aloud what the Lean file
proves: that its own list model returns an ascending permutation of the input, and that each
reference case comes out of that model as stated; not that this Rhai computes the model.

## accessibility

The picture draws one row per sweep: a light amber band over the window the sweep compared and a
mark where it moved that end of the window, green for a forward sweep and blue for a backward one.
Nothing is said by colour alone: the caption under the picture gives the sweep's number, its pass,
its direction, its window, its comparisons, its exchanges and the new end of the window, in words
and numbers. The result's `steps` hold the same rows as data, so a screen reader can follow the
sort sweep by sweep. The Step slider moves with the arrow keys.

## objective.both-ends

Watch both ends of the band move to the last exchange of their pass, so a turtle travels left in a single backward pass.

## objective.writes-as-bubble

Read the Array writes as twice the inversions, exactly as in bubble sort; only the comparisons change.

## objective.sorted-and-reversed

Count n − 1 comparisons on Already sorted and n(n − 1)/2 on Reversed.

## misconception.saves-exchanges

Shaking in both directions saves exchanges; each exchange still removes one inversion, and only comparisons are saved.
