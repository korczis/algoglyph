---
# Derived by `node scripts/i18n.mjs --write` from algorithms/comb-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/comb-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: comb-sort
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Comb sort

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/comb-sort?file=algorithms%2Fcomb-sort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort a list of integer keys by bubble passes over keys a gap apart: the gap starts at n and shrinks to ⌊10g/13⌋ (the shrink factor 1.3) before every pass, and once it is 1 the passes go on until one exchanges nothing.

## Motivation

Comb sort keeps bubble sort's compare-and-exchange but starts with keys far apart. The first pass
compares keys a gap of about n/1.3 apart, and the gap shrinks by the factor 1.3 before every pass,
so small keys near the end jump forward early instead of creeping one place per pass. When the gap
reaches 1 the passes are plain bubble passes, repeated until one exchanges nothing. It shows how
much of a simple sort's cost comes from keys that have far to travel, and why a well-chosen
sequence of gaps can remove most of it; the factor 1.3 itself is an empirical choice.

## How it works

`gaps` lists the gap of every pass in order. Each pass with gap g makes n − g comparisons; an exchange is two array writes. The early large gaps move small keys near the end ("turtles") forward quickly, which plain bubble sort does one place per pass. Long exchanges make the sort unstable.

Each row of `steps` is one pass: its gap, its comparisons, n − gap of them, and its exchanges. The rows sum to the totals and the last is the first pass at gap 1 that exchanges nothing.

### Step by step

1. Start with the gap equal to n.
2. Shrink the gap to ⌊10g/13⌋, but never below 1.
3. Compare every key with the key one gap further on and exchange them when the first is larger (two array writes).
4. If the gap is greater than 1, go back to step 2.
5. At gap 1, repeat the pass until one exchanges nothing; then stop.

```math
g \leftarrow \max \left( 1, \left\lfloor \frac{10g}{13} \right\rfloor \right)
```

The gap g shrinks to ten thirteenths of itself, rounded down, and never below 1.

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
| `gaps` | list of integers |
| `n` | integer |
| `passes` | integer |
| `sorted` | list of integers |
| `steps` | list of records (comparisons, exchanges, gap, step) |
| `writes` | integer |

## Complexity

**n log n best, average unknown, n² worst; extra space 1**

The bound counts comparisons and array writes. A pass with gap g compares the n − g pairs that
are g apart, so the comparisons are the sum of n − g over the gaps passed. The gaps until the first
1 follow from n alone, so sorted input costs exactly one pass per gap and no write: 16 keys pass at
12, 9, 6, 4, 3, 2 and 1. Only the number of extra passes at gap 1 depends on the data. Exchanges
across a gap jump over the keys between, so the sort is unstable and the writes are not tied to
the inversions.

## Learning objectives

- Watch long exchanges across a wide gap give way to short ones as the gap shrinks by the factor 1.3.
- Count on Already sorted one pass of n − g comparisons per gap g and no writes at all.
- Count the passes in the Phase readout, one per gap, and the extra passes at gap 1 that the final bubble phase needs.

## Common misconceptions

- The shrink factor 1.3 is an analysed optimum; it is a common empirical choice.

## Exercises

- **predict-the-gaps** · Before you run it on sixteen keys, write down the gaps: start at 16 and take ⌊10g/13⌋ until it is 1. Then run it and compare with the gap of every row of the trace.
- **lose-the-key** · Break the exchange so the displaced key is lost and the smaller one written twice, then run it and read which property the independent oracle names.
- **shrink-by-1-2** · Make the gap shrink by 1.2 instead of 1.3. The output is still sorted; run it and read which properties the independent oracle names.
- **check-lies** · The same broken variant with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/comb-sort), choose
**Step** and run the reference request below, then read each pass: its gap, its comparisons and
its exchanges. Then sort the list first and run it again: one pass per gap, no exchange.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `comb-gaps-shrink-by-13-tenths`: the gaps are the shrink sequence n -> floor(10g / 13), at least 1, then gap 1 until a pass exchanges nothing
- `comb-comparisons-are-n-minus-gap`: the comparisons are n - g summed over the passes
- `comb-exchanges-replay`: the exchanges are what the passes make when replayed on the input
- `comb-writes-are-two-per-exchange`: the array writes are two per exchange
- `comb-rows-consistent`: one typed row per pass, each replayed on the input: its gap, its n - gap comparisons and its exchanges; the last is the first quiet pass at gap 1; the rows sum to the totals

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own model of comb sort, gapped passes then bubble passes until one exchanges nothing, returns an ascending permutation of its input, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model, nor its gaps, comparison, exchange and write counts.

## Teaching notes

Ask learners to write the gap sequence of their list before running it, starting at n and taking
⌊10g/13⌋ each time, and to predict the comparisons as the sum of n − g; the trace checks both. The
broken exercise that shrinks the gap by 1.2 still sorts the list, and the independent oracle
refuses it by its gaps, which are part of the contract. Say aloud what the Lean file proves: that
its own model returns an ascending permutation of the input, and that each reference case comes out
of that model as stated; not that this Rhai computes the model.

## Accessibility

The picture draws one row per pass: a band over the keys that start a compared pair, light amber
when the pass exchanged and grey when it was quiet, with a green mark as wide as the gap. Nothing is
said by colour alone: the caption under the picture gives the pass's number, its gap, its
comparisons and its exchanges, in words and numbers. The result's `steps` hold the same rows as
data, so a screen reader can follow the sort pass by pass. The Step slider moves with the arrow
keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.comb-sort) · [its plate](https://korczis.github.io/algoglyph/#/p/comb-sort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/comb-sort?file=algorithms%2Fcomb-sort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.comb-sort -` |
| HTTP | `POST /capabilities/algoglyph.comb-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_comb-sort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:27eb978021fa7f34cd0ee718c22dc1e52c5207bd6ddd1a2891165d463e32f15d` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/comb-sort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:9e50ff7479ea035bf42d73bbc0b2c72a979aebc8b31ef8aa1535898e29e68817` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
