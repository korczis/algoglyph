---
# Derived by `node scripts/i18n.mjs --write` from algorithms/ziggurat (i18n/*.md, algorithm.rhai, contract.json), algorithms/ziggurat/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: ziggurat
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Ziggurat algorithm

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/ziggurat?file=algorithms%2Fziggurat%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Normal or exponential numbers for the price of one product: the curve is covered by layers of one area.

## Motivation

Noise in a radio channel, the jitter of a particle, the first weights of a network: programs ask for normal
numbers without end. Here nearly every one is had without a root, a logarithm or a cosine.

## How it works

The falling half of the curve is cut into `layers` flat layers that all have the same area; the lowest one also holds the endless tail. Its outer end `r` is found by halving: with the right one the last layer closes just at the top of the curve. To draw, one number picks a layer (and the side, for the normal), a second a place in it. If the place lies left of where the next layer ends, it is under the curve for certain and is taken at once. If not, a third number picks a height, and the curve itself decides. In the lowest layer the place lies in the tail, and is drawn there by logarithms. The numbers are taken from `uniforms` one after another; a draw for which they do not suffice is dropped. `edges` holds the ends of the layers from the foot to the top, `area` the area of each, `steps` every try and `drawn` what was taken.

### Step by step

1. Once: find the outer end at which the layers of one area close at the top of the curve.
2. Let one number pick a layer and, for the normal, the side.
3. Let a second pick a place in the layer. Left of the next layer's end it is taken.
4. Otherwise let a third pick a height. Under the curve the place is taken, above it start again at 2.
5. In the lowest layer draw from the tail instead.

## Assumptions

- shape is normal or exponential and layers a whole number from 4 to 256.
- uniforms holds at most 4096 numbers from 0 to just under 1.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `layers` | integer | `8` | from 4, to 256 | how many layers of one area, 4 to 256 |
| `shape` | text | `"normal"` |  | the curve: normal, e^(-x²/2) on both sides, or exponential, e^(-x) from 0 on |
| `uniforms` | list of numbers | `[0.3, 0.5, 0.95, 0.2, … 14 items]` | at most 4096 items | the even numbers the draws are made of, from 0 to just under 1, at most 4096; most draws take two |

## Output

| Field | Type |
|---|---|
| `area` | number |
| `drawn` | list of numbers |
| `edges` | list of numbers |
| `steps` | list of records (how, layer, used, x) |

## Complexity

**O(n) to build the table for n layers, O(1) on average for every number**

The table is built once, one step for each layer and round of the search. After that a number costs the same
however many layers there are; more of them only make the long way rarer, until the table no longer fits into
the fastest memory.

## Learning objectives

- Explain why layers of one area make every point equally likely.
- Tell the three ways a try can end, and what each costs.
- Say what more layers buy and what they cost.

## Common misconceptions

- The stairs do not make the result coarse; for any number of layers the draws follow the curve itself.
- The tail is not cut off; the lowest layer stands for all of it.
- The layers are not of one height; they have one area, so the wide ones are flat.

## Exercises

- **no-look-at-the-curve** · Take every point of a layer without asking the curve, run it and read which property the independent oracle names. The stairs then show in the draws.
- **check-lies** · Keep the missed tries too, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/ziggurat) and run the request below:
eight layers and five tries, one of nearly every kind. The first is taken at once at 0.991. The third lies
above the curve and is missed. The fourth falls into the lowest layer beyond its corner at 2.338 and comes from
the tail. So five tries give four numbers.

```json input
{"shape":"normal","layers":8,"uniforms":[0.3,0.5,0.95,0.2,0.3,0.95,0.6,0.9,0.03,0.99,0.4,0.3,0.65,0.1]}
```

## What the independent oracle checks

- `layers-of-one-area`: every layer has the stated area, the lowest one with the tail, and the last closes at the top
- `tries-under-the-curve`: every try is the point its numbers give, and how it ended is where that point lies
- `taken-in-order`: drawn holds the place of every try but the missed ones, in order

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model, that among layers of one area every point is met with the same chance, that on whole numbers a stack that covers the curve holds above every place exactly as many points under the curve as the curve is high there, that under a falling curve a point left of the next layer's end needs no look at it, and that the tables of the reference cases have layers of the stated area to one part in ten million, with the exponential taken as the first forty terms of its series and the normal tail as sixty steps of its continued fraction. Nothing proves how close those are, that the draws beyond the last edge follow the tail, anything about rounding or the source of the random numbers, or that the Rhai script computes this model.

## Teaching notes

Draw a falling curve on squared paper and let groups cover it with boxes of one area from the bottom up. The
last box never closes at the first go. Finding out why, and changing the first box until it does, is the
search the script makes.

## Accessibility

The IDE shows the trace as a table, one row per try with its layer, place and how it ended in words. In the
picture a missed try is a cross and a taken one a dot, so nothing depends on colour. The Step slider moves
through the tries with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"layers":8,"shape":"normal","uniforms":[0.3,0.5,0.95,0.2,0.3,0.95,0.6,0.9,0.03,0.99,0.4,0.3,0.65,0.1]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.ziggurat) · [its plate](https://korczis.github.io/algoglyph/#/p/ziggurat) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/ziggurat?file=algorithms%2Fziggurat%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"layers":8,"shape":"normal","uniforms":[0.3,0.5,0.95,0.2,0.3,0.95,0.6,0.9,0.03,0.99,0.4,0.3,0.65,0.1]}' \| just capabilities invoke algoglyph.ziggurat -` |
| HTTP | `POST /capabilities/algoglyph.ziggurat/invoke` (`just capabilities http`) |
| MCP | `algoglyph_ziggurat` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:efa5834fa7f849274fb26a6e38525a1c6aa389b51c27ada0f79b511e82723093` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/ziggurat/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:4883d35c1512bc4e2bf8dc0bc5d83f9d5733d872f7a6cb7c8c82b82889cc1631` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
