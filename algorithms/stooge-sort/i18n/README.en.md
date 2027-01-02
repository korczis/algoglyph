---
# Derived by `node scripts/i18n.mjs --write` from algorithms/stooge-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/stooge-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: stooge-sort
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Stooge sort

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/stooge-sort?file=algorithms%2Fstooge-sort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort a list of integer keys in place by stooge sort: exchange the first and last keys of the range if they are out of order; then, for three or more keys, sort the first two thirds, the last two thirds and the first two thirds again, the thirds rounded down.

## Motivation

Stooge sort is in the collection because it is correct and terrible, and both are instructive. Its
correctness is a short proof by induction that depends on rounding the thirds the right way; its
cost is a recurrence, T(n) = 3T(2n/3) + 1, whose exponent log 3 / log 1.5 ≈ 2.71 lies above every
quadratic sort. Three calls on overlapping two thirds look like divide and conquer, yet they lose
to sorts that never divide at all, and the contrast with mergesort's two calls on halves is the
lesson. Its comparisons depend on nothing but n, so every count it reports can be checked against
the recurrence alone.

## How it works

Every call makes exactly one comparison, its first and last keys, so `comparisons` is the number of calls, C(n) = 1 + 3·C(n − ⌊n/3⌋) for n ≥ 3 keys and 1 for two, whatever the keys: 3,280 at 24 keys, about n^2.71. The recursion runs on an explicit stack in the order of the calls. Each row of `steps` is one swap: the call that made it (`call_no`, counted from 1), its range `lo`..`hi`, its depth (the first call is at depth 0) and the two keys it put in order. Every swap removes at least one inversion, so the swaps never outnumber the input's inversions, and Already sorted input makes none. `max_depth` is the deepest call.

### Step by step

1. Compare the first and the last key of the range and swap them if the first is larger.
2. If the range holds fewer than three keys, stop.
3. Let t be a third of the range's length, rounded down.
4. Sort the first two thirds, the range without its last t keys, by the same rule.
5. Sort the last two thirds, the range without its first t keys; the largest t keys now sit at the end.
6. Sort the first two thirds again; the whole range is now ascending.

## Assumptions

- keys is a list of at most 32 integers, the package's declared limit: 9,841 calls at 32 keys.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `keys` | list of integers | `[9, 3, 7, 1, … 10 items]` | at most 32 items | the integer keys to sort, in their input order |

## Output

| Field | Type |
|---|---|
| `comparisons` | integer |
| `max_depth` | integer |
| `n` | integer |
| `sorted` | list of integers |
| `steps` | list of records (call_no, depth, hi, high, lo, low) |
| `swaps` | integer |
| `writes` | integer |

## Complexity

**n^2.71 in every case; extra space log n**

The bound counts comparisons, one per call, and swaps. A range of n ≥ 3 keys makes one comparison
and three calls on n − ⌊n/3⌋ keys, so the comparisons are exactly C(n) = 1 + 3·C(n − ⌊n/3⌋), with
C(2) = 1: 364 at ten keys, 3,280 at 24 and 9,841 at the package's limit of 32, on every input.
The master method gives Θ(n^(log 3 / log 1.5)), about n^2.71, and for even n, 1.5n keys cost
exactly 3·C(n) + 1. Every swap puts a strictly larger key after a smaller one, so the swaps never
outnumber the inversions of the input, and Already sorted makes none at all.

```math
C(n) = 1 + 3\,C \left( n - \left\lfloor \frac{n}{3} \right\rfloor \right), \qquad C(2) = 1
```

The comparisons C of n keys are one of its own and those of three calls on what is left without a third.

## Learning objectives

- Read comparisons, counted live at the end of a run at 24 keys: 3,280 of 3,280, C(n) = 1 + 3·C(n − ⌊n/3⌋), whatever the input shape.
- Choose Already sorted: all of the comparisons and no swap.
- Compare the growth exponent fitted to the kernel with the master theorem's log 3 / log 1.5 = 2.7095 beside it; for even n, 1.5n keys cost exactly 3·C(n) + 1.

## Common misconceptions

- Recursion on overlapping thirds is as good as mergesort's halves; three calls on two thirds give n^2.7095, worse than every quadratic sort.

## Exercises

- **sorted-costs-the-same** · Before you run it, predict the comparisons, the swaps and the deepest call on ten keys that are already in order; then run it and compare with the reference request, whose keys are scrambled.
- **round-the-thirds-up** · Round the third up instead of down, so each call works on fewer than two thirds of its range; run it and read which properties the independent oracle names.
- **swap-equal-keys** · Make a call swap its ends when they are equal too. The output is still sorted; run it on equal keys and read which properties the oracle refuses.
- **check-lies** · The same thirds rounded up with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/stooge-sort), choose **Step**
and run the reference request below, then read each swap: the call that made it, its range and
depth, and the two keys it put in order. Then sort the keys first and run again: the comparisons
stay at 364 and no swap is left. Finally run 24 keys of any order and check that the comparisons
are 3,280.

```json input
{"keys":[9,3,7,1,8,2,6,4,5,0]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `stooge-comparisons-recurrence`: one comparison per call: C(n) = 1 + 3·C(n − ⌊n/3⌋) comparisons for n ≥ 3 keys, 1 for two, whatever the keys
- `stooge-depth-recurrence`: the deepest call is at depth D(n) = 1 + D(n − ⌊n/3⌋), 0 below three keys
- `stooge-swaps-remove-inversions`: every swap puts a strictly larger key after a smaller one, so the swaps never outnumber the inversions, counted by halving the list
- `stooge-swap-rows-replay`: one typed row per swap, equal to the swaps of a reference stooge sort written as plain recursion, and swaps and writes are their count and twice it

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own list model of stooge sort returns a permutation of its input, that its comparison count is the recurrence C(n) = 1 + 3·C(n − ⌊n/3⌋), and states each reference case to Lean; nothing proves that algorithm.rhai computes that model, and that the model's output is ascending on every input is not proved, only on the reference cases.

## Teaching notes

Ask learners to compute C(n) by hand for n = 2, 3, 4 and 10 before running anything, and to notice
that the input never enters. The broken exercises are chosen so that one fails loudly and one
quietly: rounding the third up leaves keys out of every second call, and four keys suffice to leave
the middle pair unsorted, while swapping equal ends keeps the list sorted and only the swap count
and its rows give it away. Say aloud what the Lean file proves: that its own list model returns a
permutation of the input and that the comparisons follow the recurrence, and on the reference
cases that the model sorts them; not that the model sorts every input, and not that this Rhai
computes the model; the Rhai is conformance-tested by the oracle and the reference cases.

## Accessibility

The picture draws one row per swap: a grey bar over the range of the call that made it and a green
mark at each of its two ends, where the swapped keys land. Nothing is said by colour alone, as the
caption under the picture gives the swap's number, the call, its depth, its range and the two keys
it put in order as words and numbers. The result's `steps` hold the same rows as data, so a screen
reader can follow the sort swap by swap. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[9,3,7,1,8,2,6,4,5,0]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.stooge-sort) · [its plate](https://korczis.github.io/algoglyph/#/p/stooge-sort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/stooge-sort?file=algorithms%2Fstooge-sort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[9,3,7,1,8,2,6,4,5,0]}' \| just capabilities invoke algoglyph.stooge-sort -` |
| HTTP | `POST /capabilities/algoglyph.stooge-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_stooge-sort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:d37f9f57e7b3c0ab13966d0f70b68caf751b0f21e29c69a1ce3e38a899064202` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/stooge-sort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:8e27f493aa657891dbe10b1e2218fa0467dd0b725c437c83da6111c5fae41d7e` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
