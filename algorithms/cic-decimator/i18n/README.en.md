---
# Derived by `node scripts/i18n.mjs --write` from algorithms/cic-decimator (i18n/*.md, algorithm.rhai, contract.json), algorithms/cic-decimator/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: cic-decimator
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# CIC decimation filter

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/cic-decimator?file=algorithms%2Fcic-decimator%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

A sample rate brought down by `down` with additions alone: `stages` running sums, one value kept in every `down`, and `stages` differences over `delay` kept values.

## Motivation

A software radio listens to a band two million samples wide to hear a station that needs fifty thousand.
Everything else has to go before it folds onto the station, and the filter that does it runs at the full
rate. Multiplications there are what a chip can least afford. This filter has none, and it does not even
mind that its registers overflow.

## How it works

A running sum less itself some samples ago is the sum of the samples between. So every stage is a moving sum of `down`·`delay` samples, and the filter is `stages` of them, one after the other; the differences are taken after the values are thrown away, where they need only `delay` registers. The running sums grow without bound and overflow. That does no harm: the registers have `bits` bits and wrap round, every addition is right but for a multiple of 2^`bits`, and where the answer fits a register it is exact. The answer is at most `gain` = (`down`·`delay`)^`stages` times the largest sample, and `needed` is the bits that takes. `wraps` counts the additions that went past the register's end, and `fits` says whether `bits` is at least `needed`. `steps` holds, for every output, the last running sum when it was kept and the value; divide the value by `gain` for the size of the samples.

### Step by step

1. Add the sample to the first running sum, that sum to the second, and so on through all `stages`.
2. After every `down` samples keep the last running sum; forget the others that passed.
3. Take from the kept value the one `delay` kept values before it; do it once for every stage.
4. Let every register wrap round at its end; count it in `wraps`, but do not repair it.
5. Divide by the `gain` if the size of the samples is wanted.

```math
s_n = s_{n-1} + x_n, \qquad y_m = c_m - c_{m-M}
```

A running sum adds every sample to the sum before it. A difference takes from the kept value c the one
kept M places earlier, where M is `delay`.

## Assumptions

- bits is a whole number from 2 to 48, and samples holds 1 to 1024 whole numbers that fit a register of so many bits.
- down is 1 to 64, stages 1 to 6 and delay 1 or 2, all whole, and (down·delay)^stages is at most 2^40 and, times the largest sample, below 2^62.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `bits` | integer | `6` | from 2, to 48 | bits of every register, its sign included |
| `delay` | integer | `1` | from 1, to 2 | kept values a difference reaches back over, M |
| `down` | integer | `4` | from 1, to 64 | how many samples go into one, R |
| `samples` | list of integers | `[1, 1, 1, 1, … 16 items]` | at most 1024 items | the signal, 1 to 1024 whole numbers that fit a register |
| `stages` | integer | `2` | from 1, to 6 | running sums, and as many differences, N |

## Output

| Field | Type |
|---|---|
| `fits` | yes or no |
| `gain` | integer |
| `needed` | integer |
| `steps` | list of records (m, sum, value) |
| `wraps` | integer |

## Complexity

**N additions a sample coming in and N more an output, no multiplication, and N(1 + M) registers whatever the decimation**

Doubling the decimation costs no more additions and no more registers, only one more bit in each for
every stage. The price is paid elsewhere: the band droops and a filter with multiplications must level it,
but that one runs at the low rate, where there is time.

## Learning objectives

- Explain why a running sum less its own past is a moving sum, and why the difference may be taken after decimation.
- Work out the register's width from the decimation, the stages and the samples.
- Find the frequencies the filter removes completely, and say why they are the right ones.

## Common misconceptions

- The running sums overflow all the time, and this is not a fault; only an answer too large for the register is.
- The filter is not flat in its band; it droops, more with every stage.
- A wider register in the differences does not help where the running sums were narrower.

## Exercises

- **difference-too-short** · Take each difference from the value itself, not from the one kept before, by reading the line after the value went in. With a delay of one the output is nothing at all; run it and read which property the independent oracle names.
- **check-lies** · The same mistake with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/cic-decimator) and run the request
below, a constant of one. The last values are 16, the `gain`, although the running `sum` went from 10 to
-28 on the way. Then set `bits` to 5: `fits` turns false, and the same constant comes out as -16.

```json input
{"samples":[1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],"down":4,"stages":2,"delay":1,"bits":6}
```

## What the independent oracle checks

- `one-output-a-block`: there is one step for every full block of samples, in order, and its numbers fit the register
- `values-are-the-weighted-sums`: every value is the sum of the samples under the filter’s weights, exactly where the register is wide enough and else but for a multiple of its size
- `sums-are-the-samples-added-up`: every running sum kept is the samples so far, each as often as the stages count it, but for a multiple of the register’s size
- `gain-and-width`: gain is the sum of the weights, needed the fewest bits that hold gain times the largest sample, and fits compares them
- `wraps-of-the-running-sums`: the wraps are the additions whose exact result does not fit the register, one after the other

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model in whole numbers, that the running sums, the decimation and the differences give the same outputs as that many moving sums kept once in down, that registers which wrap at every addition differ from that answer by a multiple of their size, that the answer is exact where the gain times the largest sample fits a register, that a constant comes out gain times as large once the filter has filled, and that each reference case has the values stated of the moving sums. Nothing proves what the filter passes or stops, or that the Rhai script computes this model.

## Teaching notes

A clock is the picture to use: from ten to two is four hours, although two is less than ten. A
register is such a clock, and a difference read off it is right as long as it is shorter than one turn. Let
learners find the width at which it fails by hand. Say aloud that the Lean file proves this for every
signal and every size of register, which no number of runs could.

## Accessibility

The IDE shows the trace as a table, one row per output with the running sum and the value, so a sum that
changes its sign while the value stays can be read as numbers. `gain`, `needed`, `fits` and `wraps` are
single values a screen reader announces. The Step slider moves through the outputs with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"bits":6,"delay":1,"down":4,"samples":[1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],"stages":2}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.cic-decimator) · [its plate](https://korczis.github.io/algoglyph/#/p/cic-decimator) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/cic-decimator?file=algorithms%2Fcic-decimator%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"bits":6,"delay":1,"down":4,"samples":[1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],"stages":2}' \| just capabilities invoke algoglyph.cic-decimator -` |
| HTTP | `POST /capabilities/algoglyph.cic-decimator/invoke` (`just capabilities http`) |
| MCP | `algoglyph_cic-decimator` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:328093234e708849caa430bab1932edab9bf1b7e5b7813b571f8ffe7700cf300` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/cic-decimator/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:facee0d05a29da6c70ca8638cd63c16253f30904799767c66e475a5a3aed53dc` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
