---
# Derived by `node scripts/i18n.mjs --write` from algorithms/shaker-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/shaker-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: shaker-sort
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Cocktail shaker sort

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/shaker-sort?file=algorithms%2Fshaker-sort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort a list of integer keys by bubble passes in alternating directions: a forward pass carries the largest key of the window to its right end, a backward pass the smallest to its left end, and each end of the window moves to the last exchange the pass made, past the keys already in order.

## Motivation

Cocktail shaker sort fixes the one thing that makes bubble sort slow on almost sorted input: a
small key near the end, a turtle, that bubble sort moves one place per pass. Shaker sort walks the
window forward and then backward, so a turtle travels all the way home in a single backward sweep,
and each end of the window jumps to the last exchange its sweep made, skipping keys already in
order. It is a lesson in what such a change can and cannot buy: the comparisons drop, but every
exchange still removes exactly one inversion, so the writes are those of bubble sort.

## How it works

An exchange is between neighbours, removes one inversion and costs two array writes, so `writes` is twice the inversions, and the comparisons never exceed n(n − 1)/2. Small keys near the end ("turtles") travel the whole way in one backward pass. Only a strictly smaller right key moves: the sort is stable.

Each row of `steps` is one sweep, forward or backward: the pass it belongs to, the window it compared (`from` to `to`), its comparisons and exchanges, and where it left that end of the window (`bound`). The rows sum to the totals.

### Step by step

1. Let the window be the whole list.
2. Forward sweep: compare the neighbours of the window from left to right and exchange each pair whose right key is strictly smaller (two array writes); move the right end of the window to the last exchange.
3. Backward sweep: compare the neighbours from the new right end down to the left end and exchange the same way; move the left end to the last exchange.
4. Repeat from step 2 while the window holds at least two keys.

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
| `steps` | list of records (bound, comparisons, direction, exchanges, from, pass, step, to) |
| `writes` | integer |

## Complexity

**n²/2 compares worst case**

The bound counts comparisons and array writes. Every exchange is between neighbours and removes
one inversion, so the writes are twice the inversions whatever the sweeps do: none on sorted input,
n(n − 1) on reversed. The comparisons depend on how far each end of the window jumps: n − 1 on
sorted input, where the first sweep exchanges nothing and the window closes, and never more than
n(n − 1)/2, reached on reversed input. The reference request below takes 53 comparisons in 4
passes, where bubble sort takes 66 in 11.

## Learning objectives

- Watch both ends of the band move to the last exchange of their pass, so a turtle travels left in a single backward pass.
- Read the Array writes as twice the inversions, exactly as in bubble sort; only the comparisons change.
- Count n − 1 comparisons on Already sorted and n(n − 1)/2 on Reversed.

## Common misconceptions

- Shaking in both directions saves exchanges; each exchange still removes one inversion, and only comparisons are saved.

## Exercises

- **predict-the-turtle** · Before you run it, predict how many sweeps carry the 1 at the far end to the front, and how many a plain bubble sort would need. Then run it and read the backward sweep in the trace.
- **lose-the-key** · Break the exchange so the displaced key is lost and the smaller one written twice, then run it and read which property the independent oracle names.
- **shrink-by-one** · Make the forward sweep shrink the window by one place instead of to its last exchange. The output is still sorted; run it and read which counts the independent oracle refuses.
- **check-lies** · The same broken variant with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/shaker-sort), choose
**Step** and run the reference request below, then read each sweep: its direction, its window, its
comparisons and exchanges, and where it moved that end of the window. Then run
`[2, 3, 4, 5, 6, 7, 8, 1]` and watch the first backward sweep carry the 1 home in six exchanges.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `shaker-exchanges-are-inversions`: the exchanges equal the inversions of the input: each exchange of neighbours removes exactly one
- `shaker-writes-are-two-per-exchange`: the array writes are two per exchange
- `shaker-comparisons-within-all-pairs`: the comparisons never exceed n(n - 1)/2, and equal what the replayed sweeps compare
- `shaker-passes-replay`: the passes are the forward and backward sweep pairs a replay makes until the window closes
- `shaker-rows-consistent`: one typed row per sweep, forward and backward alternating, each replayed on the input: its window, its comparisons, its exchanges and where it moved that end of the window; the rows sum to the totals

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own list model of cocktail shaker sort, forward and backward passes over a shrinking window, returns an ascending permutation of its input, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model, nor its sweep, comparison, exchange and write counts.

## Teaching notes

Run the same input through bubble sort and shaker sort and put the two Array writes readouts side
by side: they are equal, because both remove one inversion per exchange; only the comparisons
differ. The broken exercise that shrinks the window by one place instead of to the last exchange
still sorts, and the independent oracle refuses its comparisons. Say aloud what the Lean file
proves: that its own list model returns an ascending permutation of the input, and that each
reference case comes out of that model as stated; not that this Rhai computes the model.

## Accessibility

The picture draws one row per sweep: a light amber band over the window the sweep compared and a
mark where it moved that end of the window, green for a forward sweep and blue for a backward one.
Nothing is said by colour alone: the caption under the picture gives the sweep's number, its pass,
its direction, its window, its comparisons, its exchanges and the new end of the window, in words
and numbers. The result's `steps` hold the same rows as data, so a screen reader can follow the
sort sweep by sweep. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.shaker-sort) · [its plate](https://korczis.github.io/algoglyph/#/p/shaker-sort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/shaker-sort?file=algorithms%2Fshaker-sort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.shaker-sort -` |
| HTTP | `POST /capabilities/algoglyph.shaker-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_shaker-sort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:35e97d64901dbadb2724158f6b2bce6f0f814ddd6ec905284811acfd02016e8d` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/shaker-sort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:198f91a84895a52a4635acff80243d23f2acef218b8585b5a8f4e29ed3c7b0dd` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
