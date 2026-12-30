---
# Derived by `node scripts/i18n.mjs --write` from algorithms/digital-pll (i18n/*.md, algorithm.rhai, contract.json), algorithms/digital-pll/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: digital-pll
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Digital phase-locked loop

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/digital-pll?file=algorithms%2Fdigital-pll%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

An oscillator that locks itself to a tone: it compares its own phase with every sample's, turns by a part of the difference, and changes its frequency by a smaller part.

## Motivation

A stereo station hides a quiet tone at 19 kHz among everything else it sends. The receiver must know that
tone's phase at every moment, because the difference between left and right rides on twice its frequency
and can be read only by a carrier in step with it. Filtering the tone out is not enough: noise would shake
it. A loop that keeps its own oscillator in step averages the noise away and goes on through a short gap.

## How it works

The sample (`i`, `q`) is turned back by the oscillator's phase, and the angle left is the error, in turns from −1/2 to 1/2. The oscillator then moves on by its frequency plus `kp` times the error, and the frequency itself grows by `ki` times the error. The first correction removes a phase error, the second a frequency error: a tone of steady frequency ends with no error at all. The loop is stable for `ki` above 0, `kp` below 2 and 2·`kp` + `ki` below 4; `damping` = `kp`/(2·√`ki`) says whether it swings on its way there: it does below 1 − √`ki`/2. `frequency` is what it has found, in Hz, and `settled` how many of the last samples had an error within a hundredth of a turn. `steps` holds phase, error and frequency at every sample, before its correction. A sample of no length has no angle and corrects nothing.

### Step by step

1. Turn the sample back by the oscillator's phase; the angle left is the `error`, in turns.
2. Let the frequency take the part `ki` of it.
3. Move the phase on by the frequency and turn it by the part `kp` of the error.
4. Keep the phase within half a turn of zero.
5. After the last sample read off the `frequency` found and how many samples the loop has been `settled`.

```math
f_n = f_{n-1} + k_i e_n, \qquad \varphi_{n+1} = \varphi_n + f_n + k_p e_n
```

The frequency f takes the part `ki` of the error e. The phase φ then moves on by the new frequency and
by the part `kp` of the same error.

## Assumptions

- i and q are equally long and hold 1 to 512 numbers within ±1e6.
- kp is above 0 and below 2, ki is above 0, and 2·kp + ki is below 4.
- sample_rate is a number from 1 to 1e9, and start lies within half of it either way.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `i` | list of numbers | `[0, -0.8, -0.96, -0.352, … 10 items]` | at most 512 items | the in-phase part of every sample, 1 to 512 values within ±1e6 |
| `ki` | number | `0.25` | from 0.000001, to 3.999 | how much of the error the frequency takes |
| `kp` | number | `0.7` | from 0.001, to 1.999 | how much of the error the phase takes at once |
| `q` | list of numbers | `[1, 0.6, -0.28, -0.936, … 10 items]` | at most 512 items | the quadrature part, one value for every in-phase one |
| `sample_rate` | number | `8000` | from 1, to 1000000000 | samples a second |
| `start` | number | `0` | from -500000000, to 500000000 | the oscillator's frequency at the start, in Hz, within half the sample rate |

## Output

| Field | Type |
|---|---|
| `damping` | number |
| `frequency` | number |
| `settled` | integer |
| `steps` | list of records (error, frequency, n, phase) |

## Complexity

**O(1) a sample, one sine and cosine, one arctangent and a few multiplications, and two numbers kept between samples**

A sample costs a sine, a cosine and an arctangent, which a receiver takes from a table or a short
series, and two numbers are kept. What is dear is not the arithmetic but the rate: the loop cannot be
split into blocks that run side by side, since each sample is turned by what the one before it found.

## Learning objectives

- Explain why a loop with one correction trails a tone of another frequency, and one with two does not.
- Choose the loop's own frequency between a fast catch and a calm phase.
- Read from the damping whether the loop overshoots.

## Common misconceptions

- A steady difference of frequency leaves no phase error in this loop; the second gain adds the error up until none is left.
- A larger gain is not a better loop; it catches faster and passes more of the noise into the phase.
- The error does not simply shrink from far away; it wraps round the circle, and the loop slips whole turns first.

## Exercises

- **one-gain-only** · Take the frequency correction out, as if turning the phase after the tone were enough, then run it and read which property the independent oracle names. The error settles at a constant and never reaches zero.
- **check-lies** · The same loop of one gain with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/digital-pll) and run the request
below, a quarter of a turn a sample with both gains at 1. The first `error` is a quarter of a turn, the
last ones are zero. Then set `ki` to 0.1 and watch how much longer the error takes to go.

```json input
{"i":[1,0,-1,0,1,0,-1,0],"q":[0,1,0,-1,0,1,0,-1],"sample_rate":8000,"kp":1,"ki":1,"start":0}
```

## What the independent oracle checks

- `errors-are-the-angle-left`: there is one step a sample, in order, and its error is the sample's angle less the oscillator's phase, the short way round
- `phases-follow-the-gains`: phase and frequency at every sample are those of a loop run on the host's angles alone
- `frequency-is-the-sum-of-errors`: the frequency found is the start plus ki times every error added up
- `damping-and-settling`: the damping is kp over twice the root of ki, and settled counts the last samples whose error is within a hundredth of a turn

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model in exact fractions, where a sample is known by the angle it stands at: that whatever the samples, the phase stays within half a turn, every error too, and the frequency is the start plus the second gain times the errors added up; that samples of no length leave the frequency alone; that the count of settled samples is the length of the last run of errors within a hundredth of a turn; that with every pair of gains the script accepts, the recursion without wraps brings the error of a steady tone to zero and the frequency to the tone's, from any beginning, the squared error falling at least by a fixed share a sample; that the loop with its wraps does the same from any beginning whose first two errors are small enough, with the bound stated; that the only state at rest is no error at the tone's own frequency; that both gains at 1 remove any error in two samples; and that each reference case has the last error stated, exactly, and the frequency held at that sample before its correction. Nothing proves that the loop catches a tone from farther away, that the script's sine, cosine and arctangent give the angle, or anything about noise or rounding, or that the Rhai script computes this model.

## Teaching notes

Compare the loop to walking beside a friend: matching the place is the first correction, matching the
pace the second. Ask what happens to somebody who only ever corrects the place; the broken exercise is
that walker, always the same distance behind. Then let learners look for the farthest tone the loop still
catches. Say aloud that the Lean file proves how the loop behaves near lock, not that it gets there.

## Accessibility

The IDE shows the trace as a table, one row per sample with the phase, the error and the frequency, so
the approach reads as numbers that shrink. `frequency`, `damping` and `settled` are single values a screen
reader announces. The Step slider moves through the samples with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"i":[0,-0.8,-0.96,-0.352,0.5376,0.99712,0.658944,-0.2063872,-0.90660864,-0.881543168],"ki":0.25,"kp":0.7,"q":[1,0.6,-0.28,-0.936,-0.8432,-0.07584,0.752192,0.9784704,0.42197248,-0.472103424],"sample_rate":8000,"start":0}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.digital-pll) · [its plate](https://korczis.github.io/algoglyph/#/p/digital-pll) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/digital-pll?file=algorithms%2Fdigital-pll%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"i":[0,-0.8,-0.96,-0.352,0.5376,0.99712,0.658944,-0.2063872,-0.90660864,-0.881543168],"ki":0.25,"kp":0.7,"q":[1,0.6,-0.28,-0.936,-0.8432,-0.07584,0.752192,0.9784704,0.42197248,-0.472103424],"sample_rate":8000,"start":0}' \| just capabilities invoke algoglyph.digital-pll -` |
| HTTP | `POST /capabilities/algoglyph.digital-pll/invoke` (`just capabilities http`) |
| MCP | `algoglyph_digital-pll` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:92da86aa45b5fc47ee52daa50b743e15f5e2d7b9ec495ba374bddcdbad80e623` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/digital-pll/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:20a0a04fd971ba72c1e33065d5a802d589bdb87cfcd6a32f186abb2466954899` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
