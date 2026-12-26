---
# Derived by `node scripts/i18n.mjs --write` from algorithms/cycle-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/cycle-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: cycle-sort
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Cycle sort

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/cycle-sort?file=algorithms%2Fcycle-sort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort a list of integer keys with the fewest array writes: for each start position count the keys after it that are smaller than the key held there, which is that key's final place (moved past equal keys already placed); write it there, pick up the key it displaces and follow the cycle until it closes at the start.

## Motivation

Cycle sort minimises one thing: array writes. It finds each key's final place by counting the
keys smaller than it, writes it there, picks up the key it displaced and carries on until the cycle
closes. Every key out of place is written exactly once, straight to where it belongs, and a key
already in place is never touched, so the writes equal the positions where the input and the
sorted list differ. That matters where writing is expensive, such as flash memory, and it comes at
a clear price: counting places costs at least n(n − 1)/2 comparisons on every input.

## How it works

Every key is written at most once, straight to its final place, so `writes` is the number of keys out of place and never more than n. Finding the places costs at least n(n − 1)/2 comparisons, exactly that on sorted input. Equal keys may change order: the sort is unstable.

Each row of `steps` is one start position (the last needs none): the key it held, the writes of the cycle it opened (none when that key was already in place) and the comparisons spent on it. The rows sum to the totals.

### Step by step

1. Take start position 0 and pick up its key.
2. Count the keys after the start that are smaller: start plus that count is the key's place; move past keys equal to it already there.
3. If the place is the start itself, the key is already in place: go to the next start.
4. Otherwise write the key to its place (one array write), pick up the key that was there and find its place the same way.
5. Repeat until a key's place is the start: the cycle is closed. Then go to the next start, up to the second last.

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
| `cycles` | integer |
| `n` | integer |
| `sorted` | list of integers |
| `steps` | list of records (comparisons, key, start, step, writes) |
| `writes` | integer |

## Complexity

**n² in every case; extra space 1**

The bound counts comparisons and array writes. Each start counts the keys after it, so every
input costs at least n(n − 1)/2 comparisons, exactly that on sorted input where no cycle opens;
following a cycle repeats the count for every key it moves. The writes need no simulation: they are
the positions where the input differs from its sorted order, never more than n. Reversed input
breaks into cycles of two, each key trading places with its mirror: eight keys take eight writes in
four cycles.

## Learning objectives

- Read the Array writes as the number of keys out of place: each is written once, straight to its final position, and never more than n.
- Count at least n(n − 1)/2 comparisons on every input, and exactly that with no write on Already sorted.
- See Reversed break into cycles of two, each key trading places with its mirror, while Random permutation forms long cycles.

## Common misconceptions

- Few writes mean little work; the comparisons stay quadratic on every input, Already sorted included.

## Exercises

- **predict-the-writes** · Before you run it, compare the keys with their sorted order and count the positions that differ: that is every write the sort will make. Then run it and read the writes of every row of the trace.
- **skip-no-equal-key** · Break the first move of each cycle so it no longer skips keys equal to the one it places, then run it and read which property the independent oracle names. The output is still sorted.
- **miscount-first-write** · Make the first write of each cycle go uncounted. The output is still sorted; run it and read which properties the independent oracle names.
- **check-lies** · The same broken variant with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/cycle-sort), choose
**Step** and run the reference request below, then read each start: the key it held, the writes of
its cycle and its comparisons. Then run `[2, 3, 4, 5, 1]`: one cycle of five writes.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `cycle-writes-are-misplaced-positions`: the array writes are the positions where the input differs from a reference sort: each key is written once, to its final place
- `cycle-comparisons-at-least-all-pairs`: the comparisons are at least n(n - 1)/2, the counting scans alone, and equal what the replayed starts compare
- `cycle-cycles-replay`: the cycles are the start positions whose key was not already in place when reached
- `cycle-rows-consistent`: one typed row per start position but the last, each replayed on the input: the key it held, the writes of its cycle and its comparisons; the rows sum to the totals

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own list model of cycle sort, every key spread to its final place by the counts of smaller keys, returns an ascending list with every key as often as the input, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model, nor its cycle, comparison and write counts.

## Teaching notes

Ask learners to write the sorted list under the input and circle the positions that differ: that
is every write the sort will make, before it runs. Then follow one cycle by hand from its start.
The broken exercise that stops skipping equal keys still sorts the list, yet writes a key onto an
equal one, and the independent oracle refuses the write count. Say aloud what the Lean file proves:
that its own list model returns an ascending list with every key as often as the input, and that
each reference case comes out of that model as stated; not that this Rhai computes the model.

## Accessibility

The picture draws one row per start position: a grey band over the positions before the start, a
light amber band over the rest, a darker amber bar as long as the cycle's writes and a green mark at
the start. Nothing is said by colour alone: the caption under the picture gives the start, its key,
the writes of its cycle or that the key was already in place, and its comparisons, in words and
numbers. The result's `steps` hold the same rows as data, so a screen reader can follow the sort
start by start. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.cycle-sort) · [its plate](https://korczis.github.io/algoglyph/#/p/cycle-sort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/cycle-sort?file=algorithms%2Fcycle-sort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.cycle-sort -` |
| HTTP | `POST /capabilities/algoglyph.cycle-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_cycle-sort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:ed97d86cc29f9d29fc92006eb7394fba7b7af3c7df125afc4782f5e0b2fd18ee` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/cycle-sort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:5e2524baaebd22853e7e1dbf153cc930e4a9266f490140af3f75b2dce75d5b4e` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
