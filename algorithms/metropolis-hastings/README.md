---
id: metropolis-hastings
title: Metropolis–Hastings algorithm
taxonomy: inference/sampling
status: live
engine: stochastic
schema: algoglyph.entry/v2
sources:
  - id: metropolis-equation-1953
    ref: 'Section II: the move that is always made when the energy falls and otherwise with the chance exp(-ΔE/kT), and the old place counted again when it is not'
    purpose: history
  - id: hastings-markov-1970
    ref: 'Section 2.2: the chance for proposals that are not alike both ways'
    purpose: algorithm-reference
tags:
  - mcmc
  - acceptance
  - markov-chain
complexity: O(1) for every step; how many steps are enough depends on the weights and is not known beforehand
interaction: Shorten the longest step and the walk stays on one hill for ages. Push the proposals to the right and switch the correction off, and the walk settles where the push drives it.
motivation: A curve over many dimensions can often be computed at any one point and nowhere summed. Its area is out of reach, and a box around it is nearly all empty. A walk needs neither; it only compares the place it is on with the next one.
bounds:
  model: looks at the weights for one step
  best: '2'
  worst: '2'
relations:
  - type: related_to
    target: simulated-annealing
    reason: The same rule while the hills grow steeper, used to find the highest place instead of visiting all by weight.
  - type: related_to
    target: rejection-sampling
    reason: It throws refused tries away and its values do not depend on one another; here a refusal counts the old place again.
pedagogy:
  difficulty: intermediate
  objectives:
    - Work out the chance of a step from two weights and two proposal chances.
    - Explain why a step not taken still counts as a visit.
    - Tell from the walk whether the longest step is too short or too long.
  misconceptions:
    - The walk does not climb to the top and stay; it goes down as often as the weights ask for.
    - The visits are not independent draws; neighbours in the walk are alike, so many steps are worth few draws.
    - A high share of steps taken is not a good sign by itself; steps that are too short are nearly all taken and lead nowhere.
  exercises:
  - id: forget-the-way-back
    prompt: Leave the way back out of the comparison and take the weights alone. Run it with a push to the right and read which property the independent oracle names. This is the rule of 1953, which holds only when both ways are alike.
    input: { weights: [1, 1, 1], right: 0.75, start: 0, uniforms: [0.5, 0.5, 0.5, 0.25, 0.875, 0.875] }
    mutations:
    - { find: '* if rightward { 1.0 - input.right } else { input.right };', replace: '* forth;' }
    violates: [chance-from-the-weights]
  - id: check-lies
    prompt: Count only the steps that were taken, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { weights: [1, 2, 4, 1], right: 0.5, start: 0, uniforms: [0.25, 0.5, 0.25, 0.75, 0.25, 0.5] }
    mutations:
    - { find: 'visits[here] += 1;', replace: 'if taken { visits[here] += 1; }' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [visits-count-every-step]
algorithm:
  properties:
    deterministic: true
    online: true
  preconditions:
    - The walk starts on a state whose weight is above 0.
  invariants:
    - Between any two neighbours as much flows one way as the other when the states are filled by weight.
  limitations:
    - The first steps still remember the start and are often left out of the count.
    - Two hills with a wide empty valley between them may be crossed so rarely that one of them is missed.
    - Nothing in the walk itself says for certain that it has gone on long enough.
experiments:
  - id: short-steps
    title: Steps that are too short
    params: { stride: 0.25 }
    observe: Nearly every proposal is taken, and yet the share on the left is far off; the walk crosses the valley too rarely.
  - id: pushed
    title: A push to the right, corrected
    params: { right: 0.8 }
    observe: Four proposals in five go right, fewer are taken, and the histogram still fits the hills.
  - id: pushed-uncorrected
    title: The same push without the correction
    params: { right: 0.8, corrected: false }
    observe: The share on the left falls from about 41 to about 12 in a hundred; the walk now fits another curve.
claims:
  - id: left-hill-by-its-area
    statement: A walk of 50,000 steps, each up to 4 long, spends on the left hill the share of its steps that the hill has of the area, within three points in a hundred.
    readout: On the left hill (measured)
    expect: { against: Of the area on the left, tolerance: 3 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: weights-around-the-ring, statement: 'weights holds 2 to 1024 numbers, each 0 or from 1e-6 to 1e6, and start is a state whose weight is above 0.' }
  - { id: chance-of-the-right, statement: 'right is from 0.01 to 0.99.' }
  - { id: two-numbers-a-step, statement: 'uniforms holds an even count of at most 8192 numbers from 0 to just under 1.' }
  oracle: log-of-the-flows
  properties:
  - proposals-to-a-neighbour
  - chance-from-the-weights
  - visits-count-every-step
  trace:
    path: steps
    adapter: steps-around-the-ring
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over fractions, every ring, all weights not below 0 and every chance to propose the right neighbour, that of two flows let through by the chance exactly as much goes one way as the other, namely the smaller of the two, that one step of the walk itself, counted over all pairs of evenly spread numbers of a grid that every chance divides, keeps walkers standing on the ring as the weights say, that every ring has such grids, that a walk with both proposals possible never comes to a state of weight 0, and that every reference case goes through the states stated with the chances stated. Nothing proves that a walk from one start comes to the weights or how long it takes, that the weights are kept by numbers drawn otherwise, anything about the counts of visits, about rounding or about the walk of the picture, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.MetropolisHastings
      title: Metropolis–Hastings algorithm, the reference cases stated to Lean
      statement: 'Answers {weights} {right_of} {start} {grid} {picks} {states} {nums} {dens}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: ' * if rightward { 1.0 - input.right } else { input.right };', replace: ';' }
    editViolates: chance-from-the-weights
    editLabel: the flow of the way back
    stepWord: Step
    lieViolates: [visits-count-every-step]
---

A king wants to visit the towns of a ring road, each as often as it has people. He has no list of them. In every town he can ask how many live there and how many live in the next one, and that is all he needs.

**The rule.** He tosses a coin for left or right. If more people live there, he goes. If fewer do, he goes with the chance of there over here: to a town half as large, one time in two. If he does not go, he stays another day, and that day counts.

**Why it works.** Look at two neighbours, one with twice the people of the other. Suppose he has been there twice as often. From the small one he always leaves for the large one when the coin says so. From the large one he follows the coin only every other time, but he has twice the days to do it. As many trips go one way as the other, so nothing changes any more. That holds for every pair, and so for the whole ring. Lean proves it.

**When the coin is loaded.** In 1953 the coin was fair. Hastings showed in 1970 what to do when it is not: compare flows instead of people, the weight here times the chance to propose going, against the weight there times the chance to propose coming back. A step with the push is then taken less often, one against it more often, and the push is gone from the result.

**The price.** One day looks much like the day before. A thousand steps may be worth ten draws made afresh, and a town behind a desert is found late or never. The length of the steps decides: too short, and he goes nowhere; too long, and he keeps being refused.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `right` | number | 0.5 | 0.01 to 0.99 |
| `start` | integer | 0 | 0 to 1023 |
| `uniforms` | json | [0.25, 0.5, 0.25, 0.75, … 12 items] | at most 8192 items |
| `weights` | json | [1.0, 2.0, 4.0, 1.0] | at most 1024 items |

## Result of the reference request

| Field | Value |
|---|---|
| `moves` | 4 |
| `steps` | [{"chance":1.0,"from":0,"taken":true,"to":1}, {"chance":1.0,"from":1,"taken":true,"to":2}, {"chance":0.25,"from":2,"taken":false,"to":3}, {"chance":0.5,"from":2,"taken":true,"to":1}, {"chance":0.5,"from":1,"taken":false,"to":0}, {"chance":1.0,"from":1,"taken":true,"to":2}] |
| `visits` | [0, 3, 3, 0] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `moves`
- a table of `steps` (["chance", "from", "taken", "to"])
- a chart of `visits`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.metropolis-hastings) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/metropolis-hastings) |
| CLI | `echo '{"right":0.5,"start":0,"uniforms":[0.25,0.5,0.25,0.75,0.25,0.5,0.75,0.25,0.75,0.75,0.25,0.125],"weights":[1.0,2.0,4.0,1.0]}' \| just capabilities invoke algoglyph.metropolis-hastings -` |
| Rhai | `metropolis_hastings(#{ … })` or `invoke("algoglyph.metropolis-hastings", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.metropolis-hastings/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_metropolis-hastings` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
