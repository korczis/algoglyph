---
# Derived by `node scripts/i18n.mjs --write` from algorithms/exchange-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/exchange-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: exchange-sort
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Exchange sort

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/exchange-sort?file=algorithms%2Fexchange-sort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort a list of integer keys by comparing each position with every later one and exchanging the two whenever the later key is smaller, so that after its inner loop each position holds the minimum of the keys from it onwards.

## Motivation

Exchange sort is the most literal way to put a smallest key first: compare the first position
with every later one and swap whenever the later key is smaller, then do the same for the second
position, and so on. It compares every pair exactly once, so its comparisons never depend on the
input, and it exchanges far more than it needs to: each new smallest key met during a scan is
swapped in, although only the last of them stays. Set beside selection sort, which makes the same
comparisons but remembers the minimum and swaps once, it shows what remembering a position saves.

## How it works

Every pair of positions is compared once: n(n − 1)/2 comparisons on every input. An exchange is two array writes and the writes never exceed twice the inversions: none on sorted input, n(n − 1) on reversed. Long exchanges make the sort unstable.

Each row of `steps` is one position from the left (the last needs no scan): its comparisons, the exchanges its scan made (one per new smallest key met after it) and the key it ends with, the smallest of the keys from it onwards. The rows sum to the totals.

### Step by step

1. Take position 0.
2. Compare the key there with each later key in turn; whenever the later key is smaller, exchange the two (two array writes), so the position always holds the smallest key seen so far.
3. After the scan the position holds the smallest key from it onwards: move to the next position.
4. Stop when one position is left; it holds the largest key.

## Assumptions

- keys is a list of at most 256 integers, the package's declared limit.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `keys` | list of integers | `[29, 10, 14, 37, … 12 items]` | at most 256 items | the integer keys to sort, in their input order |

## Output

| Field | Type |
|---|---|
| `comparisons` | integer |
| `exchanges` | integer |
| `n` | integer |
| `sorted` | list of integers |
| `steps` | list of records (comparisons, exchanges, key, position, step) |
| `writes` | integer |

## Complexity

**n² in every case; extra space 1**

The bound counts comparisons and array writes. The scan of position i compares the n − 1 − i keys
after it, so every input costs n(n − 1)/2 comparisons: 32,640 at the limit of 256 keys. A scan
exchanges once for every key that is smaller than all the keys it held before, the running minima
of the rest, so sorted input exchanges nothing and reversed input exchanges every pair, n(n − 1)/2
exchanges and n(n − 1) writes. A long exchange can create inversions with the keys it jumps over,
but the writes never exceed twice the inversions of the input.

## Learning objectives

- Count n(n − 1)/2 comparisons on every input: only the writes depend on the data.
- See the Array writes stay at most twice the inversions, from none on Already sorted to n(n − 1) on Reversed.
- Compare with selection sort, which makes the same comparisons with at most one exchange per position.

## Common misconceptions

- Exchanging a distant inverted pair can leave more inversions than before; it creates some with the keys between them, yet always removes at least one in total.

## Exercises

- **predict-the-exchanges** · Before you run it, walk the keys after position 0 and count the times a key smaller than every one before it appears: that is the first scan's exchanges. Then run it and compare with the first row of the trace.
- **lose-the-key** · Break the exchange so the displaced key is lost and the smaller one written twice, then run it and read which property the independent oracle names.
- **exchange-equal-keys** · Make the scan exchange on equal keys too. The output is still sorted; run it on keys with repeats and read which counts the independent oracle refuses.
- **check-lies** · The same broken variant with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/exchange-sort), choose
**Step** and run the reference request below, then read each position: its comparisons, its
exchanges and the key it ends with. Then run `[5, 3, 1]` and count the two exchanges of the first
scan, one for the 3 and one for the 1.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `exchange-comparisons-are-all-pairs`: the comparisons are n(n - 1)/2 on every input: every pair of positions is compared once
- `exchange-exchanges-are-running-minima`: the exchanges are, summed over the positions, the new smallest keys each scan meets after its position
- `exchange-writes-are-two-per-exchange`: the array writes are two per exchange
- `exchange-writes-within-twice-inversions`: the array writes never exceed twice the inversions of the input
- `exchange-rows-consistent`: one typed row per position but the last, in order, replayed by rotating the record positions: its comparisons, its exchanges and the smallest key it ends with; the rows sum to the totals

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own list model of exchange sort, each position taking the minimum of the keys from it onwards, returns an ascending permutation of its input, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model, nor its comparison, exchange and write counts.

## Teaching notes

Ask learners to predict the exchanges of a scan by walking the rest of the list and ticking each
key that is smaller than every key ticked before it; the trace checks them position by position.
Then compare the totals with selection sort on the same input: equal comparisons, many more
exchanges. The broken exercise that also exchanges equal keys still sorts the list, yet the
independent oracle refuses the exchange count. Say aloud what the Lean file proves: that its own
list model returns an ascending permutation of the input, and that each reference case comes out of
that model as stated; not that this Rhai computes the model.

## Accessibility

The picture draws one row per position: a grey band over the positions already filled, a light
amber band over the rest the scan walked and a green mark at the position the scan fills. Nothing
is said by colour alone: the caption under the picture gives the position, its comparisons, its
exchanges and the key it ends with, in words and numbers. The result's `steps` hold the same rows
as data, so a screen reader can follow the sort position by position. The Step slider moves with
the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.exchange-sort) · [its plate](https://korczis.github.io/algoglyph/#/p/exchange-sort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/exchange-sort?file=algorithms%2Fexchange-sort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.exchange-sort -` |
| HTTP | `POST /capabilities/algoglyph.exchange-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_exchange-sort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:dbafa0c4a083cc3a0f011324f816d8b39f555f054136f6df7144df43396c92f9` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/exchange-sort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:caf410d9d93933bb93b5c9f4a5fe2ef3a35789838b8c281639483d46bf628e75` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
