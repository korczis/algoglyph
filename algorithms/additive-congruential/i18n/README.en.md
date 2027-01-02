---
# Derived by `node scripts/i18n.mjs --write` from algorithms/additive-congruential (i18n/*.md, algorithm.rhai, contract.json), algorithms/additive-congruential/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: additive-congruential
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Additive congruential generator

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/additive-congruential?file=algorithms%2Fadditive-congruential%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

The lagged Fibonacci generator x_n = (x_{n−24} + x_{n−55}) mod 2^30, kept in a circular table of the last 55 words: each new number is the sum of the words 24 and 55 places back, written over the oldest.

## Motivation

A multiplication was once expensive, and a generator that only adds was worth having. Keeping the
last 55 numbers and adding two of them gives a sequence whose period is far beyond any use, at the
cost of one addition a number. The price is a memory of 55 words, and rules that short tests do not
see.

## How it works

The table starts from the seed as the plate fills it: 55 draws of the mulberry32 generator, each scaled to [0, 2^30), with the first word made odd so that the lowest bits never all vanish. Their lowest bits obey b_n = b_{n−24} ⊕ b_{n−55}, a linear feedback shift register over the trinomial x^55 + x^24 + 1, because the lowest bit of a sum ignores every carry; `bit_relation_held` counts the outputs where it holds, which is every one. `chi_square` is Pearson's χ² of the numbers scaled to [0, 1) over 16 equal bins (15 degrees of freedom) and `serial_correlation` their lag-one correlation, in double precision. `steps` shows the first 24 numbers with the two words each is the sum of, and whether the sum passed 2^30.

### Step by step

1. Fill a table with 55 words drawn from the seed and make the first one odd.
2. Add the word at the head, which is the oldest, to the word 31 places further on, which is 24 numbers old.
3. Take 2^30 off if the sum reached it; that is the next number.
4. Write it over the oldest word and move the head one place on, back to the start after 55.

Nothing is shifted: only the head moves, so the table always holds the last 55 numbers.

```math
x_n = (x_{n-24} + x_{n-55}) \bmod 2^{30}
```

Each number is the sum of the numbers 24 and 55 places back, less 2 to the 30th if it reaches it.

## Assumptions

- seed is an integer from 0 to 2^31 - 1 and count one from 2 to 65,536.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `count` | integer | `4096` | from 2, to 65536 | numbers drawn |
| `seed` | integer | `4242` | from 0, to 2147483647 | seeds the 55-word table |

## Output

| Field | Type |
|---|---|
| `bit_relation_held` | integer |
| `chi_square` | number |
| `serial_correlation` | number |
| `steps` | list of records (back_24, back_55, outcome, value) |
| `table` | list of integers |
| `values` | list of integers |

## Complexity

**one addition per number, a table of 55 words**

Each number costs one addition, one remainder and one write, whatever came before. The memory is 55
words and never grows. Drawing 4,096 numbers therefore takes 4,096 such steps, after 55 draws of the
small generator that fills the table.

## Learning objectives

- Find each number as the sum of the words 24 and 55 places back, and say when 2^30 is taken off.
- Explain why a circular table of 55 words is enough, and why the oldest word is the one to overwrite.
- Say why the lowest bits form a sequence of their own that no carry ever reaches.

## Common misconceptions

- The seed is the first number; it only fills the table, and the first number is the sum of two of its words.
- Passing χ² and the correlation test makes the numbers random; the next one follows from the last 55, and nothing secret may come from them.
- Every bit is as good as the others; the lowest one obeys an exact rule that uses two earlier bits only.

## Exercises

- **wrong-lag** · Read the second word 25 places back instead of 24, then run it and read which properties the independent oracle names. The statistics still look good.
- **even-first-word** · Leave the first word of the table as drawn, for a seed that draws it even. Which properties notice the one changed bit?
- **check-lies** · The wrong lag again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/additive-congruential) and run
the request below. In `steps`, add `back_55` and `back_24` by hand: where the outcome is `wraps`, the
sum passed 2^30 and that much was taken off. Then check that `bit_relation_held` is 64, one for every
number, and change the seed: the count does not move.

```json input
{"seed":7,"count":64}
```

## What the independent oracle checks

- `table-from-the-seed`: the table holds the 55 words the seed gives, the first one odd
- `numbers-are-lagged-sums`: every number is the sum of the words 24 and 55 places back, modulo 2^30
- `lowest-bit-relation-counted`: the lowest bit follows the two lagged bits for every number, and all of them are counted
- `lagged-statistics`: χ² and the serial correlation are those of the numbers, from exact sums
- `lagged-trace-replays`: the first rows show the two words of each sum and whether it passed 2^30

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own sequence, that every number lies below 2^30, that the lowest bit is the exclusive or of the two lagged ones, and that the circular table computes the sequence, and it states every reference case, seeding included; the statistics are not stated to Lean, and nothing proves that algorithm.rhai computes that model.

## Teaching notes

Start with a table of five words on the board and two lags, and let learners overwrite the oldest.
The first broken exercise reads one place too near: χ² and the correlation still look good, so only
the recurrence and the lowest bit give it away. That is the lesson of the plate: a statistical test
can refuse a generator, but it cannot confirm one.

## Accessibility

The trace is a table with one row per number: the two words, the outcome as the word `fits` or
`wraps`, and the number. Nothing is said by colour alone. The plate outlines the two words in use and
gives χ², the correlation and the count of the bit relation as text. The Step slider moves with the
arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"count":4096,"seed":4242}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.additive-congruential) · [its plate](https://korczis.github.io/algoglyph/#/p/additive-congruential) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/additive-congruential?file=algorithms%2Fadditive-congruential%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"count":4096,"seed":4242}' \| just capabilities invoke algoglyph.additive-congruential -` |
| HTTP | `POST /capabilities/algoglyph.additive-congruential/invoke` (`just capabilities http`) |
| MCP | `algoglyph_additive-congruential` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:27c04d2626441ce84e4a247218bfe54a716d60e6ceaf587327cb146e4456b98d` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/additive-congruential/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:7f32e73563c3e4a9293f8eb5ba294870d9ae02b7dfd2dfc006838173fe0be258` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
