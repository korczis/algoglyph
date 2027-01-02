---
# Derived by `node scripts/i18n.mjs --write` from algorithms/wiener-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/wiener-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: wiener-filter
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Wiener filter

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/wiener-filter?file=algorithms%2Fwiener-filter%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

The weights whose answers come closest to a wanted signal, computed at once from what the two signals have in common.

## Motivation

A filter drawn by hand passes a band and stops the rest. How wide the band should be, and how much of a doubtful
frequency to keep, is then a matter of taste. This filter has a measure, the squared error, and the best weights
for it can be computed from an example of what is heard and what is wanted.

## How it works

The filter weighs the last `taps` samples and adds them up. Of all weights it takes those with the smallest squared error over the whole recording, with silence before and after it. Two short lists are enough to find them: `own`, how alike the samples are to themselves so many places earlier, and `cross`, how alike the wanted signal is to the samples so many places earlier. At the best weights the error has nothing in common with any sample the filter holds; if it had, that part could still be taken away. This gives one equation for each weight. Their table has the same number along every diagonal, so Levinson's recursion solves them one weight at a time: from the best filter with some weights it makes the best with one more. Every step holds the two list values it added, all `weights` so far and `left`, the squared error that remains; the last weights stand in `weights` once more. Samples that are too predictable for so many weights are refused, because the equations then hardly differ.

### Step by step

1. Measure how alike the samples are to themselves, and the wanted signal to them, for every number of places.
2. The first weight is what the two have in common over the power of the samples.
3. For one weight more, find the best way to foretell the oldest sample from the others.
4. See what the new place still has in common with the error, and correct all weights by it, along that way.
5. Repeat from 3 until there are enough weights.

```math
w_0 = \frac{\sum_n d_n x_n}{\sum_n x_n^2}
```

The first weight is the wanted signal d times the samples, added up, over the squares of the samples
added up.

## Assumptions

- samples and wanted hold equally many numbers within ±1000, 1 to 2048, and the samples are not silent.
- taps is a whole number from 1 to 32.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `samples` | list of numbers | `[1, 2, -1, 0, 1, 1]` | at most 2048 items | the signal to be filtered, 1 to 2048 values within ±1000 |
| `taps` | integer | `2` | from 1, to 32 | how many of the last samples are weighed, 1 to 32 |
| `wanted` | list of numbers | `[2, 5, 0, -1, 2, 3]` | at most 2048 items | what should come out, as many values, within ±1000 |

## Output

| Field | Type |
|---|---|
| `steps` | list of records (cross, left, n, own, weights) |
| `weights` | list of numbers |

## Complexity

**O(n · t + t²) for n samples and t weights**

Measuring the two lists takes nearly all of the time, two products for each sample and weight. The equations
then cost about as many products as twice the square of the number of weights, which for a few dozen is nothing.

## Learning objectives

- Explain why the error of the best weights has nothing in common with any sample the filter holds.
- Write down the equations for two weights from the correlations of two short signals.
- Say what waiting for a few more samples buys, and why more weights alone cannot replace it.

## Common misconceptions

- The best filter is not the one that lets the wanted signal through whole; where noise is as strong as the signal, half is best.
- An error with nothing in common with the samples is not a small error; it is one that no weights can make smaller.
- The weights are best for signals like the one they were computed from; when the signal changes they are not.

## Exercises

- **no-look-at-the-neighbours** · Compute each new weight as if the samples had nothing in common with each other, run it and read which property the independent oracle names. The first weight is right, the second is not.
- **check-lies** · Add the new weight and leave the older ones as they were, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/wiener-filter) and run the request below.
With one weight 6.875 is left of the wanted signal, with two only 0.873. Every wanted value is about twice the
sample plus the one before it, and the weights are 2.02 and 0.87. Make the third wanted value 1 or 2 and see
how both weights move, although only one value has changed.

```json input
{"samples":[1,2,-1,0,1,1],"wanted":[2,5,0,-1,2,3],"taps":2}
```

## What the independent oracle checks

- `measured-in-common`: own and cross are what the samples have in common with themselves and with the wanted signal
- `error-has-nothing-in-common`: at every step the error has nothing in common with any sample the weights stand at
- `left-is-the-squared-error`: left is the squared error of the weights, run over the samples, and no weight more makes it larger

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model of the whole computation over fractions, Levinson's recursion included, that as long as no power is 0 the weights after every turn satisfy all equations so far; that weights which satisfy them leave errors that have nothing in common with any sample held; that no other weights then have a smaller squared error, and none as small a one; that the squared error returned is exactly theirs; and that the weights stated by a reference case are therefore those of the model. Nothing proves when a power comes near 0, how the filter does on a signal it was not computed from, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Begin with one weight. Draw the squared error over it: a bowl. Its lowest point is where the slope is nothing,
and the slope is what the error and the samples have in common. Two weights make a bowl with two directions,
and the same sentence twice.

## Accessibility

The IDE shows the trace as a table, one row per weight with both measured values, all weights so far and the
error left, so nothing depends on colour. The Step slider adds the weights one by one with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"samples":[1,2,-1,0,1,1],"taps":2,"wanted":[2,5,0,-1,2,3]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.wiener-filter) · [its plate](https://korczis.github.io/algoglyph/#/p/wiener-filter) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/wiener-filter?file=algorithms%2Fwiener-filter%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"samples":[1,2,-1,0,1,1],"taps":2,"wanted":[2,5,0,-1,2,3]}' \| just capabilities invoke algoglyph.wiener-filter -` |
| HTTP | `POST /capabilities/algoglyph.wiener-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_wiener-filter` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:e43678b4c25268c5d50e5cc0efa7eb97aed74cf8f376f6e0e50a7daacd74225d` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/wiener-filter/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:c8b1624b58e0a1b65f561dc518e10d4f7f296b318559155c99acea35fddcd36c` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
