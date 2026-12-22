---
# Derived by `node scripts/i18n.mjs --write` from algorithms/bubble-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/bubble-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: bubble-sort
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Bubble sort

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/bubble-sort?file=algorithms%2Fbubble-sort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort a list of integer keys by passes over the unsorted prefix, exchanging every adjacent pair out of order: each pass carries the largest key of the prefix to its end, the prefix shrinks by one, and the sort stops after a pass without an exchange.

## Motivation

Bubble sort is the sort most people meet first: walk along the list, swap two neighbours whenever
they are out of order, and walk again until nothing moves. It is worth studying because its work
can be read exactly from the input. Every exchange of neighbours removes one inversion, a pair of
keys in the wrong order, so the writes are fixed by the data; and every pass moves each key that
still has a larger key before it exactly one place left, so the number of passes is fixed by the
key that has the most larger keys before it. That is also why a small key near the end, a turtle,
makes it slow: it travels one place per pass.

## How it works

An exchange is two array writes and removes exactly one inversion, so `writes` is twice the inversions whatever the order of passes. Sorted input takes one pass of n − 1 comparisons; reversed input takes n(n − 1)/2. Only a strictly smaller right key moves: the sort is stable.

Each row of `steps` is one pass: the last position its window reaches (`hi`), the comparisons and exchanges it made, and the key it left at `hi`, which is that position's final key. The rows sum to the totals.

### Step by step

1. Let the window be the whole list.
2. Walk the window from the left, comparing each pair of neighbours; exchange them when the right key is strictly smaller (two array writes).
3. The pass has carried the largest key of the window to its end, where it stays: shrink the window by one place.
4. If the pass exchanged nothing, every pair of neighbours is in order: stop.
5. Otherwise repeat from step 2 while the window holds at least two keys.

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
| `passes` | integer |
| `sorted` | list of integers |
| `steps` | list of records (comparisons, exchanges, hi, settled, step) |
| `writes` | integer |

## Complexity

**n²/2 compares worst case**

The bound counts comparisons and array writes. Pass p compares n − p pairs, so the comparisons
depend only on how many passes run: n − 1 on sorted input (one quiet pass), n(n − 1)/2 on
reversed input, 32,640 at the limit of 256 keys. The exchanges are exactly the inversions of the
input whatever the order of the passes, so the writes are twice the inversions: none on sorted
input, n(n − 1) on reversed. The passes are one more than the largest number of larger keys that
stand before a single key, capped at n − 1: a turtle at the far end of eight keys needs seven.

## Learning objectives

- Count n − 1 comparisons and no writes on Already sorted, where the first pass makes no exchange and the run stops.
- Read the Array writes as twice the inversions of the input: each exchange of neighbours removes exactly one.
- Watch a small key near the right end, a turtle, move only one place per pass.

## Common misconceptions

- The early exit makes bubble sort competitive; it helps only on nearly sorted input, and elsewhere insertion sort is faster.

## Exercises

- **predict-the-passes** · Before you run it, count for every key how many larger keys stand before it; predict the passes as one more than the largest count, and the exchanges as their sum. Then run it and read every row of the trace.
- **lose-the-key** · Break the exchange so the displaced key is lost and the smaller one written twice, then run it and read which property the independent oracle names.
- **exchange-equal-keys** · Make each pass exchange equal neighbours too. The output is still sorted; run it on keys with repeats and read which counts the independent oracle refuses.
- **check-lies** · The same broken variant with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/bubble-sort), choose
**Step** and run the reference request below, then read each pass: where its window ends, its
comparisons and exchanges, and the key it settles. Then move the 1 to the end of an otherwise
sorted list, `[2, 3, 4, 5, 6, 7, 8, 1]`, and watch every pass exchange exactly once.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `bubble-exchanges-are-inversions`: the exchanges equal the inversions of the input: each exchange of neighbours removes exactly one
- `bubble-writes-are-two-per-exchange`: the array writes are two per exchange
- `bubble-passes-from-inversion-table`: the passes are one more than the largest count of larger keys before a key, at most n - 1
- `bubble-comparisons-shrink-per-pass`: the comparisons are n - 1 + n - 2 + ... over the passes: each pass stops one place earlier
- `bubble-rows-consistent`: one typed row per pass, in order: its window end, its comparisons, the exchanges the inversion table predicts and the final key it leaves at the window end; the rows sum to the totals

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own list model of bubble sort, passes that carry the largest key to the end until one exchanges nothing, returns an ascending permutation of its input, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model, nor its comparison, exchange, pass and write counts.

## Teaching notes

Ask learners to write, under each key, how many larger keys stand before it, and to predict the
passes and the exchanges from that row of numbers before running anything; the trace then checks
the prediction row by row. The broken exercise that exchanges equal neighbours still sorts the
list, which is the point: the independent oracle refuses it because the exchanges no longer equal
the inversions, and the sort has lost its stability. Say aloud what the Lean file proves: that its
own list model returns an ascending permutation of the input, and that each reference case comes
out of that model as stated; not that this Rhai computes the model.

## Accessibility

The picture draws one row per pass: a light amber band over the window the pass walked, a green
mark at the end of the window where the pass settled its largest key, and a grey band over the
keys already settled. Nothing is said by colour alone: the caption under the picture gives the
pass's number, its window, its comparisons, its exchanges and the key it settled, in words and
numbers. The result's `steps` hold the same rows as data, so a screen reader can follow the sort
pass by pass. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bubble-sort) · [its plate](https://korczis.github.io/algoglyph/#/p/bubble-sort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/bubble-sort?file=algorithms%2Fbubble-sort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.bubble-sort -` |
| HTTP | `POST /capabilities/algoglyph.bubble-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_bubble-sort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:4b9c23a7e9bf528e693c91b4dd2bb819d8fd16ce36add7d933bdf9764f27f94c` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/bubble-sort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:5adb16141ea441e2fd42e0c3304a8cf3cf19823520be592cd074cc3fb0a13406` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
