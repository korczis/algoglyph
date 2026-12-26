---
# Derived by `node scripts/i18n.mjs --write` from algorithms/ca-cfar (i18n/*.md, algorithm.rhai, contract.json), algorithms/ca-cfar/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: ca-cfar
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Cell-averaging CFAR detection

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/ca-cfar?file=algorithms%2Fca-cfar%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Finds what stands out of noise of unknown and changing strength, with the rate of false alarms chosen beforehand.

## Motivation

Whoever listens for signals hears noise most of the time, and never knows beforehand how loud it will be. A
fixed threshold needs somebody to keep setting it. This one sets itself, at every frequency and in every
moment, from what is heard right beside.

## How it works

Every power is compared with its own neighbours. `guard` cells to either side are left out, because a target spills into them; the `train` cells beyond are averaged and give the noise of the place. The mean is multiplied by a factor and is the threshold. In noise with exponentially distributed power the factor `m · (rate ^ (-1 / m) - 1)` for `m` neighbours lets a quiet cell through with the probability `false_alarm`, whatever the noise's strength. Near an end there are fewer neighbours, and the factor is taken for as many as there are. `steps` holds for every cell the mean `noise`, the count of `cells` in it, the `threshold` and whether the cell is a `hit`; `hits` lists the hits.

### Step by step

1. For a cell, leave out the guard cells to either side.
2. Average the powers of the neighbours beyond them.
3. Multiply by the factor for their count and for the rate of false alarms wanted.
4. The cell is a hit when its power is above that.

## Assumptions

- powers holds 2 to 4096 numbers from 0 to 1e12.
- guard is a whole number from 0 to 64 with at least 2 · guard + 2 powers, train a whole number from 1 to 32.
- false_alarm is from 1e-9 to 0.5.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `false_alarm` | number | `0.05` | from 1e-9, to 0.5 | the share of quiet cells that may pass, 1e-9 to 0.5 |
| `guard` | integer | `1` | from 0, to 64 | cells left out to either side, 0 to 64; there must be at least twice as many powers and two more |
| `powers` | list of numbers | `[1, 2, 1, 1, … 10 items]` | at most 4096 items | the power in every cell, 2 to 4096 values from 0 to 1e12, not in decibels |
| `train` | integer | `2` | from 1, to 32 | cells averaged to either side beyond the guard, 1 to 32 |

## Output

| Field | Type |
|---|---|
| `hits` | list of integers |
| `steps` | list of records (cells, hit, n, noise, threshold) |

## Complexity

**O(n · t) for n cells with t neighbours to a side; O(n) with running sums**

The script adds up every cell's neighbours anew, which costs their count each time but lets no rounding pile up.
With a running sum of all the powers each mean is a difference, and the count of neighbours costs nothing.

## Learning objectives

- Explain why the threshold is a multiple of the noise and not a level.
- Say what the guard cells are for.
- Tell how the count of neighbours trades a calm threshold for a sharp eye.

## Common misconceptions

- A constant rate of false alarms is not a rate of zero; it is chosen, and the hits hold it.
- The rate of targets found is not constant; it falls with their strength.
- More neighbours do not always help; where the noise changes they tell of another place.

## Exercises

- **no-guard** · Let the neighbours begin right beside the cell, run it and read which property the independent oracle names. The target's own skirt now counts as noise.
- **check-lies** · Say that nothing was found, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/ca-cfar) and run the request below. The
fifth cell stands at 40 over a threshold of 6.69 and is the only hit. The cell of 3 beside it is none. Set
`guard` to 0: the target is still found, but the noise around its neighbours now reads 11 and more.

```json input
{"powers":[1,2,1,1,40,3,1,2,1,1],"guard":1,"train":2,"false_alarm":0.05}
```

## What the independent oracle checks

- `threshold-from-the-neighbours`: every threshold is the factor of the rate asked for times the mean of the cells beyond the guard
- `hits-above-the-threshold`: the hits are exactly the cells whose power is above their threshold, in order

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over fractions, that multiplying every power by one number multiplies every threshold by it, that for a positive number the very same cells are then hits, that a cell's threshold does not depend on its own power, and that every reference case has factors that obey the law of the rate and the thresholds and hits stated. Nothing proves the law of the rate itself, which is a statement of probability about the noise, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Give the class a printed row of numbers with one large one, and two such rows from places of different noise.
Ask for one level that finds both. There is none; then ask what each could use instead.

## Accessibility

The IDE shows the trace as a table, one row per cell with the noise, the count of neighbours, the threshold and
whether it is a hit, so nothing depends on colour. The Step slider moves through the cells with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"false_alarm":0.05,"guard":1,"powers":[1,2,1,1,40,3,1,2,1,1],"train":2}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.ca-cfar) · [its plate](https://korczis.github.io/algoglyph/#/p/ca-cfar) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/ca-cfar?file=algorithms%2Fca-cfar%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"false_alarm":0.05,"guard":1,"powers":[1,2,1,1,40,3,1,2,1,1],"train":2}' \| just capabilities invoke algoglyph.ca-cfar -` |
| HTTP | `POST /capabilities/algoglyph.ca-cfar/invoke` (`just capabilities http`) |
| MCP | `algoglyph_ca-cfar` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:b70f9f2a47dd040e18c2fbabbd8665ad95449b3ead2ce456cd0681d75938c626` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/ca-cfar/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:caf9a4aea68f3ae459b957dbd1dc051ef702dc0b8de94182b09b59a5e8a7d02c` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
