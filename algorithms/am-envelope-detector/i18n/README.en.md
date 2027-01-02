---
# Derived by `node scripts/i18n.mjs --write` from algorithms/am-envelope-detector (i18n/*.md, algorithm.rhai, contract.json), algorithms/am-envelope-detector/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: am-envelope-detector
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# AM envelope detection

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/am-envelope-detector?file=algorithms%2Fam-envelope-detector%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

The sound of an amplitude-modulated station from its IQ samples: the length of every sample is the envelope, its running average is the carrier, and what is left, divided by the carrier, is the message.

## Motivation

Aircraft still talk to the tower in AM, and one reason is that it is so easy to receive: the message is
the strength of the carrier and nothing else. A receiver need not know the carrier's phase, and may be
tuned beside it by more than an aircraft's Doppler shift. It takes the length of each sample, and the
voice is there.

## How it works

The envelope is √(i² + q²). It does not change when the sample turns, so the receiver may be tuned a little beside the carrier and need not know its phase. The carrier follows the envelope by 1/`average` of the difference at every sample, starting at the first envelope above zero. `audio` is (envelope − carrier)/carrier: a station twice as strong sounds the same, because the carrier is its own volume control. `depth` = (`peak` − `valley`)/(`peak` + `valley`) reads how deeply the station is modulated, as long as it is not over-modulated: past a depth of 1 the envelope folds back at zero and the message is lost, not only distorted. `steps` holds the envelope, the carrier and the audio of every sample.

### Step by step

1. Take the length of the sample, the `envelope`.
2. If there is no carrier yet, start it at this envelope.
3. Move the carrier towards the envelope by `1/average` of the difference.
4. The sound, `audio`, is the difference left as a share of the carrier, or nothing where there is no carrier.
5. At the end read the `depth` off the largest and the smallest envelope.

```math
e_n = \sqrt{i_n^2 + q_n^2}, \qquad c_n = c_{n-1} + \frac{e_n - c_{n-1}}{N}, \qquad a_n = \frac{e_n - c_n}{c_n}
```

The envelope e is the length of the sample. The carrier c moves towards it by one part in N of the
difference, where N is `average`. The sound a is how far the envelope stands above the carrier, as a
share of the carrier.

## Assumptions

- i and q are equally long and hold 1 to 512 numbers within ±1e6.
- average is a whole number from 1 to 4096.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `average` | integer | `4` | from 1, to 4096 | over how many samples the carrier is averaged; 1 follows every sample and leaves no sound |
| `i` | list of numbers | `[4, 6, 8, 6, … 9 items]` | at most 512 items | the in-phase part of every sample, 1 to 512 values within ±1e6 |
| `q` | list of numbers | `[3, 8, 15, 8, … 9 items]` | at most 512 items | the quadrature part, one value for every in-phase one |

## Output

| Field | Type |
|---|---|
| `carrier` | number |
| `depth` | number |
| `peak` | number |
| `steps` | list of records (audio, carrier, envelope, n) |
| `valley` | number |

## Complexity

**O(1) a sample, four multiplications, a square root and at most one division, and one number kept between samples**

Four multiplications, a square root and one division a sample cost nothing beside the filter that cut
the channel out of the band. Only one number, the carrier, is kept from sample to sample, so a
receiver can follow many channels at once.

## Learning objectives

- Read the message off the length of an IQ sample, whatever its angle.
- Explain why dividing by the carrier makes a weak and a strong station equally loud.
- Predict when the envelope stops being the message, from the depth of the modulation.

## Common misconceptions

- The receiver need not be tuned exactly; a tuning error turns the samples and leaves their lengths as they are.
- The in-phase part alone is not the envelope; its size also swings with the angle, so a tuning error becomes a whistle.
- Over-modulation is not loudness that can be turned down later; the envelope has folded at zero and the message cannot be read back from it.

## Exercises

- **in-phase-only** · Take the size of the in-phase part for the envelope, as if a rectifier on one wire were enough, then run it and read which property the independent oracle names. It would be right only for a sample with no quadrature part.
- **check-lies** · The same one-wire detector with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/am-envelope-detector) and run the
request below. Read `envelope` and `carrier` side by side: the envelope swings from 17 down to 1, the
carrier goes after it slowly. Then multiply every value of `i` and `q` by ten: the envelopes and the
carriers grow tenfold and `audio` stays as it was.

```json input
{"i":[4,6,8,6,4,2,0,2,4],"q":[3,8,15,8,3,0,1,0,3],"average":4}
```

## What the independent oracle checks

- `envelopes-are-lengths`: there is one step a sample, in order, and its envelope is the length of the sample
- `carriers-are-the-running-average`: each carrier is the average of the envelopes so far, every later one weighing more, to a part of itself, and the last one is the carrier answered
- `audio-is-in-carriers`: the audio is what the envelope has above the carrier, divided by the carrier, and nothing where there is no carrier
- `depth-from-peak-and-valley`: peak and valley are the largest and the smallest envelope, and the depth is their difference over their sum

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model in exact fractions of the loop over the envelopes, a carrier of zero set to the envelope first as in the script: that the envelopes less their carriers add up to the average less one times the way the carrier has come from the first envelope that is not zero; that the carrier never leaves the range of the envelopes; that the audio lies between minus one and the average less one; that every carrier of the loop is one weighted sum of the envelopes so far and every sound what its envelope has above that carrier, in carriers, or nothing without one; that a stronger station has carriers stronger by as much and the same audio at every sample, silence included; and that two carriers above zero under the same envelopes draw together by a fixed factor a sample. It proves that turning a sample leaves the square of its envelope as it was, that the envelope of a modulated carrier is the message on its carrier while that is not negative and its mirror image when it is, that with the true carrier the audio is then the message and with another one off by a stated amount, and that a message reaching both its ends has the depth it was sent with, up to a depth of one. Whole samples have at most one list of whole envelopes, and each reference case has the envelopes and the exact last carrier stated. The square root is not computed: an envelope is any number, not negative, with the right square. Nothing proves anything about rounding, how far the carrier swings with the message, or that the Rhai script computes this model.

## Teaching notes

Let learners guess what a tuning error does to the sound before they move it on the plate; most expect
a whistle, and hear nothing change. The broken exercise shows where the whistle would come from: a
detector on the in-phase wire alone sees the angle too. Then push the depth past 100 % and ask whether
the receiver could undo the damage. Say aloud that the Lean file proves the exact arithmetic, not the
rounded one.

## Accessibility

The IDE shows the trace as a table, one row per sample with the envelope, the carrier and the audio, so
the swing reads as numbers. `carrier`, `peak`, `valley` and `depth` are single values a screen reader
announces. The Step slider moves through the samples with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"average":4,"i":[4,6,8,6,4,2,0,2,4],"q":[3,8,15,8,3,0,1,0,3]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.am-envelope-detector) · [its plate](https://korczis.github.io/algoglyph/#/p/am-envelope-detector) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/am-envelope-detector?file=algorithms%2Fam-envelope-detector%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"average":4,"i":[4,6,8,6,4,2,0,2,4],"q":[3,8,15,8,3,0,1,0,3]}' \| just capabilities invoke algoglyph.am-envelope-detector -` |
| HTTP | `POST /capabilities/algoglyph.am-envelope-detector/invoke` (`just capabilities http`) |
| MCP | `algoglyph_am-envelope-detector` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:5ffaf18a5b13a3131a5cb90ebc5b86d04da83d90d884ae0c703161af2c069cc2` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/am-envelope-detector/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:b2f35c31904b4aebef0f711de33d76b095788f0f78d6c27e5e1bc04de34694e2` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
