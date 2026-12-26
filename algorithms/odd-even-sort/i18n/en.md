---
schema: algoglyph.i18n/v1
id: odd-even-sort
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Odd-even transposition sort is bubble sort rearranged for parallel hardware. A round looks only at
pairs of neighbours that share no key, the odd pairs or the even pairs, so every pair of a round can
be ordered at the same moment by its own processor. Rounds alternate until an odd and an even round
both find nothing to exchange. It is the simplest sorting network, and a good place to separate two
costs that sequential code merges: the rounds, which are few, and the comparisons, which stay
quadratic.

## steps

1. If there are fewer than two keys, stop.
2. Odd round: compare the pairs (1, 2), (3, 4), … and exchange each pair whose left key is larger (two array writes).
3. Even round: do the same for the pairs (0, 1), (2, 3), ….
4. If neither round exchanged anything, every pair of neighbours is in order: stop.
5. Otherwise repeat from step 2.

## complexity-interpretation

The bound counts rounds, comparisons and array writes. An odd and an even round together compare
every pair of neighbours once, n − 1 comparisons, so the comparisons are the rounds times
(n − 1)/2. Every exchange is between neighbours and removes one inversion, so the writes are twice
the inversions, as in bubble sort. Habermann (1972) proved that n rounds sort any n keys, so the
last exchange comes within n rounds; this script then needs one more odd and even round with no
exchange to know it is done, 2 rounds and n − 1 comparisons on sorted input.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/odd-even-sort), choose
**Step** and run the reference request below, then read each round: odd or even, its comparisons
and its exchanges. Then run eight keys in reverse order and find the round of the last exchange:
the eighth, as Habermann's bound allows.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Ask learners to draw the pairs of an odd and an even round as brackets under the list and to see
that the brackets of one round never share a key, which is what makes a round one parallel step.
Then compare the Rounds readout with the comparisons: few rounds, quadratic work. The broken
exercise that starts each pair of rounds with the even pairs still sorts the list; the independent
oracle refuses its trace because the rounds no longer alternate as declared. Say aloud that the
Lean file proves that n pairs of rounds sort any keys, for its own model: that the script may stop
earlier is held by the oracle and the tests, not by a proof.

## accessibility

The picture draws one row per round: a mark for each pair the round compares, a green mark on its
left key, the pairs light amber when the round exchanged and grey when it was quiet. Nothing is said
by colour alone: the caption under the picture gives the round's number, whether its pairs are odd
or even, its comparisons and its exchanges, in words and numbers. The result's `steps` hold the
same rows as data, so a screen reader can follow the sort round by round. The Step slider moves
with the arrow keys.

## objective.rounds

Count the Rounds readout: every exchange falls within the first n rounds, and the run stops after at most 2⌈n/2⌉ + 2.

## objective.writes-are-inversions

Read the Array writes as twice the inversions, as in bubble sort.

## objective.sorted-two-rounds

See Already sorted end after two rounds and n − 1 comparisons.

## misconception.parallel-less-work

Parallel rounds make the total work smaller; on one processor it stays quadratic, and only the rounds are few.
