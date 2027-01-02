---
# Derived by `node scripts/i18n.mjs --write` from algorithms/lms-adaptive-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/lms-adaptive-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: lms-adaptive-filter
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# LMS adaptive filter

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/lms-adaptive-filter?file=algorithms%2Flms-adaptive-filter%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

A filter that finds its own weights: after every sample it moves them a little towards less error.

## Motivation

The way from a speaker to a microphone, from an aerial to the next, from the mains to a cable changes all the
time, and nobody writes it down. What goes in and what comes out can both be measured. A filter that learns
from these two alone keeps up with the change.

## How it works

The filter holds the last `taps` samples, the newest first, and answers with their weighted sum, `guess`. The wanted value then shows by how much that was wrong. Each weight moves by `rate` times the error times the sample it stood at: a sample that was large and led the answer astray is trusted less next time. All weights start at 0. If the wanted signal is an echo or a hum made from the input, the weights become the path it took, and the error is what is left once it is taken away. With `normalised` the step is divided by the power of the samples held, so that a loud input does not throw the weights about; `rate` is then from 0 to 2 for any signal. `steps` holds the guess, the error and the power for every sample, `weights` those at the end.

### Step by step

1. Put the new sample in front and drop the oldest.
2. Guess: every weight times the sample it stands at, added up.
3. The error is the wanted value less the guess.
4. Move every weight by the rate times the error times its sample; normalised, over the power of the samples.

```math
y_n = \sum_i w_i x_{n-i}, \qquad e_n = d_n - y_n, \qquad w_i \leftarrow w_i + \mu\,e_n x_{n-i}
```

The guess y is every weight times its sample, added up; the error e is the wanted value d less the
guess. Every weight then moves by the rate μ times the error times its sample. Normalised, μ is divided
by the sum of the squares of the samples held.

## Assumptions

- samples and wanted hold equally many numbers within ±1000, 1 to 2048.
- taps is a whole number from 1 to 32, rate from 0 to 2, normalised true or false.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `normalised` | yes or no | `false` |  | whether the step is divided by the power of the samples held |
| `rate` | number | `0.25` | from 0, to 2 | the size of a step, 0 to 2; too large a one makes the weights run away |
| `samples` | list of numbers | `[1, 0, -1, 2, 1, -1]` | at most 2048 items | the input, 1 to 2048 values within ±1000 |
| `taps` | integer | `2` | from 1, to 32 | how many of the last samples are weighed, 1 to 32 |
| `wanted` | list of numbers | `[2, 1, -2, 3, 4, -1]` | at most 2048 items | the value wanted at every sample, as many, within ±1000 |

## Output

| Field | Type |
|---|---|
| `steps` | list of records (error, guess, n, power) |
| `weights` | list of numbers |

## Complexity

**O(n · t) for n samples and t weights**

One product for each weight to guess and one to learn, so learning doubles the work of the filter and no more.
No table of the signal's statistics is kept and no equations are solved.

## Learning objectives

- Explain why the error times a sample says which way to move that sample's weight.
- Choose a rate between slow learning and a restless end.
- Tell when the weights run away, from the rate and the power of the input.

## Common misconceptions

- The error does not go to nothing; what the filter cannot explain stays, and the steps add to it.
- More weights are not better; each one that has nothing to do still trembles.
- The filter does not need to know the path; it needs a value to compare its guess with.

## Exercises

- **wrong-way** · Move the weights the other way, run it and read which property the independent oracle names. The error grows with every sample.
- **check-lies** · Let every weight learn from the newest sample only, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/lms-adaptive-filter) and run the
request below. Every wanted value is twice the sample plus the one before it. The first guess is 0 and the
error 2; by the last sample the error is 0.09. Set `rate` to 1 and the filter is right from the third sample
on. Set it to 2 and it is not, and the last error is 27: the rate times the power has passed two.

```json input
{"samples":[1,0,-1,2,1,-1],"wanted":[2,1,-2,3,4,-1],"taps":2,"rate":0.25,"normalised":false}
```

## What the independent oracle checks

- `errors-from-the-errors-before`: every guess is what the errors before it add up to, and the error what is missing to the wanted value
- `weights-from-the-errors`: the last weights are all the moves added up

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over fractions and the plain rule, that asked again at once the filter is wrong by the old error times one less the step times the power, that when the wanted signal is itself such a weighted sum the squared distance to its weights falls by the step times two less the step times the power, times the squared error, that over a whole signal the loop itself brings the distance down by exactly the sum of these amounts, that it therefore never ends further away while step times power is at most two, and that every reference case has the errors and the last weights stated. Nothing proves how fast the weights arrive, what noise does to them, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Start with one weight and a constant input, on paper. The error shrinks by the same factor each time. Let the
class find the rate at which it is gone at once, the one at which it only changes its sign, and what comes
beyond.

## Accessibility

The IDE shows the trace as a table, one row per sample with the guess, the error and the power, and the
weights as a list, so nothing depends on colour. The Step slider moves through the samples with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"normalised":false,"rate":0.25,"samples":[1,0,-1,2,1,-1],"taps":2,"wanted":[2,1,-2,3,4,-1]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.lms-adaptive-filter) · [its plate](https://korczis.github.io/algoglyph/#/p/lms-adaptive-filter) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/lms-adaptive-filter?file=algorithms%2Flms-adaptive-filter%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"normalised":false,"rate":0.25,"samples":[1,0,-1,2,1,-1],"taps":2,"wanted":[2,1,-2,3,4,-1]}' \| just capabilities invoke algoglyph.lms-adaptive-filter -` |
| HTTP | `POST /capabilities/algoglyph.lms-adaptive-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_lms-adaptive-filter` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:e52f172fd421003bad581c4119120433a58c7f3925d2c25fff6ebad22c7472d3` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/lms-adaptive-filter/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:114e0eeb8842b7cb50662ebed3f2f840566c4bf02577e9ff569606bac7687862` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
