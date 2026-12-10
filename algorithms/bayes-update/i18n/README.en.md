---
# Derived by `node scripts/i18n.mjs --write` from algorithms/bayes-update (i18n/*.md, algorithm.rhai, contract.json), catalogue/entries/bayes-update.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: bayes-update
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Bayesian updating on a grid

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/bayes-update?file=algorithms%2Fbayes-update%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

The rate of an event, learnt from what was seen: start from a Beta(a, b) prior over a grid of rates, multiply every cell by the likelihood of each observation (the rate for a 1, one minus it for a 0) and renormalise.

## Motivation

Decisions made under uncertainty are revised as evidence arrives: a failure rate, a click rate, the
chance that a coin is fair. Bayes' rule says how: multiply what you believed by how likely the new
observation was under each belief, then renormalise. Doing it on a grid of possible rates needs no
calculus, and the closed form of the conjugate prior gives an independent answer to check it against.

## How it works

The grid's posterior mean is checked against the closed form of the conjugate prior, (a + events) / (a + b + observations). Only the four arithmetic operations are used, and IEEE 754 rounds each of them correctly, so the numbers are the same on every machine; no transcendental function is called. `mean_by_step` is the posterior mean after each observation.

### Step by step

1. Choose the prior `Beta(a, b)` and lay a grid of `cells` rates from 0 to 1.
2. Give every cell its prior weight and renormalise so the weights sum to one.
3. For each observation, multiply every cell by its likelihood: the rate for a 1, one minus the rate for a 0.
4. Renormalise, and record the posterior mean, the weighted mean of the rates.
5. After the last observation the mean should equal `(a + events) / (a + b + seen)`, up to the grid's resolution.

## Assumptions

- a and b are integers 1..50 and cells an integer 3..1001, the package's declared bounds.
- observations is a list of at most 2000 zeros and ones.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `a` | integer | `2` | from 1, to 50 |  |
| `b` | integer | `2` | from 1, to 50 |  |
| `cells` | integer | `101` | from 3, to 1001 |  |
| `observations` | list of integers | `[1, 0, 0, 1, … 20 items]` | at most 2000 items |  |

## Output

| Field | Type |
|---|---|
| `closed_form_mean` | number |
| `events` | integer |
| `mean` | number |
| `mean_by_step` | list of numbers |
| `posterior` | list of numbers |
| `seen` | integer |

## Complexity

**one pass over the grid per observation**

The cost is one pass over the grid per observation, so n observations on m cells take n·m
multiplications. The grid's accuracy is not free: the posterior mean agrees with the closed form to
within two cells' width, 2/cells, which is why the contract declares that tolerance instead of
asking for equality.

## Learning objectives

- Apply Bayes' rule on a grid, multiplying every cell by the likelihood of what was seen and renormalising.
- Check a grid posterior against the closed-form Beta(a + events, b + non-events).
- See the prior's pull fade as evidence accumulates, every prior ending near the same curve, its width shrinking like 1/√n.

## Common misconceptions

- A prior is a fact about the data; it is a belief that the observations outweigh as they accumulate.
- A miss does not change the belief; it multiplies every rate by one minus itself, so low rates gain weight.
- A grid posterior is exact; it is the closed form only up to the grid's resolution.

## Exercises

- **wrong-likelihood** · Break the likelihood of a miss so it favours high rates, then run it and read which property the independent oracle names. The posterior is still a distribution.
- **check-lies** · The same broken likelihood with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/bayes-update), choose **Step**
and run the reference request below, then watch the posterior mean move with each observation. Then
set the prior to a=20, b=5 and feed three misses: a strong prior moves slowly. Finally lengthen the
observations and see every prior end near the same curve.

```json input
{"a":2,"b":2,"cells":101,"observations":[1,0,0,1,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1,0]}
```

## What the independent oracle checks

- `counts-match-observations`: events is the number of ones and seen the number of observations
- `posterior-is-a-distribution`: the posterior has one weight per cell, none negative, summing to one
- `mean-is-the-grid-mean`: mean is the posterior-weighted mean of the grid rates i/(cells-1)
- `mean-matches-closed-form`: the posterior mean equals the conjugate closed form (a + events)/(a + b + seen) within two cells
- `mean-by-step-matches-closed-form`: the mean after every observation equals the closed form of that prefix, within two cells

## Formal verification

No formal model.

There is no Lean file for bayes-update; nothing here is formally proved. The Rhai is conformance-tested against the conjugate closed form with a declared tolerance of two grid cells.

## Teaching notes

Ask learners to predict whether the mean rises or falls with each observation before they step.
The first broken exercise gives a miss the likelihood of a hit: the posterior is still a proper
distribution, so only the independent comparison with the conjugate closed form exposes it. Say aloud
that there is no Lean proof for this package: it is conformance-tested against the closed form with
a declared tolerance, which is a weaker claim than a proof.

## Accessibility

The picture is one polyline of the posterior mean after each observation, scaled from 0 to 1, and a
caption under it states the observation number and the mean as a number with four decimals. Nothing
is said by colour alone. The result's `mean_by_step` holds the same values as data, so a screen reader
can follow the belief observation by observation. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"a":2,"b":2,"cells":101,"observations":[1,0,0,1,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1,0]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bayes-update) · [its plate](https://korczis.github.io/algoglyph/#/p/bayes-update) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/bayes-update?file=algorithms%2Fbayes-update%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"a":2,"b":2,"cells":101,"observations":[1,0,0,1,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1,0]}' \| just capabilities invoke algoglyph.bayes-update -` |
| HTTP | `POST /capabilities/algoglyph.bayes-update/invoke` (`just capabilities http`) |
| MCP | `algoglyph_bayes-update` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:1241feb716c33640e92d573d51b5c3bcf3412b4e1edc1cdbace02ad3ac95b00e` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:3600bf42e93098ed2662dbdf4aba8b917985b7c9ecfa48b71727100a3e994468` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
