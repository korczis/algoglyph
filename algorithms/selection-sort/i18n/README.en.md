---
# Derived by `node scripts/i18n.mjs --write` from algorithms/selection-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/selection-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: selection-sort
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Selection sort

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/selection-sort?file=algorithms%2Fselection-sort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort a list of integer keys by selecting, for each position from the left, the smallest key of the rest and exchanging it into that position.

## Motivation

Selection sort is the sort a person does when they look over everything that is left, pick the
smallest and put it next: find the minimum, exchange it into place, repeat. Its comparisons do not
depend on the input at all, so it is the clearest example of an algorithm whose cost is fixed by the
size alone. Its exchanges are the opposite: at most one per position, n − 1 at most, fewer than any
other elementary sort, which is why it still has a use when a write costs much more than a
comparison. It is also the plainest example of an unstable sort: one long exchange can carry a key
past an equal one.

## How it works

The scans compare every pair once: n(n − 1)/2 comparisons on every input, sorted or not. A position whose minimum is already in place costs nothing, any other one exchange of two array writes, so the writes never exceed 2(n − 1) and are none on sorted input: the fewest exchanges of the elementary sorts. Long exchanges make the sort unstable.

Each row of `steps` is one pass: the position it fills, the index of the minimum it selected (the leftmost one when keys tie, so a position that already holds a smallest key stays), that key, the comparisons of its scan and whether it exchanged. The rows sum to the totals.

### Step by step

1. Start at position 0; everything from there to the end is the unsorted rest.
2. Scan the rest once, comparing each key with the smallest found so far; keep the leftmost of tied minima.
3. If that minimum is not already at the position, exchange the two keys (two array writes); otherwise write nothing.
4. Move to the next position; the filled prefix grows by one key and holds the smallest keys in order.
5. Stop when one key is left: it is the largest and already in place.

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
| `steps` | list of records (comparisons, exchanged, key, min, position, step) |
| `writes` | integer |

## Complexity

**n²/2 compares, n − 1 exchanges**

The bound counts comparisons and array writes. The pass for position i compares each of the
n − 1 − i keys after it once, so every input costs n(n − 1)/2 comparisons: 32,640 at the limit of
256 keys, sorted or not. A pass exchanges only when the key at its position is not the smallest of
the rest, so the exchanges are the positions that do not already hold their sorted key when the pass
reaches them. On distinct keys that is n minus the number of cycles of the permutation: none on
sorted input, ⌊n/2⌋ on reversed input, n − 1 on a rotation by one, the worst case of 2(n − 1) writes.

## Learning objectives

- Count n(n − 1)/2 comparisons on every input, Already sorted included.
- See the Array writes stay at most 2(n − 1): at most one exchange per position, two writes each.

## Common misconceptions

- Sorted input makes selection sort faster; it compares exactly as much, and only the writes drop to none.

## Exercises

- **count-the-sorted-case** · Before you run it, predict the comparisons, exchanges and writes on eight keys that are already in order; then run it and read every row of the trace.
- **lose-the-key** · Break the exchange so the displaced key is written back changed, then run it and read which property the independent oracle names.
- **rightmost-minimum** · Make the scan keep the last of tied minima by moving on equal keys too. The output is still sorted; run it and read which counts the independent oracle refuses.
- **check-lies** · The same broken exchange with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/selection-sort), choose
**Step** and run the reference request below, then read each pass: the position it fills, the
minimum it selected, its comparisons and whether it exchanged. Then sort the list in ascending order
first and run it again: the comparisons stay at 66 and no pass exchanges. Finally run `[2, 2, 1]`
and watch the first 2 land behind the second one.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `comparisons-are-all-pairs`: the comparisons are n(n - 1)/2 on every input: each scan compares every key after its position once
- `exchanges-equal-misplaced-positions`: the exchanges equal the positions that do not already hold their reference-sorted key when filled, the leftmost tied minimum kept in place
- `writes-are-two-per-exchange`: the array writes are two per exchange, and so at most 2(n - 1)
- `selection-rows-consistent`: one typed row per position but the last, in order, each replayed against the input: the leftmost minimum of the rest, its scan and its exchange; the row sums are the totals

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own list model of selection sort returns an ascending permutation of its input with the same count of every key; nothing proves that algorithm.rhai computes that model, nor its comparison, exchange and write counts.

## Teaching notes

Ask learners to predict the comparisons of any list of n keys before running it, then to predict
the exchanges by walking the sorted list left to right and asking, at each position, whether the key
already there is the one that belongs. The broken exercises are chosen so that the output can still
look right: when the scan keeps the last of tied minima instead of the first, the list is still
sorted, yet the independent oracle refuses the exchange count, because equal keys are now exchanged
for nothing. Say aloud what the Lean file proves: that its own list model returns an ascending
permutation of the input, not that this Rhai computes that model; the Rhai is conformance-tested by
the oracle and the reference cases.

## Accessibility

The picture draws one row per pass: a grey band over the filled prefix, a light amber band over the
rest the pass scanned, a green mark at the position it fills and, when it exchanged, an amber mark
where the minimum came from. Nothing is said by colour alone, as the caption under the picture gives
the pass's number, its key, the position, where the key came from and its comparison count as words
and numbers. The result's `steps` hold the same rows as data, so a screen reader can follow the sort
pass by pass. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.selection-sort) · [its plate](https://korczis.github.io/algoglyph/#/p/selection-sort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/selection-sort?file=algorithms%2Fselection-sort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.selection-sort -` |
| HTTP | `POST /capabilities/algoglyph.selection-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_selection-sort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:120b15ee2cdb0fbad899e1efda634f2be8f3006b3f2f5d624d03020be59cd921` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/selection-sort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:74c3cc7d3647386bf6321db984a55a7f6c3e4bb39269327b68dd2102f6728e46` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
