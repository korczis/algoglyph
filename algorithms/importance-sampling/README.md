---
id: importance-sampling
title: Importance sampling
taxonomy: inference/sampling
status: live
engine: stochastic
schema: algoglyph.entry/v2
sources:
  - id: kahn-marshall-1953
    ref: 'Drawing more often where it matters and weighing it back, to need fewer draws'
    purpose: history
  - id: owen-importance-2013
    ref: 'The estimate, the normalised one, the effective sample size and how the method fails'
    purpose: algorithm-reference
tags:
  - monte-carlo
  - weights
  - variance-reduction
complexity: O(n · m) for n draws from m entries by a walk along the sums; O(n + m) with a table
interaction: Move the middle of the draws to the threshold and the estimate locks on. Leave it at 0 and nothing ever gets there; push it too far and the estimate looks calm and is wrong.
motivation: A bridge fails once in a million years, a packet is lost once in a hundred million. To count such things by plain chance takes many times that number of trials. Draw instead from a world in which they happen all the time, and weigh every trial back.
bounds:
  model: numbers taken from the source for n draws
  best: 'n'
  worst: 'n'
relations:
  - type: related_to
    target: alias-method
    reason: Draws an entry by its weight in one step, where this script walks along the sums.
  - type: related_to
    target: rejection-sampling
    reason: The same two distributions, but a draw is thrown away instead of weighed.
pedagogy:
  difficulty: intermediate
  objectives:
    - Explain why the weight is the chance asked about over the chance drawn with.
    - Choose a distribution to draw from for a rare event.
    - Read the effective number of draws and say when it warns.
  misconceptions:
    - Drawing from the wrong distribution does not bias the answer; the weights take it back exactly.
    - The best distribution to draw from is not the one asked about.
    - A small standard error is no proof; when the heavy draws have not come yet, the error does not know of them.
  exercises:
  - id: weight-upside-down
    prompt: Turn the ratio of the weight round, run it and read which property the independent oracle names. What is drawn too often then counts even more.
    input: { values: [0, 0, 0, 1], target: [50, 30, 18, 2], proposal: [1, 1, 1, 1], uniforms: [0.1, 0.4, 0.8, 0.9] }
    mutations:
    - { find: 'let weight = (input.target[entry] / asked) / (input.proposal[entry] / whole);', replace: 'let weight = (input.proposal[entry] / whole) / (input.target[entry] / asked);' }
    violates: [weighed-by-the-ratio, figures-of-the-draws]
  - id: check-lies
    prompt: Count every draw as worth a whole one in the effective number, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { values: [0, 0, 0, 1], target: [50, 30, 18, 2], proposal: [1, 1, 1, 1], uniforms: [0.1, 0.4, 0.8, 0.9] }
    mutations:
    - { find: 'effective: if squares.sign() > 0 { weights * weights / squares } else { 0.0 }', replace: 'effective: draws.to_float()' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [figures-of-the-draws]
algorithm:
  properties:
    deterministic: true
    online: true
  preconditions:
    - Whatever the target can give, the proposal can give too.
  invariants:
    - The average of weight times value over the proposal is the average of the value over the target.
    - The effective number of draws is at most the number of draws.
  limitations:
    - When the proposal is thin where the target is not, a few draws carry nearly all the weight, and the spread can be without bound.
    - The standard error is measured on the same draws, so it is too small exactly when the important ones are missing.
    - With many dimensions the weights fall apart, and hardly one draw in thousands counts.
    - The normalised estimate is off by a little for few draws; that fades with their number.
experiments:
  - id: plain
    title: No shift
    params: { shift: 0 }
    observe: The two ways are the same. In twenty thousand draws often none at all lies beyond the threshold.
  - id: too-far
    title: Pushed too far
    params: { shift: 8 }
    observe: The draws lie far beyond the threshold with tiny weights. The estimate is mostly much too low and now and then jumps.
  - id: near-threshold
    title: A near threshold
    params: { threshold: 1, shift: 1 }
    observe: Where plain draws do well, a shift gains little, less than four to one.
claims:
  - id: estimate-is-exact
    statement: With the draws moved to the threshold of four, the estimate is the exact chance within 7.5 per cent.
    readout: Estimate over exact
    expect: { value: 1, tolerance: 0.075 }
  - id: worth-by-the-formula
    statement: One of these draws is worth as many plain ones as the formula says, about seven thousand, within 700.
    readout: Plain draws that one is worth
    expect: { against: By the formula, tolerance: 700 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: values-target-proposal, statement: 'values holds 1 to 1024 numbers within ±1e6; target and proposal as many from 0 to 1e9, not all 0, the proposal above 0 wherever the target is.' }
  - { id: a-number-for-each-draw, statement: 'uniforms holds 1 to 4096 numbers from 0 to just under 1.' }
  oracle: averages-by-the-counts
  properties:
  - drawn-by-the-proposal
  - weighed-by-the-ratio
  - figures-of-the-draws
  trace:
    path: steps
    adapter: weighed-draws
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over fractions that walks to the entry, adds up the draws and ends in the figures as the script does, for any input the script accepts: that a number from 0 to 1 leads to an entry exactly on one span, as long as the entry's chance in the proposal; that the figures of a run are those of the entries so picked and the effective number is at most that of the draws; that over any number of draws with these chances, each independent of the others, the estimate is on average the average of the values over the target, whatever the proposal, and its squared error on average that of a single draw over the number of draws; that where every draw adds the same, that is the truth, and that a proposal which does so exists exactly when the values the target can give are all 0, all above 0 or all below 0; and that every reference case has the entries and the figures stated. Nothing proves that the numbers given are even and independent, that the normalised estimate comes near the truth, that the standard error is right on average, anything about the running estimates or about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.ImportanceSampling
      title: Importance sampling, the reference cases stated to Lean
      statement: 'Answers {values} {target} {proposal} {thousandths} {entries} {estimate_of} {normalised_of} {effective_of}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'let weight = (input.target[entry] / asked) / (input.proposal[entry] / whole);', replace: 'let weight = (input.proposal[entry] / whole) / (input.target[entry] / asked);' }
    editViolates: weighed-by-the-ratio
    editLabel: the weight of a draw
    stepWord: Draw
    lieViolates: [figures-of-the-draws]
---

After the war Herman Kahn at the RAND Corporation reckoned how many particles get through a thick shield. Nearly all are stopped, so nearly all of the computing was spent on particles that said nothing. The way out was to cheat, and to keep an exact account of the cheating.

**Draw elsewhere.** Take the distribution asked about and call it the target. Draw from another, the proposal, under which the interesting things are common. An entry that the proposal gives four times as often as the target gets the weight of a quarter. On average the two cancel, entry by entry, and what is left is the average over the target. Lean proves this for every proposal that leaves nothing out.

**What to draw from.** Any proposal is right on average, but they differ in spread. The best would draw in proportion to chance times value. Then, if no value is below zero, every draw gives the same number, and one is enough. To know that proposal one would need the answer already, but coming near it helps. For the chance beyond a far threshold, a bell moved to the threshold does.

**What the weights say.** If all are alike, every draw counts in full. If one is a hundred times the rest, only that one has spoken. The square of their sum over the sum of their squares puts this into a number: how many draws of equal weight these are worth.

**How it fails.** Move the bell too far and the entries just beyond the threshold, which carry the chance, are hardly drawn. The estimate comes out low, and its error looks small too, because it is made of the same draws. The plate shows it with the middle at 8.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `proposal` | json | [1.0, 1.0, 1.0, 1.0] | at most 1024 items |
| `target` | json | [50.0, 30.0, 18.0, 2.0] | at most 1024 items |
| `uniforms` | json | [0.1, 0.4, 0.6, 0.8, … 8 items] | at most 4096 items |
| `values` | json | [0.0, 0.0, 0.0, 1.0] | at most 1024 items |

## Result of the reference request

| Field | Value |
|---|---|
| `effective` | 5.36480686695279 |
| `error` | 0.013093073414159542 |
| `estimate` | 0.02 |
| `normalised` | 0.02 |
| `steps` | [{"entry":0,"estimate":0.0,"value":0.0,"weight":2.0}, {"entry":1,"estimate":0.0,"value":0.0,"weight":1.2}, {"entry":2,"estimate":0.0,"value":0.0,"weight":0.72}, {"entry":3,"estimate":0.02,"value":1.0,"weight":0.08}, … 8 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `effective`, `error`, `estimate`, `normalised`
- a table of `steps` (["entry", "estimate", "value", "weight"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.importance-sampling) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/importance-sampling) |
| CLI | `echo '{"proposal":[1.0,1.0,1.0,1.0],"target":[50.0,30.0,18.0,2.0],"uniforms":[0.1,0.4,0.6,0.8,0.9,0.2,0.7,0.3],"values":[0.0,0.0,0.0,1.0]}' \| just capabilities invoke algoglyph.importance-sampling -` |
| Rhai | `importance_sampling(#{ … })` or `invoke("algoglyph.importance-sampling", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.importance-sampling/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_importance-sampling` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
