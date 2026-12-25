---
id: bayes-update
title: Bayesian updating
taxonomy: inference/belief
status: live
engine: stochastic
sources:
  - id: practice-decisions
tags:
  - bayes
  - posterior
  - evidence
complexity: "one pass over the grid per observation"
interaction: 'The True rate slider moves the dashed line the evidence is drawn from, and the Observations slider sets how much of it arrives. The Prior menu picks the belief it starts from, which fades as observations add up; the Credible level menu widens or narrows the shaded interval, and the Grid cells menu sets how finely the rate is cut.'
related:
  - noisy-or
  - dempster-shafer
motivation: Decisions made under uncertainty, and checked afterwards, rest on it.
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
    - Apply Bayes' rule on a grid, multiplying every cell by the likelihood of what was seen and renormalising.
    - Check a grid posterior against the closed-form Beta(a + events, b + non-events).
    - See the prior's pull fade as evidence accumulates, every prior ending near the same curve, its width shrinking like 1/√n.
  misconceptions:
    - A prior is a fact about the data; it is a belief that the observations outweigh as they accumulate.
    - A miss does not change the belief; it multiplies every rate by one minus itself, so low rates gain weight.
    - A grid posterior is exact; it is the closed form only up to the grid's resolution.
  exercises:
  - id: wrong-likelihood
    prompt: Break the likelihood of a miss so it favours high rates, then run it and read which property the independent oracle names. The posterior is still a distribution.
    input: { a: 2, b: 2, cells: 101, observations: [1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0] }
    mutations:
    - { find: 'else { 1.0 - rates[i] }', replace: 'else { rates[i] }' }
    violates: [mean-matches-closed-form]
  - id: check-lies
    prompt: The same broken likelihood with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { a: 2, b: 2, cells: 101, observations: [1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0] }
    mutations:
    - { find: 'else { 1.0 - rates[i] }', replace: 'else { rates[i] }' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [mean-matches-closed-form]
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: beta-prior-and-grid, statement: 'a and b are integers 1..50 and cells an integer 3..1001, the package''s declared bounds.' }
  - { id: observations-are-bits, statement: 'observations is a list of at most 2000 zeros and ones.' }
  oracle: bayes-conjugate-reference
  properties:
  - counts-match-observations
  - posterior-is-a-distribution
  - mean-is-the-grid-mean
  - mean-matches-closed-form
  - mean-by-step-matches-closed-form
  trace:
    path: mean_by_step
    adapter: posterior-mean-steps
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over exact rationals, that updating one observation at a time equals weighting by all of them at once, that their order does not change the posterior mean, that the weights add up to 1, and that the grid mean of each reference case is within the stated tolerance. Nothing proves that algorithm.rhai computes that model or bounds its rounding, nor that the grid comes near the closed form for every input; the Rhai is conformance-tested against the closed form with a tolerance of two grid cells.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.BayesUpdate
      title: Bayesian updating on a grid, the reference cases stated to Lean
      statement: 'Answers {a} {b} {cells} {observations} {events} {mean} {tolerance}'
      proof: 'accepts_sound (by decide +kernel)'
  cases: cases.json
  walk:
    edit: { find: 'else { 1.0 - rates[i] }', replace: 'else { rates[i] }' }
    editViolates: mean-matches-closed-form
    editLabel: the conjugate closed form
    stepWord: Observation
    lieViolates: [mean-matches-closed-form]
algorithm:
  paradigm: incremental
data:
  - id: outcomes
    title: Your outcomes
    kind: series
    accepts: [csv, json]
    columns:
      - { key: outcome, unit: '1', min: 0, max: 1 }
    rows: { min: 1, max: 2000 }
    bytes: 65536
    replaces: evidence
    ignores: [truth, n]
    url_bytes: 1800
    note: Your outcomes are read in their order, 1 an event and 0 none; a value between counts as that share of an event, with likelihood θ^x (1 − θ)^(1 − x), so the closed form Beta(a + Σx, b + Σ(1 − x)) still checks the grid. The prior, the grid and the credible level apply as on simulated trials. Your outcomes have no known rate behind them, so none is marked and nothing is compared with one.
claims:
  - id: sceptical-prior-ends-near-the-truth
    statement: >-
      After 500 observations at a true rate of 0.3 the sceptical Beta(2, 8) prior's posterior mean
      is within 0.062 of 0.3: three standard deviations of the posterior mean over samples,
      3·√(500·0.3·0.7)/510 = 0.060, plus the prior's pull, |2 − 10·0.3|/510 = 0.002.
    readout: Posterior mean
    expect: { value: 0.3, tolerance: 0.062 }
    setup:
      params: { prior: sceptical, n: 500 }
  - id: hopeful-prior-ends-near-the-truth
    statement: >-
      After 500 observations at a true rate of 0.3 the hopeful Beta(8, 2) prior's posterior mean is
      within 0.071 of 0.3: three standard deviations of the posterior mean over samples,
      3·√(500·0.3·0.7)/510 = 0.060, plus the prior's pull, |8 − 10·0.3|/510 = 0.010.
    readout: Posterior mean
    expect: { value: 0.3, tolerance: 0.071 }
    setup:
      params: { prior: hopeful, n: 500 }
  - id: grid-mean-matches-the-closed-form
    statement: >-
      The grid's posterior mean agrees with the closed-form Beta(a + events, b + non-events) mean to
      within the width of one of its 400 cells (0.0025).
    readout: Posterior mean
    expect: { against: Closed form Beta mean, tolerance: 0.0025 }
  - id: coarse-grid-mean-matches-the-closed-form
    statement: >-
      On a grid of 100 cells the posterior mean still agrees with the closed-form
      Beta(a + events, b + non-events) mean to within the width of one cell, 1/100 = 0.01: each
      cell stands for the rate at its midpoint, which is never more than half a cell from any rate
      in it.
    readout: Posterior mean
    expect: { against: Closed form Beta mean, tolerance: 0.01 }
    setup:
      params: { cells: "100" }
  - id: medium-grid-mean-matches-the-closed-form
    statement: >-
      On a grid of 200 cells the posterior mean agrees with the closed-form
      Beta(a + events, b + non-events) mean to within the width of one cell, 1/200 = 0.005.
    readout: Posterior mean
    expect: { against: Closed form Beta mean, tolerance: 0.005 }
    setup:
      params: { cells: "200" }
  - id: narrow-credible-lower-end-matches-the-closed-form
    statement: >-
      At the 80% level the grid's lower end, the right edge of the cell where its cumulative mass
      first reaches 10%, is within 0.00275 of the closed-form Beta(a + events, b + non-events)
      10% quantile: one cell of 1/400 = 0.0025, plus a tenth of a cell for the four-digit rounding
      of the closed-form end (0.00005) and twice the midpoint rule's error in the cumulative mass,
      (1/400)²/24 · |f′/f| < 0.00003 at this posterior's ends.
    readout: 80% credible interval
    expect: { against: Closed form lower end, tolerance: 0.00275 }
    setup:
      params: { credible: "0.8" }
  - id: narrow-credible-upper-end-matches-the-closed-form
    statement: >-
      At the 80% level the closed-form 90% quantile is within 0.00275 of the grid's upper end:
      one cell of 1/400 plus a tenth of a cell for the rounding and the midpoint rule's error, as
      for the lower end.
    readout: Closed form upper end
    expect: { against: 80% credible interval, against_number: 2, tolerance: 0.00275 }
    setup:
      params: { credible: "0.8" }
  - id: wide-credible-lower-end-matches-the-closed-form
    statement: >-
      At the 99% level the grid's lower end is within 0.00275 of the closed-form 0.5% quantile:
      one cell of 1/400 plus a tenth of a cell for the four-digit rounding (0.00005) and twice the
      midpoint rule's error, (1/400)²/24 · |f′/f| < 0.00003 even this far into the tail.
    readout: 99% credible interval
    expect: { against: Closed form lower end, tolerance: 0.00275 }
    setup:
      params: { credible: "0.99" }
  - id: wide-credible-upper-end-matches-the-closed-form
    statement: >-
      At the 99% level the closed-form 99.5% quantile is within 0.00275 of the grid's upper end:
      one cell of 1/400 plus a tenth of a cell, as for the lower end.
    readout: Closed form upper end
    expect: { against: 99% credible interval, against_number: 2, tolerance: 0.00275 }
    setup:
      params: { credible: "0.99" }
  - id: coarse-grid-credible-end-matches-the-closed-form
    statement: >-
      On a grid of 100 cells at the 95% level the grid's lower end is within 0.011 of the
      closed-form 2.5% quantile: one cell of 1/100 = 0.01, plus a tenth of a cell for the
      four-digit rounding (0.00005) and twice the midpoint rule's error, (1/100)²/24 · |f′/f|
      < 0.0003 at this end.
    readout: 95% credible interval
    expect: { against: Closed form lower end, tolerance: 0.011 }
    setup:
      params: { credible: "0.95", cells: "100" }
---

A prior turned into a posterior one piece of evidence at a time.

The belief is held as the probability of each small cell of the rate. The prior's cell probabilities come exactly from the Beta distribution function, so a prior that is infinite at an end, like Jeffreys', still gives every cell a finite mass; each observation multiplies every cell by the likelihood of what was seen at its midpoint and renormalises, which is Bayes' rule with nothing assumed about the prior. Because the prior is a Beta density, the closed-form posterior Beta(a + events, b + non-events) is shown beside the grid's mean as a check.

The shaded region is the central credible interval at the level chosen (90% by default), its ends read to the width of one cell and shown beside the closed-form quantiles. A sceptical or hopeful prior pulls the early posterior away from the true rate; as evidence accumulates the likelihood dominates and every prior ends near the same curve, its width shrinking like 1/√n.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `a` | integer | 2 | 1 to 50 |
| `b` | integer | 2 | 1 to 50 |
| `cells` | integer | 101 | 3 to 1001 |
| `observations` | json | [1, 0, 0, 1, … 20 items] | at most 2000 items |

## Result of the reference request

| Field | Value |
|---|---|
| `closed_form_mean` | 0.3333333333333333 |
| `events` | 6 |
| `mean` | 0.3333333333328037 |
| `mean_by_step` | [0.5999600000000003, 0.49999999999999983, 0.4285714428557145, 0.4999999999999999, … 20 items] |
| `posterior` | [0.0, 3.373589216775302e-10, 3.708219094977517e-8, 5.432366694429363e-7, … 101 items] |
| `seen` | 20 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `closed_form_mean`, `events`, `mean`, `seen`
- a chart of `mean_by_step`
- a chart of `posterior`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bayes-update) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/bayes-update) |
| CLI | `echo '{"a":2,"b":2,"cells":101,"observations":[1,0,0,1,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1,0]}' \| just capabilities invoke algoglyph.bayes-update -` |
| Rhai | `bayes_update(#{ … })` or `invoke("algoglyph.bayes-update", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.bayes-update/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_bayes-update` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
