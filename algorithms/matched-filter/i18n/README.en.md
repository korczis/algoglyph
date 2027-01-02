---
# Derived by `node scripts/i18n.mjs --write` from algorithms/matched-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/matched-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: matched-filter
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Matched filter

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/matched-filter?file=algorithms%2Fmatched-filter%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Lays a known pulse over the signal at every place and finds the one where it fits best, in noise too.

## Motivation

Whoever knows what to listen for hears it in more noise. This is that saying as arithmetic, with a proof that
nobody can listen better.

## How it works

The pulse is known, its place and its strength are not. At every place `at` where it fits in, its samples are multiplied with those of the signal and added up: the score. Noise adds up at random and mostly cancels; the pulse adds up in step with itself, to its whole energy. No other filter raises a pulse further out of even noise. The answer is the place whose score is largest in size, the first on a tie. The score there over the energy of the pulse is its strength, `amplitude`; below zero the pulse stands upside down, which is how a biphase bit says nought. `left` is the energy that remains when the pulse is taken off at that strength. `steps` holds every place with its score and the best place so far.

### Step by step

1. Work out the energy of the pulse, the sum of its squares.
2. Lay the pulse over the signal, multiply sample by sample and add up: the score of the place.
3. Keep the place if its score is larger in size than the best so far, and move on by one sample.
4. Divide the best score by the energy. That is the strength of the pulse, below zero if it is upside down.

```math
E = \sum_i p_i^2, \qquad s_k = \sum_i p_i x_{k+i}, \qquad a = \frac{s_b}{E}
```

The energy E adds up the squares of the pulse. The score s of the place k is the pulse times the signal
under it, added up. The strength a is the score of the best place b over the energy.

## Assumptions

- pulse holds 1 to 64 numbers and samples as many or more, up to 1024, all within ±1e6.
- One sample of the pulse is at least 0.001 in size.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `pulse` | list of numbers | `[1, 1, 1, -1, -1, -1]` | at most 64 items | the pulse as it was sent, 1 to 64 samples within ±1e6, one of them at least 0.001 in size |
| `samples` | list of numbers | `[0.4, -0.3, -1.2, -0.7, … 10 items]` | at most 1024 items | the signal, 1 to 1024 samples within ±1e6, no fewer than the pulse has |

## Output

| Field | Type |
|---|---|
| `amplitude` | number |
| `at` | integer |
| `energy` | number |
| `left` | number |
| `steps` | list of records (at, best, score) |

## Complexity

**O(n · m) for n samples and a pulse of m**

Every place costs one multiplication for every sample of the pulse. For a long pulse the same scores come cheaper
through a Fourier transform. For a flat pulse a running sum does it with no multiplication at all.

## Learning objectives

- Work out the score of a pulse at a place by hand and say what it is made of.
- Explain why noise grows more slowly in the score than the pulse does.
- Say why no other filter lifts the pulse further out of even noise.

## Common misconceptions

- The filter does not give the pulse back in its old shape; what comes out has another shape and one high point.
- A pulse upside down is not missed; its score is as large and below zero.
- Twice the loudness at half the length does not give the same score over noise; what counts is the energy.

## Exercises

- **pulse-turned-round** · Lay the pulse over the signal the wrong way round, last sample first, run it and read which properties the independent oracle names. A convolution does this unless the pulse is turned round first.
- **check-lies** · Say that no place was tried, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/matched-filter) and run the request below, a
biphase bit upside down in some noise. It is found at sample 2 with a strength of -2.5: the bit is a nought. Turn the
signs of the pulse and only the sign of the answer changes.

```json input
{"samples":[1,-1,-2,-3,2,3,0,1],"pulse":[1,1,-1,-1]}
```

## What the independent oracle checks

- `scores-by-quarter-squares`: the trace holds every place in turn with the score that quarter squares give
- `largest-score-first-place`: the place found is the first whose score is largest in size, and so is the best so far at every step, in the scores the trace holds
- `least-is-left`: the strength leaves less of the signal than a little more or less would, and left is what it leaves

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model of the whole run over fractions, that after every place the loop holds the first of the places so far whose score is largest in size; that the pulse taken off the signal at the place found, at the strength given, leaves no more than at any other place and any other strength; that the squared answer of any filter to the pulse is at most the energy of the filter times the energy of the pulse, and reaches it only for the pulse itself, louder, softer or turned over; that the score of a pulse in noise is the sum of both scores; and that every reference case has the scores, the best places, the place, the strength and the rest stated. Nothing proves that the power of the noise goes with the energy of the filter, that a pulse is found in noise, anything about a pulse changed on its way or about rounding, or that the Rhai script computes this model.

## Teaching notes

Write a short pulse on a strip of paper and a longer signal on another. Let the class slide one along the other and
work out a score at every place. Then let them look for a strip of the same energy that scores more.

## Accessibility

The IDE shows the trace as a table, one row per place with its score and the best place so far, so nothing depends on
colour. The Step slider moves through the places with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"pulse":[1,1,1,-1,-1,-1],"samples":[0.4,-0.3,-1.2,-0.7,-1.4,0.8,1.3,0.9,0.2,-0.5]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.matched-filter) · [its plate](https://korczis.github.io/algoglyph/#/p/matched-filter) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/matched-filter?file=algorithms%2Fmatched-filter%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"pulse":[1,1,1,-1,-1,-1],"samples":[0.4,-0.3,-1.2,-0.7,-1.4,0.8,1.3,0.9,0.2,-0.5]}' \| just capabilities invoke algoglyph.matched-filter -` |
| HTTP | `POST /capabilities/algoglyph.matched-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_matched-filter` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:acd5c0330016e010f8d7b10b3810e6896a49a6a5a700f27ebe54186ac5b7d60b` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/matched-filter/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:14480bea49bdf2862c5b6e84e4b1e7077371ec5b2d73d0819b17c001217e8013` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
