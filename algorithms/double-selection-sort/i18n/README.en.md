---
# Derived by `node scripts/i18n.mjs --write` from algorithms/double-selection-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/double-selection-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: double-selection-sort
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Double selection sort

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/double-selection-sort?file=algorithms%2Fdouble-selection-sort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort a list of integer keys by passes over the unsorted middle that find its minimum and its maximum together and exchange them to the two ends, so the middle shrinks by two keys a pass and there are ⌊n/2⌋ passes.

## Motivation

Double selection sort runs selection sort from both ends at once: one scan of the unsorted middle
finds its smallest and its largest key, and both are exchanged to the ends, so the middle shrinks
by two keys a pass. It is a good test of a tempting idea, that finding two extremes at once halves
the work. It halves the passes, but a key that is not a new minimum must still be compared with the
maximum, so the comparisons stay of order n². One case needs care: when the maximum starts where
the minimum is about to go, the first exchange moves it.

## How it works

Each key of a pass is compared with the minimum so far and, when it is not smaller, with the maximum so far: between ⌊n²/4⌋ comparisons (reversed input) and 2⌊n²/4⌋ (sorted). A pass makes at most two exchanges, two array writes each. Long exchanges make the sort unstable.

Each row of `steps` is one pass over the middle `lo` to `hi`: the index of the minimum it found (the leftmost of tied ones) and of the maximum (the rightmost), its comparisons and its exchanges. The rows sum to the totals.

### Step by step

1. Let the middle be the whole list.
2. Scan the middle once: compare each key with the smallest so far and, when it is not smaller, with the largest so far; keep the leftmost minimum and the rightmost maximum.
3. Exchange the minimum to the left end of the middle (two array writes) unless it is already there.
4. If the maximum was at the left end, it has just moved to where the minimum was; exchange it from there to the right end unless it is already there.
5. Shrink the middle by one key at each end and repeat while it holds at least two keys.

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
| `steps` | list of records (comparisons, exchanges, hi, lo, max, min, step) |
| `writes` | integer |

## Complexity

**n² in every case; extra space 1**

The bound counts comparisons and array writes. The passes are ⌊n/2⌋. A pass over a middle of
length m compares each key after the first once or twice, once when it is a new minimum, so it
makes between m − 1 and 2(m − 1) comparisons. Summed, that is between ⌊n²/4⌋ comparisons, on
reversed input where every key is a new minimum, and 2⌊n²/4⌋ on sorted input. A pass makes at
most two exchanges, so the writes are at most 4⌊n/2⌋.

## Learning objectives

- Watch the two sorted bands close in from both ends, two keys placed per pass.
- Count between ⌊n²/4⌋ comparisons on Reversed, every key a new minimum, and 2⌊n²/4⌋ on Already sorted, every key also checked against the maximum.
- See the Array writes stay at most 4⌊n/2⌋, two exchanges per pass.

## Common misconceptions

- Finding both extremes in one pass halves the comparisons; it halves the passes, and the comparisons stay of order n².

## Exercises

- **predict-the-comparisons** · Before you run it on seven keys in reverse order, predict the comparisons: every key of a pass after the first is a new minimum, so each costs one comparison. Then run it and read every row of the trace.
- **lose-the-key** · Break the exchange so the displaced key is lost and the smaller one written twice, then run it and read which property the independent oracle names.
- **forget-the-moved-maximum** · Remove the fix for a maximum that started where the minimum goes. Run it and read which properties the independent oracle names.
- **check-lies** · The same broken variant with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/double-selection-sort),
choose **Step** and run the reference request below, then read each pass: its middle, the minimum
and maximum it found, its comparisons and exchanges. Then run `[9, 1, 5, 3, 7]`, where the maximum
starts at the left end, and read how the first pass still places it.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `double-selection-passes-are-half-n`: the passes are floor(n / 2): each takes one key to each end of the middle
- `double-selection-comparisons-from-records`: the comparisons lie between floor(n^2 / 4) and 2 floor(n^2 / 4), and equal 2(hi - lo) per pass less the new strict minima its scan meets
- `double-selection-exchanges-replay`: the exchanges are those the replayed passes make, at most two a pass
- `double-selection-writes-are-two-per-exchange`: the array writes are two per exchange
- `double-selection-rows-consistent`: one typed row per pass, each replayed on the input: its middle, the leftmost minimum and rightmost maximum it found, its comparisons and exchanges; the rows sum to the totals

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own list model of double selection sort, the minimum and maximum of the middle taken to its ends, returns an ascending permutation of its input, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model, nor its pass, comparison, exchange and write counts.

## Teaching notes

Ask learners to predict the comparisons of sorted and reversed input of the same length before
running them, and to explain why sorted input costs twice as much. The broken exercise that
removes the fix for a maximum at the left end shows why the fix exists: the minimum is then sent to
the right end and the output is no longer sorted, which the independent oracle names. Say aloud what
the Lean file proves: that its own list model returns an ascending permutation of the input, and
that each reference case comes out of that model as stated; not that this Rhai computes the model.

## Accessibility

The picture draws one row per pass: grey bands over the keys already placed at both ends, a light
amber band over the middle the pass scanned, a green mark at the minimum and a blue mark at the
maximum it found. Nothing is said by colour alone: the caption under the picture gives the pass's
number, its middle, where it found the minimum and the maximum, its comparisons and its exchanges,
in words and numbers. The result's `steps` hold the same rows as data, so a screen reader can
follow the sort pass by pass. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.double-selection-sort) · [its plate](https://korczis.github.io/algoglyph/#/p/double-selection-sort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/double-selection-sort?file=algorithms%2Fdouble-selection-sort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.double-selection-sort -` |
| HTTP | `POST /capabilities/algoglyph.double-selection-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_double-selection-sort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:2095bb566a2f3bbb96bcd269b9696830ac622a00fdf3a0177781ec08070193cb` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/double-selection-sort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:621ed9bcfdfef5b5f983998ab1dd943998278fa6da32dabd95b7f3b8bda3c3ff` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
