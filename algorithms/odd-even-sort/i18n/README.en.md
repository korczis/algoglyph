---
# Derived by `node scripts/i18n.mjs --write` from algorithms/odd-even-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/odd-even-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: odd-even-sort
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Odd-even transposition sort

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/odd-even-sort?file=algorithms%2Fodd-even-sort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort a list of integer keys by rounds that alternate between the odd pairs (1, 2), (3, 4), … and the even pairs (0, 1), (2, 3), …, exchanging every pair out of order; the pairs of a round are disjoint, so on a parallel machine a round is one step with one processor per pair. The sort stops after an odd and an even round with no exchange.

## Motivation

Odd-even transposition sort is bubble sort rearranged for parallel hardware. A round looks only at
pairs of neighbours that share no key, the odd pairs or the even pairs, so every pair of a round can
be ordered at the same moment by its own processor. Rounds alternate until an odd and an even round
both find nothing to exchange. It is the simplest sorting network, and a good place to separate two
costs that sequential code merges: the rounds, which are few, and the comparisons, which stay
quadratic.

## How it works

Each exchange is between neighbours, removes one inversion and costs two array writes, so `writes` is twice the inversions. n rounds always suffice (Habermann 1972); this one stops at most 2⌈n/2⌉ + 2 rounds in, after the two quiet rounds that prove the order. Only a strictly larger left key moves: the sort is stable.

Each row of `steps` is one round: the first index of its pairs (1 for odd, 0 for even), its comparisons, one per pair, and its exchanges. The rows sum to the totals.

### Step by step

1. If there are fewer than two keys, stop.
2. Odd round: compare the pairs (1, 2), (3, 4), … and exchange each pair whose left key is larger (two array writes).
3. Even round: do the same for the pairs (0, 1), (2, 3), ….
4. If neither round exchanged anything, every pair of neighbours is in order: stop.
5. Otherwise repeat from step 2.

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
| `last_exchange_round` | integer |
| `n` | integer |
| `rounds` | integer |
| `sorted` | list of integers |
| `steps` | list of records (comparisons, exchanges, start, step) |
| `writes` | integer |

## Complexity

**n best, n² average and worst; extra space 1**

The bound counts rounds, comparisons and array writes. An odd and an even round together compare
every pair of neighbours once, n − 1 comparisons, so the comparisons are the rounds times
(n − 1)/2. Every exchange is between neighbours and removes one inversion, so the writes are twice
the inversions, as in bubble sort. Habermann (1972) proved that n rounds sort any n keys, so the
last exchange comes within n rounds; this script then needs one more odd and even round with no
exchange to know it is done, 2 rounds and n − 1 comparisons on sorted input.

## Learning objectives

- Count the Rounds readout: every exchange falls within the first n rounds, and the run stops after at most 2⌈n/2⌉ + 2.
- Read the Array writes as twice the inversions, as in bubble sort.
- See Already sorted end after two rounds and n − 1 comparisons.

## Common misconceptions

- Parallel rounds make the total work smaller; on one processor it stays quadratic, and only the rounds are few.

## Exercises

- **predict-the-rounds** · Before you run it on eight keys in reverse order, predict the comparisons of an odd and an even round together and the total exchanges. Then run it and read every round of the trace.
- **lose-the-key** · Break the exchange so the displaced key is lost and the smaller one written twice, then run it and read which property the independent oracle names.
- **even-round-first** · Make every pair of rounds start with the even pairs. The output is still sorted; run it and read which property the independent oracle names.
- **check-lies** · The same broken variant with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/odd-even-sort), choose
**Step** and run the reference request below, then read each round: odd or even, its comparisons
and its exchanges. Then run eight keys in reverse order and find the round of the last exchange:
the eighth, as Habermann's bound allows.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `odd-even-exchanges-are-inversions`: the exchanges equal the inversions of the input: each exchange of neighbours removes exactly one
- `odd-even-writes-are-two-per-exchange`: the array writes are two per exchange
- `odd-even-comparisons-per-round-pair`: the comparisons are (rounds / 2)(n - 1): an odd and an even round together compare every adjacent pair once
- `odd-even-rounds-replay`: the rounds are those a replay makes until an odd and an even round both exchange nothing
- `odd-even-last-exchange-within-n`: the last exchange falls within n rounds (Habermann 1972) and is the last round the replay exchanges in
- `odd-even-rows-consistent`: one typed row per round, odd and even alternating, each replayed on the input: its pairs and its exchanges; the rows sum to the totals

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own list model of odd-even transposition sort, n pairs of rounds, returns an ascending permutation of any input with the same count of every key; nothing proves that algorithm.rhai computes that model, that its earlier stop is sound, nor its round, comparison, exchange and write counts.

## Teaching notes

Ask learners to draw the pairs of an odd and an even round as brackets under the list and to see
that the brackets of one round never share a key, which is what makes a round one parallel step.
Then compare the Rounds readout with the comparisons: few rounds, quadratic work. The broken
exercise that starts each pair of rounds with the even pairs still sorts the list; the independent
oracle refuses its trace because the rounds no longer alternate as declared. Say aloud that the
Lean file proves that n pairs of rounds sort any keys, for its own model: that the script may stop
earlier is held by the oracle and the tests, not by a proof.

## Accessibility

The picture draws one row per round: a mark for each pair the round compares, a green mark on its
left key, the pairs light amber when the round exchanged and grey when it was quiet. Nothing is said
by colour alone: the caption under the picture gives the round's number, whether its pairs are odd
or even, its comparisons and its exchanges, in words and numbers. The result's `steps` hold the
same rows as data, so a screen reader can follow the sort round by round. The Step slider moves
with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.odd-even-sort) · [its plate](https://korczis.github.io/algoglyph/#/p/odd-even-sort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/odd-even-sort?file=algorithms%2Fodd-even-sort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.odd-even-sort -` |
| HTTP | `POST /capabilities/algoglyph.odd-even-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_odd-even-sort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:431708eb96adec1a62f16183b7a9ddd94dc536f646d97a812851cb800695a91c` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/odd-even-sort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:197ee318de748e2d227749092051dbe721f07577461387f5076ef5b8e7d2f9d5` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
