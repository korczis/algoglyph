---
# Derived by `node scripts/i18n.mjs --write` from algorithms/nlms-adaptive-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/nlms-adaptive-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: nlms-adaptive-filter
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Normalised LMS

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/nlms-adaptive-filter?file=algorithms%2Fnlms-adaptive-filter%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

The LMS filter with its step divided by the power it holds, so that it learns as fast from a whisper as from a shout.

## Motivation

Speech changes its power by a factor of a thousand between a whisper and a shout, and a radio signal by far more
as the receiver moves. A rule whose speed depends on that power has to be tuned again all the time. Dividing by
the power, which the filter can sum up from the samples it holds anyway, does the tuning.

## How it works

The filter holds the last `taps` samples, the newest first, and guesses their weighted sum, `guess`. The `error` is the wanted value less the guess, and every weight moves along the sample it stood at. The plain LMS rule moves by a fixed rate times the error times the sample: twice as loud a signal then moves the weights four times as far, and what suits a soft one makes them run away on a loud one. Here the move is divided by `power`, the sum of the squared samples held. What is left is a share of the error, `rate`, and it is the same for every loudness: with a rate of 1 the filter would have been right about this very sample, with a half it would be half as wrong. `after` is that error, asked again after the move. `small` is added to the power, so that a pause with a little hiss in it does not throw the weights about; it should lie far below the power of the signal. The weights start at 0, and `weights` holds them at the end.

### Step by step

1. Put the new sample in front and drop the oldest.
2. Guess: every weight times the sample it stands at, added up. The error is the wanted value less the guess.
3. Sum up the squares of the samples held, and add the small number.
4. Move every weight by the rate times the error times its sample, over that sum.

```math
y_n = \sum_i w_i x_{n-i}, \qquad e_n = d_n - y_n
```

The guess y is every weight times its sample, added up; the error e is the wanted value d less the
guess.

```math
w_i \leftarrow w_i + \frac{\mu\,e_n x_{n-i}}{\varepsilon + \sum_j x_{n-j}^2}
```

Every weight moves by the rate μ times the error times its sample, over the small number ε plus the
squares of the samples held.

## Assumptions

- samples and wanted hold equally many numbers within ±1000, 1 to 2048.
- taps is a whole number from 1 to 32, rate from 0 to 2, small from 0 to 1000.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `rate` | number | `0.5` | from 0, to 2 | the share of the error a move takes away, 0 to 2; at 1 all of it |
| `samples` | list of numbers | `[10, 0, -10, 20, 10, -10]` | at most 2048 items | the input, 1 to 2048 values within ±1000 |
| `small` | number | `0` | from 0, to 1000 | added to the power before the division, 0 to 1000 |
| `taps` | integer | `2` | from 1, to 32 | how many of the last samples are weighed, 1 to 32 |
| `wanted` | list of numbers | `[20, 10, -20, 30, 40, -10]` | at most 2048 items | the value wanted at every sample, as many, within ±1000 |

## Output

| Field | Type |
|---|---|
| `steps` | list of records (after, error, guess, n, power) |
| `weights` | list of numbers |

## Complexity

**O(n · t) for n samples and t weights**

One product for each weight to guess, one to learn and one for the power, and a single division. The power can
also be kept from sample to sample, by adding the newest square and taking the oldest away; two products then do.

## Learning objectives

- Show why dividing by the power held takes the loudness out of the rule.
- Read the rate as the share of the error that one move takes away.
- Say what the small number beside the power is for and what it costs.

## Common misconceptions

- Normalising does not change the volume of the signal; only the size of the step is divided.
- A rate above 1 does not learn faster; it goes past the answer, and at 2 it ends as far on the other side.
- Independence of the level is not independence of the signal; one that is strong at some frequencies only is still learnt slowly at the others.

## Exercises

- **forget-the-power** · Leave the division out, run it and read which property the independent oracle names. The signal is ten times too loud for the plain rule, and the error grows with every sample.
- **check-lies** · Divide by the newest sample alone, not by all that are held, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/nlms-adaptive-filter) and run the
request below. Look at `error` and `after`: the second is always half of the first, because the rate is a half.
Now divide every sample and every wanted value by ten. The errors are a tenth, and the weights at the end are
the same, 1.75 and 0.75. Set `small` to 100 and try both again: now they differ.

```json input
{"samples":[10,0,-10,20,10,-10],"wanted":[20,10,-20,30,40,-10],"taps":2,"rate":0.5,"small":0}
```

## What the independent oracle checks

- `one-equation-a-sample`: every error, with the moves of the samples before it, adds up to the wanted value
- `a-share-of-the-error-gone`: asked again after its move, each sample keeps one less the share of its error
- `weights-of-all-moves`: the last weights are all the moves added up

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over fractions, that a recording made louder by any factor but nothing, with the small number made larger by its square, ends at the same weights with every error larger by that factor, that asked again at once the filter is wrong by the old error times one less the share, that the share is the rate when no small number is added and never lies outside nothing to the rate, that when the wanted signal is itself such a weighted sum no sample takes the weights further from its weights for any rate up to two, however loud the sample is, and that every reference case has the errors and the last weights stated. Nothing proves how fast the weights arrive, what noise does to them, anything about rounding or about the power below which the script does not move, or that the Rhai script computes this model.

## Teaching notes

Take two weights and draw them as a point on squared paper. Each sample draws a straight line: all weights that
would have been right about it. With a rate of 1 the point goes to that line by the shortest way. Let the class
find out why the loudness of the sample does not matter: it is not in the picture.

## Accessibility

The IDE shows the trace as a table, one row per sample with the guess, the error, the error asked again and the
power, and the weights as a list, so nothing depends on colour. The Step slider moves through the samples with
the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"rate":0.5,"samples":[10,0,-10,20,10,-10],"small":0,"taps":2,"wanted":[20,10,-20,30,40,-10]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.nlms-adaptive-filter) · [its plate](https://korczis.github.io/algoglyph/#/p/nlms-adaptive-filter) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/nlms-adaptive-filter?file=algorithms%2Fnlms-adaptive-filter%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"rate":0.5,"samples":[10,0,-10,20,10,-10],"small":0,"taps":2,"wanted":[20,10,-20,30,40,-10]}' \| just capabilities invoke algoglyph.nlms-adaptive-filter -` |
| HTTP | `POST /capabilities/algoglyph.nlms-adaptive-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_nlms-adaptive-filter` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:8eb675d4e7dbbcaf17225ec88d5cfeaa3e6fd9f1bc026edcb11fd734965aa460` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/nlms-adaptive-filter/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:4aabf7c83b6a6a08a317abc3dc3a9833cb0bbcfcb06bf19f06f5fbb84e023e56` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
