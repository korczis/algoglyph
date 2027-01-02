---
# Derived by `node scripts/i18n.mjs --write` from algorithms/dynamic-range-compressor (i18n/*.md, algorithm.rhai, contract.json), algorithms/dynamic-range-compressor/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: dynamic-range-compressor
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Dynamic range compressor

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/dynamic-range-compressor?file=algorithms%2Fdynamic-range-compressor%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Loud passages turned down by a rule, quickly when the sound grows and slowly when it fades.

## Motivation

A whisper and a shout can be a thousand times apart in size. A radio in a moving car has room for perhaps
thirty times between the noise of the road and the limit of its loudspeaker. Something has to bring the two
ends together, and do it without being heard.

## How it works

Each sample's level is read in decibels. Up to `threshold` nothing is done; above it, only one decibel in every `ratio` is let through, and the rest is the reduction the level asks for. The reduction in force does not jump there: it keeps a share of where it was and takes the rest of where it should be. The share is `attack` while the reduction has to grow and `release` while it may shrink, each a number from 0 (at once) to just under 1 (slowly); a time of `t` samples is the share `exp(-1 / t)`. The sample is then multiplied by the gain of that reduction. `steps` holds, for every sample, its level, the reduction asked for, the one in force and the value that goes out.

### Step by step

1. Read the sample's level in decibels.
2. Take the part of it above the threshold and find how much of that the ratio does not let through.
3. Move the reduction in force towards that, by the attack's share if it has to grow, else by the release's.
4. Multiply the sample by the gain of the reduction in force.

```math
r = (L - T) \left( 1 - \frac{1}{R} \right), \qquad h_n = k\,h_{n-1} + (1 - k)\,r_n
```

Above the threshold T a level L asks for the reduction r, the part over T less what the ratio R lets
through; below T it asks for none. The reduction in force h keeps the share k of itself, that of the
attack or of the release, and takes the rest from r.

## Assumptions

- samples holds 1 to 4096 numbers within ±1000.
- threshold is from -80 to 20, ratio from 1 to 100, attack and release from 0 to 0.99999.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `attack` | number | `0.5` | from 0, to 0.99999 | the share of the reduction kept from sample to sample while it grows, 0 to 0.99999 |
| `ratio` | number | `4` | from 1, to 100 | decibels in for one decibel out above the threshold, 1 to 100 |
| `release` | number | `0.75` | from 0, to 0.99999 | the share kept while it shrinks, 0 to 0.99999 |
| `samples` | list of numbers | `[0.1, 0.1, 1, -1, … 9 items]` | at most 4096 items | the signal, 1 to 4096 values within ±1000, where 1 is 0 dB |
| `threshold` | number | `-20` | from -80, to 20 | the level above which the sound is turned down, -80 to 20 dB |

## Output

| Field | Type |
|---|---|
| `steps` | list of records (asked, held, level, n, value) |

## Complexity

**O(n) for n samples, in constant memory**

One logarithm, one power and a few products for every sample, and one number remembered. The logarithm and
the power are the dear part, so real devices read both from tables.

## Learning objectives

- Read what goes out for any level off a threshold and a ratio.
- Tell what attack and release each do to the start and the end of a loud passage.
- Turn a time in milliseconds into the share kept from sample to sample.

## Common misconceptions

- A compressor does not make soft sounds louder; it turns loud ones down, and a fixed gain afterwards lifts everything.
- The attack time is not a delay before it acts; it acts at once and has gone 63 % of the way by then.
- A ratio of four does not divide the level by four, only the part of it above the threshold, in decibels.

## Exercises

- **paces-swapped** · Swap attack and release, run it and read which property the independent oracle names. The gain now lets go fast and takes hold slowly.
- **check-lies** · Raise the gain where it should fall, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/dynamic-range-compressor) and run the
request below: two soft samples, four loud ones 20 dB higher, and three soft ones. `asked` jumps to 15 dB
and back; `held` goes 7.5, 11.25, 13.125, 14.0625 and then falls by a quarter at each sample. Set both
shares to 0 and the two columns are the same.

```json input
{"samples":[0.1,0.1,1,-1,1,-1,0.1,-0.1,0.1],"threshold":-20,"ratio":4,"attack":0.5,"release":0.75}
```

## What the independent oracle checks

- `reduction-from-the-past`: the reduction in force is the weighted sum of all that was asked for before
- `gain-of-the-reduction`: every value is its sample, turned down by the reduction in force

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over fractions with levels in decibels: of the curve, that a level up to the threshold is not turned down, that above it a ratio's worth more coming in is one decibel more, and that a louder level is not given a softer one for a ratio of one or more; of the loop over the samples, that the reduction in force moves towards its goal and never past it, is never negative and never above the largest asked for, that on a level that stays its distance from the goal shrinks at every sample by the share chosen at the first, attack or release, so that with shares below one it comes as near to the curve as one likes, and that of two signals the one with the higher levels never has the smaller reduction. If the gain of a reduction lies from 0 to 1, no sample goes out larger than it came in or with the other sign. Every reference case has the reductions stated. A quiet sample after a loud one is still turned down; what is proved of quiet levels is about the curve. Nothing proves the script's logarithm and power, how times relate to shares, or that the Rhai script computes this model.

## Teaching notes

Draw the curve first, as a line that bends at the threshold, and let the class read off what goes out for
ten levels. Only then add time. Ask what is heard when the attack is long, and when the release is short.

## Accessibility

The IDE shows the trace as a table, one row per sample with its level, the reduction asked for, the one in
force and the value, so nothing depends on colour. The Step slider moves through the samples with the arrow
keys.

## Run it

The reference request, as the package runs it:

```json input
{"attack":0.5,"ratio":4,"release":0.75,"samples":[0.1,0.1,1,-1,1,-1,0.1,-0.1,0.1],"threshold":-20}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.dynamic-range-compressor) · [its plate](https://korczis.github.io/algoglyph/#/p/dynamic-range-compressor) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/dynamic-range-compressor?file=algorithms%2Fdynamic-range-compressor%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"attack":0.5,"ratio":4,"release":0.75,"samples":[0.1,0.1,1,-1,1,-1,0.1,-0.1,0.1],"threshold":-20}' \| just capabilities invoke algoglyph.dynamic-range-compressor -` |
| HTTP | `POST /capabilities/algoglyph.dynamic-range-compressor/invoke` (`just capabilities http`) |
| MCP | `algoglyph_dynamic-range-compressor` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:a066f80792ac7e841a61d1d7b298cfcae8e6e2aa79b3078c0d2ddf171e1046e1` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/dynamic-range-compressor/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:4872ee605dfe95b2293f5df1b2f6df50b5d34eb8047d196341e921d2c5ddcf82` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
