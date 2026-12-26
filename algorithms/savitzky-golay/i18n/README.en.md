---
# Derived by `node scripts/i18n.mjs --write` from algorithms/savitzky-golay (i18n/*.md, algorithm.rhai, contract.json), algorithms/savitzky-golay/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: savitzky-golay
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Savitzky-Golay filter

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/savitzky-golay?file=algorithms%2Fsavitzky-golay%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Noise smoothed by a parabola, or another polynomial, laid through the neighbours of every sample.

## Motivation

The height of a peak says how much of a substance is there, and its width says in what state. Noise hides
both. Averaging the neighbours lowers the noise and lowers the peak with it, so the answer is wrong in a
smooth way. Following the peak's own curve leaves it standing.

## How it works

Around each sample lies a window of `half` samples to either side. The polynomial of the `degree` that fits those best, in the sense of least squares, is laid through them, and its value at the sample is the answer. Where the window lies in it, that value is always the same weighted sum, so nothing is ever solved: the weights come once, from polynomials that are at right angles to each other over the window, each made of the two before it. Near an end the last whole window serves, and the weights are those of the place where the sample stands in it. `weights` holds the ones of the middle, and `noise` how much of a noise's power they leave, the sum of their squares. `steps` holds, for every sample, where its window starts, the value, and by how much the sample was moved.

### Step by step

1. Over the places of a window build polynomials at right angles to each other, each from the two before.
2. From them take the weights that give the fitted value at every place of the window.
3. For each sample inside the signal multiply its window by the weights of the middle and add up.
4. Near an end use the last whole window, and the weights of the place where the sample stands in it.

## Assumptions

- samples holds 3 to 1024 numbers within ±1e6, half is from 1 to 25, and the window of 2 half + 1 fits the signal.
- degree is a whole number from 0 to 6 and below the width of the window.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `degree` | integer | `2` | from 0, to 6 | the degree of the polynomial, 0 to 6, and below the window's width; 0 is the running mean |
| `half` | integer | `2` | from 1, to 25 | samples to either side of the middle, 1 to 25; the whole window must fit the signal |
| `samples` | list of numbers | `[0, 1, 4, 9, … 9 items]` | at most 1024 items | the signal, 3 to 1024 values within ±1e6 |

## Output

| Field | Type |
|---|---|
| `noise` | number |
| `steps` | list of records (moved, n, start, value) |
| `weights` | list of numbers |

## Complexity

**O(n · w) for n samples and a window of w, after O(w² · degree) for the weights**

The fit is paid for once. After it every sample costs one multiplication for each sample of the window, the
same as a running mean with weights.

## Learning objectives

- Explain why a least-squares fit in a moving window is one fixed weighted sum.
- Choose a window and a degree for a peak of a known width.
- Read off the weights how much noise they leave.

## Common misconceptions

- The polynomial is not laid through the whole signal; every sample has its own, and only one value of it is used.
- A degree of three gives the same middle values as two; the odd powers add nothing at the middle.
- The ends are not smoothed as well as the rest; there the window lies to one side.

## Exercises

- **forgotten-share** · Leave out the share of the polynomial before, run it with degree 2 and read which property the independent oracle names. The polynomials no longer stand at right angles, and the fit is none.
- **check-lies** · The ends served by the weights of the middle, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/savitzky-golay) and run the request
below, the squares from 0 to 64 with the one at the fifth place ten too high. The `value` there is 29.857
instead of 35: the parabola through five samples gives back 17 of 35 parts of the error. Set `degree` to 0
and the squares themselves are bent.

```json input
{"samples":[0,1,4,9,16,35,36,49,64],"half":2,"degree":2}
```

## What the independent oracle checks

- `values-of-the-best-fit`: every value is that of the polynomial fitted to its window at the place of the sample
- `weights-of-one-click`: the weights are what the fit makes of one click at every place, and noise the sum of their squares

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over whole numbers, that for every window the closed-form weights of the parabola add up to their divisor and times the square of the place to zero, that a filter with them returns every polynomial up to the third degree unchanged, that the sum of two signals gives the sum of their outputs, and that in every reference case each window's polynomial leaves a remainder at right angles to all powers up to the degree and has the values stated. Nothing proves how much noise is taken away, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Fit a line to three samples on paper, once with numbers and once with letters. The letters show that the
value in the middle is the mean, whatever the numbers. Do the same with a parabola and five samples and the
weights of the 1964 table appear. The Lean file has them for every window.

## Accessibility

The IDE shows the trace as a table, one row per sample with the start of its window, its value and by how
much it was moved, and the weights as a list, so nothing depends on colour. The Step slider moves through
the samples with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"degree":2,"half":2,"samples":[0,1,4,9,16,35,36,49,64]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.savitzky-golay) · [its plate](https://korczis.github.io/algoglyph/#/p/savitzky-golay) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/savitzky-golay?file=algorithms%2Fsavitzky-golay%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"degree":2,"half":2,"samples":[0,1,4,9,16,35,36,49,64]}' \| just capabilities invoke algoglyph.savitzky-golay -` |
| HTTP | `POST /capabilities/algoglyph.savitzky-golay/invoke` (`just capabilities http`) |
| MCP | `algoglyph_savitzky-golay` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:2a49f9e12a58a7f4efa2ca020798d0c40296031b54f7dfec21bb41784ad9c1fd` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/savitzky-golay/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:84f522e7e096913b76f2048444301f1c27f645e4fe9cafc92455443751d4a3e6` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
