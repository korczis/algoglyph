---
# Derived by `node scripts/i18n.mjs --write` from algorithms/raised-cosine-pulse-shaping (i18n/*.md, algorithm.rhai, contract.json), algorithms/raised-cosine-pulse-shaping/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: raised-cosine-pulse-shaping
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Raised-cosine pulse shaping

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/raised-cosine-pulse-shaping?file=algorithms%2Fraised-cosine-pulse-shaping%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Turns a row of symbols into a smooth line in which every symbol can still be read by itself.

## Motivation

Neighbours who talk at the same time can still be understood, if each falls silent at the moment the other says the
word that matters. This is how symbols share a narrow channel.

## How it works

Every symbol sends one pulse, `per_symbol` samples after the one before, times its own size, and the pulses are added up. They run far into one another. But the raised-cosine pulse goes through zero at the instants of all other symbols, so whoever looks at these instants finds each symbol alone. The pulse at a time t, counted in symbols, is sin(pi t) / (pi t) times cos(pi b t) / (1 - (2 b t)²), where b is `rolloff`: with 0 it takes the narrowest band there is and its tails last long, with 1 it takes twice that band and is soon over. It is cut off `reach` symbols to either side. `taps` is the pulse, `values` the line, which begins `reach` symbols before the first instant. `steps` holds, for every symbol, the sample of its instant, what the pulses before it left there, and what stands there once its own is added.

### Step by step

1. Work out the pulse: the sine of pi t over pi t, times the factor for the slope, for every sample as far as it reaches.
2. Start with an empty line, long enough for all symbols and half a pulse at either end.
3. For every symbol add the pulse, times the symbol, one symbol further on than the last.
4. Read the line once per symbol, at the middle of its pulse.

```math
h(t) = \frac{\sin \pi t}{\pi t} \cdot \frac{\cos \pi \alpha t}{1 - (2 \alpha t)^2}
```

The pulse at the time t, counted in symbols, is the sine of pi t over pi t, times the factor that the
roll-off α gives its slope.

## Assumptions

- symbols holds 1 to 64 numbers within ±1e6.
- per_symbol is a whole number from 1 to 16, reach one from 1 to 8, and rolloff from 0 to 1.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `per_symbol` | integer | `4` | from 1, to 16 | samples from one symbol to the next, 1 to 16 |
| `reach` | integer | `3` | from 1, to 8 | symbols the pulse lasts to either side, 1 to 8 |
| `rolloff` | number | `0.35` | from 0, to 1 | how much more band than the narrowest is taken, 0 to 1 |
| `symbols` | list of numbers | `[1, -1, -1, 1]` | at most 64 items | the symbols, 1 to 64 numbers within ±1e6 |

## Output

| Field | Type |
|---|---|
| `steps` | list of records (at, before, symbol, value) |
| `taps` | list of numbers |
| `values` | list of numbers |

## Complexity

**O(k · r · s) for k symbols, a reach of r symbols and s samples a symbol**

Every symbol costs one multiplication for each sample of the pulse. A low roll-off needs a long pulse to keep inside
its band, so a narrow channel is paid for with work as well as with a better clock.

## Learning objectives

- Say what a pulse must be at the instants of the other symbols, and why the rest of it does not matter there.
- Explain what the roll-off costs and what it buys.
- Read an eye diagram and find the instant at which to read the symbols.

## Common misconceptions

- The pulses do overlap, and strongly; they only leave one another alone at the instants.
- Cutting the pulse off does no harm at the instants; it lets energy out of the band.
- A roll-off of nought is not the best because it is the narrowest; a small error in the clock then costs most.

## Exercises

- **wrong-slope** · Leave the roll-off out of the factor for the slope, run it and read which properties the independent oracle names. The symbols are still read well, so the instants alone do not tell whether the band is kept.
- **check-lies** · Say that no symbol was sent, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/raised-cosine-pulse-shaping) and run the request
below, the widest slope with two samples a symbol. The pulse is a half, one and a half, so halfway between two symbols
the line has their mean. Set `rolloff` to 0 and the values between change, but not those at the instants.

```json input
{"symbols":[1,-1,-1,1],"per_symbol":2,"reach":2,"rolloff":1}
```

## What the independent oracle checks

- `pulse-has-its-spectrum`: the pulse is what its spectrum adds up to, level and then half a cosine wave down
- `nothing-left-of-line`: the pulses of all symbols taken off again leave nothing of the line
- `symbols-read-back`: at the instant of every symbol nothing stood before it was added, and then the symbol itself, in the trace and in the line

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over any ordered field, so for the real numbers too, that builds the pulse by the script's formula from the roll-off and the reach and adds it once for every symbol: that the pulse is one in its middle and nothing at the instants of all other symbols, whatever the roll-off; that every symbol finds its instant empty, stands there after, and still stands there at the end; that every value of the line is the sum over the symbols of each times the pulse in its own place; that the pulse is the same to both sides, and which it is with one sample to a symbol, and with two at the widest roll-off; that the spectrum usually stated for it adds up to one with its mirror image about the edge of the narrowest band; and that every reference case has the pulse, the line and the steps stated. The model is given pi and a sine by the properties it needs. Nothing proves that this spectrum is the one of the pulse, how much of a cut-off pulse lies outside the band, anything between the instants or about rounding, or that the Rhai script computes this model.

## Teaching notes

Draw one pulse on tracing paper for every symbol, shift them by one symbol each, and let the class add them up at the
instants first and in between afterwards.

## Accessibility

The IDE shows the trace as a table, one row per symbol with the sample of its instant, what stood there before and what
stands there now, so nothing depends on colour. The Step slider moves through the symbols with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"per_symbol":4,"reach":3,"rolloff":0.35,"symbols":[1,-1,-1,1]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.raised-cosine-pulse-shaping) · [its plate](https://korczis.github.io/algoglyph/#/p/raised-cosine-pulse-shaping) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/raised-cosine-pulse-shaping?file=algorithms%2Fraised-cosine-pulse-shaping%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"per_symbol":4,"reach":3,"rolloff":0.35,"symbols":[1,-1,-1,1]}' \| just capabilities invoke algoglyph.raised-cosine-pulse-shaping -` |
| HTTP | `POST /capabilities/algoglyph.raised-cosine-pulse-shaping/invoke` (`just capabilities http`) |
| MCP | `algoglyph_raised-cosine-pulse-shaping` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:70cbaa4414952eb73197c4b0a2a33ad43391c98cb8e7b3400d450c93c2ea9ab3` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/raised-cosine-pulse-shaping/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:84b65173bf6bfb5bd69d3291676ac76ecf7e2923ea40be4b276552024334a0f5` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
