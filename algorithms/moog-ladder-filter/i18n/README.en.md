---
# Derived by `node scripts/i18n.mjs --write` from algorithms/moog-ladder-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/moog-ladder-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: moog-ladder-filter
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Moog ladder filter

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/moog-ladder-filter?file=algorithms%2Fmoog-ladder-filter%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

The low-pass filter of the Moog synthesizer: four equal stages in a row, with what leaves the last taken off what enters the first.

## Motivation

A sawtooth straight from the oscillator is harsh and always the same. Send it through a filter that closes while
the note dies away, with a peak that rides on the closing edge, and it becomes the bass of countless records.

## How it works

Each stage lets its output follow its input, the faster the higher the cut-off. One after another they take 24 decibels an octave off what lies above it. At the cut-off each stage turns a tone by an eighth of a circle, so after four it stands on its head, and taking it off the input adds it: `resonance` says how much is fed back. At 4 a tone at the cut-off keeps itself alive. The stages sum by the rule of the trapezium, and the loop is solved for what enters the ladder, `fed`, once a sample, with no delay put into it. `cutoffs` holds one value for the whole sound or one for each sample. `steps` holds the `pull`, which is the tangent of pi times the cut-off over the rate, then `fed`, and what leaves each stage; the last is `value`.

### Step by step

1. Turn the cut-off into the `pull`, and that into the share of its input a stage passes on at once.
2. Ask what the ladder would give in this sample if nothing entered it.
3. With that, solve the loop for what does enter: `fed`.
4. Walk down the four stages, each giving its share of the input and of what it holds.
5. Give every stage the second half of its step.

```math
g = \tan \frac{\pi f_c}{f_s}
```

The pull g is the tangent of the angle of the cut-off, pi times the cut-off over the sample rate.

## Assumptions

- samples holds 1 to 4096 numbers within ±1e6.
- sample_rate is from 1 to 1e7, and cutoffs holds one number from 0.001 to 0.499 of it or one for each sample.
- resonance is a number from 0 to 4.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `cutoffs` | list of numbers | `[6000]` | at most 4096 items | the cut-off, from 0.001 to 0.499 of the sample rate: one value, or one for each sample |
| `resonance` | number | `2` | from 0, to 4 | how much of the output is taken off the input, 0 to 4; at 4 the filter sings by itself |
| `sample_rate` | number | `48000` | from 1, to 10000000 | samples a second, 1 to 1e7 |
| `samples` | list of numbers | `[1, 1, 1, 1, … 8 items]` | at most 4096 items | the sound, 1 to 4096 values within ±1e6 |

## Output

| Field | Type |
|---|---|
| `steps` | list of records (fed, first, n, pull, second, third, value) |

## Complexity

**O(n) for n samples, with four numbers of memory**

Ten products a sample, whatever the resonance. A new cut-off costs a tangent and two divisions besides, which is
why instruments often move it only every few samples.

## Learning objectives

- Explain why taking the output off the input makes a peak near the cut-off and nowhere else.
- Say why the whole loop has to be solved at once, and what a delay in it would do.
- Read from the resonance how strong the peak is and how much of the bass is lost.

## Common misconceptions

- The cut-off is not where the power is halved; without resonance the four stages together have lost twelve decibels there.
- Resonance does not only add a peak; it takes the bass down as well, to a fifth when the filter sings.
- Four stages in a row do not ring by themselves, however steep they are; only the way back makes them.

## Exercises

- **delay-in-the-loop** · Feed back what left the ladder a sample ago, as the first digital copies did, run it and read which properties the independent oracle names. The filter is out of tune, the more so the higher the cut-off.
- **check-lies** · Give out what left the third stage as if it were the fourth, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/moog-ladder-filter) and run the request
below, a click into a ladder with a resonance of 4. After the first few samples the `value` repeats itself, turned over, every
four samples, and never gets smaller. Set `resonance` to 3 and it dies away.

```json input
{"samples":[8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"sample_rate":48000,"cutoffs":[6000],"resonance":4}
```

## What the independent oracle checks

- `pull-is-the-tangent`: there is a step for every sample, and its pull is the tangent of pi times the cut-off over the rate
- `loop-without-a-delay`: what enters the ladder and what leaves its last stage are those of the five equations solved together
- `stages-one-after-another`: what leaves the first three stages is what the five equations solved together give

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model of the whole run over fractions, which goes through the loop body statement by statement, and for every pull and resonance not below zero, that what enters the ladder is the sample less the resonance times what leaves it in the same instant; that each stage moves by the pull times how far its input is ahead of it, half of it before and half now, also when the pull changes from one sample to the next; that the outputs of the run are the only ones that satisfy these equations; that a weighed sum of sounds gives that sum of answers; that a constant once settled leaves every stage as itself over one and the resonance; that with nothing coming in a steady tone goes on neither louder nor softer just when the squared size of (1 + iw)⁴ + r is zero, which is only at the cut-off and only for a resonance of four; and that every reference case has the outputs stated. Nothing proves that the gain is one over the root of that size, that a click dies away below four, that the pull is the tangent of the cut-off, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Let four pupils stand in a row, each copying the arm of the one before with a little delay, and let the first
do the opposite of the last. At one pace the row begins to wave by itself. The first broken exercise puts a delay
into the wire; ask in which direction the peak moves.

## Accessibility

The IDE shows the trace as a table, one row per sample with what entered and what left each stage, and the picture
has a named lane for each, so nothing depends on colour. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"cutoffs":[6000],"resonance":2,"sample_rate":48000,"samples":[1,1,1,1,0,0,0,0]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.moog-ladder-filter) · [its plate](https://korczis.github.io/algoglyph/#/p/moog-ladder-filter) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/moog-ladder-filter?file=algorithms%2Fmoog-ladder-filter%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"cutoffs":[6000],"resonance":2,"sample_rate":48000,"samples":[1,1,1,1,0,0,0,0]}' \| just capabilities invoke algoglyph.moog-ladder-filter -` |
| HTTP | `POST /capabilities/algoglyph.moog-ladder-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_moog-ladder-filter` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 3, `sha256:f2062017126afc90bd3b925da1a62e164d4cc349729011169377ecd022f7e994` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/moog-ladder-filter/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:18fa0222222840ea1c60ed2df20c19f4b46a5dddba48bb24c8d3c170d28574a4` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
