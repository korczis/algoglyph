---
# Derived by `node scripts/i18n.mjs --write` from algorithms/two-way-insertion-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/two-way-insertion-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: two-way-insertion-sort
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Two-way insertion sort

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/two-way-insertion-sort?file=algorithms%2Ftwo-way-insertion-sort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort a list of integer keys into an output area of 2n + 1 cells that starts with the first key in its middle: a binary search after the equal keys finds each new key's place in the sorted block, and the block opens there by shifting whichever side of the place is shorter, so it grows in both directions. The block is copied back at the end.

## Motivation

Straight insertion sort grows its sorted run in one direction only, so a small key has to push
every larger key along. Two-way insertion sort puts the first key in the middle of an output area
twice the size of the input and lets the run grow both ways: a key opens its slot by shifting
whichever side of it is shorter. A new minimum or a new maximum then costs no shift at all, which
is why reversed input, the worst case of straight insertion, is one of its best cases. It is the
plainest example of buying fewer moves with extra space, and of a saving that is a constant factor
rather than a change in growth.

## How it works

A comparison is one probe of the search: between Σ⌊lg i⌋ and Σ(⌊lg i⌋ + 1), whatever the order. The output area is auxiliary: its writes are counted as the cells whose key changes from one insertion to the next, about half the moves of straight insertion; the copy back is n array writes. Equal keys keep their order: the sort is stable.

Each row of `steps` is one insertion: the key, its slot in the block before it went in (the keys of the block not greater than it), the probes of the search, the side that opened and the keys that side shifted. The rows sum to the totals.

### Step by step

1. Put the first key in the middle cell of an empty strip of 2n + 1 cells; it is the block.
2. Take the next key and search the block by halving it, ending after the last key that is not greater than the new key, so equal keys keep their input order.
3. Count the keys of the block left and right of that slot; if the left side is strictly shorter, shift it one cell left, otherwise shift the right side one cell right.
4. Write the new key into the opened cell; the block has grown by one at one of its ends.
5. When every key is in, copy the block back into the array, n array writes.

## Assumptions

- keys is a list of at most 256 integers, the package's declared limit.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `keys` | list of integers | `[29, 10, 14, 37, … 12 items]` | at most 256 items | the integer keys to sort, in their input order |

## Output

| Field | Type |
|---|---|
| `aux_writes` | integer |
| `comparisons` | integer |
| `left_shifts` | integer |
| `n` | integer |
| `right_shifts` | integer |
| `sorted` | list of integers |
| `steps` | list of records (comparisons, key, shifted, side, slot, step) |
| `writes` | integer |

## Complexity

**n best, n² average and worst; extra space n**

The bound counts comparisons, array writes and auxiliary writes separately. The i-th insertion
searches a block of i keys, so it makes ⌊lg i⌋ or ⌊lg i⌋ + 1 probes whatever the order: 1,793 on 256
reversed keys. The array writes are only the copy back, exactly n on every input. The auxiliary
writes are the cells that change: each new key and every key its side shifted, so n plus all the
shifts. A key never shifts more than half the block, so the shifts are at most about n²/4, still
quadratic: organ-pipe input at 64 keys shifts 341 keys, while sorted and reversed input shift none
and write n auxiliary cells.

## Learning objectives

- Watch the run spread from the middle of the auxiliary strip in both directions, each key shifting the shorter side.
- Count n auxiliary writes on Already sorted and on Reversed, where every key lands at an end of the run without a shift.
- Count exactly n array writes on every input, the copy back from the output area.

## Common misconceptions

- Growing in both directions changes the growth of the shifts; it saves a constant factor, and they stay quadratic.

## Exercises

- **count-the-sorted-case** · Before you run it, predict the comparisons, shifts and auxiliary writes on eight keys that are already in order; then run it and read every row of the trace.
- **lose-the-key** · Break the drop on the right side so a key is written into the block changed, then run it and read which property the independent oracle names.
- **shift-the-longer-side** · Make every insertion open the longer side of the block instead of the shorter one. The output is still sorted; run it and read which counts the independent oracle refuses.
- **check-lies** · The same broken drop with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/two-way-insertion-sort),
choose **Step** and run the reference request below, then read each insertion: the key, its slot in
the block, the probes, the side that opened and how many keys it shifted. Then reverse the list and
run it again: every key opens the empty left side and nothing shifts. Finally run `[5, 1, 9, 3, 4]`:
the 4 has two keys on each side, and the tie opens the right side.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `two-way-comparisons-are-probes`: the comparisons are the probes of a halving search over i slots ending at each key's rank, summed over the insertions
- `two-way-shifts-take-the-shorter-side`: each insertion shifts the shorter side of the block (the left only when it is strictly shorter): the left and right shifts are predicted from the ranks
- `two-way-aux-writes-are-changed-cells`: the auxiliary writes are the cells that change: the first key, then each new key and every key it shifted, n + all shifts
- `two-way-writes-are-the-copy-back`: the array writes are the copy back of the block: n, or none below two keys
- `two-way-rows-consistent`: one typed row per key past the first, in order, each replayed against the input: the key, its slot at its rank, the probes to it, the shorter side and its shifts; the row sums are the totals

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own list model of two-way insertion sort returns an ascending permutation of its input with the same count of every key, and states each reference case to Lean as the model's output; nothing proves that algorithm.rhai computes that model, nor its comparison, shift and write counts.

## Teaching notes

Ask learners to predict, before each insertion, which side will move and how many keys, from the
key's rank in the block alone; then let them check the row. The broken exercises are chosen so
that the output can still look right: when every insertion opens the longer side instead of the
shorter one, the list is still sorted, yet the independent oracle refuses the left and right shift
counts, because the work no longer follows the rule that makes the method worth its extra space.
Say aloud what the Lean file proves: that its own list model returns an ascending permutation of
the input, and that the model's output on each reference case is the expected list; not that this
Rhai computes that model. The Rhai is conformance-tested by the oracle and the reference cases.

## Accessibility

The picture draws one row per insertion: a grey band over the block of keys already placed, an
amber band over the keys the opened side shifted and a green mark at the slot the key went into.
Nothing is said by colour alone, as the caption under the picture gives the insertion's number, its
key, its slot, its probes and which side shifted how many keys as words and numbers. The result's
`steps` hold the same rows as data, so a screen reader can follow the sort insertion by insertion.
The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.two-way-insertion-sort) · [its plate](https://korczis.github.io/algoglyph/#/p/two-way-insertion-sort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/two-way-insertion-sort?file=algorithms%2Ftwo-way-insertion-sort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.two-way-insertion-sort -` |
| HTTP | `POST /capabilities/algoglyph.two-way-insertion-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_two-way-insertion-sort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:3c5593866e1d56140ebcd499f78ed0c171e69f7f6d516ea3cb945a89010777d5` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/two-way-insertion-sort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:1d35995907ef6c0ff23114ceaa1586d249d3840bd76f904a8b0d786b79b301f6` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
