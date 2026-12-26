---
# Derived by `node scripts/i18n.mjs --write` from algorithms/quicksort (i18n/*.md, algorithm.rhai, contract.json), algorithms/quicksort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: quicksort
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Quicksort

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/quicksort?file=algorithms%2Fquicksort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort a list of integer keys by partitioning: take the rightmost key of a subarray as its pivot, scan from the left for a key not smaller and from the right for a key not larger, exchange them, and when the scans cross put the pivot between the two sides; then sort each side the same way.

## Motivation

Sorting is the most common thing done with data before it is searched, merged or shown. Quicksort
sorts in place, with no second array, and on random input it needs about 1.39 n lg n comparisons,
which is why it has been the default sort of so many libraries. It is also the clearest example of
an algorithm whose average and worst cases differ: with the rightmost key as the pivot, input that
is already sorted costs n²/2 comparisons.

## How it works

Each row of `steps` is one partition: the subarray `lo..hi`, its pivot, the place `at` where the pivot ends, and the comparisons and exchanges it took (the pivot's own placement counted as an exchange). The pending subarrays are kept on a stack with the smaller side taken first, so `max_pending` stays near lg n. With the rightmost key as pivot, sorted input is the worst case: every pivot is the largest key of its subarray, and n keys cost (n − 1)(n + 4)/2 comparisons, 131,838 at 512.

### Step by step

1. Take the subarray `lo..hi`; if it holds fewer than two keys, it is sorted.
2. Take the rightmost key as the pivot `v`.
3. Scan from the left for a key not smaller than `v` and from the right for a key not larger; exchange them.
4. When the scans cross, exchange the pivot into the place where they met: everything left of it is not larger, everything right of it is not smaller.
5. Sort the two sides the same way, the smaller side first, so the pending stack stays near lg n deep.

## Assumptions

- keys is a list of at most 512 integers, the package's declared limit.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `keys` | list of integers | `[44, 75, 23, 43, … 12 items]` | at most 512 items | the integer keys to sort, in their input order |

## Output

| Field | Type |
|---|---|
| `comparisons` | integer |
| `exchanges` | integer |
| `max_pending` | integer |
| `n` | integer |
| `partitions` | integer |
| `sorted` | list of integers |
| `steps` | list of records (at, comparisons, exchanges, hi, lo, pivot) |

## Complexity

**1.39 n lg n compares on average, n²/2 worst case**

The bound counts key comparisons. A balanced pivot halves the problem and gives about 1.39 n lg n
comparisons on average; a pivot that is always the largest key peels off one key per partition and
gives (n − 1)(n + 4)/2, which is 131,838 for 512 sorted keys. Taking the smaller side first keeps the
stack of pending subarrays near lg n, whatever the input.

## Learning objectives

- Partition a subfile around a pivot and say where the pivot ends up.
- Explain why a bad pivot makes the comparisons quadratic.

## Common misconceptions

- Quicksort is always n log n; with this pivot rule sorted input is its worst case.
- The pivot ends where it started; it is swapped into the place its rank gives, between the two sides.
- Equal keys may be dropped or doubled by an exchange; the multiset of keys never changes.

## Exercises

- **lose-the-pivot** · Break the final placement so the pivot is written back changed, then run it and read which property the independent oracle names.
- **check-lies** · The same broken placement with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/quicksort), choose **Step** and
run the reference request below, then read each partition: the subarray, the pivot and the place it
ends. Then sort the list in ascending order first and compare the number of comparisons with the
random case: the worst case appears. Finally add a repeated key and check that the output still holds
every key as often as the input does.

```json input
{"keys":[44,75,23,43,55,12,64,77,33,18,61,50]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `agrees-with-counting-sort`: equal to what the counting-sort package returns, called through the same capability runtime (when its key range of 1024 allows)
- `partition-rows-consistent`: each row is a typed partition whose pivot sits at its place, and the row sums are the totals
- `comparisons-within-worst-case`: at most (n - 1)(n + 4)/2 comparisons: the rightmost-pivot worst case

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own list model of quicksort returns an ascending permutation of its input, and that an output the script's check accepts equals the model's; nothing proves that algorithm.rhai computes that model, nor its comparison, exchange, step and stack counts.

## Teaching notes

Ask learners to predict where the pivot ends before each partition, and why sorted input is the
worst case for this pivot rule. The first broken exercise writes the pivot back changed: the result
may still look sorted, yet the independent oracle names the lost multiset of keys. Say aloud what
is proved and what is not: Lean proves its own model of quicksort and that an accepted output is the
sorted input; the script itself is conformance-tested by a reference sort, a multiset count and the
documented worst-case bound, and that is a weaker claim than a proof.

## Accessibility

The picture draws one row per partition: a grey band over the subarray and a green mark where the pivot
ended. Nothing is said by colour alone, as the caption under the picture gives the partition's range,
pivot, final place and its comparison and exchange counts as words and numbers. The result's `steps`
hold the same rows as data, so a screen reader can follow the sort partition by partition. The Step
slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[44,75,23,43,55,12,64,77,33,18,61,50]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.quicksort) · [its plate](https://korczis.github.io/algoglyph/#/p/quicksort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/quicksort?file=algorithms%2Fquicksort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[44,75,23,43,55,12,64,77,33,18,61,50]}' \| just capabilities invoke algoglyph.quicksort -` |
| HTTP | `POST /capabilities/algoglyph.quicksort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_quicksort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 3, `sha256:f37886d42993961aad4380cc655e2220cc9ed5897c2ed014a6394bb5fe653e15` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/quicksort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:f19b4200e7a14479d74ea4282d916b3f724008ada0f004776bb356aea6bce9ad` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
