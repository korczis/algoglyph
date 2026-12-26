---
# Derived by `node scripts/i18n.mjs --write` from algorithms/circle-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/circle-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: circle-sort
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Circle sort

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/circle-sort?file=algorithms%2Fcircle-sort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort a list of integer keys by sweeps: compare-exchange the first key with the last, the second with the second last and so on round the circle (an odd middle key against its right neighbour), then sweep both halves the same way, recursively; repeat whole sweeps until one exchanges nothing.

## Motivation

Circle sort compares keys in mirrored pairs: the first with the last, the second with the second
last, and so on towards the middle, then does the same inside each half, recursively. A whole sweep
of circles is repeated until one exchanges nothing. Its interest is that the shape of a sweep, and
so its comparisons, depends on n alone; only the number of sweeps depends on the keys, and nobody
has proved how many are needed. It is a small, honest example of an algorithm that is easy to run
and still open to analyse.

## How it works

The comparisons of one sweep depend on n alone, so `comparisons` is `sweeps` times that number. Each exchange is two array writes. Sorted input takes one sweep; the long exchanges make the sort unstable.

Each row of `steps` is one whole sweep: its comparisons and its exchanges. The rows sum to the totals and only the last exchanges nothing.

### Step by step

1. If there are fewer than two keys, stop.
2. Sweep: over the whole list, compare each key with its mirror from the other end and exchange them when the left one is larger (two array writes); with an odd length, compare the middle key with its right neighbour.
3. Split the range in two halves and sweep each half the same way, down to single keys.
4. If the whole sweep exchanged nothing, the keys are sorted: stop. Otherwise sweep again.

## Assumptions

- keys is a list of at most 512 integers, the package's declared limit.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `keys` | list of integers | `[29, 10, 14, 37, … 12 items]` | at most 512 items | the integer keys to sort, in their input order |

## Output

| Field | Type |
|---|---|
| `comparisons` | integer |
| `exchanges` | integer |
| `n` | integer |
| `sorted` | list of integers |
| `steps` | list of records (comparisons, exchanges, step) |
| `sweeps` | integer |
| `writes` | integer |

## Complexity

**n log n best, unknown average and worst; extra space log n**

The bound counts sweeps, comparisons and array writes. One sweep compares ⌈len/2⌉ pairs in every
circle of its halving tree, a number that depends on n only, so the comparisons are the sweeps
times that number: one sweep and (n/2) lg n comparisons on sorted input when n is a power of two,
12 for eight keys. Each exchange is two writes. How many sweeps a worst input needs is not known:
no analysis bounds it, and the contract only checks that the sweeps stop at the first quiet one.

## Learning objectives

- Count the sweeps in the Phase readout: every sweep makes the same comparisons, so the Comparisons readout is the sweeps times one sweep's.
- See Already sorted cost one sweep and no writes, (n/2) lg n comparisons when n is a power of two.
- Watch Reversed turned round by the very first circle: two sweeps and 2⌊n/2⌋ array writes.

## Common misconceptions

- The number of sweeps is known to be logarithmic; the author claims it without a proof, and no analysis bounds it.

## Exercises

- **predict-the-sweep** · Before you run it on seven keys, count the comparisons of one sweep: ⌈len/2⌉ for the whole circle, then for each half down to single keys. Then run it and read the comparisons of every row of the trace.
- **lose-the-key** · Break the exchange so the displaced key is lost and the smaller one written twice, then run it and read which property the independent oracle names.
- **one-sweep-too-many** · Make the sort always run a second sweep before it stops. The output is still sorted; run it on keys already in order and read which counts the independent oracle refuses.
- **check-lies** · The same broken variant with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/circle-sort), choose
**Step** and run the reference request below, then read each sweep: its comparisons, always the
same, and its exchanges, falling to none. Then run eight keys in reverse order and watch the first
sweep turn them round.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `circle-comparisons-per-sweep-from-n`: the comparisons are the sweeps times what one sweep over n keys compares, ceil(len / 2) per circle of the halving tree
- `circle-exchanges-replay`: the exchanges are what the sweeps make when replayed on the input
- `circle-sweeps-until-quiet`: the sweeps go on until the first one that exchanges nothing
- `circle-writes-are-two-per-exchange`: the array writes are two per exchange
- `circle-rows-consistent`: one typed row per sweep, each replayed on the input: its comparisons and its exchanges, only the last quiet; the rows sum to the totals

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model on natural numbers, that a sweep exchanging nothing finds the keys sorted, that every exchange adds to a bounded weighted sum so that the sweeps end, and hence that the result is the one ascending arrangement of the keys. Nothing proves that algorithm.rhai computes that model, nor the counts it reports, nor how few sweeps suffice; the Rhai is conformance-tested by the independent oracle and the reference cases.

## Teaching notes

Ask learners to compute the comparisons of one sweep by hand, ⌈len/2⌉ for the whole range and then
for each half, before running anything; every row of the trace must show that number. Then ask
what changes from input to input: only the number of rows. The broken exercise that always runs a
second sweep still sorts the list, and the independent oracle refuses its sweep count. Say aloud
why the sweeps end, as the Lean file proves it: every exchange moves a larger key to the right, so the
sum of the keys weighted by their positions grows, and it cannot grow for ever.

## Accessibility

The picture draws one row per sweep: a grey band over every position the sweep visited and a
darker amber bar as long as the sweep's exchanges are many. Nothing is said by colour alone: the
caption under the picture gives the sweep's number, its comparisons and its exchanges, in words
and numbers, and says when a sweep found the keys sorted. The result's `steps` hold the same rows as
data, so a screen reader can follow the sort sweep by sweep. The Step slider moves with the arrow
keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.circle-sort) · [its plate](https://korczis.github.io/algoglyph/#/p/circle-sort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/circle-sort?file=algorithms%2Fcircle-sort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.circle-sort -` |
| HTTP | `POST /capabilities/algoglyph.circle-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_circle-sort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:3aedbec31b9191d9d655d02a97557544da67e0cc16445bd92ea99b7c3335e56c` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/circle-sort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:7fa3ff767a99f401cd85b636495c9fd9cb402dffd8b6e1e822499690a5ba03e5` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
