---
# Derived by `node scripts/i18n.mjs --write` from algorithms/ach-matrix (i18n/*.md, algorithm.rhai, contract.json), algorithms/ach-matrix/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: ach-matrix
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Analysis of competing hypotheses

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/ach-matrix?file=algorithms%2Fach-matrix%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Rank rival hypotheses by the weighted evidence that contradicts each: every cell rates one item of evidence against one hypothesis, a cell rated inconsistent counts against its hypothesis, and the hypothesis with the least against it leads.

## Motivation

A payment is missing: theft, a mistake or a delay at the bank? Whoever likes one explanation finds
evidence for it, and most of that evidence fits the others too. Richards Heuer, who taught analysts at
the CIA, turned the question around: write every explanation down, rate all the evidence against each,
and keep the one with the least against it.

## How it works

`cells[e][h]` is −2 (II, very inconsistent), −1 (I), 0 (N, neutral), 1 (C) or 2 (CC, very consistent), and `weights[e]` the item's credibility and relevance. An I adds the weight to the hypothesis's `inconsistency`, an II twice the weight, and N, C and CC add nothing, so evidence that fits is never counted in favour. Weights go in steps of 0.5, which keeps every score exact and a tie a tie.

Hypotheses are numbered from 0 in column order. `ranking` lists them from least to most contradicted, equal scores in column order; `place` is 1 plus the number of hypotheses strictly less contradicted, so tied hypotheses share a place, and `least_contradicted` lists all that share the first. `lead` is the runner-up's score minus the leader's. `diagnosticity` is each item's highest rating minus its lowest: an item at 0 rates every hypothesis alike, cannot tell them apart, and is counted in `rated_alike`. Row r of `running` holds the scores over the first r items. `steps` has one row per item: its diagnosticity, and who leads after it and by how much, the first of equal leaders.

### Step by step

1. Write the rival hypotheses across the top and the items of evidence down the side.
2. Give each item a weight for how credible and relevant it is.
3. Rate each item against each hypothesis, from very inconsistent (II) to very consistent (CC).
4. For each hypothesis add the weight of every I and twice the weight of every II. Add nothing for the rest.
5. Rank the hypotheses from the lowest score. Equal scores share a place.
6. Look for the items the ranking hangs on, and for evidence that would refute the leader.

```math
S_h = \sum_{e:\,\mathrm{I}} w_e + 2 \sum_{e:\,\mathrm{II}} w_e
```

The score S of the hypothesis h is the weight w of every item rated I against it, and twice the weight
of every item rated II.

## Assumptions

- cells holds 1 to 100 rows of the same length, 2 to 12, with integers from −2 to 2, and weights one number per row, 0.5 to 100 in steps of 0.5.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `cells` | [array] | `[[0,1,0,-1], [1,1,2,-1], [-1,0,-1,-1], [-2,-1,1,0], … 12 items]` | at most 100 items | one row per item of evidence, one rating per hypothesis (2 to 12): −2 II, −1 I, 0 N, 1 C, 2 CC |
| `weights` | list of numbers | `[0.5, 1, 1.5, 0.5, … 12 items]` | at most 100 items | one weight per item of evidence, credibility × relevance: 0.5 to 100 in steps of 0.5 |

## Output

| Field | Type |
|---|---|
| `diagnosticity` | list of integers |
| `hypotheses` | integer |
| `inconsistency` | list of numbers |
| `items` | integer |
| `lead` | number |
| `least_contradicted` | list of integers |
| `place` | list of integers |
| `ranking` | list of integers |
| `rated_alike` | integer |
| `running` | [array] |
| `steps` | list of records (diagnosticity, item, lead, leader) |

## Complexity

**O(evidence × hypotheses) to score and rank**

Every cell is read once, so the work is the size of the matrix, and ranking a dozen hypotheses costs
nothing beside it. The expensive part is human: a matrix of ten items and four hypotheses asks for
forty honest judgements.

## Learning objectives

- Rank rival hypotheses by the weighted evidence that contradicts each, not by the evidence that fits it.
- Recognise an item rated alike for every hypothesis as evidence with no diagnostic value.
- Read the least contradicted hypothesis as a candidate to test further, and report equal scores as a tie.

## Common misconceptions

- The hypothesis with the most evidence in its favour wins; evidence that fits it may fit its rivals as well, so only what contradicts a hypothesis counts.
- Every item of evidence helps; one that is rated alike for every hypothesis changes no place, however credible it is.
- The leader is the truth; it is the hypothesis least contradicted so far, and one missing or misleading item can change it.

## Exercises

- **count-what-fits** · Let evidence that fits a hypothesis pay its score back, then run it and read which properties the independent oracle names. Which hypothesis leads now, and what contradicts it?
- **ties-backwards** · Let a hypothesis pass others with an equal score. No score changes; what does the ranking now say about hypotheses nothing tells apart?
- **check-lies** · The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/ach-matrix) and run the request
below. Hypothesis 1 has three items very much in its favour and one against it, and it ends last. Now
change the last row to `[-2,-2,-2]`: every score rises by 2 and the leader stays, but hypothesis 1 now
shares its place, because that item no longer tells anybody apart.

```json input
{"weights":[1,1,1,1],"cells":[[0,2,0],[0,2,0],[0,2,-1],[0,-2,0]]}
```

## What the independent oracle checks

- `scores-rebuilt-by-column`: the score of a hypothesis is the weight of what is rated I against it and twice the weight of what is rated II
- `ranked-by-least-against`: the ranking goes from the least contradicted, equal scores share a place, and the lead is the gap to the runner-up
- `evidence-spread-measured`: the diagnosticity of an item is the spread of its ratings, and the items with none are counted
- `running-trace-replays`: the running scores are those of every prefix of the evidence, and each row names their leader and its lead

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that the order of the evidence and an item rated alike for every hypothesis change no place, and that an item most against a hypothesis never improves it, and states the scores and the ranking of each reference case; nothing proves that algorithm.rhai computes that model.

## Teaching notes

Give a class a short case and let each group defend one explanation, then fill one matrix together.
Rows where all ratings agree are the lesson: they feel like proof and decide nothing. The first broken
exercise counts evidence in favour and turns the ranking around; the second only reverses ties, which
matters as soon as somebody reads the first of two equal hypotheses as the winner.

## Accessibility

The trace is a table with one row per item: its diagnosticity, the leader after it and the lead. Every
cell of the plate is a button with its rating written as II, I, N, C or CC, so colour is never the only
sign, and the keyboard reaches all of them.

## Run it

The reference request, as the package runs it:

```json input
{"cells":[[0,1,0,-1],[1,1,2,-1],[-1,0,-1,-1],[-2,-1,1,0],[-1,-2,0,0],[1,-2,0,-1],[-1,1,2,-1],[-2,-1,0,1],[-1,1,2,1],[1,-1,2,-1],[1,1,1,1],[1,1,1,0]],"weights":[0.5,1,1.5,0.5,1,1.5,1,1.5,1.5,0.5,1.5,0.5]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.ach-matrix) · [its plate](https://korczis.github.io/algoglyph/#/p/ach-matrix) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/ach-matrix?file=algorithms%2Fach-matrix%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"cells":[[0,1,0,-1],[1,1,2,-1],[-1,0,-1,-1],[-2,-1,1,0],[-1,-2,0,0],[1,-2,0,-1],[-1,1,2,-1],[-2,-1,0,1],[-1,1,2,1],[1,-1,2,-1],[1,1,1,1],[1,1,1,0]],"weights":[0.5,1,1.5,0.5,1,1.5,1,1.5,1.5,0.5,1.5,0.5]}' \| just capabilities invoke algoglyph.ach-matrix -` |
| HTTP | `POST /capabilities/algoglyph.ach-matrix/invoke` (`just capabilities http`) |
| MCP | `algoglyph_ach-matrix` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:42577f548a0704bcf9658e975653b946777be2286dbfc62a541dd18a8e4eb18f` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/ach-matrix/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:a9d8f728f1057f74a4fa04d9b0ec3d23d432c4cd8f342f888b7f9a3413120ae6` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
