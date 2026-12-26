---
# Derived by `node scripts/i18n.mjs --write` from algorithms/bilinear-transform (i18n/*.md, algorithm.rhai, contract.json), algorithms/bilinear-transform/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: bilinear-transform
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Bilinear transform

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/bilinear-transform?file=algorithms%2Fbilinear-transform%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

A filter made of coils and capacitors turned into one made of numbers, exact at one chosen frequency.

## Motivation

The best filters were found long before there were computers to run them. This is the bridge: a rule that turns
a drawing of coils and capacitors into a handful of numbers, and keeps what made the filter good.

## How it works

An analog filter is one polynomial in `s` over another: `above` over `below`, the constant coefficients first. A computer has no `s`; it has the delay by one sample, called q here. The rule of the trapezium joins them: s is (1 - q) over (1 + q), all over `pull`. `pull` is the tangent of pi times a frequency over the sample rate, and what the analog filter does at `s` of size 1 the digital one then does at that frequency. The fractions are cleared by going from the highest power down: what is there already is multiplied by 1 - q, and the next coefficient joins it with as many factors of `pull` (1 + q) as powers are done. `steps` holds both polynomials after every power, one place at a time; `top` and `low` are the last ones over the first coefficient of `low`: y = top[0] x + top[1] x' + ... - low[1] y' - ...

### Step by step

1. Choose the frequency that must stay in its place and take the tangent of its angle, the pull.
2. Start with the coefficients of the highest power, above and below.
3. Multiply what is there by 1 - q and add the next coefficient with one more factor of pull (1 + q) than before.
4. When all powers are taken, divide everything by the first coefficient below.

## Assumptions

- below holds 2 to 9 numbers from 0 to 1e6 with the last at least 1e-6, and above 1 to as many within ±1e6.
- pull is from 0.001 to 1000.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `above` | list of numbers | `[1]` | at most 9 items | the polynomial above the line, 1 to 9 coefficients within ±1e6, the constant first; no more than below |
| `below` | list of numbers | `[1, 1.4, 1]` | at most 9 items | the polynomial below the line, 2 to 9 coefficients from 0 to 1e6, the constant first, the last above 0 |
| `pull` | number | `0.5` | from 0.001, to 1000 | tan(pi · frequency / rate) for the frequency that s of size 1 goes to, 0.001 to 1000 |

## Output

| Field | Type |
|---|---|
| `low` | list of numbers |
| `steps` | list of records (low, place, power, top) |
| `top` | list of numbers |

## Complexity

**O(m²) for a filter of order m**

The work is done once, when the filter is made. Running it costs two multiplications for every power and sample,
and those do not depend on where the edge lies.

## Learning objectives

- Say what becomes of an integral when it is added up in trapezia.
- Explain why a filter that settles still settles after the transform.
- Choose the pull so that one frequency stays where it was.

## Common misconceptions

- The transform does not add an error to the strength; it moves the frequencies, and each keeps the strength it had.
- Only one frequency can be matched, not the whole curve.
- A higher rate does not remove the squeeze; it moves it up, out of the way.

## Exercises

- **one-sign-turned** · Take 1 + q for the powers of s below the line as well, run it and read which properties the independent oracle names. What is left below the line has no poles but at half the rate.
- **check-lies** · Say that the first power was never taken, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/bilinear-transform) and run the request
below, one resistor and one capacitor matched at a quarter of the rate. The answer is half of this sample plus
half of the last, with nothing fed back: the simplest filter there is. Set `pull` to 0.5 and a third of the last
value is fed back.

```json input
{"above":[1],"below":[1,1],"pull":1}
```

## What the independent oracle checks

- `coefficients-counted-out`: both polynomials are what the binomial theorem gives, over the first coefficient of low
- `sounds-like-the-analog-one`: at every frequency tried the digital filter does what the analog one does at the frequency that belongs to it
- `powers-taken-in-turn`: the trace holds both polynomials after every power, the highest first, one place at a time

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over fractions, that for every polynomial, every pull but nothing and every q but -1 the transformed polynomial at q is the first one at the s that belongs to it, times one factor that is the same above and below the line, that the number of coefficients stays, that every point to the left of the axis of the s plane goes inside the unit circle and the axis onto it, and that every reference case has the coefficients stated. Nothing proves that the pull is the tangent of a frequency's angle, how the other frequencies are squeezed, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Let the class add up a short row of numbers in trapezia by hand, then write the same as a rule with the sum
before. That rule is the transform of one over s.

## Accessibility

The IDE shows the trace as a table, one row per coefficient with its power, its place and both values, so
nothing depends on colour. The Step slider moves through the coefficients with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"above":[1],"below":[1,1.4,1],"pull":0.5}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bilinear-transform) · [its plate](https://korczis.github.io/algoglyph/#/p/bilinear-transform) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/bilinear-transform?file=algorithms%2Fbilinear-transform%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"above":[1],"below":[1,1.4,1],"pull":0.5}' \| just capabilities invoke algoglyph.bilinear-transform -` |
| HTTP | `POST /capabilities/algoglyph.bilinear-transform/invoke` (`just capabilities http`) |
| MCP | `algoglyph_bilinear-transform` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:2938db39dbe34ad7f4b0a54807baba5b881d6bbf59e62b21f8076624ddc446e1` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/bilinear-transform/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:8986f6b24c2fb4c8ee71cb190caacfbf918d12d14fa5e7bc34ef6d5c47b36c21` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
