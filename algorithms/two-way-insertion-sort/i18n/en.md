---
schema: algoglyph.i18n/v1
id: two-way-insertion-sort
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Straight insertion sort grows its sorted run in one direction only, so a small key has to push
every larger key along. Two-way insertion sort puts the first key in the middle of an output area
twice the size of the input and lets the run grow both ways: a key opens its slot by shifting
whichever side of it is shorter. A new minimum or a new maximum then costs no shift at all, which
is why reversed input, the worst case of straight insertion, is one of its best cases. It is the
plainest example of buying fewer moves with extra space, and of a saving that is a constant factor
rather than a change in growth.

## steps

1. Put the first key in the middle cell of an empty strip of 2n + 1 cells; it is the block.
2. Take the next key and search the block by halving it, ending after the last key that is not greater than the new key, so equal keys keep their input order.
3. Count the keys of the block left and right of that slot; if the left side is strictly shorter, shift it one cell left, otherwise shift the right side one cell right.
4. Write the new key into the opened cell; the block has grown by one at one of its ends.
5. When every key is in, copy the block back into the array, n array writes.

## complexity-interpretation

The bound counts comparisons, array writes and auxiliary writes separately. The i-th insertion
searches a block of i keys, so it makes ⌊lg i⌋ or ⌊lg i⌋ + 1 probes whatever the order: 1,793 on 256
reversed keys. The array writes are only the copy back, exactly n on every input. The auxiliary
writes are the cells that change: each new key and every key its side shifted, so n plus all the
shifts. A key never shifts more than half the block, so the shifts are at most about n²/4, still
quadratic: organ-pipe input at 64 keys shifts 341 keys, while sorted and reversed input shift none
and write n auxiliary cells.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/two-way-insertion-sort),
choose **Step** and run the reference request below, then read each insertion: the key, its slot in
the block, the probes, the side that opened and how many keys it shifted. Then reverse the list and
run it again: every key opens the empty left side and nothing shifts. Finally run `[5, 1, 9, 3, 4]`:
the 4 has two keys on each side, and the tie opens the right side.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Ask learners to predict, before each insertion, which side will move and how many keys, from the
key's rank in the block alone; then let them check the row. The broken exercises are chosen so
that the output can still look right: when every insertion opens the longer side instead of the
shorter one, the list is still sorted, yet the independent oracle refuses the left and right shift
counts, because the work no longer follows the rule that makes the method worth its extra space.
Say aloud what the Lean file proves: that its own list model returns an ascending permutation of
the input, and that the model's output on each reference case is the expected list; not that this
Rhai computes that model. The Rhai is conformance-tested by the oracle and the reference cases.

## accessibility

The picture draws one row per insertion: a grey band over the block of keys already placed, an
amber band over the keys the opened side shifted and a green mark at the slot the key went into.
Nothing is said by colour alone, as the caption under the picture gives the insertion's number, its
key, its slot, its probes and which side shifted how many keys as words and numbers. The result's
`steps` hold the same rows as data, so a screen reader can follow the sort insertion by insertion.
The Step slider moves with the arrow keys.

## objective.both-directions

Watch the run spread from the middle of the auxiliary strip in both directions, each key shifting the shorter side.

## objective.ends-cost-nothing

Count n auxiliary writes on Already sorted and on Reversed, where every key lands at an end of the run without a shift.

## objective.copy-back

Count exactly n array writes on every input, the copy back from the output area.

## misconception.changes-the-growth

Growing in both directions changes the growth of the shifts; it saves a constant factor, and they stay quadratic.
