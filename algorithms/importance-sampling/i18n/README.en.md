---
# Derived by `node scripts/i18n.mjs --write` from algorithms/importance-sampling (i18n/*.md, algorithm.rhai, contract.json), algorithms/importance-sampling/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: importance-sampling
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Importance sampling

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/importance-sampling?file=algorithms%2Fimportance-sampling%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

An average over one distribution, found by drawing from another and weighing what comes.

## Motivation

Rare faults in a radio link, light that finds a small window in a dark room, the losses of a bad year: what
matters hardly ever happens. A computer can make it happen often, as long as it writes down by how much.

## How it works

Each entry has a value, a weight in the distribution asked about, `target`, and one in the distribution drawn from, `proposal`. Every number of `uniforms` draws an entry by the proposal. The entry counts with its chance in the target over its chance in the proposal: what is drawn too often counts for less, what is drawn too rarely for more. The mean of weight times value is `estimate`. `normalised` divides by the sum of the weights instead of their number, which also works when the target's total is not known. `effective` says how many draws of equal weight these are worth, and `error` is the standard error of the estimate. `steps` holds for every draw the entry, its value and weight, and the estimate up to there.

### Step by step

1. Choose a proposal that can give all that the target can, and often gives what matters.
2. Draw an entry by the proposal.
3. Weigh it: its chance in the target over its chance in the proposal.
4. Average weight times value over all draws.
5. Look at the effective number of draws before you believe the result.

```math
w(x) = \frac{p(x)}{q(x)}, \qquad \hat{\mu} = \frac{1}{n} \sum_{k=1}^{n} w(x_k)\,f(x_k)
```

The weight w of an entry is its chance p in the target over its chance q in the proposal. The estimate
is the mean of weight times value f over the n draws.

## Assumptions

- values holds 1 to 1024 numbers within ±1e6; target and proposal as many from 0 to 1e9, not all 0, the proposal above 0 wherever the target is.
- uniforms holds 1 to 4096 numbers from 0 to just under 1.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `proposal` | list of numbers | `[1, 1, 1, 1]` | at most 1024 items | its weight in the distribution drawn from; above 0 wherever the target is |
| `target` | list of numbers | `[50, 30, 18, 2]` | at most 1024 items | the weight of every entry in the distribution asked about, 0 to 1e9, not all 0; they need not add up to 1 |
| `uniforms` | list of numbers | `[0.1, 0.4, 0.6, 0.8, … 8 items]` | at most 4096 items | one number from 0 to just under 1 for each draw, 1 to 4096 |
| `values` | list of numbers | `[0, 0, 0, 1]` | at most 1024 items | the value of every entry, 1 to 1024 numbers within ±1e6 |

## Output

| Field | Type |
|---|---|
| `effective` | number |
| `error` | number |
| `estimate` | number |
| `normalised` | number |
| `steps` | list of records (entry, estimate, value, weight) |

## Complexity

**O(n · m) for n draws from m entries by a walk along the sums; O(n + m) with a table**

A draw costs what the proposal costs, plus one division. The gain is in the number of draws: for a chance of
three in a hundred thousand, one well placed draw is worth about seven thousand plain ones.

## Learning objectives

- Explain why the weight is the chance asked about over the chance drawn with.
- Choose a distribution to draw from for a rare event.
- Read the effective number of draws and say when it warns.

## Common misconceptions

- Drawing from the wrong distribution does not bias the answer; the weights take it back exactly.
- The best distribution to draw from is not the one asked about.
- A small standard error is no proof; when the heavy draws have not come yet, the error does not know of them.

## Exercises

- **weight-upside-down** · Turn the ratio of the weight round, run it and read which property the independent oracle names. What is drawn too often then counts even more.
- **check-lies** · Count every draw as worth a whole one in the effective number, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/importance-sampling) and run the
request below. The last entry has 2 chances in 100, but every entry is drawn alike. In eight draws it comes
twice, with a weight of 0.08 each, and the estimate is 0.02: exact by luck, since every entry came twice. The
eight draws are worth 5.36 of equal weight.

```json input
{"values":[0,0,0,1],"target":[50,30,18,2],"proposal":[1,1,1,1],"uniforms":[0.1,0.4,0.6,0.8,0.9,0.2,0.7,0.3]}
```

## What the independent oracle checks

- `drawn-by-the-proposal`: every number draws the entry on whose piece of the line it lies
- `weighed-by-the-ratio`: every draw has the value of its entry and counts with its chance in the target over that in the proposal
- `figures-of-the-draws`: the estimate, all along and at the end, the normalised one, the effective number and the error are those of the draws

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over fractions that walks to the entry, adds up the draws and ends in the figures as the script does, for any input the script accepts: that a number from 0 to 1 leads to an entry exactly on one span, as long as the entry's chance in the proposal; that the figures of a run are those of the entries so picked and the effective number is at most that of the draws; that over any number of draws with these chances, each independent of the others, the estimate is on average the average of the values over the target, whatever the proposal, and its squared error on average that of a single draw over the number of draws; that where every draw adds the same, that is the truth, and that a proposal which does so exists exactly when the values the target can give are all 0, all above 0 or all below 0; and that every reference case has the entries and the figures stated. Nothing proves that the numbers given are even and independent, that the normalised estimate comes near the truth, that the standard error is right on average, anything about the running estimates or about rounding, or that the Rhai script computes this model.

## Teaching notes

Ask a class for the share of left-handers in a school by asking only one club full of them. Let the pupils
find what they must know about the club to mend the answer, and what no mending helps against: a group that is
not in the club at all.

## Accessibility

The IDE shows the trace as a table, one row per draw with the entry, its value, its weight and the estimate so
far, so nothing depends on colour. The Step slider moves through the draws with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"proposal":[1,1,1,1],"target":[50,30,18,2],"uniforms":[0.1,0.4,0.6,0.8,0.9,0.2,0.7,0.3],"values":[0,0,0,1]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.importance-sampling) · [its plate](https://korczis.github.io/algoglyph/#/p/importance-sampling) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/importance-sampling?file=algorithms%2Fimportance-sampling%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"proposal":[1,1,1,1],"target":[50,30,18,2],"uniforms":[0.1,0.4,0.6,0.8,0.9,0.2,0.7,0.3],"values":[0,0,0,1]}' \| just capabilities invoke algoglyph.importance-sampling -` |
| HTTP | `POST /capabilities/algoglyph.importance-sampling/invoke` (`just capabilities http`) |
| MCP | `algoglyph_importance-sampling` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:88050df934b8136d3b5c66ceadc5df55472ba495cd849ea6cffeebc6a7ce1da3` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/importance-sampling/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:8a585338aa94d1f8244174621258b954de869564ec7ff2ee3eb830dcb89e1e60` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
