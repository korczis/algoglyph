---
# Derived by `node scripts/i18n.mjs --write` from algorithms/polyphase-resampler (i18n/*.md, algorithm.rhai, contract.json), algorithms/polyphase-resampler/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: polyphase-resampler
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Polyphase rational resampling

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/polyphase-resampler?file=algorithms%2Fpolyphase-resampler%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

A signal brought from one sample rate to another in the ratio `up`/`down`, by a filter split into `up` phases, so that no zero is ever multiplied.

## Motivation

A radio's converter runs at millions of samples a second, a sound card at 48,000. The step from one to the
other must not let in what lies above half of the new rate, so a filter goes with it, and a filter at a
high rate is dear. The trick of the phases makes it as cheap as a filter at the low rate, with the same
answer.

## How it works

In principle `up` − 1 zeros go after every sample, the filter runs over the lot, and every `down`-th value is kept. All but one in `up` of those products are with a zero, and all but one in `down` of the values are thrown away. Output m lies at place m·`down` of the fast rate: the place divided by `up` is the newest sample it needs, and the remainder is the phase, the coefficient of the `filter` to start at; from there every `up`-th coefficient meets one sample. `filter` is given at the fast rate, and its cut-off must lie below half of the slower of the two rates. `gains` holds the sum of every phase: where all are 1, a constant comes out as it went in. `multiplications` counts the products formed and `stuffed` what the filter over all the zeros would form. `steps` holds, for every output, its newest sample, its phase and its value.

### Step by step

1. Output `m` lies at the place `m · down` of the rate that is `up` times faster.
2. Divide the place by `up`: the quotient is the `newest` sample, the remainder the `phase`.
3. Multiply that sample by the coefficient number `phase`, the sample before it by the one `up` further, and so on back.
4. The sum is the output; move on by `down` places.
5. The `gains` of the phases tell whether a constant stays constant.

```math
n = \left\lfloor \frac{mM}{L} \right\rfloor, \qquad \varphi = mM \bmod L, \qquad y_m = \sum_j h_{\varphi + jL}\,x_{n-j}
```

With L for `up` and M for `down`, the place of the output m gives the newest sample n as a quotient and
the phase φ as a remainder. The output adds up every L-th coefficient from φ on, times the samples from
n back.

## Assumptions

- samples holds 1 to 512 numbers and filter 1 to 1024 numbers, all within ±1e6.
- up and down are whole numbers from 1 to 64, and at most 4096 values come out.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `down` | integer | `2` | from 1, to 64 | how many times it goes down after that, M |
| `filter` | list of numbers | `[1, 2, 3, 2, 1]` | at most 1024 items | the low-pass filter at the fast rate, 1 to 1024 coefficients that add up to about up |
| `samples` | list of numbers | `[0, 3, 6, 3, … 8 items]` | at most 512 items | the signal, 1 to 512 values within ±1e6 |
| `up` | integer | `3` | from 1, to 64 | how many times the rate goes up, L |

## Output

| Field | Type |
|---|---|
| `gains` | list of numbers |
| `multiplications` | integer |
| `steps` | list of records (m, newest, phase, value) |
| `stuffed` | integer |

## Complexity

**O(K/L) multiplications an output for a filter of K coefficients and a rate going up by L, whatever it goes down by**

An output costs the filter's length divided by `up`, not multiplied by anything. A longer filter is needed
when the ratio is large, because it is counted in samples of the slower rate; so a receiver that comes
down from millions of samples does it in stages, the cheapest first, and leaves the odd ratio for last.

## Learning objectives

- Find the newest sample and the phase of any output from its number and the ratio alone.
- Explain where the copies of a tone come from and why the filter must cut at half of the slower rate.
- Count the multiplications an output costs, with the zeros and without.

## Common misconceptions

- The polyphase form is no approximation; it leaves out only products with a zero.
- A larger L does not cost more an output; each phase is as short as the filter is long in samples of the slower rate.
- Leaving samples out without a filter does not merely lose detail; tones above half of the new rate come back as false ones.

## Exercises

- **always-the-first-phase** · Start every output at the first coefficient, as if all phases were alike, then run it and read which property the independent oracle names. A signal that hardly changes hides the mistake.
- **check-lies** · The same mistake with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/polyphase-resampler) and run the
request below. Read `phase` down the table: 0, 2, 1 and again, for every output moves two places on in
threes. All three `gains` are 3, so this filter makes a constant three times as large; divide its
coefficients by 3 and the outputs keep the size of the samples.

```json input
{"samples":[0,3,6,3,0,-3,-6,-3],"up":3,"down":2,"filter":[1,2,3,2,1]}
```

## What the independent oracle checks

- `places-in-the-fast-rate`: there is one step an output, in order, and its newest sample and phase make up the place m·down of the fast rate
- `values-are-the-whole-convolution`: every value is that of the whole filter over the signal with its zeros written
- `gains-of-the-phases`: each gain is the sum of its phase of the filter
- `only-real-samples-multiplied`: the multiplications are the products that meet a sample and not a zero, and stuffed is every coefficient at every place

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over any commutative ring, that at every place of the fast rate the sum over one phase of the filter equals the whole convolution with the zero-stuffed signal, so every output is that convolution at its place, that a constant passes unchanged wherever a phase adds up to one, and that each reference case has the values stated of the zero-stuffed convolution. Nothing proves what a filter removes, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Have learners write the zeros out on paper once, for up three and down two, and cross out every product
with a zero and every output that is thrown away. What is left is the algorithm. The broken exercise
starts each output at the first coefficient; ask why a slow signal hides it. Say aloud that the Lean file
proves the structure for every filter, good or bad, and says nothing about which filter is good.

## Accessibility

The IDE shows the trace as a table, one row per output with its newest sample, its phase and its value, so
the order of the phases reads as numbers. `multiplications` and `stuffed` are single values a screen reader
announces. The Step slider moves through the outputs with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"down":2,"filter":[1,2,3,2,1],"samples":[0,3,6,3,0,-3,-6,-3],"up":3}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.polyphase-resampler) · [its plate](https://korczis.github.io/algoglyph/#/p/polyphase-resampler) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/polyphase-resampler?file=algorithms%2Fpolyphase-resampler%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"down":2,"filter":[1,2,3,2,1],"samples":[0,3,6,3,0,-3,-6,-3],"up":3}' \| just capabilities invoke algoglyph.polyphase-resampler -` |
| HTTP | `POST /capabilities/algoglyph.polyphase-resampler/invoke` (`just capabilities http`) |
| MCP | `algoglyph_polyphase-resampler` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:2bcb3e52a30e86de5a16abb6962bb137e6d03a592ce069dc3a153dca86aac68a` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/polyphase-resampler/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:3c96cc5b5d95e7a8d36ef9b9cce2a0dc9656055aaf9eee0a76684a5823cf7a45` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
