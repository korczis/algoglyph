---
# Derived by `node scripts/i18n.mjs --write` from algorithms/allpass-phaser (i18n/*.md, algorithm.rhai, contract.json), algorithms/allpass-phaser/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: allpass-phaser
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Allpass phaser

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/allpass-phaser?file=algorithms%2Fallpass-phaser%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

A sound beside a copy of itself that is bent in phase and never weakened.

## Motivation

To take one pitch out of a sound one can build a filter for it. The phaser does it with a detour: it leaves the
sound whole, turns a copy, and lets the two cancel. The turning is easy to move, so the notch moves too.

## How it works

Each sample passes `stages` allpass stages in a row. A stage keeps one value: `gain` times it is added to what comes in and becomes the new value, and what leaves is the old value less `gain` times the new one. Every pitch keeps its strength and is turned by up to half a turn a stage. `mix` of what leaves the last stage is added to the sample. Where the chain has made half a turn, or one and a half, the two cancel and leave a notch: one for every two stages. The gain moves in a triangle from `low` to `high` and back in every `period`, and the notches sweep with it, unevenly spaced. `steps` holds, for every sample, the gain, what leaves the chain and the value that goes out; `kept` is what every stage holds at the end.

### Step by step

1. Find the gain of this moment on the triangle.
2. In every stage add the gain times the old value to what comes in; that is the new value.
3. Pass on the old value less the gain times the new one.
4. Give out the sample and the mix times what leaves the last stage.

```math
u_n = v_n + g_n u_{n-1}, \qquad w_n = u_{n-1} - g_n u_n
```

In one stage the new value u is what comes in, v, plus the gain of this moment times the old value. What
it passes on, w, is the old value less the gain times the new one.

```math
y_n = x_n + m\,c_n
```

What goes out is the sample plus the mix m times c, which leaves the last stage.

## Assumptions

- samples holds 1 to 4096 numbers within ±1e6.
- stages is a whole number from 1 to 12 and mix from -1 to 1.
- low and high are from -0.95 to 0.95, low not above high, and period a whole number from 2 to 1000000.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `high` | number | `0.5` | from -0.95, to 0.95 | the gain in the middle of a period, from low to 0.95 |
| `low` | number | `0` | from -0.95, to 0.95 | the gain at the start of a period, -0.95 to 0.95 |
| `mix` | number | `1` | from -1, to 1 | how much of the chain is added to the sound, -1 to 1 |
| `period` | integer | `4` | from 2, to 1000000 | the samples of one way up and down, 2 to 1000000 |
| `samples` | list of numbers | `[8, 0, 0, 0, 0, 0]` | at most 4096 items | the sound, 1 to 4096 values within ±1e6 |
| `stages` | integer | `2` | from 1, to 12 | allpass stages in a row, 1 to 12; two make one notch |

## Output

| Field | Type |
|---|---|
| `kept` | list of numbers |
| `steps` | list of records (chain, gain, n, value) |

## Complexity

**O(n · s) for n samples and s stages, in memory for s values**

Two products for each stage and sample. There is no delay line, so the memory is one value a stage and does not
depend on how low the notches reach.

## Learning objectives

- Explain how two sounds of full strength can cancel.
- Say from the number of stages how many notches there are.
- Say which way the notches move when the gain grows.

## Common misconceptions

- The chain alone does nothing to the strength of a tone; only the sum has notches.
- One stage is not one notch; it takes two stages for one.
- The notches are not evenly spaced as in a flanger.

## Exercises

- **bare-delays** · Leave out the second use of the gain, run it and read which property the independent oracle names. The stages now weaken and raise tones, and the notches are no longer deep.
- **check-lies** · Say that the stages hold nothing, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/allpass-phaser) and run the request
below, one click of 8 through two stages while the gain goes from 0 to a half and back. The values are 8,
-1.875, 4.875, 4.6875, 2.25 and 0.234375. Set `high` to 0 and only 8 and, two samples later, another 8 are left.

```json input
{"samples":[8,0,0,0,0,0],"stages":2,"low":0,"high":0.5,"period":4,"mix":1}
```

## What the independent oracle checks

- `sound-plus-turned-copy`: every value is the sample and the mix of what the chain makes of the sound, stage after stage
- `gain-on-the-triangle`: the gain follows the triangle from low to high and back
- `kept-in-every-stage`: kept is what every stage holds after the last sample

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over fractions, that for every sample and any number of stages the energy that came into the chain less the energy that went out is one less the squared gain times what the stages gained, that a chain whose gain stands still therefore loses nothing and makes nothing over any signal, that the whole phaser, its gain moving, is the sample and the mix of what the stages make of the signal one after the other, that the moving gain stays between low and high, and that every reference case has the values stated. Nothing proves that energy is kept while the gain moves, which is not so, where the notches stand, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Draw a tone as an arrow and let the class turn a second arrow by a quarter turn at a time. They see the sum
grow, vanish and grow again. Then ask how many stages it takes to vanish twice.

## Accessibility

The IDE shows the trace as a table, one row per sample with the gain, what leaves the chain and what goes out,
so nothing depends on colour. The Step slider moves through the samples with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"high":0.5,"low":0,"mix":1,"period":4,"samples":[8,0,0,0,0,0],"stages":2}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.allpass-phaser) · [its plate](https://korczis.github.io/algoglyph/#/p/allpass-phaser) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/allpass-phaser?file=algorithms%2Fallpass-phaser%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"high":0.5,"low":0,"mix":1,"period":4,"samples":[8,0,0,0,0,0],"stages":2}' \| just capabilities invoke algoglyph.allpass-phaser -` |
| HTTP | `POST /capabilities/algoglyph.allpass-phaser/invoke` (`just capabilities http`) |
| MCP | `algoglyph_allpass-phaser` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:064d9d4bb61ffa8f907428fe03cc332f819347f84b08be26ad96fa3fcd47be5d` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/allpass-phaser/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:0c5ee91ec8ead0666a0669b6c8d1ae88a0d5ef11b852f5a5b01dbd26e20eadca` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
