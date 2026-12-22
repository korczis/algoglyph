---
schema: algoglyph.i18n/v1
id: exchange-sort
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Exchange sort is the most literal way to put a smallest key first: compare the first position
with every later one and swap whenever the later key is smaller, then do the same for the second
position, and so on. It compares every pair exactly once, so its comparisons never depend on the
input, and it exchanges far more than it needs to: each new smallest key met during a scan is
swapped in, although only the last of them stays. Set beside selection sort, which makes the same
comparisons but remembers the minimum and swaps once, it shows what remembering a position saves.

## steps

1. Take position 0.
2. Compare the key there with each later key in turn; whenever the later key is smaller, exchange the two (two array writes), so the position always holds the smallest key seen so far.
3. After the scan the position holds the smallest key from it onwards: move to the next position.
4. Stop when one position is left; it holds the largest key.

## complexity-interpretation

The bound counts comparisons and array writes. The scan of position i compares the n − 1 − i keys
after it, so every input costs n(n − 1)/2 comparisons: 32,640 at the limit of 256 keys. A scan
exchanges once for every key that is smaller than all the keys it held before, the running minima
of the rest, so sorted input exchanges nothing and reversed input exchanges every pair, n(n − 1)/2
exchanges and n(n − 1) writes. A long exchange can create inversions with the keys it jumps over,
but the writes never exceed twice the inversions of the input.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/exchange-sort), choose
**Step** and run the reference request below, then read each position: its comparisons, its
exchanges and the key it ends with. Then run `[5, 3, 1]` and count the two exchanges of the first
scan, one for the 3 and one for the 1.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Ask learners to predict the exchanges of a scan by walking the rest of the list and ticking each
key that is smaller than every key ticked before it; the trace checks them position by position.
Then compare the totals with selection sort on the same input: equal comparisons, many more
exchanges. The broken exercise that also exchanges equal keys still sorts the list, yet the
independent oracle refuses the exchange count. Say aloud what the Lean file proves: that its own
list model returns an ascending permutation of the input, and that each reference case comes out of
that model as stated; not that this Rhai computes the model.

## accessibility

The picture draws one row per position: a grey band over the positions already filled, a light
amber band over the rest the scan walked and a green mark at the position the scan fills. Nothing
is said by colour alone: the caption under the picture gives the position, its comparisons, its
exchanges and the key it ends with, in words and numbers. The result's `steps` hold the same rows
as data, so a screen reader can follow the sort position by position. The Step slider moves with
the arrow keys.

## objective.all-pairs

Count n(n − 1)/2 comparisons on every input: only the writes depend on the data.

## objective.writes-within-inversions

See the Array writes stay at most twice the inversions, from none on Already sorted to n(n − 1) on Reversed.

## objective.versus-selection

Compare with selection sort, which makes the same comparisons with at most one exchange per position.

## misconception.distant-exchange

Exchanging a distant inverted pair can leave more inversions than before; it creates some with the keys between them, yet always removes at least one in total.
