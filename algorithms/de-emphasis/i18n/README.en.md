---
# Derived by `node scripts/i18n.mjs --write` from algorithms/de-emphasis (i18n/*.md, algorithm.rhai, contract.json), algorithms/de-emphasis/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: de-emphasis
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# De-emphasis

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/de-emphasis?file=algorithms%2Fde-emphasis%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

The treble a station raised before it sent it, brought down again, and the noise of the way with it.

## Motivation

Listen to a weak FM station and what disturbs is a hiss, not a hum: the noise of FM lies in the treble.
In the 1930s stations began to send the treble louder than it is, so that a receiver could turn it down
again together with the hiss. Every FM receiver has had this filter since, a resistor and a capacitor
then, three lines of code now.

## How it works

An FM station adds to its audio `tau` microseconds of its slope, x = y + tau·y′, which raises everything above the `corner` 1/(2π·tau). The receiver solves the same equation for y. Between samples the slope is a difference: with d = `tau` · `sample_rate`, x = y + d·(y − y before), so each output is (x + d · the output before) / (1 + d). It keeps the share `keep` = d/(1 + d) of the output before and takes the rest from the sample. Where `boost` is true the station's side is run. One undoes the other exactly, but the noise that came in between is only brought down. `steps` holds, for every sample, what changed since the output before and the value.

### Step by step

1. Work out d, the time constant in samples: `tau` times `sample_rate` over a million.
2. Take the sample and d times the output before, and divide by 1 + d; that is the `value`.
3. Remember it for the next sample.
4. For the station's side, set `boost`: the sample and d times its difference from the last one.
5. Read off `keep`, how much of the past stays each time, and the `corner` in hertz.

```math
d = \frac{\tau f_s}{10^6}, \qquad y_n = \frac{x_n + d\,y_{n-1}}{1 + d}
```

The time constant τ, given in microseconds, becomes d samples. The receiver adds d times its last output
to the sample and divides by one plus d.

```math
y_n = x_n + d\,(x_n - x_{n-1})
```

The station does the reverse: it adds to the sample d times its difference from the last one.

## Assumptions

- samples holds 1 to 1024 numbers within ±1e6, and boost is true or false.
- sample_rate is a number from 1000 to 1e7 and tau one from 1 to 1000.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `boost` | yes or no | `false` |  | true for what the station does, false for what the receiver does |
| `sample_rate` | number | `60000` | from 1000, to 10000000 | samples a second, 1000 to 1e7 |
| `samples` | list of numbers | `[1, 1, 1, 1, … 8 items]` | at most 1024 items | the signal, 1 to 1024 values within ±1e6 |
| `tau` | number | `50` | from 1, to 1000 | the time constant: 50 in Europe, 75 in America |

## Output

| Field | Type |
|---|---|
| `corner` | number |
| `keep` | number |
| `steps` | list of records (change, n, value) |

## Complexity

**O(1) a sample, two multiplications and one addition, and one number kept between samples**

Two multiplications and one number to remember are as cheap as a filter gets. Even so it is run at the high
rate of the discriminator, four or eight times above the audio, because there the difference is a good
stand-in for the slope.

## Learning objectives

- Derive the receiver's recursion from the station's equation.
- Explain why the noise falls and the music does not change.
- Turn the time constant into a corner frequency and into a share kept a sample.

## Common misconceptions

- De-emphasis does not dull the music; it takes back what the station added.
- The constant is not a matter of taste; it is 50 µs in Europe and 75 µs in America, and the wrong one changes the treble.
- It wins nothing against noise that was in the studio already; that went through both filters.

## Exercises

- **remembers-the-sample** · Keep the last sample in place of the last output, an easy slip in a filter with one memory, then run it and read which property the independent oracle names. A constant hides it.
- **check-lies** · The same slip with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/de-emphasis) and run the request
below, the station's side of a step. The edge leaps to 4 and the step stands at 1. Copy the values into
`samples`, set `boost` to false and run again: the step is back, to the last digit.

```json input
{"samples":[0,1,1,1,0,0],"sample_rate":60000,"tau":50,"boost":true}
```

## What the independent oracle checks

- `one-value-a-sample`: there is one step a sample, in order, and its change is its value less the one before
- `the-two-sides-undo-each-other`: the receiver’s values are the weighted sum of all the samples so far, and that sum over the station’s values is what it was given
- `share-and-corner`: keep is the share of the output before that stays, corner the frequency 1/(2π·tau)

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over any commutative ring in which the two divisors have inverses, that the station's filter and the receiver's undo each other at every sample, that noise added in between comes out filtered beside the unchanged signal, how much of a constant is still missing after any number of samples, and that each reference case has the values stated. Nothing proves how far the difference is from the analogue network, how much noise is won, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Start from the two equations side by side and let learners solve the second for y; no transform is needed.
Then ask where the noise came in, before or after the station's filter, and what follows. The broken
exercise remembers the wrong number; ask why a long constant tone would not show it. Say aloud that the
Lean file proves the pair exact for every signal, and says nothing of how much noise there is.

## Accessibility

The IDE shows the trace as a table, one row per sample with the change and the value, so the approach to a
step reads as changes that shrink by the same factor. `keep` and `corner` are single values a screen reader
announces. The Step slider moves through the samples with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"boost":false,"sample_rate":60000,"samples":[1,1,1,1,0,0,0,0],"tau":50}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.de-emphasis) · [its plate](https://korczis.github.io/algoglyph/#/p/de-emphasis) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/de-emphasis?file=algorithms%2Fde-emphasis%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"boost":false,"sample_rate":60000,"samples":[1,1,1,1,0,0,0,0],"tau":50}' \| just capabilities invoke algoglyph.de-emphasis -` |
| HTTP | `POST /capabilities/algoglyph.de-emphasis/invoke` (`just capabilities http`) |
| MCP | `algoglyph_de-emphasis` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:dd30d87bec151071a042323b8fcead3c7d6df78a887e3fd3f7ee35c439e2b052` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/de-emphasis/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:b836db6b3f8ced12a7a3aa879808e8cfe93461ee37783ed844bdf474ad9cabd2` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
