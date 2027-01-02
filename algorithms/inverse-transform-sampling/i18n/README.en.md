---
# Derived by `node scripts/i18n.mjs --write` from algorithms/inverse-transform-sampling (i18n/*.md, algorithm.rhai, contract.json), algorithms/inverse-transform-sampling/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: inverse-transform-sampling
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Inverse transform sampling

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/inverse-transform-sampling?file=algorithms%2Finverse-transform-sampling%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Even numbers turned into any distribution, by asking where so much of its mass lies to the left.

## Motivation

Simulations need waiting times, energies, heights, and the machine gives only even numbers. Where the
distribution function is known, or measured data stand in for it, this is the plainest way from one to the
other, and the only one that keeps the order of the numbers.

## How it works

The distribution is a row of bars between `edges`, each with a weight. The running sums of the weights say how much mass lies before each edge; they rise from 0 to the whole. A number from 0 to 1 is taken as a share of the whole. A search by halves finds the bar in which the running sum passes it, and the place in the bar is where the rest of it is used up. Where there is much mass the sums rise steeply, so many numbers fall there; a bar without weight is stepped over. `sums` holds the mass before every edge, and `steps`, for each of `uniforms`, the number, its bar, how far `within` the bar it lies, and the value drawn.

### Step by step

1. Add up the weights of the bars from left to right.
2. Stretch the number from 0 to 1 to the whole of the weights.
3. Find by halves the bar in which the running sum passes it.
4. Go as far into the bar as the rest of the number is of the bar's weight.

```math
x = e_i + \frac{u W - S_i}{w_i}\,(e_{i+1} - e_i)
```

The number u is stretched to the whole weight W. What is left of it after the sum S of the bars before
the bar i, over the weight of that bar, says how far x lies between the two edges e of the bar.

## Assumptions

- edges holds 2 to 1025 numbers within ±1e6, each at least 0.001 above the one before, and weights one fewer, from 0 to 1e9 and not all 0.
- uniforms holds at most 4096 numbers from 0 to just under 1.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `edges` | list of numbers | `[0, 1, 2, 4]` | at most 1025 items | the edges of the bars from left to right, 2 to 1025 numbers within ±1e6, each at least 0.001 above the one before |
| `uniforms` | list of numbers | `[0.0625, 0.25, 0.5, 0.75, 0.875]` | at most 4096 items | one number from 0 to just under 1 for each value to draw, at most 4096 |
| `weights` | list of numbers | `[1, 5, 2]` | at most 1024 items | the weight of every bar, one fewer than the edges, from 0 to 1e9, not all 0; they need not add up to 1 |

## Output

| Field | Type |
|---|---|
| `steps` | list of records (bar, u, value, within) |
| `sums` | list of numbers |

## Complexity

**O(n) to add up n bars, O(log n) for every value**

The sums are made once. After that a value costs about ten looks for a thousand bars and twenty for a million,
or a single formula where the inverse is known.

## Learning objectives

- Explain why a steep part of the distribution function catches many numbers.
- Draw values from a few bars by hand.
- Turn the distribution function of the exponential round with pen and paper.

## Common misconceptions

- It is the distribution function that is turned round, not the density.
- The method does not make chance; the same numbers always give the same values.
- A bar without weight does no harm; the function is flat there and the search steps over it.

## Exercises

- **whole-forgotten** · Forget to stretch the number to the whole of the weights, run it and read which property the independent oracle names. All values then come from the first bar.
- **check-lies** · Say of every value that it came from the first bar, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/inverse-transform-sampling) and run the
request below, three bars with the weights 1, 5 and 2. The number 0.5 is 4 of the 8. The first bar uses up 1,
so 3 of the 5 in the second are left, and the value is 1.6. The number 0.75 is just used up by the first two
bars and gives the edge 2.

```json input
{"edges":[0,1,2,4],"weights":[1,5,2],"uniforms":[0.0625,0.25,0.5,0.75,0.875]}
```

## What the independent oracle checks

- `mass-is-the-number`: the share of the mass to the left of every value is the number it was drawn from
- `value-in-a-weighted-bar`: every value lies in the bar named, as far in it as said, and that bar has weight
- `sums-before-each-edge`: sums holds the weight to the left of every edge

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over fractions, that for every row of bars and every number below the whole area the mass to the left of the place drawn is that number, that this mass never falls from left to right, that therefore a place at or before x comes from a number of at most the mass up to x and one after x from at least that, that the bars between rising edges hold exactly the weights given, and that every reference case has the values stated. Nothing proves anything about the source of the numbers, about rounding or the search, or that the Rhai script computes this model.

## Teaching notes

Let the class stand along a wall by height and measure their places. Draw numbers, point at the places, and
write the heights down. Then draw the curve of the shares and find the same people by reading it sideways.

## Accessibility

The IDE shows the trace as a table, one row per number with its bar, the part of the bar and the value, so
nothing depends on colour. The Step slider moves through the numbers with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"edges":[0,1,2,4],"uniforms":[0.0625,0.25,0.5,0.75,0.875],"weights":[1,5,2]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.inverse-transform-sampling) · [its plate](https://korczis.github.io/algoglyph/#/p/inverse-transform-sampling) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/inverse-transform-sampling?file=algorithms%2Finverse-transform-sampling%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"edges":[0,1,2,4],"uniforms":[0.0625,0.25,0.5,0.75,0.875],"weights":[1,5,2]}' \| just capabilities invoke algoglyph.inverse-transform-sampling -` |
| HTTP | `POST /capabilities/algoglyph.inverse-transform-sampling/invoke` (`just capabilities http`) |
| MCP | `algoglyph_inverse-transform-sampling` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:55f989b26b8883f457af59740b8753d433b399ad4681cfa8d4711c8cba7e5d61` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/inverse-transform-sampling/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:3fc5898799a810e1c8e250a59896c5f81459abeb4f5e7e5a9f18684bc9732707` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
