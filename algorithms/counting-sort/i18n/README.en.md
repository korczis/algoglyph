---
# Derived by `node scripts/i18n.mjs --write` from algorithms/counting-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/counting-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: counting-sort
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Key-indexed counting

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/counting-sort?file=algorithms%2Fcounting-sort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort integer keys in the range 0 to R − 1 without comparing them: count every key, turn the counts into start positions, and distribute the keys into an auxiliary array, each one straight to the next free slot of its own key; then copy the auxiliary array back.

## Motivation

Key-indexed counting sorts without comparing two keys: when the keys are small integers, a key's
value can be used as an address. It is the sort that breaks the n lg n lower bound of comparison
sorting, and it shows exactly why: that bound counts comparisons, and this sort makes none. It is
also stable, equal keys keeping their input order, which is what lets LSD radix sort run it once per
digit and sort long keys a digit at a time. The price is a count table as large as the key range
and a second array as large as the input.

## How it works

`counts` holds how often each key occurs and `starts` where its run begins in the result. Each row of `placed` is one key of the input, in input order, and the slot `to` it was written to: equal keys keep their order, so the sort is stable, the step that LSD radix sort repeats once per digit. There is no comparison at all; every input of n keys costs n auxiliary writes and n array writes, whatever their order, and the key range enters only in the count table.

### Step by step

1. Count how often each key value 0 to R − 1 occurs in the input.
2. Turn the counts into start positions: the run of key v starts after all the smaller keys, at the sum of the counts below v.
3. Take the keys in input order and write each one to the next free slot of its own run in an auxiliary array, moving that run's next slot on by one.
4. Copy the auxiliary array back into the input array.

```math
s_v = \sum_{u < v} c_u
```

The run of the key v starts at s, the sum of the counts c of all smaller keys.

## Assumptions

- range is an integer from 1 to 1024 and keys a list of at most 4096 integers, each from 0 to range − 1, the package's declared limits.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `keys` | list of integers | `[3, 0, 4, 1, … 14 items]` | at most 4096 items | the integer keys, each in 0 to R − 1 |
| `range` | integer | `6` | from 1, to 1024 | every key lies in 0 to R − 1 |

## Output

| Field | Type |
|---|---|
| `array_writes` | integer |
| `aux_writes` | integer |
| `comparisons` | integer |
| `counts` | list of integers |
| `n` | integer |
| `placed` | list of records (from, key, to) |
| `sorted` | list of integers |
| `starts` | list of integers |

## Complexity

**n + R operations for keys in 0..R−1**

The bound counts array writes and auxiliary writes. Every key is written once into the auxiliary
array and once back, so any input of n keys costs exactly n auxiliary writes and n array writes,
whatever their order, and no comparison at all. The key range R enters only through the count table
and its prefix sums, n + R operations in all; the plate neither draws nor counts that table. When R
is much larger than n the table dominates, which is why radix sort splits a long key into digits of
a small range.

## Learning objectives

- Read the counters on any input of n keys: no comparison, n Auxiliary writes for the distribution and n Array writes for the copy back, 512 of each at 512 keys.
- Explain how the counts, turned into start positions, send every key straight to its own slot of the auxiliary row.
- Explain why the drawn cost does not change with the order of the keys, and where the key range R enters: in the count table, which the plate neither draws nor counts.

## Common misconceptions

- Counting sort compares keys to find their places; the comparison counter stays at zero on every input, because a key's value is its address.

## Exercises

- **predict-the-counts** · Before you run it, write down the count table and the start positions of the fourteen keys below; then run it and read every placement row against your start positions.
- **lose-the-key** · Break the distribution so each key is written to its slot changed by one, then run it and read which properties the independent oracle names.
- **distribute-from-the-back** · Distribute the keys from the last one to the first, still sending each to the next free slot of its key. The result is still sorted; run it and read which property the oracle refuses, and why integers alone would never show it.
- **count-the-table** · Report the count table's updates as auxiliary writes too, as if every key value cost a write. Run it and read which closed form the oracle holds the counters to.
- **check-lies** · The same broken distribution with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/counting-sort), choose
**Step** and run the reference request below, then read each placement: the input position, the key
and the slot of the auxiliary row it is written to. Compare the slots of the four keys equal to 3:
they rise in input order. Then sort the keys first and run it again: the counters do not change.

```json input
{"range":6,"keys":[3,0,4,1,5,2,0,5,3,2,4,1,3,3]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `counting-sort-counts-tally`: the count table has one entry per key value and each is how often that key occurs in the input
- `counting-sort-starts-prefix-sums`: each key's start position is the number of smaller keys in the input
- `counting-sort-placements-stable`: one typed row per input key, in input order, each sending its key to the slot a stable sort gives it, and the result holds the key there
- `counting-sort-work-closed-form`: no comparison, n auxiliary writes and n array writes for n keys, whatever their order

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own list model of key-indexed counting, one run per key value as long as that value's count, is ascending, keeps every key value's count and is a permutation of any input whose keys lie below the range, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model, nor its start positions, its placements (stability) or its write counts.

## Teaching notes

Ask learners to write the count table and the start positions of the reference request by hand
before running it, then check every placement row against their start positions. The broken
exercises are chosen so that the output can still look right: distributing the keys from the last
one to the first still yields a sorted list of integers, and only the placement rows show that equal
keys swapped their order, which is how lost stability shows up when nothing but integers is sorted.
Say aloud what the Lean file proves: that its own list model, one run per key value, is ascending and
keeps every key's count, not that this Rhai computes that model, nor anything about its placements;
the Rhai is conformance-tested by the oracle and the reference cases.

## Accessibility

The picture draws one row per key of the input: a grey mark at its input position, a green mark at
the slot of the auxiliary row it is written to, and a line between them. Nothing is said by colour
alone, as the caption under the picture gives the placement's number, the key, its input position
and its slot as words and numbers. The result's `placed` holds the same rows as data, so a screen
reader can follow the distribution key by key. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[3,0,4,1,5,2,0,5,3,2,4,1,3,3],"range":6}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.counting-sort) · [its plate](https://korczis.github.io/algoglyph/#/p/counting-sort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/counting-sort?file=algorithms%2Fcounting-sort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[3,0,4,1,5,2,0,5,3,2,4,1,3,3],"range":6}' \| just capabilities invoke algoglyph.counting-sort -` |
| HTTP | `POST /capabilities/algoglyph.counting-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_counting-sort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:30dcd978fafcb3f3a0ee49da685edf5802ec1f913373eac9da7557ce215ef744` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/counting-sort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:27e881a2b88ecdda74460f95c83b84fba04625075dc1679e88b3ad90315b397d` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
