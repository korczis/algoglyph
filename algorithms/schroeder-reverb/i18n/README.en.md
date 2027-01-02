---
# Derived by `node scripts/i18n.mjs --write` from algorithms/schroeder-reverb (i18n/*.md, algorithm.rhai, contract.json), algorithms/schroeder-reverb/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: schroeder-reverb
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Schroeder reverberator

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/schroeder-reverb?file=algorithms%2Fschroeder-reverb%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

A hall made of delay lines: combs side by side make the tail, allpass filters in a row fill it in.

## Motivation

Nobody hears a room without its echoes, and nobody wants to compute every one of them. The question is how few
parts are enough for the ear to believe in a hall. Schroeder's answer is six short lines.

## How it works

Each comb adds to the sample its own value of `delay` samples ago, times a gain. The gain is `decay` to the power of the delay, so that all combs lose the same share in every sample and die away together, however long they are. `ring` is the mean of the combs. It goes through the allpass filters one after another: each turns every echo into a row of echoes with the same energy. `value` is what comes out in the end, the hall, to be mixed with the dry sound to taste. `gains` holds the gain of every comb, `tail` the number of samples after which the echoes have a thousandth of their strength, 60 dB less.

### Step by step

1. Give the sample to every comb: each adds its own value of one delay ago, times its gain.
2. Take the mean of the combs.
3. Send it through the allpass filters, one after another.

```math
c_n = x_n + g\,c_{n-D}, \qquad r_n = \frac{1}{K} \sum_{k=1}^{K} c_n^{(k)}
```

A comb adds to the sample its own value of D samples ago times its gain g. What goes on to the allpass
filters, r, is the mean of the K combs.

## Assumptions

- samples holds 1 to 4096 numbers within ±1e6.
- combs holds 1 to 8 and allpasses up to 4 whole numbers from 1 to 2048.
- decay is from 0 to 0.99999 and gain from -0.99 to 0.99.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `allpasses` | list of integers | `[1]` | at most 4 items | the delays of the allpass filters, none to 4 whole numbers from 1 to 2048 |
| `combs` | list of integers | `[3, 4]` | at most 8 items | the delays of the combs in samples, 1 to 8 whole numbers from 1 to 2048 |
| `decay` | number | `0.8` | from 0, to 0.99999 | what is left of an echo after one sample, 0 to 0.99999 |
| `gain` | number | `0.5` | from -0.99, to 0.99 | the gain of the allpass filters, -0.99 to 0.99 |
| `samples` | list of numbers | `[16, 0, 0, 0, … 10 items]` | at most 4096 items | the dry sound, 1 to 4096 values within ±1e6 |

## Output

| Field | Type |
|---|---|
| `gains` | list of numbers |
| `steps` | list of records (n, ring, value) |
| `tail` | number |

## Complexity

**O(n · (c + a)) for n samples, c combs and a allpass filters**

One product for each comb and two for each allpass filter, for every sample. The length of the hall costs
nothing: three seconds take the same work as a third of a second. Only the lines need memory.

## Learning objectives

- Say what the combs do for the hall and what the allpass filters do.
- Work out the gain of a comb from its delay and the time the hall should ring.
- Explain why the delays should have no common divisor.

## Common misconceptions

- The combs do not get the same gain; the longer one gets the smaller, so that all die away together.
- The allpass filters do not make the hall ring longer to speak of; they make it denser.
- A longer time is not a larger hall; the size is in the delays.

## Exercises

- **one-gain-for-all** · Give every comb the gain of the first, run it and read which properties the independent oracle names. The longer comb now rings on after the shorter one has gone.
- **check-lies** · Say that the hall rings for no time at all, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/schroeder-reverb) and run the request
below, a click of 16 in two combs of three and four samples. The echoes stand at 3, 4, 6, 8, 9 and 12, and
each has the height that its moment asks for. At 12 both combs sound at once. Now put a 1 into `allpasses`
and set `gain` to 0.5: no moment is empty any more.

```json input
{"samples":[16,0,0,0,0,0,0,0,0,0,0,0,0],"combs":[3,4],"allpasses":[],"decay":0.5,"gain":0}
```

## What the independent oracle checks

- `hall-of-added-echoes`: every value is the sum of what the samples before it have left in the combs and the allpass filters
- `combs-die-together`: every comb has the decay to the power of its delay for a gain, and the tail ends at a thousandth
- `allpasses-add-no-energy`: no more energy comes out of the allpass filters than went in

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over fractions, that a comb whose gain is the decay to the power of its delay turns a click into echoes that lie on the one curve of the powers of the decay, that for combs side by side the echoes of a moment add up to that power times the number of combs whose delay divides the moment, that one allpass filter gives out the energy that came in less what its line holds, that a chain of them never gives out more energy than it was given, and that every reference case has the values stated. Nothing proves that the echoes are dense enough, how long the tail is in seconds, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Hand every group a comb: one claps every third beat, one every fourth, always more softly. Let the class say
when two of them clap together, and then what would happen with three and six.

## Accessibility

The IDE shows the trace as a table, one row per sample with the mean of the combs and the value, so nothing
depends on colour. The Step slider moves through the samples with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"allpasses":[1],"combs":[3,4],"decay":0.8,"gain":0.5,"samples":[16,0,0,0,0,0,0,0,0,0]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.schroeder-reverb) · [its plate](https://korczis.github.io/algoglyph/#/p/schroeder-reverb) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/schroeder-reverb?file=algorithms%2Fschroeder-reverb%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"allpasses":[1],"combs":[3,4],"decay":0.8,"gain":0.5,"samples":[16,0,0,0,0,0,0,0,0,0]}' \| just capabilities invoke algoglyph.schroeder-reverb -` |
| HTTP | `POST /capabilities/algoglyph.schroeder-reverb/invoke` (`just capabilities http`) |
| MCP | `algoglyph_schroeder-reverb` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:38756314af72b33ae851eb318578f0fe289d4e6457d544b037ec823c74b7f1da` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/schroeder-reverb/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:3c520080351b4099e6b3cd82274a68cc74128c2d4c077d6d1a8134f22e2fef2c` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
