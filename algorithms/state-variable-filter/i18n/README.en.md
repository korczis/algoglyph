---
# Derived by `node scripts/i18n.mjs --write` from algorithms/state-variable-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/state-variable-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: state-variable-filter
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# State-variable filter

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/state-variable-filter?file=algorithms%2Fstate-variable-filter%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Low, middle and high pitches of a sound at once, from two integrators in a loop.

## Motivation

A filter that is never touched can be built in many ways. One that is played like an instrument must keep its
footing while everything about it changes. Two integrators in a ring do.

## How it works

The first integrator is driven by what is left of the sample when `low` and `damping` times `band` have been taken off: that rest is `high`. The first integrator gives `band` and drives the second, which gives `low`. Both sum by the rule of the trapezium, half of the step before and half of the step now, so the loop is solved for `high` once a sample. `pulls` says how hard the integrators are driven: the tangent of pi times the wanted frequency over the rate, 1 for a quarter of the rate. One value holds for the whole sound, or there is one for each sample and the filter moves. `damping` is one over the resonance. `steps` holds the three outputs, the frequency as a share of the rate, and the energy the two integrators hold afterwards.

### Step by step

1. Take from the sample what the two integrators already bring; divide, and what is left is high.
2. Half a step of the first integrator with high gives band.
3. Half a step of the second integrator with band gives low.
4. Give both integrators the second half of their step.

```math
h = \frac{x - (g + R)\,s_1 - s_2}{1 + g\,(g + R)}, \qquad b = s_1 + g\,h, \qquad l = s_2 + g\,b
```

High, h, is the sample less what the integrators s₁ and s₂ bring, divided by what the ring gives back at
once; g is the pull and R the damping. Band, b, and low, l, are each an integrator and half a step.

```math
s_1 \leftarrow b + g\,h, \qquad s_2 \leftarrow l + g\,b
```

The second half of the step brings each integrator to its value for the next sample.

## Assumptions

- samples holds 1 to 4096 numbers within ±1e6.
- pulls holds one number from 0 to 1000 or one for each sample, and damping is from 0 to 10.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `damping` | number | `0.5` | from 0, to 10 | one over the resonance, 0 to 10; 1.414 has no peak, 0 rings for ever |
| `pulls` | list of numbers | `[0.5]` | at most 4096 items | tan(pi · frequency / rate), 0 to 1000: one value, or one for each sample |
| `samples` | list of numbers | `[4, 0, 0, 0, … 8 items]` | at most 4096 items | the sound, 1 to 4096 values within ±1e6 |

## Output

| Field | Type |
|---|---|
| `steps` | list of records (band, energy, high, low, n, share) |

## Complexity

**O(n) for n samples, with two numbers of memory**

Six products and one division for each sample, for three filters at once. The tangent is needed only when the
frequency changes.

## Learning objectives

- Name the output each integrator gives and what is left for the third.
- Say what the damping does at the frequency of the filter.
- Explain why the filter may be moved in every sample.

## Common misconceptions

- The three outputs do not simply add up to the sound; the middle one counts by the damping.
- More resonance does not move the frequency; it raises the peak that stands there.
- The pull is not the frequency; it is the tangent of its angle, and it has no bound at half the rate.

## Exercises

- **one-half-forgotten** · Let the first integrator forget half of its step, run it and read which properties the independent oracle names. The rule of the trapezium is gone and the filter is out of tune.
- **check-lies** · Say that the integrators hold nothing, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/state-variable-filter) and run the
request below, a click of 4 at a quarter of the rate. All three outputs start at 1.3333, a third of the click
each. Set `damping` to 0: the energy is 32 after every sample, and the ring never comes to rest.

```json input
{"samples":[4,0,0,0],"pulls":[1],"damping":1}
```

## What the independent oracle checks

- `three-parts-of-the-loop`: low, band and high are what two trapezium sums in a loop give, and the share is the angle of the pull
- `integrator-energy-accounted`: the energy held is that of the two integrators, and it does not grow while the input is silent

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over fractions and for every pull and damping not below zero, that high, the damping times band and low add up to the sample, that the three relations have no other solution, that the loop gives these outputs at every sample of a signal, that the energy in the two integrators changes in a sample by four times the pull times what the input brings less what the damping takes, that it therefore never grows in silence however the pull jumps from sample to sample, that with an input and a damping above zero it grows by at most the pull times the squared sample over the damping, and that every reference case has the outputs stated. Nothing proves which frequencies pass and how strongly, that the pull is the tangent of the frequency, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Hang a weight on a spring. Its place is low, its speed is band, and the force left over is high. Let the class
say what the damping is, and what a stiffer spring does.

## Accessibility

The IDE shows the trace as a table, one row per sample with the three outputs and the energy, and the picture
has a named lane for each, so nothing depends on colour. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"damping":0.5,"pulls":[0.5],"samples":[4,0,0,0,0,0,0,0]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.state-variable-filter) · [its plate](https://korczis.github.io/algoglyph/#/p/state-variable-filter) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/state-variable-filter?file=algorithms%2Fstate-variable-filter%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"damping":0.5,"pulls":[0.5],"samples":[4,0,0,0,0,0,0,0]}' \| just capabilities invoke algoglyph.state-variable-filter -` |
| HTTP | `POST /capabilities/algoglyph.state-variable-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_state-variable-filter` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:909911db1bbd5fb3ba24dbc9fbaad66c93fd289f05caea6d1f0331bc22db1046` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/state-variable-filter/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:5a3230514fc85f6b23548f6c6ebe4c9689dbb66006b5cffaa07bbc6392825e2d` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
