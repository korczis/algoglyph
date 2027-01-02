---
# Derived by `node scripts/i18n.mjs --write` from algorithms/farrow-interpolator (i18n/*.md, algorithm.rhai, contract.json), algorithms/farrow-interpolator/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: farrow-interpolator
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Farrow variable fractional delay

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/farrow-interpolator?file=algorithms%2Ffarrow-interpolator%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

A delay that may change at every sample and need not be whole: a cubic through four samples, read where the delay falls.

## Motivation

A delay of three and a quarter samples, and at the next sample a little more. The sound has to be read between its
samples, each time at another place, and the filters that do it never change.

## How it works

For sample n the delay is cut into whole samples and a `part` from 0 to just under 1. The value wanted lies between the sample `from` = n - whole and the one before it. A cubic is laid through these two and one more on either side. Four small filters with fixed factors give its coefficients, `c0` to `c3`; none of them knows the delay. Only the last line does: value = ((c3 part + c2) part + c1) part + c0, Horner's rule. So a new delay costs nothing but another `part`, where a filter with its factors worked out for one delay would need new ones. Before the first sample there is silence. The delay is 1 at least, because the cubic also takes the sample after `from`.

### Step by step

1. Cut the delay into whole samples and a part below one.
2. Go back by the whole samples and take four samples there: two around the place and one more on either side.
3. Let four fixed filters give the coefficients of the cubic through them.
4. Read the cubic at the part, by Horner's rule.

```math
y = \bigl( (c_3 p + c_2)\,p + c_1 \bigr)\,p + c_0
```

The value y is the cubic at the part p: start with the highest coefficient, and three times multiply by
p and add the next one.

## Assumptions

- samples holds 1 to 4096 numbers within ±1e6.
- delays holds one number from 1 to 2048 for every sample.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `delays` | list of numbers | `[1, 1, 1.25, 1.5, 1.75, 2]` | at most 4096 items | the delay at every sample, in samples from 1 to 2048; as many as samples |
| `samples` | list of numbers | `[0, 6, 12, 6, 0, -6]` | at most 4096 items | the signal, 1 to 4096 values within ±1e6 |

## Output

| Field | Type |
|---|---|
| `steps` | list of records (c0, c1, c2, c3, from, n, part, value) |

## Complexity

**O(n) for n samples, with the same work for every delay**

Every sample costs the same, whether the delay stands still or races. Only the memory grows with the longest delay.

## Learning objectives

- Explain how a delay is cut into whole samples and a part, and what each of the two decides.
- Say why the four filters do not have to know the delay.
- Say which tones are read well between two samples, and which are not.

## Common misconceptions

- The cubic is not laid through the signal once; every output has a cubic of its own through the four samples around its place.
- A moving delay does more than shift the sound; while it changes, it also bends the pitch.
- More exact arithmetic does not remove the miss for high tones; four samples do not hold enough of them.

## Exercises

- **straight-line** · Leave out the two upper coefficients in the last line, run it and read which property the independent oracle names. The filters still give the right cubic, but nobody reads it.
- **check-lies** · Halve one of the fixed filters, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/farrow-interpolator) and run the request
below, one click of 16 delayed by a sample and a half. It comes out as -1, 9, 9, -1: these are the weights of a
place half-way. Change the third delay to 2 and only the third value changes.

```json input
{"samples":[16,0,0,0,0],"delays":[1.5,1.5,1.5,1.5,1.5]}
```

## What the independent oracle checks

- `delay-cut-in-two`: every step reads between the right two samples, at the part of the delay that is left
- `cubic-through-four-samples`: the cubic with the coefficients c0 to c3 goes through the four samples around the place
- `read-with-the-weights-of-the-delay`: every value is the four samples in the weights that belong to its delay

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over fractions, that four fixed filters and Horner's rule give what the weights of Lagrange give at every place, that the cubic goes through its four samples, that a signal is read exactly wherever the four samples are of one cubic and by how much a fourth power is missed, that the value does not jump where the whole part of the delay grows by one, that reading from the other side gives the same, that a whole delay gives back the samples, that no output depends on the delay at another sample, and that every reference case has the values stated. Nothing proves how far a tone is missed, that the slope is smooth, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Put four dots on squared paper and draw a smooth curve through them by hand. Ask for the height between the two in
the middle, first half-way, then at a quarter. The curve is drawn once; only the finger moves.

## Accessibility

The IDE shows the trace as a table, one row per sample with the place, the part, the four coefficients and the
value, so nothing depends on colour. The Step slider moves through the samples with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"delays":[1,1,1.25,1.5,1.75,2],"samples":[0,6,12,6,0,-6]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.farrow-interpolator) · [its plate](https://korczis.github.io/algoglyph/#/p/farrow-interpolator) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/farrow-interpolator?file=algorithms%2Ffarrow-interpolator%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"delays":[1,1,1.25,1.5,1.75,2],"samples":[0,6,12,6,0,-6]}' \| just capabilities invoke algoglyph.farrow-interpolator -` |
| HTTP | `POST /capabilities/algoglyph.farrow-interpolator/invoke` (`just capabilities http`) |
| MCP | `algoglyph_farrow-interpolator` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:b996eeb0a922005dc0e7e6f8b090536e645629c4a89b7bc89d64d96d80766462` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/farrow-interpolator/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:2fc54488815444c4b35429e0d32ea13f4b5141a460aee2147e95c693f237b833` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
