---
# Derived by `node scripts/i18n.mjs --write` from algorithms/gnome-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/gnome-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: gnome-sort
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Gnome sort

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/gnome-sort?file=algorithms%2Fgnome-sort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort a list of integer keys with a single position that steps forward while its two neighbours are in order and, after exchanging a pair out of order, steps back: insertion sort by adjacent exchanges, without a nested loop.

## Motivation

Gnome sort sorts with one position and no nested loop: step forward while the two keys around you
are in order, and when they are not, swap them and step back. It is insertion sort carried out by
exchanges of neighbours, and that makes its work readable from the input alone. Each key that
arrives is carried back past exactly the larger keys before it, one exchange each, and the walk
then pays one comparison for every step back to return to where it was. It is a small lesson in how
a loop's structure can change while the work stays the same.

## How it works

Each exchange removes one inversion and costs two array writes, so `writes` is twice the inversions; every exchange also costs a step back that the walk repays with a comparison, so the comparisons lie between twice the inversions and twice the inversions plus n − 1. Only a strictly larger left key moves: the sort is stable.

Each row of `steps` is one key, from the second on, carried back: the position it started at, the one it came to rest at, its exchanges and the comparisons of its walk back and forward again, until the walk first passes its start. The rows sum to the totals.

### Step by step

1. Start at position 0, where there is nothing to the left: step forward.
2. Compare the key at the position with its left neighbour.
3. If they are in order (the left key is not larger), step forward.
4. Otherwise exchange them (two array writes) and step back one place.
5. Stop when the position walks past the last key.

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
| `steps` | list of records (comparisons, exchanges, from, key, step, to) |
| `writes` | integer |

## Complexity

**n best, n² average and worst; extra space 1**

The bound counts comparisons and array writes. Every exchange removes one inversion, so the
exchanges are the inversions of the input and the writes twice that: none on sorted input,
n(n − 1) on reversed. A key carried back past e larger keys costs e comparisons on the way back
and e + 1 on the way forward again, one fewer when it reaches position 0, where the step forward is
free. So the comparisons are twice the inversions plus n − 1, less one for every key smaller than
all the keys before it: n − 1 on sorted input and n(n − 1) on reversed.

## Learning objectives

- Read the Array writes as twice the inversions: each exchange of neighbours removes exactly one.
- Count the comparisons between twice the inversions and twice the inversions plus n − 1, the extra ones from the walk forward over keys already seen.
- Compare with insertion sort on Nearly sorted to see the price of exchanges instead of shifts.

## Common misconceptions

- Gnome sort is a method of its own; it removes the same inversions as insertion sort, one exchange each.

## Exercises

- **predict-the-walk** · Before you run it, count for the last key how many larger keys stand before it; predict where it comes to rest and the comparisons of its walk back and forward again. Then run it and read the last row of the trace.
- **lose-the-key** · Break the exchange so the displaced key is lost and the smaller one written twice, then run it and read which property the independent oracle names.
- **restart-from-the-left** · Make the walk start again from the left after every exchange instead of one step back. The output is still sorted; run it and read which counts the independent oracle refuses.
- **check-lies** · The same broken variant with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/gnome-sort), choose
**Step** and run the reference request below, then read each key: where it started, where it came
to rest, its exchanges and the comparisons of its walk. Then run `[5, 4, 3]` and watch both keys
travel all the way to position 0.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `gnome-exchanges-are-inversions`: the exchanges equal the inversions of the input: each exchange of neighbours removes exactly one
- `gnome-writes-are-two-per-exchange`: the array writes are two per exchange
- `gnome-comparisons-from-inversions`: the comparisons are twice the inversions plus n - 1, less one for every key that is carried to position 0
- `gnome-rows-consistent`: one typed row per key from the second on, in order: where it started, where the inversion table puts it to rest, its exchanges and the comparisons of its walk; the rows sum to the totals

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own list model of gnome sort, each key sunk into the sorted keys before it, returns an ascending permutation of its input, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model, nor its walk, comparison, exchange and write counts.

## Teaching notes

Ask learners to write under each key how many larger keys stand before it, and to predict from
that number where the key comes to rest and what its walk costs, before running anything. The
broken exercise that restarts the walk from the left after every exchange still sorts the list; the
independent oracle refuses it because the comparisons no longer follow from the inversions. Say
aloud what the Lean file proves: that its own list model returns an ascending permutation of the
input, and that each reference case comes out of that model as stated; not that this Rhai computes
the model.

## Accessibility

The picture draws one row per key: a grey band over the keys the walk has already passed, a
darker amber band over the way the key was carried back and a green mark where it came to rest.
Nothing is said by colour alone: the caption under the picture gives the key, where it started,
where it came to rest, its exchanges and its comparisons, in words and numbers. The result's
`steps` hold the same rows as data, so a screen reader can follow the sort key by key. The Step
slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.gnome-sort) · [its plate](https://korczis.github.io/algoglyph/#/p/gnome-sort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/gnome-sort?file=algorithms%2Fgnome-sort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.gnome-sort -` |
| HTTP | `POST /capabilities/algoglyph.gnome-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_gnome-sort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:a1a1e9aa781c5599a768654607196d3e42ef018a61f5b5b437bab1e99c9dbce3` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/gnome-sort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:2c9400cf1b8a1896f4d1c22930c761165566a9a8b8d4c5df5bbcdbfbcab91618` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
