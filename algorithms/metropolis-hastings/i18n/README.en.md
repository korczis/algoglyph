---
# Derived by `node scripts/i18n.mjs --write` from algorithms/metropolis-hastings (i18n/*.md, algorithm.rhai, contract.json), algorithms/metropolis-hastings/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: metropolis-hastings
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Metropolis–Hastings algorithm

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/metropolis-hastings?file=algorithms%2Fmetropolis-hastings%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

A walk that asks at every step whether to go or to stay, and so visits each place as often as it weighs.

## Motivation

Physicists wanted the average over all the ways in which particles can lie in a box. There are far too many to go
through, and most of them hardly ever occur. A walk that prefers the likely ones just as much as they are likely
turns the average over all into an average along the way.

## How it works

The states stand in a ring, each with its weight in `weights`; the weights need not add up to 1. A step takes two of `uniforms`. The first proposes the neighbour: the right one if it is below `right`, else the left one. Then the walk compares two flows: the weight here times the chance to propose this step, and the weight there times the chance to propose the way back. If the flow back is the larger, the step is taken. If not, it is taken with the ratio of the two as its `chance`, which the second number decides. A step not taken counts as one more visit here. `steps` holds each proposal with its chance and whether it was taken, `visits` how often the walk stood on every state after a step, and `moves` how many steps were taken.

### Step by step

1. Propose a neighbour with the first number.
2. Work out the flow there, weight here times chance to propose it, and the flow back.
3. If the flow back is at least as large, go. Else go when the second number is below the ratio of the two.
4. Count the state the walk is on, whether it moved or not.

```math
\alpha = \min \left( 1, \frac{w_j q_{ji}}{w_i q_{ij}} \right)
```

The chance α to go from the state i to its neighbour j is the flow back over the flow there, and at most
one. A flow is the weight w of a state times the chance q to propose the other from it.

## Assumptions

- weights holds 2 to 1024 numbers, each 0 or from 1e-6 to 1e6, and start is a state whose weight is above 0.
- right is from 0.01 to 0.99.
- uniforms holds an even count of at most 8192 numbers from 0 to just under 1.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `right` | number | `0.5` | from 0.01, to 0.99 | the chance to propose the right neighbour, 0.01 to 0.99; else it is the left one |
| `start` | integer | `0` | from 0, to 1023 | the state the walk begins on, counted from 0; its weight is above 0 |
| `uniforms` | list of numbers | `[0.25, 0.5, 0.25, 0.75, … 12 items]` | at most 8192 items | two numbers from 0 to just under 1 for each step, an even count of at most 8192 |
| `weights` | list of numbers | `[1, 2, 4, 1]` | at most 1024 items | the weight of every state around the ring, 2 to 1024 numbers, each 0 or from 1e-6 to 1e6 |

## Output

| Field | Type |
|---|---|
| `moves` | integer |
| `steps` | list of records (chance, from, taken, to) |
| `visits` | list of integers |

## Complexity

**O(1) for every step; how many steps are enough depends on the weights and is not known beforehand**

A step costs two looks at the weights, however many states there are. The number of steps is another matter: it
grows with the time the walk needs to cross from one heavy region to another, and that can be very long.

## Learning objectives

- Work out the chance of a step from two weights and two proposal chances.
- Explain why a step not taken still counts as a visit.
- Tell from the walk whether the longest step is too short or too long.

## Common misconceptions

- The walk does not climb to the top and stay; it goes down as often as the weights ask for.
- The visits are not independent draws; neighbours in the walk are alike, so many steps are worth few draws.
- A high share of steps taken is not a good sign by itself; steps that are too short are nearly all taken and lead nowhere.

## Exercises

- **forget-the-way-back** · Leave the way back out of the comparison and take the weights alone. Run it with a push to the right and read which property the independent oracle names. This is the rule of 1953, which holds only when both ways are alike.
- **check-lies** · Count only the steps that were taken, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/metropolis-hastings) and run the request
below, a ring of the weights 1, 2, 4 and 1. The first two steps go uphill and are taken. The third wants to go from
the weight 4 down to 1, has the chance 0.25, and its number 0.5 refuses it. After six steps the visits are 0, 3, 3
and 0. Set `right` to 0.75 and see how the chances change though the weights do not.

```json input
{"weights":[1,2,4,1],"right":0.5,"start":0,"uniforms":[0.25,0.5,0.25,0.75,0.25,0.5,0.75,0.25,0.75,0.75,0.25,0.125]}
```

## What the independent oracle checks

- `proposals-to-a-neighbour`: every step sets out where the last one ended and proposes the neighbour its first number names
- `chance-from-the-weights`: a step has the chance that balances it against the way back, and its second number decides
- `visits-count-every-step`: visits counts the state after every step, taken or not, and moves the steps taken

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over fractions, every ring, all weights not below 0 and every chance to propose the right neighbour, that of two flows let through by the chance exactly as much goes one way as the other, namely the smaller of the two, that one step of the walk itself, counted over all pairs of evenly spread numbers of a grid that every chance divides, keeps walkers standing on the ring as the weights say, that every ring has such grids, that a walk with both proposals possible never comes to a state of weight 0, and that every reference case goes through the states stated with the chances stated. Nothing proves that a walk from one start comes to the weights or how long it takes, that the weights are kept by numbers drawn otherwise, anything about the counts of visits, about rounding or about the walk of the picture, or that the Rhai script computes this model.

## Teaching notes

Put chairs in a ring with sweets on them, one to six each. A pupil walks by coin and die: up always, down only
when the die allows it. Let the class tally where the pupil stands after every throw and compare with the sweets.

## Accessibility

The IDE shows the trace as a table, one row per step with where from, where to, the chance and whether it was
taken, and `visits` as a list of numbers, so nothing depends on colour. The Step slider moves through the steps
with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"right":0.5,"start":0,"uniforms":[0.25,0.5,0.25,0.75,0.25,0.5,0.75,0.25,0.75,0.75,0.25,0.125],"weights":[1,2,4,1]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.metropolis-hastings) · [its plate](https://korczis.github.io/algoglyph/#/p/metropolis-hastings) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/metropolis-hastings?file=algorithms%2Fmetropolis-hastings%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"right":0.5,"start":0,"uniforms":[0.25,0.5,0.25,0.75,0.25,0.5,0.75,0.25,0.75,0.75,0.25,0.125],"weights":[1,2,4,1]}' \| just capabilities invoke algoglyph.metropolis-hastings -` |
| HTTP | `POST /capabilities/algoglyph.metropolis-hastings/invoke` (`just capabilities http`) |
| MCP | `algoglyph_metropolis-hastings` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:ec23e1f6260b05438a30f14eab825df8b091d63807722650290f8cf98a3d4e82` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/metropolis-hastings/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:56370a2f4cf8cf3e00d21e09301940772ea31eff6a5c1b7afdc883d2d510a8ed` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
