---
# Derived by `node scripts/i18n.mjs --write` from algorithms/direct-digital-synthesis (i18n/*.md, algorithm.rhai, contract.json), algorithms/direct-digital-synthesis/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: direct-digital-synthesis
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Direct digital synthesis

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/direct-digital-synthesis?file=algorithms%2Fdirect-digital-synthesis%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

A tunable sine wave from integers alone: a register of phase grows by the same word at every sample and overflows once a cycle, and its top bits look the sine up in a table.

## Motivation

To move a radio channel to the middle of the band you need a sine of just the right frequency, for
hours, without drift, and you must be able to change it at once when the listener turns the dial. An
analogue oscillator does neither well. A register of whole numbers does both: the frequency is the
number added at every sample, so it is exact, it is repeatable on every machine, and a new number
takes effect at the next sample with no jump in the wave.

## How it works

The register has `accumulator_bits` bits, so the wave's `frequency` is `tuning_word`·`sample_rate`/2^`accumulator_bits`, and one more in the word moves it by `resolution`. The top `table_bits` bits are the table's address; the rest is cut off, which is what puts false tones beside the wave. The table holds the sine rounded to whole numbers of `output_bits` bits. The register is back at its start after `period` samples, and never drifts, because nothing in it is ever rounded. `steps` holds the phase, the address and the value of every sample. The sine is computed here from its series after an exact range reduction, with the four arithmetic operations only, so every machine gets the same table.

### Step by step

1. Give the register `accumulator_bits` bits, so its range is `2^accumulator_bits`, one whole cycle.
2. Read the `frequency` off the word: the share of the range it adds is the share of the sample rate.
3. At every sample take the top `table_bits` bits of the phase as an address and read the sine there.
4. Add `tuning_word` to the phase and drop the carry.
5. The register is back at its start after `period` samples, the range divided by the powers of two the word shares with it.

```math
f = \frac{M f_s}{2^a}, \qquad \varphi_{n+1} = (\varphi_n + M) \bmod 2^a
```

The frequency f is the tuning word M times the sample rate over the range of a register of a bits. At
every sample the phase φ grows by M and wraps at the end of the range.

```math
P = \frac{2^a}{\gcd(2^a, M)}
```

The register repeats after P samples: its range over the greatest divisor it shares with the word.

## Assumptions

- accumulator_bits is a whole number from 2 to 32, table_bits from 1 to 12 and at most accumulator_bits, and output_bits from 2 to 16.
- tuning_word is a whole number from 1 to below half of the register's range, samples from 1 to 512, and sample_rate a number from 1 to 1e9.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `accumulator_bits` | integer | `16` | from 2, to 32 | the width of the phase register |
| `output_bits` | integer | `8` | from 2, to 16 | the width of a table entry, its sign included |
| `sample_rate` | number | `48000` | from 1, to 1000000000 | samples a second |
| `samples` | integer | `32` | from 1, to 512 | how many samples to make |
| `table_bits` | integer | `6` | from 1, to 12 | how many of the register's top bits address the sine table, at most all of them |
| `tuning_word` | integer | `3000` | from 1, to 2147483647 | what the register grows by at every sample, below half of its range |

## Output

| Field | Type |
|---|---|
| `frequency` | number |
| `period` | integer |
| `resolution` | number |
| `steps` | list of records (address, n, phase, value) |

## Complexity

**O(1) a sample, one addition and one table look-up, and a table of 2^P entries for P address bits**

A sample costs an addition and a look-up whatever the frequency, so a synthesiser runs at the full
rate of a radio. The memory doubles with every address bit while the strongest false tone falls by
six decibels, which is why real designs store a quarter of the sine and mirror it. Widening the
register costs almost nothing and halves the frequency step with every bit.

## Learning objectives

- Read a frequency off a tuning word, and the finest step off the register's width.
- Explain why the wave never drifts, though its frequency is a fraction of the sample rate.
- Relate the table's address bits to the strongest false tone, six decibels a bit.

## Common misconceptions

- A larger table does not tune finer; the register's width sets the step, and the table only the purity.
- Cutting phase bits off does not add noise evenly; the error repeats, so it gathers into a few false tones.
- The period of the register is not the period of the wave; the wave may cross zero anywhere between two samples and still repeat exactly only much later.

## Exercises

- **rounded-phase** · Let the register keep only what the table can address, as if the low bits were not worth storing, then run it and read which property the independent oracle names. The wave still looks like a sine; its frequency is wrong.
- **check-lies** · The same shortened register with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/direct-digital-synthesis) and run
the request below. Read `phase` and `address` side by side: the phase grows by 3000 every time, the
address by two or three. Then set `tuning_word` to 3072, whose low ten bits are zero, and see the
address grow by exactly 3 at every sample.

```json input
{"accumulator_bits":16,"table_bits":6,"output_bits":8,"tuning_word":3000,"sample_rate":48000,"samples":32}
```

## What the independent oracle checks

- `phases-are-multiples-of-the-word`: there is one step a sample, in order, and the phase of sample n is n times the tuning word, modulo the register's range
- `addresses-are-the-top-bits`: each address is the top table_bits bits of its phase
- `values-are-the-rounded-sine`: each value is the host's sine at the address, rounded to a whole step of the output
- `register-period-is-the-first-return`: the period is the range over its greatest common divisor with the word, the first sample the register returns to its start at
- `frequency-follows-from-the-word`: the resolution is the sample rate over the range, and the frequency the word times it

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over the natural numbers, that after any number of samples the register holds that number times the tuning word modulo its range, that it is back at its start after a number of samples exactly when the stated period divides it, that the phase a table address stands for is less than one table step behind the register's, and that each reference case has the period and the last phase stated. Nothing proves anything about the sine table, its rounding or the spectrum, or that the Rhai script computes this model.

## Teaching notes

Ask learners how a register that only holds whole numbers can make a frequency that does not divide
the sample rate: the wave is sampled at a different place in every cycle, and the register remembers
where. The broken exercise drops the bits the table does not use, which seems harmless because they
never reach the output; the frequency goes wrong at once, because those bits are what the next cycles
are made of. Say aloud that the Lean file proves the register exact and its period, not the purity of
the sine.

## Accessibility

The IDE shows the trace as a table, one row per sample with the phase, the address and the value, so
the climb and the wrap read as numbers. `frequency`, `resolution` and `period` are single values a
screen reader announces. The Step slider moves through the samples with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"accumulator_bits":16,"output_bits":8,"sample_rate":48000,"samples":32,"table_bits":6,"tuning_word":3000}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.direct-digital-synthesis) · [its plate](https://korczis.github.io/algoglyph/#/p/direct-digital-synthesis) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/direct-digital-synthesis?file=algorithms%2Fdirect-digital-synthesis%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"accumulator_bits":16,"output_bits":8,"sample_rate":48000,"samples":32,"table_bits":6,"tuning_word":3000}' \| just capabilities invoke algoglyph.direct-digital-synthesis -` |
| HTTP | `POST /capabilities/algoglyph.direct-digital-synthesis/invoke` (`just capabilities http`) |
| MCP | `algoglyph_direct-digital-synthesis` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 3, `sha256:961b0846c953790cffb6b76187333c1b649170cccadfc7efb7b756929dfd2ceb` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/direct-digital-synthesis/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:b07f8e1b8ce416403784d34b608a3d015c94acc5ce6b606c8febd0b7fbe66202` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
