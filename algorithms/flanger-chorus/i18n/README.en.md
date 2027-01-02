---
# Derived by `node scripts/i18n.mjs --write` from algorithms/flanger-chorus (i18n/*.md, algorithm.rhai, contract.json), algorithms/flanger-chorus/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: flanger-chorus
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Flanger and chorus

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/flanger-chorus?file=algorithms%2Fflanger-chorus%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

A sound beside a copy of itself whose delay is never still.

## Motivation

A single voice is thin. Two people singing the same line are never quite together and never quite in tune, and
that is what makes them sound full. One moving delay is enough to make the second singer.

## How it works

What was fed in is kept in a line. For every sample the line is read `late` samples back, a place that moves in a triangle from `delay` to `delay + sweep` and back in every `period`; between two samples the reading is their weighted mean. `mix` of the reading is added to the sample and goes out, and `feedback` of it is added to the sample and fed in. With a delay of a few samples the sound and its copy cancel at evenly spaced pitches that sweep up and down: a flanger. With a delay of some hundredths of a second the ear hears a second voice, a little out of tune because the delay moves: a chorus. `steps` holds, for every sample, the delay, the reading, what is fed in and the value that goes out; `longest` is the longest delay met.

### Step by step

1. Find the delay of this moment on the triangle.
2. Read the line that far back; between two samples take their weighted mean.
3. Feed in the sample and the feedback times the reading.
4. Give out the sample and the mix times the reading.

```math
c_n = (1 - p)\,u_{n-d} + p\,u_{n-d-1}, \qquad u_n = x_n + b\,c_n, \qquad y_n = x_n + m\,c_n
```

The copy c is the weighted mean of two neighbours in the line, d whole samples back and p of a sample
more. The sample plus the feedback b times the copy is fed in, and the sample plus the mix m times the
copy goes out.

## Assumptions

- samples holds 1 to 4096 numbers within ±1e6.
- delay is from 1 to 1024, sweep from 0 to 1024 and period a whole number from 2 to 1000000.
- mix is from -1 to 1 and feedback from -0.95 to 0.95.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `delay` | number | `1` | from 1, to 1024 | the shortest delay in samples, 1 to 1024 |
| `feedback` | number | `0` | from -0.95, to 0.95 | how much of the copy is fed in again, -0.95 to 0.95 |
| `mix` | number | `1` | from -1, to 1 | how much of the copy is added to the sound, -1 to 1 |
| `period` | integer | `8` | from 2, to 1000000 | the samples of one way up and down, 2 to 1000000 |
| `samples` | list of numbers | `[8, 0, 0, 0, … 8 items]` | at most 4096 items | the sound, 1 to 4096 values within ±1e6 |
| `sweep` | number | `2` | from 0, to 1024 | how many samples longer the delay grows, 0 to 1024 |

## Output

| Field | Type |
|---|---|
| `longest` | number |
| `steps` | list of records (copy, fed, late, n, value) |

## Complexity

**O(n) for n samples; the script keeps all it has fed in, and the longest delay would do**

Four products for each sample, whatever the delay: two to read between the samples and one for each gain.
Finding the place on the triangle is not counted. The memory needed grows with the longest delay; the script keeps every sample.

## Learning objectives

- Say from the delay and the pitch of a tone whether the tone is raised or cancelled.
- Read a line between two of its samples.
- Explain why a moving delay changes the pitch.

## Common misconceptions

- The copy is not weaker or duller; the notches come from the sum of two sounds of the same strength.
- A chorus is not another circuit; it is the same one with a longer delay.
- It is not the length of the delay that puts the copy out of tune, but how fast the length changes.

## Exercises

- **whole-samples-only** · Read the line at whole samples only, run it and read which property the independent oracle names. On a real sound the sweep would crackle.
- **check-lies** · Say that the longest delay is nothing, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/flanger-chorus) and run the request
below, two clicks and a delay that grows from one sample to three. The values are 8, 4, 8, 4, 8, 0, 8, 0. The
first click is read twice in halves and once whole; the second, while the delay shrinks again, only once.

```json input
{"samples":[8,0,0,0,8,0,0,0],"delay":1,"sweep":2,"period":8,"mix":1,"feedback":0}
```

## What the independent oracle checks

- `sound-plus-moving-copy`: every value is the sample and the mix of the copy, which is the sum of all rounds through the moving delay
- `delay-on-the-triangle`: the delay follows the triangle, and longest is the longest delay met

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over fractions, that the delay never leaves the stretch from the shortest one to the shortest one plus the sweep, that a reading between two samples is no larger than they are, that for every signal and every sweep the values stay below a bound given by the loudest sample, the feedback and the mix, and that every reference case has the values stated. Nothing proves where the notches stand, what happens to the pitch, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Play one noise from two telephones and move one of them slowly away. Let the class hear the notches glide,
then work out for one tone at which distances it vanishes.

## Accessibility

The IDE shows the trace as a table, one row per sample with the delay, the copy, what is fed in and what goes
out, so nothing depends on colour. The Step slider moves through the samples with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"delay":1,"feedback":0,"mix":1,"period":8,"samples":[8,0,0,0,8,0,0,0],"sweep":2}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.flanger-chorus) · [its plate](https://korczis.github.io/algoglyph/#/p/flanger-chorus) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/flanger-chorus?file=algorithms%2Fflanger-chorus%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"delay":1,"feedback":0,"mix":1,"period":8,"samples":[8,0,0,0,8,0,0,0],"sweep":2}' \| just capabilities invoke algoglyph.flanger-chorus -` |
| HTTP | `POST /capabilities/algoglyph.flanger-chorus/invoke` (`just capabilities http`) |
| MCP | `algoglyph_flanger-chorus` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:ec0f9b66405f3b4923ea7dd39131cdbf78e7ee64c3262c22c81400092809f168` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/flanger-chorus/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:2b59a1dd3271c50bf9563903b7f91d029a3d43e16c796e875167233e580a81a5` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
