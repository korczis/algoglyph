---
# Derived by `node scripts/i18n.mjs --write` from algorithms/allpass-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/allpass-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: allpass-filter
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Allpass filter

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/allpass-filter?file=algorithms%2Fallpass-filter%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Every frequency passes as loud as it came, but not at the same time.

## Motivation

Most filters are judged by what they take away. This one takes away nothing. It is of use where the time at
which things arrive matters: to thicken an echo, to line up two loudspeakers, to undo the smear of a cable.

## How it works

A line of `delay` samples holds what was fed in. For every sample its end is taken; the sample and `gain` times that end are fed in at the front, and what goes out is the end less `gain` times what was just fed. The two uses of `gain` undo each other in every frequency's strength and leave only a shift in time that depends on the frequency. A click comes out as a row of clicks that die away, with all the energy of the one. `steps` holds, for every sample, the end of the line, what is fed in and the value that goes out; `held` is the energy still under way in the line, the part that has come in and not yet gone out.

### Step by step

1. Take what stands at the end of the line.
2. Feed in the sample and the gain times that end.
3. Give out the end less the gain times what was just fed in.

```math
u_n = x_n + g\,u_{n-D}, \qquad y_n = u_{n-D} - g\,u_n
```

What is fed in, u, is the sample plus the gain times the end of the line, which was fed in D samples
ago. What goes out, y, is that end less the gain times u.

## Assumptions

- samples holds 1 to 4096 numbers within ±1e6.
- gain is from -0.999 to 0.999 and delay a whole number from 1 to 1024.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `delay` | integer | `2` | from 1, to 1024 | the length of the line in samples, 1 to 1024 |
| `gain` | number | `0.5` | from -0.999, to 0.999 | how much of the line's end is fed back, -0.999 to 0.999; 0 is a plain delay |
| `samples` | list of numbers | `[16, 0, 0, 0, … 8 items]` | at most 4096 items | the signal, 1 to 4096 values within ±1e6 |

## Output

| Field | Type |
|---|---|
| `held` | number |
| `steps` | list of records (end, fed, n, value) |

## Complexity

**O(n) for n samples, in memory for one line of delay**

Two products and two sums for each sample, whatever the length of the line. Only the memory grows with the
delay.

## Learning objectives

- Explain how a filter can change a sound without changing the strength of any frequency.
- Write down what one click becomes.
- Read off the gain and the delay which frequencies come latest.

## Common misconceptions

- It is not a filter that does nothing; clicks are smeared and the ear hears that.
- The delay of the line is not the delay of the sound; at some frequencies it is several times longer, at others shorter.
- Mixed with the sound it came from it does change strengths; the notches of a phaser come from that sum.

## Exercises

- **one-gain-only** · Leave out the second use of the gain, run it and read which property the independent oracle names. What is left is a comb, and it makes energy.
- **check-lies** · Say that nothing is held in the line, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/allpass-filter) and run the request
below, one click of 16 through a line of two samples with a gain of a half. The values are -8, 0, 12, 0, 6, 0,
3, 0. Their squares add up to 253 of the 256 that came in, and `held` says where the other 3 are.

```json input
{"samples":[16,0,0,0,0,0,0,0],"gain":0.5,"delay":2}
```

## What the independent oracle checks

- `sum-of-the-clicks`: every value is the sum of the known answers to the samples before it
- `no-energy-lost`: the energy that came in is the energy that went out and the energy held

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over fractions, that for every signal, gain and length of the line the energy that came in and that of the line at the start are the energy that went out and that of the line at the end, the line's counted one less the squared gain times, that the loop itself, from an empty line, obeys the recursion between input and output at every sample, that a click comes out at once and then once in every length of the line with the sizes stated, that silence weakens the line by the gain in every length, and that every reference case has the values stated. Nothing proves the strength or the delay of a single frequency, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Let the class square the values of the click by hand and add up. The sum creeps towards 256 and never passes
it. Then ask what is missing after each step, and compare with what is in the line.

## Accessibility

The IDE shows the trace as a table, one row per sample with what leaves the line, what is fed in and what goes
out, so nothing depends on colour. The Step slider moves through the samples with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"delay":2,"gain":0.5,"samples":[16,0,0,0,0,0,0,0]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.allpass-filter) · [its plate](https://korczis.github.io/algoglyph/#/p/allpass-filter) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/allpass-filter?file=algorithms%2Fallpass-filter%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"delay":2,"gain":0.5,"samples":[16,0,0,0,0,0,0,0]}' \| just capabilities invoke algoglyph.allpass-filter -` |
| HTTP | `POST /capabilities/algoglyph.allpass-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_allpass-filter` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:7115b18ac5d8fa7e10d2e5ee105716eb2cdb08524836a1d461199dbe5f962f57` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/allpass-filter/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:c382e64eb30a79590c5b6e3a5c36dc4722f2cf1c55dcec99697df24a3aa6e621` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
